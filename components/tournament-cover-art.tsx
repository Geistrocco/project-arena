import { TournamentCoverPhoto } from "./tournament-cover-photo";

export function TournamentCoverArt({ sport, slug }: { sport: string; slug?: string }) {
  const name = sport.toLowerCase();
  const hockey = /hokej|hockey/.test(name);
  const floorball = /florbal|floorball/.test(name);
  const tennis = /tenis|tennis/.test(name);
  const tone = hockey ? "text-sky-900" : floorball ? "text-teal-900" : tennis ? "text-violet-900" : "text-emerald-900";

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg viewBox="0 0 360 150" preserveAspectRatio="xMaxYMid meet"
        className={`absolute inset-y-0 right-0 h-full w-[79%] ${tone}`} fill="none">
        <path d="M1 151C81 144 116 78 196 80c49 1 77-10 164-61v31C274 96 242 103 184 102 125 101 81 147 32 151Z" fill="currentColor" opacity=".09"/>
        <path d="M0 139c67 2 122-61 186-63 66-2 126-34 174-66M26 150c83-4 124-48 179-48 52 0 116-38 155-61M104 149c54-21 77-32 119-35 47-3 87-16 137-45"
          stroke="currentColor" strokeWidth="2" opacity=".17"/>
        <g fill="currentColor" opacity=".68">
          {hockey || floorball ? <>
            <path d="M227 33c4-13 12-17 20-12 8 4 10 12 6 19l-16 4-9-5z"/>
            <path d="M225 43c-14-1-26 4-37 14l-20 23 25 13 29-20 21-16z"/>
            <path d="m187 76-29 17-28 32 14 2 32-22 25-11zm10 7 28 14-10 29 13 1 19-33-28-19z"/>
            <path d="m215 48 32 8 24 25-7 7-25-18-28-5zm-25 8-11 19 29 12 4-8-20-10 12-13z"/>
            {hockey && <path d="M126 124h22l-2 5h-21zm85 1h22l-2 5h-22z"/>}
            <path d="m259 72 39 47 20-4 2 5-24 6-43-49z"/>
            {floorball ? <circle cx="329" cy="124" r="6"/> : <ellipse cx="329" cy="125" rx="9" ry="3"/>}
          </> : tennis ? <>
            <circle cx="213" cy="42" r="12"/>
            <path d="M210 56c10-3 22 4 28 14l9 23-25 11-27-33z"/>
            <path d="m198 64-24 7-20-20 5-7 20 12 20-4zm22-1 27-16 20-25 8 4-15 33-27 21z"/>
            <path d="m221 94-12 22-27 25 12 3 35-22 8-18zm16-3 24 26 18 18-11 6-24-16-20-21z"/>
            <circle cx="284" cy="14" r="5"/>
            <path d="m152 52-16-17 4-4 17 17z"/>
            <ellipse cx="131" cy="27" rx="10" ry="15" transform="rotate(-42 131 27)" fill="none" stroke="currentColor" strokeWidth="3"/>
          </> : /futbal|football/.test(name) ? <>
            <circle cx="223" cy="27" r="12"/>
            <path d="M214 41c10 2 18 13 21 24l-14 22-36-16 10-25z"/>
            <path d="m200 45-25 3-27 16 4 7 29-10 23 2zm22 5 16 18 27 9-2 8-30-4-21-19z"/>
            <path d="m189 69-22 20-30 14-21 29 10 5 27-23 32-11 22-20zm22 6 32 20 41 2 2 9-47 4-41-17z"/>
            <path d="m117 129 10 6-9 10-17-2 2-5zm164-32 17-5 5 6-17 10z"/>
            <circle cx="312" cy="112" r="11"/>
          </> : <>
            <circle cx="223" cy="30" r="12"/>
            <path d="m209 44 20 3 6 28-23 14-17-22zm-9 7-28 9-18 17 6 6 23-13 24-5zm28-2 24 15 21-6 3 7-26 12-27-13z"/>
            <path d="m211 78-35 27-21 28 9 5 25-23 35-21zm14-3 28 23 26 22-9 8-33-19-26-19z"/>
            <circle cx="293" cy="58" r="10"/>
          </>}
        </g>
      </svg>
      {slug && <TournamentCoverPhoto key={slug} src={`/turnaje/${slug}/obal`}/>}
    </div>
  );
}
