-- Koldingbräu – Nasenspiel „Nase des Abends“ (26.12.2026)
--
-- Nur hinzufügend (neue Tabellen und Funktionen), stört den Live-Stand nicht: vor dem Veröffentlichen ausführen.
--
-- Spieler haben keinen Tabellenzugriff, sie arbeiten nur über die nase_*-Funktionen mit dem Code des Spiels (QR-Code) und
-- ihrem persönlichen Schlüssel. Welcher Buchstabe zu welchem Duft gehört, bekommt vor der Auflösung NIEMAND zu sehen,
-- auch Braumeister und Admin nicht (keine Leserechte auf nase_flaschen.aroma_nr) – sie raten selbst mit. Einzige Ausnahme
-- ist nase_kleben() beim Bekleben der Fläschchen, und das nur, solange das Spiel in Vorbereitung ist.

-- Die zwölf Düfte des Aromasets (nr = Nummer auf dem Fläschchen) und vier Nieten, die nur auf der Aromaliste stehen.
-- richtungen: Kacheln aus dem Bewertungsbogen, die als „richtige Richtung“ zählen. synonyme: Wortanfänge (klein, ä → ae),
-- an denen ein blinder Tipp als genau getroffen gilt.
create table private.nase_aromen (
  nr smallint primary key,
  name text not null unique,
  richtungen text[] not null default '{}',
  synonyme text[] not null default '{}'
);
alter table private.nase_aromen enable row level security;
revoke all on private.nase_aromen from public, anon, authenticated;
insert into private.nase_aromen (nr, name, richtungen, synonyme) values
  (1,  'Orange',                  '{zitronig,obstig}',   '{orange,apfelsine}'),
  (2,  'Pfirsich',                '{obstig}',            '{pfirsich,nektarine}'),
  (3,  'Banane',                  '{tropisch,obstig}',   '{banane}'),
  (4,  'Schwarze Johannisbeere',  '{obstig}',            '{johannisbeer,cassis,schwarze johannisbeer}'),
  (5,  'Nelke',                   '{würzig}',            '{nelke,gewuerznelke}'),
  (6,  'Heu',                     '{kräuterig}',         '{heu,stroh}'),
  (7,  'Kiefernharz',             '{kräuterig}',         '{kiefer,harz,baumharz,pinie,tannenharz}'),
  (8,  'Rauch',                   '{würzig,röstig}',     '{rauch,raeucher,lagerfeuer,geraeuchert}'),
  (9,  'Honig',                   '{karamellig,blumig}', '{honig,bienenhonig,bluetenhonig}'),
  (10, 'Keks',                    '{brotig,karamellig}', '{keks,butterkeks,biskuit,plaetzchen,gebaeck}'),
  (11, 'Kaffee',                  '{röstig}',            '{kaffee,espresso,mokka}'),
  (12, 'Brotkruste',              '{brotig,röstig}',     '{brot,kruste,schwarzbrot}'),
  (101, 'Apfel', '{}', '{}'), (102, 'Karamell', '{}', '{}'), (103, 'Nasser Hund', '{}', '{}'), (104, 'Vanille', '{}', '{}');

-- phase: vorbereitung (kleben) → offen (anmelden) → je Runde: blind → liste → aufloesung (Fläschchen für Fläschchen) →
-- rang → je Finalfläschchen: flunkern → waehlen → flunkerende → ende
-- stand zählt jeden Schritt; aktuell = Position des Fläschchens, um das es gerade geht; bis einschließlich offen_bis ist aufgelöst.
create table public.nase_spiele (
  id uuid primary key default gen_random_uuid(),
  titel text not null check (length(trim(titel)) between 1 and 100),
  code text not null unique default 'nase-' || left(private.zufallscode(), 7),
  runden smallint not null default 1 check (runden in (1, 2)),
  phase text not null default 'vorbereitung' check (phase in
    ('vorbereitung','offen','blind','liste','aufloesung','rang','flunkern','waehlen','flunkerende','ende')),
  runde smallint not null default 0,
  aktuell smallint not null default 0,
  offen_bis smallint not null default 0,
  stand integer not null default 0,
  angelegt timestamptz not null default now(),
  angelegt_von uuid references public.profile(id) on delete set null default auth.uid()
);
create index on public.nase_spiele (angelegt_von);

