"use client";

import Link from "next/link";
import { useActionState } from "react";
import { acknowledgeTeamAnnouncement, publishTeamAnnouncement } from "@/app/timy/[teamId]/prehlad/announcement-actions";

export type TeamAnnouncement = {
  id: string;
  body: string;
  author_name: string;
  created_at: string;
  revision_at: string;
  requires_acknowledgement: boolean;
  can_acknowledge: boolean;
  acknowledged: boolean;
  recipients: { name: string; acknowledged: boolean }[];
};

const dateTime = new Intl.DateTimeFormat("sk-SK", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Bratislava",
});

export function TeamAnnouncementPanel({ teamId, announcement, canManage }: {
  teamId: string;
  announcement?: TeamAnnouncement;
  canManage: boolean;
}) {
  if (!announcement && !canManage) return null;
  const recipients = canManage && announcement?.requires_acknowledgement ? announcement.recipients : null;
  const confirmed = recipients?.filter(person => person.acknowledged) ?? [];

  return <section className="mt-6 space-y-3" aria-label="Oznam tímu">
    {announcement && <article className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <h2 className="font-extrabold text-ink">Pripnutý oznam</h2>
      <p className="mt-1 text-xs text-slate-600">{announcement.author_name} · <time dateTime={announcement.created_at}>{dateTime.format(new Date(announcement.created_at))}</time></p>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-ink">{announcement.body}</p>
      {announcement.can_acknowledge && (announcement.acknowledged
        ? <p className="mt-3 text-sm font-bold text-emerald-800">Potvrdené</p>
        : <AcknowledgementForm key={announcement.revision_at} teamId={teamId} messageId={announcement.id} revisionAt={announcement.revision_at}/>)}
      {recipients && <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-bold text-ink">Potvrdilo {confirmed.length} z {recipients.length}</summary>
        {recipients.length > 0 && <ul className="mt-2 space-y-1 text-slate-700">
          {recipients.map((person, index) => <li key={index}>{person.name} · {person.acknowledged ? "Potvrdené" : "Čaká na potvrdenie"}</li>)}
        </ul>}
      </details>}
      <Link className="mt-3 inline-block text-sm font-bold text-arena-700" href={`/timy/${teamId}/chat`}>Otvoriť tímový chat →</Link>
    </article>}
    {canManage && <PublishForm teamId={teamId}/>}
  </section>;
}

function PublishForm({ teamId }: { teamId: string }) {
  const [result, action, pending] = useActionState(publishTeamAnnouncement.bind(null, teamId), {});
  return <details className="rounded-2xl border border-arena-200 bg-white p-4">
    <summary className="cursor-pointer font-extrabold text-ink">Napísať oznam</summary>
    <form action={action} className="mt-4 space-y-3">
      <label className="block text-sm font-bold text-ink">Text oznamu
        <textarea name="body" className="field mt-2 min-h-24" required maxLength={2000} defaultValue={result.body ?? ""}/>
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="requiresAcknowledgement" defaultChecked={result.requiresAcknowledgement}/>Vyžiadať potvrdenie „Videl som“
      </label>
      {result.error && <p role="alert" className="text-sm text-red-700">{result.error}</p>}
      {result.published && <p role="status" className="text-sm text-emerald-800">Oznam je pripnutý v prehľade tímu a uložený v chate.</p>}
      <button className="btn-primary" type="submit" disabled={pending}>{pending ? "Zverejňujem…" : "Zverejniť a pripnúť"}</button>
    </form>
  </details>;
}

function AcknowledgementForm({ teamId, messageId, revisionAt }: { teamId: string; messageId: string; revisionAt: string }) {
  const [result, action, pending] = useActionState(acknowledgeTeamAnnouncement.bind(null, teamId, messageId, revisionAt), {});
  return <form action={action} className="mt-3">
    <button className="btn-secondary" type="submit" disabled={pending}>{pending ? "Potvrdzujem…" : "Videl som"}</button>
    {result.error && <p role="alert" className="mt-2 text-sm text-red-700">{result.error}</p>}
  </form>;
}
