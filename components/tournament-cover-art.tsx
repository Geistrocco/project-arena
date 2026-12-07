import Image from "next/image";
import { TournamentCoverPhoto } from "./tournament-cover-photo";

const covers = {
  football: { path: "/tournament-covers/football-motion.webp", background: "#b1e6ce", aspectRatio: "291 / 132" },
  hockey: { path: "/tournament-covers/hockey-motion.webp", background: "#b8ddea", aspectRatio: "291 / 132" },
  tennis: { path: "/tournament-covers/tennis-motion.webp", background: "#e1cce9", aspectRatio: "320 / 218" },
  floorball: { path: "/tournament-covers/floorball-motion.webp", background: "#aae4cf", aspectRatio: "5 / 2" },
  tableTennis: { path: "/tournament-covers/table-tennis-motion.webp", background: "#c5caf6", aspectRatio: "5 / 2" },
  darts: { path: "/tournament-covers/darts-motion.webp", background: "#fbd1bd", aspectRatio: "5 / 2" },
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
  const name = sport.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const cover = /hokej|hockey/.test(name) ? covers.hockey
    : /florbal|floorball/.test(name) ? covers.floorball
    : /stolny tenis|table tennis|ping[- ]pong/.test(name) ? covers.tableTennis
    : /sipky|darts/.test(name) ? covers.darts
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
          className="absolute inset-y-0 right-0 h-full max-w-[82%]"
          style={{
            aspectRatio: cover.aspectRatio,
            maskImage: "linear-gradient(to right, transparent, black 18%, black 97%, transparent)",
          }}
        >
          <Image
            src={cover.path}
            alt=""
            fill
            sizes={wide ? "(min-width: 1280px) 820px, (min-width: 640px) 80vw, 100vw"
              : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
            className="object-contain object-right"
          />
        </div>
      )}
      {slug && <TournamentCoverPhoto key={slug} src={`/turnaje/${slug}/obal`}/>}
    </div>
  );
}
