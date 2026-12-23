import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Info, KeyRound, ShieldCheck, Smartphone, User, Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import DestructiveConfirmDialog from "@/components/DestructiveConfirmDialog";
import { toast } from "@/components/ui/toast-notifications";
import { SettingsShell, SectionCard, ToggleRow, type SettingsSection } from "@/components/settings/SettingsShell";
import ProfileSection from "@/components/settings/ProfileSection";
import PasswordSection from "@/components/settings/PasswordSection";
import AboutSection from "@/components/settings/AboutSection";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { EMAIL_TOGGLES, type EmailToggleKey } from "@/lib/settings";
import { saveBlob } from "@/lib/photos";

const DEFAULTS: Record<EmailToggleKey, boolean> = { email_new_document: true, email_new_message: true, email_project_status: true, email_day_before_visit: true };
const toggle = (p: { id: string; checked: boolean; disabled?: boolean; onCheckedChange?: (v: boolean) => void }) => <Switch {...p} className="shrink-0 mt-0.5" />;

const NotificationsSection = ({ uid }: { uid: string }) => {
  const qc = useQueryClient();
  const prefs = useQuery({
    queryKey: ["notification-preferences", uid],
    queryFn: async () => { const { data, error } = await supabase.from("user_notification_preferences").select("email_new_document,email_new_message,email_project_status,email_day_before_visit").eq("user_id", uid).maybeSingle(); if (error) throw error; return { ...DEFAULTS, ...(data ?? {}) }; },
  });
  const [saving, setSaving] = useState<string | null>(null);
  const set = async (key: EmailToggleKey, value: boolean) => {
    setSaving(key);
    const { error } = await supabase.from("user_notification_preferences").upsert({ user_id: uid, [key]: value }, { onConflict: "user_id" });
    setSaving(null);
    if (error) { toast.error("Postavka nije spremljena", "Pokušajte ponovno."); return; }
    qc.setQueryData(["notification-preferences", uid], (old: typeof DEFAULTS | undefined) => ({ ...(old ?? DEFAULTS), [key]: value }));
    toast.success("Postavka spremljena", value ? "Obavijest je uključena." : "Obavijest je isključena.");
  };
  return (
    <SectionCard title="Email obavijesti" description="Odaberite o čemu Vas obavještavamo emailom. Sve i dalje vidite u svom pregledu.">
      {prefs.isError ? <p role="alert" className="text-destructive">Postavke nije moguće učitati. Osvježite stranicu.</p> : <>
        {EMAIL_TOGGLES.map(t => <ToggleRow key={t.key} id={`pref-${t.key}`} label={t.label} hint={t.hint} checked={prefs.data?.[t.key] ?? DEFAULTS[t.key]} disabled={prefs.isLoading || saving === t.key} onChange={v => void set(t.key, v)} control={toggle} />)}
        <ToggleRow id="pref-weekly" label="Tjedni izvještaj napretka" hint="Dostupno nakon početka radova." checked={false} disabled control={toggle} />
      </>}
    </SectionCard>
  );
};

const PushSection = () => (
  <SectionCard title="Push obavijesti" description="Dostupno nakon instalacije mobilne aplikacije.">
    {["Novi dokument za potpis", "Nova poruka voditelja", "Promjena statusa projekta"].map((label, i) => <ToggleRow key={label} id={`push-${i}`} label={label} checked={false} disabled control={toggle} />)}
  </SectionCard>
);

