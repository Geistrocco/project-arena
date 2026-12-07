import Image from "next/image";
import { TournamentCoverPhoto } from "./tournament-cover-photo";

const covers = {
  football: { path: "/tournament-covers/football-motion.webp", background: "#b1e6ce", aspectRatio: "291 / 132" },
  hockey: { path: "/tournament-covers/hockey-motion.webp", background: "#b8ddea", aspectRatio: "291 / 132" },
  tennis: { path: "/tournament-covers/tennis-motion.webp", background: "#e1cce9", aspectRatio: "320 / 218" },
  floorball: { path: "/tournament-covers/floorball.png", background: "#d6f1ee", aspectRatio: undefined },
};

export function TournamentCoverArt({
  sport,
  slug,
  wide = false,
}: {
  sport: string;
  slug?: string;
  wide?: boolean;
}) {
  const name = sport.toLowerCase();
  const cover = /hokej|hockey/.test(name) ? covers.hockey
    : /florbal|floorball/.test(name) ? covers.floorball
    : /tenis|tennis/.test(name) ? covers.tennis
    : /futbal|football/.test(name) ? covers.football
    : undefined;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={cover ? { backgroundColor: cover.background } : undefined}
    >
      {cover && (
        <div
          className={cover.aspectRatio
            ? "absolute inset-y-0 right-0 h-full max-w-[82%]"
            : wide ? "absolute inset-y-0 right-0 w-full sm:w-4/5 lg:w-2/3" : "absolute inset-0"}
          style={cover.aspectRatio ? {
            aspectRatio: cover.aspectRatio,
            maskImage: "linear-gradient(to right, transparent, black 18%, black 97%, transparent)",
          } : wide ? { maskImage: "linear-gradient(to right, transparent, black 32%)" } : undefined}
        >
          <Image
            src={cover.path}
            alt=""
            fill
            sizes={wide ? "(min-width: 1280px) 820px, (min-width: 640px) 80vw, 100vw"
              : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
            className={cover.aspectRatio ? "object-contain object-right" : "object-cover object-center"}
          />
        </div>
      )}
      {slug && <TournamentCoverPhoto key={slug} src={`/turnaje/${slug}/obal`}/>}
    </div>
  );
}
