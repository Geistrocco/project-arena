"use client";

import { useActionState, useState } from "react";
import { sendPrivateTeamMessage } from "./actions";

type Contact = { id: string; name: string };

export function PrivateMessageForm({ teamId, threadId, players = [], coaches = [] }: {
  teamId: string;
  threadId?: string;
  players?: Contact[];
  coaches?: Contact[];
}) {
  const [body, setBody] = useState("");
  const [playerId, setPlayerId] = useState(players.length === 1 ? players[0].id : "");
  const [coachId, setCoachId] = useState(coaches.length === 1 ? coaches[0].id : "");
  const [result, action, pending] = useActionState(sendPrivateTeamMessage.bind(null, teamId, threadId ?? null), {});

  return <form action={action} className="space-y-4">
    {!threadId && <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm font-bold text-ink">Dieťa
        <select className="field mt-2" required name="playerId" value={playerId} onChange={event => setPlayerId(event.target.value)}>
          <option value="" disabled>Vyberte dieťa</option>
          {players.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-bold text-ink">Tréner
        <select className="field mt-2" required name="coachId" value={coachId} onChange={event => setCoachId(event.target.value)}>
          <option value="" disabled>Vyberte trénera</option>
          {coaches.map(coach => <option key={coach.id} value={coach.id}>{coach.name}</option>)}
        </select>
      </label>
    </div>}
    <label className="block text-sm font-bold text-ink">Správa
      <textarea className="field mt-2 min-h-24" name="body" maxLength={2000} required value={body} onChange={event => setBody(event.target.value)}/>
    </label>
    {result.error && <p role="alert" className="text-sm text-red-700">{result.error}</p>}
    <button className="btn-primary" type="submit" disabled={pending || !body.trim()}>{pending ? "Odosielam…" : "Odoslať súkromnú správu"}</button>
  </form>;
}
