import assert from "node:assert/strict";
import { test } from "node:test";
import { signCdnUrl, stillExpires } from "./cdn-token";

const url = "https://cdn.example.com/video-id/thumbnail.jpg";

test("signs like Bunny's own example code", () => {
  // Made with signUrl() from github.com/BunnyWay/BunnyCDN.TokenAuthentication (nodejs/token.js)
  assert.equal(signCdnUrl(url, "test-key", 1800000000), "https://cdn.example.com/video-id/thumbnail.jpg?token=HS256-cmJHeT0g71wXqlXbQ4ioVb28z6QOGzVT17gIy1ZviFA&token_ignore_params=true&expires=1800000000");
});

test("the signature belongs to one file, one key and one moment", () => {
  const signed = signCdnUrl(url, "test-key", 1800000000);
  assert.notEqual(signCdnUrl(url.replace("thumbnail.jpg", "playlist.m3u8"), "test-key", 1800000000).split("?")[1], signed.split("?")[1]);
  assert.notEqual(signCdnUrl(url, "other-key", 1800000000), signed);
  assert.notEqual(signCdnUrl(url, "test-key", 1800000001), signed);
});

test("a picture's address stays the same all day and lasts at least 24 hours", () => {
  const morning = Date.UTC(2026, 11, 27, 0, 0, 1);
  const night = Date.UTC(2026, 11, 27, 23, 59, 59);
  assert.equal(stillExpires(morning), stillExpires(night));
  for (const t of [morning, night]) {
    const hours = (stillExpires(t) - t / 1000) / 3600;
    assert.ok(hours >= 24 && hours <= 48, `${hours}`);
  }
});
