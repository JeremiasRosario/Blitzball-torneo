// Tipos manuales que reflejan supabase/migrations/0001_init_league_schema.sql.
// TODO: reemplazar por tipos generados con
//   npx supabase gen types typescript --project-id <id> > src/lib/types.ts
// una vez exista el proyecto Supabase real; mientras tanto esto es la
// fuente de verdad para el frontend.

export type Rol = "anotador" | "admin";
export type EstadoJuego = "pendiente" | "aprobado" | "rechazado";

export interface Equipo {
  id: string;
  nombre: string;
  siglas: string | null;
  color_primario: string;
  logo_url: string | null;
  activo: boolean;
  created_at: string;
}

export interface Jugador {
  id: string;
  equipo_id: string;
  nombre_completo: string;
  numero: string | null;
  posicion_principal: string | null;
  activo: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  nombre: string;
  rol: Rol;
  equipo_id: string | null;
  created_at: string;
}

export interface Juego {
  id: string;
  temporada: number;
  fecha: string;
  equipo_local_id: string;
  equipo_visitante_id: string;
  carreras_local: number;
  carreras_visitante: number;
  estado: EstadoJuego;
  pendiente_aprobacion: boolean;
  motivo_rechazo: string | null;
  creado_por: string;
  aprobado_por: string | null;
  aprobado_at: string | null;
  created_at: string;
}

export interface EstadisticaJugadorJuego {
  id: string;
  juego_id: string;
  jugador_id: string;
  equipo_id: string;
  turnos_al_bate: number;
  hits: number;
  home_runs: number;
  carreras_empujadas: number;
  carreras_anotadas: number;
  juego_ganado: boolean;
  ponches: number;
  carreras_permitidas: number;
  entradas_lanzadas: number;
  created_at: string;
}

export interface VistaPosiciones {
  equipo_id: string;
  nombre: string;
  siglas: string | null;
  color_primario: string;
  temporada: number;
  pj: number;
  g: number;
  p: number;
  pct: number;
  ca: number;
  cp: number;
  dif: number;
}

export interface VistaBateo {
  jugador_id: string;
  nombre_completo: string;
  equipo_id: string;
  equipo_nombre: string;
  temporada: number;
  pj: number;
  ab: number;
  h: number;
  hr: number;
  ce: number;
  carreras: number;
  avg: number | null;
}

export interface VistaPitcheo {
  jugador_id: string;
  nombre_completo: string;
  equipo_id: string;
  equipo_nombre: string;
  temporada: number;
  jl: number;
  jg: number;
  so: number;
  cp: number;
  ip: number;
  prom_cp_juego: number | null;
}
