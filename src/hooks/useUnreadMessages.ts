import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const unreadKey = (userId: string | null | undefined) => ["chat-unread", userId ?? ""];

/** Unread chat messages for the signed-in user, per conversation and in total; refreshed live. */
export const useUnreadMessages = (userId: string | null | undefined) => {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: unreadKey(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("chat_unread_counts");
      if (error) throw error;
      const byConversation: Record<string, number> = {};
      for (const row of data ?? []) byConversation[row.conversation_id] = Number(row.unread_count);
      return byConversation;
    },
  });

  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => void queryClient.invalidateQueries({ queryKey: unreadKey(userId) }), 250); };
    const channel = supabase
      .channel(`chat-unread-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_reads", filter: `user_id=eq.${userId}` }, refresh)
      .subscribe();
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [userId, queryClient]);

  const byConversation = data ?? {};
  return { byConversation, total: Object.values(byConversation).reduce((a, b) => a + b, 0) };
};
