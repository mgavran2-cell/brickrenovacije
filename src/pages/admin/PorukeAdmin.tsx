import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useStaffConversations } from "@/hooks/useStaffConversations";
import ConversationList from "@/components/chat/ConversationList";
import ChatWindow from "@/components/chat/ChatWindow";
import EmptyState from "@/components/EmptyState";
import ListSkeleton from "@/components/skeletons/ListSkeleton";
import { toast } from "@/components/ui/toast-notifications";
import { initialsOf } from "@/lib/adminFormat";
import { getOrCreateConversation } from "@/lib/chatStore";

const PorukeAdmin = () => {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [params, setParams] = useSearchParams();
  const selected = params.get("conv");
  const projectId = params.get("project");
  const { conversations, loading, error, refresh } = useStaffConversations(uid);
  const opening = useRef<string | null>(null);

  // ?project=<id> opens (or starts) the conversation of that project
  useEffect(() => {
    if (!projectId || !uid || opening.current === projectId) return;
    opening.current = projectId;
    getOrCreateConversation(projectId)
      .then(async id => { await refresh(); setParams(prev => { const next = new URLSearchParams(prev); next.delete("project"); next.set("conv", id); return next; }, { replace: true }); })
      .catch(e => { toast.error("Razgovor nije otvoren", e instanceof Error ? e.message : undefined); setParams(prev => { const next = new URLSearchParams(prev); next.delete("project"); return next; }, { replace: true }); });
  }, [projectId, uid, refresh, setParams]);

  const select = (id: string | null) => setParams(prev => { const next = new URLSearchParams(prev); if (id) next.set("conv", id); else next.delete("conv"); return next; });
  const active = conversations.find(c => c.id === selected);

  if (loading || !uid) return <div className="p-6 md:p-10 max-w-3xl"><ListSkeleton /></div>;
  if (error) return <div className="p-6 md:p-10 max-w-3xl"><EmptyState icon={MessageSquare} title="Učitavanje nije uspjelo" description="Razgovore nije moguće učitati. Osvježite stranicu." /></div>;
  if (conversations.length === 0) return (
    <div className="p-6 md:p-10 max-w-3xl">
      <h1 className="text-5xl font-serif font-normal mb-8">Poruke</h1>
      <EmptyState icon={MessageSquare} title="Još nema razgovora" description="Razgovor nastaje kad klijent započne chat ili Vi otvorite razgovor iz kartice Poruke na projektu." />
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-69px)] md:h-screen bg-dash-bg">
      <aside className={cn("w-full md:w-[320px] shrink-0 md:border-r border-dash-border", active && "hidden md:block")}>
        <ConversationList conversations={conversations} activeConversationId={active?.id ?? null} onSelect={select} />
      </aside>
      <main className={cn("flex-1 min-w-0", active ? "flex" : "hidden md:flex items-center justify-center p-10")}>
        {active ? (
          <ChatWindow
            key={active.id}
            conversationId={active.id}
            currentUserId={uid}
            currentUserRole="staff"
            otherPartyName={active.otherPartyName}
            otherPartyInitials={initialsOf(active.otherPartyName)}
            subtitle={active.subtitle}
            phone={active.phone}
            onBack={() => select(null)}
          />
        ) : (
          <EmptyState icon={MessageSquare} title="Odaberite razgovor" description="Kliknite na klijenta u listi lijevo." />
        )}
      </main>
    </div>
  );
};

export default PorukeAdmin;
