import { TeamAnnouncementPanel, type TeamAnnouncement } from "@/components/team-announcement";
import { respondToNomination } from "../nominacie/actions";
import {PlayerRequestAlert} from "@/components/player-request-alert";
import {StaffJoinRequests,TeamJoinLinkManager} from "@/components/family-team-joining";
import type {StaffJoinRequestPage,StaffJoinLink} from "@/lib/family-team-joining";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowIcon, CalendarIcon, TrophyIcon, UsersIcon } from "@/components/icons";
import { getMyTeams } from "@/lib/my-teams";
import { createClient } from "@/lib/supabase/server";

type Nomination = {
  nomination_id: string;
  title: string;
  event_type: "match" | "tournament" | "training" | "other";
  starts_at: string;
  location: string | null;
  status: string;
  pending_count: number;
  accepted_count: number;
  declined_count: number;
};

const staffRoleNames = { coach: "Tréner", manager: "Vedúci tímu", club_admin: "Administrátor klubu", platform_admin: "Administrátor platformy" } as const;
const eventNames = { match: "Zápas", tournament: "Turnaj", training: "Tréning", other: "Iná udalosť" } as const;
const dateTime = new Intl.DateTimeFormat("sk-SK", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Bratislava" });

type ChildResponse = {
  player_id: string;
  player_name: string;
  is_nominated: boolean;
  can_respond: boolean;
  response: "pending" | "accepted" | "declined" | null;
};

export default async function TeamDashboardPage({ params, searchParams }: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ pohlad?: string; stav?: string }>;
}) {
  const { teamId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) notFound();
  const { userId, teams } = await getMyTeams();
  if (!userId) redirect("/prihlasenie");
  const team = teams.find((item) => item.id === teamId);
  if (!team) redirect("/moj-tim");

  const query = await searchParams;
  const canManage = Boolean(team.staffRole) && (query.pohlad !== "deti" || !team.ownPlayerIds.length);
  const supabase = await createClient();
  const [{ data, error }, { data: unread }, pinnedAnnouncement] = await Promise.all([
    supabase.rpc("get_team_nominations", { p_team_id: teamId }),
    supabase.rpc("get_team_chat_unread_count", { p_team_id: teamId }),
    supabase.rpc("get_pinned_team_announcement", { p_team_id: teamId }),
  ]);
  if (error) throw new Error("Tímový prehľad sa nepodarilo načítať.");
  const [joinRequests,joinLinks]=canManage?await Promise.all([supabase.rpc("get_staff_join_requests",{p_team:teamId,p_offset:0}),supabase.rpc("get_staff_team_join_links",{p_team:teamId})]):[{data:null,error:null},{data:[],error:null}];
  const joinQueue=joinRequests.data as StaffJoinRequestPage|null;
  const announcement = (pinnedAnnouncement.data as TeamAnnouncement[] | null)?.[0];
  if (announcement && !canManage) announcement.recipients = [];
  const nominations = (data as Nomination[] | null) ?? [];
  const now = new Date().getTime();
  const upcoming = nominations
    .filter((item) => item.status === "open" && new Date(item.starts_at).getTime() >= now)
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  const nextEvent = upcoming[0];
  const nextRoster = canManage && nextEvent
    ? await supabase.rpc("get_nomination_roster_v3", { p_nomination_id: nextEvent.nomination_id })
    : null;
  const nextPlayers = nextRoster?.error ? null : nextRoster?.data as ChildResponse[] | null | undefined;

  const childEvents = !canManage && team.ownPlayerIds.length
    ? await Promise.all(upcoming.slice(0, 8).map(async event => {
      const { data, error } = await supabase.rpc("get_nomination_roster_v3", { p_nomination_id: event.nomination_id });
      return {
        event,
        error,
        children: ((data ?? []) as ChildResponse[]).filter(player =>
          team.ownPlayerIds.includes(player.player_id) && player.is_nominated
          && (event.event_type !== "training" || player.can_respond)),
      };
    }))
    : [];
  const visibleChildEvents = childEvents.filter(item => item.children.length > 0);
  const pending = visibleChildEvents.flatMap(item => item.children)
    .filter(child => child.can_respond && child.response === "pending").length;

  return <section className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
    {teams.length > 1 && <Link className="text-sm font-bold text-arena-700" href="/moj-tim">← Všetky moje tímy</Link>}
    <div className={`${teams.length > 1 ? "mt-5" : ""} flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between`}><div><p className="eyebrow">{canManage && team.staffRole ? staffRoleNames[team.staffRole] : "Rodičovský prístup"}</p><h1 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">{team.name}</h1><p className="mt-2 text-slate-600">{team.category} · sezóna {team.season}</p>{team.ownPlayerNames.length > 0 && <p className="mt-2 text-sm font-semibold text-arena-800">Moje {team.ownPlayerNames.length === 1 ? "dieťa" : "deti"}: {team.ownPlayerNames.join(", ")}</p>}</div>{canManage && <div className="space-y-3 sm:max-w-md">{joinRequests.error?<p role="alert" className="text-sm text-red-700">Žiadosti sa nepodarilo načítať.</p>:<PlayerRequestAlert teamOnly count={joinQueue?.total??0} href={`/ziadosti-hracov?tim=${teamId}`}/>}<div className="flex flex-wrap gap-3"><Link className="btn-secondary" href={`/timy/${teamId}/nominacie#nova-nominacia`}>Nová nominácia</Link><Link className="btn-primary" href={`/timy/${teamId}/kalendar`}>Pridať tréning</Link></div></div>}</div>

    {team.staffRole && team.ownPlayerIds.length > 0 && <nav aria-label="Pohľad na tím" className="mt-6 flex flex-wrap gap-2">
      <Link aria-current={canManage ? "page" : undefined} className={canManage ? "btn-primary" : "btn-secondary"} href={`/timy/${teamId}/prehlad`}>Správa tímu</Link>
      <Link aria-current={!canManage ? "page" : undefined} className={!canManage ? "btn-primary" : "btn-secondary"} href={`/timy/${teamId}/prehlad?pohlad=deti`}>Moje deti</Link>
    </nav>}

    {(team.staffRole === "coach" || team.ownPlayerIds.length > 0) && <Link className="btn-secondary mt-6" href={`/timy/${teamId}/spravy`}>{canManage && team.staffRole === "coach" ? "Súkromné správy" : "Napísať trénerovi"}</Link>}

    {pinnedAnnouncement.error
      ? <p role="status" className="mt-6 text-sm text-slate-600">Oznam tímu sa nepodarilo načítať.</p>
      : <TeamAnnouncementPanel teamId={teamId} announcement={announcement} canManage={canManage}/>}

    {canManage ? (
      <section className="mt-8 rounded-3xl bg-ink p-6 text-white shadow-sm sm:p-8">
        {nextEvent ? <>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-arena-400">Najbližšie · {eventNames[nextEvent.event_type]}</p>
              <h2 className="mt-3 text-2xl font-extrabold">{nextEvent.title}</h2>
              <p className="mt-2 text-slate-300">{dateTime.format(new Date(nextEvent.starts_at))}{nextEvent.location ? ` · ${nextEvent.location}` : ""}</p>
            </div>
            <Link className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-extrabold text-ink hover:bg-slate-100" href={`/nominacie/${nextEvent.nomination_id}`}>Otvoriť detail <ArrowIcon className="h-4 w-4"/></Link>
          </div>
          <div className="mt-5 grid items-start gap-2 sm:grid-cols-3">
            <ResponseGroup label="Prídu" tone="bg-emerald-400/20 text-emerald-100" count={nextEvent.accepted_count} players={nextPlayers?.filter(player => player.is_nominated && player.response === "accepted")}/>
            <ResponseGroup label="Neprídu" tone="bg-rose-400/20 text-rose-100" count={nextEvent.declined_count} players={nextPlayers?.filter(player => player.is_nominated && player.response === "declined")}/>
            <ResponseGroup label="Čaká sa" tone="bg-amber-300/20 text-amber-100" count={nextEvent.pending_count} players={nextPlayers?.filter(player => player.is_nominated && player.response === "pending")}/>
          </div>
          {nextRoster?.error && <p className="mt-3 text-sm text-slate-300" role="status">Mená sa nepodarilo načítať. Skús otvoriť detail udalosti.</p>}
        </> : <>
          <p className="text-xs font-extrabold uppercase tracking-widest text-arena-400">Najbližšia udalosť</p>
          <h2 className="mt-3 text-2xl font-extrabold">Kalendár je zatiaľ voľný</h2>
        </>}
      </section>
    ) : <section id="udalosti-deti" className="mt-8 scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">Najbližšie udalosti detí</h2>
        {pending > 0 && <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-950">Na odpoveď: {pending}</span>}
      </div>
      {query.stav === "odpoved-ulozena" && <p className="mt-3 font-semibold text-emerald-800" role="status">Odpoveď bola uložená.</p>}
      {childEvents.some(item => item.error) && <p className="mt-3 text-sm text-red-700" role="alert">Niektoré udalosti sa nepodarilo načítať.</p>}
      {!visibleChildEvents.length && <p className="mt-3 text-slate-600">V najbližšom rozpise zatiaľ nie sú zverejnené udalosti pre tvoje deti.</p>}
      <div className="mt-4 space-y-3">
        {visibleChildEvents.map(({ event, children }) => (
          <article key={event.nomination_id} className="rounded-2xl border border-slate-200 p-4">
            <Link className="font-extrabold text-arena-800 hover:underline" href={`/nominacie/${event.nomination_id}`}>{event.title}</Link>
            <p className="mt-1 text-sm text-slate-600">{eventNames[event.event_type]} · {dateTime.format(new Date(event.starts_at))}{event.location ? ` · ${event.location}` : ""}</p>
            {children.map(child => <div key={child.player_id} className="mt-3 border-t border-slate-100 pt-3">
              <p className="font-bold">{child.player_name} <span className="text-sm font-normal text-slate-600">· {team.category}</span></p>
              <p className="mt-1 text-sm text-slate-600">{child.response === "accepted" ? "Účasť potvrdená" : child.response === "declined" ? "Nezúčastní sa" : "Čaká na tvoju odpoveď"}</p>
              {child.can_respond && child.response === "pending" && <div className="mt-3 flex flex-wrap items-start gap-3">
                <form action={respondToNomination}>
                  <ResponseFields event={event} teamId={teamId} playerId={child.player_id} response="accepted"/>
                  <button className="btn-primary" type="submit">Potvrdiť účasť</button>
                </form>
                <details>
                  <summary className="btn-secondary cursor-pointer">Nezúčastní sa</summary>
                  <form action={respondToNomination} className="mt-2 space-y-2">
                    <ResponseFields event={event} teamId={teamId} playerId={child.player_id} response="declined"/>
                    <label className="block text-sm font-semibold">Dôvod neprítomnosti<input className="input mt-1" name="reason" required minLength={2} maxLength={500}/></label>
                    <button className="btn-secondary" type="submit">Uložiť neprítomnosť</button>
                  </form>
                </details>
              </div>}
            </div>)}
          </article>
        ))}
      </div>
      <Link className="btn-secondary mt-5" href="/treningy">Týždenný prehľad tréningov</Link>
    </section>}

    <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
      <DashboardCard href={`/timy/${teamId}/kalendar`} icon={<CalendarIcon />} title="Kalendár" text={canManage && nextEvent ? `Najbližšie ${dateTime.format(new Date(nextEvent.starts_at))}` : "Tréningy, zápasy a turnaje"} />
      <DashboardCard href={`/timy/${teamId}/nominacie`} icon={<TrophyIcon />} title="Nominácie" text={canManage && upcoming.length > 0 ? `${upcoming.length} ${upcoming.length === 1 ? "otvorená udalosť" : "otvorené udalosti"}` : "Prehľad nominácií tímu"} badge={canManage ? upcoming.reduce((sum, item) => sum + Number(item.pending_count), 0) : undefined} />
      <DashboardCard href={`/timy/${teamId}/chat`} icon={<UsersIcon />} title="Chat" text="Správy tímu a dôležité oznamy" badge={Number(unread ?? 0)} />
      <DashboardCard href={`/timy/${teamId}`} icon={<UsersIcon />} title="Hráči" text={`${team.activePlayerCount} aktívnych hráčov`} />
      <DashboardCard href={canManage ? `/timy/${teamId}/kalendar#statistiky` : `/timy/${teamId}/kalendar`} icon={<ArrowIcon />} title={canManage ? "Dochádzka a odpovede" : "Účasť"} text={canManage ? "Sezónne štatistiky hráčov" : "Otvor kalendár tímu"} />
    </div>

    {canManage && <div className="mt-6 space-y-5">
      {joinRequests.error ? <p role="alert">Žiadosti sa nepodarilo načítať.</p> : <><Link className="btn-secondary" href={`/ziadosti-hracov?tim=${teamId}`}>Všetky žiadosti hráčov ({joinQueue?.total??0})</Link><StaffJoinRequests requests={joinQueue?.requests??[]}/></>}
      <details className="rounded-2xl border border-slate-200 p-5"><summary className="cursor-pointer font-bold">Pozvať rodiča do tímu</summary><Link className="btn-secondary mt-4" href="/ucet#moje-timy">Poslať pozvanie e-mailom</Link>{joinLinks.error ? <p role="alert">Pozvánky sa nepodarilo načítať.</p> : <TeamJoinLinkManager team={{id:teamId,name:team.name,category:team.category,season:team.season}} links={(joinLinks.data??[]) as StaffJoinLink[]}/>}</details>
    </div>}


  </section>;
}

function DashboardCard({ href, icon, title, text, badge }: { href: string; icon: React.ReactNode; title: string; text: string; badge?: number }) {
  return <Link className="group relative rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-arena-300 hover:shadow-md" href={href}><span className="grid h-11 w-11 place-items-center rounded-2xl bg-arena-50 text-arena-700">{icon}</span>{badge !== undefined && badge > 0 && <span className="absolute right-5 top-5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900">{badge} nových</span>}<h2 className="mt-5 text-lg font-extrabold text-ink">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{text}</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-extrabold text-arena-700">Otvoriť <ArrowIcon className="h-4 w-4 transition group-hover:translate-x-1" /></span></Link>;
}

function ResponseFields({ event, teamId, playerId, response }: {
  event: Nomination; teamId: string; playerId: string; response: "accepted" | "declined";
}) {
  return <>
    <input type="hidden" name="nominationId" value={event.nomination_id}/>
    <input type="hidden" name="teamId" value={teamId}/>
    <input type="hidden" name="playerId" value={playerId}/>
    <input type="hidden" name="response" value={response}/>
    <input type="hidden" name="from" value="family-overview"/>
  </>;
}


function ResponseGroup({ label, tone, count, players }: {
  label: string;
  tone: string;
  count: number;
  players?: ChildResponse[];
}) {
  const title = `${label} ${players?.length ?? count}`;
  if (!players?.length) return <p className={`rounded-xl px-3 py-3 text-sm font-bold ${tone}`}>{title}</p>;
  return <details className={`rounded-xl ${tone}`}>
    <summary className="cursor-pointer rounded-xl px-3 py-3 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">{title}</summary>
    <ul className="space-y-2 border-t border-white/15 px-3 py-3 text-sm">
      {players.map(player => <li key={player.player_id}>{player.player_name}</li>)}
    </ul>
  </details>;
}
