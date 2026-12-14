import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Breadcrumb, PillTabs } from "@/components/admin/AdminPage";
import EmptyState from "@/components/EmptyState";
import TableSkeleton from "@/components/skeletons/TableSkeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/toast-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS, OFFER_CATEGORIES, UNITS, formatEur, type CatalogItem } from "@/lib/offers";

export const PostavkeIndex = () => <div className="p-6 md:p-10 max-w-4xl">
  <Breadcrumb items={[{ label: "Pregled", to: "/admin" }, { label: "Postavke" }]} />
  <h1 className="text-5xl font-serif font-normal mb-8">Postavke</h1>
  <Link to="/admin/postavke/katalog" className="flex items-center gap-4 bg-dash-card border border-dash-border rounded-2xl p-6 hover:border-dash-faint transition-colors">
    <BookOpen className="text-primary shrink-0" /><span className="flex-1"><span className="block font-serif text-2xl">Katalog stavki</span><span className="text-dash-muted">Standardni materijali, radovi i dodaci koje dodajete u ponude.</span></span><ChevronRight className="text-dash-subtle" />
  </Link>
  <p className="text-sm text-dash-subtle mt-6">Ostale postavke dolaze u sljedećem krugu razvoja.</p>
</div>;

const EMPTY = { category: "materijali", description: "", default_unit: "kom", default_price: "", tags: "" };

