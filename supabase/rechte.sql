-- Koldingbräu – Rechte je Braumeister (Verwaltung → „Wer darf was?“, core/verwaltung.js)
-- Setzt supabase/core.sql, features/*/schema.sql und features/*/schema/*.sql voraus.
--
-- WANN: darf VOR dem Veröffentlichen laufen. Es kommt nur etwas hinzu: eine Spalte (leer = darf alles), eine Funktion und
-- zusätzliche, einschränkende Policies. Solange niemandem ein Recht abgeschaltet ist, ändert sich für keinen etwas.
-- GELAUFEN: 01.01.2027, Migration „rechte_je_braumeister“.
--
-- Ansehen dürfen Braumeister weiterhin alles. Admins haben immer alle Rechte. Löschen von Suden, Rezepten, Bieren und
-- Verkostungen bleibt wie bisher Admins vorbehalten.
-- Gäste sind nicht betroffen: Sie schreiben nur über die vk_*- und nase_*-Funktionen (security definer), nicht über Policies.

begin;

-- Abgeschaltete Rechte statt erlaubter: So haben alle bisherigen und neu eingeladenen Braumeister von Anfang an alles,
-- und ein später ergänztes Recht ist nicht versehentlich für alle zu.
alter table public.profile add column rechte_aus text[] not null default '{}'
  check (rechte_aus <@ array['sude','rezepte','verkostungen','nasenspiel']);
grant update (rechte_aus) on public.profile to authenticated;

create function private.darf(p_recht text) returns boolean language sql stable security definer set search_path = ''
  as $$ select coalesce((select p.rolle = 'admin' or (p.rolle = 'braumeister' and not p_recht = any(p.rechte_aus))
                         from public.profile p where p.id = auth.uid()), false) $$;
grant execute on function private.darf(text) to authenticated;

-- Jeder darf sein eigenes Profil ändern (Name). Rolle und Rechte muss deshalb der Trigger schützen.
create or replace function private.rolle_schuetzen() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.rolle is distinct from old.rolle or new.rechte_aus is distinct from old.rechte_aus)
     and auth.uid() is not null and not private.ist_admin() then
    raise exception 'Nur ein Admin darf Rollen und Rechte ändern' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Einschränkende Policies (restrictive) gelten ZUSÄTZLICH zu den bestehenden „Braumeister …“-Policies.
do $$
declare t record; bedingung text;
begin
  for t in select * from (values
    ('sude', array['sude']), ('sud_bilder', array['sude']), ('sud_schritte', array['sude']), ('sud_messungen', array['sude']),
    ('rezepte', array['rezepte']),
    ('verkostungen', array['verkostungen']), ('proben', array['verkostungen']), ('vorschlaege', array['verkostungen']),
    ('bewertungen', array['verkostungen']), ('verkostung_bilder', array['verkostungen']), ('dolden', array['verkostungen']),
    ('biere', array['verkostungen','sude'])  -- auch Sude: Sud und Bier teilen sich Kronkorken und Flasche
  ) as x(tabelle, rechte)
  loop
    select string_agg(format('(select private.darf(%L))', r), ' or ') into bedingung from unnest(t.rechte) r;
    execute format('create policy "Recht nötig: anlegen" on public.%I as restrictive for insert to authenticated with check (%s)', t.tabelle, bedingung);
    execute format('create policy "Recht nötig: ändern" on public.%I as restrictive for update to authenticated using (%s) with check (%s)', t.tabelle, bedingung, bedingung);
    execute format('create policy "Recht nötig: löschen" on public.%I as restrictive for delete to authenticated using (%s)', t.tabelle, bedingung);
  end loop;
end $$;

-- Das Nasenspiel läuft ganz über Funktionen, sie prüfen alle über diesen einen Helfer.
create or replace function private.nase_nur_braumeister() returns void language plpgsql stable security definer set search_path = '' as $f$
begin
  if not private.ist_braumeister() then raise exception 'Das dürfen nur Braumeister.' using errcode = 'P0001'; end if;
  if not private.darf('nasenspiel') then raise exception 'Das Nasenspiel leiten ist für dich nicht freigeschaltet.' using errcode = 'P0001'; end if;
end $f$;

commit;

-- Zurück: Policies „Recht nötig: …“ löschen, rolle_schuetzen und nase_nur_braumeister aus core.sql bzw.
-- features/aroma/schema/01_nasenspiel.sql wiederherstellen, dann Funktion private.darf und Spalte rechte_aus löschen.
