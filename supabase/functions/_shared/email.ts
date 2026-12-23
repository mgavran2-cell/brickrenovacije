export const APP_URL = "https://brickrenovacije.lovable.app";
export const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
/** Branded wrapper shared by the newer notification emails. `inner` must already be escaped. */
export const emailShell = (tag: string, inner: string) => `<html lang="hr"><body style="margin:0;background:#f4f1ee;font-family:Georgia,serif;color:#1f1f1f;padding:24px"><div style="max-width:600px;margin:auto;background:#fff;border-radius:16px;overflow:hidden"><div style="background:#B14625;padding:20px 32px"><table width="100%"><tr><td style="font-size:22px;color:#fff">brick.hr</td><td style="text-align:right;font-size:12px;letter-spacing:2px;color:#fff">${esc(tag)}</td></tr></table></div><div style="padding:32px;font-size:16px;line-height:1.6;color:#555">${inner}</div></div></body></html>`;
/** Sends through Resend; resolves to false (never throws) when the key is missing or delivery fails. */
export const sendEmail = async (to: string, subject: string, html: string) => {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: "Brick Renovacije <onboarding@resend.dev>", to: [to], subject, html }) });
    if (!res.ok) console.warn("Email delivery failed", res.status);
    return res.ok;
  } catch (e) { console.warn("Email request failed", e instanceof Error ? e.message : ""); return false; }
};
