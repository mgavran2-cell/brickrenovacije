import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast-notifications";
import { supabase } from "@/integrations/supabase/client";
import type { Project } from "@/lib/projects";
import { parseIncluded, slugify, validateSlug } from "@/lib/settings";

/** Staff control over what the public portfolio shows for one project. Client name, address and prices are never published. */
const ProjectPortfolioSettings = ({ project, onSaved }: { project: Project; onSaved: () => void }) => {
  const suggested = slugify([project.title, project.neighborhood].filter(Boolean).join(" "));
  const [form, setForm] = useState({ is_public: false, slug: "", description: "", included: "", testimonial: "" });
  const [errors, setErrors] = useState<{ slug?: string | null; description?: string | null; general?: string | null }>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setForm({ is_public: project.is_public, slug: project.public_slug ?? suggested, description: project.public_description ?? "", included: (project.public_included ?? []).join("\n"), testimonial: project.public_testimonial ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, project.is_public, project.public_slug, project.public_description, project.public_testimonial, (project.public_included ?? []).join("|")]);
  const photos = useQuery({ queryKey: ["public-photo-count", project.id], refetchOnWindowFocus: true, queryFn: async () => { const { count, error } = await supabase.from("project_photos").select("id", { count: "exact", head: true }).eq("project_id", project.id).eq("is_public", true); if (error) throw error; return count ?? 0; } });

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (saving) return;
    const slug = form.slug.trim();
    const next = {
      slug: validateSlug(slug),
      description: form.is_public && form.description.trim().length < 40 ? "Za objavu dodajte opis od barem 40 znakova." : form.description.length > 4000 ? "Opis može imati najviše 4000 znakova." : null,
      general: form.is_public && project.is_draft ? "Projekt je još u pripremi (draft) i ne može se objaviti." : form.testimonial.length > 1000 ? "Izjava klijenta može imati najviše 1000 znakova." : null,
    };
    setErrors(next); if (next.slug || next.description || next.general) return;
    setSaving(true);
    const included = parseIncluded(form.included);
    const { data, error } = await supabase.from("projects").update({ is_public: form.is_public, public_slug: slug, public_description: form.description.trim() || null, public_included: included.length ? included : null, public_testimonial: form.testimonial.trim() || null }).eq("id", project.id).select("id");
    setSaving(false);
    if (error?.code === "23505") { setErrors({ slug: "Ova adresa je već zauzeta. Odaberite drugu." }); return; }
    if (error || !data?.length) { toast.error("Postavke nisu spremljene", "Pokušajte ponovno."); return; }
    toast.success(form.is_public ? "Projekt je objavljen" : "Postavke portfolija spremljene", form.is_public ? `brick.hr/projekti/${slug}` : "Projekt nije javno vidljiv.");
    onSaved();
  };

  return (
    <form onSubmit={save} className="bg-dash-card rounded-2xl border border-dash-border p-6 md:p-8 max-w-3xl space-y-6" noValidate>
      <div>
        <h2 className="text-2xl font-serif font-normal">Javni portfolio</h2>
        <p className="text-dash-muted mt-2">Objavljuju se samo naslov, kvart, površina, datumi, tekst ispod i fotografije koje označite kao javne. Ime klijenta, adresa i cijene ostaju privatni.</p>
      </div>
      <div className="flex items-start justify-between gap-4 rounded-xl border border-dash-border p-4">
        <label htmlFor="portfolio-public" className="min-w-0"><span className="block font-medium">Prikaži na javnom portfoliju</span><span className="block text-sm text-dash-subtle mt-0.5">Projekt se pojavljuje na stranici Projekti i dobiva vlastitu stranicu.</span></label>
        <Switch id="portfolio-public" checked={form.is_public} onCheckedChange={v => setForm(f => ({ ...f, is_public: v }))} className="shrink-0 mt-0.5" />
      </div>
      <div>
        <label htmlFor="portfolio-slug" className="block text-sm font-medium mb-2">Adresa stranice</label>
        <div className="flex items-center gap-2"><span className="text-sm text-dash-subtle whitespace-nowrap">/projekti/</span><Input id="portfolio-slug" value={form.slug} maxLength={80} aria-invalid={!!errors.slug} onChange={e => setForm(f => ({ ...f, slug: e.target.value.toLowerCase() }))} onBlur={() => setForm(f => ({ ...f, slug: slugify(f.slug) }))} /></div>
        {errors.slug ? <p role="alert" className="text-sm text-destructive mt-1.5">{errors.slug}</p> : <p className="text-sm text-dash-subtle mt-1.5">Mala slova, brojke i crtice.</p>}
      </div>
      <div>
        <label htmlFor="portfolio-description" className="block text-sm font-medium mb-2">Opis projekta</label>
        <Textarea id="portfolio-description" rows={7} value={form.description} maxLength={4000} aria-invalid={!!errors.description} placeholder="Dva do tri odlomka: zatečeno stanje, što je napravljeno i rezultat." onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
        {errors.description && <p role="alert" className="text-sm text-destructive mt-1.5">{errors.description}</p>}
      </div>
      <div>
        <label htmlFor="portfolio-included" className="block text-sm font-medium mb-2">Što je uključeno</label>
        <Textarea id="portfolio-included" rows={5} value={form.included} placeholder={"Nova kupaonica\nElektroinstalacije\nParket u svim sobama"} onChange={e => setForm(f => ({ ...f, included: e.target.value }))} />
        <p className="text-sm text-dash-subtle mt-1.5">Jedna stavka po retku, najviše 20.</p>
      </div>
      <div>
        <label htmlFor="portfolio-testimonial" className="block text-sm font-medium mb-2">Izjava klijenta (opcionalno)</label>
        <Textarea id="portfolio-testimonial" rows={3} value={form.testimonial} maxLength={1000} onChange={e => setForm(f => ({ ...f, testimonial: e.target.value }))} />
        <p className="text-sm text-dash-subtle mt-1.5">Objavite samo izjavu koju je klijent stvarno dao i odobrio. Prikazuje se bez imena.</p>
      </div>
      <p className="text-sm text-dash-muted">Javnih fotografija: <strong>{photos.data ?? "—"}</strong>. Označite ih gumbom „Objavi” u kartici Fotografije; najnovija postaje naslovna.</p>
      {errors.general && <p role="alert" className="text-sm text-destructive">{errors.general}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving}>{saving ? "Spremanje…" : "Spremi promjene"}</Button>
        {project.is_public && project.public_slug && <Button type="button" variant="outline" asChild><a href={`/projekti/${project.public_slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} className="mr-2" />Otvori javnu stranicu</a></Button>}
      </div>
    </form>
  );
};
export default ProjectPortfolioSettings;
