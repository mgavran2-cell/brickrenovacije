ALTER POLICY "Anyone can submit request" ON public.renovation_requests
WITH CHECK (
  status = 'novi'
  AND admin_notes IS NULL
  AND client_id IS NULL
  AND char_length(btrim(name)) BETWEEN 1 AND 150
  AND char_length(email) BETWEEN 3 AND 255
  AND position('@' in email) > 1
  AND char_length(phone) <= 40
  AND char_length(coalesce(message, '')) <= 5000
  AND char_length(property_type) <= 100
  AND char_length(location) <= 200
  AND char_length(scope) <= 1000
  AND char_length(condition) <= 200
  AND char_length(material) <= 200
  AND char_length(coalesce(estimated_range, '')) <= 100
  AND char_length(coalesce(property_address, '')) <= 300
  AND char_length(coalesce(city, '')) <= 150
  AND (sqm IS NULL OR sqm BETWEEN 1 AND 100000)
);

ALTER POLICY "Anyone can submit contractor application" ON public.contractor_applications
WITH CHECK (
  status = 'novo'
  AND admin_notes IS NULL
  AND char_length(btrim(name)) BETWEEN 1 AND 150
  AND char_length(btrim(profession)) BETWEEN 1 AND 150
  AND char_length(experience) <= 100
  AND char_length(legal_form) <= 100
  AND char_length(btrim(location)) BETWEEN 1 AND 200
  AND char_length(phone) BETWEEN 6 AND 40
  AND char_length(email) BETWEEN 3 AND 255
  AND position('@' in email) > 1
  AND char_length(coalesce(about, '')) <= 2000
);

ALTER POLICY "Anyone can submit a partner application" ON public.partner_applications
WITH CHECK (
  char_length(btrim(company_name)) BETWEEN 1 AND 200
  AND char_length(btrim(contact_person)) BETWEEN 1 AND 150
  AND char_length(email) BETWEEN 3 AND 255
  AND position('@' in email) > 1
  AND char_length(phone) BETWEEN 6 AND 40
  AND char_length(coalesce(oib, '')) <= 20
  AND char_length(btrim(city)) BETWEEN 1 AND 150
  AND coalesce(array_length(services, 1), 0) <= 30
  AND char_length(array_to_string(services, ',')) <= 2000
  AND (experience_years IS NULL OR experience_years BETWEEN 0 AND 80)
  AND char_length(coalesce(message, '')) <= 5000
);