"use client";

import { useEffect, useRef, useState } from "react";

const TRIES = 6;

/**
 * A picture that fills its parent, in greys and purely decorative. A frame from the video service can be missing for the
 * first moments after a video is ready: until it's there `instead` shows, never a broken image. Give it `key={src}`.
 */
export default function Photo({ src, className = "", lazy = true, instead = null }: { src: string; className?: string; lazy?: boolean; /** Shown while the picture is missing */ instead?: React.ReactNode }) {
  const img = useRef<HTMLImageElement>(null);
  const [missing, setMissing] = useState(false);
  const [tries, setTries] = useState(0);

  // It can have failed before React got to this page, and then there's no error event any more
  useEffect(() => {
    const look = setTimeout(() => img.current?.complete && img.current.naturalWidth === 0 && setMissing(true));
    return () => clearTimeout(look);
  }, []);

  // Ask again, a little later every time
  useEffect(() => {
    if (!missing || tries >= TRIES) return;
    const again = setTimeout(() => setTries(tries + 1), 2000 * (tries + 1));
    return () => clearTimeout(again);
  }, [missing, tries]);

  return (
    <>
      {missing && instead}
      {/* eslint-disable-next-line @next/next/no-img-element -- from our own database or the video service, already the right size */}
      <img
        ref={img}
        src={tries ? `${src}${src.includes("?") ? "&" : "?"}try=${tries}` : src}
        alt=""
        loading={lazy ? "lazy" : undefined}
        onLoad={() => setMissing(false)}
        onError={() => setMissing(true)}
        className={`mono-img absolute inset-0 size-full object-cover ${missing ? "invisible" : ""} ${className}`}
      />
    </>
  );
}
