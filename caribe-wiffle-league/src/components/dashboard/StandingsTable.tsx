import type { VistaPosiciones } from "@/lib/types";
import { formatPct } from "@/lib/stats";

// Tabla de posiciones compacta, pensada para pantalla angosta: solo
// las columnas que pide el enunciado (PJ, G, P, PCT, CA, CP, DIF).
export function StandingsTable({ equipos }: { equipos: VistaPosiciones[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-liga-border">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="border-b border-liga-border bg-liga-surface text-xs text-liga-muted">
            <th className="px-3 py-2 text-left font-medium">Equipo</th>
            <th className="px-2 py-2 text-right font-medium">PJ</th>
            <th className="px-2 py-2 text-right font-medium">G</th>
            <th className="px-2 py-2 text-right font-medium">P</th>
            <th className="px-2 py-2 text-right font-medium">PCT</th>
            <th className="px-2 py-2 text-right font-medium">CA</th>
            <th className="px-2 py-2 text-right font-medium">CP</th>
            <th className="px-2 py-2 text-right font-medium">DIF</th>
          </tr>
        </thead>
        <tbody>
          {equipos.map((e, i) => (
            <tr
              key={e.equipo_id}
              className={`border-b border-liga-border/60 last:border-0 ${
                i === 0 ? "bg-neon-blue/5" : ""
              }`}
            >
              <td className="px-3 py-2 font-medium text-white">{e.nombre}</td>
              <td className="px-2 py-2 text-right tabular-nums text-liga-muted">{e.pj}</td>
              <td className="px-2 py-2 text-right tabular-nums text-neon-blue">{e.g}</td>
              <td className="px-2 py-2 text-right tabular-nums text-neon-red">{e.p}</td>
              <td className="px-2 py-2 text-right tabular-nums">{formatPct(e.pct)}</td>
              <td className="px-2 py-2 text-right tabular-nums text-liga-muted">{e.ca}</td>
              <td className="px-2 py-2 text-right tabular-nums text-liga-muted">{e.cp}</td>
              <td
                className={`px-2 py-2 text-right tabular-nums font-semibold ${
                  e.dif > 0 ? "text-neon-blue" : e.dif < 0 ? "text-neon-red" : "text-liga-muted"
                }`}
              >
                {e.dif > 0 ? `+${e.dif}` : e.dif}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
