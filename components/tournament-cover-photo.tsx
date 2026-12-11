"use client";

import { useState } from "react";

export function TournamentCoverPhoto({ src }: { src: string }) {
  const [fit, setFit] = useState<"contain" | "cover" | null>(null);
  // Preserve square and portrait artwork; wide photographs can fill the banner.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" decoding="async" onLoad={(event) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    setFit(naturalWidth >= naturalHeight * 2.5 ? "cover" : "contain");
  }}
    className={`absolute inset-0 h-full w-full bg-white transition-opacity ${fit === "cover" ? "object-cover" : "object-contain p-2"} ${fit ? "opacity-100" : "opacity-0"}`}/>;
}
