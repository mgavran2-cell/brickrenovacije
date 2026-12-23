import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { CATEGORY_LABELS, OFFER_CATEGORIES, categorySum, formatEur, lineTotal, offerTotals, type OfferItemDraft } from "./offers";

export interface OfferPdfData {
  offerNumber: string; title: string; clientName: string; projectTitle: string; address: string;
  issueDate: string; validUntil: string; managerName: string; vatRate: number;
  items: OfferItemDraft[]; notes: string; paymentTerms: string;
  /** Company details from Postavke → Tvrtka; printed in the footer, with the stamp above the company signature line. */
  company?: OfferCompany | null;
}
export interface OfferCompany { name: string; address?: string | null; oib?: string | null; iban?: string | null; stamp?: { bytes: Uint8Array | ArrayBuffer; png: boolean } | null }
export interface OfferFonts { regular: ArrayBuffer | Uint8Array; bold: ArrayBuffer | Uint8Array; serif: ArrayBuffer | Uint8Array }

let cached: Promise<OfferFonts> | null = null;
/** Brand fonts with Croatian glyphs, served from /fonts and fetched once per session. */
export const loadOfferFonts = () => {
  if (!cached) {
    const get = async (f: string) => { const r = await fetch(`/fonts/${f}`); if (!r.ok) throw new Error(`Font ${f} unavailable`); return r.arrayBuffer(); };
    cached = Promise.all([get("Inter-Regular.ttf"), get("Inter-SemiBold.ttf"), get("Fraunces-Regular.ttf")])
      .then(([regular, bold, serif]) => ({ regular, bold, serif }))
      .catch(e => { cached = null; throw e; });
  }
  return cached;
};

const TERRA = rgb(177 / 255, 70 / 255, 37 / 255), INK = rgb(0.12, 0.12, 0.12), MUTED = rgb(0.45, 0.43, 0.41), SOFT = rgb(0.957, 0.945, 0.933), LINE = rgb(0.88, 0.86, 0.84), WHITE = rgb(1, 1, 1);
const W = 595.28, H = 841.89, M = 44, BOTTOM = 60;
const fmtDate = (d: string) => { const [y, m, day] = (d || "").split("-"); return y && m && day ? `${Number(day)}. ${Number(m)}. ${y}.` : "—"; };
const qty = (n: number) => new Intl.NumberFormat("hr-HR", { maximumFractionDigits: 2 }).format(n);
// eslint-disable-next-line no-control-regex
const clean = (s: string) => (s ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").replace(/\t/g, " ");

const wrap = (text: string, font: PDFFont, size: number, maxW: number) => {
  const out: string[] = [];
  for (const para of clean(text).split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word;
      while (font.widthOfTextAtSize(w, size) > maxW && w.length > 1) {
        let cut = w.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > maxW) cut--;
        if (line) { out.push(line); line = ""; }
        out.push(w.slice(0, cut)); w = w.slice(cut);
      }
      const test = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(test, size) > maxW && line) { out.push(line); line = w; } else line = test;
    }
    out.push(line);
  }
  return out;
};

