import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMyTeams } from "@/lib/my-teams";
import { createClient } from "@/lib/supabase/server";
import { PrivateMessageForm } from "./message-form";

type Contact = { id: string; name: string };
type Thread = { id: string; player_name: string; contact_name: string; last_message_at: string };
type Inbox = {
  children: Contact[];
  coaches: Contact[];
  threads: Thread[];
  selected: Thread | null;
  messages: { id: string; body: string; created_at: string; mine: boolean }[];
};

const dateTime = new Intl.DateTimeFormat("sk-SK", {
  dateStyle: "short", timeStyle: "short", timeZone: "Europe/Bratislava",
});

export default async function PrivateTeamMessagesPage({ params, searchParams }: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ konverzacia?: string }>;
}) {
  const { teamId } = await params;
  const { konverzacia } = await searchParams;
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  if (!uuid.test(teamId) || (konverzacia && !uuid.test(konverzacia))) notFound();

  const { userId, teams } = await getMyTeams();
  if (!userId) redirect("/prihlasenie");
  const team = teams.find(item => item.id === teamId);
  if (!team) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_team_private_inbox", {
    p_team_id: teamId, p_thread_id: konverzacia ?? null,
  });
  const inbox = error ? null : data as Inbox | null;
  const href = `/timy/${teamId}/spravy`;
  const selected = inbox?.selected;
  const latest = inbox?.messages.at(-1)?.id;

  return <main className="mx-auto max-w-5xl px-5 py-12">
    <Link href={`/timy/${teamId}/prehlad`} className="text-sm font-bold text-arena-700">← Prehľad tímu</Link>
    <h1 className="mt-4 text-3xl font-extrabold text-ink">Súkromné správy</h1>
    <p className="mt-2 text-slate-600">{team.name} · {team.category}</p>
    {!inbox ? <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-800">Súkromné správy sa nepodarilo načítať.</p> :
      <div className="mt-6 grid items-start gap-5 md:grid-cols-[17rem_1fr]">
        <nav className="rounded-2xl border bg-white p-4" aria-label="Konverzácie">
          <h2 className="font-extrabold text-ink">Konverzácie</h2>
          {inbox.threads.length ? <ul className="mt-2 space-y-1">
            {inbox.threads.map(thread => <li key={thread.id}>
              <Link aria-current={selected?.id === thread.id ? "page" : undefined}
                className="block rounded-xl p-3 hover:bg-slate-50 aria-[current=page]:bg-arena-50"
                href={`${href}?konverzacia=${thread.id}#najnovsia`}>
                <strong className="block text-sm text-ink">{thread.contact_name}</strong>
                <span className="block text-sm text-slate-600">{thread.player_name}</span>
                <time dateTime={thread.last_message_at} className="text-xs text-slate-500">{dateTime.format(new Date(thread.last_message_at))}</time>
              </Link>
            </li>)}
          </ul> : <p className="mt-2 text-sm text-slate-600">Zatiaľ nemáte žiadne správy.</p>}
          {selected && inbox.children.length > 0 && inbox.coaches.length > 0 &&
            <Link href={href} className="btn-secondary mt-3">Napísať trénerovi</Link>}
        </nav>

        {selected ? <section className="rounded-2xl border bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold text-ink">{selected.contact_name}</h2>
          <p className="mt-1 text-sm text-slate-600">Dieťa: {selected.player_name}</p>
          <ol className="my-5 max-h-[28rem] space-y-3 overflow-y-auto" aria-label="Posledných 100 správ">
            {inbox.messages.map(message => <li id={message.id === latest ? "najnovsia" : undefined} key={message.id}
              className={`max-w-[90%] rounded-2xl p-4 ${message.mine ? "ml-auto bg-arena-50" : "bg-slate-50"}`}>
              <p className="whitespace-pre-wrap break-words text-sm text-ink">{message.body}</p>
              <p className="mt-2 text-xs text-slate-500">{message.mine ? "Vy" : selected.contact_name} · <time dateTime={message.created_at}>{dateTime.format(new Date(message.created_at))}</time></p>
            </li>)}
          </ol>
          <PrivateMessageForm key={latest ?? selected.id} teamId={teamId} threadId={selected.id}/>
        </section> : <section className="rounded-2xl border bg-white p-5 sm:p-6">
          {konverzacia && <p role="status" className="mb-4 text-sm text-slate-600">Táto konverzácia už nie je dostupná.</p>}
          {inbox.children.length > 0 && inbox.coaches.length > 0 ? <>
            <h2 className="mb-4 text-xl font-extrabold text-ink">Napísať trénerovi</h2>
            <PrivateMessageForm teamId={teamId} players={inbox.children} coaches={inbox.coaches}/>
          </> : <p className="text-sm text-slate-600">{inbox.children.length > 0
            ? "V tomto tíme zatiaľ nie je ďalší tréner, ktorému môžete napísať."
            : "Keď vám rodič napíše, jeho konverzácia sa zobrazí v zozname."}</p>}
        </section>}
      </div>}
  </main>;
}
