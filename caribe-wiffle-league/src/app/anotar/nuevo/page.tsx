import { createClient } from "@/lib/supabase/server";
import { ScoreEntryForm } from "@/components/scoring/ScoreEntryForm";
import type { Equipo } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AnotarNuevoJuegoPage() {
  const supabase = await createClient();
  const { data: equipos } = await supabase
    .from("equipos")
    .select("*")
    .eq("activo", true)
    .order("nombre")
    .returns<Equipo[]>();

  return <ScoreEntryForm equipos={equipos ?? []} />;
}
