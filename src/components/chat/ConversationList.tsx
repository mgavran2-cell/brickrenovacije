import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/lib/adminFormat";
import { filterConversations, formatListTime, type Conversation } from "@/lib/chat";

export type EnrichedConversation = Conversation & {
  otherPartyName: string;
  subtitle?: string | null;
  phone?: string | null;
  unreadCount: number;
  status?: "online" | "offline";
};

interface ConversationListProps {
  conversations: EnrichedConversation[];
  activeConversationId: string | null;
  onSelect: (id: string) => void;
}

const ConversationList = ({ conversations, activeConversationId, onSelect }: ConversationListProps) => {
  const [query, setQuery] = useState("");
  const shown = filterConversations(conversations, query);
  return (
    <div className="flex flex-col h-full font-dashboard">
      <div className="p-5 border-b border-dash-border">
        <h1 className="text-3xl font-serif font-normal mb-4">Poruke</h1>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-dash-subtle" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Pretraži razgovore" aria-label="Pretraži razgovore"
            className="w-full bg-dash-card border border-dash-border rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
      </div>
      <ul className="flex-1 overflow-y-auto">
        {shown.length === 0 && <li className="p-6 text-sm text-dash-subtle text-center">Nema razgovora za traženi pojam.</li>}
        {shown.map(c => (
          <li key={c.id}>
            <button type="button" onClick={() => onSelect(c.id)} aria-current={c.id === activeConversationId}
              className={cn("w-full text-left flex gap-3 px-5 py-4 border-b border-dash-soft transition-colors", c.id === activeConversationId ? "bg-dash-active" : "hover:bg-dash-hover/60")}>
              <div className="relative shrink-0">
                <div className="w-11 h-11 rounded-full bg-dash-card border border-dash-border flex items-center justify-center text-sm font-medium text-dash-muted">{initialsOf(c.otherPartyName)}</div>
                {c.status && <span className={cn("absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-dash-bg", c.status === "online" ? "bg-emerald-500" : "bg-dash-faint")} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={cn("truncate", c.unreadCount ? "font-semibold" : "font-medium")}>{c.otherPartyName}</p>
                  <span className="text-xs text-dash-subtle shrink-0">{formatListTime(c.last_message_at)}</span>
                </div>
                {c.subtitle && <p className="text-xs text-dash-subtle truncate">{c.subtitle}</p>}
                <div className="flex items-center gap-2 mt-1">
                  <p className={cn("text-sm truncate flex-1", c.unreadCount ? "text-dash-ink" : "text-dash-muted")}>{c.last_message_preview || "Još nema poruka"}</p>
                  {c.unreadCount > 0 && <span className="bg-primary text-primary-foreground text-xs rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center shrink-0" aria-label={`${c.unreadCount} nepročitanih`}>{c.unreadCount}</span>}
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ConversationList;
