CREATE TABLE public.chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  client_id uuid NOT NULL,
  subject text,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  last_message_preview text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, client_id)
);
CREATE INDEX idx_chat_conversations_client ON public.chat_conversations(client_id);
CREATE INDEX idx_chat_conversations_last_message ON public.chat_conversations(last_message_at DESC);
GRANT SELECT ON public.chat_conversations TO authenticated;
GRANT ALL ON public.chat_conversations TO service_role;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants view conversations" ON public.chat_conversations FOR SELECT TO authenticated
USING (
  client_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'moderator'::public.app_role))
);

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('client', 'staff')),
  sender_name text NOT NULL DEFAULT '',
  content text,
  reply_to_id uuid REFERENCES public.chat_messages(id) ON DELETE SET NULL,
  attachment_path text,
  attachment_name text,
  attachment_size_bytes integer,
  attachment_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
CREATE INDEX idx_chat_messages_conversation ON public.chat_messages(conversation_id, created_at DESC);
CREATE INDEX idx_chat_messages_sender ON public.chat_messages(sender_id);
CREATE INDEX idx_chat_messages_reply ON public.chat_messages(reply_to_id);
GRANT SELECT, INSERT ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants view messages" ON public.chat_messages FOR SELECT TO authenticated
USING (
  conversation_id IN (SELECT id FROM public.chat_conversations WHERE client_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'moderator'::public.app_role))
);
CREATE POLICY "Participants send messages" ON public.chat_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = (select auth.uid())
  AND (
    (sender_role = 'client' AND conversation_id IN (SELECT id FROM public.chat_conversations WHERE client_id = (select auth.uid())))
    OR (sender_role = 'staff' AND (
      (select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'moderator'::public.app_role))
    ))
  )
);

CREATE TABLE public.conversation_reads (
  conversation_id uuid NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX idx_conversation_reads_user ON public.conversation_reads(user_id);
GRANT SELECT ON public.conversation_reads TO authenticated;
GRANT ALL ON public.conversation_reads TO service_role;
ALTER TABLE public.conversation_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants view read receipts" ON public.conversation_reads FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR conversation_id IN (SELECT id FROM public.chat_conversations WHERE client_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'moderator'::public.app_role))
);

-- Server-side message rules: name, time, reply and attachment integrity
CREATE FUNCTION public.chat_message_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _name text;
BEGIN
  NEW.created_at := now();
  NEW.edited_at := NULL;
  NEW.deleted_at := NULL;
  NEW.content := NULLIF(btrim(NEW.content), '');
  IF NEW.content IS NULL AND NEW.attachment_path IS NULL THEN
    RAISE EXCEPTION 'Poruka je prazna';
  END IF;
  IF length(NEW.content) > 4000 THEN
    RAISE EXCEPTION 'Poruka je preduga';
  END IF;
  IF NEW.attachment_path IS NOT NULL THEN
    IF NEW.attachment_path NOT LIKE NEW.conversation_id::text || '/%'
       OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'chat-attachments' AND o.name = NEW.attachment_path) THEN
      RAISE EXCEPTION 'Prilog nije valjan';
    END IF;
    NEW.attachment_name := left(COALESCE(NULLIF(btrim(NEW.attachment_name), ''), 'datoteka'), 200);
  ELSE
    NEW.attachment_name := NULL; NEW.attachment_size_bytes := NULL; NEW.attachment_type := NULL;
  END IF;
  IF NEW.reply_to_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.chat_messages m WHERE m.id = NEW.reply_to_id AND m.conversation_id = NEW.conversation_id
  ) THEN
    NEW.reply_to_id := NULL;
  END IF;
  SELECT COALESCE(NULLIF(btrim(p.full_name), ''), NULLIF(split_part(p.email, '@', 1), '')) INTO _name
  FROM public.profiles p WHERE p.id = NEW.sender_id;
  NEW.sender_name := COALESCE(_name, CASE WHEN NEW.sender_role = 'staff' THEN 'Brick tim' ELSE 'Klijent' END);
  RETURN NEW;
END $$;
CREATE TRIGGER chat_messages_before_insert BEFORE INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.chat_message_before_insert();

CREATE FUNCTION public.update_conversation_on_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.chat_conversations
  SET last_message_at = NEW.created_at,
      last_message_preview = left(COALESCE(NEW.content, '[prilog: ' || COALESCE(NEW.attachment_name, 'datoteka') || ']'), 200)
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END $$;
CREATE TRIGGER chat_messages_update_conversation AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.update_conversation_on_message();

