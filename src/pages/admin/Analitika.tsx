import { BarChart3 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Breadcrumb } from "@/components/admin/AdminPage";
import { statusLabel } from "@/components/admin/StatusBadge";
import EmptyState from "@/components/EmptyState";
import PageSkeleton from "@/components/skeletons/PageSkeleton";
import { useAdminStats } from "@/hooks/useAdminStats";
import { eur } from "@/lib/adminFormat";
import { conversionRate } from "@/lib/settings";

const MONTHS = ["sij", "velj", "ožu", "tra", "svi", "lip", "srp", "kol", "ruj", "lis", "stu", "pro"];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;

const Stat = ({ label, value, detail }: { label: string; value: string; detail?: string }) => (
  <div className="bg-dash-card rounded-2xl p-6 border border-dash-border">
    <p className="text-sm text-dash-subtle mb-3">{label}</p>
    <p className="text-4xl font-serif font-normal break-words">{value}</p>
    {detail && <p className="text-sm text-dash-muted mt-2">{detail}</p>}
  </div>
);

const Analitika = () => {
  const { data: s, isLoading, isError, refetch } = useAdminStats();
  if (isLoading) return <PageSkeleton />;
  if (isError || !s) return <div className="p-6 md:p-10"><EmptyState icon={BarChart3} title="Analitiku nije moguće učitati" description="Pokušajte ponovno." actionLabel="Pokušaj ponovno" onAction={() => void refetch()} /></div>;
  const chart = s.revenue_by_month.map(m => ({ label: monthLabel(m.month), total: Number(m.total) }));
  const hasRevenue = chart.some(c => c.total > 0);
  const weeks = s.avg_duration_days == null ? null : Math.max(1, Math.round(Number(s.avg_duration_days) / 7));
  return (
    <div className="p-6 md:p-10 max-w-6xl font-dashboard">
      <Breadcrumb items={[{ label: "Pregled", to: "/admin" }, { label: "Analitika" }]} />
      <h1 className="text-5xl font-serif font-normal mb-3">Analitika</h1>
      <p className="text-dash-muted mb-8">Prihod je vrijednost prihvaćenih ponuda s PDV-om, po datumu potpisa.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
        <Stat label="Prihod ovaj mjesec" value={`${eur(Number(s.revenue_this_month))} €`} detail={`Prošli mjesec ${eur(Number(s.revenue_last_month))} €`} />
        <Stat label="Prihod ove godine" value={`${eur(Number(s.revenue_this_year))} €`} />
        <Stat label="Ukupno projekata" value={String(s.projects_total)} detail={s.projects_by_status.map(p => `${statusLabel(p.status)} ${p.count}`).join(" · ") || "Još nema projekata"} />
        <Stat label="Konverzija upita u projekte" value={`${conversionRate(s.requests_total, s.requests_converted)} %`} detail={`${s.requests_converted} od ${s.requests_total} upita`} />
        <Stat label="Prosječna vrijednost projekta" value={s.avg_project_value == null ? "—" : `${eur(Number(s.avg_project_value))} €`} detail="Ugovoreni iznos po projektu" />
        <Stat label="Prosječno trajanje projekta" value={weeks == null ? "—" : `${weeks} tj.`} detail={s.avg_duration_days == null ? "Nema projekata s oba datuma" : `${Number(s.avg_duration_days)} dana od početka do predaje`} />
        <Stat label="Najčešći tip renovacije" value={s.top_scope ?? "—"} detail="Prema zaprimljenim upitima" />
      </div>

      <section className="bg-dash-card rounded-2xl border border-dash-border p-6 md:p-8">
        <h2 className="text-2xl font-serif font-normal mb-6">Prihod po mjesecima</h2>
        {hasRevenue ? (
          <div className="h-72" role="img" aria-label="Stupčasti graf prihoda za zadnjih 12 mjeseci">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--dashboard-border-soft))" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "hsl(var(--dashboard-text-subtle))" }} />
                <YAxis tickLine={false} axisLine={false} width={56} tick={{ fontSize: 12, fill: "hsl(var(--dashboard-text-subtle))" }} tickFormatter={(v: number) => v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)} />
                <Tooltip cursor={{ fill: "hsl(var(--dashboard-sidebar-hover))" }} formatter={(v: number) => [`${eur(v)} €`, "Prihod"]} contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--dashboard-border))", background: "hsl(var(--dashboard-card))", fontSize: 13 }} />
                <Bar dataKey="total" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyState icon={BarChart3} title="Još nema prihvaćenih ponuda" description="Graf se puni kad klijenti potpišu ponude." />}
      </section>
    </div>
  );
};
export default Analitika;
