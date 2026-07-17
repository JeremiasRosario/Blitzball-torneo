import { createClient } from "@/lib/supabase/server";
import { PendingGamesList, type JuegoPendienteRow } from "@/components/admin/PendingGamesList";

export const dynamic = "force-dynamic";

// Módulo E: bandeja de "Juegos Pendientes". La query solo devuelve
// filas porque RLS ya filtra: un admin ve todos los pendientes, un
// anotador solo vería los suyos, y esta ruta asume rol admin (el
// layout de /admin debería redirigir si profile.rol !== 'admin').
export default async function JuegosPendientesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("juegos")
    .select(
      `id, fecha, carreras_local, carreras_visitante,
       local:equipo_local_id ( nombre ),
       visitante:equipo_visitante_id ( nombre ),
       anotador:creado_por ( nombre )`
    )
    .eq("estado", "pendiente")
    .order("fecha", { ascending: false });

  const juegos: JuegoPendienteRow[] = (data ?? []).map((j) => ({
    id: j.id,
    fecha: j.fecha,
    carreras_local: j.carreras_local,
    carreras_visitante: j.carreras_visitante,
    local_nombre: (j.local as unknown as { nombre: string } | null)?.nombre ?? "?",
    visitante_nombre: (j.visitante as unknown as { nombre: string } | null)?.nombre ?? "?",
    anotador_nombre: (j.anotador as unknown as { nombre: string } | null)?.nombre ?? "?",
  }));

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-6 safe-top">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-neon-red">Módulo E</p>
        <h1 className="text-2xl font-bold text-white">Juegos pendientes</h1>
      </header>

      <PendingGamesList juegos={juegos} />
    </main>
  );
}
