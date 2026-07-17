"use client";

import { useState } from "react";
import { StatCounter } from "./StatCounter";
import type { Jugador } from "@/lib/types";

export interface StatRowValue {
  turnos_al_bate: number;
  hits: number;
  home_runs: number;
  carreras_empujadas: number;
  lanzo: boolean;
  ponches: number;
  carreras_permitidas: number;
  entradas_lanzadas: number;
  juego_ganado: boolean;
}

export const EMPTY_STAT_ROW: StatRowValue = {
  turnos_al_bate: 0,
  hits: 0,
  home_runs: 0,
  carreras_empujadas: 0,
  lanzo: false,
  ponches: 0,
  carreras_permitidas: 0,
  entradas_lanzadas: 0,
  juego_ganado: false,
};

export function PlayerStatRow({
  jugador,
  value,
  onChange,
}: {
  jugador: Jugador;
  value: StatRowValue;
  onChange: (next: StatRowValue) => void;
}) {
  const [open, setOpen] = useState(false);

  const tieneStats =
    value.turnos_al_bate > 0 ||
    value.hits > 0 ||
    value.home_runs > 0 ||
    value.carreras_empujadas > 0 ||
    value.lanzo;

  function set<K extends keyof StatRowValue>(key: K, next: StatRowValue[K]) {
    onChange({ ...value, [key]: next });
  }

  return (
    <div
      className={`rounded-xl border ${
        tieneStats ? "border-neon-blue/40" : "border-liga-border"
      } bg-liga-surface`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3"
      >
        <div className="flex items-center gap-2 text-left">
          {jugador.numero && (
            <span className="text-xs font-bold text-liga-muted">#{jugador.numero}</span>
          )}
          <span className="font-medium text-white">{jugador.nombre_completo}</span>
        </div>
        <div className="flex items-center gap-2">
          {tieneStats && (
            <span className="rounded-full bg-neon-blue/15 px-2 py-0.5 text-[11px] font-semibold text-neon-blue">
              {value.hits}-{value.turnos_al_bate}
              {value.lanzo ? " · P" : ""}
            </span>
          )}
          <span className="text-liga-muted">{open ? "▲" : "▼"}</span>
        </div>
      </button>

      {open && (
        <div className="flex flex-col gap-5 border-t border-liga-border px-4 pb-5 pt-4">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-liga-muted">
              Bateo
            </p>
            <div className="grid grid-cols-4 gap-2">
              <StatCounter
                label="AB"
                value={value.turnos_al_bate}
                onChange={(v) => set("turnos_al_bate", v)}
              />
              <StatCounter
                label="H"
                value={value.hits}
                max={value.turnos_al_bate}
                onChange={(v) => set("hits", v)}
              />
              <StatCounter
                label="HR"
                value={value.home_runs}
                max={value.hits}
                onChange={(v) => set("home_runs", v)}
              />
              <StatCounter
                label="CE"
                value={value.carreras_empujadas}
                onChange={(v) => set("carreras_empujadas", v)}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-white">
            <input
              type="checkbox"
              checked={value.lanzo}
              onChange={(e) => set("lanzo", e.target.checked)}
              className="h-5 w-5 rounded border-liga-border accent-neon-red"
            />
            Este jugador lanzó (pitcher)
          </label>

          {value.lanzo && (
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-liga-muted">
                Pitcheo
              </p>
              <div className="grid grid-cols-3 gap-2">
                <StatCounter
                  label="SO"
                  value={value.ponches}
                  accent="red"
                  onChange={(v) => set("ponches", v)}
                />
                <StatCounter
                  label="CP"
                  value={value.carreras_permitidas}
                  accent="red"
                  onChange={(v) => set("carreras_permitidas", v)}
                />
                <StatCounter
                  label="Entradas"
                  value={value.entradas_lanzadas}
                  max={9}
                  accent="red"
                  onChange={(v) => set("entradas_lanzadas", v)}
                />
              </div>
              <label className="mt-4 flex items-center gap-2 text-sm text-white">
                <input
                  type="checkbox"
                  checked={value.juego_ganado}
                  onChange={(e) => set("juego_ganado", e.target.checked)}
                  className="h-5 w-5 rounded border-liga-border accent-neon-blue"
                />
                Juego ganado (JG) por este pitcher
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
