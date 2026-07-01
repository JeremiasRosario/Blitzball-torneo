-- =============================================================
--  Migración 0004: corredores en base (1ra/2da/3ra) para el
--  marcador en vivo. Aditiva — no toca nada existente.
-- =============================================================

alter table matches
  add column if not exists on_first  boolean not null default false,
  add column if not exists on_second boolean not null default false,
  add column if not exists on_third  boolean not null default false;
