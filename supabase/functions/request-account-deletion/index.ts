// A signed-in user asks for their own account to be deleted. Records the request and notifies the team.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { APP_URL, emailShell, esc, sendEmail } from "../_shared/email.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ success: false }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return json({ success: false }, 401);
    const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authorization } } });
    const { data: { user } } = await client.auth.getUser();
    if (!user) return json({ success: false }, 401);
    const { error } = await client.from("account_deletion_requests").insert({ user_id: user.id });
    if (error?.code === "23505") return json({ success: true, already: true });
    if (error) return json({ success: false, reason: "save_failed" }, 500);
    const to = Deno.env.get("NOTIFICATION_EMAIL");
    const emailSent = to ? await sendEmail(to, "Zahtjev za brisanje računa", emailShell("PRIVATNOST", `<h1 style="font-weight:normal;font-size:28px;color:#1f1f1f;margin:0 0 16px">Zahtjev za brisanje računa</h1><p>Korisnik <strong>${esc(user.email)}</strong> zatražio je brisanje svog računa.</p><p><a href="${APP_URL}/admin/postavke?sekcija=brisanje" style="color:#B14625">Otvori zahtjeve u adminu</a></p>`)) : false;
    return json({ success: true, emailSent });
  } catch (e) { console.error("request-account-deletion", e instanceof Error ? e.message : e); return json({ success: false, reason: "request_failed" }, 500); }
});