const PostavkeKatalog = () => {
  const { session } = useAuth();
  const [rows, setRows] = useState<CatalogItem[]>([]); const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("materijali"); const [q, setQ] = useState("");
  const [editing, setEditing] = useState<CatalogItem | "new" | null>(null); const [form, setForm] = useState(EMPTY); const [err, setErr] = useState(""); const [saving, setSaving] = useState(false);
  const [removeRow, setRemoveRow] = useState<CatalogItem | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("catalog_items").select("*").order("description");
    if (error) toast.error("Katalog nije učitan", "Pokušajte ponovno."); else setRows(data);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const list = useMemo(() => { const s = q.trim().toLowerCase(); return rows.filter(r => r.category === cat && (!s || `${r.description} ${(r.tags ?? []).join(" ")}`.toLowerCase().includes(s))); }, [rows, cat, q]);
  const open = (r: CatalogItem | "new") => { setErr(""); setEditing(r); setForm(r === "new" ? { ...EMPTY, category: cat } : { category: r.category, description: r.description, default_unit: r.default_unit, default_price: String(r.default_price), tags: (r.tags ?? []).join(", ") }); };
  const save = async () => {
    if (saving || !editing) return;
    const price = Number(form.default_price);
    if (!form.description.trim()) return setErr("Unesite opis stavke.");
    if (form.default_price === "" || !Number.isFinite(price) || price < 0 || price > 9999999) return setErr("Cijena mora biti broj od 0 naviše.");
    const tags = form.tags.split(",").map(t => t.trim()).filter(Boolean);
    const fields = { category: form.category, description: form.description.trim(), default_unit: form.default_unit, default_price: price, tags: tags.length ? tags : null };
    setSaving(true);
    const { error } = editing === "new" ? await supabase.from("catalog_items").insert({ ...fields, created_by: session?.user.id ?? null }) : await supabase.from("catalog_items").update(fields).eq("id", editing.id);
    setSaving(false);
    if (error) return setErr("Stavka nije spremljena. Pokušajte ponovno.");
    toast.success(editing === "new" ? "Stavka dodana u katalog" : "Stavka ažurirana", fields.description);
    setEditing(null); void load();
  };
  const toggle = async (r: CatalogItem, active: boolean) => {
    setRows(prev => prev.map(x => x.id === r.id ? { ...x, active } : x));
    const { error } = await supabase.from("catalog_items").update({ active }).eq("id", r.id);
    if (error) { toast.error("Promjena nije spremljena", "Pokušajte ponovno."); void load(); } else toast.success(active ? "Stavka je aktivna" : "Stavka je skrivena iz kataloga", r.description);
  };
  const remove = async () => {
    const r = removeRow; setRemoveRow(null); if (!r) return;
    const { error } = await supabase.from("catalog_items").delete().eq("id", r.id);
    if (error) { toast.error("Stavka nije obrisana", "Pokušajte ponovno."); return; }
    toast.success("Stavka obrisana", r.description); void load();
  };

  return <div className="p-6 md:p-10 max-w-6xl">
    <Breadcrumb items={[{ label: "Pregled", to: "/admin" }, { label: "Postavke", to: "/admin/postavke" }, { label: "Katalog stavki" }]} />
    <div className="flex flex-wrap justify-between items-center gap-4 mb-3"><h1 className="text-5xl font-serif font-normal">Katalog stavki</h1><Button onClick={() => open("new")}><Plus size={16} className="mr-2" />Nova stavka</Button></div>
    <p className="text-lg text-dash-muted mb-8">{rows.length} stavki · postojeće ponude zadržavaju svoje cijene kad promijenite katalog.</p>
    <PillTabs tabs={OFFER_CATEGORIES.map(c => ({ key: c, label: CATEGORY_LABELS[c], count: rows.filter(r => r.category === c).length }))} value={cat} onChange={setCat} />
    <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Pretraži katalog" aria-label="Pretraži katalog" className="mb-6 max-w-md bg-dash-card" />
    {loading ? <TableSkeleton rows={6} /> : list.length === 0 ? <EmptyState icon={BookOpen} title="Nema stavki" description="U ovoj kategoriji nema stavki za odabranu pretragu." actionLabel="Nova stavka" onAction={() => open("new")} /> :
      <div className="bg-dash-card rounded-2xl border border-dash-border overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
        <thead><tr className="text-left text-xs uppercase tracking-wider text-dash-subtle border-b border-dash-border"><th className="font-medium p-4">Opis</th><th className="font-medium p-4">Jedinica</th><th className="font-medium p-4 text-right">Cijena</th><th className="font-medium p-4">Aktivno</th><th className="p-4" /></tr></thead>
        <tbody>{list.map(r => <tr key={r.id} className={cn("border-b border-dash-border-soft last:border-0", !r.active && "text-dash-subtle")}>
          <td className="p-4"><span className="block break-words">{r.description}</span>{!!r.tags?.length && <span className="text-xs text-dash-subtle">{r.tags.join(" · ")}</span>}</td>
          <td className="p-4">{r.default_unit}</td>
          <td className="p-4 text-right whitespace-nowrap">{formatEur(Number(r.default_price))}</td>
          <td className="p-4"><Switch checked={r.active} onCheckedChange={v => void toggle(r, v)} aria-label={`Aktivno: ${r.description}`} /></td>
          <td className="p-2 text-right whitespace-nowrap"><Button variant="ghost" size="icon" aria-label={`Uredi ${r.description}`} onClick={() => open(r)}><Pencil size={16} /></Button><Button variant="ghost" size="icon" aria-label={`Obriši ${r.description}`} onClick={() => setRemoveRow(r)}><Trash2 size={16} /></Button></td>
        </tr>)}</tbody>
      </table></div>}

    <Dialog open={!!editing} onOpenChange={o => { if (!o && !saving) setEditing(null); }}>
      <DialogContent className="bg-dash-card font-dashboard">
        <DialogHeader><DialogTitle className="font-serif font-normal text-2xl">{editing === "new" ? "Nova stavka" : "Uredi stavku"}</DialogTitle><DialogDescription>Stavka se nudi pri izradi ponude pod „Iz kataloga”.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <div><Label>Kategorija</Label><div className="flex flex-wrap gap-2 mt-2">{OFFER_CATEGORIES.map(c => <button key={c} type="button" onClick={() => setForm(f => ({ ...f, category: c }))} className={cn("px-3 py-1.5 rounded-full text-sm border transition-colors", form.category === c ? "bg-primary text-primary-foreground border-primary" : "border-dash-border text-dash-muted hover:bg-dash-hover/60")}>{CATEGORY_LABELS[c]}</button>)}</div></div>
          <div><Label htmlFor="cat-desc">Opis*</Label><Input id="cat-desc" className="mt-2" maxLength={300} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="cat-unit">Jedinica</Label><select id="cat-unit" value={form.default_unit} onChange={e => setForm(f => ({ ...f, default_unit: e.target.value }))} className="mt-2 w-full h-10 rounded-md border border-input bg-background px-3 text-sm">{[...new Set([...UNITS, form.default_unit])].map(u => <option key={u} value={u}>{u}</option>)}</select></div>
            <div><Label htmlFor="cat-price">Cijena (EUR)*</Label><Input id="cat-price" className="mt-2" type="number" min="0" step="0.01" value={form.default_price} onChange={e => setForm(f => ({ ...f, default_price: e.target.value }))} /></div>
          </div>
          <div><Label htmlFor="cat-tags">Oznake (odvojene zarezom)</Label><Input id="cat-tags" className="mt-2" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="pločice, kupaonica" /></div>
          {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
          <div className="flex justify-end gap-3 pt-2"><Button variant="ghost" disabled={saving} onClick={() => setEditing(null)}>Odustani</Button><Button disabled={saving} onClick={() => void save()}>{saving ? "Spremanje…" : "Spremi"}</Button></div>
        </div>
      </DialogContent>
    </Dialog>
    <ConfirmDialog open={!!removeRow} onOpenChange={o => { if (!o) setRemoveRow(null); }} title="Obrisati stavku iz kataloga?" description={`„${removeRow?.description ?? ""}” više se neće nuditi. Ponude koje je već sadrže ostaju nepromijenjene.`} confirmLabel="Obriši" variant="destructive" onConfirm={() => void remove()} />
  </div>;
};
export default PostavkeKatalog;
