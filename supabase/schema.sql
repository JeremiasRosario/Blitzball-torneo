-- =============================================================
--  TORNEO DRAFT — Esquema de base de datos para Supabase
-- =============================================================
--  Cómo usarlo:
--   1. Crea un proyecto en https://supabase.com
--   2. Abre el "SQL Editor" del proyecto
--   3. Pega TODO este archivo y dale "Run"
-- -------------------------------------------------------------
--  Modelo de seguridad:
--   - Las tablas PÚBLICAS (tournaments, players, teams, draft_picks)
--     pueden LEERSE por cualquiera (clave anon) para el tablero en vivo.
--   - Las tablas SECRETAS (secrets, team_secrets, votes) NO tienen
--     políticas, así que la clave anon no puede tocarlas.
--   - TODAS las escrituras pasan por el servidor con la service_role
--     key, que salta RLS y valida los tokens a mano.
-- =============================================================

-- Limpieza (por si re-ejecutas)
drop table if exists draft_picks cascade;
drop table if exists votes cascade;
drop table if exists team_secrets cascade;
drop table if exists teams cascade;
drop table if exists players cascade;
drop table if exists secrets cascade;
drop table if exists tournaments cascade;

-- ---------- Tablas ----------

create table tournaments (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  num_teams     int  not null default 4,
  roster_size   int  not null default 6,   -- jugadores por equipo, incluye al capitán
  phase         text not null default 'setup', -- setup | voting | draft | done
  current_pick  int  not null default 0,   -- nº de pick global en curso (1..N)
  created_at    timestamptz not null default now()
);

-- Tokens secretos del torneo (NO accesibles por anon)
create table secrets (
  tournament_id uuid primary key references tournaments(id) on delete cascade,
  admin_token   text not null,
  voter_token   text not null
);

create table players (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  name          text not null,
  overall       numeric,            -- promedio de def/pit/bat (se calcula al cerrar votación)
  def           numeric,            -- promedio de defensa
  pit           numeric,            -- promedio de pícheo
  bat           numeric,            -- promedio de bateo
  vote_count    int default 0,
  is_captain    boolean not null default false,
  tier          int,                -- ronda/tier de draft (solo no-capitanes)
  draft_rank    int,                -- posición ordenada por overall entre los draftables
  team_id       uuid,               -- equipo al que fue asignado
  created_at    timestamptz not null default now()
);
create index on players (tournament_id);

create table teams (
  id                uuid primary key default gen_random_uuid(),
  tournament_id     uuid not null references tournaments(id) on delete cascade,
  name              text not null,
  captain_player_id uuid references players(id) on delete set null,
  draft_order       int not null,   -- 1..num_teams (orden de elección en ronda impar)
  created_at        timestamptz not null default now()
);
create index on teams (tournament_id);

-- Token secreto por capitán (NO accesible por anon)
create table team_secrets (
  team_id     uuid primary key references teams(id) on delete cascade,
  draft_token text not null
);

create table votes (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  player_id     uuid not null references players(id) on delete cascade,
  voter_id      text not null,       -- id anónimo del navegante (localStorage)
  def_score     int not null check (def_score between 1 and 100), -- defensa
  pit_score     int not null check (pit_score between 1 and 100), -- pícheo
  bat_score     int not null check (bat_score between 1 and 100), -- bateo
  created_at    timestamptz not null default now(),
  unique (player_id, voter_id)
);
create index on votes (tournament_id);

create table draft_picks (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  team_id       uuid not null references teams(id) on delete cascade,
  player_id     uuid not null references players(id) on delete cascade,
  round         int not null,
  pick_number   int not null,        -- nº de pick global
  created_at    timestamptz not null default now(),
  unique (tournament_id, pick_number),
  unique (tournament_id, player_id)
);
create index on draft_picks (tournament_id);

-- ---------- Row Level Security ----------

alter table tournaments  enable row level security;
alter table players      enable row level security;
alter table teams        enable row level security;
alter table draft_picks  enable row level security;
alter table secrets      enable row level security;
alter table team_secrets enable row level security;
alter table votes        enable row level security;

-- Lectura pública en las tablas del tablero (anon + usuarios autenticados)
create policy "public read tournaments" on tournaments for select using (true);
create policy "public read players"     on players     for select using (true);
create policy "public read teams"       on teams       for select using (true);
create policy "public read draft_picks" on draft_picks for select using (true);

-- secrets / team_secrets / votes: SIN políticas => anon no puede leerlas/escribirlas.
-- (La service_role del servidor ignora RLS y opera con normalidad.)

-- ---------- Realtime ----------
-- Publica cambios en vivo de las tablas del tablero.
alter publication supabase_realtime add table tournaments;
alter publication supabase_realtime add table players;
alter publication supabase_realtime add table teams;
alter publication supabase_realtime add table draft_picks;
