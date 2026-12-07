import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,160}$/.test(slug)) return new Response(null, { status: 404 });
  const supabase = await createClient();
  const { data: access } = await supabase.rpc("get_site_access");
  if (access?.allowed !== true) return new Response(null, { status: 404 });
  const { data } = await supabase.storage.from("tournament-covers").download(slug);
  if (!data || !["image/jpeg", "image/png", "image/webp"].includes(data.type)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  return new Response(data, { headers: {
    "Content-Type": data.type,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
