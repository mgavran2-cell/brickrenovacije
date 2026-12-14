CREATE TABLE public.catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('materijali', 'rad', 'dodaci')),
  description text NOT NULL,
  default_unit text NOT NULL DEFAULT 'kom',
  default_price numeric(10,2) NOT NULL CHECK (default_price >= 0),
  tags text[],
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_catalog_category ON public.catalog_items(category);
CREATE INDEX idx_catalog_tags ON public.catalog_items USING gin(tags);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.catalog_items TO authenticated;
GRANT ALL ON public.catalog_items TO service_role;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff manages catalog" ON public.catalog_items FOR ALL TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));

CREATE TRIGGER catalog_items_set_updated_at BEFORE UPDATE ON public.catalog_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  offer_number text NOT NULL UNIQUE,
  title text NOT NULL DEFAULT '',
  issue_date date DEFAULT CURRENT_DATE,
  valid_until date,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'poslano', 'prihvaceno', 'odbijeno', 'otkazano', 'isteklo')),
  subtotal numeric(10,2) NOT NULL DEFAULT 0,
  vat_amount numeric(10,2) NOT NULL DEFAULT 0,
  total_amount numeric(10,2) NOT NULL DEFAULT 0,
  vat_rate numeric(5,2) NOT NULL DEFAULT 25.00 CHECK (vat_rate IN (0, 5, 13, 25)),
  notes text,
  payment_terms text DEFAULT 'Avans 30%, po fazama 60%, nakon predaje 10%.',
  document_id uuid REFERENCES public.project_documents(id) ON DELETE SET NULL,
  created_by uuid,
  manager_name text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_offers_project ON public.offers(project_id);
CREATE INDEX idx_offers_status ON public.offers(status);
CREATE INDEX idx_offers_document ON public.offers(document_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.offers TO authenticated;
GRANT ALL ON public.offers TO service_role;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff and owning clients view offers" ON public.offers FOR SELECT TO authenticated
USING (
  (select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator'))
  OR (status IN ('poslano', 'prihvaceno', 'odbijeno', 'isteklo')
      AND project_id IN (SELECT p.id FROM public.projects p WHERE p.client_id = (select auth.uid()) AND NOT p.is_draft))
);
CREATE POLICY "Staff inserts offers" ON public.offers FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));
CREATE POLICY "Staff updates offers" ON public.offers FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));
CREATE POLICY "Staff deletes offers" ON public.offers FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));

CREATE TABLE public.offer_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  catalog_item_id uuid REFERENCES public.catalog_items(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('materijali', 'rad', 'dodaci')),
  description text NOT NULL,
  quantity numeric(10,2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit text NOT NULL DEFAULT 'kom',
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  discount_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  line_total numeric(10,2) NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_offer_items_offer ON public.offer_items(offer_id);
CREATE INDEX idx_offer_items_catalog ON public.offer_items(catalog_item_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.offer_items TO authenticated;
GRANT ALL ON public.offer_items TO service_role;
ALTER TABLE public.offer_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff and owning clients view offer items" ON public.offer_items FOR SELECT TO authenticated
USING (
  (select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator'))
  OR offer_id IN (SELECT o.id FROM public.offers o JOIN public.projects p ON p.id = o.project_id
      WHERE o.status IN ('poslano', 'prihvaceno', 'odbijeno', 'isteklo') AND p.client_id = (select auth.uid()) AND NOT p.is_draft)
);
CREATE POLICY "Staff inserts offer items" ON public.offer_items FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));
CREATE POLICY "Staff updates offer items" ON public.offer_items FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));
CREATE POLICY "Staff deletes offer items" ON public.offer_items FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'moderator')));

