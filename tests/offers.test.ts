import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { defaultValidUntil, groupClientOffers, itemFromCatalog, lineTotal, newItem, offerActions, offerTotals, reorderItems, validateOfferForSend, UNITS, VAT_RATES, type OfferItemDraft } from "../src/lib/offers";
import { buildOfferPdf } from "../src/lib/offerPdf";

const item = (o: Partial<OfferItemDraft>): OfferItemDraft => ({ ...newItem("materijali", crypto.randomUUID()), description: "Stavka", ...o });

describe("Offer rules", () => {
  test("line total = quantity × price × (1 − discount/100)", () => {
    expect(lineTotal({ quantity: 12.5, unit_price: 54, discount_percent: 0 })).toBe(675);
    expect(lineTotal({ quantity: 10, unit_price: 35, discount_percent: 10 })).toBe(315);
    expect(lineTotal({ quantity: 3, unit_price: 1.8, discount_percent: 5 })).toBe(5.13);
  });
  test("totals: subtotal, VAT and grand total", () => {
    const items = [item({ quantity: 10, unit_price: 100 }), item({ category: "rad", quantity: 2, unit_price: 450, discount_percent: 10 })];
    expect(offerTotals(items, 25)).toEqual({ subtotal: 1810, vatAmount: 452.5, total: 2262.5 });
    expect(offerTotals(items, 13)).toEqual({ subtotal: 1810, vatAmount: 235.3, total: 2045.3 });
    expect(offerTotals(items, 0).total).toBe(1810);
  });
  test("Croatian VAT rates and units", () => {
    expect([...VAT_RATES]).toEqual([0, 5, 13, 25]);
    expect([...UNITS]).toEqual(["m²", "m", "m³", "kom", "kpl", "sat", "dan", "kg", "%"]);
  });
  test("valid until defaults to 30 days after issue", () => {
    expect(defaultValidUntil("2026-12-14")).toBe("2027-01-13");
    expect(defaultValidUntil("2026-02-01")).toBe("2026-03-03");
  });
  test("catalog item is copied with quantity 1", () => {
    const i = itemFromCatalog({ id: "c1", category: "rad", description: "Montaža sanitarija", default_unit: "kpl", default_price: 450 }, "x");
    expect(i).toMatchObject({ category: "rad", description: "Montaža sanitarija", unit: "kpl", unit_price: 450, quantity: 1, discount_percent: 0, catalog_item_id: "c1" });
  });
  test("sending needs project, title, valid-until and at least one item", () => {
    const ok = { project_id: "p", title: "Ponuda", valid_until: "2027-01-13", items: [item({})] };
    expect(validateOfferForSend(ok)).toBeNull();
    expect(validateOfferForSend({ ...ok, project_id: "" })).not.toBeNull();
    expect(validateOfferForSend({ ...ok, title: "  " })).not.toBeNull();
    expect(validateOfferForSend({ ...ok, valid_until: "" })).not.toBeNull();
    expect(validateOfferForSend({ ...ok, items: [] })).not.toBeNull();
  });
  test("only drafts can be deleted, only sent offers resent or cancelled", () => {
    expect(offerActions("draft")).toEqual(["pdf", "copy", "delete"]);
    expect(offerActions("poslano")).toEqual(["pdf", "resend", "copy", "cancel"]);
    expect(offerActions("prihvaceno")).toEqual(["pdf", "copy"]);
  });
  test("client grouping: awaiting answer, accepted, other", () => {
    const g = groupClientOffers(["poslano", "prihvaceno", "odbijeno", "isteklo"].map(status => ({ status })));
    expect([g.pending.length, g.accepted.length, g.other.length]).toEqual([1, 1, 2]);
  });
  test("reordering stays inside a category", () => {
    const a = item({ id: "a" }), b = item({ id: "b" }), c = item({ id: "c", category: "rad" });
    expect(reorderItems([a, b, c], "b", "a").map(i => i.id)).toEqual(["b", "a", "c"]);
    expect(reorderItems([a, b, c], "c", "a").map(i => i.id)).toEqual(["a", "b", "c"]);
  });
  test("PDF is generated with Croatian text and paginates long offers", async () => {
    const f = (n: string) => new Uint8Array(readFileSync(`public/fonts/${n}`));
    const fonts = { regular: f("Inter-Regular.ttf"), bold: f("Inter-SemiBold.ttf"), serif: f("Fraunces-Regular.ttf") };
    const items = Array.from({ length: 70 }, (_, i) => item({ category: (["materijali", "rad", "dodaci"] as const)[i % 3], description: `Pločice Marazzi Grande 60×120 – žbukanje, čišćenje i đubrenje šljunka ${i}`, quantity: 12.5, unit: "m²", unit_price: 54, discount_percent: i % 2 ? 5 : 0 }));
    const bytes = await buildOfferPdf({ offerNumber: "P2026-001", title: "Kompletna renovacija kupaonice – Šubićeva", clientName: "Ivana Kovač", projectTitle: "Stan Črnomerec", address: "Šubićeva 12, Zagreb", issueDate: "2026-12-14", validUntil: "2027-01-13", managerName: "Marko Gavran", vatRate: 25, items, notes: "Uključeno: materijal i rad.\nNije uključeno: namještaj.", paymentTerms: "Avans 30%, po fazama 60%, nakon predaje 10%." }, fonts);
    if (process.env.OFFER_PDF_OUT) await Bun.write(process.env.OFFER_PDF_OUT, bytes);
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(2);
    expect(bytes.length).toBeLessThan(10 * 1024 * 1024);
  });
});
