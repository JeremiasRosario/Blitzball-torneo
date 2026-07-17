import { createClient } from "@/lib/supabase/server";
import { formatAvg } from "@/lib/stats";
import type { VistaBateo, VistaPitcheo } from "@/lib/types";

export const revalidate = 30;

// Mínimo de turnos al bate para calificar al líder de bateo — evita
// que un 1-de-1 (AVG 1.000) le gane a alguien con temporada real.
const AB_MINIMOS_PARA_AVG = 10;

export default async function LideresPage() {
  const supabase = await createClient();
  const [{ data: bateo }, { data: pitcheo }] = await Promise.all([
    supabase.from("vista_bateo").select("*").returns<VistaBateo[]>(),
    supabase.from("vista_pitcheo").select("*").returns<VistaPitcheo[]>(),
  ]);

  const bateadores = bateo ?? [];
  const pitchers = pitcheo ?? [];

  const liderAvg = [...bateadores]
    .filter((j) => j.ab >= AB_MINIMOS_PARA_AVG)
    .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0];
  const liderHr = [...bateadores].sort((a, b) => b.hr - a.hr)[0];
  const liderCe = [...bateadores].sort((a, b) => b.ce - a.ce)[0];
  const liderJg = [...pitchers].sort((a, b) => b.jg - a.jg)[0];
  const liderSo = [...pitchers].sort((a, b) => b.so - a.so)[0];

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-6 safe-top">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-neon-red">Módulo D</p>
        <h1 className="text-2xl font-bold text-white">Los mejores de la temporada</h1>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-liga-muted">Top bateadores</h2>
        <LiderCard
          titulo="Líder de bateo"
          valor={liderAvg ? formatAvg(liderAvg.avg) : "-"}
          jugador={liderAvg}
        />
        <LiderCard titulo="Líder de poder (HR)" valor={liderHr?.hr ?? "-"} jugador={liderHr} />
        <LiderCard titulo="Líder de remolcadas (CE)" valor={liderCe?.ce ?? "-"} jugador={liderCe} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-liga-muted">Top pitchers</h2>
        <LiderCard titulo="Líder de victorias (JG)" valor={liderJg?.jg ?? "-"} jugador={liderJg} />
        <LiderCard titulo="Líder de dominio (SO)" valor={liderSo?.so ?? "-"} jugador={liderSo} />
      </section>
    </main>
  );
}

function LiderCard({
  titulo,
  valor,
  jugador,
}: {
  titulo: string;
  valor: string | number;
  jugador?: { nombre_completo: string; equipo_nombre: string };
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-liga-border bg-liga-surface p-4 shadow-neon-blue/0">
      <div>
        <p className="text-xs uppercase tracking-wide text-liga-muted">{titulo}</p>
        <p className="text-base font-semibold text-white">
          {jugador?.nombre_completo ?? "Sin datos aún"}
        </p>
        {jugador && <p className="text-xs text-liga-muted">{jugador.equipo_nombre}</p>}
      </div>
      <p className="text-2xl font-bold tabular-nums text-neon-blue">{valor}</p>
    </div>
  );
}
