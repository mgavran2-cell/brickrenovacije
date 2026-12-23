/** Pure rules for the settings pages and the public portfolio (no backend calls). */

export const normalizePhone = (raw: string) => {
  const s = (raw ?? "").replace(/[\s\-()./]/g, "");
  if (!s) return "";
  if (s.startsWith("00385")) return `+385${s.slice(5)}`;
  if (s.startsWith("+385")) return s;
  if (s.startsWith("0")) return `+385${s.slice(1)}`;
  return s;
};
/** Croatian numbers only (+385, 00385 or leading 0). Empty is allowed. Returns an error text or null. */
export const validatePhone = (raw: string): string | null => {
  if (!(raw ?? "").trim()) return null;
  return /^\+385[1-9]\d{7,8}$/.test(normalizePhone(raw)) ? null : "Unesite hrvatski broj, npr. +385 99 123 4567.";
};
export const formatPhone = (raw: string) => {
  const n = normalizePhone(raw);
  const m = /^\+385(\d{2})(\d{3})(\d{3,4})$/.exec(n);
  return m ? `+385 ${m[1]} ${m[2]} ${m[3]}` : n;
};

export const validateName = (name: string): string | null => {
  const s = (name ?? "").trim();
  if (s.length < 2) return "Unesite ime i prezime.";
  if (s.length > 100) return "Ime može imati najviše 100 znakova.";
  return null;
};
export const validateEmail = (email: string): string | null =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((email ?? "").trim()) && email.trim().length <= 255 ? null : "Unesite ispravnu email adresu.";

export const MIN_PASSWORD_LENGTH = 8;
const STRENGTH_LABELS = ["Preslaba", "Slaba", "Dobra", "Jaka", "Vrlo jaka"] as const;
/** 0–4: one point each for 8+ characters, 12+ characters, mixed case, and a digit together with a symbol or a digit alone counts once. */
export const passwordStrength = (pw: string) => {
  let score = 0;
  if (pw.length >= MIN_PASSWORD_LENGTH) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < MIN_PASSWORD_LENGTH) score = 0;
  return { score, label: STRENGTH_LABELS[score] };
};
export const validateNewPassword = (next: string, confirm: string, current?: string): { next?: string; confirm?: string } => {
  const errors: { next?: string; confirm?: string } = {};
  if (next.length < MIN_PASSWORD_LENGTH) errors.next = `Lozinka mora imati najmanje ${MIN_PASSWORD_LENGTH} znakova.`;
  else if (next.length > 72) errors.next = "Lozinka može imati najviše 72 znaka.";
  else if (current && next === current) errors.next = "Nova lozinka mora se razlikovati od trenutne.";
  if (next !== confirm) errors.confirm = "Lozinke se ne podudaraju.";
  return errors;
};

/** Croatian OIB: 11 digits with an ISO 7064 (MOD 11,10) check digit. Empty is allowed. */
export const validateOib = (raw: string): string | null => {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (!/^\d{11}$/.test(s)) return "OIB ima točno 11 znamenki.";
  let a = 10;
  for (let i = 0; i < 10; i++) { a = (a + Number(s[i])) % 10; if (a === 0) a = 10; a = (a * 2) % 11; }
  const control = (11 - a) % 10;
  return control === Number(s[10]) ? null : "OIB nije ispravan (kontrolna znamenka).";
};

export const normalizeIban = (raw: string) => (raw ?? "").replace(/\s+/g, "").toUpperCase();
/** IBAN with the MOD 97 check; Croatian IBANs must have 21 characters. Empty is allowed. */
export const validateIban = (raw: string): string | null => {
  const s = normalizeIban(raw);
  if (!s) return null;
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return "IBAN nije u ispravnom obliku.";
  if (s.startsWith("HR") && s.length !== 21) return "Hrvatski IBAN ima 21 znak.";
  const digits = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1 ? null : "IBAN nije ispravan (kontrolni broj).";
};
export const formatIban = (raw: string) => normalizeIban(raw).replace(/(.{4})/g, "$1 ").trim();

const HR_MAP: Record<string, string> = { č: "c", ć: "c", š: "s", ž: "z", đ: "d" };
/** URL part for the public portfolio: lowercase letters, digits and single hyphens. */
export const slugify = (text: string) =>
  (text ?? "").toLowerCase().replace(/[čćšžđ]/g, c => HR_MAP[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/g, "");
export const validateSlug = (slug: string): string | null => {
  if (slug.length < 3) return "Adresa mora imati najmanje 3 znaka.";
  if (slug.length > 80) return "Adresa može imati najviše 80 znakova.";
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? null : "Dopuštena su mala slova, brojke i crtice.";
};
/** One item per line, trimmed, without empties; at most 20 items. */
export const parseIncluded = (text: string) => (text ?? "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 20);

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const validateImageUpload = (file: { type: string; size: number }): string | null => {
  if (file.type !== "image/jpeg" && file.type !== "image/png") return "Odaberite JPG ili PNG sliku.";
  if (file.size <= 0 || file.size > AVATAR_MAX_BYTES) return "Slika može imati najviše 5 MB.";
  return null;
};

export const formatBytes = (n: number) => {
  if (!n) return "0 MB";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2).replace(".", ",")} GB`;
};
/** Share of enquiries that became projects, in whole percent. */
export const conversionRate = (requests: number, converted: number) => requests > 0 ? Math.round(converted / requests * 100) : 0;

export const EMAIL_TOGGLES = [
  { key: "email_new_document", label: "Novi dokument za potpis", hint: "Kad Vam pošaljemo ponudu, ugovor ili aneks." },
  { key: "email_new_message", label: "Nova poruka voditelja", hint: "Ako poruku ne pročitate u roku od 30 minuta." },
  { key: "email_project_status", label: "Promjena statusa projekta", hint: "Početak i završetak pojedine faze." },
  { key: "email_day_before_visit", label: "Podsjetnik dan prije dolaska majstora", hint: "Za radove na kojima je potrebna Vaša prisutnost." },
] as const;
export type EmailToggleKey = typeof EMAIL_TOGGLES[number]["key"];
