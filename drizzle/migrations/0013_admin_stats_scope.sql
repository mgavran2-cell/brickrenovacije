-- Most common renovation type ignores plain contact-form enquiries.
CREATE OR REPLACE FUNCTION public.admin_stats() RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Zagreb')::date;
  m0 date := date_trunc('month', today)::date;
  result jsonb;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  WITH accepted AS (
    SELECT o.total_amount, (COALESCE(d.signed_at, o.updated_at) AT TIME ZONE 'Europe/Zagreb')::date AS day
    FROM public.offers o LEFT JOIN public.project_documents d ON d.id = o.document_id
    WHERE o.status = 'prihvaceno'
  ), months AS (
    SELECT generate_series(m0 - interval '11 months', m0, interval '1 month')::date AS month
  )
  SELECT jsonb_build_object(
    'projects_total', (SELECT count(*) FROM public.projects WHERE NOT is_draft),
    'projects_by_status', COALESCE((SELECT jsonb_agg(jsonb_build_object('status', status, 'count', c) ORDER BY c DESC) FROM (SELECT status, count(*) c FROM public.projects WHERE NOT is_draft GROUP BY status) s), '[]'::jsonb),
    'revenue_this_month', COALESCE((SELECT sum(total_amount) FROM accepted WHERE day >= m0), 0),
    'revenue_last_month', COALESCE((SELECT sum(total_amount) FROM accepted WHERE day >= (m0 - interval '1 month')::date AND day < m0), 0),
    'revenue_this_year', COALESCE((SELECT sum(total_amount) FROM accepted WHERE day >= date_trunc('year', today)::date), 0),
    'revenue_by_month', (SELECT jsonb_agg(jsonb_build_object('month', to_char(mo.month, 'YYYY-MM'), 'total', COALESCE((SELECT sum(a.total_amount) FROM accepted a WHERE date_trunc('month', a.day)::date = mo.month), 0)) ORDER BY mo.month) FROM months mo),
    'requests_total', (SELECT count(*) FROM public.renovation_requests),
    'requests_converted', (SELECT count(*) FROM public.projects WHERE source_request_id IS NOT NULL AND NOT is_draft),
    'avg_project_value', (SELECT round(avg(total_price), 2) FROM public.projects WHERE NOT is_draft AND total_price IS NOT NULL),
    'avg_duration_days', (SELECT round(avg(end_date - start_date)) FROM public.projects WHERE NOT is_draft AND start_date IS NOT NULL AND end_date IS NOT NULL AND end_date >= start_date),
    'top_scope', (SELECT scope FROM public.renovation_requests WHERE scope <> 'Kontakt forma' GROUP BY scope ORDER BY count(*) DESC, scope LIMIT 1),
    'active_projects', (SELECT count(*) FROM public.projects WHERE NOT is_draft AND status = 'izvodenje'),
    'photos_count', (SELECT count(*) FROM public.project_photos),
    'photos_bytes', COALESCE((SELECT sum(file_size_bytes) FROM public.project_photos), 0),
    'documents_count', (SELECT count(*) FROM public.project_documents),
    'documents_bytes', COALESCE((SELECT sum(file_size_bytes) FROM public.project_documents), 0),
    'emails_this_month', (SELECT count(*) FROM public.project_activity_log WHERE action IN ('document_sent', 'document_reminder_sent') AND created_at >= (m0::timestamp AT TIME ZONE 'Europe/Zagreb'))
  ) INTO result;
  RETURN result;
END $$;
