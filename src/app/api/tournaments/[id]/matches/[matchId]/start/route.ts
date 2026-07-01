import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Inicia el partido: valida que ambos equipos estén listos y con un Pitcher
// marcado en su alineación, y arranca el estado en vivo (bateador/pitcher/bases).
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; matchId: string } }
) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;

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
  if (match.status !== "scheduled")
    return NextResponse.json({ error: "El partido ya empezó o ya terminó" }, { status: 409 });
  if (!match.team1_ready || !match.team2_ready)
    return NextResponse.json({ error: "Ambos equipos deben marcar su alineación como lista" }, { status: 409 });

  const { data: lineups } = await svc
    .from("match_lineups")
    .select("team_id, player_id, position")
    .eq("match_id", params.matchId);

  const team1Lineup = (lineups ?? []).filter((l) => l.team_id === match.team1_id);
  const team2Lineup = (lineups ?? []).filter((l) => l.team_id === match.team2_id);

  if (team1Lineup.length === 0 || team2Lineup.length === 0)
    return NextResponse.json({ error: "Ambos equipos necesitan una alineación" }, { status: 409 });

  const team1Pitchers = team1Lineup.filter((l) => l.position === "Pitcher");
  const team2Pitchers = team2Lineup.filter((l) => l.position === "Pitcher");
  if (team1Pitchers.length !== 1 || team2Pitchers.length !== 1)
    return NextResponse.json(
      { error: "Cada equipo debe tener exactamente un Pitcher marcado en su alineación" },
      { status: 409 }
    );

  const { error } = await svc
    .from("matches")
    .update({
      status: "live",
      innings: [{ team1_runs: 0, team2_runs: 0 }],
      current_inning: 1,
      current_half: "top",
      outs: 0,
      strikes: 0,
      balls: 0,
      on_first: null,
      on_second: null,
      on_third: null,
      team1_batter_idx: 0,
      team2_batter_idx: 0,
      team1_pitcher_id: team1Pitchers[0].player_id,
      team2_pitcher_id: team2Pitchers[0].player_id,
    })
    .eq("id", params.matchId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await svc.from("match_events").insert({
    match_id: params.matchId,
    tournament_id: params.id,
    text: "¡Comienza el partido!",
  });

  return NextResponse.json({ ok: true });
}
