-- =============================================================
--  Migración 0005: posiciones reales de la liga + identidad de
--  bateador/pitcher/corredores para el marcador en vivo.
--  Aditiva/migratoria — no hay datos de producción todavía, así
--  que se pueden reemplazar columnas sin preservar su contenido.
-- =============================================================

-- ---------- players: 7 posiciones reales de la liga ----------

update players set position = null
  where position is not null
    and position not in ('Primera','Segunda','Tercera','Pitcher','Home','Left Field','Right Field');

alter table players drop constraint if exists players_position_check;
alter table players
  add constraint players_position_check
  check (position in ('Primera','Segunda','Tercera','Pitcher','Home','Left Field','Right Field'));

-- Contador exacto de outs lanzados (fuente de verdad para innings_pitched).
alter table players add column if not exists outs_pitched int not null default 0;

-- ---------- match_lineups: limpiar posiciones viejas que ya no existen ----------

update match_lineups set position = 'Pitcher'
  where position not in ('Primera','Segunda','Tercera','Pitcher','Home','Left Field','Right Field');

-- ---------- matches: identidad de corredores, bateador/pitcher actuales, lock optimista ----------

alter table matches drop column if exists on_first;
alter table matches drop column if exists on_second;
alter table matches drop column if exists on_third;
alter table matches
  add column on_first  uuid references players(id) on delete set null,
  add column on_second uuid references players(id) on delete set null,
  add column on_third  uuid references players(id) on delete set null;

alter table matches
  add column if not exists team1_batter_idx int  not null default 0,
  add column if not exists team2_batter_idx int  not null default 0,
  add column if not exists team1_pitcher_id uuid references players(id) on delete set null,
  add column if not exists team2_pitcher_id uuid references players(id) on delete set null,
  add column if not exists version          int  not null default 0;
