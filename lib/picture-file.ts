/**
 * Makes a chosen picture ready for the site, in the browser: cropped to 16:9 around the middle and shrunk, so only
 * small files are sent and stored. `large` is for banners and start screens, `small` for lists.
 */

export const PICTURE_TYPES = "image/jpeg,image/png,image/webp";
export const isPicture = (f: File) => f.type.startsWith("image/");

/** Narrower ones get blurry behind a title */
export const GOOD_WIDTH = 1600;

/** The server takes up to 600 KB */
const MAX_BYTES = 580_000;

function draw(img: ImageBitmap, width: number, quality: number): Promise<Blob> {
  // Never larger than the picture itself: that would only make the file bigger
  const w = Math.round(Math.min(width, Math.max(320, img.width, 1)));
  const h = Math.round((w * 9) / 16);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const scale = Math.max(w / img.width, h / img.height);
  const ctx = canvas.getContext("2d")!;
  // Pictures with a transparent background get white, not black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (w - img.width * scale) / 2, (h - img.height * scale) / 2, img.width * scale, img.height * scale);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("Couldn't read the picture"))), "image/jpeg", quality));
}

/** `width` is how wide the chosen picture is once it's cropped */
export async function preparePicture(file: File): Promise<{ large: Blob; small: Blob; width: number }> {
  const img = await createImageBitmap(file);
  try {
    let large = await draw(img, GOOD_WIDTH, 0.82);
    // Very detailed pictures: a little less sharp, then a little smaller
    for (const [width, quality] of [[1600, 0.68], [1280, 0.68], [1280, 0.5]] as const) {
      if (large.size <= MAX_BYTES) break;
      large = await draw(img, width, quality);
    }
    return { large, small: await draw(img, 320, 0.8), width: Math.round(Math.min(img.width, (img.height * 16) / 9)) };
  } finally {
    img.close();
  }
}
