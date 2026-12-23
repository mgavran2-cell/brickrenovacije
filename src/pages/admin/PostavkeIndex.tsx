import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Building2, ChevronRight, Gauge, Info, KeyRound, Mail, Plug, Plus, ShieldCheck, Trash2, Upload, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Breadcrumb } from "@/components/admin/AdminPage";
import ConfirmDialog from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/toast-notifications";
import { SettingsShell, SectionCard, Field, type SettingsSection } from "@/components/settings/SettingsShell";
import ProfileSection from "@/components/settings/ProfileSection";
import PasswordSection from "@/components/settings/PasswordSection";
import AboutSection from "@/components/settings/AboutSection";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useAdminStats } from "@/hooks/useAdminStats";
import { formatDate } from "@/lib/adminFormat";
import { formatBytes, formatIban, normalizeIban, validateEmail, validateIban, validateImageUpload, validateOib } from "@/lib/settings";
import { invalidateCompanyCache } from "@/lib/offerStore";

const ROLE_LABELS: Record<string, string> = { admin: "Administrator", moderator: "Član tima" };
type Member = { id: string; full_name: string; email: string; role: string };

const TeamSection = ({ isAdmin, uid }: { isAdmin: boolean; uid: string }) => {
  const qc = useQueryClient();
  const team = useQuery({ queryKey: ["team-members"], queryFn: async () => { const { data, error } = await supabase.rpc("team_members"); if (error) throw error; return (data ?? []) as Member[]; } });
  const [open, setOpen] = useState(false); const [email, setEmail] = useState(""); const [role, setRole] = useState("moderator"); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const invite = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    const invalid = validateEmail(email); setErr(invalid); if (invalid) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("admin-settings", { body: { action: "invite", email: email.trim(), role } });
    setBusy(false);
    if (error || !data?.success) { setErr("Člana nije moguće dodati. Provjerite adresu i pokušajte ponovno."); return; }
    toast.success(data.invited ? "Pozivnica poslana" : "Član dodan u tim", data.invited ? `${email.trim()} dobiva email s poveznicom za prijavu.` : `${email.trim()} već ima račun i sada ima pristup adminu.`);
    setOpen(false); setEmail(""); setRole("moderator"); void qc.invalidateQueries({ queryKey: ["team-members"] });
  };
  const remove = async () => {
    const m = removing; setRemoving(null); if (!m) return;
    const { data, error } = await supabase.functions.invoke("admin-settings", { body: { action: "remove", user_id: m.id } });
    if (error || !data?.success) { toast.error("Član nije uklonjen", "Pokušajte ponovno."); return; }
    toast.success("Član uklonjen iz tima", m.full_name); void qc.invalidateQueries({ queryKey: ["team-members"] });
  };
  return (
    <SectionCard title="Tim" description="Osobe s pristupom administraciji. Administrator može sve; član tima ne može brisati projekte ni upravljati timom.">
      {isAdmin && <Button className="mb-5" onClick={() => { setErr(null); setOpen(true); }}><Plus size={16} className="mr-2" />Dodaj člana</Button>}
      {team.isError ? <p role="alert" className="text-destructive">Tim nije moguće učitati.</p> : team.isLoading ? <p className="text-dash-subtle">Učitavanje…</p> : (
        <div className="overflow-x-auto border border-dash-border rounded-xl"><table className="w-full min-w-[520px] text-sm">
          <thead><tr className="text-left text-xs uppercase tracking-wider text-dash-subtle border-b border-dash-border"><th className="font-medium p-4">Ime</th><th className="font-medium p-4">Email</th><th className="font-medium p-4">Uloga</th><th className="p-4" /></tr></thead>
          <tbody>{team.data!.map(m => <tr key={m.id} className="border-b border-dash-soft last:border-0">
            <td className="p-4 font-medium">{m.full_name}{m.id === uid && <span className="text-dash-subtle font-normal"> (Vi)</span>}</td>
            <td className="p-4 break-all">{m.email}</td><td className="p-4">{ROLE_LABELS[m.role] ?? m.role}</td>
            <td className="p-2 text-right">{isAdmin && m.id !== uid && <Button variant="ghost" size="icon" aria-label={`Ukloni ${m.full_name} iz tima`} onClick={() => setRemoving(m)}><Trash2 size={16} className="text-destructive" /></Button>}</td>
          </tr>)}</tbody>
        </table></div>
      )}
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="font-dashboard">
        <DialogHeader><DialogTitle className="font-serif font-normal text-2xl">Dodaj člana tima</DialogTitle><DialogDescription>Ako osoba još nema račun, dobit će email s poveznicom za prijavu i postavljanje lozinke.</DialogDescription></DialogHeader>
        <form onSubmit={invite} className="space-y-5" noValidate>
          <Field id="invite-email" label="Email adresa" error={err}><Input id="invite-email" type="email" autoComplete="off" value={email} maxLength={255} aria-invalid={!!err} onChange={e => setEmail(e.target.value)} /></Field>
          <Field id="invite-role" label="Uloga"><Select value={role} onValueChange={setRole}><SelectTrigger id="invite-role"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="moderator">Član tima</SelectItem><SelectItem value="admin">Administrator</SelectItem></SelectContent></Select></Field>
          <div className="flex justify-end gap-3"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Odustani</Button><Button type="submit" disabled={busy}>{busy ? "Slanje…" : "Dodaj člana"}</Button></div>
        </form>
      </DialogContent></Dialog>
      <ConfirmDialog open={!!removing} onOpenChange={o => { if (!o) setRemoving(null); }} title="Ukloniti člana tima?" description={`${removing?.full_name ?? ""} više neće imati pristup administraciji. Račun ostaje.`} confirmLabel="Ukloni" variant="destructive" onConfirm={() => void remove()} />
    </SectionCard>
  );
};

