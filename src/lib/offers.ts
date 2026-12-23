import type { Tables } from "@/integrations/supabase/types";

export type Offer = Tables<"offers">;
export type OfferItem = Tables<"offer_items">;
export type CatalogItem = Tables<"catalog_items">;

export const OFFER_CATEGORIES = ["materijali", "rad", "dodaci"] as const;
export type OfferCategory = typeof OFFER_CATEGORIES[number];
export const CATEGORY_LABELS: Record<string, string> = { materijali: "Materijali", rad: "Rad", dodaci: "Dodaci" };
export const UNITS = ["m²", "m", "m³", "kom", "kpl", "sat", "dan", "kg", "%"] as const;
export const VAT_RATES = [0, 5, 13, 25] as const;
export const DEFAULT_PAYMENT_TERMS = "Avans 30%, po fazama 60%, nakon predaje 10%.";
export const OFFER_VALID_DAYS = 30;
export const CLIENT_VISIBLE_STATUSES = ["poslano", "prihvaceno", "odbijeno", "isteklo"];

/** Row as edited in the quote builder (ids are generated in the browser so rows can be saved in one upsert). */
export interface OfferItemDraft {
  id: string;
  category: OfferCategory;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_percent: number;
  catalog_item_id: string | null;
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (n: unknown) => { const v = Number(n); return Number.isFinite(v) ? v : 0; };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** quantity × unit price × (1 − discount/100), rounded to cents — same rule as the database trigger. */
export const lineTotal = (item: Pick<OfferItemDraft, "quantity" | "unit_price" | "discount_percent">) =>
  round2(Math.max(0, num(item.quantity)) * Math.max(0, num(item.unit_price)) * (1 - clamp(num(item.discount_percent), 0, 100) / 100));

export const categorySum = (items: OfferItemDraft[], category: string) =>
  round2(items.filter(i => i.category === category).reduce((s, i) => s + lineTotal(i), 0));

export const offerTotals = (items: OfferItemDraft[], vatRate: number) => {
  const subtotal = round2(items.reduce((s, i) => s + lineTotal(i), 0));
  const vatAmount = round2(subtotal * num(vatRate) / 100);
  return { subtotal, vatAmount, total: round2(subtotal + vatAmount) };
};

export const formatEur = (n: number | null | undefined) =>
  `${new Intl.NumberFormat("hr-HR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num(n))} €`;

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Offers are valid 30 days from the issue date unless changed. */
export const defaultValidUntil = (issueDate: string) => {
  const [y, m, d] = issueDate.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + OFFER_VALID_DAYS));
};

export const newItem = (category: OfferCategory, id: string): OfferItemDraft =>
  ({ id, category, description: "", quantity: 1, unit: "kom", unit_price: 0, discount_percent: 0, catalog_item_id: null });

/** Catalog pick copies description, unit and price; quantity starts at 1. */
export const itemFromCatalog = (c: Pick<CatalogItem, "id" | "category" | "description" | "default_unit" | "default_price">, id: string): OfferItemDraft =>
  ({ id, category: c.category as OfferCategory, description: c.description, quantity: 1, unit: c.default_unit, unit_price: num(c.default_price), discount_percent: 0, catalog_item_id: c.id });

export const itemFromRow = (r: OfferItem, id = r.id): OfferItemDraft =>
  ({ id, category: r.category as OfferCategory, description: r.description, quantity: num(r.quantity), unit: r.unit, unit_price: num(r.unit_price), discount_percent: num(r.discount_percent), catalog_item_id: r.catalog_item_id });

export const validateOfferForSend = (o: { project_id: string; title: string; valid_until: string; items: OfferItemDraft[] }) => {
  if (!o.project_id) return "Odaberite projekt.";
  if (!o.title.trim()) return "Unesite naslov ponude.";
  if (!o.valid_until) return "Unesite do kada ponuda vrijedi.";
  if (o.items.length === 0) return "Dodajte barem jednu stavku.";
  if (o.items.some(i => !i.description.trim())) return "Svaka stavka mora imati opis.";
  return null;
};

export type OfferAction = "pdf" | "resend" | "copy" | "cancel" | "delete";
export const offerActions = (status: string): OfferAction[] => {
  if (status === "draft") return ["pdf", "copy", "delete"];
  if (status === "poslano") return ["pdf", "resend", "copy", "cancel"];
  return ["pdf", "copy"];
};

/** A sent offer past its "valid until" date is shown as expired; the stored status is left to the document flow. */
export const effectiveOfferStatus = (o: { status: string; valid_until: string | null }, today = isoDate(new Date())) =>
  o.status === "poslano" && !!o.valid_until && o.valid_until < today ? "isteklo" : o.status;
/** Row actions by displayed status: an expired offer can no longer be re-sent, only cancelled or copied. */
export const offerActionsFor = (o: { status: string; valid_until: string | null }, today = isoDate(new Date())): OfferAction[] =>
  o.status === "poslano" && effectiveOfferStatus(o, today) === "isteklo" ? ["pdf", "copy", "cancel"] : offerActions(o.status);

export const groupClientOffers = <T extends { status: string }>(offers: T[]) => ({
  pending: offers.filter(o => o.status === "poslano"),
  accepted: offers.filter(o => o.status === "prihvaceno"),
  other: offers.filter(o => o.status !== "poslano" && o.status !== "prihvaceno"),
});

/** Moves `dragId` to the position of `targetId` (rows only reorder inside their own category). */
export const reorderItems = (items: OfferItemDraft[], dragId: string, targetId: string) => {
  const from = items.findIndex(i => i.id === dragId), to = items.findIndex(i => i.id === targetId);
  if (from < 0 || to < 0 || from === to || items[from].category !== items[to].category) return items;
  const next = [...items]; const [moved] = next.splice(from, 1); next.splice(to, 0, moved);
  return next;
};
