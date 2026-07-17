import { createClient } from "@/lib/supabase/server";
import { StandingsTable } from "@/components/dashboard/StandingsTable";
import { RecordBars } from "@/components/dashboard/RecordBars";
import type { VistaPosiciones } from "@/lib/types";

export const revalidate = 30;

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: equipos } = await supabase
    .from("vista_posiciones")
    .select("*")
    .returns<VistaPosiciones[]>();

  const tabla = equipos ?? [];
  const carrerasTotales = tabla.reduce((sum, e) => sum + e.ca, 0);
  const juegosTotales = tabla.reduce((sum, e) => sum + e.pj, 0) / 2;
  const promedioPorJuego = juegosTotales > 0 ? carrerasTotales / (juegosTotales * 2) : 0;

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pb-6 pt-6 safe-top">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-neon-blue">
          Caribe Media Wiffle League
        </p>
        <h1 className="text-2xl font-bold text-white">Tabla de posiciones</h1>
      </header>

      <section className="grid grid-cols-3 gap-2">
        <MetricTile label="Carreras totales" value={carrerasTotales} />
        <MetricTile label="Juegos de liga" value={juegosTotales} />
        <MetricTile label="Prom. x juego" value={promedioPorJuego.toFixed(1)} />
      </section>

      <section>
        <StandingsTable equipos={tabla} />
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-liga-border bg-liga-surface p-4">
        <h2 className="text-sm font-semibold text-liga-muted">Récord por equipo</h2>
        {tabla.map((e) => (
          <RecordBars key={e.equipo_id} equipo={e} />
        ))}
      </section>
    </main>
  );
}

function MetricTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-liga-border bg-liga-surface p-3 text-center">
      <p className="text-lg font-bold tabular-nums text-white">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-liga-muted">{label}</p>
    </div>
  );
}
