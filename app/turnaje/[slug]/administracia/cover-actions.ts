"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function saveTournamentCover(slug: string, form: FormData) {
  if (!/^[a-z0-9-]{1,160}$/.test(slug)) throw new Error("Neplatný turnaj.");
  const url = `/turnaje/${slug}/administracia`;
  const client = await createClient();
  const { data: auth } = await client.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/prihlasenie");
  const { data: access } = await client.rpc("get_site_access");
  if (access?.allowed !== true) redirect("/");
  const { data: tournament } = await client.from("tournaments").select("slug")
    .eq("slug", slug).eq("organizer_id", auth.claims.sub).maybeSingle();
  if (!tournament) redirect(url);

  const storage = client.storage.from("tournament-covers");
  const remove = form.get("coverAction") === "remove";
  if (remove) {
    const { error } = await storage.remove([slug]);
    if (error) redirect(`${url}?obal=chyba#obal-turnaja`);
  } else {
    const file = form.get("cover");
    if (!(file instanceof File) || file.size === 0 || file.size > 3 * 1024 * 1024) redirect(`${url}?obal=format#obal-turnaja`);
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "image/jpeg"
      : bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "image/png"
      : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? "image/webp" : null;
    if (!type) redirect(`${url}?obal=format#obal-turnaja`);
    const { error } = await storage.upload(slug, bytes, { contentType: type, upsert: true });
    if (error) redirect(`${url}?obal=chyba#obal-turnaja`);
  }
  revalidatePath("/");
  revalidatePath("/moje-turnaje");
  revalidatePath(url);
  redirect(`${url}?obal=${remove ? "skica" : "ulozene"}#obal-turnaja`);
}
