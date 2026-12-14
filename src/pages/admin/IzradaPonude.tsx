import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BookOpen, ChevronDown, Copy, Download, FileSignature, GripVertical, Lock, Plus, Send, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Breadcrumb } from "@/components/admin/AdminPage";
import StatusBadge from "@/components/admin/StatusBadge";
import EmptyState from "@/components/EmptyState";
import PageSkeleton from "@/components/skeletons/PageSkeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import CatalogPickerDialog from "@/components/admin/CatalogPickerDialog";
import OfferPreview from "@/components/admin/OfferPreview";
import { toast } from "@/components/ui/toast-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { timeAgo } from "@/lib/adminFormat";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS, DEFAULT_PAYMENT_TERMS, OFFER_CATEGORIES, UNITS, VAT_RATES, categorySum, defaultValidUntil, formatEur, isoDate, itemFromCatalog, lineTotal, newItem, offerTotals, reorderItems, validateOfferForSend, type CatalogItem, type Offer, type OfferCategory, type OfferItemDraft } from "@/lib/offers";
import { OFFER_PROJECT_COLUMNS, createOffer, downloadOfferPdf, duplicateOffer, itemRows, loadOfferItems, pdfDataFor, renderOfferPdf, saveBlob, type OfferProject } from "@/lib/offerStore";

interface Meta { project_id: string; title: string; issue_date: string; valid_until: string; manager_name: string; vat_rate: number; notes: string; payment_terms: string }
type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";
const cell = "w-full bg-transparent border border-transparent hover:border-dash-border focus:border-primary focus:outline-none rounded-md px-1.5 py-1.5 text-sm disabled:hover:border-transparent disabled:cursor-not-allowed";
const bounded = (v: string, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n * 100) / 100)) : 0; };
const Row = ({ label, value, large }: { label: React.ReactNode; value: string; large?: boolean }) => <div className={cn("flex justify-between items-center gap-4", large ? "text-2xl font-serif" : "text-sm opacity-90")}><span>{label}</span><span>{value}</span></div>;

