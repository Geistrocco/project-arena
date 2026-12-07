import "server-only";
import { createClient } from "@/lib/supabase/server";

type StaffRole = "coach" | "manager" | "club_admin" | "platform_admin";

export type MyTeam = {
  id: string;
  name: string;
  category: string;
  season: string;
  staffRole: StaffRole | null;
  ownPlayerNames: string[];
  ownPlayerIds: string[];
  activePlayerCount: number;
};

type Membership = { team_id: string; role: Exclude<StaffRole,"platform_admin"> };
type GuardianLink = { player_id: string };
type TeamPlayer = { team_id: string; player_id: string };
type TeamRecord = { id: string; name: string; category: string; season: string };
type RosterPlayer = { status: "active" | "inactive" };

export async function getMyTeams() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = typeof auth?.claims?.sub === "string" ? auth.claims.sub : null;
  if (authError || !userId) return { userId: null, teams: [] as MyTeam[] };

  const [{ data: membershipData, error: membershipError }, { data: guardianData, error: guardianError }, {data: platformRole,error: roleError}] = await Promise.all([
    supabase.from("team_memberships").select("team_id, role").eq("user_id", userId),
    supabase.from("player_guardians").select("player_id").eq("guardian_user_id", userId),
    supabase.from("user_roles").select("role").eq("user_id",userId).maybeSingle(),
  ]);
  if (membershipError || guardianError || roleError) throw new Error("Tímy sa nepodarilo načítať.");

  const isPlatformAdmin=Boolean(platformRole&&["owner","admin"].includes(platformRole.role));
  const memberships = (membershipData as Membership[] | null) ?? [];
  const guardianLinks = (guardianData as GuardianLink[] | null) ?? [];
  const playerIds = guardianLinks.map((link) => link.player_id);
  let teamPlayers: TeamPlayer[] = [];
  let playerNames = new Map<string, string>();

  if (playerIds.length > 0) {
    const [{ data: teamPlayerData, error: teamPlayerError }, { data: playerData, error: playerError }] = await Promise.all([
      supabase.from("team_players").select("team_id, player_id").in("player_id", playerIds).eq("status", "active"),
      supabase.from("player_profiles").select("id, full_name").in("id", playerIds).eq("status", "active"),
    ]);
    if (teamPlayerError || playerError) throw new Error("Tímy sa nepodarilo načítať.");
    teamPlayers = (teamPlayerData as TeamPlayer[] | null) ?? [];
    playerNames = new Map((playerData ?? []).map((player) => [player.id, player.full_name]));
  }

  const teamIds = [...new Set([...memberships.map((membership) => membership.team_id), ...teamPlayers.map((player) => player.team_id)])];
  if (teamIds.length === 0) return { userId, teams: [] as MyTeam[] };

  const { data: teamData, error: teamError } = await supabase
    .from("club_teams")
    .select("id, name, category, season")
    .in("id", teamIds)
    .eq("status", "active")
    .order("name");
  if (teamError) throw new Error("Tímy sa nepodarilo načítať.");

  const teams = await Promise.all(((teamData as TeamRecord[] | null) ?? []).map(async (team) => {
    const membership = memberships.find((item) => item.team_id === team.id);
    const ownPlayerIds = teamPlayers
      .filter((player) => player.team_id === team.id)
      .map((player) => player.player_id)
      .filter(id => playerNames.has(id));
    const ownPlayerNames = ownPlayerIds.map(id => playerNames.get(id))
      .filter((name): name is string => Boolean(name));
    const { data: roster, error: rosterError } = await supabase.rpc("get_visible_team_roster", { p_team_id: team.id });
    if (rosterError) throw new Error("Tím sa nepodarilo načítať.");
    return {
      ...team,
      staffRole: membership?.role ?? (isPlatformAdmin?"platform_admin" as const:null),
      ownPlayerNames,
      ownPlayerIds,
      activePlayerCount: ((roster as RosterPlayer[] | null) ?? []).filter((player) => player.status === "active").length,
    };
  }));

  return { userId, teams };
}