-- Broj ponude P2026-001 (samo osoblje)
CREATE OR REPLACE FUNCTION public.generate_offer_number()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE year_prefix text; next_num integer;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'moderator')) THEN RAISE EXCEPTION 'Staff access required' USING ERRCODE='42501'; END IF;
  year_prefix := 'P' || to_char(now(), 'YYYY');
  SELECT COALESCE(MAX(CAST(SPLIT_PART(offer_number, '-', 2) AS integer)), 0) + 1 INTO next_num
  FROM public.offers WHERE offer_number ~ ('^' || year_prefix || '-[0-9]+$');
  RETURN year_prefix || '-' || LPAD(next_num::text, 3, '0');
END; $$;
REVOKE EXECUTE ON FUNCTION public.generate_offer_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_offer_number() TO authenticated, service_role;

-- Ukupno ponude uvijek slijedi iz osnovice i stope PDV-a
CREATE OR REPLACE FUNCTION public.calc_offer_totals()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.subtotal := COALESCE(NEW.subtotal, 0);
  NEW.vat_amount := ROUND(NEW.subtotal * NEW.vat_rate / 100.0, 2);
  NEW.total_amount := NEW.subtotal + NEW.vat_amount;
  RETURN NEW;
END; $$;
CREATE TRIGGER offers_calc_totals BEFORE INSERT OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.calc_offer_totals();
CREATE TRIGGER offers_set_updated_at BEFORE UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Stavke: zaključane nakon slanja, iznos reda se računa u bazi
CREATE OR REPLACE FUNCTION public.calc_offer_item_total()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _status text;
BEGIN
  SELECT status INTO _status FROM public.offers WHERE id = COALESCE(NEW.offer_id, OLD.offer_id);
  IF FOUND AND _status <> 'draft' THEN RAISE EXCEPTION 'Offer is locked after sending'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  NEW.line_total := ROUND(NEW.quantity * NEW.unit_price * (1 - COALESCE(NEW.discount_percent, 0) / 100.0), 2);
  RETURN NEW;
END; $$;
CREATE TRIGGER offer_items_calc_total BEFORE INSERT OR UPDATE OR DELETE ON public.offer_items FOR EACH ROW EXECUTE FUNCTION public.calc_offer_item_total();

CREATE OR REPLACE FUNCTION public.offer_items_recalc_trigger()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  FOR _id IN SELECT DISTINCT x FROM unnest(ARRAY[CASE WHEN TG_OP <> 'INSERT' THEN OLD.offer_id END, CASE WHEN TG_OP <> 'DELETE' THEN NEW.offer_id END]) x WHERE x IS NOT NULL LOOP
    UPDATE public.offers SET subtotal = (SELECT COALESCE(SUM(line_total), 0) FROM public.offer_items WHERE offer_id = _id) WHERE id = _id;
  END LOOP;
  RETURN NULL;
END; $$;
CREATE TRIGGER offer_items_recalc_offer AFTER INSERT OR UPDATE OR DELETE ON public.offer_items FOR EACH ROW EXECUTE FUNCTION public.offer_items_recalc_trigger();

