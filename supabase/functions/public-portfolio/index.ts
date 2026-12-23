// Public, read-only portfolio. Returns only projects staff marked as public, only whitelisted fields,
// and only photos marked as public (as short-lived signed URLs). No client names, addresses or prices.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

const Body = z.object({ slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).min(3).max(80).optional() });
const FIELDS = "id,title,public_slug,neighborhood,city,area_sqm,property_type,start_date,end_date,public_description,public_included,public_testimonial";
const URL_TTL = 60 * 60 * 2;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": status === 200 ? "public, max-age=300" : "no-store" } });

type Row = { id: string; title: string; public_slug: string; neighborhood: string | null; city: string | null; area_sqm: number | null; property_type: string | null; start_date: string | null; end_date: string | null; public_description: string | null; public_included: string[] | null; public_testimonial: string | null };
const card = (p: Row) => ({
  slug: p.public_slug, title: p.title, place: p.neighborhood || p.city || null, city: p.city, area_sqm: p.area_sqm, property_type: p.property_type,
  start_date: p.start_date, end_date: p.end_date, excerpt: (p.public_description ?? "").split(/\r?\n/)[0].slice(0, 180),
});

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "Projekt nije pronađen." }, 400);
    const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const sign = async (paths: string[]) => {
      if (!paths.length) return new Map<string, string>();
      const { data } = await db.storage.from("project-photos").createSignedUrls(paths, URL_TTL);
      return new Map((data ?? []).filter(d => d.signedUrl && d.path).map(d => [d.path as string, d.signedUrl]));
    };

    if (parsed.data.slug) {
      const { data: p } = await db.from("projects").select(FIELDS).eq("public_slug", parsed.data.slug).eq("is_public", true).eq("is_draft", false).maybeSingle();
      if (!p) return json({ error: "Projekt nije pronađen." }, 404);
      const { data: photos } = await db.from("project_photos").select("id,title,storage_path,taken_at,created_at").eq("project_id", p.id).eq("is_public", true).order("taken_at", { ascending: true }).limit(60);
      const urls = await sign((photos ?? []).map(ph => ph.storage_path));
      const row = p as Row;
      return json({ project: { ...card(row), description: row.public_description, included: row.public_included ?? [], testimonial: row.public_testimonial,
        photos: (photos ?? []).flatMap(ph => urls.get(ph.storage_path) ? [{ id: ph.id, title: ph.title, taken_at: ph.taken_at ?? ph.created_at, url: urls.get(ph.storage_path) }] : []) } });
    }

    const { data: rows, error } = await db.from("projects").select(FIELDS).eq("is_public", true).eq("is_draft", false).order("end_date", { ascending: false, nullsFirst: false }).order("id").limit(60);
    if (error) throw error;
    const list = (rows ?? []) as Row[];
    const covers = new Map<string, string>();
    if (list.length) {
      const { data: photos } = await db.from("project_photos").select("project_id,storage_path,taken_at").in("project_id", list.map(p => p.id)).eq("is_public", true).order("taken_at", { ascending: false }).limit(1000);
      for (const ph of photos ?? []) if (!covers.has(ph.project_id)) covers.set(ph.project_id, ph.storage_path);
    }
    const urls = await sign([...covers.values()]);
    return json({ projects: list.map(p => ({ ...card(p), cover_url: urls.get(covers.get(p.id) ?? "") ?? null })) });
  } catch (e) { console.error("public-portfolio", e instanceof Error ? e.message : e); return json({ error: "Projekte nije moguće učitati." }, 500); }
});
