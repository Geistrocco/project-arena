import type { PlanMatch, PlanGroup } from "@/lib/tournament-plan-data";
import { saveMatchScore } from "@/app/turnaje/[slug]/actions";
import type { DartsSettings } from "@/lib/darts";

export function DartsTournamentView({matches,groups,settings,slug,canScore=false}:{matches:PlanMatch[];groups:PlanGroup[];settings?:DartsSettings;slug?:string;canScore?:boolean}) {
  matches = matches.filter(m=>m.phase==="playoff").sort((a,b)=>a.match_number-b.match_number);
  const rounds = [...new Set(matches.map(m=>m.round_number))].sort((a,b)=>a-b);
  const players = [...new Set(groups.flatMap(g=>g.teams.map(t=>t.team_name)))];
  const last = rounds.at(-1);
  const roundName = (r:number) => r===last?"Finále":r===Number(last)-1?"Semifinále":r===Number(last)-2?"Štvrťfinále":"Kolo "+r;
  const target = (r:number) => r===last?settings?.finalLegsToWin:r===Number(last)-1?settings?.semifinalLegsToWin:settings?.legsToWin;
  return <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
    <h2 className="text-2xl font-extrabold">Turnajový pavúk</h2>
    <p className="mt-2 text-sm text-slate-600">{players.length} účastníkov · {matches.length} zápasov</p>
    {canScore&&!settings&&<p role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Chýbajú uložené pravidlá šípok. Výsledky nie je možné bezpečne zadávať, kým organizátor neobnoví pravidlá turnaja.</p>}
    <div className="mt-5 overflow-x-auto rounded-2xl border bg-white p-4">
      <div className="flex min-w-max gap-12">
        {rounds.map((r,ri)=><div key={r} className="w-60"><h3 className="mb-4 text-center font-bold">{roundName(r)}</h3><div className="relative" style={{height:Math.max(1,matches.filter(m=>m.round_number===rounds[0]).length)*224}}>
          {matches.filter(m=>m.round_number===r).map((m,i)=>{
            const step=224*2**ri; const y=step*(i+.5); const legs=target(r);
            const ready=Boolean(m.resolved_home_name??m.home_team_name)&&Boolean(m.resolved_away_name??m.away_team_name);
            const winner=m.status==="finished"&&m.home_score!==null&&m.away_score!==null?(m.home_score>m.away_score?"home":m.away_score>m.home_score?"away":null):null;
            return <div key={m.id} className="absolute w-full" style={{top:y,transform:"translateY(-50%)"}}>
              {r!==last&&<svg aria-hidden="true" className="pointer-events-none absolute left-full top-1/2 overflow-visible" width="48" height="1"><path d={`M0 0 H24 V${i%2===0?step/2:-step/2} H48`} fill="none" stroke="#94a3b8" strokeWidth="2"/></svg>}
              <div className="relative rounded-xl border bg-slate-50 p-3">
                <p className="mb-2 text-xs text-slate-500">#{m.match_number}{legs?" · Na "+legs+" víťazné legy":""}</p>
                <div className={"flex justify-between gap-2 border-b pb-2 "+(winner==="home"?"font-bold text-emerald-700":"")}><span className="truncate">{m.resolved_home_name??m.home_team_name??m.home_source??"Čaká sa"}</span><strong>{m.home_score??"–"}</strong></div>
                <div className={"flex justify-between gap-2 pt-2 "+(winner==="away"?"font-bold text-emerald-700":"")}><span className="truncate">{m.resolved_away_name??m.away_team_name??m.away_source??"Čaká sa"}</span><strong>{m.away_score??"–"}</strong></div>
                {canScore&&slug&&legs&&ready&&(!m.outcome||m.outcome==="played")&&<details className="mt-2"><summary className="cursor-pointer text-xs font-bold text-arena-700">{winner?"Opraviť výsledok":"Zadať výsledok"}</summary><form action={saveMatchScore} className="mt-2 flex items-center gap-1"><input type="hidden" name="slug" value={slug}/><input type="hidden" name="matchId" value={m.id}/><input aria-label="Legy prvého účastníka" name="homeScore" type="number" min={0} max={legs} required defaultValue={m.home_score??undefined} className="w-14 rounded border p-1"/><span>:</span><input aria-label="Legy druhého účastníka" name="awayScore" type="number" min={0} max={legs} required defaultValue={m.away_score??undefined} className="w-14 rounded border p-1"/><button className="rounded bg-ink px-2 py-1 text-xs text-white">Uložiť</button></form></details>}
              </div>
            </div>;
          })}
        </div></div>)}
      </div>
      {!matches.length&&<p>Rozpis zatiaľ neobsahuje zápasy.</p>}
    </div>
    <details className="mt-5 rounded-xl border bg-white p-4"><summary className="cursor-pointer font-bold">{settings?.discipline==="doubles"?"Dvojice":settings?.discipline==="teams"?"Družstvá":"Hráči"} ({players.length})</summary><ul className="mt-3 grid gap-2 sm:grid-cols-2">{players.map(name=><li key={name} className="border-b py-1">{name}</li>)}</ul></details>
    <details className="mt-3 rounded-xl border bg-white p-4"><summary className="cursor-pointer font-bold">Pravidlá šípok</summary><p className="mt-3">Vyraďovací systém</p>{settings&&<div className="mt-2 space-y-1 text-sm"><p>{settings.game} · {settings.out==="double"?"Double Out":"Single Out"}</p><p>Počet terčov: {settings.boards}</p><p>Základné kolá: na {settings.legsToWin} víťazné legy</p><p>Semifinále: na {settings.semifinalLegsToWin} víťazné legy</p><p>Finále: na {settings.finalLegsToWin} víťazné legy</p></div>}</details>
  </section>;
}
