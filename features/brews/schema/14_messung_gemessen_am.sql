-- Koldingbräu – Zwischenmessungen: Messdatum (Stand 07.12.2026)
-- Setzt features/brews/schema/08_braugang_assistent.sql voraus.
-- Nur Hinzufügen – darf und MUSS vor dem Release der Oberfläche laufen (siehe HANDOVER.md 2.5): die neue
-- Oberfläche schreibt gemessen_am mit. Die alte Oberfläche läuft weiter (Spalte hat einen Standardwert).
-- Lief am 07.12.2026.
--
-- Für den EVG-Indikator im Assistenten: Stabilität („2 Tage nichts mehr getan“) und Gärkurve brauchen den Tag der
-- Messung, nicht den Zeitpunkt des Eintragens (angelegt) – Messungen werden oft gesammelt nachgetragen.
-- Bestehende Messungen bekommen ihr Eintragsdatum (deutsche Zeit) als Messdatum; bei Bedarf im Editor korrigieren.

alter table public.sud_messungen add column gemessen_am date;
update public.sud_messungen set gemessen_am = (angelegt at time zone 'Europe/Berlin')::date where gemessen_am is null;
alter table public.sud_messungen alter column gemessen_am set default (now() at time zone 'Europe/Berlin')::date;
alter table public.sud_messungen alter column gemessen_am set not null;
comment on column public.sud_messungen.gemessen_am is
  'Tag der Messung (nicht des Eintragens) – Grundlage für Gärkurve und Stabilitätsprüfung im EVG-Indikator.';
-- RLS und Grants von sud_messungen gelten für die neue Spalte mit (nur Braumeister/Admin).
