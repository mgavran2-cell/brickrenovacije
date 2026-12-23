import { supabase } from "@/integrations/supabase/client";

/** Public portfolio data. It comes only from the public-portfolio function, which returns whitelisted fields of projects marked as public. */
export interface PortfolioCard { slug: string; title: string; place: string | null; city: string | null; area_sqm: number | null; property_type: string | null; start_date: string | null; end_date: string | null; excerpt: string; cover_url?: string | null }
export interface PortfolioPhoto { id: string; title: string | null; taken_at: string | null; url: string }
export interface PortfolioProject extends PortfolioCard { description: string | null; included: string[]; testimonial: string | null; photos: PortfolioPhoto[] }

export const fetchPortfolio = async (): Promise<PortfolioCard[]> => {
  const { data, error } = await supabase.functions.invoke("public-portfolio", { body: {} });
  if (error || !Array.isArray(data?.projects)) throw new Error("Projekte nije moguće učitati.");
  return data.projects;
};
/** Resolves to null when the project does not exist or is not public. */
export const fetchPortfolioProject = async (slug: string): Promise<PortfolioProject | null> => {
  const { data, error } = await supabase.functions.invoke("public-portfolio", { body: { slug } });
  if (error) {
    const status = (error as { context?: Response }).context?.status;
    if (status === 404 || status === 400) return null;
    throw new Error("Projekt nije moguće učitati.");
  }
  return data?.project ?? null;
};

const MONTHS = ["siječanj", "veljača", "ožujak", "travanj", "svibanj", "lipanj", "srpanj", "kolovoz", "rujan", "listopad", "studeni", "prosinac"];
/** "prosinac 2026" from an ISO date; empty when the date is missing. */
export const monthYear = (iso: string | null | undefined) => {
  const m = /^(\d{4})-(\d{2})/.exec(iso ?? "");
  return m && MONTHS[Number(m[2]) - 1] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
};
/** "Trešnjevka · 68 m²" — whichever parts exist. */
export const placeLine = (p: Pick<PortfolioCard, "place" | "area_sqm">) => [p.place, p.area_sqm ? `${p.area_sqm} m²` : null].filter(Boolean).join(" · ");
/** Whole weeks between start and end (at least 1), or null when a date is missing. */
export const durationWeeks = (start: string | null, end: string | null) => {
  if (!start || !end) return null;
  const days = (Date.parse(end) - Date.parse(start)) / 86400000;
  return Number.isFinite(days) && days >= 0 ? Math.max(1, Math.round(days / 7)) : null;
};
