-- =============================================================
--  CARIBE MEDIA WIFFLE LEAGUE — Migración 0001: esquema base
-- =============================================================
--  Cómo usarla:
--   1. Crea un proyecto en https://supabase.com
--   2. Activa Email auth (o el proveedor que prefieras) en
--      Authentication → Providers.
--   3. Abre el "SQL Editor" del proyecto, pega TODO este archivo
--      y dale "Run".
--   4. Bootstrap del primer admin (no hay forma de auto-promoverse
--      por diseño): crea tu cuenta desde /login normalmente y
--      luego, una sola vez, corre a mano:
--        update public.profiles set rol = 'admin' where id = '<tu-user-id>';
--
--  Modelo de seguridad:
--   - Autenticación real de Supabase (auth.users), no códigos fijos.
--   - Todo usuario autenticado tiene una fila en profiles con
--     rol = 'anotador' (default) o 'admin'.
--   - Anotadores: pueden INSERTAR juegos y estadísticas. No pueden
--     editar ni borrar nada una vez enviado (regla de negocio).
--   - Admins: son los únicos que pueden UPDATE/DELETE sobre juegos
--     y estadísticas — ahí vive aprobar/rechazar.
--   - Lectura pública (anon) limitada a juegos con estado = 'aprobado'
--     y a las vistas de posiciones/líderes (para el Dashboard). Los
--     juegos pendientes solo los ve su autor y los admins.
-- =============================================================

-- ---------- Extensiones ----------
create extension if not exists pgcrypto;

-- ---------- Tablas ----------

create table public.equipos (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null unique,
  siglas          text,
  color_primario  text not null default '#0ea5ff',  -- neón azul por defecto
  logo_url        text,
  activo          boolean not null default true,
  created_at      timestamptz not null default now()
);

create table public.jugadores (
  id                 uuid primary key default gen_random_uuid(),
  equipo_id          uuid not null references public.equipos(id) on delete cascade,
  nombre_completo    text not null,
  numero             text,
  posicion_principal text,
  activo             boolean not null default true,
  created_at         timestamptz not null default now()
);
create index jugadores_equipo_idx on public.jugadores (equipo_id);

-- Perfiles de usuario: uno por cada auth.users, creado automáticamente
-- al registrarse (ver trigger handle_new_user más abajo).
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  nombre       text not null,
  rol          text not null default 'anotador' check (rol in ('anotador', 'admin')),
  equipo_id    uuid references public.equipos(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table public.juegos (
  id                    uuid primary key default gen_random_uuid(),
  temporada             int  not null default extract(year from now()),
  fecha                 date not null default current_date,
  equipo_local_id       uuid not null references public.equipos(id),
  equipo_visitante_id   uuid not null references public.equipos(id),
  carreras_local        int  not null default 0,
  carreras_visitante    int  not null default 0,
  -- 'pendiente' = recién anotado, en cola de revisión (default)
  -- 'aprobado'  = admin lo validó -> impacta Dashboard/líderes
  -- 'rechazado' = admin lo devolvió; no cuenta para nada
  estado                text not null default 'pendiente'
                          check (estado in ('pendiente', 'aprobado', 'rechazado')),
  -- columna generada para que el flag de negocio del enunciado exista
  -- literalmente en el esquema, derivada de `estado` (única fuente de verdad).
  pendiente_aprobacion  boolean generated always as (estado = 'pendiente') stored,
  motivo_rechazo        text,
  creado_por            uuid not null references public.profiles(id),
  aprobado_por          uuid references public.profiles(id),
  aprobado_at           timestamptz,
  created_at            timestamptz not null default now(),
  check (equipo_local_id <> equipo_visitante_id)
);
create index juegos_estado_idx    on public.juegos (estado);
create index juegos_temporada_idx on public.juegos (temporada);
create index juegos_creado_por_idx on public.juegos (creado_por);

create table public.estadisticas_jugador_juego (
  id                   uuid primary key default gen_random_uuid(),
  juego_id             uuid not null references public.juegos(id) on delete cascade,
  jugador_id           uuid not null references public.jugadores(id) on delete cascade,
  equipo_id            uuid not null references public.equipos(id),
  -- Bateo
  turnos_al_bate       int not null default 0,
  hits                 int not null default 0,
  home_runs            int not null default 0,
  carreras_empujadas   int not null default 0,
  carreras_anotadas    int not null default 0,
  -- Pitcheo
  juego_ganado         boolean not null default false,
  ponches              int not null default 0,
  carreras_permitidas  int not null default 0,
  entradas_lanzadas    numeric(4,1) not null default 0,
  created_at           timestamptz not null default now(),
  unique (juego_id, jugador_id),
  check (hits <= turnos_al_bate),
  check (home_runs <= hits)
);
create index estad_juego_idx   on public.estadisticas_jugador_juego (juego_id);
create index estad_jugador_idx on public.estadisticas_jugador_juego (jugador_id);

-- ---------- Helpers ----------

-- security definer: evita recursión de RLS al leer profiles desde
-- las propias políticas de profiles/juegos/estadisticas.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

-- Crea automáticamente el profile (rol 'anotador' por defecto) al
-- registrarse un usuario nuevo en Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nombre, rol)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    'anotador'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Evita que un anotador se auto-promueva a admin editando su propio
-- profile (RLS por sí sola no puede comparar "old vs new" de forma
-- segura sin recursión, así que se resuelve con un trigger).
create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.rol is distinct from old.rol and not public.is_admin() then
    new.rol := old.rol;
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_self_role_change
  before update on public.profiles
  for each row execute function public.prevent_self_role_change();

