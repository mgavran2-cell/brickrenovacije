import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { initialsOf } from "@/lib/adminFormat";
import { formatPhone, normalizePhone, validateImageUpload, validateName, validatePhone } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { Field, SectionCard } from "./SettingsShell";

export const PROFILE_UPDATED_EVENT = "brick:profile-updated";

const ProfileSection = () => {
  const { session } = useAuth(); const uid = session?.user.id;
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const profile = useQuery({
    queryKey: ["profile", uid], enabled: !!uid,
    queryFn: async () => { const { data, error } = await supabase.from("profiles").select("full_name,email,phone,address,avatar_path").eq("id", uid!).maybeSingle(); if (error) throw error; return data; },
  });
  const avatarPath = profile.data?.avatar_path ?? null;
  const avatar = useQuery({
    queryKey: ["avatar-url", avatarPath], enabled: !!avatarPath, staleTime: 50 * 60 * 1000,
    queryFn: async () => (await supabase.storage.from("avatars").createSignedUrl(avatarPath!, 3600)).data?.signedUrl ?? null,
  });
  const [form, setForm] = useState({ full_name: "", phone: "", address: "" });
  const [errors, setErrors] = useState<{ full_name?: string | null; phone?: string | null; address?: string | null }>({});
  const [saving, setSaving] = useState(false); const [uploading, setUploading] = useState(false); const [over, setOver] = useState(false);
  useEffect(() => { if (profile.data) setForm({ full_name: profile.data.full_name ?? "", phone: profile.data.phone ? formatPhone(profile.data.phone) : "", address: profile.data.address ?? "" }); }, [profile.data]);

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!uid || saving) return;
    const next = { full_name: validateName(form.full_name), phone: validatePhone(form.phone), address: form.address.trim().length > 200 ? "Adresa može imati najviše 200 znakova." : null };
    setErrors(next); if (next.full_name || next.phone || next.address) return;
    setSaving(true);
    const { data, error } = await supabase.from("profiles").update({ full_name: form.full_name.trim(), phone: normalizePhone(form.phone) || null, address: form.address.trim() || null }).eq("id", uid).select("id");
    setSaving(false);
    if (error || !data?.length) { toast.error("Promjene nisu spremljene", "Pokušajte ponovno."); return; }
    toast.success("Profil spremljen");
    void qc.invalidateQueries({ queryKey: ["profile", uid] }); window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  };

  const upload = async (file: File | undefined) => {
    if (!file || !uid || uploading) return;
    const invalid = validateImageUpload(file); if (invalid) { toast.error("Slika nije prihvaćena", invalid); return; }
    setUploading(true);
    const path = `${uid}/${crypto.randomUUID()}.${file.type === "image/png" ? "png" : "jpg"}`;
    const up = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
    if (up.error) { setUploading(false); toast.error("Slika nije spremljena", "Pokušajte ponovno."); return; }
    const { data, error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", uid).select("id");
    if (error || !data?.length) { await supabase.storage.from("avatars").remove([path]); setUploading(false); toast.error("Slika nije spremljena", "Pokušajte ponovno."); return; }
    if (avatarPath) await supabase.storage.from("avatars").remove([avatarPath]);
    setUploading(false); toast.success("Profilna slika ažurirana");
    void qc.invalidateQueries({ queryKey: ["profile", uid] }); window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); void upload(e.dataTransfer.files?.[0]); };

  const email = profile.data?.email ?? session?.user.email ?? "";
  return (
    <SectionCard title="Profil" description="Vaši podaci za kontakt.">
      {profile.isError ? <p role="alert" className="text-destructive">Profil nije moguće učitati. Osvježite stranicu.</p> : (
        <form onSubmit={save} className="space-y-6" noValidate>
          {/* Fields stay locked until the saved profile has loaded, so typing is never overwritten by it. */}
          <fieldset disabled={profile.isLoading} className="space-y-6 min-w-0">
          <div className="flex items-center gap-5">
            <button type="button" aria-label="Promijeni profilnu sliku" onClick={() => fileRef.current?.click()} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
              className={cn("relative w-24 h-24 rounded-full bg-dash-active flex items-center justify-center text-2xl font-serif text-dash-muted overflow-hidden shrink-0 border-2 border-dashed transition-colors group", over ? "border-primary" : "border-transparent hover:border-dash-line", uploading && "opacity-60")}>
              {avatar.data ? <img src={avatar.data} alt="Profilna slika" className="w-full h-full object-cover" /> : initialsOf(form.full_name || email)}
              <span className="absolute inset-0 bg-dash-ink/40 text-dash-card flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity"><Camera size={22} /></span>
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png" className="hidden" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
            <p className="text-sm text-dash-subtle">{uploading ? "Prijenos slike…" : "Povucite sliku na krug. JPG ili PNG, do 5 MB."}</p>
          </div>
          <Field id="profile-name" label="Ime i prezime" error={errors.full_name}><Input id="profile-name" value={form.full_name} maxLength={100} autoComplete="name" aria-invalid={!!errors.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} /></Field>
          <Field id="profile-email" label="Email" hint="Na ovu adresu šaljemo dokumente."><Input id="profile-email" value={email} readOnly disabled /></Field>
          <Field id="profile-phone" label="Mobitel" error={errors.phone} hint="Hrvatski broj, npr. +385 99 123 4567."><Input id="profile-phone" type="tel" inputMode="tel" value={form.phone} maxLength={30} autoComplete="tel" placeholder="+385 99 123 4567" aria-invalid={!!errors.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></Field>
          <Field id="profile-address" label="Adresa" error={errors.address}><Input id="profile-address" value={form.address} maxLength={200} autoComplete="street-address" aria-invalid={!!errors.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></Field>
          <Button type="submit" disabled={saving || profile.isLoading}>{saving ? "Spremanje…" : "Spremi promjene"}</Button>
          </fieldset>
        </form>
      )}
    </SectionCard>
  );
};
export default ProfileSection;
