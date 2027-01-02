-- Nasenspiel: eigene Avatare statt gezeichneter Nasen (Hopfenranke, 02.01.2027)
--
-- Nur hinzufügend: eine Spalte, zwei Funktionen, und nase_laden liefert je Person zusätzlich „profil“. Kann vor dem
-- Veröffentlichen laufen; die alte Oberfläche übergeht das neue Feld. Ohne diese Datei zeichnet die neue Oberfläche
-- schlichte Avatare aus dem Namen. Setzt features/tastings/schema/21_dolden.sql und supabase/konto_dolde.sql voraus.
--
-- nase_spieler.nase und p_nase in nase_beitreten sind seitdem ohne Bedeutung (die Oberfläche schickt immer „knolle“).

begin;

alter table public.nase_spieler add column dolde_id uuid references public.dolden(id) on delete set null;
-- Jeder Avatar hängt je Spiel nur einmal an der Ranke
create unique index nase_spieler_dolde_einmal on public.nase_spieler (spiel_id, dolde_id) where dolde_id is not null;
create index on public.nase_spieler (dolde_id);

-- „Bist du das?“: wie vk_dolde_suchen, nur für die Mitspieler eines Nasenspiels
create function public.nase_dolde_suchen(p_code text, p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare s public.nase_spiele; i uuid; n text;
begin
  s := private.nase_finden(p_code); i := private.nase_ich(s.id, p_token);
  select name into n from public.nase_spieler where id = i;
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'profil', x.profil, 'besetzt', x.besetzt))
    from (select d.id, d.name, d.profil, exists (select 1 from public.nase_spieler q where q.spiel_id = s.id and q.dolde_id = d.id and q.id <> i) as besetzt
          from public.dolden d where private.dolde_rufname(d.name) = private.dolde_rufname(n) and private.dolde_frei(d.id)
          order by d.geaendert desc limit 12) x), '[]'::jsonb);
end $f$;

-- Wie vk_dolde_setzen: p_schluessel (dieses Handy kennt den Avatar), p_dolde (ausgewählt) oder p_profil (ändern, neu anlegen)
create function public.nase_dolde_setzen(p_code text, p_token uuid, p_profil jsonb default null, p_dolde uuid default null, p_schluessel uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare s public.nase_spiele; i uuid; t public.nase_spieler; d public.dolden;
begin
  s := private.nase_finden(p_code); i := private.nase_ich(s.id, p_token);
  if s.phase = 'ende' then raise exception 'Dieses Nasenspiel ist schon zu Ende.' using errcode = 'P0001'; end if;
  select * into t from public.nase_spieler where id = i for update;
  if p_schluessel is not null then
    select * into d from public.dolden where token = p_schluessel;
    if found then update public.nase_spieler set dolde_id = null where spiel_id = s.id and dolde_id = d.id and id <> i; end if;
  elsif p_dolde is not null then
    select * into d from public.dolden where id = p_dolde and private.dolde_rufname(name) = private.dolde_rufname(t.name) and private.dolde_frei(id);
    if not found then raise exception 'Diesen Avatar gibt es nicht (mehr).' using errcode = 'P0002'; end if;
    if exists (select 1 from public.nase_spieler where spiel_id = s.id and dolde_id = d.id and id <> i) then
      raise exception 'Dieser Avatar spielt heute schon mit.' using errcode = 'P0001'; end if;
  elsif t.dolde_id is not null and p_profil is not null then
    update public.dolden set profil = private.dolde_profil(p_profil), geaendert = now() where id = t.dolde_id returning * into d;
  end if;
  if d.id is null then
    if p_profil is null then raise exception 'Bitte einen Avatar auswählen.' using errcode = 'P0001'; end if;
    insert into public.dolden (name, profil) values (t.name, private.dolde_profil(p_profil)) returning * into d;
  end if;
  update public.nase_spieler set dolde_id = d.id where id = i;
  return jsonb_build_object('token', d.token, 'name', d.name, 'profil', d.profil);
end $f$;

-- Alles, was ein Handy gerade wissen darf. Ohne oder mit falschem Schlüssel: nur der allgemeine Stand (ich = null).
create or replace function public.nase_laden(p_code text, p_token uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare s public.nase_spiele; ich public.nase_spieler; f public.nase_flaschen; vorher_bis integer; soll integer; res jsonb;
begin
  s := private.nase_finden(p_code);
  if p_token is not null then select * into ich from public.nase_spieler where spiel_id = s.id and token = p_token; end if;
  select * into f from public.nase_flaschen where spiel_id = s.id and position = s.aktuell;
  select count(*) into soll from public.nase_flaschen where spiel_id = s.id and runde = s.runde;
  -- Stand vor dem letzten Zuwachs: von dort klettern die Avatare in der Rangliste los
  vorher_bis := case when s.phase = 'rang' then s.offen_bis - soll when s.phase = 'flunkerende' then s.offen_bis - 1 else s.offen_bis end;

  res := jsonb_build_object(
    'spiel', jsonb_build_object('titel', s.titel, 'phase', s.phase, 'runde', s.runde, 'runden', s.runden, 'stand', s.stand, 'aktuell', s.aktuell),
    'leitung', private.ist_braumeister(),
    'flaschen', (select jsonb_agg(jsonb_build_object('id', x.id, 'position', x.position, 'buchstabe', x.buchstabe, 'runde', x.runde,
                   'aroma', case when x.position <= s.offen_bis then (select a.name from private.nase_aromen a where a.nr = x.aroma_nr) end) order by x.position)
                 from public.nase_flaschen x where x.spiel_id = s.id),
    'leute', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'nase', p.nase, 'profil', o.profil, 'nr', p.nr, 'ich', p.id is not distinct from ich.id,
        'punkte', coalesce(w.punkte, 0), 'vorher', coalesce(w.vorher, 0),
        'fertig', case s.phase
          when 'blind' then (select count(*) from public.nase_tipps t join public.nase_flaschen y on y.id = t.flasche_id where t.spieler_id = p.id and y.runde = s.runde and (t.richtung is not null or t.genau is not null)) >= soll
          when 'liste' then (select count(*) from public.nase_tipps t join public.nase_flaschen y on y.id = t.flasche_id where t.spieler_id = p.id and y.runde = s.runde and t.aroma is not null) >= soll
          when 'flunkern' then exists (select 1 from public.nase_luegen l where l.spieler_id = p.id and l.flasche_id = f.id)
          when 'waehlen' then exists (select 1 from public.nase_stimmen z where z.spieler_id = p.id and z.flasche_id = f.id) end) order by p.nr)
      from (select q.*, row_number() over (order by q.angelegt, q.id) as nr from public.nase_spieler q where q.spiel_id = s.id) p
      left join public.dolden o on o.id = p.dolde_id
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

revoke execute on function public.nase_dolde_suchen(text, uuid), public.nase_dolde_setzen(text, uuid, jsonb, uuid, uuid) from public, anon, authenticated;
grant execute on function public.nase_dolde_suchen(text, uuid), public.nase_dolde_setzen(text, uuid, jsonb, uuid, uuid) to anon, authenticated;

commit;

-- Zurück: nase_laden aus 01_nasenspiel.sql wiederherstellen, dann nase_dolde_suchen, nase_dolde_setzen und die Spalte
-- nase_spieler.dolde_id löschen. Die Avatare selbst bleiben.
