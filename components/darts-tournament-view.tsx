import type { PlanMatch, PlanGroup } from "@/lib/tournament-plan-data";
import type { DartsSettings } from "@/lib/darts";

export function DartsTournamentView({matches,groups,settings}:{matches:PlanMatch[];groups:PlanGroup[];settings?:DartsSettings}) {
  const rounds = [...new Set(matches.map(m=>m.round_number))].sort((a,b)=>a-b);
  const players = [...new Set(groups.flatMap(g=>g.teams.map(t=>t.team_name)))];
  const last = rounds.at(-1);
  const roundName = (r:number) => r===last?"Finále":r===Number(last)-1?"Semifinále":r===Number(last)-2?"Štvrťfinále":"Kolo "+r;
  const target = (r:number) => r===last?settings?.finalLegsToWin:r===Number(last)-1?settings?.semifinalLegsToWin:settings?.legsToWin;
  return <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
    <h2 className="text-2xl font-extrabold">Turnajový pavúk</h2>
    <p className="mt-2 text-sm text-slate-600">{players.length} účastníkov · {matches.length} zápasov</p>
    <div className="mt-5 overflow-x-auto rounded-2xl border bg-white p-4">
      <div className="flex min-w-max gap-8">
        {rounds.map(r=><div key={r} className="flex w-52 flex-col"><h3 className="mb-4 text-center font-bold">{roundName(r)}</h3><div className="flex flex-1 flex-col justify-around gap-4">{matches.filter(m=>m.round_number===r).map(m=><div key={m.id} className="relative rounded-xl border bg-slate-50 p-3">
          <p className="mb-2 text-xs text-slate-500">#{m.match_number}{target(r)? " · Na "+target(r)+" víťazné legy":""}</p>
          <div className="flex justify-between gap-2 border-b pb-2"><span>{m.resolved_home_name ?? m.home_team_name ?? m.home_source ?? "Čaká sa"}</span><strong>{m.home_score ?? "–"}</strong></div>
          <div className="flex justify-between gap-2 pt-2"><span>{m.resolved_away_name ?? m.away_team_name ?? m.away_source ?? "Čaká sa"}</span><strong>{m.away_score ?? "–"}</strong></div>
          {r!==last&&<span aria-hidden="true" className="absolute -right-8 top-1/2 w-8 border-t border-slate-400"/>}
        </div>)}</div></div>)}
      </div>
      {!matches.length&&<p>Rozpis zatiaľ neobsahuje zápasy.</p>}
    </div>
    <details className="mt-5 rounded-xl border bg-white p-4"><summary className="cursor-pointer font-bold">{settings?.discipline==="doubles"?"Dvojice":settings?.discipline==="teams"?"Družstvá":"Hráči"} ({players.length})</summary><ul className="mt-3 grid gap-2 sm:grid-cols-2">{players.map(name=><li key={name} className="border-b py-1">{name}</li>)}</ul></details>
    <details className="mt-3 rounded-xl border bg-white p-4"><summary className="cursor-pointer font-bold">Pravidlá šípok</summary><p className="mt-3">Vyraďovací systém</p>{settings&&<div className="mt-2 space-y-1 text-sm"><p>{settings.game} · {settings.out==="double"?"Double Out":"Single Out"}</p><p>Počet terčov: {settings.boards}</p><p>Základné kolá: na {settings.legsToWin} víťazné legy</p><p>Semifinále: na {settings.semifinalLegsToWin} víťazné legy</p><p>Finále: na {settings.finalLegsToWin} víťazné legy</p></div>}</details>
  </section>;
}
