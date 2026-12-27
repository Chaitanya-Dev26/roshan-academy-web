import { z } from "zod";
import { env } from "@/lib/env";
import { verifyWebhookSignature } from "@/lib/bunny";
import { bunnyWorks, tellBunny } from "@/lib/problems";
import { syncFromBunny } from "@/lib/videos";

/**
 * Bunny Stream calls this when a video's status changes (set it as the library's webhook URL:
 * https://<site>/api/webhooks/bunny). Requests are HMAC-signed with the library's read-only API key.
 *
 * We don't trust the payload's status: after verifying the signature we re-read the video from Bunny's API,
 * so late, duplicated or out-of-order deliveries all converge on Bunny's real current state.
 */

const payload = z.object({
  VideoLibraryId: z.coerce.string(),
  VideoGuid: z.string().min(1),
  Status: z.number().int(),
  IsLiveStreamWebhook: z.boolean().optional(),
});

export async function POST(request: Request) {
  const raw = await request.text();
  const ok = verifyWebhookSignature(
    raw,
    request.headers.get("x-bunnystream-signature"),
    request.headers.get("x-bunnystream-signature-version"),
    request.headers.get("x-bunnystream-signature-algorithm"),
  );
  if (!ok) return new Response("Invalid signature", { status: 401 });

  let body: z.infer<typeof payload>;
  try {
    body = payload.parse(JSON.parse(raw));
  } catch {
    return new Response("Bad payload", { status: 400 });
  }

  // Another library or a live stream: acknowledge and ignore
  if (body.IsLiveStreamWebhook || body.VideoLibraryId !== env.BUNNY_STREAM_LIBRARY_ID) {
    return Response.json({ ignored: true });
  }
  // 32 = VideoDeleted. We only delete videos ourselves (and clear the lesson first), so nothing to sync.
  if (body.Status === 32) return Response.json({ ignored: true });

  try {
    const status = await syncFromBunny(body.VideoGuid);
    if (status) bunnyWorks();
    return Response.json({ ok: true, status });
  } catch (e) {
    // 5xx makes Bunny retry later (30s, 2m, 10m…)
    tellBunny(e, "POST /api/webhooks/bunny");
    return new Response("Sync failed", { status: 503 });
  }
}