const CompanySection = ({ isAdmin }: { isAdmin: boolean }) => {
  const qc = useQueryClient(); const fileRef = useRef<HTMLInputElement>(null);
  const company = useQuery({ queryKey: ["company-settings"], queryFn: async () => { const { data, error } = await supabase.from("company_settings").select("id,name,address,oib,iban,stamp_path").limit(1).maybeSingle(); if (error) throw error; return data; } });
  const stampPath = company.data?.stamp_path ?? null;
  const stamp = useQuery({ queryKey: ["company-stamp", stampPath], enabled: !!stampPath, staleTime: 50 * 60 * 1000, queryFn: async () => (await supabase.storage.from("company-assets").createSignedUrl(stampPath!, 3600)).data?.signedUrl ?? null });
  const [form, setForm] = useState({ name: "", address: "", oib: "", iban: "" });
  const [errors, setErrors] = useState<{ name?: string | null; oib?: string | null; iban?: string | null }>({});
  const [saving, setSaving] = useState(false); const [uploading, setUploading] = useState(false);
  useEffect(() => { if (company.data) setForm({ name: company.data.name, address: company.data.address ?? "", oib: company.data.oib ?? "", iban: company.data.iban ? formatIban(company.data.iban) : "" }); }, [company.data]);
  const done = () => { invalidateCompanyCache(); void qc.invalidateQueries({ queryKey: ["company-settings"] }); };

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (saving || !company.data) return;
    const next = { name: form.name.trim() ? null : "Unesite naziv tvrtke.", oib: validateOib(form.oib), iban: validateIban(form.iban) };
    setErrors(next); if (next.name || next.oib || next.iban) return;
    setSaving(true);
    const { data, error } = await supabase.from("company_settings").update({ name: form.name.trim(), address: form.address.trim() || null, oib: form.oib.trim() || null, iban: normalizeIban(form.iban) || null }).eq("id", company.data.id).select("id");
    setSaving(false);
    if (error || !data?.length) { toast.error("Podaci nisu spremljeni", "Pokušajte ponovno."); return; }
    toast.success("Podaci tvrtke spremljeni", "Koriste se u novim PDF ponudama."); done();
  };
  const upload = async (file: File | undefined) => {
    if (!file || uploading || !company.data) return;
    const invalid = validateImageUpload(file); if (invalid) { toast.error("Slika nije prihvaćena", invalid); return; }
    setUploading(true);
    const path = `stamp/${crypto.randomUUID()}.${file.type === "image/png" ? "png" : "jpg"}`;
    const up = await supabase.storage.from("company-assets").upload(path, file, { contentType: file.type });
    const saved = up.error ? null : await supabase.from("company_settings").update({ stamp_path: path }).eq("id", company.data.id).select("id");
    if (!saved || saved.error || !saved.data?.length) { if (!up.error) await supabase.storage.from("company-assets").remove([path]); setUploading(false); toast.error("Pečat nije spremljen", "Pokušajte ponovno."); return; }
    if (stampPath) await supabase.storage.from("company-assets").remove([stampPath]);
    setUploading(false); toast.success("Pečat spremljen", "Prikazuje se uz potpis u novim PDF ponudama."); done();
  };
  const removeStamp = async () => {
    if (!company.data || !stampPath) return;
    const { data, error } = await supabase.from("company_settings").update({ stamp_path: null }).eq("id", company.data.id).select("id");
    if (error || !data?.length) { toast.error("Pečat nije uklonjen", "Pokušajte ponovno."); return; }
    await supabase.storage.from("company-assets").remove([stampPath]); toast.success("Pečat uklonjen"); done();
  };

  return (
    <SectionCard title="Tvrtka" description={`Podaci se ispisuju u PDF ponudama.${isAdmin ? "" : " Mijenjati ih može samo administrator."}`}>
      {company.isError ? <p role="alert" className="text-destructive">Podatke nije moguće učitati.</p> : (
        <form onSubmit={save} className="space-y-6" noValidate>
          <Field id="company-name" label="Naziv tvrtke" error={errors.name}><Input id="company-name" value={form.name} maxLength={120} disabled={!isAdmin} aria-invalid={!!errors.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></Field>
          <Field id="company-address" label="Adresa"><Input id="company-address" value={form.address} maxLength={200} disabled={!isAdmin} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></Field>
          <div className="grid sm:grid-cols-2 gap-6">
            <Field id="company-oib" label="OIB" error={errors.oib}><Input id="company-oib" inputMode="numeric" value={form.oib} maxLength={11} disabled={!isAdmin} aria-invalid={!!errors.oib} onChange={e => setForm(f => ({ ...f, oib: e.target.value.replace(/\D/g, "") }))} /></Field>
            <Field id="company-iban" label="IBAN" error={errors.iban}><Input id="company-iban" value={form.iban} maxLength={42} disabled={!isAdmin} placeholder="HR.." aria-invalid={!!errors.iban} onChange={e => setForm(f => ({ ...f, iban: e.target.value }))} /></Field>
          </div>
          <div>
            <p className="text-sm font-medium mb-2">Pečat / potpis</p>
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-40 h-24 rounded-xl border border-dashed border-dash-line bg-dash-bg flex items-center justify-center overflow-hidden text-sm text-dash-subtle">{stamp.data ? <img src={stamp.data} alt="Pečat tvrtke" className="max-w-full max-h-full object-contain" /> : "Nema slike"}</div>
              {isAdmin && <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}><Upload size={16} className="mr-2" />{uploading ? "Prijenos…" : stampPath ? "Zamijeni" : "Učitaj sliku"}</Button>
                {stampPath && <Button type="button" variant="ghost" onClick={() => void removeStamp()}>Ukloni</Button>}
                <input ref={fileRef} type="file" accept="image/jpeg,image/png" className="hidden" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
              </div>}
            </div>
            <p className="text-sm text-dash-subtle mt-2">JPG ili PNG, do 5 MB. PNG s prozirnom pozadinom izgleda najbolje.</p>
          </div>
          {isAdmin && <Button type="submit" disabled={saving || company.isLoading}>{saving ? "Spremanje…" : "Spremi promjene"}</Button>}
        </form>
      )}
    </SectionCard>
  );
};

