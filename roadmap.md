# Tasks

- [x] Replace all Brick placeholder marks with the supplied monogram and update the favicon.
- [x] Verify the header, footer, sign-in page, and authenticated sidebar.

- [x] Extend existing projects safely and add phases, staff-only notes and atomic enquiry conversion.
- [x] Implement enquiry-to-project form and secured project email notification.
- [x] Replace admin project lists, details and overview with real data.
- [x] Connect client overview and My project to assigned projects and phases.
- [x] Test conversion, anonymous access, draft privacy, email delivery and deletion end to end.
## Faza B — taskovi i stvarni progress
- [x] Migracija: project_tasks tablica, triggeri (completed_at, recalc progress, auto-complete faze), RLS.
- [x] useProject vraća tasks + activities uz realtime osvježavanje.
- [x] TaskSheet (novi/uredi/obriši zadatak) s dodjelom, prioritetom i prisutnošću klijenta.
- [x] Admin ProjektDetalji: Faze tab s karticama i zadacima, Pregled s "Trenutno u izvođenju" i "Aktivnost".
- [x] Klijent MojProjekt: stvarni aktivni zadaci i raspored sljedećih 7 dana.
- [x] DashboardHome: timeline faza sa stvarnim statusima i postocima.
- [x] E2E provjera u pregledniku (admin dodaje task → klijent vidi progress).

## Faza C — fotografije
- [x] Privatna pohrana, metadata, javni linkovi ograničeni tokenom i zapis aktivnosti.
- [x] Galerija, upload, lightbox, hero slika, dijeljenje i ZIP.
- [x] Admin, klijent i javna stranica; provjera prava, testovi i stvarni upload.

## Faza E — izrada ponuda
- [ ] Baza: katalog, ponude, stavke, automatski izračun, sinkronizacija statusa s dokumentom.
- [ ] Zajednička logika ponude + testovi; PDF generator.
- [ ] Admin: lista ponuda, izrada ponude (autosave, katalog, kopiranje, pregled), slanje klijentu.
- [ ] Admin: katalog stavki u Postavkama; tab Ponude u projektu.
- [ ] Klijent: stranica Ponude; ispravan iznos na pregledu dokumenta.
- [ ] Provjera u pregledniku od izrade do slanja.
