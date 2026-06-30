-- =============================================================
--  TORNEO DRAFT — Migración 0002: Temporada (post-draft)
-- =============================================================
--  Aditiva: no borra ni modifica nada de schema.sql. Agrega lo
--  necesario para calendario, marcador en vivo, stats, reglas,
--  anuncios, chat y galería de medios una vez termina el draft.
--
--  Cómo usarla:
--   1. Abre el "SQL Editor" de tu proyecto Supabase
--   2. Pega TODO este archivo y dale "Run"
--   3. Si tienes torneos que ya quedaron en phase = 'done', corre:
--        update tournaments set phase = 'season' where phase = 'done';
--
--  Mismo modelo de seguridad que schema.sql:
--   - Lectura pública (policy "select using (true)") en todo lo nuevo.
--   - Ninguna policy de escritura: todo INSERT/UPDATE/DELETE pasa por
--     el servidor (service_role) tras validar admin_token/draft_token
--     con resolveRole() (src/lib/server-auth.ts).
-- =============================================================

-- ---------- players: columnas de stats acumuladas de temporada ----------

alter table players
  add column if not exists number              text,
  add column if not exists position             text
    check (position in ('Lanzador','Bateador','Receptor','Defensa','Utility')),
  add column if not exists at_bats              int not null default 0,
  add column if not exists hits                 int not null default 0,
  add column if not exists home_runs            int not null default 0,
  add column if not exists rbis                 int not null default 0,
  add column if not exists runs                 int not null default 0,
  add column if not exists strikeouts           int not null default 0,
  add column if not exists pitches_thrown       int not null default 0,
  add column if not exists runs_allowed         int not null default 0,
  add column if not exists innings_pitched      numeric not null default 0,
  add column if not exists strikeouts_pitched   int not null default 0;

-- ---------- Tablas nuevas ----------

create table if not exists matches (
  id              uuid primary key default gen_random_uuid(),
  tournament_id   uuid not null references tournaments(id) on delete cascade,
  team1_id        uuid not null references teams(id) on delete cascade,
  team2_id        uuid not null references teams(id) on delete cascade,
  team1_score     int  not null default 0,
  team2_score     int  not null default 0,
  status          text not null default 'scheduled', -- scheduled | live | finished
  scheduled_date  date,
  scheduled_time  time,
  innings         jsonb not null default '[]',        -- [{team1_runs, team2_runs}, ...]
  current_inning  int  not null default 1,
  current_half    text not null default 'top',         -- top | bottom
  outs            int  not null default 0,
  strikes         int  not null default 0,
  balls           int  not null default 0,
  live_summary    text,
  team1_ready     boolean not null default false,
  team2_ready     boolean not null default false,
  created_at      timestamptz not null default now(),
  check (team1_id <> team2_id)
);
create index if not exists matches_tournament_idx on matches (tournament_id);

create table if not exists match_events (
  id            uuid primary key default gen_random_uuid(),
  match_id      uuid not null references matches(id) on delete cascade,
  tournament_id uuid not null references tournaments(id) on delete cascade,
  text          text not null,
  created_at    timestamptz not null default now()
);
create index if not exists match_events_match_idx on match_events (match_id, created_at);

create table if not exists match_lineups (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references matches(id) on delete cascade,
  team_id     uuid not null references teams(id) on delete cascade,
  player_id   uuid not null references players(id) on delete cascade,
  position    text not null,
  slot_order  int  not null,
  unique (match_id, team_id, slot_order)
);
create index if not exists match_lineups_match_idx on match_lineups (match_id);

create table if not exists rule_sections (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  title         text not null,
  content       jsonb not null default '[]', -- array de strings (párrafos)
  sort_order    int  not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists rule_sections_tournament_idx on rule_sections (tournament_id);

create table if not exists announcements (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  title         text not null,
  content       text not null,
  author        text not null default 'Administración',
  created_at    timestamptz not null default now()
);
create index if not exists announcements_tournament_idx on announcements (tournament_id);

create table if not exists chat_messages (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  sender_name   text not null,
  team_id       uuid references teams(id) on delete set null,
  sender_role   text not null default 'fan', -- admin | captain | fan
  text          text not null check (char_length(text) <= 500),
  created_at    timestamptz not null default now()
);
create index if not exists chat_messages_tournament_idx on chat_messages (tournament_id, created_at);

create table if not exists media_items (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  type          text not null check (type in ('image','video')),
  storage_path  text not null, -- ruta dentro del bucket "media" de Supabase Storage
  url           text not null, -- URL pública cacheada
  title         text,
  uploaded_by   text not null default 'Anónimo',
  likes         int  not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists media_items_tournament_idx on media_items (tournament_id, created_at desc);

-- ---------- Row Level Security ----------

alter table matches        enable row level security;
alter table match_events   enable row level security;
alter table match_lineups  enable row level security;
alter table rule_sections  enable row level security;
alter table announcements  enable row level security;
alter table chat_messages  enable row level security;
alter table media_items    enable row level security;

-- Lectura pública (igual patrón que tournaments/players/teams/draft_picks).
-- Sin políticas de escritura: la service_role del servidor las salta tras
-- validar el token con resolveRole().
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'matches' and policyname = 'public read matches') then
    create policy "public read matches" on matches for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'match_events' and policyname = 'public read match_events') then
    create policy "public read match_events" on match_events for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'match_lineups' and policyname = 'public read match_lineups') then
    create policy "public read match_lineups" on match_lineups for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'rule_sections' and policyname = 'public read rule_sections') then
    create policy "public read rule_sections" on rule_sections for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'announcements' and policyname = 'public read announcements') then
    create policy "public read announcements" on announcements for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'chat_messages' and policyname = 'public read chat_messages') then
    create policy "public read chat_messages" on chat_messages for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'media_items' and policyname = 'public read media_items') then
    create policy "public read media_items" on media_items for select using (true);
  end if;
end $$;

-- ---------- Realtime ----------
-- (rule_sections no se publica: cambia poco, no necesita push en vivo)
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'matches') then
    alter publication supabase_realtime add table matches;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'match_events') then
    alter publication supabase_realtime add table match_events;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'match_lineups') then
    alter publication supabase_realtime add table match_lineups;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'announcements') then
    alter publication supabase_realtime add table announcements;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table chat_messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'media_items') then
    alter publication supabase_realtime add table media_items;
  end if;
end $$;

-- ---------- Storage ----------
-- Crea el bucket de medios (lectura pública). El upload siempre pasa por
-- el route handler con service_role; el navegador nunca escribe directo.
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

-- ---------- Migración de datos: 'done' -> 'season' ----------
update tournaments set phase = 'season' where phase = 'done';