const TEMPLATES = [
  ["Novi upit", "Timu, kad posjetitelj pošalje upit ili zatraži procjenu."],
  ["Nova prijava izvođača", "Timu, kad se majstor prijavi za suradnju."],
  ["Projekt je kreiran", "Klijentu, kad iz upita nastane projekt."],
  ["Dokument čeka potpis", "Klijentu, uz ponudu, ugovor ili aneks; i kao podsjetnik."],
  ["Odgovor na dokument", "Voditelju projekta, a klijentu potvrda potpisa."],
  ["Nepročitana poruka", "Klijentu ili voditelju, 30 minuta nakon nepročitane poruke."],
  ["Zahtjev za brisanje računa", "Timu, kad klijent zatraži brisanje."],
];
const TemplatesSection = () => (
  <SectionCard title="Email predlošci" description="Predlošci se zasad uređuju u kodu — javite što želite promijeniti u tekstu ili izgledu.">
    <ul className="divide-y divide-dash-soft">{TEMPLATES.map(([name, when]) => <li key={name} className="py-3.5"><p className="font-medium">{name}</p><p className="text-sm text-dash-subtle mt-0.5">{when}</p></li>)}</ul>
  </SectionCard>
);

const CatalogSection = () => (
  <SectionCard title="Katalog stavki" description="Standardni materijali, radovi i dodaci koje dodajete u ponude.">
    <Link to="/admin/postavke/katalog" className="flex items-center gap-4 border border-dash-border rounded-xl p-5 hover:border-dash-faint transition-colors">
      <BookOpen className="text-primary shrink-0" /><span className="flex-1 font-medium">Otvori katalog stavki</span><ChevronRight className="text-dash-subtle" />
    </Link>
  </SectionCard>
);

