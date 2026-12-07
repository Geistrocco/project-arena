import { saveTrainingPublication } from "./actions";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TrainingCalendar, type CalendarEvent } from "./training-calendar";

type CalendarEventData = CalendarEvent & {
  status: string;
  nominated_count: number;
  accepted_count: number;
  declined_count: number;
  pending_count: number;
  present_count: number;
  absent_count: number;
  attendance_unmarked_count: number;
  can_manage: boolean;
};

type TrainingStat = {
  player_id: string;
  player_name: string;
  player_status: string;
  training_count: number;
  present_count: number;
  excused_count: number;
  unexcused_count: number;
  unconfirmed_count: number;
  attendance_rate: number | null;
};

const monthName = new Intl.DateTimeFormat("sk-SK", { month: "long", year: "numeric", timeZone: "UTC" });

function currentMonth() {
  const parts = new Intl.DateTimeFormat("en", { year: "numeric", month: "2-digit", timeZone: "Europe/Bratislava" }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

function normalizeMonth(value?: string) {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return currentMonth();
  return value;
}

function shiftMonth(month: string, difference: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, monthNumber - 1 + difference, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}`;
}

function seasonRange(season: string) {
  const match = season.match(/^(\d{4})\s*\/\s*(\d{2}|\d{4})$/);
  if (match) {
    const startYear = Number(match[1]);
    const endYear = match[2].length === 2 ? Math.floor(startYear / 100) * 100 + Number(match[2]) : Number(match[2]);
    return { from: `${startYear}-07-01`, to: `${endYear}-06-30` };
  }
  const now = new Date();
  const year = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return { from: `${year}-07-01`, to: `${year + 1}-06-30` };
}

export default async function TeamCalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ mesiac?: string; stav?: string; statistika?: string }>;
}) {
  const { teamId } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) notFound();
  const month = normalizeMonth(query.mesiac);
  const [year, monthNumber] = month.split("-").map(Number);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = typeof auth?.claims?.sub === "string" ? auth.claims.sub : null;
  if (!userId) redirect("/prihlasenie");

  const [{ data: team }, { data: calendarData, error }, { data: membership }, { data: role }] = await Promise.all([
    supabase.from("club_teams").select("id, name, category, season").eq("id", teamId).maybeSingle(),
    supabase.rpc("get_team_calendar_events", { p_team_id: teamId, p_month: `${month}-01` }),
    supabase.from("team_memberships").select("role").eq("team_id", teamId).eq("user_id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
  ]);
  if (!team) notFound();
  if (error) redirect(`/timy/${teamId}`);

  const events = (calendarData as CalendarEventData[] | null) ?? [];
  const canManage = Boolean(membership && ["coach", "manager", "club_admin"].includes(membership.role)) || Boolean(role && ["owner", "admin"].includes(role.role));
  const season = seasonRange(team.season);
  const monthly = query.statistika === "mesiac";
  const range = monthly ? { from: `${month}-01`, to: `${month}-${new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()}` } : season;
  let stats: TrainingStat[] = [];
  let statsError = false;
  let publication: { weekday: number; publish_time: string } | null = null;
  if (canManage) {
    const { data: settings } = await supabase.rpc("get_training_publication_settings", { p_team_id: teamId });
    publication = settings as { weekday: number; publish_time: string } | null;
    const { data, error: trainingStatsError } = await supabase.rpc("get_team_training_stats_v2", { p_team_id: teamId, p_from: range.from, p_to: range.to });
    stats = (data as TrainingStat[] | null) ?? [];
    statsError = Boolean(trainingStatsError);
  }

  const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const days = Array.from({ length: firstWeekday + daysInMonth }, (_, index) => index < firstWeekday ? null : index - firstWeekday + 1);
  const titleMonth = monthName.format(new Date(Date.UTC(year, monthNumber - 1, 1)));

  return <section className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
    <Link className="text-sm font-bold text-arena-700" href={`/timy/${teamId}/prehlad`}>← Späť na prehľad tímu</Link>
    <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="eyebrow">{team.name}</p><h1 className="mt-2 text-3xl font-extrabold text-ink">Tímový kalendár</h1><p className="mt-2 text-slate-600">{team.category} · sezóna {team.season}</p></div>
      <p className="rounded-xl bg-arena-50 px-4 py-3 text-sm font-bold text-arena-800">Klikni na deň a pozri si jeho program</p>
    </div>

    {query.stav === "trening-vytvoreny" && <p className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 font-bold text-emerald-800">Tréning bol pridaný pre všetkých aktívnych hráčov tímu. Potvrdzovanie sa otvorí podľa nastavenia zverejňovania tímu.</p>}

    {query.stav === "zverejnovanie-ulozene" && <p role="status" className="mt-6 rounded-2xl bg-emerald-50 p-4 font-bold text-emerald-800">Nastavenie je uložené. Už otvorené potvrdenia zostávajú otvorené.</p>}
    {canManage && <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5" id="zverejnovanie"><summary className="cursor-pointer font-extrabold text-ink">Administrácia · zverejňovanie tréningov</summary><p className="mt-3 text-sm text-slate-600">Vyber deň a čas, keď sa otvorí potvrdzovanie programu na nasledujúci pondelok až nedeľu. Čas platí pre Slovensko. Program v kalendári zostáva viditeľný dopredu. Zmena neuzavrie už otvorené potvrdenia.</p>{publication ? <form action={saveTrainingPublication} className="mt-4 flex flex-wrap items-end gap-4"><input name="teamId" type="hidden" value={teamId}/><input name="month" type="hidden" value={month}/><label className="font-bold text-ink">Deň<select className="input mt-2" name="weekday" defaultValue={publication.weekday}>{["Pondelok", "Utorok", "Streda", "Štvrtok", "Piatok", "Sobota", "Nedeľa"].map((day, index) => <option key={day} value={index + 1}>{day}</option>)}</select></label><label className="font-bold text-ink">Čas<input className="input mt-2" type="time" name="publishTime" required defaultValue={publication.publish_time}/></label><button className="btn-primary" type="submit">Uložiť nastavenie</button></form> : <p role="alert" className="mt-3 text-red-700">Nastavenie sa nepodarilo načítať. Obnov stránku.</p>}</details>}

    <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <Link aria-label="Predchádzajúci mesiac" className="btn-secondary px-4" href={`?mesiac=${shiftMonth(month, -1)}${monthly ? "&statistika=mesiac" : ""}`}>←</Link>
        <h2 className="text-xl font-extrabold capitalize text-ink">{titleMonth}</h2>
        <Link aria-label="Nasledujúci mesiac" className="btn-secondary px-4" href={`?mesiac=${shiftMonth(month, 1)}${monthly ? "&statistika=mesiac" : ""}`}>→</Link>
      </div>

      <div className="mt-5"><TrainingCalendar key={month} canManage={canManage} days={days} events={events} month={month} teamId={teamId}/></div>
    </div>

    {canManage && <TrainingStatistics stats={stats} error={statsError} season={team.season}
      month={month} titleMonth={titleMonth} monthly={monthly}/>}
  </section>;
}

function TrainingStatistics({ stats, error, season, month, titleMonth, monthly }: {
  stats: TrainingStat[];
  error: boolean;
  season: string;
  month: string;
  titleMonth: string;
  monthly: boolean;
}) {
  const withData = stats.filter(player => Number(player.training_count) > 0);
  const totals = withData.reduce((sum, player) => ({
    entries: sum.entries + Number(player.training_count),
    present: sum.present + Number(player.present_count),
    pending: sum.pending + Number(player.unconfirmed_count),
  }), { entries: 0, present: 0, pending: 0 });
  const rate = totals.entries ? Math.round(totals.present * 1000 / totals.entries) / 10 : 0;
  const percent = new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 1 });
  return (
    <section id="statistiky" className="mt-8 scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Sezóna {season}</p>
          <h2 className="mt-2 text-2xl font-extrabold text-ink">Tréningová účasť</h2>
          <p className="mt-1 text-sm text-slate-600">Ukončené tréningy · {monthly ? titleMonth : "celá sezóna"}</p>
        </div>
        <nav aria-label="Obdobie tréningovej účasti" className="flex flex-wrap gap-2">
          <Link aria-current={!monthly ? "true" : undefined} className={monthly ? "btn-secondary" : "btn-primary"} href={`?mesiac=${month}#statistiky`}>Celá sezóna</Link>
          <Link aria-current={monthly ? "true" : undefined} className={monthly ? "btn-primary" : "btn-secondary"} href={`?mesiac=${month}&statistika=mesiac#statistiky`}>{titleMonth}</Link>
        </nav>
      </div>
      {error ? <p role="alert" className="mt-5 text-red-700">Štatistiku sa nepodarilo načítať. Skús obnoviť stránku.</p> : totals.entries === 0 ? (
        <p className="mt-5 rounded-xl bg-slate-50 p-4 text-slate-600">Za toto obdobie zatiaľ nie sú ukončené tréningy s nominovanými hráčmi.</p>
      ) : (
        <>
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-emerald-50 p-4"><dt className="text-sm font-bold text-emerald-900">Tímová účasť podľa evidencie</dt><dd className="mt-1 text-2xl font-black text-emerald-900">{percent.format(rate)} %</dd></div>
            <div className="rounded-2xl bg-slate-50 p-4"><dt className="text-sm font-bold text-slate-700">Nominácie na tréning</dt><dd className="mt-1 text-2xl font-black">{totals.entries}</dd></div>
            <div className="rounded-2xl bg-amber-50 p-4"><dt className="text-sm font-bold text-amber-900">Bez odpovede alebo záznamu</dt><dd className="mt-1 text-2xl font-black text-amber-900">{totals.pending}</dd></div>
          </dl>
          <p className="mt-4 text-sm text-slate-600">Účasť preberá odpoveď rodiča. Ak tréner zaznamená skutočnú dochádzku, použije sa jeho záznam. Zdroj vidíš v detaile tréningu.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Účasť jednotlivých hráčov</caption>
              <thead><tr className="border-b text-xs text-slate-600">
                <th scope="col" className="px-3 py-3">Hráč</th>
                {["Tréningy", "Prítomnosť", "Ospravedlnené", "Neospravedlnené", "Bez záznamu", "Účasť"].map(label =>
                  <th scope="col" key={label} className="px-3 py-3 text-center">{label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-100">{stats.map(player => (
                <tr key={player.player_id} className="text-slate-700">
                  <th scope="row" className="px-3 py-3 font-bold">{player.player_name}{player.player_status === "inactive" && <span className="ml-2 text-xs font-normal text-slate-500">neaktívny</span>}</th>
                  <td className="px-3 py-3 text-center">{player.training_count}</td>
                  <td className="px-3 py-3 text-center font-bold text-emerald-700">{player.present_count}</td>
                  <td className="px-3 py-3 text-center">{player.excused_count}</td>
                  <td className="px-3 py-3 text-center">{player.unexcused_count}</td>
                  <td className="px-3 py-3 text-center">{player.unconfirmed_count}</td>
                  <td className="px-3 py-3 text-center font-bold">{player.attendance_rate === null ? "—" : `${percent.format(player.attendance_rate)} %`}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <details className="mt-4 text-sm text-slate-600">
            <summary className="cursor-pointer font-semibold">Ako sa počíta účasť?</summary>
            <p className="mt-2">Percento je podiel prítomností na všetkých ukončených tréningoch, na ktoré bol hráč nominovaný. Tímový výsledok vychádza zo súčtu týchto nominácií. Zrušené a budúce tréningy sa nepočítajú.</p>
          </details>
        </>
      )}
    </section>
  );
}