-- Status ponude prati povezani dokument (slanje, potpis, zahtjev za izmjene, otkazivanje)
CREATE OR REPLACE FUNCTION public.sync_offer_from_document()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _new_status text; o record;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NULL; END IF;
  _new_status := CASE NEW.status WHEN 'poslano' THEN 'poslano' WHEN 'potpisano' THEN 'prihvaceno' WHEN 'odbijeno' THEN 'odbijeno' WHEN 'otkazano' THEN 'otkazano' ELSE NULL END;
  IF _new_status IS NULL THEN RETURN NULL; END IF;
  FOR o IN UPDATE public.offers SET status = _new_status, sent_at = CASE WHEN _new_status = 'poslano' THEN COALESCE(NEW.sent_at, now()) ELSE sent_at END
    WHERE document_id = NEW.id AND status IS DISTINCT FROM _new_status RETURNING id, offer_number, title, project_id LOOP
    IF _new_status IN ('poslano', 'prihvaceno', 'odbijeno') THEN
      INSERT INTO public.project_activity_log(project_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (o.project_id, auth.uid(), CASE _new_status WHEN 'poslano' THEN 'offer_sent' WHEN 'prihvaceno' THEN 'offer_accepted' ELSE 'offer_rejected' END, 'offer', o.id, jsonb_build_object('number', o.offer_number, 'title', o.title));
    END IF;
  END LOOP;
  RETURN NULL;
END; $$;
CREATE TRIGGER documents_sync_offer AFTER UPDATE OF status ON public.project_documents FOR EACH ROW EXECUTE FUNCTION public.sync_offer_from_document();

REVOKE EXECUTE ON FUNCTION public.calc_offer_totals() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.calc_offer_item_total() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.offer_items_recalc_trigger() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_offer_from_document() FROM PUBLIC, anon, authenticated;

INSERT INTO public.catalog_items (category, description, default_unit, default_price, tags) VALUES
('materijali', 'Pločice Marazzi Grande 60×120', 'm²', 54.00, ARRAY['pločice', 'kupaonica', 'kuhinja']),
('materijali', 'Pločice Marazzi Allmarble 60×60', 'm²', 42.00, ARRAY['pločice']),
('materijali', 'Sanitarije, komplet (WC, umivaonik, tuš)', 'kpl', 2850.00, ARRAY['sanitarije', 'kupaonica']),
('materijali', 'Laminat AC5 hrast 8mm', 'm²', 24.00, ARRAY['laminat', 'podovi']),
('materijali', 'Parket hrast 15mm', 'm²', 45.00, ARRAY['parket', 'podovi']),
('materijali', 'Gips-kartonske ploče Knauf 12.5mm', 'm²', 8.50, ARRAY['gips', 'zidovi']),
('materijali', 'Hidroizolacija Mapei 2-komponentna', 'kg', 15.00, ARRAY['hidroizolacija', 'kupaonica']),
('materijali', 'Fuga Mapei Ultracolor Plus', 'kg', 11.00, ARRAY['fuga']),
('materijali', 'Lijepilo za pločice Mapei Keraflex', 'kg', 1.80, ARRAY['lijepilo']),
('materijali', 'Boja za zidove Caparol 10L', 'kom', 85.00, ARRAY['boja', 'zidovi']),
('rad', 'Rušenje i demontaža, bez skele', 'm²', 28.00, ARRAY['rušenje']),
('rad', 'Postavljanje pločica, zidne', 'm²', 35.00, ARRAY['pločice', 'zid']),
('rad', 'Postavljanje pločica, podne', 'm²', 32.00, ARRAY['pločice', 'pod']),
('rad', 'Hidroizolacija premaz', 'm²', 15.00, ARRAY['hidroizolacija']),
('rad', 'Žbukanje zidova', 'm²', 18.00, ARRAY['žbukanje', 'zid']),
('rad', 'Gipsarski radovi, pregradni zidovi', 'm²', 42.00, ARRAY['gips', 'zid']),
('rad', 'Postavljanje laminata/parketa', 'm²', 22.00, ARRAY['pod']),
('rad', 'Bojanje zidova u 2 sloja', 'm²', 7.50, ARRAY['bojanje', 'zid']),
('rad', 'Montaža sanitarija', 'kpl', 450.00, ARRAY['sanitarije', 'kupaonica']),
('rad', 'Elektroinstalacije, novi razvod (po utičnici)', 'kom', 85.00, ARRAY['elektro']),
('rad', 'Vodoinstalacije, novi razvod', 'm', 35.00, ARRAY['voda']),
('dodaci', 'Odvoz otpada do 1m³', 'kpl', 150.00, ARRAY['odvoz']),
('dodaci', 'Zaštita zajedničkih prostorija', 'dan', 45.00, ARRAY['zaštita']),
('dodaci', 'Projektiranje i vođenje projekta', '%', 0.00, ARRAY['projekt']),
('dodaci', 'Dostava materijala', 'kpl', 95.00, ARRAY['dostava']);