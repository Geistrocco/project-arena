"use client";

import { useState } from "react";

export function TournamentCoverPhoto({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  // The protected route streams the source to the signed-in browser.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" decoding="async" onLoad={() => setLoaded(true)}
    className={`absolute inset-0 h-full w-full object-cover transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}/>;
}
