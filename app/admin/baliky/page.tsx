import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { saveClubPlanGrant } from "./actions";

type GrantRow = {
  club_id: string;
  club_name: string;
  city: string;
  sport: string;
  country: string;
  plan: "gold" | "platinum" | null;
  valid_until: string | null;
  is_active: boolean;
};

const planLabels = { gold: "Gold", platinum: "Platinum" };
const sportLabels: Record<string, string> = { football: "Futbal", hockey: "Hokej", floorball: "Florbal", basketball: "Basketbal" };
const dateFormat = new Intl.DateTimeFormat("sk-SK", { dateStyle: "long", timeZone: "Europe/Bratislava" });

export default async function ClubPlansPage({ searchParams }: {
  searchParams: Promise<{ q?: string; stav?: string }>;
}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const adminId = auth?.claims?.sub;
  if (!adminId) redirect("/prihlasenie");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", adminId).maybeSingle();
  if (!role || !["owner", "admin"].includes(role.role)) redirect("/ucet");
  const { data, error } = await supabase.rpc("admin_list_club_plan_grants", { p_query: query });
  const clubs = (data as GrantRow[] | null) ?? [];

  return <main className="mx-auto max-w-5xl px-5 py-12">
    <Link href="/admin/pouzivatelia" className="text-sm font-bold text-arena-700">← Administrácia</Link>
    <h1 className="mt-4 text-3xl font-extrabold text-ink">Klubové balíky</h1>
    <p className="mt-2 text-slate-600">Bezplatný Gold alebo Platinum nastavíte pre celý klub. Funkcie balíkov budú dostupné po ich spustení.</p>
    <form action="/admin/baliky" className="mt-6 flex flex-wrap items-end gap-3">
      <label className="min-w-52 flex-1 text-sm font-bold text-ink">Názov klubu alebo mesto
        <input type="search" name="q" maxLength={100} defaultValue={query} className="field mt-2"/>
      </label>
      <button type="submit" className="btn-primary">Vyhľadať klub</button>
      {query && <Link href="/admin/baliky" className="btn-secondary">Pridelené balíky</Link>}
    </form>
    {params.stav === "chyba" && <p role="alert" className="mt-4 text-sm text-red-700">Zmenu sa nepodarilo uložiť. Skontrolujte klub, balík a platnosť.</p>}
    {(params.stav === "ulozene" || params.stav === "zrusene") && <p role="status" className="mt-4 text-sm font-bold text-emerald-800">{params.stav === "zrusene" ? "Výnimka bola zrušená." : "Bezplatný balík bol uložený."}</p>}
    {error ? <p role="alert" className="mt-4 text-sm text-red-700">Klubové balíky sa nepodarilo načítať.</p> :
      <section className="mt-6 space-y-3" aria-label={query ? "Výsledky vyhľadávania" : "Pridelené balíky"}>
        {clubs.length === 0 && <p className="rounded-2xl border bg-white p-5 text-slate-600">{query ? "Žiadny klub nezodpovedá vyhľadávaniu." : "Zatiaľ nie sú pridelené žiadne bezplatné balíky."}</p>}
        {clubs.map(club => <article key={club.club_id} className="rounded-2xl border bg-white p-5">
          <h2 className="font-extrabold text-ink">{club.club_name}</h2>
          <p className="mt-1 text-sm text-slate-600">{club.city} · {club.country} · {sportLabels[club.sport] ?? club.sport}</p>
          <p className="mt-2 text-sm font-semibold text-ink">{club.plan
            ? `${planLabels[club.plan]} za 0 € · ${club.is_active ? (club.valid_until ? `do ${dateFormat.format(new Date(club.valid_until))}` : "na neurčito") : "neaktívna výnimka"}`
            : "Bez výnimky"}</p>
          <form action={saveClubPlanGrant} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="clubId" value={club.club_id}/>
            <input type="hidden" name="q" value={query}/>
            <label className="text-sm font-bold text-ink">Bezplatný balík
              <select name="plan" defaultValue={club.plan ?? "none"} className="field mt-2">
                <option value="none">Bez výnimky</option>
                <option value="gold">Gold</option>
                <option value="platinum">Platinum</option>
              </select>
            </label>
            <label className="text-sm font-bold text-ink">Platnosť do (prázdne = na neurčito)
              <input type="date" name="validUntil" defaultValue={club.valid_until ?? ""} className="field mt-2"/>
            </label>
            <button type="submit" className="btn-secondary">Uložiť</button>
          </form>
        </article>)}
        {clubs.length === 40 && <p className="text-sm text-slate-600">Zobrazených je prvých 40 klubov. Ďalšie nájdete vyhľadaním názvu alebo mesta.</p>}
      </section>}
  </main>;
}
