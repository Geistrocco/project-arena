"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function saveClubPlanGrant(form: FormData) {
  const clubId = String(form.get("clubId") ?? "");
  const plan = String(form.get("plan") ?? "");
  const validUntil = String(form.get("validUntil") ?? "");
  const query = String(form.get("q") ?? "").trim().slice(0, 100);
  const params = new URLSearchParams(query ? { q: query } : {});
  if (!clubId || !["none", "gold", "platinum"].includes(plan)
    || (plan !== "none" && validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil))) {
    params.set("stav", "chyba");
    redirect(`/admin/baliky?${params}`);
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_club_plan_grant", {
    p_club_id: clubId,
    p_plan: plan === "none" ? null : plan,
    p_valid_until: plan === "none" ? null : validUntil || null,
  });
  if (!error) revalidatePath("/admin/baliky");
  params.set("stav", error ? "chyba" : plan === "none" ? "zrusene" : "ulozene");
  redirect(`/admin/baliky?${params}`);
}
