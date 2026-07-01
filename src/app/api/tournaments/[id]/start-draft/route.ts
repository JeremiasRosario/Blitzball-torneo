import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";
import { captainCode } from "@/lib/tokens";
import { assignTiers } from "@/lib/draft";

export const runtime = "nodejs";

// voting -> draft : calcula overalls, capitanes, equipos y tiers.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.adminToken as string | undefined;

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: t } = await svc
    .from("tournaments")
    .select("*")
    .eq("id", params.id)
    .single();
  if (!t) return NextResponse.json({ error: "No existe" }, { status: 404 });
  if (t.phase !== "voting")
    return NextResponse.json({ error: "El torneo no está en fase de votación" }, { status: 409 });

  const numTeams: number = t.num_teams;
  const rosterSize: number = t.roster_size;

  const { data: players } = await svc
    .from("players")
    .select("id, name, created_at")
    .eq("tournament_id", params.id);
  if (!players || players.length < numTeams * rosterSize)
    return NextResponse.json(
      {
        error: `Hacen falta jugadores: necesitas ${numTeams * rosterSize} (${numTeams} equipos x ${rosterSize}) y tienes ${players?.length ?? 0}.`,
      },
      { status: 409 }
    );

  const { data: votes } = await svc
    .from("votes")
    .select("player_id, def_score, pit_score, bat_score")
    .eq("tournament_id", params.id);

  // Promedio por jugador y por categoría
  const agg = new Map<string, { def: number; pit: number; bat: number; n: number }>();
  for (const v of votes ?? []) {
    const a = agg.get(v.player_id) ?? { def: 0, pit: 0, bat: 0, n: 0 };
    a.def += v.def_score;
    a.pit += v.pit_score;
    a.bat += v.bat_score;
    a.n += 1;
    agg.set(v.player_id, a);
  }

  const round1 = (x: number) => Math.round(x * 10) / 10;

  const withOverall = players.map((p) => {
    const a = agg.get(p.id);
    const def = a && a.n > 0 ? round1(a.def / a.n) : 0;
    const pit = a && a.n > 0 ? round1(a.pit / a.n) : 0;
    const bat = a && a.n > 0 ? round1(a.bat / a.n) : 0;
    const overall = round1((def + pit + bat) / 3);
    return { ...p, def, pit, bat, overall, vote_count: a?.n ?? 0 };
  });

  // Orden global por overall desc (desempate estable por created_at)
  withOverall.sort(
    (x, y) => y.overall - x.overall || x.created_at.localeCompare(y.created_at)
  );

  // Guardar overall, categorías y vote_count de todos
  for (const p of withOverall) {
    await svc
      .from("players")
      .update({
        overall: p.overall,
        def: p.def,
        pit: p.pit,
        bat: p.bat,
        vote_count: p.vote_count,
      })
      .eq("id", p.id);
  }

  const captains = withOverall.slice(0, numTeams);
  const draftables = withOverall.slice(numTeams);

  // draft_order: el capitán MÁS DÉBIL elige primero (compensa el equilibrio)
  const captainsByOrder = [...captains].sort((a, b) => a.overall - b.overall);

  for (let i = 0; i < captainsByOrder.length; i++) {
    const cap = captainsByOrder[i];
    const draftOrder = i + 1;
    const draftToken = captainCode(draftOrder);

    const { data: team } = await svc
      .from("teams")
      .insert({
        tournament_id: params.id,
        name: `Equipo ${cap.name}`,
        captain_player_id: cap.id,
        draft_order: draftOrder,
      })
      .select("id")
      .single();
    if (!team) return NextResponse.json({ error: "No se pudo crear equipo" }, { status: 500 });

    await svc.from("team_secrets").insert({ team_id: team.id, draft_token: draftToken });
    await svc
      .from("players")
      .update({ is_captain: true, team_id: team.id })
      .eq("id", cap.id);
  }

  // Tiers para los draftables (ya están ordenados por overall desc)
  const tiers = assignTiers(draftables, numTeams);
  for (const tinfo of tiers) {
    await svc
      .from("players")
      .update({ tier: tinfo.tier, draft_rank: tinfo.draft_rank })
      .eq("id", tinfo.id);
  }

  await svc
    .from("tournaments")
    .update({ phase: "draft", current_pick: 1 })
    .eq("id", params.id);

  return NextResponse.json({ ok: true });
}