-- ---------- Row Level Security ----------

alter table public.equipos                    enable row level security;
alter table public.jugadores                   enable row level security;
alter table public.profiles                    enable row level security;
alter table public.juegos                      enable row level security;
alter table public.estadisticas_jugador_juego  enable row level security;

-- equipos / jugadores: catálogo de liga. Lectura pública (dashboard,
-- selects del boxscore). Escritura solo admin.
create policy "equipos: lectura publica" on public.equipos
  for select using (true);
create policy "equipos: solo admin escribe" on public.equipos
  for all using (public.is_admin()) with check (public.is_admin());

create policy "jugadores: lectura publica" on public.jugadores
  for select using (true);
create policy "jugadores: solo admin escribe" on public.jugadores
  for all using (public.is_admin()) with check (public.is_admin());

-- profiles: cada quien ve/edita lo suyo (nombre, no el rol); admin ve todo.
create policy "profiles: propio o admin lee" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles: propio actualiza datos basicos" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin actualiza cualquiera" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- juegos:
--   select: publico ve solo aprobados; el autor ve los suyos aunque
--   estén pendientes/rechazados; admin ve todo.
create policy "juegos: lectura aprobados o propios o admin" on public.juegos
  for select using (
    estado = 'aprobado'
    or creado_por = auth.uid()
    or public.is_admin()
  );
--   insert: cualquier usuario autenticado, siempre como autor y en
--   estado 'pendiente' (nadie se autoaprueba, ni siquiera el admin
--   al anotar — la aprobación es un paso separado y auditable).
create policy "juegos: anotador inserta pendiente" on public.juegos
  for insert with check (
    creado_por = auth.uid()
    and estado = 'pendiente'
  );
--   update/delete: solo admin (aprobar/rechazar/corregir). Los
--   anotadores nunca pueden editar ni borrar lo ya enviado.
create policy "juegos: solo admin actualiza" on public.juegos
  for update using (public.is_admin()) with check (public.is_admin());
create policy "juegos: solo admin borra" on public.juegos
  for delete using (public.is_admin());

-- estadisticas_jugador_juego: mismo patrón, resuelto via el juego padre.
create policy "estad: lectura si juego visible" on public.estadisticas_jugador_juego
  for select using (
    exists (
      select 1 from public.juegos j
      where j.id = juego_id
        and (j.estado = 'aprobado' or j.creado_por = auth.uid() or public.is_admin())
    )
  );
create policy "estad: anotador inserta en juego propio pendiente" on public.estadisticas_jugador_juego
  for insert with check (
    exists (
      select 1 from public.juegos j
      where j.id = juego_id
        and j.creado_por = auth.uid()
        and j.estado = 'pendiente'
    )
  );
create policy "estad: solo admin actualiza" on public.estadisticas_jugador_juego
  for update using (public.is_admin()) with check (public.is_admin());
create policy "estad: solo admin borra" on public.estadisticas_jugador_juego
  for delete using (public.is_admin());

