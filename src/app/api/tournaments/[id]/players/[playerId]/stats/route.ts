import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

const NUMERIC_FIELDS = [
  "at_bats",
  "hits",
  "home_runs",
  "rbis",
  "runs",
  "strikeouts",
  "pitches_thrown",
  "runs_allowed",
  "innings_pitched",
  "strikeouts_pitched",
] as const;

// Edita el número/posición/stats acumuladas de un jugador (solo admin o el capitán de su equipo).
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; playerId: string } }
) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin" && role.role !== "captain")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: player } = await svc
    .from("players")
    .select("id, team_id")
    .eq("id", params.playerId)
    .eq("tournament_id", params.id)
    .single();
  if (!player) return NextResponse.json({ error: "Jugador no encontrado" }, { status: 404 });

  if (role.role === "captain" && role.teamId !== player.team_id)
    return NextResponse.json({ error: "Solo puedes editar jugadores de tu equipo" }, { status: 403 });

  const update: Record<string, unknown> = {};
  if (typeof body?.number === "string") update.number = body.number.slice(0, 10);
  if (typeof body?.position === "string") update.position = body.position;
  for (const key of NUMERIC_FIELDS) {
    if (key in (body ?? {})) {
      const n = Number((body as any)[key]);
      if (Number.isFinite(n) && n >= 0) update[key] = n;
    }
  }

  if (Object.keys(update).length === 0)
    return NextResponse.json({ error: "Nada que actualizar" }, { status: 400 });

  const { error } = await svc.from("players").update(update).eq("id", params.playerId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
