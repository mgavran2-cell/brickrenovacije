import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import ChatWindow from "@/components/chat/ChatWindow";
import EmptyState from "@/components/EmptyState";
import PageSkeleton from "@/components/skeletons/PageSkeleton";
import { initialsOf } from "@/lib/adminFormat";
import { getOrCreateConversation } from "@/lib/chatStore";

const COMPANY_PHONE = "+385998358317";

const DashboardPoruke = () => {
  const { session, loading: authLoading } = useAuth();
  const uid = session?.user.id;
  const { data, isLoading, isError } = useQuery({
    queryKey: ["client-chat", uid],
    enabled: !!uid,
    queryFn: async () => {
      const project = await supabase.from("projects").select("id, title").eq("client_id", uid!).eq("is_draft", false).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (project.error) throw project.error;
      if (!project.data) return null;
      const conversationId = await getOrCreateConversation(project.data.id);
      const manager = await supabase.rpc("chat_manager_name", { _conversation_id: conversationId });
      return { conversationId, managerName: manager.data || "Brick tim", projectTitle: project.data.title };
    },
  });

  if (authLoading || isLoading) return <PageSkeleton />;
  if (isError) return <div className="p-6 md:p-10 max-w-3xl"><EmptyState icon={MessageSquare} title="Učitavanje nije uspjelo" description="Razgovor nije moguće otvoriti. Osvježite stranicu." /></div>;
  if (!data || !uid) return (
    <div className="p-6 md:p-10 max-w-3xl">
      <h1 className="text-5xl font-serif font-normal mb-8">Poruke</h1>
      <EmptyState icon={MessageSquare} title="Projekt uskoro" description="Chat se otvara čim Vam dodijelimo projekt." />
    </div>
  );
  return (
    <div className="h-[100dvh]">
      <ChatWindow
        conversationId={data.conversationId}
        currentUserId={uid}
        currentUserRole="client"
        otherPartyName={data.managerName}
        otherPartyInitials={initialsOf(data.managerName)}
        subtitle={`Voditelj projekta · ${data.projectTitle}`}
        phone={COMPANY_PHONE}
      />
    </div>
  );
};

export default DashboardPoruke;
