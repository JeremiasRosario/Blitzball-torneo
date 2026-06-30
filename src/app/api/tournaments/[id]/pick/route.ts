import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";
import { roundOfPick, draftOrderOfPick, totalPicks } from "@/lib/draft";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.draftToken as string | undefined;
  const playerId = body?.playerId as string | undefined;

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "captain")
    return NextResponse.json({ error: "Solo un capitán puede elegir" }, { status: 403 });
  if (!playerId) return NextResponse.json({ error: "Falta el jugador" }, { status: 400 });

  const { data: t } = await svc
    .from("tournaments")
    .select("phase, current_pick, num_teams, roster_size")
    .eq("id", params.id)
    .single();
  if (!t) return NextResponse.json({ error: "No existe" }, { status: 404 });
  if (t.phase !== "draft")
    return NextResponse.json({ error: "El draft no está activo" }, { status: 409 });

  const pickNumber: number = t.current_pick;
  const round = roundOfPick(pickNumber, t.num_teams);
  const expectedOrder = draftOrderOfPick(pickNumber, t.num_teams);

  // ¿Le toca a este capitán?
  const { data: myTeam } = await svc
    .from("teams")
    .select("id, draft_order, name")
    .eq("id", role.teamId)
    .single();
  if (!myTeam) return NextResponse.json({ error: "Equipo no encontrado" }, { status: 404 });
  if (myTeam.draft_order !== expectedOrder)
    return NextResponse.json({ error: "No es tu turno todavía" }, { status: 409 });

  // Validar jugador
  const { data: player } = await svc
    .from("players")
    .select("id, tier, is_captain, team_id, name")
    .eq("id", playerId)
    .eq("tournament_id", params.id)
    .single();
  if (!player) return NextResponse.json({ error: "Jugador inexistente" }, { status: 404 });
  if (player.is_captain)
    return NextResponse.json({ error: "Ese jugador es capitán" }, { status: 409 });
  if (player.team_id)
    return NextResponse.json({ error: "Ese jugador ya fue elegido" }, { status: 409 });
  if (player.tier !== round)
    return NextResponse.json(
      { error: `Solo puedes elegir jugadores del tier ${round} en esta ronda` },
      { status: 409 }
    );

  // Insertar pick (las restricciones UNIQUE evitan duplicados/condición de carrera)
  const { error: insErr } = await svc.from("draft_picks").insert({
    tournament_id: params.id,
    team_id: myTeam.id,
    player_id: player.id,
    round,
    pick_number: pickNumber,
  });
  if (insErr)
    return NextResponse.json(
      { error: "Ese pick ya se registró, refresca el tablero" },
      { status: 409 }
    );

  await svc.from("players").update({ team_id: myTeam.id }).eq("id", player.id);

  const total = totalPicks(t.num_teams, t.roster_size);
  const next = pickNumber + 1;
  if (next > total) {
    await svc.from("tournaments").update({ phase: "season", current_pick: next }).eq("id", params.id);
  } else {
    await svc.from("tournaments").update({ current_pick: next }).eq("id", params.id);
  }

  return NextResponse.json({ ok: true });
}
