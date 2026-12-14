import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { PillTabs } from "@/components/admin/AdminPage";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS, OFFER_CATEGORIES, formatEur, type CatalogItem } from "@/lib/offers";

const TABS = [{ key: "all", label: "Sve" }, ...OFFER_CATEGORIES.map(c => ({ key: c, label: CATEGORY_LABELS[c] }))];

const CatalogPickerDialog = ({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; onAdd: (items: CatalogItem[]) => void }) => {
  const [rows, setRows] = useState<CatalogItem[]>([]); const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("all"); const [q, setQ] = useState(""); const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!open) return;
    setPicked(new Set()); setQ(""); setLoading(true);
    supabase.from("catalog_items").select("*").eq("active", true).order("category").order("description").then(({ data }) => { setRows(data ?? []); setLoading(false); });
  }, [open]);
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return rows.filter(r => (cat === "all" || r.category === cat) && (!s || `${r.description} ${(r.tags ?? []).join(" ")}`.toLowerCase().includes(s))); }, [rows, cat, q]);
  const toggle = (id: string) => setPicked(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-2xl bg-dash-card font-dashboard">
      <DialogHeader><DialogTitle className="font-serif font-normal text-2xl">Katalog stavki</DialogTitle><DialogDescription>Odaberite stavke koje želite dodati u ponudu. Količinu i cijenu možete promijeniti nakon dodavanja.</DialogDescription></DialogHeader>
      <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Pretraži katalog" aria-label="Pretraži katalog" />
      <div className="-mb-4"><PillTabs tabs={TABS} value={cat} onChange={setCat} /></div>
      <div className="max-h-[45vh] overflow-y-auto divide-y divide-dash-border-soft border border-dash-border rounded-xl">
        {loading ? <p className="p-5 text-dash-subtle">Učitavanje…</p> : list.length === 0 ? <p className="p-5 text-dash-subtle">Nema stavki za odabrani filter.</p> :
          list.map(r => <label key={r.id} className="flex items-center gap-3 p-3 cursor-pointer hover:bg-dash-hover/40">
            <Checkbox checked={picked.has(r.id)} onCheckedChange={() => toggle(r.id)} />
            <span className="flex-1 min-w-0"><span className="block break-words">{r.description}</span><span className="text-xs text-dash-subtle">{CATEGORY_LABELS[r.category]}</span></span>
            <span className="text-sm whitespace-nowrap">{formatEur(Number(r.default_price))} / {r.default_unit}</span>
          </label>)}
      </div>
      <div className="flex justify-end gap-3"><Button variant="ghost" onClick={() => onOpenChange(false)}>Odustani</Button><Button disabled={picked.size === 0} onClick={() => { onAdd(rows.filter(r => picked.has(r.id))); onOpenChange(false); }}>Dodaj {picked.size} stavki</Button></div>
    </DialogContent>
  </Dialog>;
};
export default CatalogPickerDialog;