export const buildOfferPdf = async (data: OfferPdfData, fonts: OfferFonts): Promise<Uint8Array> => {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Ponuda ${data.offerNumber}`); pdf.setAuthor("Brick Renovacije");
  const regular = await pdf.embedFont(fonts.regular);
  const bold = await pdf.embedFont(fonts.bold);
  const serif = await pdf.embedFont(fonts.serif, { subset: true });
  let page: PDFPage = pdf.addPage([W, H]); let y = H;
  const text = (s: string, x: number, yy: number, font: PDFFont, size: number, color = INK) => page.drawText(clean(s), { x, y: yy, font, size, color });
  const right = (s: string, xRight: number, yy: number, font: PDFFont, size: number, color = INK) => text(s, xRight - font.widthOfTextAtSize(clean(s), size), yy, font, size, color);
  const need = (h: number) => { if (y - h < BOTTOM) { page = pdf.addPage([W, H]); y = H - M; } };
  const paragraph = (s: string, font: PDFFont, size: number, color = INK, lh = size * 1.45, maxW = W - 2 * M) => {
    for (const l of wrap(s, font, size, maxW)) { need(lh); y -= lh; if (l) text(l, M, y, font, size, color); }
  };

  // Header
  page.drawRectangle({ x: 0, y: H - 64, width: W, height: 64, color: TERRA });
  text("brick.hr", M, H - 40, serif, 20, WHITE);
  right(`PONUDA BR. ${data.offerNumber}`, W - M, H - 37, bold, 9, WHITE);
  y = H - 64 - 26;
  text(`PONUDA ZA ${data.clientName.toUpperCase()}`, M, y, bold, 8.5, TERRA);
  y -= 6;
  paragraph(data.title || "Ponuda", serif, 25, INK, 31);
  y -= 16;

  // Info cards
  const cards: [string, string][] = [["DATUM", fmtDate(data.issueDate)], ["VRIJEDI DO", fmtDate(data.validUntil)], ["PROJEKT", data.projectTitle || "—"], ["ADRESA", data.address || "—"]];
  const gap = 8, cw = (W - 2 * M - gap * 3) / 4, ch = 54;
  cards.forEach(([l, v], i) => {
    const x = M + i * (cw + gap);
    page.drawRectangle({ x, y: y - ch, width: cw, height: ch, color: SOFT });
    text(l, x + 10, y - 17, bold, 7, MUTED);
    wrap(v, regular, 9.5, cw - 20).slice(0, 2).forEach((line, li) => text(line, x + 10, y - 32 - li * 12, regular, 9.5));
  });
  y -= ch + 14;

  // Total
  const t = offerTotals(data.items, data.vatRate);
  const th = 92;
  page.drawRectangle({ x: M, y: y - th, width: W - 2 * M, height: th, color: INK });
  const center = (s: string, yy: number, font: PDFFont, size: number, color = WHITE) => text(s, (W - font.widthOfTextAtSize(clean(s), size)) / 2, yy, font, size, color);
  center("UKUPNO S PDV-OM", y - 24, bold, 8, rgb(0.75, 0.73, 0.71));
  center(formatEur(t.total), y - 58, serif, 30);
  center(`Osnovica ${formatEur(t.subtotal)} + PDV ${data.vatRate}% ${formatEur(t.vatAmount)}`, y - 78, regular, 8.5, rgb(0.75, 0.73, 0.71));
  y -= th + 26;

  // Bill of quantities
  const cols = { qty: 330, unit: 362, price: 440, disc: 480, total: W - M };
  const descW = 250;
  for (const cat of OFFER_CATEGORIES) {
    const rows = data.items.filter(i => i.category === cat);
    if (!rows.length) continue;
    need(70);
    y -= 16; text(CATEGORY_LABELS[cat], M, y, serif, 15); right(formatEur(categorySum(data.items, cat)), W - M, y, bold, 10.5);
    y -= 16;
    text("OPIS", M, y, bold, 7, MUTED); right("KOL.", cols.qty, y, bold, 7, MUTED); text("JED.", cols.unit - 18, y, bold, 7, MUTED);
    right("CIJENA", cols.price, y, bold, 7, MUTED); right("POP.", cols.disc, y, bold, 7, MUTED); right("UKUPNO", cols.total, y, bold, 7, MUTED);
    y -= 6; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: LINE });
    for (const r of rows) {
      const lines = wrap(r.description || "—", regular, 9, descW);
      const rh = lines.length * 12 + 8;
      if (y - rh < BOTTOM) { page = pdf.addPage([W, H]); y = H - M; }
      const top = y - 14;
      lines.forEach((l, i) => text(l, M, top - i * 12, regular, 9));
      right(qty(r.quantity), cols.qty, top, regular, 9); text(r.unit, cols.unit - 18, top, regular, 9);
      right(formatEur(r.unit_price), cols.price, top, regular, 9);
      right(r.discount_percent ? `${qty(r.discount_percent)}%` : "—", cols.disc, top, regular, 9, MUTED);
      right(formatEur(lineTotal(r)), cols.total, top, bold, 9);
      y -= rh; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: LINE });
    }
    y -= 10;
  }

  // Summary
  need(74); y -= 8;
  ([["Osnovica", formatEur(t.subtotal), regular], [`PDV ${data.vatRate}%`, formatEur(t.vatAmount), regular], ["UKUPNO", formatEur(t.total), bold]] as [string, string, PDFFont][]).forEach(([l, v, f]) => {
    y -= 16; right(l, cols.price, y, f, 10, f === bold ? INK : MUTED); right(v, W - M, y, f, 10);
  });
  y -= 12;

  if (data.notes.trim()) { need(50); y -= 14; text("Napomene", M, y, serif, 14); y -= 4; paragraph(data.notes, regular, 9.5, INK); }
  if (data.paymentTerms.trim()) { need(50); y -= 18; text("Uvjeti plaćanja", M, y, serif, 14); y -= 4; paragraph(data.paymentTerms, regular, 9.5, INK); }

  // Signatures
  need(110); y -= 62;
  const sw = (W - 2 * M - 40) / 2;
  const company = data.company;
  const companyName = company?.name?.trim() || "Brick Renovacije";
  if (company?.stamp) {
    try {
      const img = company.stamp.png ? await pdf.embedPng(company.stamp.bytes) : await pdf.embedJpg(company.stamp.bytes);
      const scale = Math.min(120 / img.width, 54 / img.height, 1);
      page.drawImage(img, { x: M, y: y + 4, width: img.width * scale, height: img.height * scale });
    } catch { /* an unreadable stamp must not block the offer */ }
  }
  ([[`Za ${companyName}`, data.managerName], ["Klijent", data.clientName]] as [string, string][]).forEach(([l, n], i) => {
    const x = M + i * (sw + 40);
    page.drawLine({ start: { x, y }, end: { x: x + sw, y }, thickness: 0.7, color: INK });
    text(l, x, y - 13, bold, 8, MUTED); if (n) text(n, x, y - 26, regular, 9.5);
  });
  y -= 44; need(16); y -= 12;
  text("Ponuda se prihvaća digitalnim potpisom u klijentskom portalu brick.hr.", M, y, regular, 8, MUTED);

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const legal = [company?.address, company?.oib ? `OIB ${company.oib}` : "", company?.iban ? `IBAN ${company.iban.replace(/(.{4})/g, "$1 ").trim()}` : ""].map(v => clean(v ?? "").trim()).filter(Boolean).join(" · ");
    if (legal) p.drawText(legal.slice(0, 150), { x: M, y: 38, font: regular, size: 7.5, color: MUTED });
    p.drawText(clean(`${companyName} · info@brickrenovacije.hr · +385 99 835 8317`), { x: M, y: 28, font: regular, size: 7.5, color: MUTED });
    const label = `${data.offerNumber} · ${i + 1}/${pages.length}`;
    p.drawText(label, { x: W - M - regular.widthOfTextAtSize(label, 7.5), y: 28, font: regular, size: 7.5, color: MUTED });
  });
  return pdf.save();
};
