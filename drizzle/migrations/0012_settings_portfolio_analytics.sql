-- Profiles: contact fields + identity protection
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text, ADD COLUMN IF NOT EXISTS address text, ADD COLUMN IF NOT EXISTS avatar_path text;

CREATE OR REPLACE FUNCTION public.protect_profile() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email OR NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Profile identity cannot be changed' USING ERRCODE = '42501';
  END IF;
  IF length(COALESCE(NEW.full_name, '')) > 100 OR length(COALESCE(NEW.phone, '')) > 30 OR length(COALESCE(NEW.address, '')) > 200 THEN
    RAISE EXCEPTION 'Profile field too long';
  END IF;
  IF NEW.avatar_path IS NOT NULL AND NEW.avatar_path NOT LIKE (NEW.id::text || '/%') THEN
    RAISE EXCEPTION 'Invalid avatar path';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS protect_profile ON public.profiles;
CREATE TRIGGER protect_profile BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile();

-- Notification preferences
CREATE TABLE public.user_notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email_new_document boolean NOT NULL DEFAULT true,
  email_new_message boolean NOT NULL DEFAULT true,
  email_project_status boolean NOT NULL DEFAULT true,
  email_day_before_visit boolean NOT NULL DEFAULT true,
  email_weekly_report boolean NOT NULL DEFAULT false,
  push_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.user_notification_preferences TO authenticated;
GRANT ALL ON public.user_notification_preferences TO service_role;
ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own preferences" ON public.user_notification_preferences FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER user_notification_preferences_updated BEFORE UPDATE ON public.user_notification_preferences FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Company settings (single row)
CREATE TABLE public.company_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton),
  name text NOT NULL DEFAULT 'Brick' CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  address text CHECK (address IS NULL OR length(address) <= 200),
  oib text CHECK (oib IS NULL OR oib ~ '^[0-9]{11}$'),
  iban text CHECK (iban IS NULL OR iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  stamp_path text CHECK (stamp_path IS NULL OR length(stamp_path) <= 300),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.company_settings TO authenticated;
GRANT ALL ON public.company_settings TO service_role;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads company" ON public.company_settings FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));
CREATE POLICY "Admin updates company" ON public.company_settings FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER company_settings_updated BEFORE UPDATE ON public.company_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
INSERT INTO public.company_settings DEFAULT VALUES;

-- Account deletion requests
CREATE TABLE public.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'novo' CHECK (status IN ('novo', 'rijeseno')),
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz
);
CREATE UNIQUE INDEX account_deletion_requests_open_idx ON public.account_deletion_requests (user_id) WHERE status = 'novo';
CREATE INDEX account_deletion_requests_user_idx ON public.account_deletion_requests (user_id);
GRANT SELECT, INSERT, UPDATE ON public.account_deletion_requests TO authenticated;
GRANT ALL ON public.account_deletion_requests TO service_role;
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin reads deletion requests" ON public.account_deletion_requests FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Users request own deletion" ON public.account_deletion_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND status = 'novo' AND handled_at IS NULL);
CREATE POLICY "Admin handles deletion requests" ON public.account_deletion_requests FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

-- Public portfolio
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS public_slug text,
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS public_description text,
  ADD COLUMN IF NOT EXISTS public_testimonial text,
  ADD COLUMN IF NOT EXISTS public_included text[];
CREATE UNIQUE INDEX projects_public_slug_key ON public.projects (public_slug);
ALTER TABLE public.projects
  ADD CONSTRAINT projects_public_slug_format CHECK (public_slug IS NULL OR (public_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(public_slug) BETWEEN 3 AND 80)),
  ADD CONSTRAINT projects_public_needs_slug CHECK (NOT is_public OR (public_slug IS NOT NULL AND NOT is_draft)),
  ADD CONSTRAINT projects_public_text_len CHECK (length(COALESCE(public_description, '')) <= 4000 AND length(COALESCE(public_testimonial, '')) <= 1000 AND COALESCE(array_length(public_included, 1), 0) <= 20);
ALTER TABLE public.project_photos ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;
CREATE INDEX project_photos_public_idx ON public.project_photos (project_id) WHERE is_public;

-- Expired documents can no longer be signed
CREATE OR REPLACE FUNCTION public.block_expired_signature() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'potpisano' AND OLD.status IS DISTINCT FROM 'potpisano' AND NEW.valid_until IS NOT NULL
     AND NEW.valid_until < (now() AT TIME ZONE 'Europe/Zagreb')::date THEN
    RAISE EXCEPTION 'Document expired' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER block_expired_signature BEFORE UPDATE ON public.project_documents FOR EACH ROW EXECUTE FUNCTION public.block_expired_signature();

-- Chat reminder bookkeeping
ALTER TABLE public.chat_conversations ADD COLUMN IF NOT EXISTS last_client_notified_at timestamptz, ADD COLUMN IF NOT EXISTS last_staff_notified_at timestamptz;

-- Team list (staff only)
CREATE OR REPLACE FUNCTION public.team_members() RETURNS TABLE(id uuid, full_name text, email text, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, COALESCE(NULLIF(btrim(p.full_name), ''), split_part(p.email, '@', 1)), p.email,
         CASE WHEN bool_or(r.role = 'admin') THEN 'admin' ELSE 'moderator' END
  FROM public.profiles p JOIN public.user_roles r ON r.user_id = p.id AND r.role IN ('admin', 'moderator')
  WHERE public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  GROUP BY p.id, p.full_name, p.email
  ORDER BY 2;
$$;
REVOKE EXECUTE ON FUNCTION public.team_members() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.team_members() TO authenticated, service_role;

-- Analytics and usage (runs with the caller's access; staff only)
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
    'top_scope', (SELECT scope FROM public.renovation_requests GROUP BY scope ORDER BY count(*) DESC, scope LIMIT 1),
    'active_projects', (SELECT count(*) FROM public.projects WHERE NOT is_draft AND status = 'izvodenje'),
    'photos_count', (SELECT count(*) FROM public.project_photos),
    'photos_bytes', COALESCE((SELECT sum(file_size_bytes) FROM public.project_photos), 0),
    'documents_count', (SELECT count(*) FROM public.project_documents),
    'documents_bytes', COALESCE((SELECT sum(file_size_bytes) FROM public.project_documents), 0),
    'emails_this_month', (SELECT count(*) FROM public.project_activity_log WHERE action IN ('document_sent', 'document_reminder_sent') AND created_at >= (m0::timestamp AT TIME ZONE 'Europe/Zagreb'))
  ) INTO result;
  RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_stats() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_stats() TO authenticated, service_role;

-- Storage: avatars (own folder; staff may view) and company assets (staff view, admin manage)
CREATE POLICY "Avatar owner or staff reads" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND ((storage.foldername(name))[1] = (select auth.uid())::text OR (select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator'))));
CREATE POLICY "Avatar owner uploads" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Avatar owner updates" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Avatar owner deletes" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Staff reads company assets" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'company-assets' AND ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator'))));
CREATE POLICY "Admin uploads company assets" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'company-assets' AND (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin updates company assets" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'company-assets' AND (select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK (bucket_id = 'company-assets' AND (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin deletes company assets" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'company-assets' AND (select public.has_role((select auth.uid()), 'admin')));