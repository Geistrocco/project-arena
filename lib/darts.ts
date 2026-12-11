export type DartsDiscipline = "singles" | "doubles" | "teams";
export type DartsSettings = { discipline: DartsDiscipline; game: 301 | 501 | 701; out: "single" | "double"; legsToWin: number; semifinalLegsToWin: number; finalLegsToWin: number; boards: number };
export type DartsEntry = { name: string } | { winnerOf: number };
export type DartsMatch = { id: number; round: number; home: DartsEntry; away: DartsEntry; legsToWin: number };

export function createDartsBracket(names: string[], settings: DartsSettings): DartsMatch[] {
  const count = names.length;
  if (!Number.isInteger(count) || count < 2 || count > 256 || names.some(n => !n.trim()) || new Set(names.map(n => n.trim().toLowerCase())).size !== count) throw new Error("Zadajte 2 až 256 rôznych účastníkov.");
  if (!["singles", "doubles", "teams"].includes(settings.discipline) || ![301,501,701].includes(settings.game) || !["single","double"].includes(settings.out) || ![settings.legsToWin,settings.semifinalLegsToWin,settings.finalLegsToWin].every(n => Number.isInteger(n) && n >= 1 && n <= 15) || !Number.isInteger(settings.boards) || settings.boards < 1 || settings.boards > 32) throw new Error("Neplatné pravidlá šípkového turnaja.");
  const size = 2 ** Math.ceil(Math.log2(count));
  let seeds = [1];
  for (let n = 2; n <= size; n *= 2) seeds = seeds.flatMap(seed => [seed, n + 1 - seed]);
  let entries: (DartsEntry | null)[] = seeds.map(seed => seed <= count ? { name: names[seed - 1].trim() } : null);
  const matches: DartsMatch[] = [];
  let round = 1;
  while (entries.length > 1) {
    const next: (DartsEntry | null)[] = [];
    for (let i = 0; i < entries.length; i += 2) {
      const home = entries[i], away = entries[i + 1];
      if (!home || !away) { next.push(home ?? away); continue; }
      const id = matches.length + 1;
      matches.push({ id, round, home, away, legsToWin: entries.length === 2 ? settings.finalLegsToWin : entries.length === 4 ? settings.semifinalLegsToWin : settings.legsToWin });
      next.push({ winnerOf: id });
    }
    entries = next;
    round++;
  }
  return matches;
}

export function dartsWinner(home: number, away: number, target: number): "home" | "away" {
  if (!Number.isInteger(target) || target < 1 || target > 15 || ![home,away].every(n => Number.isInteger(n) && n >= 0) || Math.max(home,away) !== target || Math.min(home,away) >= target) throw new Error("Zadajte platný výsledok dohraného zápasu v legoch.");
  return home > away ? "home" : "away";
}