const IzradaPonude = () => {
  const { id } = useParams(); const [search] = useSearchParams(); const navigate = useNavigate();
  const { session } = useAuth(); const uid = session?.user.id ?? null;
  const [projects, setProjects] = useState<OfferProject[]>([]);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [meta, setMeta] = useState<Meta>(() => { const today = isoDate(new Date()); return { project_id: "", title: "", issue_date: today, valid_until: defaultValidUntil(today), manager_name: "", vat_rate: 25, notes: "", payment_terms: DEFAULT_PAYMENT_TERMS }; });
  const [items, setItems] = useState<OfferItemDraft[]>([]);
  const [loading, setLoading] = useState(true); const [missing, setMissing] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle"); const [savedAt, setSavedAt] = useState<string | null>(null); const [, setTick] = useState(0);
  const [catalogOpen, setCatalogOpen] = useState(false); const [removeId, setRemoveId] = useState<string | null>(null); const [confirmSend, setConfirmSend] = useState(false);
  const [busy, setBusy] = useState(false); const [dragId, setDragId] = useState<string | null>(null); const [focusId, setFocusId] = useState<string | null>(null);
  const [previous, setPrevious] = useState<Offer[]>([]); const [others, setOthers] = useState(0);

  const stateRef = useRef({ meta, items }); stateRef.current = { meta, items };
  const offerRef = useRef<Offer | null>(null); const version = useRef(0); const savedIds = useRef<Set<string>>(new Set()); const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const project = projects.find(p => p.id === meta.project_id);
  const locked = !!offer && offer.status !== "draft";
  const totals = useMemo(() => offerTotals(items, meta.vat_rate), [items, meta.vat_rate]);

  useEffect(() => {
    let live = true;
    const load = async () => {
      const [pr, prof] = await Promise.all([
        supabase.from("projects").select(OFFER_PROJECT_COLUMNS).order("created_at", { ascending: false }),
        uid ? supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (!live) return;
      const list = pr.data ?? []; setProjects(list);
      if (id) {
        const o = await supabase.from("offers").select("*").eq("id", id).maybeSingle();
        const rows = o.data ? await loadOfferItems(o.data.id) : null;
        if (!live) return;
        if (!o.data || !rows) { setMissing(true); setLoading(false); return; }
        offerRef.current = o.data; setOffer(o.data); setItems(rows); savedIds.current = new Set(rows.map(r => r.id));
        setMeta({ project_id: o.data.project_id, title: o.data.title, issue_date: o.data.issue_date ?? "", valid_until: o.data.valid_until ?? "", manager_name: o.data.manager_name ?? "", vat_rate: Number(o.data.vat_rate), notes: o.data.notes ?? "", payment_terms: o.data.payment_terms ?? "" });
        setSavedAt(o.data.updated_at); setSaveState("saved");
      } else {
        const preset = list.find(p => p.id === search.get("project_id"));
        setMeta(m => ({ ...m, manager_name: prof.data?.full_name ?? "", ...(preset ? { project_id: preset.id, title: `Ponuda – ${preset.title}` } : {}) }));
      }
      setLoading(false);
    };
    void load();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, uid]);

  // Other offers of the same project, for "Kopiraj iz …"
  useEffect(() => {
    if (!meta.project_id) { setPrevious([]); return; }
    let live = true;
    supabase.from("offers").select("*").eq("project_id", meta.project_id).order("created_at", { ascending: false }).then(({ data }) => { if (live) setPrevious((data ?? []).filter(o => o.id !== offer?.id)); });
    return () => { live = false; };
  }, [meta.project_id, offer?.id]);

  // Warn when a colleague has the same offer open
  useEffect(() => {
    if (!offer?.id || !uid) return;
    const me = `${uid}-${Math.random().toString(36).slice(2)}`;
    const ch = supabase.channel(`offer-edit-${offer.id}`, { config: { presence: { key: me } } });
    ch.on("presence", { event: "sync" }, () => setOthers(Object.keys(ch.presenceState()).filter(k => k !== me).length))
      .subscribe(status => { if (status === "SUBSCRIBED") void ch.track({ at: Date.now() }); });
    return () => { void supabase.removeChannel(ch); };
  }, [offer?.id, uid]);

  const persist = useCallback(async (): Promise<boolean> => {
    const { meta, items } = stateRef.current; let o = offerRef.current;
    if (!meta.project_id) return false;
    if (o && o.status !== "draft") return true;
    const v = version.current; setSaveState("saving");
    const fields = { project_id: meta.project_id, title: meta.title.trim(), issue_date: meta.issue_date || null, valid_until: meta.valid_until || null, manager_name: meta.manager_name.trim() || null, vat_rate: meta.vat_rate, notes: meta.notes.trim() || null, payment_terms: meta.payment_terms.trim() || null };
    if (!o) {
      o = await createOffer({ ...fields, created_by: uid });
      if (!o) { setSaveState("error"); return false; }
      offerRef.current = o; setOffer(o);
      window.history.replaceState(window.history.state, "", `/admin/ponude/${o.id}/uredi`);
    } else {
      const { error } = await supabase.from("offers").update(fields).eq("id", o.id);
      if (error) { setSaveState("error"); return false; }
    }
    const removed = [...savedIds.current].filter(x => !items.some(i => i.id === x));
    if (removed.length) { const { error } = await supabase.from("offer_items").delete().in("id", removed); if (error) { setSaveState("error"); return false; } }
    if (items.length) {
      let res = await supabase.from("offer_items").upsert(itemRows(o.id, items));
      if (res.error?.code === "23503") res = await supabase.from("offer_items").upsert(itemRows(o.id, items, false));
      if (res.error) { setSaveState("error"); return false; }
    }
    savedIds.current = new Set(items.map(i => i.id));
    setSavedAt(new Date().toISOString());
    setSaveState(version.current === v ? "saved" : "dirty");
    return true;
  }, [uid]);
  const saveNow = useCallback(() => (queue.current = queue.current.then(persist, persist)), [persist]);

  useEffect(() => { if (saveState !== "dirty") return; const t = setTimeout(() => void saveNow(), 1500); return () => clearTimeout(t); }, [meta, items, saveState, saveNow]);
  useEffect(() => { if (saveState === "error") toast.error("Spremanje nije uspjelo", "Promjene nisu spremljene. Pokušajte ponovno."); }, [saveState]);
  useEffect(() => { const t = setInterval(() => setTick(n => n + 1), 30000); return () => clearInterval(t); }, []);
  const dirtyRef = useRef(false); dirtyRef.current = saveState === "dirty" || saveState === "saving";
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirtyRef.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); if (dirtyRef.current) void saveNow(); };
  }, [saveNow]);

  const touch = () => { version.current++; setSaveState("dirty"); };
  const patchMeta = (p: Partial<Meta>) => { if (locked) return; setMeta(m => ({ ...m, ...p })); touch(); };
  const patchItem = (iid: string, p: Partial<OfferItemDraft>) => { setItems(list => list.map(i => i.id === iid ? { ...i, ...p } : i)); touch(); };
  const addItems = (rows: OfferItemDraft[]) => { if (!rows.length || locked) return; setItems(list => [...list, ...rows]); touch(); };
  const pickProject = (pid: string) => { const p = projects.find(x => x.id === pid); patchMeta({ project_id: pid, ...(meta.title.trim() || !p ? {} : { title: `Ponuda – ${p.title}` }) }); };
  const addCustom = (category: OfferCategory) => { const row = newItem(category, crypto.randomUUID()); addItems([row]); setFocusId(row.id); };
  const addFromCatalog = (rows: CatalogItem[]) => { addItems(rows.map(r => itemFromCatalog(r, crypto.randomUUID()))); toast.success(`Dodano ${rows.length} stavki iz kataloga`); };
  const copyFrom = async (src: Offer) => {
    const rows = await loadOfferItems(src.id, true);
    if (!rows) { toast.error("Stavke nisu kopirane", "Pokušajte ponovno."); return; }
    if (!rows.length) { toast.info("Ponuda nema stavki", src.offer_number); return; }
    addItems(rows); toast.success(`Kopirano ${rows.length} stavki`, `Iz ponude ${src.offer_number}`);
  };
  const removeItem = () => { const rid = removeId; setRemoveId(null); if (!rid) return; setItems(list => list.filter(i => i.id !== rid)); touch(); toast.success("Stavka obrisana"); };

  const pdfData = useMemo(() => pdfDataFor({ offer_number: offer?.offer_number ?? "", title: meta.title, issue_date: meta.issue_date, valid_until: meta.valid_until, manager_name: meta.manager_name, vat_rate: meta.vat_rate, notes: meta.notes, payment_terms: meta.payment_terms }, items, project), [offer?.offer_number, meta, items, project]);

  const downloadPdf = async () => {
    if (busy) return; setBusy(true);
    try {
      if (locked && offer) { if (!(await downloadOfferPdf(offer))) toast.error("PDF nije preuzet", "Pokušajte ponovno."); }
      else saveBlob(await renderOfferPdf(pdfData), `Ponuda-${offer?.offer_number ?? "nacrt"}.pdf`);
    } catch { toast.error("PDF nije izrađen", "Pokušajte ponovno."); }
    setBusy(false);
  };
  const saveDraft = async () => {
    if (!meta.project_id) { toast.warning("Odaberite projekt", "Ponuda se sprema nakon odabira projekta."); return; }
    if (await saveNow()) toast.success("Ponuda spremljena kao draft", offerRef.current?.offer_number);
  };
  const askSend = () => {
    const err = validateOfferForSend({ project_id: meta.project_id, title: meta.title, valid_until: meta.valid_until, items });
    if (err) { toast.warning("Ponuda nije spremna za slanje", err); return; }
    if (project?.is_draft) { toast.warning("Projekt je draft", "Ponuda se može poslati nakon što projekt bude kreiran."); return; }
    setConfirmSend(true);
  };
  const send = async () => {
    setConfirmSend(false);
    if (busy || !project) return; setBusy(true);
    const fail = (msg: string) => { setBusy(false); toast.error("Ponuda nije poslana", msg); };
    if (!(await saveNow()) || !offerRef.current) return fail("Promjene nije moguće spremiti.");
    const o = offerRef.current; const { meta, items } = stateRef.current;
    let blob: Blob;
    try { blob = await renderOfferPdf(pdfDataFor({ ...o, title: meta.title, issue_date: meta.issue_date, valid_until: meta.valid_until, manager_name: meta.manager_name, vat_rate: meta.vat_rate, notes: meta.notes, payment_terms: meta.payment_terms }, items, project)); }
    catch { return fail("PDF nije moguće izraditi."); }
    const num = await supabase.rpc("generate_document_number");
    if (num.error || !num.data) return fail("Broj dokumenta nije moguće generirati.");
    const path = `${o.project_id}/${num.data}-ponuda-${o.offer_number}.pdf`;
    const up = await supabase.storage.from("project-documents").upload(path, blob, { contentType: "application/pdf", upsert: false });
    if (up.error) return fail("PDF nije prenesen.");
    const { data: doc, error } = await supabase.from("project_documents").insert({
      project_id: o.project_id, document_number: num.data, title: meta.title.trim(), document_type: "ponuda", description: meta.notes.trim() || null,
      total_amount: offerTotals(items, meta.vat_rate).subtotal, valid_until: meta.valid_until, storage_path: path, file_name: `Ponuda-${o.offer_number}.pdf`, file_size_bytes: blob.size, created_by: uid,
    }).select("id").single();
    const undo = async () => { if (doc) await supabase.from("project_documents").delete().eq("id", doc.id); await supabase.storage.from("project-documents").remove([path]); };
    if (error || !doc) { await undo(); return fail("Dokument nije spremljen."); }
    const link = await supabase.from("offers").update({ document_id: doc.id }).eq("id", o.id);
    if (link.error) { await undo(); return fail("Ponudu nije moguće povezati s dokumentom."); }
    const r = await supabase.functions.invoke("send-document-for-signature", { body: { document_id: doc.id } });
    if (r.error || !r.data?.success) { await undo(); return fail("Slanje klijentu nije uspjelo. Pokušajte ponovno."); }
    setBusy(false);
    if (r.data.emailSent) toast.success("Ponuda poslana klijentu", `${o.offer_number} · ${project.client_name}`);
    else toast.warning("Ponuda je poslana, ali email nije isporučen", "Klijent je vidi u svom pregledu.");
    navigate("/admin/ponude");
  };
  const copyAsNew = async () => {
    if (!offer || busy) return; setBusy(true);
    const copy = await duplicateOffer(offer, uid); setBusy(false);
    if (!copy) { toast.error("Ponuda nije kopirana", "Pokušajte ponovno."); return; }
    toast.success("Nova ponuda kreirana", copy.offer_number); navigate(`/admin/ponude/${copy.id}/uredi`);
  };

  if (loading) return <PageSkeleton />;
  if (missing) return <div className="p-6 md:p-10"><EmptyState icon={FileSignature} title="Ponuda nije pronađena" description="Ponuda ne postoji ili je obrisana." actionLabel="Natrag na ponude" onAction={() => navigate("/admin/ponude")} /></div>;

  const status = saveState === "saving" ? "Sprema…" : saveState === "dirty" ? "Nespremljene promjene" : saveState === "error" ? "Spremanje nije uspjelo" : savedAt ? `Spremljeno ${timeAgo(savedAt)}` : meta.project_id ? "Još nije spremljeno" : "Odaberite projekt za početak";
  const heading = offer ? `Ponuda br. ${offer.offer_number}` : "Nova ponuda";

  return <div className="p-6 md:p-10 max-w-[1500px]">
    <Breadcrumb items={[{ label: "Ponude", to: "/admin/ponude" }, { label: heading }]} />
    <div className="flex flex-wrap justify-between items-start gap-4 mb-8">
      <div>
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-4xl md:text-5xl font-serif font-normal">{heading}</h1>{offer && <StatusBadge status={offer.status} />}</div>
        <p className={cn("text-sm mt-2", saveState === "error" ? "text-destructive" : "text-dash-subtle")} aria-live="polite">{locked ? "Poslana ponuda je zaključana" : status}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy || items.length === 0} onClick={() => void downloadPdf()}><Download size={16} className="mr-2" />Preuzmi PDF</Button>
        {locked ? <Button disabled={busy} onClick={() => void copyAsNew()}><Copy size={16} className="mr-2" />Kopiraj kao novu</Button>
          : <Button disabled={busy} onClick={askSend}><Send size={16} className="mr-2" />{busy ? "Slanje…" : "Pošalji klijentu"}</Button>}
      </div>
    </div>

    {locked && <div className="flex items-start gap-3 bg-dash-card border border-dash-border rounded-2xl p-4 mb-6 text-sm"><Lock size={18} className="text-dash-subtle shrink-0 mt-0.5" /><p>Klijent je dobio ovu ponudu, pa se više ne može mijenjati. Za izmjene odaberite „Kopiraj kao novu”.</p></div>}
    {others > 0 && !locked && <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 mb-6 text-sm"><Users size={18} className="shrink-0 mt-0.5" /><p>Još netko trenutno ima otvorenu ovu ponudu. Izmjene se mogu međusobno prepisati.</p></div>}

    <div className="bg-dash-card rounded-2xl border border-dash-border p-6 mb-6">
      <div className="mb-5"><Label htmlFor="offer-title">Naslov ponude</Label><Input id="offer-title" className="mt-2" disabled={locked} value={meta.title} maxLength={160} onChange={e => patchMeta({ title: e.target.value })} placeholder="Kompletna renovacija kupaonice" /></div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="min-w-0"><Label>Klijent</Label>
          <Select value={meta.project_id} onValueChange={pickProject} disabled={locked}>
            <SelectTrigger className="mt-2" aria-label="Klijent"><SelectValue placeholder="Odaberite klijenta" /></SelectTrigger>
            <SelectContent>{projects.length === 0 && <div className="p-3 text-sm text-dash-subtle">Još nema projekata.</div>}{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.client_name} — {p.title}{p.is_draft ? " (draft)" : ""}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="min-w-0"><Label htmlFor="offer-project">Projekt</Label><Input id="offer-project" className="mt-2" readOnly value={project?.title ?? ""} placeholder="—" /></div>
        <div><Label htmlFor="offer-issue">Datum izdavanja</Label><Input id="offer-issue" className="mt-2" type="date" disabled={locked} value={meta.issue_date} onChange={e => patchMeta({ issue_date: e.target.value })} /></div>
        <div><Label htmlFor="offer-valid">Vrijedi do</Label><Input id="offer-valid" className="mt-2" type="date" disabled={locked} value={meta.valid_until} onChange={e => patchMeta({ valid_until: e.target.value })} /></div>
        <div className="min-w-0"><Label htmlFor="offer-manager">Voditelj</Label><Input id="offer-manager" className="mt-2" disabled={locked} value={meta.manager_name} maxLength={80} onChange={e => patchMeta({ manager_name: e.target.value })} /></div>
      </div>
    </div>

    <div className="grid grid-cols-1 min-[1200px]:grid-cols-5 gap-6 items-start">
      <div className="min-[1200px]:col-span-3 min-w-0">
        {!locked && <div className="flex flex-wrap gap-2 mb-6">
          <Button variant="outline" onClick={() => setCatalogOpen(true)}><BookOpen size={16} className="mr-2" />Iz kataloga</Button>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline"><Plus size={16} className="mr-2" />Vlastita stavka<ChevronDown size={14} className="ml-2" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="start">{OFFER_CATEGORIES.map(c => <DropdownMenuItem key={c} onClick={() => addCustom(c)}>{CATEGORY_LABELS[c]}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" disabled={previous.length === 0}><Copy size={16} className="mr-2" />{previous.length ? `Kopiraj iz ${previous[0].offer_number}` : "Kopiraj iz prethodne"}<ChevronDown size={14} className="ml-2" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="start">{previous.map(o => <DropdownMenuItem key={o.id} onClick={() => void copyFrom(o)}>{o.offer_number} · {o.title || "Bez naslova"}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
        </div>}

        {items.length === 0 && <EmptyState icon={FileSignature} title="Ponuda još nema stavki" description="Dodajte stavke iz kataloga ili upišite vlastitu." {...(locked ? {} : { actionLabel: "Dodaj iz kataloga", onAction: () => setCatalogOpen(true) })} />}

        <div className="space-y-6">{OFFER_CATEGORIES.map(cat => {
          const rows = items.filter(i => i.category === cat);
          if (!rows.length) return null;
          return <section key={cat} className="bg-dash-card rounded-2xl border border-dash-border p-6">
            <div className="flex justify-between items-baseline mb-4"><h2 className="text-2xl font-serif font-normal">{CATEGORY_LABELS[cat]}</h2><span className="font-medium">{formatEur(categorySum(items, cat))}</span></div>
            <div className="overflow-x-auto -mx-2"><table className="w-full min-w-[580px] text-sm">
              <thead><tr className="text-xs uppercase tracking-wider text-dash-subtle text-left"><th className="w-7" /><th className="font-medium px-2 pb-2 min-w-[190px]">Opis</th><th className="font-medium px-1.5 pb-2 w-[72px]">Kol.</th><th className="font-medium px-1.5 pb-2 w-[68px]">Jed.</th><th className="font-medium px-1.5 pb-2 w-[92px]">Cijena €</th><th className="font-medium px-1.5 pb-2 w-[60px]">Pop. %</th><th className="font-medium px-2 pb-2 text-right w-[104px]">Ukupno</th><th className="w-8" /></tr></thead>
              <tbody>{rows.map(r => <tr key={r.id} className={cn("border-t border-dash-border-soft", dragId === r.id && "opacity-40")}
                onDragOver={e => { if (dragId && dragId !== r.id) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (dragId) { setItems(list => reorderItems(list, dragId, r.id)); touch(); } setDragId(null); }}>
                <td className="align-middle">{!locked && <span draggable onDragStart={e => { setDragId(r.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragId(null)} className="cursor-grab text-dash-subtle hover:text-foreground inline-flex p-1" title="Povucite za promjenu redoslijeda"><GripVertical size={14} /></span>}</td>
                <td className="py-1"><input className={cell} disabled={locked} value={r.description} maxLength={300} placeholder="Opis stavke" aria-label="Opis stavke" autoFocus={focusId === r.id} onChange={e => patchItem(r.id, { description: e.target.value })} /></td>
                <td><input className={cell} disabled={locked} type="number" min="0" step="0.01" value={r.quantity} aria-label="Količina" onChange={e => patchItem(r.id, { quantity: bounded(e.target.value, 999999) })} /></td>
                <td><select className={cell} disabled={locked} value={r.unit} aria-label="Jedinica" onChange={e => patchItem(r.id, { unit: e.target.value })}>{[...new Set([...UNITS, r.unit])].map(u => <option key={u} value={u}>{u}</option>)}</select></td>
                <td><input className={cell} disabled={locked} type="number" min="0" step="0.01" value={r.unit_price} aria-label="Cijena" onChange={e => patchItem(r.id, { unit_price: bounded(e.target.value, 9999999) })} /></td>
                <td><input className={cell} disabled={locked} type="number" min="0" max="100" step="1" value={r.discount_percent} aria-label="Popust %" onChange={e => patchItem(r.id, { discount_percent: bounded(e.target.value, 100) })} /></td>
                <td className="px-2 text-right font-semibold whitespace-nowrap">{formatEur(lineTotal(r))}</td>
                <td>{!locked && <button type="button" aria-label="Obriši stavku" onClick={() => setRemoveId(r.id)} className="p-1.5 rounded-md text-dash-subtle hover:text-destructive"><X size={15} /></button>}</td>
              </tr>)}</tbody>
            </table></div>
            {!locked && <button type="button" onClick={() => addCustom(cat)} className="mt-3 text-sm text-primary hover:underline inline-flex items-center gap-1"><Plus size={14} />Dodaj stavku</button>}
          </section>;
        })}</div>

        <div className="bg-dash-ink text-dash-card rounded-2xl p-6 mt-6 space-y-3">
          <Row label="Osnovica" value={formatEur(totals.subtotal)} />
          <Row label={<span className="inline-flex items-center gap-2">PDV <select disabled={locked} value={meta.vat_rate} aria-label="Stopa PDV-a" onChange={e => patchMeta({ vat_rate: Number(e.target.value) })} className="bg-dash-ink border border-dash-card/30 rounded-md px-2 py-1 text-sm">{VAT_RATES.map(v => <option key={v} value={v}>{v}%</option>)}</select></span>} value={formatEur(totals.vatAmount)} />
          <div className="border-t border-dash-card/20" />
          <Row label="UKUPNO" value={formatEur(totals.total)} large />
        </div>

        <div className="grid gap-5 mt-6">
          <div><Label htmlFor="offer-notes">Napomene za klijenta</Label><Textarea id="offer-notes" className="mt-2 bg-dash-card" rows={4} disabled={locked} maxLength={4000} value={meta.notes} onChange={e => patchMeta({ notes: e.target.value })} placeholder={"Uključeno: …\nNije uključeno: …"} /></div>
          <div><Label htmlFor="offer-terms">Uvjeti plaćanja</Label><Textarea id="offer-terms" className="mt-2 bg-dash-card" rows={3} disabled={locked} maxLength={2000} value={meta.payment_terms} onChange={e => patchMeta({ payment_terms: e.target.value })} /></div>
        </div>
      </div>

      <aside className="hidden min-[1200px]:block col-span-2 sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto">
        <p className="text-xs uppercase tracking-widest text-dash-subtle mb-3">Ovo klijent vidi</p>
        <OfferPreview data={pdfData} />
      </aside>
    </div>

    {!locked && <div className="min-[1200px]:hidden sticky bottom-0 -mx-6 md:-mx-10 mt-8 px-6 md:px-10 py-3 bg-dash-bg/95 backdrop-blur border-t border-dash-border flex gap-3">
      <Button variant="outline" className="flex-1" disabled={busy} onClick={() => void saveDraft()}>Spremi kao draft</Button>
      <Button className="flex-1" disabled={busy} onClick={askSend}>Pošalji klijentu</Button>
    </div>}

    <CatalogPickerDialog open={catalogOpen} onOpenChange={setCatalogOpen} onAdd={addFromCatalog} />
    <ConfirmDialog open={!!removeId} onOpenChange={o => { if (!o) setRemoveId(null); }} title="Obrisati stavku?" description="Stavka će biti uklonjena iz ponude." confirmLabel="Obriši" variant="destructive" onConfirm={removeItem} />
    <ConfirmDialog open={confirmSend} onOpenChange={setConfirmSend} title={`Poslati ponudu ${offer?.offer_number ?? ""} klijentu ${project?.client_name ?? ""}?`} description={`Ukupan iznos: ${formatEur(totals.total)}. Nakon slanja ponuda se više ne može mijenjati.`} confirmLabel="Pošalji ponudu" onConfirm={() => void send()} />
  </div>;
};
export default IzradaPonude;
