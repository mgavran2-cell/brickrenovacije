import type { Tables } from "@/integrations/supabase/types";

export type Conversation = Tables<"chat_conversations">;
export type ChatMessage = Tables<"chat_messages">;
export type ConversationRead = Tables<"conversation_reads">;
export type ChatRole = "client" | "staff";

export const CHAT_BUCKET = "chat-attachments";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_MESSAGE_LENGTH = 4000;
export const ATTACHMENT_ACCEPT = "image/*,application/pdf";

const WEEKDAYS = ["Nedjelja", "Ponedjeljak", "Utorak", "Srijeda", "Četvrtak", "Petak", "Subota"];
const WEEKDAYS_SHORT = ["Ned", "Pon", "Uto", "Sri", "Čet", "Pet", "Sub"];
const MONTHS = ["siječnja", "veljače", "ožujka", "travnja", "svibnja", "lipnja", "srpnja", "kolovoza", "rujna", "listopada", "studenoga", "prosinca"];

export const isImageType = (type: string | null | undefined) => !!type && type.startsWith("image/");

/** Only images and PDFs, up to 10 MB. Returns an error text or null. */
export const validateAttachment = (file: { type: string; size: number }): string | null => {
  if (!isImageType(file.type) && file.type !== "application/pdf") return "Dopušteni su samo slike i PDF dokumenti.";
  if (file.size > MAX_ATTACHMENT_BYTES) return "Datoteka je veća od 10 MB.";
  if (file.size <= 0) return "Datoteka je prazna.";
  return null;
};

/** A message needs text or an attachment; text is capped. Returns an error text or null. */
export const validateMessage = (content: string, hasAttachment: boolean): string | null => {
  const text = content.trim();
  if (!text && !hasAttachment) return "Upišite poruku ili dodajte prilog.";
  if (text.length > MAX_MESSAGE_LENGTH) return `Poruka može imati najviše ${MAX_MESSAGE_LENGTH} znakova.`;
  return null;
};

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Whole calendar days between the message and now (0 = today). */
export const daysAgo = (iso: string, now = new Date()) => Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86400000);
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const formatClock = (iso: string) => clock(new Date(iso));

/** "danas 14:30" / "jučer 14:30" / "15. 10. 14:30" */
export const formatMessageTime = (iso: string, now = new Date()) => {
  const d = new Date(iso); const days = daysAgo(iso, now);
  if (days <= 0) return `danas ${clock(d)}`;
  if (days === 1) return `jučer ${clock(d)}`;
  return `${d.getDate()}. ${d.getMonth() + 1}. ${clock(d)}`;
};

/** Conversation list time: "10:41" / "Jučer" / "Pon" / "15. 10." */
export const formatListTime = (iso: string, now = new Date()) => {
  const d = new Date(iso); const days = daysAgo(iso, now);
  if (days <= 0) return clock(d);
  if (days === 1) return "Jučer";
  if (days < 7) return WEEKDAYS_SHORT[d.getDay()];
  return `${d.getDate()}. ${d.getMonth() + 1}.`;
};

/** Date separator: "Danas" / "Jučer" / weekday within the last week / "15. listopada" (year added when it differs). */
export const dateLabel = (iso: string, now = new Date()) => {
  const d = new Date(iso); const days = daysAgo(iso, now);
  if (days <= 0) return "Danas";
  if (days === 1) return "Jučer";
  if (days < 7) return WEEKDAYS[d.getDay()];
  return `${d.getDate()}. ${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}.`}`;
};

export const groupMessagesByDate = <T extends { created_at: string }>(messages: T[], now = new Date()) => {
  const groups: { date: string; label: string; messages: T[] }[] = [];
  for (const m of messages) {
    const key = dayKey(new Date(m.created_at));
    const last = groups[groups.length - 1];
    if (last?.date === key) last.messages.push(m);
    else groups.push({ date: key, label: dateLabel(m.created_at, now), messages: [m] });
  }
  return groups;
};

/** First message of a run: different sender than the previous one, or more than 5 minutes later. */
export const startsSeries = (prev: Pick<ChatMessage, "sender_id" | "created_at"> | undefined, m: Pick<ChatMessage, "sender_id" | "created_at">) =>
  !prev || prev.sender_id !== m.sender_id || new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60000;

/** Storage path: attachments live in the folder of their conversation. */
export const attachmentPath = (conversationId: string, fileName: string, id: string = crypto.randomUUID()) => {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const raw = dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
  const ext = /^[a-z0-9]{1,8}$/.test(raw) ? raw : "";
  return `${conversationId}/${id}${ext ? `.${ext}` : ""}`;
};

export const formatBytes = (bytes: number | null | undefined) => {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
};

export const messageExcerpt = (m: Pick<ChatMessage, "content" | "attachment_name" | "deleted_at">, max = 90) => {
  if (m.deleted_at) return "Poruka obrisana";
  const text = m.content?.trim() || (m.attachment_name ? `Prilog: ${m.attachment_name}` : "");
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

/**
 * A message is read once the other side opened the conversation after it was sent.
 * The client's side is the conversation's client; everyone else reading is staff.
 */
export const isReadByOtherSide = (
  m: Pick<ChatMessage, "sender_role" | "created_at">,
  reads: Pick<ConversationRead, "user_id" | "last_read_at">[],
  clientId: string,
) => reads.some(r => (m.sender_role === "staff" ? r.user_id === clientId : r.user_id !== clientId) && r.last_read_at >= m.created_at);

/** Messages from the other side that arrived after my last read. */
export const countUnread = (messages: Pick<ChatMessage, "sender_role" | "created_at" | "deleted_at">[], myRole: ChatRole, lastReadAt: string | null | undefined) =>
  messages.filter(m => !m.deleted_at && m.sender_role !== myRole && (!lastReadAt || m.created_at > lastReadAt)).length;

export const filterConversations = <T extends { otherPartyName: string; subtitle?: string | null; last_message_preview: string | null }>(list: T[], query: string) => {
  const q = query.trim().toLocaleLowerCase("hr");
  if (!q) return list;
  return list.filter(c => [c.otherPartyName, c.subtitle, c.last_message_preview].some(v => v?.toLocaleLowerCase("hr").includes(q)));
};
