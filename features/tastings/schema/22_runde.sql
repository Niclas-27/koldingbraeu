-- Gruppenbild auf der Ergebnisseite: wer war dabei, mit welcher Hopfendolde (29.12.2026)
--
-- Nur hinzufügend: eine neue Funktion. Kann vor dem Veröffentlichen laufen; ohne sie zeigt die Ergebnisseite nur die Namen.
-- Ausgeführt am 29.12.2026 (Migration „runde“).
-- Öffentlich wie vk_ergebnis (die Namen stehen dort schon), nur für abgeschlossene Verkostungen. Bewusst ohne
-- Verbindung zu Noten oder Kommentaren.

create function public.vk_runde(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'profil', d.profil) order by t.angelegt, t.id), '[]'::jsonb)
  from public.verkostungen v join public.teilnehmer t on t.verkostung_id = v.id left join public.dolden d on d.id = t.dolde_id
  where v.id = p_id and v.status = 'abgeschlossen'
$f$;

revoke execute on function public.vk_runde(uuid) from public;
grant execute on function public.vk_runde(uuid) to anon, authenticated;
