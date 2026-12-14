import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import type { EnrichedConversation } from "@/components/chat/ConversationList";

const KEY = ["chat-conversations"];

/** All conversations for staff, newest first, with client name, project and unread count; refreshed live. */
export const useStaffConversations = (userId: string | null | undefined) => {
  const queryClient = useQueryClient();
  const { byConversation } = useUnreadMessages(userId);
  const query = useQuery({
    queryKey: KEY,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_conversations")
        .select("*, projects(title, client_name, client_phone, neighborhood, city)")
        .order("last_message_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`chat-conversations-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_conversations" }, () => void queryClient.invalidateQueries({ queryKey: KEY }))
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, queryClient]);

  const conversations: EnrichedConversation[] = (query.data ?? []).map(({ projects: p, ...c }) => ({
    ...c,
    otherPartyName: p?.client_name || "Klijent",
    subtitle: [p?.title, p?.neighborhood || p?.city].filter(Boolean).join(" · ") || null,
    phone: p?.client_phone ?? null,
    unreadCount: byConversation[c.id] ?? 0,
  }));
  return { conversations, loading: query.isLoading, error: query.isError, refresh: () => queryClient.invalidateQueries({ queryKey: KEY }) };
};
