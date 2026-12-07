"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
type Result = { error?: string; published?: boolean; body?: string; requiresAcknowledgement?: boolean };

export async function publishTeamAnnouncement(teamId: string, _previous: Result, form: FormData): Promise<Result> {
  const value = form.get("body");
  const body = typeof value === "string" ? value.trim() : "";
  const requiresAcknowledgement = form.get("requiresAcknowledgement") === "on";
  if (!uuid.test(teamId) || !body || body.length > 2000) {
    return { error: "Napíšte oznam v rozsahu 1 až 2000 znakov.", body, requiresAcknowledgement };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_pinned_team_announcement", {
    p_team_id: teamId, p_body: body, p_require_acknowledgement: requiresAcknowledgement,
  });
  if (error) return { error: "Oznam sa nepodarilo zverejniť.", body, requiresAcknowledgement };

  revalidatePath(`/timy/${teamId}/prehlad`);
  revalidatePath(`/timy/${teamId}/chat`);
  return { published: true };
}

export async function acknowledgeTeamAnnouncement(teamId: string, messageId: string, revisionAt: string, _previous: Result, _form: FormData): Promise<Result> {
  if (!uuid.test(teamId) || !uuid.test(messageId) || !Number.isFinite(Date.parse(revisionAt))) return { error: "Oznam už nie je dostupný." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("acknowledge_team_announcement", {
    p_team_id: teamId, p_message_id: messageId, p_revision_at: revisionAt,
  });
  if (error) return { error: "Potvrdenie sa nepodarilo uložiť. Obnovte prehľad a skúste znova." };

  revalidatePath(`/timy/${teamId}/prehlad`);
  return {};
}
