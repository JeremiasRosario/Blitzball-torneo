"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { StatCounter } from "./StatCounter";
import { PlayerStatRow, EMPTY_STAT_ROW, type StatRowValue } from "./PlayerStatRow";
import type { Equipo, Jugador } from "@/lib/types";

type Paso = "juego" | "bateo_pitcheo" | "enviado";

export function ScoreEntryForm({ equipos }: { equipos: Equipo[] }) {
  const supabase = useMemo(() => createClient(), []);

  const [paso, setPaso] = useState<Paso>("juego");
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [localId, setLocalId] = useState("");
  const [visitanteId, setVisitanteId] = useState("");
  const [carrerasLocal, setCarrerasLocal] = useState(0);
  const [carrerasVisitante, setCarrerasVisitante] = useState(0);

  const [jugadoresLocal, setJugadoresLocal] = useState<Jugador[]>([]);
  const [jugadoresVisitante, setJugadoresVisitante] = useState<Jugador[]>([]);
  const [stats, setStats] = useState<Record<string, StatRowValue>>({});

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!localId) return setJugadoresLocal([]);
    supabase
      .from("jugadores")
      .select("*")
      .eq("equipo_id", localId)
      .eq("activo", true)
      .order("nombre_completo")
      .returns<Jugador[]>()
      .then(({ data }) => setJugadoresLocal(data ?? []));
  }, [localId, supabase]);

  useEffect(() => {
    if (!visitanteId) return setJugadoresVisitante([]);
    supabase
      .from("jugadores")
      .select("*")
      .eq("equipo_id", visitanteId)
      .eq("activo", true)
      .order("nombre_completo")
      .returns<Jugador[]>()
      .then(({ data }) => setJugadoresVisitante(data ?? []));
  }, [visitanteId, supabase]);

  function statFor(jugadorId: string): StatRowValue {
    return stats[jugadorId] ?? EMPTY_STAT_ROW;
  }

  function setStatFor(jugadorId: string, next: StatRowValue) {
    setStats((s) => ({ ...s, [jugadorId]: next }));
  }

  const equiposDisponiblesVisitante = equipos.filter((e) => e.id !== localId);
  const puedeContinuar = localId && visitanteId && localId !== visitanteId;

  async function enviarJuego() {
    setEnviando(true);
    setError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Debes iniciar sesión para anotar un juego.");

      const { data: juego, error: juegoError } = await supabase
        .from("juegos")
        .insert({
          fecha,
          equipo_local_id: localId,
          equipo_visitante_id: visitanteId,
          carreras_local: carrerasLocal,
          carreras_visitante: carrerasVisitante,
          creado_por: user.id,
        })
        .select("id")
        .single();
      if (juegoError || !juego) throw juegoError ?? new Error("No se pudo crear el juego.");

      const filas = [
        ...jugadoresLocal.map((j) => ({ jugador: j, equipoId: localId })),
        ...jugadoresVisitante.map((j) => ({ jugador: j, equipoId: visitanteId })),
      ]
        .map(({ jugador, equipoId }) => ({ jugador, equipoId, s: statFor(jugador.id) }))
        .filter(
          ({ s }) =>
            s.turnos_al_bate > 0 || s.hits > 0 || s.home_runs > 0 || s.carreras_empujadas > 0 || s.lanzo
        )
        .map(({ jugador, equipoId, s }) => ({
          juego_id: juego.id,
          jugador_id: jugador.id,
          equipo_id: equipoId,
          turnos_al_bate: s.turnos_al_bate,
          hits: s.hits,
          home_runs: s.home_runs,
          carreras_empujadas: s.carreras_empujadas,
          juego_ganado: s.juego_ganado,
          ponches: s.ponches,
          carreras_permitidas: s.carreras_permitidas,
          entradas_lanzadas: s.entradas_lanzadas,
        }));

      if (filas.length > 0) {
        const { error: statsError } = await supabase.from("estadisticas_jugador_juego").insert(filas);
        if (statsError) throw statsError;
      }

      setPaso("enviado");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ocurrió un error al enviar el juego.");
    } finally {
      setEnviando(false);
    }
  }

  if (paso === "enviado") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-neon-blue/15 text-3xl shadow-neon-blue">
          ✓
        </div>
        <h2 className="text-xl font-bold text-white">Juego enviado</h2>
        <p className="text-sm text-liga-muted">
          Queda <span className="font-semibold text-neon-red">pendiente de aprobación</span>.
          No podrás editarlo — si hay un error, pide a un administrador que lo rechace y vuelve a
          anotarlo.
        </p>
        <button
          onClick={() => {
            setPaso("juego");
            setLocalId("");
            setVisitanteId("");
            setCarrerasLocal(0);
            setCarrerasVisitante(0);
            setStats({});
          }}
          className="mt-2 rounded-lg bg-neon-blue px-6 py-3 font-semibold text-liga-bg shadow-neon-blue"
        >
          Anotar otro juego
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pb-28 pt-6 safe-top">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-neon-blue">Módulo B</p>
        <h1 className="text-2xl font-bold text-white">Anotación en vivo</h1>
      </header>

      {paso === "juego" && (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-liga-border bg-liga-surface p-4">
            <label className="text-xs font-semibold uppercase tracking-wide text-liga-muted">
              Fecha
            </label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="rounded-lg border border-liga-border bg-liga-bg px-3 py-3 text-white"
            />

            <label className="text-xs font-semibold uppercase tracking-wide text-liga-muted">
              Equipo local
            </label>
            <select
              value={localId}
              onChange={(e) => setLocalId(e.target.value)}
              className="rounded-lg border border-liga-border bg-liga-bg px-3 py-3 text-white"
            >
              <option value="">Selecciona…</option>
              {equipos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>

            <label className="text-xs font-semibold uppercase tracking-wide text-liga-muted">
              Equipo visitante
            </label>
            <select
              value={visitanteId}
              onChange={(e) => setVisitanteId(e.target.value)}
              className="rounded-lg border border-liga-border bg-liga-bg px-3 py-3 text-white"
            >
              <option value="">Selecciona…</option>
              {equiposDisponiblesVisitante.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-around rounded-xl border border-liga-border bg-liga-surface p-4">
            <StatCounter
              label="Carreras local"
              value={carrerasLocal}
              max={50}
              onChange={setCarrerasLocal}
            />
            <StatCounter
              label="Carreras visitante"
              value={carrerasVisitante}
              max={50}
              accent="red"
              onChange={setCarrerasVisitante}
            />
          </div>

          <button
            disabled={!puedeContinuar}
            onClick={() => setPaso("bateo_pitcheo")}
            className="rounded-lg bg-neon-blue py-3 font-semibold text-liga-bg shadow-neon-blue disabled:opacity-30"
          >
            Continuar a estadísticas de jugadores
          </button>
        </>
      )}

      {paso === "bateo_pitcheo" && (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-liga-muted">
              {equipos.find((e) => e.id === localId)?.nombre}
            </h2>
            {jugadoresLocal.map((j) => (
              <PlayerStatRow
                key={j.id}
                jugador={j}
                value={statFor(j.id)}
                onChange={(v) => setStatFor(j.id, v)}
              />
            ))}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-liga-muted">
              {equipos.find((e) => e.id === visitanteId)?.nombre}
            </h2>
            {jugadoresVisitante.map((j) => (
              <PlayerStatRow
                key={j.id}
                jugador={j}
                value={statFor(j.id)}
                onChange={(v) => setStatFor(j.id, v)}
              />
            ))}
          </section>

          {error && <p className="text-sm text-neon-red">{error}</p>}

          <div className="fixed inset-x-0 bottom-16 mx-auto flex max-w-md gap-2 border-t border-liga-border bg-liga-bg/95 p-3 backdrop-blur">
            <button
              onClick={() => setPaso("juego")}
              className="flex-1 rounded-lg border border-liga-border py-3 font-semibold text-white"
            >
              Atrás
            </button>
            <button
              disabled={enviando}
              onClick={enviarJuego}
              className="flex-[2] rounded-lg bg-neon-blue py-3 font-semibold text-liga-bg shadow-neon-blue disabled:opacity-50"
            >
              {enviando ? "Enviando…" : "Enviar para aprobación"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
