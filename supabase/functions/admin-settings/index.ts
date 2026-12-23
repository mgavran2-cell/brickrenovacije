// Staff settings actions that need elevated access: integration status and team management.
// The caller's role is always checked with the caller's own session before the service client is used.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { APP_URL } from "../_shared/email.ts";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status") }),
  z.object({ action: z.literal("invite"), email: z.string().trim().toLowerCase().email().max(255), role: z.enum(["admin", "moderator"]) }),
  z.object({ action: z.literal("remove"), user_id: z.string().uuid() }),
]);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ success: false }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return json({ success: false, reason: "unauthorized" }, 401);
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authorization } } });
    const { data: { user } } = await client.auth.getUser();
    if (!user) return json({ success: false, reason: "unauthorized" }, 401);
    const [a, m] = await Promise.all([client.rpc("has_role", { _user_id: user.id, _role: "admin" }), client.rpc("has_role", { _user_id: user.id, _role: "moderator" })]);
    const isAdmin = a.data === true;
    if (!isAdmin && m.data !== true) return json({ success: false, reason: "forbidden" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ success: false, reason: "invalid_input", errors: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    if (body.action === "status") return json({ success: true, resend: !!Deno.env.get("RESEND_API_KEY"), notificationEmail: !!Deno.env.get("NOTIFICATION_EMAIL") });

    if (!isAdmin) return json({ success: false, reason: "forbidden" }, 403);
    const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

    if (body.action === "remove") {
      if (body.user_id === user.id) return json({ success: false, reason: "cannot_remove_self" }, 409);
      const { error } = await service.from("user_roles").delete().eq("user_id", body.user_id).in("role", ["admin", "moderator"]);
      if (error) return json({ success: false, reason: "update_failed" }, 500);
      return json({ success: true });
    }

    // invite
    let invited = false;
    const { data: existing } = await service.from("profiles").select("id").ilike("email", body.email.replace(/[\\%_]/g, c => `\\${c}`)).limit(1).maybeSingle();
    let targetId = existing?.id as string | undefined;
    if (!targetId) {
      const res = await service.auth.admin.inviteUserByEmail(body.email, { redirectTo: `${APP_URL}/admin/postavke?sekcija=lozinka&poziv=1` });
      if (res.error || !res.data.user) { console.warn("Invite failed", res.error?.status); return json({ success: false, reason: "invite_failed" }, 502); }
      targetId = res.data.user.id; invited = true;
    }
    if (targetId === user.id) return json({ success: false, reason: "cannot_change_self" }, 409);
    const cleared = await service.from("user_roles").delete().eq("user_id", targetId).in("role", ["admin", "moderator"]);
    if (cleared.error) return json({ success: false, reason: "update_failed" }, 500);
    const added = await service.from("user_roles").insert({ user_id: targetId, role: body.role });
    if (added.error) return json({ success: false, reason: "update_failed" }, 500);
    return json({ success: true, invited });
  } catch (e) { console.error("admin-settings", e instanceof Error ? e.message : e); return json({ success: false, reason: "request_failed" }, 500); }
});
