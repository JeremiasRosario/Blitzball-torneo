import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Cambia el pitcher actual de UN equipo a mitad de partido (relevo).
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; matchId: string } }
) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;
  const teamId = body?.teamId as string | undefined;
  const playerId = body?.playerId as string | undefined;

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin" && role.role !== "captain")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: match } = await svc
    .from("matches")
    .select("id, status, team1_id, team2_id")
    .eq("id", params.matchId)
    .eq("tournament_id", params.id)
    .single();
  if (!match) return NextResponse.json({ error: "Partido no encontrado" }, { status: 404 });

  if (!teamId || (teamId !== match.team1_id && teamId !== match.team2_id))
    return NextResponse.json({ error: "Equipo inválido para este partido" }, { status: 400 });
  if (role.role === "captain" && role.teamId !== teamId)
    return NextResponse.json({ error: "Solo puedes cambiar el pitcher de tu equipo" }, { status: 403 });
  if (match.status !== "live")
    return NextResponse.json({ error: "El partido no está en vivo" }, { status: 409 });
  if (!playerId) return NextResponse.json({ error: "Falta el jugador" }, { status: 400 });

  const { data: player } = await svc
    .from("players")
    .select("id, name, team_id")
    .eq("id", playerId)
    .eq("tournament_id", params.id)
    .single();
  if (!player || player.team_id !== teamId)
    return NextResponse.json({ error: "Ese jugador no pertenece a este equipo" }, { status: 400 });

  const field = teamId === match.team1_id ? "team1_pitcher_id" : "team2_pitcher_id";
  const { error } = await svc.from("matches").update({ [field]: playerId }).eq("id", params.matchId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await svc.from("match_events").insert({
    match_id: params.matchId,
    tournament_id: params.id,
    text: `Cambio de pitcher: entra ${player.name}.`,
  });

  return NextResponse.json({ ok: true });
}
