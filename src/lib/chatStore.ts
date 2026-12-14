import { supabase } from "@/integrations/supabase/client";
import { CHAT_BUCKET, attachmentPath, validateAttachment, validateMessage, type ChatMessage, type ChatRole } from "./chat";

/** Finds or opens the conversation of a project (clients: own finalized project; staff: any project with a linked client). */
export async function getOrCreateConversation(projectId: string): Promise<string> {
  const { data, error } = await supabase.rpc("chat_get_or_create_conversation", { _project_id: projectId });
  if (error || !data) throw new Error(error?.message || "Razgovor nije moguće otvoriti.");
  return data;
}

export async function getSignedAttachmentUrl(path: string, downloadName?: string): Promise<string | null> {
  const { data } = await supabase.storage.from(CHAT_BUCKET).createSignedUrl(path, 3600, downloadName ? { download: downloadName } : undefined);
  return data?.signedUrl ?? null;
}

export async function markConversationRead(conversationId: string) {
  await supabase.rpc("mark_conversation_read", { _conversation_id: conversationId });
}

async function uploadAttachment(conversationId: string, file: File, onProgress: (n: number) => void) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Prijavite se ponovno.");
  const path = attachmentPath(conversationId, file.name);
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/${CHAT_BUCKET}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("apikey", import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.timeout = 180000;
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.min(95, Math.round((e.loaded / e.total) * 95))); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Prilog nije moguće pohraniti.")));
    xhr.onerror = xhr.ontimeout = () => reject(new Error("Prijenos nije uspio. Pokušajte ponovno."));
    xhr.send(file);
  });
  return path;
}

export async function sendMessage(input: {
  conversationId: string; senderId: string; senderRole: ChatRole; content: string;
  replyToId?: string | null; file?: File | null; onProgress?: (n: number) => void;
}): Promise<ChatMessage> {
  const invalid = validateMessage(input.content, !!input.file) || (input.file ? validateAttachment(input.file) : null);
  if (invalid) throw new Error(invalid);
  const path = input.file ? await uploadAttachment(input.conversationId, input.file, input.onProgress ?? (() => {})) : null;
  const { data, error } = await supabase.from("chat_messages").insert({
    conversation_id: input.conversationId, sender_id: input.senderId, sender_role: input.senderRole,
    content: input.content.trim() || null, reply_to_id: input.replyToId ?? null,
    attachment_path: path, attachment_name: input.file?.name ?? null,
    attachment_size_bytes: input.file?.size ?? null, attachment_type: input.file?.type ?? null,
  }).select("*").single();
  if (error || !data) {
    // Staff may remove the orphan; for clients the delete is refused and the file stays unreferenced.
    if (path) await supabase.storage.from(CHAT_BUCKET).remove([path]);
    throw new Error("Poruka nije poslana. Pokušajte ponovno.");
  }
  input.onProgress?.(100);
  void markConversationRead(input.conversationId);
  return data;
}
