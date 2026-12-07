"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f-]{36}$/i;

export async function createNomination(formData: FormData) {
  const teamId = String(formData.get("teamId") ?? "");
  const title = String(formData.get("title") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const eventType = String(formData.get("eventType") ?? "");
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const location = String(formData.get("location") ?? "").trim().slice(0, 160);
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  const playerIds = formData.getAll("playerIds").map(String).filter((id) => uuid.test(id));
  if (!uuid.test(teamId) || title.length < 3 || !["match", "tournament", "training", "other"].includes(eventType)) throw new Error("Skontrolujte údaje nominácie.");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startsAt)) throw new Error("Zadajte dátum a čas udalosti.");
  if (eventType !== "training" && playerIds.length === 0) throw new Error("Vyberte aspoň jedného hráča.");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/prihlasenie");
  if (eventType === "training") {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(endsAt)) throw new Error("Zadajte aj koniec tréningu.");
    const { data: ids, error } = await supabase.rpc("create_team_training_series", {
      p_team_id: teamId, p_title: title, p_starts_at: startsAt, p_ends_at: endsAt,
      p_location: location, p_note: note, p_repeat_weeks: 1,
    });
    if (error || !ids?.length) throw new Error("Tréning sa nepodarilo vytvoriť. Skontrolujte čas začiatku a konca.");
    revalidatePath(`/timy/${teamId}/nominacie`);
    revalidatePath(`/timy/${teamId}/kalendar`);
    redirect(`/nominacie/${ids[0]}?stav=vytvorena`);
  }
  const { data: nominationId, error } = await supabase.rpc("create_team_nomination", {
    p_team_id: teamId, p_title: title, p_event_type: eventType, p_starts_at: startsAt,
    p_location: location, p_note: note, p_player_ids: playerIds,
  });
  if (error || !nominationId) throw new Error("Nomináciu sa nepodarilo vytvoriť.");
  revalidatePath(`/timy/${teamId}/nominacie`);
  redirect(`/nominacie/${nominationId}?stav=vytvorena`);
}

export async function respondToNomination(formData: FormData) {
  const nominationId = String(formData.get("nominationId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");
  const response = String(formData.get("response") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);
  if (![nominationId, teamId, playerId].every((id) => uuid.test(id)) || !["accepted", "declined"].includes(response)) throw new Error("Neplatná odpoveď.");
  if (response === "declined" && !reason) throw new Error("Pri odmietnutí uveďte dôvod.");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/prihlasenie");
  const { error } = await supabase.rpc("respond_to_team_nomination", {
    p_nomination_id: nominationId, p_player_id: playerId,
    p_response: response, p_decline_reason: response === "declined" ? reason : null,
  });
  if (error) throw new Error("Odpoveď sa nepodarilo uložiť.");
  revalidatePath(`/nominacie/${nominationId}`);
  revalidatePath(`/timy/${teamId}/nominacie`);
  revalidatePath(`/timy/${teamId}/prehlad`);
  if (formData.get("from") === "family-overview") redirect(`/timy/${teamId}/prehlad?pohlad=deti&stav=odpoved-ulozena#udalosti-deti`);
  redirect(`/nominacie/${nominationId}?stav=odpoved-ulozena${formData.get("from") === "training-detail" ? "#ucast" : ""}`);
}

export async function recordTrainingAttendance(formData: FormData) {
  const nominationId = String(formData.get("nominationId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");
  const attendanceStatus = String(formData.get("attendanceStatus") ?? "");
  if (![nominationId, teamId, playerId].every((id) => uuid.test(id)) || !["present", "absent", "excused", "unexcused", "unmarked"].includes(attendanceStatus)) {
    throw new Error("Neplatný záznam dochádzky.");
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/prihlasenie");
  const { error } = await supabase.rpc("record_training_attendance", {
    p_nomination_id: nominationId,
    p_player_id: playerId,
    p_attendance_status: attendanceStatus,
  });
  if (error) throw new Error("Dochádzku sa nepodarilo uložiť.");

  revalidatePath(`/nominacie/${nominationId}`);
  revalidatePath(`/timy/${teamId}/kalendar`);
  redirect(`/nominacie/${nominationId}?stav=dochadzka-ulozena`);
}

export async function setNominationStream(formData: FormData) {
  const nominationId = String(formData.get("nominationId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const streamUrl = String(formData.get("streamUrl") ?? "").trim().slice(0, 500);
  const streamStatus = String(formData.get("streamStatus") ?? "");
  const remove = formData.get("remove") === "true";
  if (![nominationId, teamId].every((id) => uuid.test(id))) throw new Error("Neplatná udalosť.");
  if (!remove) {
    let parsed: URL;
    try { parsed = new URL(streamUrl); } catch { throw new Error("Zadajte platný odkaz na prenos."); }
    if (parsed.protocol !== "https:" || !["scheduled", "live", "ended"].includes(streamStatus)) throw new Error("Prenos musí používať bezpečný HTTPS odkaz.");
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/prihlasenie");
  const { error } = await supabase.rpc("set_team_nomination_stream", {
    p_nomination_id: nominationId,
    p_stream_url: remove ? null : streamUrl,
    p_stream_status: remove ? null : streamStatus,
  });
  if (error) throw new Error("Prenos sa nepodarilo uložiť.");

  revalidatePath(`/nominacie/${nominationId}`);
  revalidatePath(`/timy/${teamId}/nominacie`);
  redirect(`/nominacie/${nominationId}?stav=${remove ? "prenos-odstraneny" : "prenos-ulozeny"}`);
}
