import type { VistaPosiciones } from "@/lib/types";

// Barra horizontal G/P por equipo, en el mismo espíritu visual del
// reporte impreso original (neón azul = ganados, neón rojo = perdidos).
export function RecordBars({ equipo }: { equipo: VistaPosiciones }) {
  const total = equipo.g + equipo.p || 1;
  const pctG = (equipo.g / total) * 100;

  return (
    <div className="flex items-center gap-3">
      <span className="w-8 shrink-0 text-xs font-semibold text-liga-muted">
        {equipo.siglas ?? equipo.nombre.slice(0, 3).toUpperCase()}
      </span>
      <div className="flex h-3 flex-1 overflow-hidden rounded-full bg-liga-surface2">
        <div
          className="h-full bg-neon-blue shadow-neon-blue"
          style={{ width: `${pctG}%` }}
        />
        <div
          className="h-full bg-neon-red shadow-neon-red"
          style={{ width: `${100 - pctG}%` }}
        />
      </div>
      <span className="w-14 shrink-0 text-right text-xs tabular-nums text-liga-muted">
        {equipo.g}-{equipo.p}
      </span>
    </div>
  );
}
