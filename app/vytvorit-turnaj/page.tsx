import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getAccountContext } from "@/lib/account-context";
import { CreateTournamentForm } from "@/components/create-tournament-form";
import { getTournamentClubs } from "@/lib/clubs";
import { getTournamentRepeatSource } from "@/lib/tournaments";
export const metadata = { title: "Vytvoriť turnaj" };
export default async function Page({ searchParams }: { searchParams: Promise<{ zopakovat?: string }> }) { const { user, mode } = await getAccountContext(); if (user && mode !== "coach") redirect("/ucet#nastavenia-uctu"); const query = await searchParams; const [clubs, repeatSource] = await Promise.all([getTournamentClubs(), query.zopakovat ? getTournamentRepeatSource(query.zopakovat) : null]); return <div className="mx-auto max-w-4xl px-5 py-12 lg:px-8 lg:py-16"><p className="eyebrow">Pre organizátorov</p><h1 className="mt-4 text-4xl font-black tracking-[-0.03em] sm:text-5xl">{repeatSource ? "Zopakovať turnaj" : "Vytvorte nový turnaj"}</h1><p className="mb-9 mt-4 text-lg text-slate-600">{repeatSource ? "Údaje sme predvyplnili. Zvoľte nový dátum a turnaj pred uložením skontrolujte." : "Vyplňte základné informácie. Turnaj môžete neskôr upraviť."}</p><CreateTournamentForm creationRequestId={randomUUID()} clubs={clubs} repeatSource={repeatSource}/></div>; }
