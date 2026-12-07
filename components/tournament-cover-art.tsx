import { TournamentCoverPhoto } from "./tournament-cover-photo";

export function TournamentCoverArt({ sport, slug }: { sport: string; slug?: string }) {
  const kind = sport.toLowerCase();
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0">
    <svg viewBox="0 0 240 120" className="absolute -bottom-5 right-0 h-36 w-56 -rotate-6 text-emerald-950/25" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M37 99l83-72 105 53-61 36M80 77l111 38M111 39l103 52" opacity=".38"/>
      {kind.includes("futbal") || kind.includes("football") ? <>
        <circle cx="158" cy="59" r="37"/>
        <path d="m158 45 14 10-5 16h-18l-5-16zM158 45l2-19m12 29 21-6m-26 22 13 16m-31-16-15 17m10-33-21-5"/>
      </> : kind.includes("hokej") || kind.includes("florbal") ? <>
        <path d="m198 16-58 72q-6 10-20 11l-30 2-1-8 29-5q9-1 13-9l57-67z"/>
        <ellipse cx="176" cy="93" rx="20" ry="7"/><path d="M156 93v6c0 10 40 10 40 0v-6"/>
      </> : kind.includes("tenis") ? <>
        <ellipse cx="167" cy="44" rx="29" ry="36" transform="rotate(32 167 44)"/>
        <path d="m150 74-23 32m-7-5 23-32m1-43 44 31m-48-18 40 28m-31-51 45 33m-42-30-10 42m24-45-13 57m27-52-12 53"/>
        <circle cx="201" cy="91" r="10"/><path d="M196 82q10 8 0 18"/>
      </> : <>
        <circle cx="158" cy="59" r="37"/><path d="M121 61h74m-37-39v74m-26-63q37 28 0 53m52-53q-37 28 0 53"/>
      </>}
    </svg>
    {slug && <TournamentCoverPhoto key={slug} src={`/turnaje/${slug}/obal`}/>}
  </div>;
}
