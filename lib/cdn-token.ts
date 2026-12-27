import { createHmac } from "node:crypto";

/**
 * Bunny's CDN token authentication (https://bunny.net/docs/cdn/security/token-authentication/advanced.md), for one
 * file: "HS256-" + Base64URL(HMAC-SHA256(key, path + expires + settings)). The signature only opens this exact path,
 * so a signed picture doesn't open the video next to it. `token_ignore_params` lets anything else be added to the
 * address: components/kit/Photo.tsx does that when it asks for a picture again.
 */
export function signCdnUrl(url: string, key: string, expires: number) {
  const { origin, pathname } = new URL(url);
  const token = createHmac("sha256", key).update(`${pathname}${expires}token_ignore_params=true`).digest("base64url");
  return `${origin}${pathname}?token=HS256-${token}&token_ignore_params=true&expires=${expires}`;
}

const DAY = 24 * 60 * 60;

/** Unix seconds, 24 to 48 hours ahead. The same all day, so the address stays the same and browsers can keep the picture. */
export const stillExpires = (now = Date.now()) => (Math.ceil(now / 1000 / DAY) + 1) * DAY;