const Pill = ({ ok, children }: { ok: boolean | null; children: string }) => <span className={`text-xs rounded-full px-3 py-1 whitespace-nowrap ${ok === true ? "bg-green-100 text-green-800" : ok === false ? "bg-destructive/10 text-destructive" : "bg-dash-soft text-dash-muted"}`}>{children}</span>;
const IntegrationsSection = () => {
  const status = useQuery({ queryKey: ["integration-status"], queryFn: async () => { const { data, error } = await supabase.functions.invoke("admin-settings", { body: { action: "status" } }); if (error || !data?.success) throw new Error(); return data as { resend: boolean; notificationEmail: boolean }; } });
  const [running, setRunning] = useState(false);
  const runReminders = async () => {
    if (running) return; setRunning(true);
    const { data, error } = await supabase.functions.invoke("notify-unread-chat", { body: {} });
    setRunning(false);
    if (error || !data?.success) { toast.error("Provjera nije uspjela", "Pokušajte ponovno."); return; }
    toast.success("Provjera završena", data.sent ? `Poslano podsjetnika: ${data.sent}.` : "Nema nepročitanih poruka za podsjetnik.");
  };
  const rows: [string, string, boolean | null, string][] = [
    ["Resend (slanje emailova)", "Obavijesti timu i klijentima.", status.isLoading ? null : status.data?.resend ?? false, status.isLoading ? "Provjera…" : status.isError ? "Nepoznato" : status.data?.resend ? "Povezano" : "Nije povezano"],
    ["Adresa za obavijesti tima", "Kamo stižu novi upiti i zahtjevi.", status.isLoading ? null : status.data?.notificationEmail ?? false, status.isLoading ? "Provjera…" : status.isError ? "Nepoznato" : status.data?.notificationEmail ? "Postavljena" : "Nije postavljena"],
    ["Lovable Cloud", "Baza, prijava, datoteke i pozadinske funkcije.", true, "Povezano"],
    ["Google Calendar", "Termini izlazaka na teren.", null, "Uskoro"],
    ["Slack", "Obavijesti timu u kanalu.", null, "Uskoro"],
  ];
  return (
    <SectionCard title="Integracije">
      <ul className="divide-y divide-dash-soft">{rows.map(([name, hint, ok, label]) => <li key={name} className="py-4 flex items-center justify-between gap-4"><div className="min-w-0"><p className="font-medium">{name}</p><p className="text-sm text-dash-subtle mt-0.5">{hint}</p></div><Pill ok={ok}>{label}</Pill></li>)}</ul>
      <div className="mt-6 pt-6 border-t border-dash-soft">
        <p className="font-medium">Podsjetnici za nepročitane poruke</p>
        <p className="text-sm text-dash-subtle mt-0.5 mb-4">Provjera se pokreće sama svaki sat. Email ide ako poruka stoji nepročitana dulje od 30 minuta, najviše jednom u 12 sati po razgovoru.</p>
        <Button variant="outline" disabled={running} onClick={() => void runReminders()}><Mail size={16} className="mr-2" />{running ? "Provjera…" : "Provjeri sada"}</Button>
      </div>
    </SectionCard>
  );
};

const UsageSection = () => {
  const { data: s, isLoading, isError } = useAdminStats();
  const rows: [string, string][] = s ? [
    ["Aktivni projekti (u izvođenju)", String(s.active_projects)],
    ["Učitane fotografije", `${s.photos_count} · ${formatBytes(Number(s.photos_bytes))}`],
    ["Dokumenti", `${s.documents_count} · ${formatBytes(Number(s.documents_bytes))}`],
    ["Dokumenti i podsjetnici poslani emailom ovaj mjesec", String(s.emails_this_month)],
  ] : [];
  return (
    <SectionCard title="Korištenje" description="Trenutno stanje sustava.">
      {isError ? <p role="alert" className="text-destructive">Podatke nije moguće učitati.</p> : isLoading ? <p className="text-dash-subtle">Učitavanje…</p> :
        <dl className="divide-y divide-dash-soft">{rows.map(([l, v]) => <div key={l} className="py-3.5 flex justify-between gap-4"><dt className="text-dash-muted">{l}</dt><dd className="font-medium text-right whitespace-nowrap">{v}</dd></div>)}</dl>}
    </SectionCard>
  );
};

