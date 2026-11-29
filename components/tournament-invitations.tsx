import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {InvitationLinkControls,InvitationReview} from "./tournament-invitation-controls";
type Row={closed:boolean;team_id:string;team:string;category:string;season:string;id:string|null;status:"pending"|"accepted"|"declined"|null;revoked:boolean;expires:string|null;responses:{user_id:string;contact:string;phone:string;email:string;note:string;decision:string;review:string}[]};
const filters = {
  all: "Všetky",
  review: "Na overenie",
  waiting: "Čakajú na odpoveď",
  prepare: "Bez aktívneho odkazu",
  accepted: "Potvrdené",
  declined: "Odmietnuté",
} as const;
type Filter = keyof typeof filters;

function invitationState(row: Row, now: number): Exclude<Filter, "all"> {
  if (row.status === "accepted" || row.status === "declined") return row.status;
  if (!row.id || row.revoked || !row.expires || Date.parse(row.expires) <= now) return "prepare";
  if (row.responses.some(response => response.review === "pending")) return "review";
  return "waiting";
}

export async function TournamentInvitations({ slug, filter }: { slug: string; filter?: string }) {
  const { data, error } = await (await createClient()).rpc("list_tournament_invitations", { p_slug: slug });
  const active: Filter = filter && Object.hasOwn(filters, filter) ? filter as Filter : "all";
  const now = new Date().getTime();
  const order = ["review", "prepare", "waiting", "accepted", "declined"];
  const rows = ((data ?? []) as Row[]).map(row => ({
    row,
    state: invitationState(row, now),
    activeLink: Boolean(row.id && !row.revoked && row.expires && Date.parse(row.expires) > now),
  })).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || a.row.team.localeCompare(b.row.team, "sk"));
  const visible = rows.filter(({ state }) => active === "all" || state === active);
  return (
    <section id="pozvanky" className="mt-8 scroll-mt-40 rounded-3xl border bg-white p-6">
      <h2 className="text-2xl font-black">Pozvánky družstvám</h2>
      {error ? <p role="alert" className="mt-4">Pozvánky sa nepodarilo načítať.</p> : rows.length === 0 ? (
        <p className="mt-4">Najprv v úprave turnaja vyber konkrétne družstvá s kategóriou.</p>
      ) : (
        <>
          <nav aria-label="Stav pozvánok" className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(filters) as Filter[]).map(key => (
              <Link key={key} href={`?pozvanky=${key}#pozvanky`} aria-current={active === key ? "true" : undefined}
                className={active === key ? "btn-primary" : "btn-secondary"}>
                {filters[key]} ({key === "all" ? rows.length : rows.filter(item => item.state === key).length})
              </Link>
            ))}
          </nav>
          {visible.length === 0 && <p className="mt-4">V tomto stave nie sú žiadne pozvánky.</p>}
          {visible.map(({ row, state, activeLink }) => (
            <article key={row.team_id} className="mt-5 rounded-2xl border p-4">
              <h3 className="font-bold">{row.team}</h3>
              <p className="text-sm">{row.category} · {row.season}</p>
              <p className="mt-2 font-bold">{filters[state]}</p>
              {row.revoked && <p>Odkaz je zneplatnený.</p>}
              {!row.revoked && row.expires && <p className="text-sm text-slate-500">
                {activeLink ? "Platnosť odkazu do" : "Platnosť odkazu skončila"} {new Date(row.expires).toLocaleDateString("sk-SK", { timeZone: "Europe/Bratislava" })}
              </p>}
              {!row.closed && <InvitationLinkControls slug={slug} team={row.team_id} name={row.team} hasLink={activeLink}/>}
              {row.responses.map(response => (
                <div className="mt-4 border-t pt-3" key={response.user_id}>
                  <p>{response.contact} · {response.email} · {response.phone}</p>
                  <p>{response.decision === "accepted" ? "Chce potvrdiť účasť" : "Chce odmietnuť pozvánku"} · {response.review === "pending" ? "Čaká na overenie" : response.review === "approved" ? "Overené" : "Zamietnuté"}</p>
                  {response.note && <p>{response.note}</p>}
                  {!row.closed && activeLink && row.status === "pending" && response.review === "pending" && row.id && (
                    <InvitationReview slug={slug} id={row.id} user={response.user_id}/>
                  )}
                </div>
              ))}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
