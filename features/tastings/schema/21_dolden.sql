-- Hopfendolden: Avatare der Verkoster, wiederzufinden über den Namen (27.12.2026)
--
-- Nur hinzufügend: neue Tabelle, neue Spalte, neue Funktionen. Kann vor dem Veröffentlichen laufen; ohne diese Datei
-- zeigt die Oberfläche einfach keine Dolden. Ausgeführt am 27.12.2026 (Migration „dolden“).
--
-- Seit 01.01.2027 ersetzt supabase/konto_dolde.sql vk_dolde_suchen und vk_dolde_setzen (Dolden von Konten).
--
-- Eine Dolde gehört zu keinem Konto. Wer an einer Verkostung teilnimmt, findet sie über den eigenen Namen wieder
-- (Entscheidung Niels, 27.12.2026: der Name reicht). Das eigene Handy merkt sich dazu den Schlüssel (token).

create table public.dolden (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 40),
  profil jsonb not null check (jsonb_typeof(profil) = 'object' and length(profil::text) <= 500),
  token uuid not null unique default gen_random_uuid(),
  angelegt timestamptz not null default now(),
  geaendert timestamptz not null default now()
);
alter table public.dolden enable row level security;
revoke all on public.dolden from anon, authenticated;
-- Der Schlüssel (token) ist bewusst nicht lesbar, auch nicht für Braumeister.
grant select (id, name, profil, angelegt, geaendert) on public.dolden to authenticated;
grant delete on public.dolden to authenticated;
create policy "Braumeister sehen Dolden" on public.dolden for select to authenticated using (private.ist_braumeister());
create policy "Braumeister löschen Dolden" on public.dolden for delete to authenticated using (private.ist_braumeister());

alter table public.teilnehmer add column dolde_id uuid references public.dolden(id) on delete set null;
-- Jede Dolde sitzt je Verkostung nur einmal am Tisch
create unique index teilnehmer_dolde_einmal on public.teilnehmer (verkostung_id, dolde_id) where dolde_id is not null;
create index on public.teilnehmer (dolde_id);

-- Vergleich über den Vornamen: „Niels“ findet auch „Niels F.“
create function private.dolde_rufname(p_name text) returns text
language sql immutable set search_path = '' as $f$ select lower(split_part(btrim(p_name), ' ', 1)) $f$;
create index on public.dolden (private.dolde_rufname(name));

create function private.dolde_profil(p jsonb) returns jsonb
language sql immutable set search_path = '' as $f$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) e
  where e.key in ('farbe', 'gesicht', 'wimpern', 'frisur', 'bart', 'haar', 'schleife', 'korken', 'brille', 'krug')
    and jsonb_typeof(e.value) in ('string', 'number', 'boolean') and length(e.value::text) <= 24
$f$;

create function private.vk_ich(p_verkostung uuid, p_token uuid) returns public.teilnehmer
language plpgsql stable security definer set search_path = '' as $f$
declare t public.teilnehmer;
begin
  select * into t from public.teilnehmer where verkostung_id = p_verkostung and token = p_token;
  if not found then raise exception 'Du bist bei dieser Verkostung nicht angemeldet.' using errcode = 'P0001'; end if;
  return t;
end $f$;

-- „Bist du das?“: Dolden mit demselben Rufnamen wie der angemeldete Teilnehmer
create function public.vk_dolde_suchen(p_code text, p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v public.verkostungen := private.vk_finden(p_code); t public.teilnehmer;
begin
  t := private.vk_ich(v.id, p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'profil', x.profil, 'besetzt', x.besetzt))
    from (select d.id, d.name, d.profil, exists (select 1 from public.teilnehmer q where q.verkostung_id = v.id and q.dolde_id = d.id and q.id <> t.id) as besetzt
          from public.dolden d where private.dolde_rufname(d.name) = private.dolde_rufname(t.name)
          order by d.geaendert desc limit 12) x), '[]'::jsonb);
end $f$;

-- Dolde an den Tisch setzen. Genau einer der Wege:
--   p_schluessel  das eigene Handy kennt die Dolde noch (sie zieht notfalls vom alten Platz um); ist sie gelöscht, gilt p_profil
--   p_dolde       aus „Bist du das?“ ausgewählt
--   p_profil      eigene Dolde ändern oder, wenn es noch keine gibt, neu anlegen
create function public.vk_dolde_setzen(p_code text, p_token uuid, p_profil jsonb default null, p_dolde uuid default null, p_schluessel uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v public.verkostungen := private.vk_finden(p_code); t public.teilnehmer; d public.dolden;
begin
  t := private.vk_ich(v.id, p_token);
  if v.status = 'abgeschlossen' then raise exception 'Diese Verkostung ist schon abgeschlossen.' using errcode = 'P0001'; end if;
  if p_schluessel is not null then
    select * into d from public.dolden where token = p_schluessel;
    if found then update public.teilnehmer set dolde_id = null where verkostung_id = v.id and dolde_id = d.id and id <> t.id; end if;
  elsif p_dolde is not null then
    select * into d from public.dolden where id = p_dolde and private.dolde_rufname(name) = private.dolde_rufname(t.name);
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

-- Wer sitzt am Tisch? Mit dem Code sieht man die Dolden, die Namen dazu nur als Teilnehmer oder Braumeister.
create function public.vk_tisch(p_code text, p_token uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v public.verkostungen := private.vk_finden(p_code); ich uuid; darf boolean; soll integer;
begin
  if p_token is not null then select id into ich from public.teilnehmer where verkostung_id = v.id and token = p_token; end if;
  darf := ich is not null or coalesce(private.ist_braumeister(), false);
  select count(*) into soll from public.proben where verkostung_id = v.id;
  return coalesce((select jsonb_agg(jsonb_build_object('name', case when darf then t.name end, 'profil', d.profil, 'ich', t.id is not distinct from ich,
      'fertig', soll > 0 and (select count(*) from public.bewertungen w where w.teilnehmer_id = t.id) >= soll) order by t.angelegt, t.id)
    from public.teilnehmer t left join public.dolden d on d.id = t.dolde_id where t.verkostung_id = v.id), '[]'::jsonb);
end $f$;

revoke execute on function private.dolde_rufname(text), private.dolde_profil(jsonb), private.vk_ich(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.vk_dolde_suchen(text, uuid), public.vk_dolde_setzen(text, uuid, jsonb, uuid, uuid), public.vk_tisch(text, uuid) from public;
grant execute on function public.vk_dolde_suchen(text, uuid), public.vk_dolde_setzen(text, uuid, jsonb, uuid, uuid), public.vk_tisch(text, uuid) to anon, authenticated;
