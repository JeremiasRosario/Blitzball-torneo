-- =============================================================
--  Migración 0006: RPC para aplicar deltas de estadísticas de
--  jugador de forma atómica (incrementos relativos, sin
--  condición de carrera, sin necesitar leer antes de escribir).
-- =============================================================

create or replace function apply_player_deltas(deltas jsonb)
returns void
language plpgsql
as $$
declare
  d jsonb;
begin
  for d in select * from jsonb_array_elements(deltas) loop
    update players set
      at_bats            = at_bats + coalesce((d->>'at_bats')::int, 0),
      hits               = hits + coalesce((d->>'hits')::int, 0),
      home_runs          = home_runs + coalesce((d->>'home_runs')::int, 0),
      rbis               = rbis + coalesce((d->>'rbis')::int, 0),
      runs               = runs + coalesce((d->>'runs')::int, 0),
      strikeouts         = strikeouts + coalesce((d->>'strikeouts')::int, 0),
      pitches_thrown     = pitches_thrown + coalesce((d->>'pitches_thrown')::int, 0),
      runs_allowed       = runs_allowed + coalesce((d->>'runs_allowed')::int, 0),
      strikeouts_pitched = strikeouts_pitched + coalesce((d->>'strikeouts_pitched')::int, 0),
      outs_pitched       = outs_pitched + coalesce((d->>'outs_pitched')::int, 0),
      innings_pitched     = trunc((outs_pitched + coalesce((d->>'outs_pitched')::int, 0)) / 3)
                            + ((outs_pitched + coalesce((d->>'outs_pitched')::int, 0)) % 3) / 10.0
    where id = (d->>'player_id')::uuid;
  end loop;
end;
$$;
