-- Koldingbräu – Hopfendolde fest mit dem Konto verbinden (Kontoseite → „Dolde gestalten“, core/konto.js)
-- Setzt supabase/core.sql und features/tastings/schema/21_dolden.sql voraus.
--
-- WANN: darf VOR dem Veröffentlichen laufen. Neu sind eine Spalte (leer = wie bisher über den Namen gefunden) und drei
-- Funktionen. vk_dolde_suchen und vk_dolde_setzen ändern sich erst, wenn jemand eine Dolde mit dem Konto verbunden hat.
--
-- GELAUFEN: 01.01.2027, Migration „konto_dolde“.
--
-- Gäste finden ihre Dolde weiter über den Namen. Eine Dolde, die zu einem Konto gehört, bekommt dagegen nur noch, wer
-- angemeldet ist oder den Schlüssel auf dem Handy hat. So kann ein zweiter Niels sie nicht erwischen.

begin;

-- Kein grant update: Die Spalte setzt nur konto_dolde_setzen.
alter table public.profile add column dolde_id uuid unique references public.dolden(id) on delete set null;

create function private.dolde_frei(p_dolde uuid) returns boolean
language sql stable security definer set search_path = '' as $f$
  select not exists (select 1 from public.profile p where p.dolde_id = p_dolde and p.id is distinct from auth.uid())
$f$;

create function private.konto_name(p public.profile) returns text
language sql immutable set search_path = '' as $f$
  select left(coalesce(nullif(btrim(p.name), ''), split_part(p.email, '@', 1)), 40)
$f$;

-- Eigene Dolde samt Schlüssel; solange es keine gibt, die freien mit demselben Rufnamen für „Ist das deine?“
create function public.konto_dolde() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare p public.profile; d public.dolden;
begin
  if not private.ist_braumeister() then raise exception 'Das dürfen nur Braumeister.' using errcode = 'P0001'; end if;
  select * into p from public.profile where id = auth.uid();
  select * into d from public.dolden where id = p.dolde_id;
  if found then
    return jsonb_build_object('eigene', jsonb_build_object('id', d.id, 'token', d.token, 'name', d.name, 'profil', d.profil), 'auswahl', '[]'::jsonb);
  end if;
  return jsonb_build_object('eigene', null, 'auswahl', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'profil', x.profil))
    from (select o.id, o.name, o.profil from public.dolden o
          where private.dolde_rufname(o.name) = private.dolde_rufname(private.konto_name(p)) and private.dolde_frei(o.id)
          order by o.geaendert desc limit 12) x), '[]'::jsonb));
end $f$;

-- p_dolde verbindet eine gefundene Dolde mit dem Konto, p_profil ändert die eigene oder legt sie an.
create function public.konto_dolde_setzen(p_profil jsonb default null, p_dolde uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare p public.profile; d public.dolden;
begin
  if not private.ist_braumeister() then raise exception 'Das dürfen nur Braumeister.' using errcode = 'P0001'; end if;
  select * into p from public.profile where id = auth.uid() for update;
  if p_dolde is not null then
    select * into d from public.dolden where id = p_dolde
      and private.dolde_rufname(name) = private.dolde_rufname(private.konto_name(p)) and private.dolde_frei(id);
    if not found then raise exception 'Diese Dolde ist nicht (mehr) frei.' using errcode = 'P0002'; end if;
  elsif p_profil is null then raise exception 'Bitte eine Dolde auswählen.' using errcode = 'P0001';
  elsif p.dolde_id is not null then
    update public.dolden set profil = private.dolde_profil(p_profil), geaendert = now() where id = p.dolde_id returning * into d;
  else
    insert into public.dolden (name, profil) values (private.konto_name(p), private.dolde_profil(p_profil)) returning * into d;
  end if;
  update public.profile set dolde_id = d.id where id = p.id and dolde_id is distinct from d.id;
  return jsonb_build_object('id', d.id, 'token', d.token, 'name', d.name, 'profil', d.profil);
end $f$;

-- Wie in 21_dolden.sql, nur mit private.dolde_frei: Dolden anderer Konten sind über den Namen nicht mehr zu haben.
create or replace function public.vk_dolde_suchen(p_code text, p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v public.verkostungen := private.vk_finden(p_code); t public.teilnehmer;
begin
  t := private.vk_ich(v.id, p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'profil', x.profil, 'besetzt', x.besetzt))
    from (select d.id, d.name, d.profil, exists (select 1 from public.teilnehmer q where q.verkostung_id = v.id and q.dolde_id = d.id and q.id <> t.id) as besetzt
          from public.dolden d where private.dolde_rufname(d.name) = private.dolde_rufname(t.name) and private.dolde_frei(d.id)
          order by d.geaendert desc limit 12) x), '[]'::jsonb);
end $f$;

create or replace function public.vk_dolde_setzen(p_code text, p_token uuid, p_profil jsonb default null, p_dolde uuid default null, p_schluessel uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v public.verkostungen := private.vk_finden(p_code); t public.teilnehmer; d public.dolden;
begin
  t := private.vk_ich(v.id, p_token);
  if v.status = 'abgeschlossen' then raise exception 'Diese Verkostung ist schon abgeschlossen.' using errcode = 'P0001'; end if;
  if p_schluessel is not null then
    select * into d from public.dolden where token = p_schluessel;
    if found then update public.teilnehmer set dolde_id = null where verkostung_id = v.id and dolde_id = d.id and id <> t.id; end if;
  elsif p_dolde is not null then
    select * into d from public.dolden where id = p_dolde and private.dolde_rufname(name) = private.dolde_rufname(t.name) and private.dolde_frei(id);
    if not found then raise exception 'Diese Dolde gibt es nicht (mehr).' using errcode = 'P0002'; end if;
    if exists (select 1 from public.teilnehmer where verkostung_id = v.id and dolde_id = d.id and id <> t.id) then
      raise exception 'Diese Dolde sitzt heute schon am Tisch.' using errcode = 'P0001'; end if;
  elsif t.dolde_id is not null and p_profil is not null then
    update public.dolden set profil = private.dolde_profil(p_profil), geaendert = now() where id = t.dolde_id returning * into d;
  end if;
  if d.id is null then
    if p_profil is null then raise exception 'Bitte eine Dolde auswählen.' using errcode = 'P0001'; end if;
    insert into public.dolden (name, profil) values (t.name, private.dolde_profil(p_profil)) returning * into d;
  end if;
  update public.teilnehmer set dolde_id = d.id where id = t.id;
  return jsonb_build_object('token', d.token, 'name', d.name, 'profil', d.profil);
end $f$;

revoke execute on function private.dolde_frei(uuid), private.konto_name(public.profile) from public, anon, authenticated;
revoke execute on function public.konto_dolde(), public.konto_dolde_setzen(jsonb, uuid) from public, anon;
grant execute on function public.konto_dolde(), public.konto_dolde_setzen(jsonb, uuid) to authenticated;

commit;

-- Zurück: vk_dolde_suchen und vk_dolde_setzen aus 21_dolden.sql wiederherstellen, dann konto_dolde, konto_dolde_setzen,
-- private.konto_name, private.dolde_frei und die Spalte profile.dolde_id löschen. Die Dolden selbst bleiben.
