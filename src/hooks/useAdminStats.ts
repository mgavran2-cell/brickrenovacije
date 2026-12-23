import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface AdminStats {
  projects_total: number; projects_by_status: { status: string; count: number }[];
  revenue_this_month: number; revenue_last_month: number; revenue_this_year: number; revenue_by_month: { month: string; total: number }[];
  requests_total: number; requests_converted: number; avg_project_value: number | null; avg_duration_days: number | null; top_scope: string | null;
  active_projects: number; photos_count: number; photos_bytes: number; documents_count: number; documents_bytes: number; emails_this_month: number;
}
/** Totals for analytics and usage, summed in the database over all rows (staff only). */
export const useAdminStats = () => useQuery({
  queryKey: ["admin-stats"], staleTime: 60_000,
  queryFn: async () => { const { data, error } = await supabase.rpc("admin_stats"); if (error) throw error; return data as unknown as AdminStats; },
});