create table public.nase_flaschen (
  id uuid primary key default gen_random_uuid(),
  spiel_id uuid not null references public.nase_spiele(id) on delete cascade,
  position smallint not null,
  buchstabe text not null,
  runde smallint not null,          -- 0 = Flunker-Finale
  aroma_nr smallint not null,       -- geheim, siehe oben
  unique (spiel_id, position), unique (spiel_id, aroma_nr)
);

create table public.nase_spieler (
  id uuid primary key default gen_random_uuid(),
  spiel_id uuid not null references public.nase_spiele(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  nase text not null check (nase in ('knolle','stups','haken','ruessel','schnauze','karotte')),
  token uuid not null unique default gen_random_uuid(),
  angelegt timestamptz not null default now()
);
create index on public.nase_spieler (spiel_id);

create table public.nase_tipps (
  id uuid primary key default gen_random_uuid(),
  spieler_id uuid not null references public.nase_spieler(id) on delete cascade,
  flasche_id uuid not null references public.nase_flaschen(id) on delete cascade,
  richtung text check (length(richtung) <= 30),
  genau text check (length(genau) <= 40),
  erinnert text check (length(erinnert) <= 80),
  joker boolean not null default false,
  aroma text check (length(aroma) <= 40),
  unique (spieler_id, flasche_id)
);
create index on public.nase_tipps (flasche_id);

create table public.nase_prosts (
  tipp_id uuid not null references public.nase_tipps(id) on delete cascade,
  spieler_id uuid not null references public.nase_spieler(id) on delete cascade,
  flasche_id uuid not null references public.nase_flaschen(id) on delete cascade,
  primary key (spieler_id, flasche_id)   -- ein Prost je Fläschchen
);
create index on public.nase_prosts (tipp_id);
create index on public.nase_prosts (flasche_id);

create table public.nase_optionen (
  id uuid primary key default gen_random_uuid(),
  flasche_id uuid not null references public.nase_flaschen(id) on delete cascade,
  text text not null,
  echt boolean not null default false
);
create index on public.nase_optionen (flasche_id);

create table public.nase_luegen (
  spieler_id uuid not null references public.nase_spieler(id) on delete cascade,
  flasche_id uuid not null references public.nase_flaschen(id) on delete cascade,
  text text not null check (length(text) between 1 and 40),
  option_id uuid references public.nase_optionen(id) on delete set null,
  primary key (spieler_id, flasche_id)
);
create index on public.nase_luegen (flasche_id);
create index on public.nase_luegen (option_id);

create table public.nase_stimmen (
  spieler_id uuid not null references public.nase_spieler(id) on delete cascade,
  flasche_id uuid not null references public.nase_flaschen(id) on delete cascade,
  option_id uuid not null references public.nase_optionen(id) on delete cascade,
  primary key (spieler_id, flasche_id)
);
create index on public.nase_stimmen (flasche_id);
create index on public.nase_stimmen (option_id);

-- Rechte: alles entziehen; Braumeister lesen nur die Spiele selbst, der Admin löscht
revoke all on public.nase_spiele, public.nase_flaschen, public.nase_spieler, public.nase_tipps, public.nase_prosts,
  public.nase_optionen, public.nase_luegen, public.nase_stimmen from anon, authenticated;
alter table public.nase_spiele enable row level security;
alter table public.nase_flaschen enable row level security;
alter table public.nase_spieler enable row level security;
alter table public.nase_tipps enable row level security;
alter table public.nase_prosts enable row level security;
alter table public.nase_optionen enable row level security;
alter table public.nase_luegen enable row level security;
alter table public.nase_stimmen enable row level security;
grant select, delete on public.nase_spiele to authenticated;
create policy "Braumeister sehen Nasenspiele" on public.nase_spiele for select to authenticated using (private.ist_braumeister());
create policy "Admin löscht Nasenspiele" on public.nase_spiele for delete to authenticated using (private.ist_admin());

-- ---------- Interne Helfer ----------

-- klein, Umlaute aufgelöst, nur Buchstaben und einfache Leerzeichen: „Gewürz-Nelke!“ → „gewuerz nelke“
create function private.nase_norm(t text) returns text language sql immutable set search_path = '' as $f$
  select trim(regexp_replace(replace(replace(replace(replace(lower(coalesce(t, '')), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'), '[^a-z]+', ' ', 'g'))
$f$;

create function private.nase_genau(p_text text, p_nr smallint) returns boolean language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from private.nase_aromen a, unnest(a.synonyme) s
                 where a.nr = p_nr and (' ' || private.nase_norm(p_text)) like ('% ' || s || '%'))
$f$;

create function private.nase_finden(p_code text) returns public.nase_spiele
language plpgsql stable security definer set search_path = '' as $f$
declare s public.nase_spiele;
begin
  select * into s from public.nase_spiele where code = lower(trim(p_code));
  if not found then raise exception 'Dieses Nasenspiel gibt es nicht (mehr).' using errcode = 'P0002'; end if;
  return s;
end $f$;

create function private.nase_ich(p_spiel uuid, p_token uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $f$
declare i uuid;
begin
  select id into i from public.nase_spieler where spiel_id = p_spiel and token = p_token;
  if i is null then raise exception 'Bitte zuerst mit deinem Namen mitmachen.' using errcode = 'P0001'; end if;
  return i;
end $f$;

create function private.nase_nur_braumeister() returns void language plpgsql stable security definer set search_path = '' as $f$
begin
  if not private.ist_braumeister() then raise exception 'Das dürfen nur Braumeister.' using errcode = 'P0001'; end if;
end $f$;

-- Punkte je Spieler und Fläschchen, nur für schon aufgelöste Fläschchen
create function private.nase_wertung(p_spiel uuid) returns table (spieler_id uuid, pos smallint, genau boolean, richtung boolean,
  liste boolean, niete boolean, gefunden boolean, versehentlich boolean, reingelegt integer, punkte integer)
language sql stable security definer set search_path = '' as $f$
  select x.sid, x.position, x.genau, x.richtung, x.liste, x.niete, x.gefunden, x.versehentlich, x.reingelegt,
    ((case when x.genau then 2 when x.richtung then 1 else 0 end) + (case when x.liste then 1 else 0 end)) * (case when x.joker then 2 else 1 end)
    + (case when x.gefunden then 2 else 0 end) + (case when x.versehentlich then 2 else 0 end) + x.reingelegt
  from (
    select p.id as sid, f.position,
      f.runde > 0 and private.nase_genau(t.genau, f.aroma_nr) as genau,
      f.runde > 0 and coalesce(t.richtung = any(a.richtungen), false) as richtung,
      f.runde > 0 and coalesce(t.aroma = a.name, false) as liste,
      coalesce(t.aroma in (select n.name from private.nase_aromen n where n.nr > 100), false) as niete,
      coalesce(t.joker, false) as joker,
      coalesce(o.echt, false) as gefunden,
      coalesce(lo.echt, false) as versehentlich,
      case when lo.echt is false then (select count(*)::integer from public.nase_stimmen z where z.option_id = l.option_id and z.spieler_id <> p.id) else 0 end as reingelegt
    from public.nase_spiele s
    join public.nase_flaschen f on f.spiel_id = s.id and f.position <= s.offen_bis
    join private.nase_aromen a on a.nr = f.aroma_nr
    join public.nase_spieler p on p.spiel_id = s.id
    left join public.nase_tipps t on t.spieler_id = p.id and t.flasche_id = f.id
    left join public.nase_stimmen st on st.spieler_id = p.id and st.flasche_id = f.id
    left join public.nase_optionen o on o.id = st.option_id
    left join public.nase_luegen l on l.spieler_id = p.id and l.flasche_id = f.id
    left join public.nase_optionen lo on lo.id = l.option_id
    where s.id = p_spiel) x
$f$;

-- ---------- Spielleitung (Braumeister) ----------

-- Kurz: 6 Fläschchen + 2 im Finale. Lang: zweimal 5 + 2 im Finale. Die Düfte werden jedes Mal neu ausgelost.
create function public.nase_anlegen(p_titel text, p_lang boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; n integer := case when p_lang then 12 else 8 end; je integer := case when p_lang then 5 else 6 end;
  t text := trim(coalesce(p_titel, ''));
begin
  perform private.nase_nur_braumeister();
  if length(t) < 1 or length(t) > 100 then raise exception 'Bitte einen Titel mit 1 bis 100 Zeichen eingeben.' using errcode = 'P0001'; end if;
  insert into public.nase_spiele (titel, runden) values (t, case when p_lang then 2 else 1 end) returning * into s;
  insert into public.nase_flaschen (spiel_id, position, buchstabe, runde, aroma_nr)
  select s.id, x.i, substr('ABCDEFGHJKLM', x.i::integer, 1), case when x.i > n - 2 then 0 else (x.i - 1) / je + 1 end, x.nr
  from (select a.nr, row_number() over (order by gen_random_uuid()) as i from private.nase_aromen a where a.nr <= 12) x
  where x.i <= n;
  return jsonb_build_object('id', s.id, 'code', s.code);
end $f$;

-- Für die Klebehand: Auf welche Flaschennummer kommt dieser Buchstabe? Nur in der Vorbereitung.
create function public.nase_kleben(p_spiel uuid, p_position integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare r jsonb;
begin
  perform private.nase_nur_braumeister();
  select jsonb_build_object('nr', f.aroma_nr) into r from public.nase_flaschen f join public.nase_spiele s on s.id = f.spiel_id
    where f.spiel_id = p_spiel and f.position = p_position and s.phase = 'vorbereitung';
  if r is null then raise exception 'Die Fläschchen sind schon beklebt, jetzt wird nichts mehr verraten.' using errcode = 'P0001'; end if;
  return r;
end $f$;

-- Einen Schritt weiter. p_stand = der Stand, den die Spielleitung gerade sieht: ein doppelter Tipp überspringt so nichts.
create function public.nase_weiter(p_code text, p_stand integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; f public.nase_flaschen; n public.nase_flaschen; echt uuid; r record; oid uuid;
begin
  perform private.nase_nur_braumeister();
  select * into s from public.nase_spiele where id = (private.nase_finden(p_code)).id for update;
  if s.stand <> p_stand then return jsonb_build_object('stand', s.stand); end if;
  select * into f from public.nase_flaschen where spiel_id = s.id and position = s.aktuell;
  select * into n from public.nase_flaschen where spiel_id = s.id and position = s.aktuell + 1;

  if s.phase = 'vorbereitung' then s.phase := 'offen';
  elsif s.phase = 'offen' then
    if not exists (select 1 from public.nase_spieler where spiel_id = s.id) then
      raise exception 'Es macht noch niemand mit.' using errcode = 'P0001'; end if;
    s.phase := 'blind'; s.runde := 1;
  elsif s.phase = 'blind' then s.phase := 'liste';
  elsif s.phase = 'liste' then s.phase := 'aufloesung'; s.aktuell := s.offen_bis + 1; s.offen_bis := s.aktuell;
  elsif s.phase = 'aufloesung' then
    if n.runde = s.runde then s.aktuell := n.position; s.offen_bis := n.position; else s.phase := 'rang'; end if;
  elsif s.phase = 'rang' then
    if s.runde < s.runden then s.phase := 'blind'; s.runde := s.runde + 1;
    else s.phase := 'flunkern'; s.aktuell := n.position; end if;
  elsif s.phase = 'flunkern' then
    -- Aus den Lügen werden Bierdeckel: gleiche Texte zusammengefasst, der echte Duft gemischt darunter, mindestens vier
    insert into public.nase_optionen (flasche_id, text, echt) select f.id, a.name, true from private.nase_aromen a where a.nr = f.aroma_nr returning id into echt;
    for r in select private.nase_norm(l.text) as norm, min(l.text) as text from public.nase_luegen l where l.flasche_id = f.id group by 1 loop
      if exists (select 1 from private.nase_aromen a where a.nr = f.aroma_nr and (private.nase_norm(a.name) = r.norm or r.norm = any(a.synonyme))) then
        oid := echt;   -- aus Versehen die Wahrheit gesagt
      else
        insert into public.nase_optionen (flasche_id, text) values (f.id, upper(left(r.text, 1)) || substr(r.text, 2)) returning id into oid;
      end if;
      update public.nase_luegen set option_id = oid where flasche_id = f.id and private.nase_norm(text) = r.norm;
    end loop;
    -- Fehlende Deckel erfindet die App, auch mit Namen von der Aromaliste: sonst verriete schon der Listenname den echten Duft
    insert into public.nase_optionen (flasche_id, text)
      select f.id, h.t from (
        select a.name as t from private.nase_aromen a where not exists
          (select 1 from public.nase_flaschen x where x.spiel_id = s.id and x.position <= s.aktuell and x.aroma_nr = a.nr)
        union all select unnest(array['Zimtschnecke','Bohnerwachs','Popcorn'])) h
      where not exists (select 1 from public.nase_optionen o where o.flasche_id = f.id and private.nase_norm(o.text) = private.nase_norm(h.t))
      order by gen_random_uuid()
      limit greatest(0, 4 - (select count(*) from public.nase_optionen o where o.flasche_id = f.id));
    s.phase := 'waehlen';
  elsif s.phase = 'waehlen' then s.phase := 'flunkerende'; s.offen_bis := s.aktuell;
  elsif s.phase = 'flunkerende' then
    if n.id is not null then s.phase := 'flunkern'; s.aktuell := n.position; else s.phase := 'ende'; end if;
  else raise exception 'Das Spiel ist schon zu Ende.' using errcode = 'P0001'; end if;

  update public.nase_spiele set phase = s.phase, runde = s.runde, aktuell = s.aktuell, offen_bis = s.offen_bis, stand = s.stand + 1 where id = s.id;
  return jsonb_build_object('stand', s.stand + 1);
end $f$;

-- ---------- Funktionen für Spieler ----------

create function public.nase_beitreten(p_code text, p_name text, p_nase text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; p public.nase_spieler; n text := trim(coalesce(p_name, ''));
begin
  s := private.nase_finden(p_code);
  if s.phase = 'vorbereitung' then raise exception 'Mitmachen geht erst, wenn die Fläschchen beklebt sind.' using errcode = 'P0001'; end if;
  if s.phase = 'ende' then raise exception 'Dieses Nasenspiel ist schon zu Ende.' using errcode = 'P0001'; end if;
  if length(n) < 1 or length(n) > 40 then raise exception 'Bitte einen Namen mit 1 bis 40 Zeichen eingeben.' using errcode = 'P0001'; end if;
  if p_nase is null or p_nase not in ('knolle','stups','haken','ruessel','schnauze','karotte') then raise exception 'Bitte such dir eine Nase aus.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.nase_spieler where spiel_id = s.id and lower(name) = lower(n)) then
    raise exception 'Den Namen gibt es in dieser Runde schon. Nimm einen anderen oder häng etwas dran.' using errcode = 'P0001'; end if;
  if (select count(*) from public.nase_spieler where spiel_id = s.id) >= 40 then
    raise exception 'Hier riechen schon zu viele mit.' using errcode = 'P0001'; end if;
  insert into public.nase_spieler (spiel_id, name, nase) values (s.id, n, p_nase) returning * into p;
  return jsonb_build_object('token', p.token, 'name', p.name);
end $f$;

create function public.nase_tippen(p_code text, p_token uuid, p_flasche uuid, p_richtung text, p_genau text default null,
  p_erinnert text default null, p_joker boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; i uuid; g text := nullif(left(trim(coalesce(p_genau, '')), 40), ''); d text := nullif(trim(coalesce(p_richtung, '')), '');
begin
  s := private.nase_finden(p_code); i := private.nase_ich(s.id, p_token);
  if s.phase <> 'blind' or not exists (select 1 from public.nase_flaschen where id = p_flasche and spiel_id = s.id and runde = s.runde) then
    raise exception 'Das blinde Raten ist für dieses Fläschchen vorbei.' using errcode = 'P0001'; end if;
  if d is not null and d not in ('zitronig','obstig','tropisch','blumig','kräuterig','würzig','brotig','karamellig','röstig','riecht komisch') then d := null; end if;
  if d is null and g is null then raise exception 'Tipp wenigstens eine Richtung an.' using errcode = 'P0001'; end if;
  if coalesce(p_joker, false) then   -- nur ein Nasenjoker je Runde: ein neuer löst den alten ab
    update public.nase_tipps t set joker = false from public.nase_flaschen f
      where t.spieler_id = i and f.id = t.flasche_id and f.spiel_id = s.id and f.runde = s.runde and t.joker; end if;
  insert into public.nase_tipps as t (spieler_id, flasche_id, richtung, genau, erinnert, joker)
  values (i, p_flasche, d, g, nullif(left(trim(coalesce(p_erinnert, '')), 80), ''), coalesce(p_joker, false))
  on conflict (spieler_id, flasche_id) do update set richtung = excluded.richtung, genau = excluded.genau, erinnert = excluded.erinnert, joker = excluded.joker;
  return jsonb_build_object('ok', true);
end $f$;

create function public.nase_festlegen(p_code text, p_token uuid, p_flasche uuid, p_aroma text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; i uuid;
begin
  s := private.nase_finden(p_code); i := private.nase_ich(s.id, p_token);
  if s.phase <> 'liste' or not exists (select 1 from public.nase_flaschen where id = p_flasche and spiel_id = s.id and runde = s.runde) then
    raise exception 'Die Aromaliste ist gerade nicht dran.' using errcode = 'P0001'; end if;
  if not exists (select 1 from private.nase_aromen where name = p_aroma) then raise exception 'Bitte einen Duft von der Liste wählen.' using errcode = 'P0001'; end if;
  insert into public.nase_tipps (spieler_id, flasche_id, aroma) values (i, p_flasche, p_aroma)
  on conflict (spieler_id, flasche_id) do update set aroma = excluded.aroma;
  return jsonb_build_object('ok', true);
end $f$;

create function public.nase_prosten(p_code text, p_token uuid, p_tipp uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; i uuid; t public.nase_tipps;
begin
  s := private.nase_finden(p_code); i := private.nase_ich(s.id, p_token);
  select x.* into t from public.nase_tipps x join public.nase_flaschen f on f.id = x.flasche_id
    where x.id = p_tipp and f.spiel_id = s.id and f.position = s.aktuell and x.erinnert is not null;
  if s.phase <> 'aufloesung' or t.id is null then raise exception 'Dafür ist es zu spät, das nächste Fläschchen ist dran.' using errcode = 'P0001'; end if;
  if t.spieler_id = i then raise exception 'Sich selbst zuprosten gilt nicht.' using errcode = 'P0001'; end if;
  insert into public.nase_prosts (tipp_id, spieler_id, flasche_id) values (t.id, i, t.flasche_id)
  on conflict (spieler_id, flasche_id) do update set tipp_id = excluded.tipp_id;
  return jsonb_build_object('ok', true);
end $f$;

create function public.nase_flunkern(p_code text, p_token uuid, p_text text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; i uuid; t text := regexp_replace(trim(coalesce(p_text, '')), '\s+', ' ', 'g');
begin
  s := private.nase_finden(p_code); i := private.nase_ich(s.id, p_token);
  if s.phase <> 'flunkern' then raise exception 'Geflunkert wird gerade nicht.' using errcode = 'P0001'; end if;
  if private.nase_norm(t) = '' or length(t) > 40 then raise exception 'Bitte einen Duft mit höchstens 40 Zeichen erfinden.' using errcode = 'P0001'; end if;
  insert into public.nase_luegen (spieler_id, flasche_id, text)
    select i, f.id, t from public.nase_flaschen f where f.spiel_id = s.id and f.position = s.aktuell
  on conflict (spieler_id, flasche_id) do update set text = excluded.text;
  return jsonb_build_object('ok', true);
end $f$;

create function public.nase_waehlen(p_code text, p_token uuid, p_option uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele; i uuid; o public.nase_optionen;
begin
  s := private.nase_finden(p_code); i := private.nase_ich(s.id, p_token);
  select x.* into o from public.nase_optionen x join public.nase_flaschen f on f.id = x.flasche_id
    where x.id = p_option and f.spiel_id = s.id and f.position = s.aktuell;
  if s.phase <> 'waehlen' or o.id is null then raise exception 'Gewählt wird gerade nicht.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.nase_luegen where spieler_id = i and option_id = o.id) then
    raise exception 'Das hast du selbst geschrieben.' using errcode = 'P0001'; end if;
  insert into public.nase_stimmen (spieler_id, flasche_id, option_id) values (i, o.flasche_id, o.id)
  on conflict (spieler_id, flasche_id) do update set option_id = excluded.option_id;
  return jsonb_build_object('ok', true);
end $f$;

-- Alles, was ein Handy gerade wissen darf. Ohne oder mit falschem Schlüssel: nur der allgemeine Stand (ich = null).
create function public.nase_laden(p_code text, p_token uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare s public.nase_spiele; ich public.nase_spieler; f public.nase_flaschen; vorher_bis integer; soll integer; res jsonb;
begin
  s := private.nase_finden(p_code);
  if p_token is not null then select * into ich from public.nase_spieler where spiel_id = s.id and token = p_token; end if;
  select * into f from public.nase_flaschen where spiel_id = s.id and position = s.aktuell;
  select count(*) into soll from public.nase_flaschen where spiel_id = s.id and runde = s.runde;
  -- Stand vor dem letzten Zuwachs: daraus wächst in der Rangliste die Nase
  vorher_bis := case when s.phase = 'rang' then s.offen_bis - soll when s.phase = 'flunkerende' then s.offen_bis - 1 else s.offen_bis end;

  res := jsonb_build_object(
    'spiel', jsonb_build_object('titel', s.titel, 'phase', s.phase, 'runde', s.runde, 'runden', s.runden, 'stand', s.stand, 'aktuell', s.aktuell),
    'leitung', private.ist_braumeister(),
    'flaschen', (select jsonb_agg(jsonb_build_object('id', x.id, 'position', x.position, 'buchstabe', x.buchstabe, 'runde', x.runde,
                   'aroma', case when x.position <= s.offen_bis then (select a.name from private.nase_aromen a where a.nr = x.aroma_nr) end) order by x.position)
                 from public.nase_flaschen x where x.spiel_id = s.id),
    'leute', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'nase', p.nase, 'nr', p.nr, 'ich', p.id is not distinct from ich.id,
        'punkte', coalesce(w.punkte, 0), 'vorher', coalesce(w.vorher, 0),
        'fertig', case s.phase
          when 'blind' then (select count(*) from public.nase_tipps t join public.nase_flaschen y on y.id = t.flasche_id where t.spieler_id = p.id and y.runde = s.runde and (t.richtung is not null or t.genau is not null)) >= soll
          when 'liste' then (select count(*) from public.nase_tipps t join public.nase_flaschen y on y.id = t.flasche_id where t.spieler_id = p.id and y.runde = s.runde and t.aroma is not null) >= soll
          when 'flunkern' then exists (select 1 from public.nase_luegen l where l.spieler_id = p.id and l.flasche_id = f.id)
          when 'waehlen' then exists (select 1 from public.nase_stimmen z where z.spieler_id = p.id and z.flasche_id = f.id) end) order by p.nr)
      from (select q.*, row_number() over (order by q.angelegt, q.id) as nr from public.nase_spieler q where q.spiel_id = s.id) p
      left join (select v.spieler_id, sum(v.punkte)::integer as punkte, (sum(v.punkte) filter (where v.pos <= vorher_bis))::integer as vorher
                 from private.nase_wertung(s.id) v group by v.spieler_id) w on w.spieler_id = p.id), '[]'::jsonb),
    'ich', case when ich.id is null then null else jsonb_build_object('name', ich.name, 'nase', ich.nase,
        'tipps', coalesce((select jsonb_agg(jsonb_build_object('flasche', t.flasche_id, 'richtung', t.richtung, 'genau', t.genau, 'erinnert', t.erinnert, 'joker', t.joker, 'aroma', t.aroma))
                           from public.nase_tipps t where t.spieler_id = ich.id), '[]'::jsonb),
        'luege', (select l.text from public.nase_luegen l where l.spieler_id = ich.id and l.flasche_id = f.id),
        'stimme', (select z.option_id from public.nase_stimmen z where z.spieler_id = ich.id and z.flasche_id = f.id)) end);

  if s.phase in ('liste') then
    res := res || jsonb_build_object('aromaliste', (select jsonb_agg(a.name order by a.name) from private.nase_aromen a));
  elsif s.phase = 'aufloesung' then
    res := res || jsonb_build_object(
      'wertung', (select jsonb_build_object('genau', v.genau, 'richtung', v.richtung, 'liste', v.liste, 'punkte', v.punkte)
                  from private.nase_wertung(s.id) v where v.spieler_id = ich.id and v.pos = s.aktuell),
      'saetze', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'text', t.erinnert, 'mein', t.spieler_id is not distinct from ich.id,
                    'prosts', (select count(*) from public.nase_prosts q where q.tipp_id = t.id),
                    'prost', exists (select 1 from public.nase_prosts q where q.tipp_id = t.id and q.spieler_id = ich.id)) order by t.id)
                  from public.nase_tipps t where t.flasche_id = f.id and t.erinnert is not null), '[]'::jsonb));
  elsif s.phase = 'waehlen' then
    res := res || jsonb_build_object('optionen', (select jsonb_agg(jsonb_build_object('id', o.id, 'text', o.text,
        'mein', exists (select 1 from public.nase_luegen l where l.option_id = o.id and l.spieler_id = ich.id)) order by o.id)
      from public.nase_optionen o where o.flasche_id = f.id));
  elsif s.phase = 'flunkerende' then
    res := res || jsonb_build_object('optionen', (select jsonb_agg(jsonb_build_object('text', o.text, 'echt', o.echt,
        'von', coalesce((select jsonb_agg(p.name order by p.name) from public.nase_luegen l join public.nase_spieler p on p.id = l.spieler_id where l.option_id = o.id), '[]'::jsonb),
        'stimmen', coalesce((select jsonb_agg(p.name order by p.name) from public.nase_stimmen z join public.nase_spieler p on p.id = z.spieler_id where z.option_id = o.id), '[]'::jsonb)) order by o.echt desc, o.id)
      from public.nase_optionen o where o.flasche_id = f.id));
  elsif s.phase = 'ende' then
    -- Zahlen für die Titel (titelVergeben() in common.js). Erst jetzt kommt heraus, wer welchen Satz geschrieben hat.
    res := res || jsonb_build_object(
      'bilanz', coalesce((select jsonb_agg(jsonb_build_object('nr', p.nr, 'genau', b.genau, 'liste', b.liste, 'nieten', b.nieten, 'reingelegt', b.reingelegt, 'gefunden', b.gefunden) order by p.nr)
        from (select q.id, row_number() over (order by q.angelegt, q.id) as nr from public.nase_spieler q where q.spiel_id = s.id) p
        join (select v.spieler_id, count(*) filter (where v.genau) as genau, count(*) filter (where v.liste) as liste, count(*) filter (where v.niete) as nieten,
                sum(v.reingelegt) as reingelegt, count(*) filter (where v.gefunden) as gefunden from private.nase_wertung(s.id) v group by v.spieler_id) b on b.spieler_id = p.id), '[]'::jsonb),
      'satz', (select jsonb_build_object('text', t.erinnert, 'nr', p.nr, 'prosts', count(*))
        from public.nase_prosts q join public.nase_tipps t on t.id = q.tipp_id
        join (select z.id, row_number() over (order by z.angelegt, z.id) as nr from public.nase_spieler z where z.spiel_id = s.id) p on p.id = t.spieler_id
        group by t.id, t.erinnert, p.nr order by count(*) desc, t.id limit 1));
  end if;
  return res;
end $f$;

-- Ausführen dürfen: Spieler-Funktionen alle, Spielleitung nur angemeldet (und dort geprüft), Helfer niemand
revoke execute on function private.nase_norm(text), private.nase_genau(text, smallint), private.nase_finden(text), private.nase_ich(uuid, uuid),
  private.nase_nur_braumeister(), private.nase_wertung(uuid) from public, anon, authenticated;
revoke execute on function public.nase_anlegen(text, boolean), public.nase_kleben(uuid, integer), public.nase_weiter(text, integer),
  public.nase_beitreten(text, text, text), public.nase_tippen(text, uuid, uuid, text, text, text, boolean), public.nase_festlegen(text, uuid, uuid, text),
  public.nase_prosten(text, uuid, uuid), public.nase_flunkern(text, uuid, text), public.nase_waehlen(text, uuid, uuid), public.nase_laden(text, uuid)
  from public, anon, authenticated;
grant execute on function public.nase_anlegen(text, boolean), public.nase_kleben(uuid, integer), public.nase_weiter(text, integer) to authenticated;
grant execute on function public.nase_beitreten(text, text, text), public.nase_tippen(text, uuid, uuid, text, text, text, boolean),
  public.nase_festlegen(text, uuid, uuid, text), public.nase_prosten(text, uuid, uuid), public.nase_flunkern(text, uuid, text),
  public.nase_waehlen(text, uuid, uuid), public.nase_laden(text, uuid) to anon, authenticated;
