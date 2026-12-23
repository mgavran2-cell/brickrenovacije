import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SettingsSection { key: string; label: string; icon: LucideIcon; render: () => ReactNode }

/** Settings page frame shared by client and staff: title, section list on the left, active section on the right. The active section lives in the URL (?sekcija=). */
export const SettingsShell = ({ eyebrow, sections, top }: { eyebrow: string; sections: SettingsSection[]; top?: ReactNode }) => {
  const [params, setParams] = useSearchParams();
  const active = sections.find(s => s.key === params.get("sekcija")) ?? sections[0];
  const select = (key: string) => setParams(prev => { const next = new URLSearchParams(prev); next.set("sekcija", key); next.delete("poziv"); return next; }, { replace: true });
  return (
    <div className="p-6 md:p-10 max-w-6xl font-dashboard text-dash-ink">
      {top}
      <p className="text-xs uppercase tracking-widest text-primary mb-3">{eyebrow}</p>
      <h1 className="text-4xl md:text-5xl font-serif font-normal mb-8">Postavke</h1>
      <div className="grid lg:grid-cols-[230px_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
        <nav aria-label="Sekcije postavki" className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible lg:sticky lg:top-6 -mx-1 px-1 pb-1">
          {sections.map(s => (
            <button key={s.key} type="button" onClick={() => select(s.key)} aria-current={s.key === active.key ? "page" : undefined}
              className={cn("flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm whitespace-nowrap text-left transition-colors shrink-0",
                s.key === active.key ? "bg-dash-active text-dash-ink font-medium" : "text-dash-muted hover:bg-dash-hover/60")}>
              <s.icon className="w-4 h-4 shrink-0" />{s.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0" key={active.key}>{active.render()}</div>
      </div>
    </div>
  );
};

export const SectionCard = ({ title, description, children }: { title: string; description?: string; children: ReactNode }) => (
  <section className="bg-dash-card border border-dash-border rounded-2xl p-6 md:p-8 mb-6">
    <h2 className="text-2xl font-serif font-normal">{title}</h2>
    {description && <p className="text-dash-muted mt-2">{description}</p>}
    <div className="mt-6">{children}</div>
  </section>
);

export const Field = ({ id, label, error, hint, children }: { id: string; label: string; error?: string | null; hint?: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
    {children}
    {error ? <p id={`${id}-error`} role="alert" className="text-sm text-destructive mt-1.5">{error}</p> : hint ? <p className="text-sm text-dash-subtle mt-1.5">{hint}</p> : null}
  </div>
);

export const ToggleRow = ({ id, label, hint, checked, disabled, onChange, control }: { id: string; label: string; hint?: string; checked: boolean; disabled?: boolean; onChange?: (v: boolean) => void; control: (p: { id: string; checked: boolean; disabled?: boolean; onCheckedChange?: (v: boolean) => void }) => ReactNode }) => (
  <div className="flex items-start justify-between gap-4 py-4 border-b border-dash-soft last:border-0">
    <label htmlFor={id} className={cn("min-w-0", disabled && "opacity-60")}><span className="block font-medium">{label}</span>{hint && <span className="block text-sm text-dash-subtle mt-0.5">{hint}</span>}</label>
    {control({ id, checked, disabled, onCheckedChange: onChange })}
  </div>
);
