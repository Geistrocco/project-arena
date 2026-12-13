import { DartsTournamentView } from "@/components/darts-tournament-view";
import { TournamentCoverPicker } from "@/components/tournament-cover-picker";
import { saveTournamentCover } from "./cover-actions";
import {TournamentInvitations} from "@/components/tournament-invitations";
import {TournamentWorkflow} from "@/components/tournament-workflow";
import { TournamentIncidentsPanel } from "@/components/tournament-incidents";
import { TournamentTieDecisions } from "@/components/tournament-tie-decisions";
import { TournamentApplications } from "@/components/tournament-applications";
import Link from "next/link";
import { ArrowIcon, CalendarIcon, CheckIcon, PinIcon, TrophyIcon, UsersIcon } from "@/components/icons";
import { notFound } from "next/navigation";
import { TournamentPlan } from "@/components/tournament-plan";
import { TournamentScorekeepers } from "@/components/tournament-scorekeepers";
import { getTournamentPlan } from "@/lib/tournament-plan-data";
import { getTournamentBySlug } from "@/lib/tournaments";
import { TournamentResultLock } from "@/components/tournament-result-lock";
import { TournamentResultStatus } from "@/components/tournament-result-status";

export const metadata = { title: "Administrácia turnaja" };

export default async function TournamentAdministration({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ stav?: string; pozvanky?: string; obal?: string }> }) {
  const { slug } = await params;
  const query = await searchParams;
  const [tournament, plan] = await Promise.all([getTournamentBySlug(slug), getTournamentPlan(slug)]);
  if (!tournament || !plan?.canScore) notFound();
  const finished = plan.matches.filter(match=>match.status==="finished"&&match.home_score!==null&&match.away_score!==null).length;
  const teams = new Set(plan.groups.flatMap((group) => group.teams.map((team) => team.team_name))).size;
  const dateTime = new Intl.DateTimeFormat("sk-SK", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Bratislava" });

  const matchCount = plan.matches.length;
  const completion = matchCount ? Math.round(finished * 100 / matchCount) : 0;
  const isDarts = tournament.sport === "Šípky" && Boolean(plan.darts);
  const teamTournament = !isDarts && plan.canManage && tournament.sport !== "Tenis";
  const navigation = [
    { label: "Prehľad", href: "#prehlad" },
    ...(teamTournament ? [
      { label: "Pozvánky", href: "#pozvanky" },
      { label: "Prihlášky tímov", href: "#prihlaska" },
      { label: "Rozlosovanie", href: `/turnaje/${slug}/rozlosovanie` },
    ] : []),
    { label: isDarts ? "Pavúk a výsledky" : "Zápasy a výsledky", href: "#zapasy" },
    ...(plan.canManage ? [
      { label: "Poverené osoby", href: "#poverenia" },
      { label: "História zmien", href: "#historia" },
    ] : []),
  ];

  return <section className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
    {query.stav === "upraveny" && <p className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 font-bold text-emerald-800" role="status">Zmeny turnaja boli uložené a harmonogram bol aktualizovaný.</p>}
    <header id="prehlad" className="scroll-mt-28 overflow-hidden rounded-[2rem] bg-[#13291f] px-6 py-7 text-white sm:px-10 sm:py-10">
      <Link className="inline-flex text-sm font-bold text-emerald-100/80 hover:text-white" href="/moje-turnaje">← Moje turnaje</Link>
      <div className="mt-7 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-bold text-emerald-200">{plan.canManage ? "Administrácia turnaja" : "Zadávanie výsledkov"}</p>
          <h1 className="mt-2 break-words text-3xl font-black tracking-tight sm:text-5xl">{tournament.name}</h1>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-emerald-50">
            <span className="inline-flex items-center gap-2"><CalendarIcon className="size-4"/>{tournament.displayDate}</span>
            <span className="inline-flex items-center gap-2"><PinIcon className="size-4"/>{tournament.city}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link className="btn-secondary bg-white/95" href={`/turnaje/${slug}`}>Stránka turnaja <ArrowIcon className="size-4"/></Link>
          {plan.canManage && !plan.lockedAt && <Link className="btn-primary" href={`/turnaje/${slug}/upravit`}>Upraviť turnaj</Link>}
        </div>
      </div>
    </header>

    <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[12rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="min-w-0">
        <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 lg:sticky lg:top-24 lg:flex-col" aria-label="Rýchla navigácia administráciou">
          {navigation.map(item => <Link key={item.href} href={item.href} className="flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline focus-visible:outline-emerald-600">
            {item.label}<ArrowIcon className="hidden size-4 shrink-0 lg:block"/>
          </Link>)}
        </nav>
      </aside>
      <div className="min-w-0">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat icon={<UsersIcon/>} label={isDarts ? "Účastníci v rozpise" : tournament.sport === "Tenis" ? "Hráči / dvojice v rozpise" : "Miesta v rozpise"} value={String(teams)} />
          <Stat icon={<CalendarIcon/>} label="Zápasy v rozpise" value={String(matchCount)} />
          <Stat icon={<CheckIcon/>} label="Výsledky zapísané" value={String(finished)} />
          <Stat icon={<TrophyIcon/>} label="Zápasy bez výsledku" value={String(matchCount - finished)} />
        </div>
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="priebeh-turnaja">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="priebeh-turnaja" className="text-lg font-extrabold">Priebeh turnaja</h2>
            <p className="text-sm font-semibold tabular-nums text-slate-600">{finished} z {matchCount} zápasov</p>
          </div>
          {matchCount > 0 ? <>
            <progress className="mt-3 block h-3 w-full overflow-hidden rounded-full accent-emerald-600 [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:bg-emerald-600 [&::-moz-progress-bar]:bg-emerald-600" aria-labelledby="priebeh-turnaja" value={finished} max={matchCount}/>
            <p className="mt-2 text-sm font-bold text-emerald-800">{completion} % so zapísaným výsledkom</p>
          </> : <p className="mt-2 text-sm text-slate-600">Rozpis zatiaľ neobsahuje zápasy.</p>}
        </section>

        {plan.canManage && <details id="obal-turnaja" open={query.obal ? true : undefined} className="mt-4 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5">
          <summary className="cursor-pointer font-extrabold">Obrázok turnaja</summary>
          <p className="mt-3 text-sm text-slate-600">Nahraj logo klubu alebo titulnú fotografiu. Logá a bežné obrázky sa zobrazia celé, široké bannery vyplnia kartu. JPG, PNG alebo WebP do 3 MB.</p>
          {query.obal && <p role="status" className="mt-2 text-sm font-bold">
            {query.obal === "ulozene" ? "Fotka bola uložená." : query.obal === "skica" ? "Karta používa predvolenú skicu." : query.obal === "format" ? "Vyber obrázok v podporovanom formáte do 3 MB." : "Obrázok sa nepodarilo zmeniť."}
          </p>}
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <form action={saveTournamentCover.bind(null, slug)} className="flex flex-wrap items-end gap-2">
              <TournamentCoverPicker/>
              <button type="submit" className="btn-primary">Uložiť fotku</button>
            </form>
            <form action={saveTournamentCover.bind(null, slug)}>
              <button type="submit" name="coverAction" value="remove" className="btn-secondary">Použiť predvolenú skicu</button>
            </form>
          </div>
        </details>}
        {teamTournament && <TournamentWorkflow slug={slug} date={tournament.date} finished={finished} matchCount={matchCount} locked={Boolean(plan.lockedAt)}/>}
        <div className="mt-8"><TournamentResultStatus lockedAt={plan.lockedAt} finished={plan.matches.length > 0 && finished === plan.matches.length} /></div>
        {plan.canManage && <div id="potvrdenie-vysledkov" className="scroll-mt-40"><TournamentResultLock slug={slug} lockedAt={plan.lockedAt} unfinished={plan.matches.filter((m) => m.status !== "finished" || m.home_score === null || m.away_score === null).length} matchCount={plan.matches.length} /></div>}
        {!isDarts && plan.canManage && tournament.sport !== "Tenis" && <TournamentInvitations slug={slug} filter={query.pozvanky}/>}
        {!isDarts && plan.canManage && tournament.sport !== "Tenis" && <div className="mt-8"><TournamentApplications slug={slug} admin/></div>}
        {!isDarts && plan.canManage && tournament.sport !== "Tenis" && <TournamentIncidentsPanel slug={slug} groups={plan.groups} matches={plan.matches} incidents={plan.incidents} locked={Boolean(plan.lockedAt)} sport={tournament.sport}/>}
        {!isDarts && plan.canManage && <TournamentTieDecisions slug={slug} groups={plan.groups} matches={plan.matches} locked={Boolean(plan.lockedAt)}/>}
        <div id="zapasy" className="mt-10 scroll-mt-40">{isDarts ? <><DartsTournamentView matches={plan.matches} groups={plan.groups} settings={plan.darts}/><p className="rounded-xl bg-amber-50 p-4 text-sm">Zadávanie výsledkov šípok bude dostupné po dokončení bezpečnej validácie legov.</p></> : <TournamentPlan incidents={plan.incidents} embedded slug={slug} groups={plan.groups} matches={plan.matches} canManage={plan.canManage} canScore={plan.canScore && !plan.lockedAt} resultsLocked={Boolean(plan.lockedAt)} />}</div>

        {plan.canManage && <div id="poverenia" className="mt-10 grid scroll-mt-40 gap-8 xl:grid-cols-[1.2fr_0.8fr]">
          <TournamentScorekeepers embedded slug={slug} scorekeepers={plan.scorekeepers} />
          <section id="historia" className="scroll-mt-40 rounded-3xl border border-slate-200 bg-white p-6 shadow-card sm:p-8"><h2 className="mt-2 text-2xl font-extrabold">História zmien</h2><p className="mt-2 text-sm text-slate-600">Posledné zmeny výsledkov a oprávnení.</p><div className="mt-6 space-y-4">{plan.auditEvents.map((event) => <div className="border-b border-slate-100 pb-4 last:border-0 last:pb-0" key={event.id}><div className="flex items-start justify-between gap-3"><p className="font-bold text-ink">{event.title}</p><time className="shrink-0 text-xs text-slate-400">{dateTime.format(new Date(event.createdAt))}</time></div><p className="mt-1 text-sm text-slate-600">{event.detail}</p></div>)}{plan.auditEvents.length === 0 && <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Zatiaľ nebola zaznamenaná žiadna zmena.</p>}</div></section>
        </div>}
      </div>
    </div>
  </section>;
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-800">{icon}</span>
    <p className="mt-3 text-3xl font-black tabular-nums text-ink">{value}</p>
    <p className="mt-1 text-sm font-semibold text-slate-600">{label}</p>
  </div>;
}
