import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, FileSignature } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import PageSkeleton from "@/components/skeletons/PageSkeleton";
import StatusBadge from "@/components/admin/StatusBadge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDate } from "@/lib/adminFormat";
import { CLIENT_VISIBLE_STATUSES, effectiveOfferStatus, formatEur, groupClientOffers, type Offer } from "@/lib/offers";

type ClientOffer = Offer & { projects: { title: string } | null };

const DashboardPonude = () => {
  const navigate = useNavigate(); const { session, loading: authLoading } = useAuth(); const uid = session?.user.id;
  const [offers, setOffers] = useState<ClientOffer[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => {
    if (authLoading) return;
    if (!uid) { setLoading(false); return; }
    let live = true;
    // Access rules already limit this to the client's own projects; the status filter keeps drafts out for staff previewing the page.
    supabase.from("offers").select("*, projects!inner(title, client_id)").in("status", CLIENT_VISIBLE_STATUSES).eq("projects.client_id", uid).order("created_at", { ascending: false })
      .then(({ data, error }) => { if (!live) return; if (error) setError("Ponude nije moguće učitati."); else setOffers(data as ClientOffer[]); setLoading(false); });
    return () => { live = false; };
  }, [uid, authLoading]);

  if (loading) return <PageSkeleton />;
  // An offer past its "valid until" date is shown as expired and no longer waits for a reply.
  const g = groupClientOffers(offers.map(o => ({ ...o, status: effectiveOfferStatus(o) })));
  const groups = [["Čekaju vaš odgovor", g.pending], ["Prihvaćene", g.accepted], ["Ostale", g.other]] as const;
  return <div className="max-w-4xl p-6 md:p-10">
    <h1 className="text-4xl md:text-5xl font-serif mb-3">Ponude</h1>
    <p className="text-lg text-dash-muted mb-10">{error || `${g.pending.length} čeka Vaš odgovor · ${g.accepted.length} prihvaćenih`}</p>
    {offers.length === 0 ? <EmptyState icon={FileSignature} title="Još nema ponuda" description="Kad Vam pošaljemo ponudu, pojavit će se ovdje i moći ćete je prihvatiti digitalnim potpisom." /> :
      groups.filter(([, list]) => list.length).map(([title, list]) => <section key={title} className="mb-10"><h2 className="text-2xl font-serif mb-4">{title}</h2><div className="space-y-3">{list.map(o => {
        const body = <>
          <div className="flex-1 min-w-0"><p className="text-xs text-dash-subtle">{o.offer_number}</p><p className="font-medium mt-1 break-words">{o.title}</p><p className="text-sm text-dash-muted mt-0.5">{o.projects?.title}{o.valid_until && ` · Vrijedi do ${formatDate(o.valid_until)}`}</p></div>
          <div className="text-right shrink-0"><p className="text-2xl font-serif whitespace-nowrap">{formatEur(Number(o.total_amount))}</p><p className="text-xs text-dash-subtle mb-1">s PDV-om</p><StatusBadge status={o.status} /></div>
        </>;
        const cls = "w-full text-left bg-dash-card rounded-2xl border border-dash-border p-5 flex flex-wrap items-center gap-4";
        return o.document_id ? <button key={o.id} type="button" onClick={() => navigate(`/dashboard/dokumenti/${o.document_id}`)} className={`${cls} hover:bg-dash-hover/40 transition-colors`}>{body}<ChevronRight className="text-dash-subtle shrink-0" size={18} /></button> : <div key={o.id} className={cls}>{body}</div>;
      })}</div></section>)}
  </div>;
};
export default DashboardPonude;
