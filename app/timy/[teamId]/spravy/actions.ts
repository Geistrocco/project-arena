"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function sendPrivateTeamMessage(
  teamId: string,
  threadId: string | null,
  _previous: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  const body = String(form.get("body") ?? "").trim();
  const playerId = String(form.get("playerId") ?? "");
  const coachId = String(form.get("coachId") ?? "");
  if (!uuid.test(teamId) || !body || body.length > 2000) {
    return { error: "Napíšte správu v rozsahu 1 až 2000 znakov." };
  }
  if (threadId ? !uuid.test(threadId) : !uuid.test(playerId) || !uuid.test(coachId)) {
    return { error: "Skontrolujte vybrané dieťa a trénera." };
  }

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("send_team_private_message", {
    p_team_id: teamId, p_body: body, p_thread_id: threadId,
    p_player_id: threadId ? null : playerId, p_coach_id: threadId ? null : coachId,
  });
  if (error || typeof id !== "string" || !uuid.test(id)) {
    return { error: "Správu sa nepodarilo odoslať. Skontrolujte, či je konverzácia stále dostupná." };
  }
  redirect(`/timy/${teamId}/spravy?konverzacia=${id}#najnovsia`);
}