-- ---------- Vistas (Módulo A / C / D) ----------
-- Solo agregan datos de juegos ya aprobados: seguras para exponer a
-- `anon` de forma amplia, no filtran nada sensible.

-- Módulo A: tabla de posiciones. Empate: 1) Victorias 2) PCT 3) DIF.
create view public.vista_posiciones as
with resultados as (
  select
    temporada, equipo_local_id as equipo_id,
    carreras_local as carreras_favor, carreras_visitante as carreras_contra,
    (carreras_local > carreras_visitante) as gano
  from public.juegos where estado = 'aprobado'
  union all
  select
    temporada, equipo_visitante_id as equipo_id,
    carreras_visitante as carreras_favor, carreras_local as carreras_contra,
    (carreras_visitante > carreras_local) as gano
  from public.juegos where estado = 'aprobado'
)
select
  e.id as equipo_id,
  e.nombre,
  e.siglas,
  e.color_primario,
  r.temporada,
  count(*)::int as pj,
  count(*) filter (where r.gano)::int as g,
  count(*) filter (where not r.gano)::int as p,
  round(count(*) filter (where r.gano)::numeric / nullif(count(*), 0), 3) as pct,
  sum(r.carreras_favor)::int as ca,
  sum(r.carreras_contra)::int as cp,
  (sum(r.carreras_favor) - sum(r.carreras_contra))::int as dif
from resultados r
join public.equipos e on e.id = r.equipo_id
group by e.id, e.nombre, e.siglas, e.color_primario, r.temporada
order by r.temporada desc, g desc, pct desc, dif desc;

-- Módulo C: tabla de bateo acumulada.
create view public.vista_bateo as
select
  j.id as jugador_id,
  j.nombre_completo,
  j.equipo_id,
  e.nombre as equipo_nombre,
  g.temporada,
  count(distinct g.id)::int as pj,
  sum(s.turnos_al_bate)::int as ab,
  sum(s.hits)::int as h,
  sum(s.home_runs)::int as hr,
  sum(s.carreras_empujadas)::int as ce,
  sum(s.carreras_anotadas)::int as carreras,
  round(sum(s.hits)::numeric / nullif(sum(s.turnos_al_bate), 0), 3) as avg
from public.estadisticas_jugador_juego s
join public.juegos j2 on j2.id = s.juego_id and j2.estado = 'aprobado'
join public.jugadores j on j.id = s.jugador_id
join public.equipos e on e.id = j.equipo_id
join public.juegos g on g.id = s.juego_id
group by j.id, j.nombre_completo, j.equipo_id, e.nombre, g.temporada;

-- Módulo C: tabla de pitcheo acumulada.
create view public.vista_pitcheo as
select
  j.id as jugador_id,
  j.nombre_completo,
  j.equipo_id,
  e.nombre as equipo_nombre,
  g.temporada,
  count(distinct s.juego_id) filter (where s.entradas_lanzadas > 0)::int as jl,
  sum(s.juego_ganado::int)::int as jg,
  sum(s.ponches)::int as so,
  sum(s.carreras_permitidas)::int as cp,
  sum(s.entradas_lanzadas) as ip,
  round(
    sum(s.carreras_permitidas)::numeric
      / nullif(count(distinct s.juego_id) filter (where s.entradas_lanzadas > 0), 0),
    2
  ) as prom_cp_juego
from public.estadisticas_jugador_juego s
join public.juegos j2 on j2.id = s.juego_id and j2.estado = 'aprobado'
join public.jugadores j on j.id = s.jugador_id
join public.equipos e on e.id = j.equipo_id
join public.juegos g on g.id = s.juego_id
group by j.id, j.nombre_completo, j.equipo_id, e.nombre, g.temporada;

-- Módulo D ("Los Mejores de la Temporada") se resuelve con selects
-- simples contra vista_bateo / vista_pitcheo:
--   Líder AVG:  order by avg desc, ab desc limit 1  (sugerido: ab >= mínimo de liga)
--   Líder HR:   order by hr desc limit 1
--   Líder CE:   order by ce desc limit 1
--   Líder JG:   order by jg desc limit 1
--   Líder SO:   order by so desc limit 1
-- No hace falta una vista aparte para esto — sería redundante.

grant select on public.vista_posiciones, public.vista_bateo, public.vista_pitcheo
  to anon, authenticated;
