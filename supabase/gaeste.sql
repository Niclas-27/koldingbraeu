-- Koldingbräu – Gästeseite ohne Konto („Deine Seite“, core/gast.js) und „Gäste“ für Braumeister (core/gaeste.js)
-- Setzt supabase/core.sql, rechte.sql, konto_dolde.sql und features/tastings/schema/*.sql voraus.
--
-- GELAUFEN: 02.01.2027, im SQL-Editor.
-- WANN: darf VOR dem Veröffentlichen laufen. Neu sind zwei Tabellen, eine Spalte und Funktionen; bestehende Funktionen
-- bleiben, wie sie sind. Zwei Trigger an teilnehmer halten die Verbindung, Verkostungen laufen dabei weiter wie bisher.
--
-- Ein Gast ist eine Person über alle Abende. Der Name öffnet NIE eine Seite, denn Namen kennt jeder. Das tut nur ein
-- zufälliger Schlüssel (122 Bit) auf dem Handy oder im persönlichen Link. Der Schlüssel der Dolde taugt dafür nicht:
-- „Bist du das?“ gibt ihn jedem mit demselben Vornamen.
-- Die alten Abende sind hier nach Namen zusammengelegt. Das sieht niemand, bis ein Braumeister den Link verschickt.

begin;

create table public.gaeste (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 40),
  dolde_id uuid references public.dolden(id) on delete set null,
  profil_id uuid unique references public.profile(id) on delete set null,  -- mitspielende Braumeister
  angelegt timestamptz not null default now()
);
-- Mehrere Schlüssel je Gast: Beim Zusammenführen behält so auch das neue Handy seinen.
create table public.gast_schluessel (
  schluessel uuid primary key default gen_random_uuid(),
  gast_id uuid not null references public.gaeste(id) on delete cascade,
  angelegt timestamptz not null default now()
);
alter table public.gaeste enable row level security;
alter table public.gast_schluessel enable row level security;
revoke all on public.gaeste, public.gast_schluessel from anon, authenticated;  -- alles läuft über die Funktionen unten
create index on public.gaeste (dolde_id);
create index on public.gast_schluessel (gast_id);

alter table public.teilnehmer add column gast_id uuid references public.gaeste(id) on delete set null;
create index on public.teilnehmer (gast_id);

-- ---------- Bisherige Teilnahmen: gleicher Name = gleiche Person, am selben Abend aber nie zweimal ----------
do $$
declare t record; g uuid;
begin
  for t in select q.id, q.verkostung_id, btrim(q.name) as name from public.teilnehmer q join public.verkostungen v on v.id = q.verkostung_id
           order by v.datum, q.angelegt, q.id loop
    select x.id into g from public.gaeste x where lower(x.name) = lower(t.name)
      and not exists (select 1 from public.teilnehmer q where q.gast_id = x.id and q.verkostung_id = t.verkostung_id)
      order by x.angelegt, x.id limit 1;
    if g is null then insert into public.gaeste (name, angelegt) values (t.name, clock_timestamp()) returning id into g; end if;
    update public.teilnehmer set gast_id = g where id = t.id;
  end loop;
  update public.gaeste g set dolde_id = (select q.dolde_id from public.teilnehmer q where q.gast_id = g.id and q.dolde_id is not null order by q.angelegt desc limit 1);
  -- Braumeister finden ihre Abende über das Konto: der Gast mit demselben Vornamen und den meisten Abenden
  update public.gaeste g set profil_id = x.profil from (
    select distinct on (p.id) p.id as profil, k.id as gast from public.profile p
      join public.gaeste k on private.dolde_rufname(k.name) = private.dolde_rufname(p.name)
      where p.rolle is not null and (select count(*) from public.profile q where q.rolle is not null and private.dolde_rufname(q.name) = private.dolde_rufname(p.name)) = 1
      order by p.id, (select count(*) from public.teilnehmer q where q.gast_id = k.id) desc, k.angelegt) x
    where g.id = x.gast;
end $$;

-- ---------- Jede Teilnahme gehört zu einem Gast, Gäste ohne Teilnahme verschwinden ----------
create function private.teilnehmer_gast() returns trigger language plpgsql security definer set search_path = '' as $f$
begin
  if new.gast_id is null then
    insert into public.gaeste (name, dolde_id) values (btrim(new.name), new.dolde_id) returning id into new.gast_id;
  end if;
  return new;
end $f$;
create trigger teilnehmer_gast before insert on public.teilnehmer for each row execute function private.teilnehmer_gast();

create function private.teilnehmer_gast_nach() returns trigger language plpgsql security definer set search_path = '' as $f$
begin
  if tg_op = 'UPDATE' and new.dolde_id is not null and new.dolde_id is distinct from old.dolde_id then
    update public.gaeste set dolde_id = new.dolde_id where id = new.gast_id;
  end if;
  if old.gast_id is not null and (tg_op = 'DELETE' or new.gast_id is distinct from old.gast_id) then
    delete from public.gaeste g where g.id = old.gast_id and not exists (select 1 from public.teilnehmer t where t.gast_id = g.id);
  end if;
  return null;
end $f$;
create trigger teilnehmer_gast_nach after delete or update of gast_id, dolde_id on public.teilnehmer for each row execute function private.teilnehmer_gast_nach();

-- ---------- Helfer ----------
create function private.gast_von(p_schluessel uuid) returns public.gaeste
language plpgsql stable security definer set search_path = '' as $f$
declare g public.gaeste;
begin
  select x.* into g from public.gaeste x join public.gast_schluessel s on s.gast_id = x.id where s.schluessel = p_schluessel;
  if not found then raise exception 'Dieser Link gilt nicht mehr. Frag die Braumeister nach einem neuen.' using errcode = 'P0002'; end if;
  return g;
end $f$;

-- Abende eines Gastes, neueste zuerst. Nur abgeschlossene: Vorher wäre bei Blindverkostungen das Bier verraten.
create function private.gast_abende(p_gast uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'titel', v.titel, 'datum', v.datum,
    'biere', coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'brauerei', b.brauerei, 'eigen', b.eigen, 'stil', s.name,
                 'bild_kronkorken', b.bild_kronkorken, 'bild_flasche', b.bild_flasche, 'note', w.note, 'kommentar', w.kommentar) order by w.note desc, p.nummer)
               from public.bewertungen w join public.proben p on p.id = w.probe_id join public.biere b on b.id = p.bier_id
               left join public.bierstile s on s.id = b.stil_id where w.teilnehmer_id = t.id), '[]'::jsonb)) order by v.datum desc, v.angelegt desc, t.angelegt desc), '[]'::jsonb)
  from public.teilnehmer t join public.verkostungen v on v.id = t.verkostung_id where t.gast_id = p_gast and v.status = 'abgeschlossen'
$f$;

-- Der Avatar gilt auch für die Abende, an denen es noch keinen gab. Je Verkostung sitzt eine Dolde nur einmal am Tisch.
create function private.gast_dolde_verteilen(p_gast uuid) returns void
language sql volatile security definer set search_path = '' as $f$
  update public.teilnehmer t set dolde_id = g.dolde_id from public.gaeste g
  where g.id = p_gast and t.gast_id = g.id and t.dolde_id is null and g.dolde_id is not null
    and not exists (select 1 from public.teilnehmer q where q.verkostung_id = t.verkostung_id and q.dolde_id = g.dolde_id)
    and t.id = (select q.id from public.teilnehmer q where q.verkostung_id = t.verkostung_id and q.gast_id = g.id and q.dolde_id is null order by q.angelegt, q.id limit 1)
$f$;

-- ---------- Für Gäste ----------
-- Nach dem Beitreten: Das Handy schickt den Schlüssel mit, den es zu diesem Namen schon hat. Ohne Schlüssel beginnt eine
-- neue Seite, auch wenn es den Namen schon gibt; zusammenführen kann sie nur ein Braumeister.
-- Nur solange der Abend läuft, sonst kämen alte Zugänge an die nach Namen zusammengelegten Abende.
create function public.vk_gast_merken(p_code text, p_token uuid, p_schluessel uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare v public.verkostungen := private.vk_finden(p_code); t public.teilnehmer; ziel uuid; k uuid; p public.profile;
begin
  t := private.vk_ich(v.id, p_token);
  if v.status <> 'laeuft' then raise exception 'Das geht nur, solange die Verkostung läuft.' using errcode = 'P0001'; end if;
  select * into p from public.profile where id = auth.uid() and rolle is not null and private.dolde_rufname(name) = private.dolde_rufname(t.name);
  if p.id is not null then                        -- angemeldeter Braumeister unter eigenem Namen: gehört zum Konto
    select id into ziel from public.gaeste where profil_id = p.id;
    if ziel is null then update public.gaeste set profil_id = p.id where id = t.gast_id and profil_id is null; end if;
  elsif p_schluessel is not null then
    select gast_id into ziel from public.gast_schluessel where schluessel = p_schluessel;
    if ziel is not null then k := p_schluessel; end if;
  end if;
  if ziel is not null and ziel <> t.gast_id then update public.teilnehmer set gast_id = ziel where id = t.id; end if;
  if p.id is not null then return null; end if;
  if k is null then
    select schluessel into k from public.gast_schluessel where gast_id = t.gast_id order by angelegt limit 1;
    if k is null then insert into public.gast_schluessel (gast_id) values (t.gast_id) returning schluessel into k; end if;
  end if;
  return jsonb_build_object('schluessel', k, 'name', (select g.name from public.gaeste g join public.gast_schluessel s on s.gast_id = g.id where s.schluessel = k));
end $f$;

create function public.gast_seite(p_schluessel uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare g public.gaeste := private.gast_von(p_schluessel); d public.dolden;
begin
  select * into d from public.dolden where id = g.dolde_id;
  return jsonb_build_object('name', g.name, 'profil', d.profil, 'dolde_token', d.token, 'abende', private.gast_abende(g.id));
end $f$;

create function public.gast_avatar(p_schluessel uuid, p_profil jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare g public.gaeste := private.gast_von(p_schluessel); d public.dolden;
begin
  if p_profil is null then raise exception 'Bitte einen Avatar auswählen.' using errcode = 'P0001'; end if;
  perform 1 from public.gaeste where id = g.id for update;   -- zwei schnelle Aufrufe legen sonst zwei Dolden an
  select dolde_id into g.dolde_id from public.gaeste where id = g.id;
  update public.dolden set profil = private.dolde_profil(p_profil), geaendert = now() where id = g.dolde_id returning * into d;
  if d.id is null then
    insert into public.dolden (name, profil) values (g.name, private.dolde_profil(p_profil)) returning * into d;
    update public.gaeste set dolde_id = d.id where id = g.id;
    perform private.gast_dolde_verteilen(g.id);
  end if;
  return jsonb_build_object('token', d.token, 'name', d.name, 'profil', d.profil);
end $f$;

-- Ändert den Namen der Seite und des Avatars. Auf den Ergebnisseiten bleibt der Name von damals.
create function public.gast_name(p_schluessel uuid, p_name text) returns text
language plpgsql volatile security definer set search_path = '' as $f$
declare g public.gaeste := private.gast_von(p_schluessel); n text := btrim(coalesce(p_name, ''));
begin
  if length(n) < 1 or length(n) > 40 then raise exception 'Bitte einen Namen mit 1 bis 40 Zeichen eingeben.' using errcode = 'P0001'; end if;
  update public.gaeste set name = n where id = g.id;
  update public.dolden set name = n where id = g.dolde_id;
  return n;
end $f$;

-- ---------- Für Braumeister ----------
create function public.konto_abende() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce((select private.gast_abende(g.id) from public.gaeste g where g.profil_id = auth.uid()), '[]'::jsonb)
$f$;

create function private.gaeste_nur_leitung() returns void language plpgsql stable security definer set search_path = '' as $f$
begin
  if not private.darf('verkostungen') then raise exception 'Gäste verwalten ist für dich nicht freigeschaltet.' using errcode = 'P0001'; end if;
end $f$;

create function public.gaeste_liste() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
begin
  perform private.gaeste_nur_leitung();
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'konto', g.profil_id is not null,
      'profil', coalesce((select d.profil from public.profile p join public.dolden d on d.id = p.dolde_id where p.id = g.profil_id), (select d.profil from public.dolden d where d.id = g.dolde_id)),
      'link', exists (select 1 from public.gast_schluessel s where s.gast_id = g.id),
      'abende', (select coalesce(jsonb_agg(jsonb_build_object('teilnehmer_id', t.id, 'verkostung_id', v.id, 'titel', v.titel, 'datum', v.datum, 'name', t.name,
                   'anzahl', (select count(*) from public.bewertungen w where w.teilnehmer_id = t.id)) order by v.datum desc, v.angelegt desc, t.angelegt desc), '[]'::jsonb)
                 from public.teilnehmer t join public.verkostungen v on v.id = t.verkostung_id where t.gast_id = g.id)) order by lower(g.name), g.angelegt)
    from public.gaeste g), '[]'::jsonb);
end $f$;

-- Neuer persönlicher Link; alle bisherigen Schlüssel dieses Gastes gelten danach nicht mehr.
create function public.gast_link(p_gast uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $f$
declare k uuid;
begin
  perform private.gaeste_nur_leitung();
  if not exists (select 1 from public.gaeste where id = p_gast) then raise exception 'Diesen Gast gibt es nicht (mehr).' using errcode = 'P0002'; end if;
  delete from public.gast_schluessel where gast_id = p_gast;
  insert into public.gast_schluessel (gast_id) values (p_gast) returning schluessel into k;
  return k;
end $f$;

-- p_von geht in p_nach auf: Abende, Schlüssel und, wenn dort noch keiner ist, der Avatar.
create function public.gast_zusammenfuehren(p_von uuid, p_nach uuid) returns void
language plpgsql volatile security definer set search_path = '' as $f$
declare a public.gaeste; b public.gaeste;
begin
  perform private.gaeste_nur_leitung();
  select * into a from public.gaeste where id = p_von for update;
  select * into b from public.gaeste where id = p_nach for update;
  if a.id is null or b.id is null or a.id = b.id then raise exception 'Diesen Gast gibt es nicht (mehr).' using errcode = 'P0002'; end if;
  if a.profil_id is not null and b.profil_id is not null then raise exception 'Beide gehören zu einem Konto.' using errcode = 'P0001'; end if;
  update public.gast_schluessel set gast_id = b.id where gast_id = a.id;
  update public.gaeste set profil_id = null where id = a.id;
  update public.gaeste set profil_id = coalesce(b.profil_id, a.profil_id), dolde_id = coalesce(b.dolde_id, a.dolde_id) where id = b.id;
  update public.teilnehmer set gast_id = b.id where gast_id = a.id;   -- der Trigger löscht danach den leeren Gast
  perform private.gast_dolde_verteilen(b.id);
end $f$;

-- Ein Abend gehört doch zu jemand anderem: wird ein eigener Gast, ohne Link und ohne den Avatar.
create function public.gast_abtrennen(p_teilnehmer uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $f$
declare t public.teilnehmer; neu uuid;
begin
  perform private.gaeste_nur_leitung();
  select * into t from public.teilnehmer where id = p_teilnehmer for update;
  if t.id is null then raise exception 'Diesen Teilnehmer gibt es nicht (mehr).' using errcode = 'P0002'; end if;
  if (select count(*) from public.teilnehmer where gast_id = t.gast_id) < 2 then raise exception 'Das ist der einzige Abend dieses Gastes.' using errcode = 'P0001'; end if;
  insert into public.gaeste (name) values (btrim(t.name)) returning id into neu;
  update public.teilnehmer set gast_id = neu,
    dolde_id = case when dolde_id = (select dolde_id from public.gaeste where id = t.gast_id) then null else dolde_id end where id = t.id;
  update public.gaeste g set dolde_id = (select dolde_id from public.teilnehmer where id = t.id) where g.id = neu;
  return neu;
end $f$;

-- ---------- Rechte ----------
revoke execute on function private.teilnehmer_gast(), private.teilnehmer_gast_nach(), private.gast_von(uuid), private.gast_abende(uuid),
  private.gast_dolde_verteilen(uuid), private.gaeste_nur_leitung() from public, anon, authenticated;
revoke execute on function public.vk_gast_merken(text, uuid, uuid), public.gast_seite(uuid), public.gast_avatar(uuid, jsonb), public.gast_name(uuid, text) from public;
grant execute on function public.vk_gast_merken(text, uuid, uuid), public.gast_seite(uuid), public.gast_avatar(uuid, jsonb), public.gast_name(uuid, text) to anon, authenticated;
revoke execute on function public.konto_abende(), public.gaeste_liste(), public.gast_link(uuid), public.gast_zusammenfuehren(uuid, uuid), public.gast_abtrennen(uuid) from public, anon;
grant execute on function public.konto_abende(), public.gaeste_liste(), public.gast_link(uuid), public.gast_zusammenfuehren(uuid, uuid), public.gast_abtrennen(uuid) to authenticated;

commit;

-- Zurück: Trigger teilnehmer_gast und teilnehmer_gast_nach, die Funktionen oben, die Spalte teilnehmer.gast_id und die
-- Tabellen gast_schluessel und gaeste löschen. Verkostungen, Bewertungen und Avatare bleiben.
