import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { DEFAULT_PAYMENT_TERMS, defaultValidUntil, isoDate, itemFromRow, lineTotal, type Offer, type OfferItemDraft } from "@/lib/offers";
import { buildOfferPdf, loadOfferFonts, type OfferCompany, type OfferPdfData } from "@/lib/offerPdf";

export interface OfferProject { id: string; title: string; client_name: string; client_email: string | null; address: string | null; city: string | null; is_draft: boolean }
export const OFFER_PROJECT_COLUMNS = "id,title,client_name,client_email,address,city,is_draft";

/** Inserts an offer with the next free number; retries when two people create one at the same moment. */
export const createOffer = async (fields: Omit<TablesInsert<"offers">, "offer_number">): Promise<Offer | null> => {
  for (let attempt = 0; attempt < 4; attempt++) {
    const n = await supabase.rpc("generate_offer_number");
    if (n.error || !n.data) return null;
    const { data, error } = await supabase.from("offers").insert({ ...fields, offer_number: n.data }).select("*").single();
    if (data) {
      await supabase.from("project_activity_log").insert({ project_id: data.project_id, actor_id: fields.created_by ?? null, action: "offer_created", entity_type: "offer", entity_id: data.id, metadata: { number: data.offer_number, title: data.title } });
      return data;
    }
    if (error?.code !== "23505") return null;
  }
  return null;
};

export const itemRows = (offerId: string, items: OfferItemDraft[], keepCatalog = true) => items.map((i, idx) => ({
  id: i.id, offer_id: offerId, catalog_item_id: keepCatalog ? i.catalog_item_id : null, category: i.category, description: i.description.trim(),
  quantity: i.quantity, unit: i.unit, unit_price: i.unit_price, discount_percent: i.discount_percent, line_total: lineTotal(i), sort_order: idx,
}));

export const loadOfferItems = async (offerId: string, freshIds = false): Promise<OfferItemDraft[] | null> => {
  const { data, error } = await supabase.from("offer_items").select("*").eq("offer_id", offerId).order("sort_order").order("created_at");
  if (error) return null;
  return data.map(r => itemFromRow(r, freshIds ? crypto.randomUUID() : r.id));
};

/** "Kopiraj kao novu": new draft for the same project with all items copied. */
export const duplicateOffer = async (source: Offer, userId: string | null): Promise<Offer | null> => {
  const items = await loadOfferItems(source.id, true);
  if (!items) return null;
  const today = isoDate(new Date());
  const copy = await createOffer({ project_id: source.project_id, title: source.title, issue_date: today, valid_until: defaultValidUntil(today), vat_rate: source.vat_rate, notes: source.notes, payment_terms: source.payment_terms ?? DEFAULT_PAYMENT_TERMS, manager_name: source.manager_name, created_by: userId });
  if (!copy) return null;
  if (items.length) {
    const { error } = await supabase.from("offer_items").insert(itemRows(copy.id, items));
    if (error) { await supabase.from("offers").delete().eq("id", copy.id); return null; }
  }
  return copy;
};

export const pdfDataFor = (o: Pick<Offer, "offer_number" | "title" | "issue_date" | "valid_until" | "manager_name" | "vat_rate" | "notes" | "payment_terms">, items: OfferItemDraft[], p: OfferProject | null | undefined): OfferPdfData => ({
  offerNumber: o.offer_number, title: o.title, clientName: p?.client_name ?? "", projectTitle: p?.title ?? "", address: [p?.address, p?.city].filter(Boolean).join(", "),
  issueDate: o.issue_date ?? "", validUntil: o.valid_until ?? "", managerName: o.manager_name ?? "", vatRate: Number(o.vat_rate), items, notes: o.notes ?? "", paymentTerms: o.payment_terms ?? "",
});

export const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};

let companyCache: Promise<OfferCompany | null> | null = null;
/** Company details and stamp for PDFs, read once per session; a failed read falls back to the default footer. */
const loadCompany = () => {
  if (!companyCache) companyCache = (async (): Promise<OfferCompany | null> => {
    const { data, error } = await supabase.from("company_settings").select("name,address,oib,iban,stamp_path").limit(1).maybeSingle();
    if (error || !data) { companyCache = null; return null; }
    let stamp: OfferCompany["stamp"] = null;
    if (data.stamp_path) {
      const file = await supabase.storage.from("company-assets").download(data.stamp_path);
      if (file.data) stamp = { bytes: await file.data.arrayBuffer(), png: data.stamp_path.toLowerCase().endsWith(".png") };
    }
    return { name: data.name, address: data.address, oib: data.oib, iban: data.iban, stamp };
  })();
  return companyCache;
};
export const invalidateCompanyCache = () => { companyCache = null; };

export const renderOfferPdf = async (data: OfferPdfData) => {
  const company = data.company === undefined ? await loadCompany().catch(() => null) : data.company;
  return new Blob([(await buildOfferPdf({ ...data, company }, await loadOfferFonts())) as BlobPart], { type: "application/pdf" });
};

/** Downloads the PDF the client received, or a fresh one for offers that were never sent. */
export const downloadOfferPdf = async (offer: Offer): Promise<boolean> => {
  const name = `Ponuda-${offer.offer_number}.pdf`;
  try {
    if (offer.document_id) {
      const doc = await supabase.from("project_documents").select("storage_path").eq("id", offer.document_id).maybeSingle();
      if (doc.data) { const file = await supabase.storage.from("project-documents").download(doc.data.storage_path); if (file.data) { saveBlob(file.data, name); return true; } }
    }
    const [items, project] = await Promise.all([loadOfferItems(offer.id), supabase.from("projects").select(OFFER_PROJECT_COLUMNS).eq("id", offer.project_id).maybeSingle()]);
    if (!items) return false;
    saveBlob(await renderOfferPdf(pdfDataFor(offer, items, project.data)), name);
    return true;
  } catch { return false; }
};

export const deleteDraftOffer = async (offer: Offer) => {
  const { data, error } = await supabase.from("offers").delete().eq("id", offer.id).eq("status", "draft").select("id");
  return !error && !!data?.length;
};

/** Cancelling goes through the linked document so the client can no longer sign it; the offer status follows. */
export const cancelOffer = async (offer: Offer, userId: string | null) => {
  if (offer.document_id) {
    const { error } = await supabase.from("project_documents").update({ status: "otkazano" }).eq("id", offer.document_id);
    if (error) return false;
    await supabase.from("project_activity_log").insert({ project_id: offer.project_id, actor_id: userId, action: "document_cancelled", entity_type: "offer", entity_id: offer.id, metadata: { number: offer.offer_number, title: offer.title } });
    return true;
  }
  const { error } = await supabase.from("offers").update({ status: "otkazano" }).eq("id", offer.id);
  return !error;
};
