import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Quote } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import QuoteRequestDialog from "@/components/QuoteRequestDialog";
import { durationWeeks, fetchPortfolioProject, monthYear, placeLine } from "@/lib/portfolio";
import { validateSlug } from "@/lib/settings";

const ProjektJavni = () => {
  const { slug = "" } = useParams();
  const validSlug = validateSlug(slug) === null;
  const { data: project, isLoading, isError, refetch } = useQuery({ queryKey: ["public-portfolio", slug], enabled: validSlug, queryFn: () => fetchPortfolioProject(slug), staleTime: 30 * 60 * 1000 });
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const photos = project?.photos ?? [];
  const move = useCallback((n: number) => setCurrent(i => i == null || !photos.length ? i : (i + n + photos.length) % photos.length), [photos.length]);

  useEffect(() => {
    if (!project) return;
    const previous = document.title;
    document.title = `${project.title}${project.place ? ` – ${project.place}` : ""} | Brick Renovacije`;
    return () => { document.title = previous; };
  }, [project]);
  useEffect(() => {
    if (current == null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, move]);

  const shell = (content: React.ReactNode) => <div className="min-h-screen bg-background"><Header /><main className="pt-28 md:pt-32">{content}</main><Footer /></div>;

  if (validSlug && isLoading) return shell(<div className="px-4 sm:px-6 lg:px-8 py-16"><div className="container-narrow" aria-busy="true" aria-label="Učitavanje projekta"><div className="h-4 w-40 bg-muted rounded animate-pulse mb-6" /><div className="aspect-[16/9] rounded-2xl bg-muted animate-pulse" /></div></div>);
  if (isError) return shell(<div className="px-4 sm:px-6 lg:px-8 py-16 text-center"><div className="container-narrow max-w-xl"><h1 className="text-3xl">Projekt trenutno nije moguće učitati</h1><p className="text-muted-foreground mt-4">Pokušajte ponovno za nekoliko trenutaka.</p><Button variant="outline" className="mt-6" onClick={() => void refetch()}>Pokušaj ponovno</Button></div></div>);
  if (!validSlug || !project) return shell(<div className="px-4 sm:px-6 lg:px-8 py-16 text-center"><div className="container-narrow max-w-xl"><span className="eyebrow">Projekti</span><h1 className="mt-4">Projekt nije pronađen</h1><p className="lead mt-4">Ovaj projekt ne postoji ili više nije objavljen.</p><Button className="mt-8" asChild><Link to="/projekti">Svi projekti</Link></Button></div></div>);

  const hero = photos[photos.length - 1];
  const chip = monthYear(project.end_date ?? hero?.taken_at);
  const eyebrow = placeLine(project);
  const weeks = durationWeeks(project.start_date, project.end_date);
  const paragraphs = (project.description ?? "").split(/\n\s*\n|\r?\n/).map(p => p.trim()).filter(Boolean);
  const facts = [["Lokacija", [project.place, project.city].filter((v, i, a) => v && a.indexOf(v) === i).join(", ")], ["Tip nekretnine", project.property_type ?? ""], ["Površina", project.area_sqm ? `${project.area_sqm} m²` : ""], ["Trajanje radova", weeks ? `${weeks} ${weeks === 1 ? "tjedan" : weeks < 5 ? "tjedna" : "tjedana"}` : ""], ["Završeno", monthYear(project.end_date)]].filter(([, v]) => v);
  const active = current == null ? null : photos[current];

  return shell(<>
    <section className="px-4 sm:px-6 lg:px-8">
      <div className="container-narrow">
        <nav aria-label="Navigacijski put" className="text-sm text-muted-foreground mb-6"><Link to="/projekti" className="hover:text-foreground transition-colors">Projekti</Link><span className="mx-2">/</span><span className="text-foreground">{project.title}</span></nav>
        <div className="relative">
          <div className="relative aspect-[4/3] md:aspect-[16/9] rounded-2xl overflow-hidden bg-secondary">
            {hero ? <img src={hero.url} alt={hero.title || project.title} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-muted-foreground">Fotografije stižu uskoro</div>}
            {hero && chip && <span className="absolute top-4 left-4 md:top-6 md:left-6 bg-foreground text-background text-xs tracking-widest uppercase rounded-full px-4 py-2">Poslije · {chip}</span>}
          </div>
          <div className="relative -mt-10 mx-4 md:mx-0 md:mt-0 md:absolute md:left-8 md:-bottom-10 md:max-w-xl bg-card rounded-2xl shadow-xl p-6 md:p-8 border border-border/50">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h1 className="mt-3 text-3xl md:text-5xl break-words">{project.title}</h1>
          </div>
        </div>
      </div>
    </section>

    <section className="px-4 sm:px-6 lg:px-8 pt-12 md:pt-28 pb-16">
      <div className="container-narrow grid lg:grid-cols-3 gap-10 lg:gap-16">
        <div className="lg:col-span-2 space-y-5">
          {paragraphs.length ? paragraphs.map((p, i) => <p key={i} className={i === 0 ? "lead" : "text-muted-foreground leading-relaxed"}>{p}</p>) : <p className="lead">Opis projekta stiže uskoro.</p>}
        </div>
        {facts.length > 0 && <aside className="bg-brick-light rounded-2xl p-6 md:p-8 self-start"><dl className="space-y-4">{facts.map(([l, v]) => <div key={l}><dt className="text-xs uppercase tracking-widest text-muted-foreground">{l}</dt><dd className="mt-1 font-medium first-letter:uppercase">{v}</dd></div>)}</dl></aside>}
      </div>
    </section>

    {project.included.length > 0 && <section className="px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      <div className="container-narrow">
        <h2>Što je uključeno</h2>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">{project.included.map(item => <li key={item} className="flex items-start gap-3 rounded-xl border border-border/60 bg-card p-4"><span className="mt-0.5 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"><Check size={14} /></span><span>{item}</span></li>)}</ul>
      </div>
    </section>}

    {photos.length > 0 && <section className="px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      <div className="container-narrow">
        <h2>Od početka do predaje</h2>
        <p className="text-muted-foreground mt-3">Fotografije s gradilišta, redom kako su radovi napredovali.</p>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mt-8">{photos.map((ph, i) => <button key={ph.id} type="button" onClick={() => setCurrent(i)} aria-label={`Otvori fotografiju ${i + 1} od ${photos.length}${ph.title ? `: ${ph.title}` : ""}`} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><img src={ph.url} alt={ph.title || `${project.title} – fotografija ${i + 1}`} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-[800ms] ease-out" /></button>)}</div>
      </div>
    </section>}

    {project.testimonial && <section className="px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      <div className="container-narrow"><figure className="bg-brick-light rounded-2xl p-8 md:p-12 max-w-3xl mx-auto text-center"><Quote className="mx-auto text-primary mb-5" /><blockquote className="font-serif text-2xl md:text-3xl leading-snug">„{project.testimonial}”</blockquote><figcaption className="text-sm text-muted-foreground mt-5">Klijent{project.place ? `, ${project.place}` : ""}</figcaption></figure></div>
    </section>}

    <section className="px-4 sm:px-6 lg:px-8 pt-10 pb-24">
      <div className="container-narrow text-center">
        <h2>Zatražite procjenu za svoj projekt</h2>
        <p className="lead mt-4 max-w-2xl mx-auto">Recite nam što planirate — javljamo se s okvirnom cijenom i prijedlogom sljedećih koraka.</p>
        <Button size="lg" className="group mt-8" onClick={() => setQuoteOpen(true)}>Zatraži procjenu<ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" /></Button>
      </div>
    </section>
    <QuoteRequestDialog open={quoteOpen} onOpenChange={setQuoteOpen} />

    <Dialog open={!!active} onOpenChange={o => { if (!o) setCurrent(null); }}>
      <DialogContent className="w-[96vw] max-w-5xl max-h-[95dvh] overflow-y-auto">
        <DialogTitle className="pr-8 break-words">{active?.title || project.title}</DialogTitle>
        <DialogDescription>{current != null ? `Fotografija ${current + 1} od ${photos.length}` : " "}</DialogDescription>
        {active && <div className="relative flex items-center justify-center min-h-40">
          <img src={active.url} alt={active.title || project.title} className="max-h-[70dvh] max-w-full object-contain rounded-lg" />
          {photos.length > 1 && <><Button variant="secondary" size="icon" className="absolute left-2" aria-label="Prethodna fotografija" onClick={() => move(-1)}><ChevronLeft /></Button><Button variant="secondary" size="icon" className="absolute right-2" aria-label="Sljedeća fotografija" onClick={() => move(1)}><ChevronRight /></Button></>}
        </div>}
      </DialogContent>
    </Dialog>
  </>);
};
export default ProjektJavni;
