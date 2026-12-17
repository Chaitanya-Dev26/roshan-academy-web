"use client";

import { useState } from "react";

/**
 * PLACEHOLDER photos in public/people. Swap a file (same name) to change a face.
 * Before launch these must be real students and Roshan himself, used with their permission.
 */
export const photoFor = (name: string) => `/people/${name.split(" ")[0].toLowerCase()}.jpg`;
export const mentorPhoto = "/people/mentor.jpg";

/** An image can fail before React attaches onError (server-rendered), so also check it once it mounts */
const checkLoaded = (setFailed: (v: boolean) => void) => (img: HTMLImageElement | null) => {
  if (img?.complete && img.naturalWidth === 0) setFailed(true);
};

/** Round photo; shows initials if the image is missing */
export default function Avatar({
  name,
  src = photoFor(name),
  className = "size-11 text-[13px]",
  // The photos are head-and-shoulders, so zoom in a little to fill the circle with the face
  imgClassName = "origin-[50%_30%] scale-[1.35] object-[50%_20%]",
}: {
  name: string;
  src?: string;
  className?: string;
  /** e.g. zoom in on the face of a half-body photo */
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("");
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent/10 font-semibold text-accent ${className}`}>
      {failed ? (
        initials
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- small local placeholders, swapped by hand
        <img src={src} alt="" ref={checkLoaded(setFailed)} onError={() => setFailed(true)} className={`absolute inset-0 size-full object-cover ${imgClassName}`} />
      )}
    </span>
  );
}

/** Full-size photo that removes itself if the file is missing, so whatever is behind it shows */
export function Photo({ src, className = "" }: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  // eslint-disable-next-line @next/next/no-img-element -- local placeholder, swapped by hand
  return <img src={src} alt="" ref={checkLoaded(setFailed)} onError={() => setFailed(true)} className={`absolute inset-0 size-full object-cover ${className}`} />;
}
