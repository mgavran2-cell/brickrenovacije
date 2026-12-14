import Logo from "@/components/Logo";
import { CATEGORY_LABELS, OFFER_CATEGORIES, categorySum, formatEur, lineTotal, offerTotals } from "@/lib/offers";
import type { OfferPdfData } from "@/lib/offerPdf";
import { formatDate } from "@/lib/adminFormat";

/** HTML twin of the generated PDF, shown live next to the quote builder. */
const OfferPreview = ({ data }: { data: OfferPdfData }) => {
  const t = offerTotals(data.items, data.vatRate);
  const info: [string, string][] = [["Datum", formatDate(data.issueDate)], ["Vrijedi do", formatDate(data.validUntil)], ["Projekt", data.projectTitle || "—"], ["Adresa", data.address || "—"]];
  return <div className="rounded-2xl overflow-hidden border border-dash-border bg-dash-card text-[13px] font-dashboard">
    <div className="bg-primary text-primary-foreground px-5 py-4 flex justify-between items-center gap-3">
      <div className="flex items-center gap-2"><span className="bg-primary-foreground rounded-md p-0.5"><Logo size={22} /></span><span className="font-serif text-lg">brick.hr</span></div>
      <span className="text-[10px] uppercase tracking-widest opacity-90">Ponuda br. {data.offerNumber || "—"}</span>
    </div>
    <div className="p-5">
      <p className="text-[10px] uppercase tracking-widest text-primary mb-2">Ponuda za {data.clientName || "klijenta"}</p>
      <h2 className="text-2xl font-serif font-normal mb-4 break-words">{data.title || "Naslov ponude"}</h2>
      <div className="grid grid-cols-2 gap-2 mb-4">{info.map(([l, v]) => <div key={l} className="bg-dash-bg rounded-lg p-2.5 min-w-0"><p className="text-[9px] uppercase tracking-widest text-dash-subtle">{l}</p><p className="break-words">{v}</p></div>)}</div>
      <div className="bg-dash-ink text-dash-card rounded-xl p-5 text-center mb-5">
        <p className="text-[10px] uppercase tracking-widest opacity-70 mb-1">Ukupno s PDV-om</p>
        <p className="text-3xl font-serif">{formatEur(t.total)}</p>
        <p className="text-[11px] opacity-70 mt-1">Osnovica {formatEur(t.subtotal)} + PDV {data.vatRate}%</p>
      </div>
      {data.items.length === 0 && <p className="text-dash-subtle text-center py-4">Stavke će se pojaviti ovdje.</p>}
      {OFFER_CATEGORIES.map(cat => {
        const rows = data.items.filter(i => i.category === cat);
        if (!rows.length) return null;
        return <div key={cat} className="mb-4">
          <div className="flex justify-between items-baseline border-b border-dash-border pb-1.5 mb-1"><h3 className="font-serif text-lg">{CATEGORY_LABELS[cat]}</h3><span className="font-medium">{formatEur(categorySum(data.items, cat))}</span></div>
          {rows.map(r => <div key={r.id} className="flex justify-between gap-3 py-1.5 border-b border-dash-border-soft last:border-0">
            <div className="min-w-0"><p className="break-words">{r.description || "—"}</p><p className="text-[11px] text-dash-subtle">{r.quantity} {r.unit} × {formatEur(r.unit_price)}{r.discount_percent ? ` · popust ${r.discount_percent}%` : ""}</p></div>
            <span className="whitespace-nowrap">{formatEur(lineTotal(r))}</span>
          </div>)}
        </div>;
      })}
      {data.notes.trim() && <div className="mt-4"><h3 className="font-serif text-lg mb-1">Napomene</h3><p className="whitespace-pre-wrap text-dash-muted break-words">{data.notes}</p></div>}
      {data.paymentTerms.trim() && <div className="mt-4"><h3 className="font-serif text-lg mb-1">Uvjeti plaćanja</h3><p className="whitespace-pre-wrap text-dash-muted break-words">{data.paymentTerms}</p></div>}
      <div className="grid grid-cols-2 gap-6 mt-8 text-[11px] text-dash-subtle"><div className="border-t border-dash-ink pt-1.5">Za Brick Renovacije<br /><span className="text-foreground">{data.managerName}</span></div><div className="border-t border-dash-ink pt-1.5">Klijent<br /><span className="text-foreground">{data.clientName}</span></div></div>
    </div>
  </div>;
};
export default OfferPreview;
