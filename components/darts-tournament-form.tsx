"use client";
import { createTournament } from "@/app/vytvorit-turnaj/actions";
import { TournamentSubmitButton } from "@/components/tournament-submit-button";
import { useState } from "react";
import { REGIONS, type TournamentCountry } from "@/lib/tournament-location";
import { createDartsBracket, type DartsSettings } from "@/lib/darts";

export function DartsTournamentForm({creationRequestId}:{creationRequestId?:string}) {
  const [country,setCountry]=useState<TournamentCountry>("Slovensko");
  const [count,setCount]=useState(16);
  const [names,setNames]=useState("");
  const [settings,setSettings]=useState<DartsSettings>({discipline:"singles",game:501,out:"double",legsToWin:3,semifinalLegsToWin:4,finalLegsToWin:5,boards:4});
  const label=settings.discipline==="singles"?"hráčov":settings.discipline==="doubles"?"dvojíc":"družstiev";
  const prefix=settings.discipline==="singles"?"Hráč":settings.discipline==="doubles"?"Dvojica":"Družstvo";
  const entries=names.split("\n").map(n=>n.trim()).filter(Boolean);
  let preview: ReturnType<typeof createDartsBracket> = [];
  let error="";
  try {
    if(!Number.isInteger(count)||count<2||count>256||entries.length>count) throw new Error("Skontrolujte kapacitu a počet účastníkov.");
    preview=createDartsBracket(Array.from({length:count},(_,i)=>entries[i]??prefix+" "+(i+1)),settings);
  } catch(e){error=e instanceof Error?e.message:"Neplatné nastavenia.";}
  return <form action={createTournament} className="rounded-3xl border bg-white p-6 shadow-card sm:p-10">
    <h2 className="text-xl font-extrabold">Šípkový turnaj</h2>
    <p className="mt-2 text-sm text-slate-600">Zadajte všetkých účastníkov pred vytvorením pavúka. Poradie mien určuje nasadenie. Všetci začínajú v rovnakom kole.</p>
    <input type="hidden" name="creationRequestId" value={creationRequestId}/><input type="hidden" name="sport" value="Šípky"/><input type="hidden" name="formatChoice" value="darts_knockout"/><input type="hidden" name="type" value="Pozvánkový"/><input type="hidden" name="visibility" value="Zobrazovať všetkým"/>{entries.map((name,i)=><input key={i} type="hidden" name="customTeams" value={name}/>)}
    <div className="mt-6 grid gap-5 sm:grid-cols-2">
      <label><span className="label">Názov turnaja</span><input name="name" required className="field"/></label>
      <label><span className="label">Dátum</span><input name="date" required className="field" type="date"/></label>
      <label><span className="label">Miesto</span><input name="place" required className="field"/></label>
      <label><span className="label">Kategória (voliteľná)</span><input name="category" className="field"/></label>
      <label><span className="label">Krajina</span><select name="country" required className="field" value={country} onChange={e=>setCountry(e.target.value as TournamentCountry)}>{Object.keys(REGIONS).map(c=><option key={c}>{c}</option>)}</select></label>
      <label><span className="label">Kraj</span><select name="region" required key={country} className="field">{REGIONS[country].map(r=><option key={r}>{r}</option>)}</select></label>
      <label><span className="label">Disciplína</span><select name="dartsDiscipline" required className="field" value={settings.discipline} onChange={e=>setSettings(s=>({...s,discipline:e.target.value as DartsSettings["discipline"]}))}><option value="singles">Jednotlivci</option><option value="doubles">Dvojice</option><option value="teams">Družstvá</option></select></label>
      <label><span className="label">Počet {label}</span><select name="teams" required className="field" value={count} onChange={e=>setCount(Number(e.target.value))}>{[2,4,8,16,32,64,128,256].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
      <label><span className="label">Počet terčov</span><input name="fields" required className="field" type="number" min={1} max={32} value={settings.boards} onChange={e=>setSettings(s=>({...s,boards:Number(e.target.value)}))}/></label>
      <label><span className="label">Začiatok turnaja</span><input name="startTime" required className="field" type="time" defaultValue="09:00"/></label>
      <label><span className="label">Štartovné (€)</span><input name="fee" required className="field" type="number" min={0} defaultValue={0}/></label>
      <label><span className="label">Herný režim</span><select name="dartsGame" required className="field" value={settings.game} onChange={e=>setSettings(s=>({...s,game:Number(e.target.value) as DartsSettings["game"]}))}>{[301,501,701].map(g=><option key={g}>{g}</option>)}</select></label>
      <label><span className="label">Ukončenie legu</span><select name="dartsOut" required className="field" value={settings.out} onChange={e=>setSettings(s=>({...s,out:e.target.value as DartsSettings["out"]}))}><option value="single">Single Out</option><option value="double">Double Out</option></select></label>
      <label><span className="label">Víťazné legy v základných kolách</span><input name="dartsLegs" required className="field" type="number" min={1} max={15} value={settings.legsToWin} onChange={e=>setSettings(s=>({...s,legsToWin:Number(e.target.value)}))}/></label>
      <label><span className="label">Víťazné legy v semifinále</span><input name="dartsSemiLegs" required className="field" type="number" min={1} max={15} value={settings.semifinalLegsToWin} onChange={e=>setSettings(s=>({...s,semifinalLegsToWin:Number(e.target.value)}))}/></label>
      <label><span className="label">Víťazné legy vo finále</span><input name="dartsFinalLegs" required className="field" type="number" min={1} max={15} value={settings.finalLegsToWin} onChange={e=>setSettings(s=>({...s,finalLegsToWin:Number(e.target.value)}))}/></label>
    </div>
    <h3 className="mt-8 font-extrabold">Vyraďovací pavúk</h3>
    <label className="mt-4 block"><span className="label">Mená {label} (jedno na riadok)</span><textarea className="field min-h-32" value={names} onChange={e=>setNames(e.target.value)}/></label><div aria-live="polite" className="mt-2 rounded-xl bg-slate-50 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{entries.length} / {count} účastníkov</strong><strong className={entries.length>count?"text-red-700":entries.length===count?"text-emerald-700":"text-slate-600"}>{entries.length>count? "Navyše: "+(entries.length-count):entries.length===count?"Kapacita naplnená":"Voľné miesta: "+(count-entries.length)}</strong></div><progress className="mt-2 w-full accent-emerald-600" value={Math.min(entries.length,count)} max={count}/></div>
    {error?<p role="alert" className="mt-4 text-red-700">{error}</p>:<div className="mt-5 rounded-xl bg-slate-50 p-4"><p className="font-bold">{preview.length} zápasov · bez predkola</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{Array.from(new Set(preview.map(m=>m.round))).map(round=><div key={round}><h4 className="mb-2 font-bold">{round===preview.at(-1)?.round?"Finále":"Kolo "+round}</h4>{preview.filter(m=>m.round===round).map(m=><div key={m.id} className="mb-2 rounded border bg-white p-2 text-sm">#{m.id} · {"name" in m.home?m.home.name:"Víťaz "+m.home.winnerOf} – {"name" in m.away?m.away.name:"Víťaz "+m.away.winnerOf}<p className="text-xs text-slate-500">Na {m.legsToWin} víťazných legov</p></div>)}</div>)}</div></div>}
    <TournamentSubmitButton className="btn-primary mt-6" disabled={Boolean(error)||entries.length!==count||entries.some(n=>n.length<2||n.length>180)||!creationRequestId} label="Vytvoriť šípkový turnaj"/>
  </form>;
}
