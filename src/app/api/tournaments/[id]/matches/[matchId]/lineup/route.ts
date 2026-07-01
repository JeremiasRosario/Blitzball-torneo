import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Define/reemplaza la alineación de UN equipo para el partido y marca su "listo".
// El capitán solo puede tocar la alineación de su propio equipo; el admin, la de cualquiera.
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; matchId: string } }
) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;
  const teamId = body?.teamId as string | undefined;
  const slots: { playerId: string; position: string }[] = Array.isArray(body?.slots)
    ? body.slots
    : [];
  const ready = Boolean(body?.ready);

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin" && role.role !== "captain")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: match } = await svc
    .from("matches")
    .select("id, team1_id, team2_id")
    .eq("id", params.matchId)
    .eq("tournament_id", params.id)
    .single();
  if (!match) return NextResponse.json({ error: "Partido no encontrado" }, { status: 404 });

  if (!teamId || (teamId !== match.team1_id && teamId !== match.team2_id))
    return NextResponse.json({ error: "Equipo inválido para este partido" }, { status: 400 });
  if (role.role === "captain" && role.teamId !== teamId)
    return NextResponse.json({ error: "Solo puedes editar la alineación de tu equipo" }, { status: 403 });

  await svc.from("match_lineups").delete().eq("match_id", params.matchId).eq("team_id", teamId);

  if (slots.length > 0) {
    const { error: insErr } = await svc.from("match_lineups").insert(
      slots.map((s, i) => ({
        match_id: params.matchId,
        team_id: teamId,
        player_id: s.playerId,
        position: s.position || "Left Field",
        slot_order: i + 1,
      }))
    );
    if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
  }

  const readyField = teamId === match.team1_id ? "team1_ready" : "team2_ready";
  await svc.from("matches").update({ [readyField]: ready }).eq("id", params.matchId);

  return NextResponse.json({ ok: true });
}