-- Open (or find) the conversation of a project
CREATE FUNCTION public.chat_get_or_create_conversation(_project_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _client uuid; _draft boolean; _id uuid; _staff boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Prijava je obavezna'; END IF;
  SELECT client_id, is_draft INTO _client, _draft FROM public.projects WHERE id = _project_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Projekt nije pronađen'; END IF;
  _staff := public.has_role(_uid, 'admin') OR public.has_role(_uid, 'moderator');
  IF _staff THEN
    IF _client IS NULL THEN RAISE EXCEPTION 'Projekt nema povezanog klijenta'; END IF;
  ELSIF _client IS DISTINCT FROM _uid OR _draft THEN
    RAISE EXCEPTION 'Nemate pristup ovom projektu';
  END IF;
  INSERT INTO public.chat_conversations (project_id, client_id) VALUES (_project_id, _client)
  ON CONFLICT (project_id, client_id) DO NOTHING;
  SELECT id INTO _id FROM public.chat_conversations WHERE project_id = _project_id AND client_id = _client;
  RETURN _id;
END $$;

-- Name of the project manager shown to the client
CREATE FUNCTION public.chat_manager_name(_conversation_id uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _name text;
BEGIN
  SELECT COALESCE(NULLIF(btrim(pr.full_name), ''), 'Brick tim') INTO _name
  FROM public.chat_conversations c
  JOIN public.projects p ON p.id = c.project_id
  LEFT JOIN public.profiles pr ON pr.id = p.project_manager_id
  WHERE c.id = _conversation_id
    AND (c.client_id = _uid OR public.has_role(_uid, 'admin') OR public.has_role(_uid, 'moderator'));
  RETURN COALESCE(_name, 'Brick tim');
END $$;

CREATE FUNCTION public.mark_conversation_read(_conversation_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.chat_conversations c WHERE c.id = _conversation_id
      AND (c.client_id = _uid OR public.has_role(_uid, 'admin') OR public.has_role(_uid, 'moderator'))
  ) THEN RAISE EXCEPTION 'Nemate pristup ovom razgovoru'; END IF;
  INSERT INTO public.conversation_reads (conversation_id, user_id, last_read_at) VALUES (_conversation_id, _uid, now())
  ON CONFLICT (conversation_id, user_id) DO UPDATE SET last_read_at = now();
END $$;

-- Unread messages per conversation for the signed-in user (RLS applies)
CREATE FUNCTION public.chat_unread_counts() RETURNS TABLE(conversation_id uuid, unread_count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT m.conversation_id, count(*)
  FROM public.chat_messages m
  JOIN public.chat_conversations c ON c.id = m.conversation_id
  LEFT JOIN public.conversation_reads r ON r.conversation_id = m.conversation_id AND r.user_id = auth.uid()
  WHERE m.deleted_at IS NULL
    AND m.sender_id <> auth.uid()
    AND m.sender_role = CASE WHEN c.client_id = auth.uid() THEN 'staff' ELSE 'client' END
    AND (r.last_read_at IS NULL OR m.created_at > r.last_read_at)
  GROUP BY m.conversation_id
$$;

REVOKE EXECUTE ON FUNCTION public.chat_message_before_insert(), public.update_conversation_on_message(),
  public.chat_get_or_create_conversation(uuid), public.chat_manager_name(uuid), public.mark_conversation_read(uuid), public.chat_unread_counts() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.chat_get_or_create_conversation(uuid), public.chat_manager_name(uuid), public.mark_conversation_read(uuid), public.chat_unread_counts() TO authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_reads;

-- Attachments live under <conversation id>/<file>
CREATE POLICY "Chat participants read attachments" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'chat-attachments' AND (
  (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'moderator'::public.app_role))
  OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.chat_conversations WHERE client_id = (select auth.uid()))
));
CREATE POLICY "Chat participants upload attachments" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'chat-attachments' AND (
  (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'moderator'::public.app_role))
  OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.chat_conversations WHERE client_id = (select auth.uid()))
));
CREATE POLICY "Staff delete chat attachments" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'chat-attachments' AND (
  (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'moderator'::public.app_role))
));

COMMENT ON TABLE public.conversations IS 'DEPRECATED: replaced by chat_conversations';
COMMENT ON TABLE public.poruke IS 'DEPRECATED: replaced by chat_messages';