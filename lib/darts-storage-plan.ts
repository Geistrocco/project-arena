import { createDartsBracket, type DartsSettings } from "./darts";

// Legacy storage requires non-null time and board values. They are placeholders,
// not a timed schedule; darts UI must use rounds and readiness instead.
export function createDartsStoragePlan(names: string[], capacity: number, startTime: string, settings: DartsSettings) {
  if (!Number.isInteger(capacity) || capacity < 2 || capacity > 256 || names.length > capacity || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) throw new Error("Neplatná kapacita alebo začiatok.");
  if (names.some(n=>n.trim().length<2||n.trim().length>180)) throw new Error("Meno musí mať 2 až 180 znakov.");
  const prefix = settings.discipline === "singles" ? "Hráč" : settings.discipline === "doubles" ? "Dvojica" : "Družstvo";
  const participants = Array.from({length:capacity},(_,i)=>names[i]?.trim() ?? prefix+" "+(i+1));
  const bracket = createDartsBracket(participants,settings);
  const rounds = new Map<number,number>();
  return {
    groups:[{code:"P",name:"Účastníci",sort_order:1}],
    teams:participants.map((team_name,i)=>({group_code:"P",slot_number:i+1,team_name})),
    matches:bracket.map(m=>{
      const index=rounds.get(m.round)??0; rounds.set(m.round,index+1);
      return {group_code:null,phase:"playoff" as const,round_number:m.round,match_number:m.id,
        starts_at:startTime,field_number:index%settings.boards+1,
        home_team_name:"name" in m.home?m.home.name:null,away_team_name:"name" in m.away?m.away.name:null,
        home_source:"winnerOf" in m.home?"Víťaz zápasu "+m.home.winnerOf:null,
        away_source:"winnerOf" in m.away?"Víťaz zápasu "+m.away.winnerOf:null};
    }),
    format_settings:{darts:settings},
  };
}
