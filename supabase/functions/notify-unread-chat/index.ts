// Emails a short reminder for chat messages left unread for 30+ minutes, at most once per unread
// message and never more often than every 12 hours per conversation and side.
// Runs on a schedule (managed cron secret) or when a staff member starts it by hand.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { APP_URL, emailShell, esc, sendEmail } from "../_shared/email.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const UNREAD_AFTER_MS = 30 * 60 * 1000, QUIET_MS = 12 * 60 * 60 * 1000, LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ success: false }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    if (authenticateCronRequest(req)) {
      const authorization = req.headers.get("Authorization");
      if (!authorization) return json({ success: false }, 401);
      const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authorization } } });
      const { data: { user } } = await client.auth.getUser();
      if (!user) return json({ success: false }, 401);
      const [a, m] = await Promise.all([client.rpc("has_role", { _user_id: user.id, _role: "admin" }), client.rpc("has_role", { _user_id: user.id, _role: "moderator" })]);
      if (a.data !== true && m.data !== true) return json({ success: false }, 403);
    }
    if (!Deno.env.get("RESEND_API_KEY")) return json({ success: true, checked: 0, sent: 0, reason: "missing_email_configuration" });

    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const now = Date.now();
    const { data: convs, error } = await db.from("chat_conversations")
      .select("id,project_id,client_id,last_message_at,last_client_notified_at,last_staff_notified_at")
      .lte("last_message_at", new Date(now - UNREAD_AFTER_MS).toISOString()).gte("last_message_at", new Date(now - LOOKBACK_MS).toISOString())
      .order("last_message_at").limit(200);
    if (error) throw error;
    const emailWanted = async (userId: string) => {
      const { data } = await db.from("user_notification_preferences").select("email_new_message").eq("user_id", userId).maybeSingle();
      return data?.email_new_message !== false;
    };
    const emailOf = async (userId: string | null) => userId ? (await db.from("profiles").select("email").eq("id", userId).maybeSingle()).data?.email ?? null : null;

    let sent = 0, skipped = 0;
    for (const c of convs ?? []) {
      const { data: msg } = await db.from("chat_messages").select("sender_role,sender_name,created_at").eq("conversation_id", c.id).is("deleted_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!msg) continue;
      const at = Date.parse(msg.created_at);
      if (now - at < UNREAD_AFTER_MS) continue;
      const toClient = msg.sender_role === "staff";
      const notified = toClient ? c.last_client_notified_at : c.last_staff_notified_at;
      if (notified && (Date.parse(notified) >= at || now - Date.parse(notified) < QUIET_MS)) continue;
      const { data: reads } = await db.from("conversation_reads").select("user_id,last_read_at").eq("conversation_id", c.id);
      if ((reads ?? []).some(r => (toClient ? r.user_id === c.client_id : r.user_id !== c.client_id) && Date.parse(r.last_read_at) >= at)) continue;

      let to: string | null = null;
      if (toClient) { if (await emailWanted(c.client_id)) to = await emailOf(c.client_id); }
      else {
        const { data: p } = await db.from("projects").select("project_manager_id").eq("id", c.project_id).maybeSingle();
        const pm = p?.project_manager_id as string | null;
        if (pm) { if (await emailWanted(pm)) to = await emailOf(pm); }
        else to = Deno.env.get("NOTIFICATION_EMAIL") ?? null;
      }
      let delivered = false;
      if (to) {
        const link = `${APP_URL}${toClient ? "/dashboard/poruke" : `/admin/poruke?project=${c.project_id}`}`;
        delivered = await sendEmail(to, `Imate novu poruku od ${msg.sender_name}`, emailShell("PORUKA", `<h1 style="font-weight:normal;font-size:28px;color:#1f1f1f;margin:0 0 16px">Imate novu poruku od ${esc(msg.sender_name)}</h1><p>U razgovoru Vas čeka nepročitana poruka.</p><p style="text-align:center;margin:32px 0"><a href="${link}" style="background:#B14625;color:#fff;text-decoration:none;padding:14px 28px;border-radius:8px">Otvori poruke</a></p><p style="font-size:14px;color:#888">Ove obavijesti možete isključiti u Postavkama.</p>`));
      }
      // Record the attempt unless delivery itself failed, so an opted-out recipient is not re-checked every run.
      if (delivered || !to) await db.from("chat_conversations").update(toClient ? { last_client_notified_at: new Date().toISOString() } : { last_staff_notified_at: new Date().toISOString() }).eq("id", c.id);
      if (delivered) sent++; else skipped++;
    }
    return json({ success: true, checked: convs?.length ?? 0, sent, skipped });
  } catch (e) { console.error("notify-unread-chat", e instanceof Error ? e.message : e); return json({ success: false, reason: "request_failed" }, 500); }
});
