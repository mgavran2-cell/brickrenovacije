import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { ArrowDown, ArrowLeft, Check, CheckCheck, FileText, Loader2, Mic, Paperclip, Phone, Send, Smile, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast-notifications";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import ListSkeleton from "@/components/skeletons/ListSkeleton";
import { initialsOf } from "@/lib/adminFormat";
import {
  ATTACHMENT_ACCEPT, MAX_MESSAGE_LENGTH, countUnread, formatBytes, formatClock, groupMessagesByDate, isImageType,
  isReadByOtherSide, messageExcerpt, startsSeries, validateAttachment, validateMessage,
  type ChatMessage, type ChatRole,
} from "@/lib/chat";
import { getSignedAttachmentUrl, markConversationRead, sendMessage } from "@/lib/chatStore";
import { unreadKey } from "@/hooks/useUnreadMessages";

const EmojiPicker = lazy(() => import("emoji-picker-react"));

export interface ChatWindowProps {
  conversationId: string;
  currentUserId: string;
  currentUserRole: ChatRole;
  otherPartyName: string;
  otherPartyInitials: string;
  /** Overrides the live status taken from presence. */
  otherPartyStatus?: "online" | "offline" | "away";
  subtitle?: string | null;
  phone?: string | null;
  onBack?: () => void;
}

const STATUS_LABEL = { online: "Na mreži", offline: "Offline", away: "Odsutan" } as const;

const Attachment = ({ m, mine }: { m: ChatMessage; mine: boolean }) => {
  const image = isImageType(m.attachment_type);
  const [open, setOpen] = useState(false);
  const { data: url } = useQuery({
    queryKey: ["chat-attachment", m.attachment_path],
    queryFn: () => getSignedAttachmentUrl(m.attachment_path!),
    enabled: image && !!m.attachment_path,
    staleTime: 50 * 60000,
  });
  const download = async () => {
    const signed = await getSignedAttachmentUrl(m.attachment_path!, m.attachment_name ?? "datoteka");
    if (!signed) { toast.error("Preuzimanje nije uspjelo", "Pokušajte ponovno."); return; }
    window.open(signed, "_blank", "noopener");
  };
  if (image) return (
    <>
      <button type="button" onClick={() => url && setOpen(true)} aria-label={`Otvori sliku ${m.attachment_name ?? ""}`} className="block w-[min(300px,60vw)] h-48 rounded-xl overflow-hidden bg-dash-active mb-1">
        {url && <img src={url} alt={m.attachment_name ?? "Prilog"} className="w-full h-full object-cover" />}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl p-2 bg-dash-card">
          <DialogTitle className="sr-only">{m.attachment_name ?? "Prilog"}</DialogTitle>
          {url && <img src={url} alt={m.attachment_name ?? "Prilog"} className="max-h-[85vh] w-full object-contain rounded-lg" />}
        </DialogContent>
      </Dialog>
    </>
  );
  return (
    <div className="flex items-center gap-3 min-w-0 mb-1">
      <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center shrink-0", mine ? "bg-dash-card/15" : "bg-dash-active")}><FileText className="w-5 h-5" /></div>
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{m.attachment_name}</p>
        <p className="text-xs opacity-70">{formatBytes(m.attachment_size_bytes)}{" · "}
          <button type="button" onClick={() => void download()} className="underline underline-offset-2">Preuzmi</button>
        </p>
      </div>
    </div>
  );
};

const ChatWindow = ({ conversationId, currentUserId, currentUserRole, otherPartyName, otherPartyInitials, otherPartyStatus, subtitle, phone, onBack }: ChatWindowProps) => {
  const queryClient = useQueryClient();
  const messagesKey = useMemo(() => ["chat-messages", conversationId], [conversationId]);
  const readsKey = useMemo(() => ["chat-reads", conversationId], [conversationId]);

  const { data: messages = [], isLoading, isError } = useQuery({
    queryKey: messagesKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("chat_messages").select("*").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      return (data ?? []).reverse();
    },
  });
  const { data: readState } = useQuery({
    queryKey: readsKey,
    queryFn: async () => {
      const [conv, reads] = await Promise.all([
        supabase.from("chat_conversations").select("client_id").eq("id", conversationId).maybeSingle(),
        supabase.from("conversation_reads").select("user_id, last_read_at").eq("conversation_id", conversationId),
      ]);
      if (conv.error) throw conv.error;
      if (reads.error) throw reads.error;
      return { clientId: conv.data?.client_id ?? "", reads: reads.data ?? [] };
    },
  });
  const reads = readState?.reads ?? [];
  const clientId = readState?.clientId ?? "";

  // Live: new messages and read receipts of this conversation
  useEffect(() => {
    const channel = supabase
      .channel(`chat-${conversationId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${conversationId}` }, () => void queryClient.invalidateQueries({ queryKey: messagesKey }))
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_reads", filter: `conversation_id=eq.${conversationId}` }, () => void queryClient.invalidateQueries({ queryKey: readsKey }))
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [conversationId, queryClient, messagesKey, readsKey]);

  // Presence: who has this conversation open and who is typing
  const presenceRef = useRef<RealtimeChannel | null>(null);
  const typingRef = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>();
  const [other, setOther] = useState({ online: false, typing: false });
  useEffect(() => {
    const channel = supabase.channel(`chat-presence-${conversationId}`, { config: { presence: { key: currentUserId } } });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ role: ChatRole; typing: boolean }>();
        const others = Object.entries(state).filter(([key]) => key !== currentUserId).flatMap(([, v]) => v).filter(p => p.role !== currentUserRole);
        setOther({ online: others.length > 0, typing: others.some(p => p.typing) });
      })
      .subscribe(status => { if (status === "SUBSCRIBED") void channel.track({ role: currentUserRole, typing: false }); });
    presenceRef.current = channel;
    return () => { presenceRef.current = null; typingRef.current = false; clearTimeout(typingTimer.current); void supabase.removeChannel(channel); };
  }, [conversationId, currentUserId, currentUserRole]);
  const setTyping = (value: boolean) => {
    if (typingRef.current === value) return;
    typingRef.current = value;
    void presenceRef.current?.track({ role: currentUserRole, typing: value });
  };

  // Scrolling: follow new messages only when the reader is already at the bottom
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const [hasNew, setHasNew] = useState(false);
  const lastSeenId = useRef<string | null>(null);
  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => { bottomRef.current?.scrollIntoView({ behavior, block: "end" }); setHasNew(false); };
  useEffect(() => {
    if (!bottomRef.current || !scrollRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      atBottomRef.current = entry.isIntersecting; setAtBottom(entry.isIntersecting);
      if (entry.isIntersecting) setHasNew(false);
    }, { root: scrollRef.current, rootMargin: "0px 0px 80px 0px" });
    observer.observe(bottomRef.current);
    return () => observer.disconnect();
  }, [isLoading]);
  const last = messages[messages.length - 1];
  useLayoutEffect(() => {
    if (!last || last.id === lastSeenId.current) return;
    const first = lastSeenId.current === null;
    lastSeenId.current = last.id;
    if (first || atBottomRef.current || last.sender_id === currentUserId) scrollToBottom(first ? "auto" : "smooth");
    else setHasNew(true);
  }, [last, currentUserId]);
  useLayoutEffect(() => { if (other.typing && atBottomRef.current) scrollToBottom(); }, [other.typing]);

  // Read receipt: a second after the newest message is on screen
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  const myRead = reads.find(r => r.user_id === currentUserId)?.last_read_at;
  const unread = readState ? countUnread(messages, currentUserRole, myRead) : 0;
  useEffect(() => {
    if (!atBottom || !visible || !unread) return;
    const timer = setTimeout(() => {
      void markConversationRead(conversationId).then(() => {
        void queryClient.invalidateQueries({ queryKey: readsKey });
        void queryClient.invalidateQueries({ queryKey: unreadKey(currentUserId) });
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [atBottom, visible, unread, last?.id, conversationId, currentUserId, queryClient, readsKey]);

  // Composer
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const el = inputRef.current; if (!el) return;
    el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);
  useEffect(() => {
    if (!file || !isImageType(file.type)) { setPreview(null); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pickFile = (picked: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!picked) return;
    const invalid = validateAttachment(picked);
    if (invalid) { toast.error("Prilog nije dodan", invalid); return; }
    setFile(picked);
  };
  const submit = async () => {
    if (sending) return;
    if (!text.trim() && !file) return;
    const invalid = validateMessage(text, !!file);
    if (invalid) { toast.error("Poruka nije poslana", invalid); return; }
    setSending(true); setProgress(0);
    try {
      const sent = await sendMessage({ conversationId, senderId: currentUserId, senderRole: currentUserRole, content: text, replyToId: replyTo?.id, file, onProgress: setProgress });
      queryClient.setQueryData<ChatMessage[]>(messagesKey, old => (old && !old.some(m => m.id === sent.id) ? [...old, sent] : old));
      setText(""); setReplyTo(null); setFile(null);
      clearTimeout(typingTimer.current); setTyping(false);
    } catch (e) {
      toast.error("Poruka nije poslana", e instanceof Error ? e.message : "Pokušajte ponovno.");
    } finally { setSending(false); inputRef.current?.focus(); }
  };
  const onType = (value: string) => {
    setText(value);
    setTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 3000);
  };

  const byId = useMemo(() => new Map(messages.map(m => [m.id, m])), [messages]);
  const groups = useMemo(() => groupMessagesByDate(messages), [messages]);
  const status = otherPartyStatus ?? (other.online ? "online" : "offline");

  return (
    <section className="flex flex-col h-full w-full min-w-0 bg-dash-bg font-dashboard" aria-label={`Razgovor: ${otherPartyName}`}>
      <header className="flex items-center gap-3 px-4 md:px-6 py-4 border-b border-dash-border bg-dash-card">
        {onBack && <button type="button" onClick={onBack} aria-label="Natrag na razgovore" className="md:hidden p-2 -ml-2 rounded-lg hover:bg-dash-hover"><ArrowLeft className="w-5 h-5" /></button>}
        <div className="relative shrink-0">
          <div className="w-10 h-10 rounded-full bg-dash-active flex items-center justify-center text-sm font-medium text-dash-muted">{otherPartyInitials}</div>
          <span className={cn("absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-dash-card", status === "online" ? "bg-emerald-500" : status === "away" ? "bg-amber-400" : "bg-dash-faint")} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-xl font-normal leading-tight truncate">{otherPartyName}</h2>
          <p className="text-xs text-dash-subtle truncate">{STATUS_LABEL[status]}{subtitle ? ` · ${subtitle}` : ""}</p>
        </div>
        {phone && <a href={`tel:${phone.replace(/\s+/g, "")}`} aria-label={`Nazovi ${otherPartyName}`} className="p-2.5 rounded-full border border-dash-border hover:bg-dash-hover"><Phone className="w-4 h-4" /></a>}
      </header>

      <div className="relative flex-1 min-h-0">
        <div ref={scrollRef} className="h-full overflow-y-auto px-4 md:px-6 py-4">
          {isLoading ? <ListSkeleton /> : isError ? (
            <p className="text-center text-dash-subtle py-10">Poruke nije moguće učitati. Osvježite stranicu.</p>
          ) : messages.length === 0 ? (
            <p className="text-center text-dash-subtle py-10">Još nema poruka. Napišite prvu.</p>
          ) : groups.map(group => (
            <div key={group.date}>
              <div className="flex items-center gap-3 my-5" role="separator">
                <span className="h-px flex-1 bg-dash-border" /><span className="text-xs text-dash-subtle">{group.label}</span><span className="h-px flex-1 bg-dash-border" />
              </div>
              {group.messages.map((m, i) => {
                const mine = m.sender_role === currentUserRole;
                const first = startsSeries(group.messages[i - 1], m);
                const reply = m.reply_to_id ? byId.get(m.reply_to_id) : undefined;
                const deleted = !!m.deleted_at;
                return (
                  <div key={m.id} data-testid="chat-message" className={cn("flex flex-col", mine ? "items-end" : "items-start", first ? "mt-4" : "mt-1.5")}>
                    {first && m.sender_id !== currentUserId && (
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="w-6 h-6 rounded-full bg-dash-active flex items-center justify-center text-[10px] font-medium text-dash-muted">{initialsOf(m.sender_name)}</span>
                        <span className="text-xs font-medium text-dash-muted">{m.sender_name}</span>
                      </div>
                    )}
                    <div className="max-w-[85%] md:max-w-[70%] min-w-0">
                      <div className={cn("rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed", mine ? "bg-dash-ink text-dash-card" : "bg-dash-card text-dash-ink border border-dash-border")}>
                        {m.reply_to_id && !deleted && (
                          <div className={cn("rounded-lg px-3 py-2 mb-2 text-xs border-l-2", mine ? "bg-dash-card/10 border-dash-card/50" : "bg-dash-active border-dash-faint")}>
                            <p className="font-medium">{reply?.sender_name ?? "Ranija poruka"}</p>
                            <p className="opacity-80 break-words">{reply ? messageExcerpt(reply) : "Poruka nije učitana"}</p>
                          </div>
                        )}
                        {deleted ? <p className="italic opacity-70">[Poruka obrisana]</p> : (
                          <>
                            {m.attachment_path && <Attachment m={m} mine={mine} />}
                            {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                          </>
                        )}
                      </div>
                      <div className={cn("flex items-center gap-2 mt-1 text-[11px] text-dash-subtle", mine && "justify-end")}>
                        <span>{formatClock(m.created_at)}</span>
                        {!deleted && <button type="button" onClick={() => { setReplyTo(m); inputRef.current?.focus(); }} className="hover:text-dash-ink">Odgovori</button>}
                        {mine && (isReadByOtherSide(m, reads, clientId)
                          ? <CheckCheck className="w-3.5 h-3.5 text-sky-600" aria-label="Pročitano" />
                          : <Check className="w-3.5 h-3.5" aria-label="Poslano" />)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          {other.typing && (
            <div className="flex items-center gap-2 mt-4 text-sm text-dash-subtle" role="status">
              <span>{otherPartyName} piše</span>
              <span className="flex gap-1" aria-hidden>
                {[0, 150, 300].map(d => <span key={d} className="w-1.5 h-1.5 rounded-full bg-dash-faint animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
              </span>
            </div>
          )}
          <div ref={bottomRef} className="h-px" />
        </div>
        {hasNew && (
          <button type="button" onClick={() => scrollToBottom()} className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-primary text-primary-foreground text-sm px-4 py-2 shadow-lg">
            <ArrowDown className="w-4 h-4" />Nova poruka
          </button>
        )}
      </div>

      <footer className="border-t border-dash-border bg-dash-card px-3 md:px-5 py-3">
        {replyTo && (
          <div className="flex items-start gap-3 mb-2 rounded-lg bg-dash-active px-3 py-2 text-xs">
            <div className="min-w-0 flex-1"><p className="font-medium">Odgovarate na: {replyTo.sender_name}</p><p className="text-dash-muted truncate">{messageExcerpt(replyTo)}</p></div>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Odustani od odgovora" className="p-1 rounded hover:bg-dash-hover"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}
        {file && (
          <div className="mb-2 rounded-lg bg-dash-active px-3 py-2">
            <div className="flex items-center gap-3">
              {preview ? <img src={preview} alt="" className="w-10 h-10 rounded object-cover" /> : <FileText className="w-5 h-5 text-dash-muted shrink-0" />}
              <div className="min-w-0 flex-1 text-xs"><p className="font-medium truncate">{file.name}</p><p className="text-dash-subtle">{formatBytes(file.size)}</p></div>
              {!sending && <button type="button" onClick={() => setFile(null)} aria-label="Ukloni prilog" className="p-1 rounded hover:bg-dash-hover"><X className="w-3.5 h-3.5" /></button>}
            </div>
            {sending && <div className="mt-2 h-1 rounded-full bg-dash-border overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Prijenos priloga"><div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div>}
          </div>
        )}
        <div className="flex items-end gap-1">
          <input ref={fileRef} type="file" accept={ATTACHMENT_ACCEPT} className="hidden" onChange={e => pickFile(e.target.files?.[0])} data-testid="chat-file-input" />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={sending} aria-label="Dodaj prilog" className="p-2.5 rounded-full text-dash-muted hover:bg-dash-hover disabled:opacity-50"><Paperclip className="w-5 h-5" /></button>
          <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
            <PopoverTrigger asChild><button type="button" aria-label="Emoji" className="p-2.5 rounded-full text-dash-muted hover:bg-dash-hover"><Smile className="w-5 h-5" /></button></PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-auto p-0 border-0">
              <Suspense fallback={<div className="w-[320px] h-[380px] flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin text-dash-subtle" /></div>}>
                <EmojiPicker width={320} height={380} lazyLoadEmojis searchPlaceholder="Pretraži" previewConfig={{ showPreview: false }}
                  onEmojiClick={e => { setText(t => (t + e.emoji).slice(0, MAX_MESSAGE_LENGTH)); setEmojiOpen(false); inputRef.current?.focus(); }} />
              </Suspense>
            </PopoverContent>
          </Popover>
          <textarea
            ref={inputRef} rows={1} value={text} maxLength={MAX_MESSAGE_LENGTH} aria-label="Poruka" placeholder="Napišite poruku…"
            onChange={e => onType(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }}
            className="flex-1 min-w-0 resize-none bg-dash-bg border border-dash-border rounded-2xl px-4 py-2.5 text-[15px] leading-6 focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button type="button" disabled aria-label="Glasovna poruka (uskoro)" title="Glasovne poruke stižu uskoro" className="hidden sm:block p-2.5 rounded-full text-dash-faint cursor-not-allowed"><Mic className="w-5 h-5" /></button>
          <button type="button" onClick={() => void submit()} disabled={sending || (!text.trim() && !file)} aria-label="Pošalji" className="p-2.5 rounded-full bg-primary text-primary-foreground disabled:opacity-40">
            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>
      </footer>
    </section>
  );
};

export default ChatWindow;
