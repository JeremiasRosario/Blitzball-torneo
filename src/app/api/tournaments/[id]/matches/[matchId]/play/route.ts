import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";
import { applyPlay, type ScoreEvent } from "@/lib/season";

export const runtime = "nodejs";

// Aplica UNA jugada del marcador en vivo: calcula el nuevo estado del partido
// (marcador, conteo, corredores, bateador actual) y las estadísticas del jugador
// que corresponda (bateador/pitcher/corredores que anotan), y las persiste juntas.
// Admin o capitán de cualquiera de los dos equipos del partido.
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; matchId: string } }
) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;
  const event = body?.event as ScoreEvent | undefined;

  if (!event?.type) return NextResponse.json({ error: "Falta la jugada" }, { status: 400 });

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin" && role.role !== "captain")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: match } = await svc
    .from("matches")
    .select("*")
    .eq("id", params.matchId)
    .eq("tournament_id", params.id)
    .single();
  if (!match) return NextResponse.json({ error: "Partido no encontrado" }, { status: 404 });

  if (role.role === "captain" && role.teamId !== match.team1_id && role.teamId !== match.team2_id)
    return NextResponse.json({ error: "No eres capitán de ninguno de estos equipos" }, { status: 403 });
  if (match.status !== "live")
    return NextResponse.json({ error: "El partido no está en vivo" }, { status: 409 });

  const [{ data: team1Lineup }, { data: team2Lineup }, { data: teams }] = await Promise.all([
    svc
      .from("match_lineups")
      .select("player_id, slot_order, position")
      .eq("match_id", params.matchId)
      .eq("team_id", match.team1_id),
    svc
      .from("match_lineups")
      .select("player_id, slot_order, position")
      .eq("match_id", params.matchId)
      .eq("team_id", match.team2_id),
    svc.from("teams").select("id, name").in("id", [match.team1_id, match.team2_id]),
  ]);

  const team1Name = teams?.find((t) => t.id === match.team1_id)?.name ?? "Equipo 1";
  const team2Name = teams?.find((t) => t.id === match.team2_id)?.name ?? "Equipo 2";

  const { patch, playerDeltas, eventText } = applyPlay(
    { match, team1Lineup: team1Lineup ?? [], team2Lineup: team2Lineup ?? [] },
    event,
    { team1: team1Name, team2: team2Name }
  );

  const { data: updated, error: updErr } = await svc
    .from("matches")
    .update({ ...patch, version: match.version + 1 })
    .eq("id", params.matchId)
    .eq("version", match.version)
    .select("id");
  if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });
  if (!updated || updated.length === 0)
    return NextResponse.json(
      { error: "Otro anotador registró una jugada al mismo tiempo, refresca e intenta de nuevo" },
      { status: 409 }
    );

  if (playerDeltas.length > 0) {
    const { error: rpcErr } = await svc.rpc("apply_player_deltas", { deltas: playerDeltas });
    if (rpcErr) return NextResponse.json({ error: rpcErr.message }, { status: 500 });
  }

  if (eventText) {
    await svc.from("match_events").insert({
      match_id: params.matchId,
      tournament_id: params.id,
      text: eventText,
    });
  }

  return NextResponse.json({ ok: true });
}
