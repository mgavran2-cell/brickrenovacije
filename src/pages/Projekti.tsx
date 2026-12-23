import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import QuoteRequestDialog from "@/components/QuoteRequestDialog";
import { durationWeeks, fetchPortfolio, placeLine } from "@/lib/portfolio";

const Projekti = () => {
  const [quoteOpen, setQuoteOpen] = useState(false);
  const { data: projects, isLoading, isError, refetch } = useQuery({ queryKey: ["public-portfolio"], queryFn: fetchPortfolio, staleTime: 30 * 60 * 1000 });
  const empty = !isLoading && !isError && projects?.length === 0;
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <section className="pt-32 pb-16 section-padding">
        <div className="container-narrow">
          <div className="text-center max-w-3xl mx-auto">
            <span className="eyebrow">Naši projekti</span>
            <h1 className="mt-4">Pogledajte naše realizirane projekte</h1>
            <p className="lead mt-6 max-w-2xl mx-auto">
              Svaki projekt je priča za sebe. Ovdje objavljujemo završene renovacije sa stvarnim fotografijama s gradilišta.
            </p>
          </div>
        </div>
      </section>

      <section className="section-padding pb-24">
        <div className="container-narrow">
          {isLoading && <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-10" aria-busy="true" aria-label="Učitavanje projekata">{[0, 1, 2].map(i => <div key={i} className="rounded-2xl overflow-hidden border border-border/50"><div className="aspect-[4/5] bg-muted animate-pulse" /><div className="p-6 space-y-3"><div className="h-4 w-24 bg-muted rounded animate-pulse" /><div className="h-5 w-3/4 bg-muted rounded animate-pulse" /></div></div>)}</div>}

          {isError && <div className="text-center max-w-xl mx-auto rounded-2xl border border-border/60 bg-card p-10"><h2 className="text-2xl">Projekte trenutno nije moguće učitati</h2><p className="text-muted-foreground mt-3">Pokušajte ponovno za nekoliko trenutaka.</p><Button variant="outline" className="mt-6" onClick={() => void refetch()}>Pokušaj ponovno</Button></div>}

          {empty && <div className="text-center max-w-2xl mx-auto rounded-2xl border border-border/60 bg-brick-light p-10 md:p-14">
            <span className="eyebrow">Uskoro</span>
            <h2 className="mt-4">Prvi projekti stižu uskoro</h2>
            <p className="lead mt-4">Pripremamo fotografije i opise naših završenih renovacija. U međuvremenu Vam rado pokažemo radove uživo i pripremimo procjenu za Vaš prostor.</p>
          </div>}

          {!!projects?.length && <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-10">
            {projects.map((project, index) => {
              const weeks = durationWeeks(project.start_date, project.end_date);
              return (
                <Link key={project.slug} to={`/projekti/${project.slug}`}
                  className="group block rounded-2xl overflow-hidden bg-card border border-border/50 hover:border-primary/40 transition-all duration-500 hover:shadow-xl opacity-0 animate-fade-up focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  style={{ animationDelay: `${index * 0.1}s`, animationFillMode: "forwards" }}>
                  <div className="aspect-[4/5] overflow-hidden bg-muted">
                    {project.cover_url && <img src={project.cover_url} alt={project.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-[800ms] ease-out" />}
                  </div>
                  <div className="p-6">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      {project.property_type && <span className="text-xs font-medium px-3 py-1 rounded-full bg-primary/10 text-primary">{project.property_type}</span>}
                      {weeks && <span className="text-xs text-muted-foreground">{weeks} {weeks === 1 ? "tjedan" : weeks < 5 ? "tjedna" : "tjedana"}</span>}
                    </div>
                    <h3 className="text-lg font-bold mb-2 group-hover:text-primary transition-colors">{project.title}</h3>
                    {placeLine(project) && <p className="text-sm text-muted-foreground mb-3">{placeLine(project)}</p>}
                    {project.excerpt && <p className="text-muted-foreground text-sm leading-relaxed line-clamp-3">{project.excerpt}</p>}
                  </div>
                </Link>
              );
            })}
          </div>}

          <div className="mt-16 text-center">
            <p className="text-lg text-muted-foreground mb-6">{empty ? "Planirate renovaciju? Javite nam se za besplatnu procjenu." : "Želite sličnu renovaciju? Javite nam se za besplatnu procjenu."}</p>
            <Button size="lg" className="group" onClick={() => setQuoteOpen(true)}>
              Zatraži ponudu
              <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Button>
            <QuoteRequestDialog open={quoteOpen} onOpenChange={setQuoteOpen} />
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Projekti;
