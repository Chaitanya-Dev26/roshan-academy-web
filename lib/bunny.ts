import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { signCdnUrl, stillExpires } from "@/lib/cdn-token";

/**
 * Bunny Stream API (https://bunny.net/docs/stream/). Server-only: the API key must never reach the browser.
 * The browser only ever gets a short-lived, per-video upload signature from `signUpload`.
 */

const API = "https://video.bunnycdn.com";
export const TUS_ENDPOINT = `${API}/tusupload`;

function config() {
  const libraryId = env.BUNNY_STREAM_LIBRARY_ID;
  const apiKey = env.BUNNY_STREAM_API_KEY;
  if (!libraryId || !apiKey) throw new Error("Bunny Stream is not configured (BUNNY_STREAM_LIBRARY_ID / BUNNY_STREAM_API_KEY)");
  return { libraryId, apiKey };
}

/** A request to Bunny that didn't work. Status 0: no answer at all. */
export class BunnyError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly description?: string,
  ) {
    super(message);
    this.name = "BunnyError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { apiKey } = config();
  // The number of our library says nothing to anyone else
  const what = `Bunny ${init.method ?? "GET"} ${path.replace(/^\/library\/\d+/, "")}`;
  const res = await fetch(`${API}${path}`, {
    signal: AbortSignal.timeout(20_000),
    ...init,
    headers: { AccessKey: apiKey, Accept: "application/json", "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
  }).catch((e: unknown) => {
    throw new BunnyError(`${what} got no answer: ${e instanceof Error ? e.message : e}`, 0);
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new BunnyError(`${what} failed: ${res.status} ${body.slice(0, 200)}`, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json().catch(() => {
    throw new BunnyError(`${what} sent an answer that can't be read`, res.status);
  })) as T;
}

/** Subset of Bunny's VideoModel that we use */
export type BunnyVideo = {
  guid: string;
  title: string;
  status: number;
  encodeProgress: number;
  /** Seconds */
  length: number;
  thumbnailFileName: string | null;
  availableResolutions: string | null;
};

/** Create an empty video object; the file is then uploaded to it with TUS. */
export async function createVideo(title: string) {
  const { libraryId } = config();
  return request<BunnyVideo>(`/library/${libraryId}/videos`, { method: "POST", body: JSON.stringify({ title }) });
}

export async function getVideo(videoId: string) {
  const { libraryId } = config();
  return request<BunnyVideo>(`/library/${libraryId}/videos/${encodeURIComponent(videoId)}`);
}

export async function deleteVideo(videoId: string) {
  const { libraryId } = config();
  try {
    await request(`/library/${libraryId}/videos/${encodeURIComponent(videoId)}`, { method: "DELETE" });
  } catch (e) {
    // Already gone is fine
    if (!(e instanceof BunnyError && e.status === 404)) throw e;
  }
}

/**
 * The picture the player shows before a video starts: ours, or with `null` a frame from the video again
 * (https://bunny.net/docs/api-reference/stream/manage-videos/set-thumbnail.md).
 */
export async function setVideoPicture(videoId: string, picture: Buffer | null) {
  const { libraryId } = config();
  const path = `/library/${libraryId}/videos/${encodeURIComponent(videoId)}/thumbnail`;
  if (picture) await request(path, { method: "POST", body: new Uint8Array(picture), headers: { "Content-Type": "application/octet-stream" } });
  else await request(`${path}?thumbnailUrl=thumbnail_3.jpg`, { method: "POST" });
}

export type UploadTicket = {
  endpoint: string;
  libraryId: string;
  videoId: string;
  signature: string;
  /** Unix seconds */
  expires: number;
};

/**
 * Pre-signed TUS upload permission for one video:
 * SHA256(libraryId + apiKey + expires + videoId), hex. Valid for 6 hours (Bunny recommends ≥ 1 hour).
 */
export function signUpload(videoId: string, ttlSeconds = 6 * 60 * 60): UploadTicket {
  const { libraryId, apiKey } = config();
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const signature = createHash("sha256").update(`${libraryId}${apiKey}${expires}${videoId}`).digest("hex");
  return { endpoint: TUS_ENDPOINT, libraryId, videoId, signature, expires };
}

/** Signed player links last this long. Only loading the player needs a valid link, not watching to the end. */
export const EMBED_TTL_SECONDS = 60 * 60;

/**
 * Player iframe URL for one video (https://bunny.net/docs/stream/player/signed-embeds.md).
 * With BUNNY_STREAM_TOKEN_KEY set (and "Embed view token authentication" on in the library's Security
 * settings), the link carries token = SHA256(tokenKey + videoId + expires) in hex, so a copied link stops
 * working when it expires. Only call this after checking the viewer may watch the lesson.
 */
export function embedUrl(videoId: string, { startSec = 0, autoplay = false }: { startSec?: number; autoplay?: boolean } = {}) {
  const { libraryId } = config();
  const params = new URLSearchParams({ autoplay: String(autoplay), preload: "true", rememberPosition: "false" });
  if (startSec > 0) params.set("t", String(Math.floor(startSec)));
  const key = env.BUNNY_STREAM_TOKEN_KEY;
  if (key) {
    const expires = Math.floor(Date.now() / 1000) + EMBED_TTL_SECONDS;
    params.set("token", createHash("sha256").update(`${key}${videoId}${expires}`).digest("hex"));
    params.set("expires", String(expires));
  }
  return { src: `https://player.mediadelivery.net/embed/${libraryId}/${encodeURIComponent(videoId)}?${params}`, signed: Boolean(key) };
}

/** Does Bunny's player open this video for our website? 200: yes, 403: refused, 404: there's no such video, 0: no answer */
export async function playerAnswer(videoId: string) {
  const res = await fetch(embedUrl(videoId).src, { headers: { Referer: `${env.BETTER_AUTH_URL}/` }, cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  void res?.body?.cancel();
  return res?.status ?? 0;
}

/** Where Bunny keeps a frame from the video, when the CDN hostname is configured. Stored like this; show it with `stillUrl`. */
export function thumbnailUrl(video: Pick<BunnyVideo, "guid" | "thumbnailFileName">) {
  const host = env.BUNNY_STREAM_CDN_HOSTNAME;
  if (!host || !video.thumbnailFileName) return null;
  return `https://${host.replace(/^https?:\/\//, "").replace(/\/$/, "")}/${video.guid}/${video.thumbnailFileName}`;
}

/**
 * The address a browser can load that frame from. With "CDN token authentication" on, Bunny refuses it without a
 * signature; the key is the one for player links (the player signs its own requests). Signatures run out, so
 * they're made on reading and never stored.
 */
export function stillUrl(stored: string | null) {
  const key = env.BUNNY_STREAM_TOKEN_KEY;
  return stored && key ? signCdnUrl(stored, key, stillExpires()) : stored;
}

/**
 * Webhook requests are signed: HMAC-SHA256 of the exact raw body, keyed with the library's read-only API key,
 * sent as lowercase hex in `X-BunnyStream-Signature`. Must be checked on the raw text, before JSON parsing.
 */
export function verifyWebhookSignature(rawBody: string, signature: string | null, version: string | null, algorithm: string | null) {
  const key = env.BUNNY_STREAM_READ_ONLY_KEY;
  if (!key || !signature) return false;
  if (version && version !== "v1") return false;
  if (algorithm && algorithm.toLowerCase() !== "hmac-sha256") return false;
  const expected = createHmac("sha256", key).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
