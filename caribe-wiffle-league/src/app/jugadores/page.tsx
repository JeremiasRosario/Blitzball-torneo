import { createClient } from "@/lib/supabase/server";
import { Tabs } from "@/components/ui/Tabs";
import { formatAvg } from "@/lib/stats";
import type { VistaBateo, VistaPitcheo } from "@/lib/types";

export const revalidate = 30;

export default async function JugadoresPage() {
  const supabase = await createClient();
  const [{ data: bateo }, { data: pitcheo }] = await Promise.all([
    supabase.from("vista_bateo").select("*").order("avg", { ascending: false }).returns<VistaBateo[]>(),
    supabase.from("vista_pitcheo").select("*").order("so", { ascending: false }).returns<VistaPitcheo[]>(),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-6 safe-top">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-neon-blue">Módulo C</p>
        <h1 className="text-2xl font-bold text-white">Estadísticas individuales</h1>
      </header>

      <Tabs
        tabs={[
          { label: "Bateo", content: <TablaBateo filas={bateo ?? []} /> },
          { label: "Pitcheo", content: <TablaPitcheo filas={pitcheo ?? []} /> },
        ]}
      />
    </main>
  );
}

function TablaBateo({ filas }: { filas: VistaBateo[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-liga-border">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-liga-border bg-liga-surface text-xs text-liga-muted">
            <th className="px-3 py-2 text-left font-medium">Jugador</th>
            <th className="px-2 py-2 text-right font-medium">AB</th>
            <th className="px-2 py-2 text-right font-medium">H</th>
            <th className="px-2 py-2 text-right font-medium">HR</th>
            <th className="px-2 py-2 text-right font-medium">CE</th>
            <th className="px-2 py-2 text-right font-medium">AVG</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((j) => (
            <tr key={j.jugador_id} className="border-b border-liga-border/60 last:border-0">
              <td className="px-3 py-2">
                <p className="font-medium text-white">{j.nombre_completo}</p>
                <p className="text-xs text-liga-muted">{j.equipo_nombre}</p>
              </td>
              <td className="px-2 py-2 text-right tabular-nums text-liga-muted">{j.ab}</td>
              <td className="px-2 py-2 text-right tabular-nums">{j.h}</td>
              <td className="px-2 py-2 text-right tabular-nums text-neon-blue">{j.hr}</td>
              <td className="px-2 py-2 text-right tabular-nums">{j.ce}</td>
              <td className="px-2 py-2 text-right tabular-nums font-semibold">{formatAvg(j.avg)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TablaPitcheo({ filas }: { filas: VistaPitcheo[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-liga-border">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-liga-border bg-liga-surface text-xs text-liga-muted">
            <th className="px-3 py-2 text-left font-medium">Jugador</th>
            <th className="px-2 py-2 text-right font-medium">JL</th>
            <th className="px-2 py-2 text-right font-medium">JG</th>
            <th className="px-2 py-2 text-right font-medium">SO</th>
            <th className="px-2 py-2 text-right font-medium">CP</th>
            <th className="px-2 py-2 text-right font-medium">CP/J</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((j) => (
            <tr key={j.jugador_id} className="border-b border-liga-border/60 last:border-0">
              <td className="px-3 py-2">
                <p className="font-medium text-white">{j.nombre_completo}</p>
                <p className="text-xs text-liga-muted">{j.equipo_nombre}</p>
              </td>
              <td className="px-2 py-2 text-right tabular-nums text-liga-muted">{j.jl}</td>
              <td className="px-2 py-2 text-right tabular-nums text-neon-blue">{j.jg}</td>
              <td className="px-2 py-2 text-right tabular-nums">{j.so}</td>
              <td className="px-2 py-2 text-right tabular-nums">{j.cp}</td>
              <td className="px-2 py-2 text-right tabular-nums font-semibold">
                {j.prom_cp_juego?.toFixed(2) ?? "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
