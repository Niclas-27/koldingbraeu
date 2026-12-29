-- Koldingbräu – Nasenspiel: Das Flunker-Finale ist freiwillig (29.12.2026)
--
-- Nur hinzufügend (eine neue Funktion), stört den Live-Stand nicht: vor dem Veröffentlichen ausführen.

-- Nach der letzten Rangliste direkt zur Siegerehrung. Die zwei Finalfläschchen bleiben ungelöst (offen_bis bleibt stehen).
-- p_stand wie bei nase_weiter: ein doppelter oder verspäteter Tipp ändert nichts.
create function public.nase_ohne_finale(p_code text, p_stand integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $f$
declare s public.nase_spiele;
begin
  perform private.nase_nur_braumeister();
  select * into s from public.nase_spiele where id = (private.nase_finden(p_code)).id for update;
  if s.stand <> p_stand then return jsonb_build_object('stand', s.stand); end if;
  if s.phase <> 'rang' or s.runde < s.runden then
    raise exception 'Zur Siegerehrung geht es erst nach der letzten Rangliste.' using errcode = 'P0001'; end if;
  update public.nase_spiele set phase = 'ende', stand = s.stand + 1 where id = s.id;
  return jsonb_build_object('stand', s.stand + 1);
end $f$;

revoke execute on function public.nase_ohne_finale(text, integer) from public, anon, authenticated;
grant execute on function public.nase_ohne_finale(text, integer) to authenticated;