const PrivacySection = ({ uid }: { uid: string }) => {
  const [exporting, setExporting] = useState(false); const [confirm, setConfirm] = useState(false); const [requesting, setRequesting] = useState(false);
  const pending = useQuery({
    queryKey: ["deletion-request", uid],
    queryFn: async () => { const { data, error } = await supabase.from("account_deletion_requests").select("created_at").eq("user_id", uid).eq("status", "novo").maybeSingle(); if (error) throw error; return data; },
  });
  const qc = useQueryClient();

  const exportData = async () => {
    if (exporting) return; setExporting(true);
    try {
      const [profile, preferences, projects] = await Promise.all([
        supabase.from("profiles").select("full_name,email,phone,address,created_at").eq("id", uid).maybeSingle(),
        supabase.from("user_notification_preferences").select("*").eq("user_id", uid).maybeSingle(),
        supabase.from("projects").select("id,title,status,address,city,neighborhood,property_type,area_sqm,start_date,end_date,progress_percent,total_price,paid_amount,currency,created_at").eq("client_id", uid).eq("is_draft", false),
      ]);
      if (profile.error || projects.error) throw new Error();
      const ids = (projects.data ?? []).map(p => p.id);
      const none = { data: [], error: null };
      const [phases, documents, offers, photos, conversations] = ids.length ? await Promise.all([
        supabase.from("project_phases").select("project_id,name,phase_order,status,start_date,end_date").in("project_id", ids).order("phase_order"),
        supabase.from("project_documents").select("project_id,document_number,title,document_type,status,total_amount,currency,sent_at,signed_at,signed_by_name,client_comment").in("project_id", ids),
        supabase.from("offers").select("project_id,offer_number,title,status,total_amount,issue_date,valid_until").in("project_id", ids),
        supabase.from("project_photos").select("project_id,file_name,title,taken_at").in("project_id", ids).limit(5000),
        supabase.from("chat_conversations").select("id").eq("client_id", uid),
      ]) : [none, none, none, none, none];
      if (phases.error || documents.error || offers.error || photos.error || conversations.error) throw new Error();
      const convIds = (conversations.data ?? []).map(c => c.id);
      const messages = convIds.length ? await supabase.from("chat_messages").select("id", { count: "exact", head: true }).in("conversation_id", convIds) : { count: 0, error: null };
      if (messages.error) throw new Error();
      const payload = { exported_at: new Date().toISOString(), profile: profile.data, notification_preferences: preferences.data, projects: projects.data, phases: phases.data, documents: documents.data, offers: offers.data, photos: photos.data, messages_count: messages.count ?? 0 };
      await saveBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `brick-moji-podaci-${new Date().toISOString().slice(0, 10)}.json`);
      toast.success("Podaci preuzeti", "Datoteka je spremljena na Vaš uređaj.");
    } catch { toast.error("Preuzimanje nije uspjelo", "Pokušajte ponovno."); }
    finally { setExporting(false); }
  };
  const requestDeletion = async () => {
    if (requesting) return; setRequesting(true);
    const { data, error } = await supabase.functions.invoke("request-account-deletion", { body: {} });
    setRequesting(false);
    if (error || !data?.success) { toast.error("Zahtjev nije poslan", "Pokušajte ponovno ili nam se javite."); return; }
    toast.success("Zahtjev je zaprimljen", "Javit ćemo Vam se emailom prije brisanja računa.");
    void qc.invalidateQueries({ queryKey: ["deletion-request", uid] });
  };

  return <>
    <SectionCard title="Vaši podaci" description="Prema GDPR-u imate pravo na uvid u svoje podatke, njihov ispravak, prijenos i brisanje. Podatke koristimo samo za vođenje Vašeg projekta.">
      <Button variant="outline" disabled={exporting} onClick={() => void exportData()}><Download size={16} className="mr-2" />{exporting ? "Priprema…" : "Preuzmi svoje podatke"}</Button>
      <p className="text-sm text-dash-subtle mt-3">Dobivate JSON datoteku s profilom, projektima, dokumentima, fotografijama i brojem poruka.</p>
    </SectionCard>
    <SectionCard title="Brisanje računa" description="Zahtjev pregledava naš tim. Brisanje računa ne briše dovršene projekte iz naše arhive.">
      {pending.data ? <p className="text-dash-muted">Zahtjev za brisanje poslan je {new Date(pending.data.created_at).toLocaleDateString("hr-HR")} i čeka obradu.</p>
        : <Button variant="destructive" disabled={requesting || pending.isLoading} onClick={() => setConfirm(true)}><Trash2 size={16} className="mr-2" />Zatraži brisanje računa</Button>}
    </SectionCard>
    <DestructiveConfirmDialog open={confirm} onOpenChange={setConfirm} title="Zatražiti brisanje računa?" description="Našem timu šaljemo zahtjev za brisanje Vašeg računa i osobnih podataka. Dovršeni projekti ostaju u našoj arhivi." requireText="OBRIŠI RAČUN" confirmLabel="Pošalji zahtjev" onConfirm={() => void requestDeletion()} />
  </>;
};

const DashboardPostavke = () => {
  const { session } = useAuth(); const uid = session?.user.id;
  const profile = useQuery({ queryKey: ["profile", uid], enabled: !!uid, queryFn: async () => { const { data, error } = await supabase.from("profiles").select("full_name,email,phone,address,avatar_path").eq("id", uid!).maybeSingle(); if (error) throw error; return data; } });
  if (!uid) return null;
  const name = profile.data?.full_name?.trim() || session.user.email || "";
  const sections: SettingsSection[] = [
    { key: "profil", label: "Profil", icon: User, render: () => <ProfileSection /> },
    { key: "lozinka", label: "Lozinka", icon: KeyRound, render: () => <PasswordSection /> },
    { key: "email", label: "Email obavijesti", icon: Bell, render: () => <NotificationsSection uid={uid} /> },
    { key: "push", label: "Push obavijesti", icon: Smartphone, render: () => <PushSection /> },
    { key: "privatnost", label: "Privatnost", icon: ShieldCheck, render: () => <PrivacySection uid={uid} /> },
    { key: "o-aplikaciji", label: "O aplikaciji", icon: Info, render: () => <AboutSection /> },
  ];
  return <SettingsShell eyebrow={`KLIJENT · ${name}`} sections={sections} />;
};
export default DashboardPostavke;
