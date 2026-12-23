import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { passwordStrength, validateNewPassword } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { Field, SectionCard } from "./SettingsShell";

const METER = ["bg-dash-line", "bg-destructive", "bg-amber-500", "bg-green-600", "bg-green-700"];

const PasswordSection = () => {
  const { session } = useAuth();
  const [params] = useSearchParams();
  // Invited team members arrive without a password, so there is no current one to ask for.
  const invited = params.get("poziv") === "1";
  const [current, setCurrent] = useState(""); const [next, setNext] = useState(""); const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false); const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const strength = passwordStrength(next);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    const email = session?.user.email;
    const found: typeof errors = validateNewPassword(next, confirm, current);
    if (!invited && !current) found.current = "Unesite trenutnu lozinku.";
    setErrors(found); if (found.current || found.next || found.confirm || !email) return;
    setBusy(true);
    if (!invited) {
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error) { setBusy(false); setErrors({ current: "Trenutna lozinka nije točna." }); return; }
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (error) { setErrors({ next: "Lozinka nije prihvaćena. Odaberite jaču lozinku koja nije na popisima procurjelih lozinki." }); return; }
    setCurrent(""); setNext(""); setConfirm(""); toast.success("Lozinka promijenjena");
  };

  return (
    <SectionCard title="Lozinka" description={invited ? "Postavite lozinku za svoj novi račun." : "Za promjenu unesite trenutnu i novu lozinku."}>
      <form onSubmit={submit} className="space-y-6 max-w-md" noValidate>
        {!invited && <Field id="pw-current" label="Trenutna lozinka" error={errors.current}><Input id="pw-current" type="password" autoComplete="current-password" value={current} aria-invalid={!!errors.current} onChange={e => setCurrent(e.target.value)} /></Field>}
        <Field id="pw-next" label="Nova lozinka" error={errors.next} hint="Najmanje 8 znakova.">
          <div className="relative">
            <Input id="pw-next" type={show ? "text" : "password"} autoComplete="new-password" className="pr-11" value={next} maxLength={72} aria-invalid={!!errors.next} onChange={e => setNext(e.target.value)} />
            <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? "Sakrij lozinku" : "Prikaži lozinku"} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-dash-subtle hover:text-dash-ink">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          {next && <div className="mt-2" aria-live="polite"><div className="flex gap-1.5">{[1, 2, 3, 4].map(i => <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= strength.score ? METER[strength.score] : "bg-dash-soft")} />)}</div><p className="text-xs text-dash-subtle mt-1.5">Jakost: {strength.label}</p></div>}
        </Field>
        <Field id="pw-confirm" label="Potvrdi novu lozinku" error={errors.confirm}><Input id="pw-confirm" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} maxLength={72} aria-invalid={!!errors.confirm} onChange={e => setConfirm(e.target.value)} /></Field>
        <Button type="submit" disabled={busy}>{busy ? "Spremanje…" : "Promijeni lozinku"}</Button>
      </form>
    </SectionCard>
  );
};
export default PasswordSection;
