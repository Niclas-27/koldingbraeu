-- Koldingbräu – Sude: Ziel-Endvergärungsgrad je Sud (Stand 07.12.2026)
-- Setzt features/brews/schema/14_messung_gemessen_am.sql voraus.
-- Nur Hinzufügen – darf vor dem Release der Oberfläche laufen (siehe HANDOVER.md 2.5).  Lief am 07.12.2026.
--
-- Für den EVG-Indikator im Gärung-Schritt: Ziel-EVG für genau diesen Sud. Ohne Wert gilt der Endvergärungsgrad
-- des Rezepts (rezepte.endvergaerungsgrad); neue Sude aus einem Rezept bekommen ihn gleich mitkopiert.

alter table public.sude add column evg_ziel numeric(4,1) check (evg_ziel is null or (evg_ziel > 0 and evg_ziel <= 100));
comment on column public.sude.evg_ziel is
  'Ziel-Endvergärungsgrad in % für diesen Sud (scheinbar) – Grundlage für Ziel und Ampel im EVG-Indikator. Leer = Wert aus dem Rezept.';

-- Interne Angabe wie gaertemperatur – kein anon-Grant.