const DeletionSection = () => {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["deletion-requests"], queryFn: async () => {
    const { data, error } = await supabase.from("account_deletion_requests").select("id,user_id,status,created_at,handled_at").order("created_at", { ascending: false }).limit(100); if (error) throw error;
    const ids = [...new Set((data ?? []).map(r => r.user_id))];
    const profiles = ids.length ? await supabase.from("profiles").select("id,full_name,email").in("id", ids) : { data: [] };
    const byId = new Map((profiles.data ?? []).map(p => [p.id, p]));
    return (data ?? []).map(r => ({ ...r, profile: byId.get(r.user_id) }));
  } });
  const resolve = async (id: string) => {
    const { data, error } = await supabase.from("account_deletion_requests").update({ status: "rijeseno", handled_at: new Date().toISOString() }).eq("id", id).select("id");
    if (error || !data?.length) { toast.error("Zahtjev nije ažuriran", "Pokušajte ponovno."); return; }
    toast.success("Zahtjev označen kao riješen"); void qc.invalidateQueries({ queryKey: ["deletion-requests"] });
  };
  return (
    <SectionCard title="Zahtjevi za brisanje računa" description="Klijenti ih šalju iz svojih postavki. Račun se ne briše automatski — nakon obrade označite zahtjev riješenim.">
      {list.isError ? <p role="alert" className="text-destructive">Zahtjeve nije moguće učitati.</p> : list.isLoading ? <p className="text-dash-subtle">Učitavanje…</p> : !list.data!.length ? <p className="text-dash-muted">Nema zahtjeva.</p> :
        <ul className="divide-y divide-dash-soft">{list.data!.map(r => <li key={r.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><p className="font-medium break-all">{r.profile?.full_name || r.profile?.email || "Korisnik"}</p><p className="text-sm text-dash-subtle break-all">{r.profile?.email} · {formatDate(r.created_at)}</p></div>
          {r.status === "novo" ? <Button variant="outline" size="sm" onClick={() => void resolve(r.id)}>Označi riješenim</Button> : <Pill ok={null}>Riješeno</Pill>}
        </li>)}</ul>}
    </SectionCard>
  );
};

const PostavkeIndex = () => {
  const { session } = useAuth(); const uid = session?.user.id;
  const { isAdmin } = useIsAdmin();
  if (!uid) return null;
  const sections: SettingsSection[] = [
    { key: "profil", label: "Profil", icon: User, render: () => <ProfileSection /> },
    { key: "lozinka", label: "Lozinka", icon: KeyRound, render: () => <PasswordSection /> },
    { key: "tim", label: "Tim", icon: Users, render: () => <TeamSection isAdmin={isAdmin} uid={uid} /> },
    { key: "tvrtka", label: "Tvrtka", icon: Building2, render: () => <CompanySection isAdmin={isAdmin} /> },
    { key: "predlosci", label: "Email predlošci", icon: Mail, render: () => <TemplatesSection /> },
    { key: "katalog", label: "Katalog stavki", icon: BookOpen, render: () => <CatalogSection /> },
    { key: "integracije", label: "Integracije", icon: Plug, render: () => <IntegrationsSection /> },
    { key: "koristenje", label: "Korištenje", icon: Gauge, render: () => <UsageSection /> },
    ...(isAdmin ? [{ key: "brisanje", label: "Brisanje računa", icon: ShieldCheck, render: () => <DeletionSection /> }] : []),
    { key: "o-aplikaciji", label: "O aplikaciji", icon: Info, render: () => <AboutSection /> },
  ];
  return <SettingsShell eyebrow={`TIM · ${isAdmin ? "Administrator" : "Član tima"}`} sections={sections} top={<Breadcrumb items={[{ label: "Pregled", to: "/admin" }, { label: "Postavke" }]} />} />;
};
export default PostavkeIndex;
