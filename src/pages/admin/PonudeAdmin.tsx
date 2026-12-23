import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSignature, MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Breadcrumb, PillTabs } from "@/components/admin/AdminPage";
import StatusBadge from "@/components/admin/StatusBadge";
import EmptyState from "@/components/EmptyState";
import TableSkeleton from "@/components/skeletons/TableSkeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/toast-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDate } from "@/lib/adminFormat";
import { effectiveOfferStatus, formatEur, offerActionsFor, type Offer } from "@/lib/offers";
import { cancelOffer, deleteDraftOffer, downloadOfferPdf, duplicateOffer } from "@/lib/offerStore";

export type OfferRow = Offer & { projects: { title: string; client_name: string } | null };
const TABS = [{ key: "all", label: "Sve" }, { key: "draft", label: "Draft" }, { key: "poslano", label: "Poslano" }, { key: "prihvaceno", label: "Prihvaćeno" }, { key: "odbijeno", label: "Odbijeno" }, { key: "isteklo", label: "Isteklo" }];

/** Offer list with row actions; reused on the project "Ponude" tab with a fixed project. */
export const OfferTable = ({ projectId, emptyAction }: { projectId?: string; emptyAction: () => void }) => {
  const navigate = useNavigate(); const { session } = useAuth(); const uid = session?.user.id ?? null;
  const [rows, setRows] = useState<OfferRow[]>([]); const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("all"); const [q, setQ] = useState("");
  const [cancelRow, setCancelRow] = useState<OfferRow | null>(null); const [deleteRow, setDeleteRow] = useState<OfferRow | null>(null);

  const load = useCallback(async () => {
    let query = supabase.from("offers").select("*, projects(title, client_name)").order("created_at", { ascending: false });
    if (projectId) query = query.eq("project_id", projectId);
    const { data, error } = await query;
    if (error) toast.error("Ponude nisu učitane", "Pokušajte ponovno."); else setRows(data as OfferRow[]);
    setLoading(false);
  }, [projectId]);
  useEffect(() => { void load(); }, [load]);

  const base = useMemo(() => { const s = q.trim().toLowerCase(); return rows.filter(r => !s || `${r.offer_number} ${r.title} ${r.projects?.client_name ?? ""}`.toLowerCase().includes(s)); }, [rows, q]);
  // Filters and badges use the displayed status, so an offer past its date counts as expired, not as sent.
  const list = status === "all" ? base : base.filter(r => effectiveOfferStatus(r) === status);

  const pdf = async (o: OfferRow) => { if (!(await downloadOfferPdf(o))) toast.error("PDF nije preuzet", "Pokušajte ponovno."); };
  const resend = async (o: OfferRow) => {
    if (!o.document_id) return;
    const r = await supabase.functions.invoke("send-document-for-signature", { body: { document_id: o.document_id, reminder: true } });
    if (r.error || !r.data?.success) toast.error("Slanje nije uspjelo", "Pokušajte ponovno.");
    else if (r.data.emailSent) toast.success("Ponuda ponovno poslana", o.offer_number);
    else toast.warning("Email nije isporučen", "Klijent ponudu i dalje vidi u svom pregledu.");
  };
  const copy = async (o: OfferRow) => {
    const c = await duplicateOffer(o, uid);
    if (!c) { toast.error("Ponuda nije kopirana", "Pokušajte ponovno."); return; }
    toast.success("Nova ponuda kreirana", c.offer_number); navigate(`/admin/ponude/${c.id}/uredi`);
  };
  const cancel = async () => { const o = cancelRow; setCancelRow(null); if (!o) return; if (await cancelOffer(o, uid)) { toast.success("Ponuda otkazana", o.offer_number); void load(); } else toast.error("Ponuda nije otkazana", "Pokušajte ponovno."); };
  const remove = async () => { const o = deleteRow; setDeleteRow(null); if (!o) return; if (await deleteDraftOffer(o)) { toast.success("Ponuda obrisana", o.offer_number); void load(); } else toast.error("Ponuda nije obrisana", "Pokušajte ponovno."); };

  if (loading) return <TableSkeleton rows={5} />;
  if (rows.length === 0) return <EmptyState icon={FileSignature} title="Još nema ponuda" description={projectId ? "Kreirajte prvu ponudu za ovaj projekt." : "Kreirajte prvu ponudu za jednog od svojih projekata."} actionLabel="Nova ponuda" onAction={emptyAction} />;

  return <>
    {!projectId && <>
      <PillTabs tabs={TABS.map(t => ({ ...t, count: t.key === "all" ? base.length : base.filter(r => effectiveOfferStatus(r) === t.key).length }))} value={status} onChange={setStatus} />
      <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Pretraži po broju ponude ili klijentu" aria-label="Pretraga ponuda" className="mb-6 max-w-md bg-dash-card" />
    </>}
    {list.length === 0 ? <EmptyState icon={FileSignature} title="Nema rezultata" description="Promijenite filter ili pretragu." /> :
      <div className="bg-dash-card rounded-2xl border border-dash-border overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
        <thead><tr className="text-left text-xs uppercase tracking-wider text-dash-subtle border-b border-dash-border"><th className="font-medium p-4">Broj</th><th className="font-medium p-4">Klijent</th><th className="font-medium p-4">Projekt</th><th className="font-medium p-4">Datum</th><th className="font-medium p-4 text-right">Iznos (s PDV)</th><th className="font-medium p-4">Status</th><th className="p-4" /></tr></thead>
        <tbody>{list.map(o => <tr key={o.id} tabIndex={0} onClick={() => navigate(`/admin/ponude/${o.id}/uredi`)} onKeyDown={e => { if (e.key === "Enter" && e.target === e.currentTarget) navigate(`/admin/ponude/${o.id}/uredi`); }} className="border-b border-dash-border-soft last:border-0 cursor-pointer hover:bg-dash-hover/40">
          <td className="p-4 font-medium whitespace-nowrap">{o.offer_number}</td>
          <td className="p-4">{o.projects?.client_name ?? "—"}</td>
          <td className="p-4"><span className="block">{o.projects?.title ?? "—"}</span>{o.title && <span className="text-xs text-dash-subtle">{o.title}</span>}</td>
          <td className="p-4 whitespace-nowrap">{formatDate(o.issue_date)}</td>
          <td className="p-4 text-right font-medium whitespace-nowrap">{formatEur(Number(o.total_amount))}</td>
          <td className="p-4"><StatusBadge status={effectiveOfferStatus(o)} /></td>
          <td className="p-2 text-right" onClick={e => e.stopPropagation()}>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Akcije ponude ${o.offer_number}`}><MoreHorizontal size={18} /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">{offerActionsFor(o).map(a => {
                if (a === "pdf") return <DropdownMenuItem key={a} onClick={() => void pdf(o)}>Pregledaj PDF</DropdownMenuItem>;
                if (a === "resend") return o.document_id ? <DropdownMenuItem key={a} onClick={() => void resend(o)}>Pošalji ponovno</DropdownMenuItem> : null;
                if (a === "copy") return <DropdownMenuItem key={a} onClick={() => void copy(o)}>Kopiraj kao novu</DropdownMenuItem>;
                if (a === "cancel") return <DropdownMenuItem key={a} onClick={() => setCancelRow(o)}>Otkaži</DropdownMenuItem>;
                return <DropdownMenuItem key={a} className="text-destructive" onClick={() => setDeleteRow(o)}>Obriši</DropdownMenuItem>;
              })}</DropdownMenuContent></DropdownMenu>
          </td>
        </tr>)}</tbody>
      </table></div>}
    <ConfirmDialog open={!!cancelRow} onOpenChange={o => { if (!o) setCancelRow(null); }} title="Otkazati ponudu?" description={`Klijent više neće moći prihvatiti ponudu ${cancelRow?.offer_number ?? ""}.`} confirmLabel="Otkaži ponudu" variant="destructive" onConfirm={() => void cancel()} />
    <ConfirmDialog open={!!deleteRow} onOpenChange={o => { if (!o) setDeleteRow(null); }} title="Obrisati draft ponude?" description={`Ponuda ${deleteRow?.offer_number ?? ""} i sve njezine stavke bit će trajno obrisane.`} confirmLabel="Obriši" variant="destructive" onConfirm={() => void remove()} />
  </>;
};

const PonudeAdmin = () => {
  const navigate = useNavigate();
  return <div className="p-6 md:p-10 max-w-7xl">
    <Breadcrumb items={[{ label: "Pregled", to: "/admin" }, { label: "Ponude" }]} />
    <div className="flex flex-wrap justify-between items-center gap-4 mb-8"><h1 className="text-5xl font-serif font-normal">Ponude</h1><Button onClick={() => navigate("/admin/ponude/nova")}><Plus size={16} className="mr-2" />Nova ponuda</Button></div>
    <OfferTable emptyAction={() => navigate("/admin/ponude/nova")} />
  </div>;
};
export default PonudeAdmin;
