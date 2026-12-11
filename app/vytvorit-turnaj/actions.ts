"use server";

import { getAccountContext } from "@/lib/account-context";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {tournamentClubIds,tournamentClubNames} from "@/lib/tournament-clubs";
import { createTournamentPlan } from "@/lib/tournament-plan";
import { createDartsStoragePlan } from "@/lib/darts-storage-plan";
import type { DartsSettings } from "@/lib/darts";
import { createTennisPlan } from "@/lib/tennis-plan";
import { resolveTournamentFormat } from "@/lib/tournament-format";
import { isCountry, isRegion, isSurface } from "@/lib/tournament-location";

const types: Record<string, string> = { "Verejný": "public", "Pozvánkový": "invitation", "Kombinovaný": "combined" };
const visibilities: Record<string, string> = { "Zobrazovať všetkým": "all", "Iba prijatým tímom": "accepted", "Nezobrazovať": "hidden" };

export async function createTournament(formData: FormData) {
  const { user, mode } = await getAccountContext();
  if (user && mode !== "coach") redirect("/ucet#nastavenia-uctu");
  const text = (name: string, max: number) => String(formData.get(name) ?? "").trim().replace(/\s+/g, " ").slice(0, max);
  const number = (name: string) => Number(formData.get(name));
  const requestId = text("creationRequestId", 80);
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId)) {
    throw new Error("Obnovte formulár a skúste turnaj uložiť znova.");
  }
  const name = text("name", 140); const sport = text("sport", 40); const category = text("category", 30).toUpperCase() || (sport === "Šípky" ? "OPEN" : "");
  const date = text("date", 10); const place = text("place", 180); const capacity = number("teams");
  const country = text("country", 20); const region = text("region", 60); const surface = sport === "Šípky" ? "Iný povrch" : text("surface", 60);
  const fields = number("fields"); const duration = sport === "Šípky" ? 1 : number("duration"); const fee = number("fee");
  const startTime = text("startTime", 5); const lunchBreak = formData.get("lunchBreak") === "on";
  const lunchStart = lunchBreak ? text("lunchStart", 5) : null; const lunchDuration = lunchBreak ? number("lunchDuration") : null;
  const tournamentType = types[text("type", 30)]; const visibility = visibilities[text("visibility", 40)];

  const clubIds = tournamentClubIds(formData);
  const customTeams = formData.getAll("customTeams").map((item) => String(item).trim().slice(0, 180)).filter((item) => item.length >= 2);
  if (name.length < 3 || sport.length < 2 || !category || place.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Skontrolujte základné údaje turnaja.");
  if (!isCountry(country) || !isRegion(country, region) || !isSurface(surface)) throw new Error("Vyberte krajinu, kraj a povrch turnaja.");
  if (!Number.isInteger(capacity) || capacity < 2 || capacity > 256 || !Number.isInteger(fields) || fields < 1 || fields > 32 || !Number.isInteger(duration) || duration < 1 || duration > 240 || !Number.isFinite(fee) || fee < 0 || fee > 100000) throw new Error("Skontrolujte formát turnaja.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || (lunchBreak && (!lunchStart || !/^([01]\d|2[0-3]):[0-5]\d$/.test(lunchStart) || lunchDuration === null || !Number.isInteger(lunchDuration) || lunchDuration < 15 || lunchDuration > 180))) throw new Error("Skontrolujte časový plán turnaja.");
  if (!tournamentType || !visibility) throw new Error("Skontrolujte typ a viditeľnosť turnaja.");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/prihlasenie?dovod=turnaj");
  const selectedNames = await tournamentClubNames(supabase,clubIds);
  const teamNames = [...new Set([...selectedNames, ...customTeams])];
  if (teamNames.length > capacity) throw new Error("Počet vybraných tímov je vyšší než kapacita turnaja.");
  if (sport === "Tenis" && clubIds.length) throw new Error("V tenisovom turnaji zadajte hráčov alebo dvojice, nie futbalové kluby.");
  const darts = sport === "Šípky" ? { discipline: text("dartsDiscipline",20), game: number("dartsGame"), out: text("dartsOut",10), legsToWin: number("dartsLegs"), semifinalLegsToWin: number("dartsSemiLegs"), finalLegsToWin: number("dartsFinalLegs"), boards: fields } as DartsSettings : null;
  if (darts && (clubIds.length || customTeams.length !== capacity || teamNames.length !== capacity || formData.get("formatChoice") !== "darts_knockout")) throw new Error("Zadajte všetkých účastníkov šípkového turnaja bez klubov.");
  const dartsPlan = darts ? createDartsStoragePlan(customTeams, capacity, startTime, darts) : null;
  const format = dartsPlan ? {gameSystem:"round_robin" as const,qualifiers:null,thirdPlace:false,tennis:null,groupSizes:undefined,finalMode:undefined,formatSettings:dartsPlan.format_settings,preferredEnd:startTime} : resolveTournamentFormat(formData, { sport, teamCount: capacity, fieldCount: fields, matchMinutes: duration, startTime, lunchBreak, lunchStart, lunchDuration });
  const { gameSystem, qualifiers, thirdPlace } = format;
  const withdrawalRule = String(formData.get("withdrawalRule") ?? "keep");
  const forfeitScore = Number(formData.get("forfeitScore") ?? 3);
  if (!["keep","annul"].includes(withdrawalRule) || !Number.isInteger(forfeitScore) || forfeitScore < 1 || forfeitScore > 999) throw new Error("Skontrolujte pravidlá kontumácie a odstúpenia.");
  const rankingRule = String(formData.get("rankingRule") ?? "head_to_head");
  if (!["head_to_head","overall","legacy"].includes(rankingRule)) throw new Error("Vyberte pravidlá rovnosti bodov.");
  const plan = { ...(dartsPlan ?? (format.tennis ? createTennisPlan({ teamNames, teamCount:capacity, fieldCount:fields, matchMinutes:duration, startTime, lunchBreak, lunchStart, lunchDuration, gameSystem },format.tennis) : createTournamentPlan({ teamNames, teamCount: capacity, fieldCount: fields, matchMinutes: duration, startTime, lunchBreak, lunchStart, lunchDuration, gameSystem, groupSizes: format.groupSizes, finalMode: format.finalMode, qualifiersPerGroup: qualifiers ?? undefined, thirdPlaceMatch: thirdPlace }))), ranking_rule: rankingRule, withdrawal_rule: withdrawalRule, forfeit_score: forfeitScore, format_settings: format.formatSettings, preferred_end: format.preferredEnd };
  const { data: slug, error } = await supabase.rpc("create_tournament_once", {
    p_request_id: requestId,
    p_name: name, p_sport: sport, p_category: category, p_event_date: date, p_place: place,
    p_country: country, p_region: region, p_surface: surface,
    p_capacity: capacity, p_playing_fields: fields, p_match_duration: duration, p_fee: fee,
    p_tournament_type: tournamentType, p_team_visibility: visibility,
    p_start_time: startTime, p_turnover_minutes: 3, p_schedule_slot_minutes: Math.ceil((duration + 3) / 5) * 5,
    p_has_lunch_break: lunchBreak, p_lunch_break_start: lunchStart, p_lunch_break_duration: lunchDuration,
    p_game_system: gameSystem, p_qualifiers_per_group: qualifiers, p_third_place_match: thirdPlace,
    p_plan: plan,
    p_club_ids: clubIds, p_custom_teams: customTeams,
  });
  if (error || !slug) throw new Error("Turnaj sa nepodarilo uložiť.");
  revalidatePath("/"); revalidatePath("/ucet");
  redirect(`/turnaje/${slug}?stav=vytvoreny`);
}
