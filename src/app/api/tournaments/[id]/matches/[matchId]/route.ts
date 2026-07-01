import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Campos que solo el admin puede tocar (quiénes juegan y cuándo).
const ADMIN_ONLY_FIELDS = ["team1_id", "team2_id", "scheduled_date", "scheduled_time"] as const;

// Campos administrativos del partido (no de la jugada a jugada): admin o el
// capitán de cualquiera de los dos equipos. Cerrar un partido con resultado final
// sin jugar el modo en vivo, o anotar un resumen. El estado de juego en vivo
// (entradas, outs/bolas/strikes, corredores, bateador/pitcher) SOLO se toca desde
// /matches/[matchId]/play y /matches/[matchId]/start — nunca desde este endpoint.
const LIVE_FIELDS = ["team1_score", "team2_score", "status", "live_summary"] as const;

export async function PATCH(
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
    .select("id, team1_id, team2_id")
    .eq("id", params.matchId)
    .eq("tournament_id", params.id)
    .single();
  if (!match) return NextResponse.json({ error: "Partido no encontrado" }, { status: 404 });

  const isCaptainOfMatch =
    role.role === "captain" && (role.teamId === match.team1_id || role.teamId === match.team2_id);
  if (role.role === "captain" && !isCaptainOfMatch)
    return NextResponse.json({ error: "No eres capitán de ninguno de estos equipos" }, { status: 403 });

  const allowedFields: string[] =
    role.role === "admin" ? [...ADMIN_ONLY_FIELDS, ...LIVE_FIELDS] : [...LIVE_FIELDS];

  const update: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (key in (body ?? {})) update[key] = (body as any)[key];
  }

  // "Listo" de cada capitán: cada quien solo puede marcar el suyo (admin puede marcar ambos).
  if (role.role === "admin") {
    if ("team1Ready" in (body ?? {})) update.team1_ready = body.team1Ready;
    if ("team2Ready" in (body ?? {})) update.team2_ready = body.team2Ready;
  } else if (role.role === "captain") {
    if (role.teamId === match.team1_id && "team1Ready" in (body ?? {}))
      update.team1_ready = body.team1Ready;
    if (role.teamId === match.team2_id && "team2Ready" in (body ?? {}))
      update.team2_ready = body.team2Ready;
  }

  if (Object.keys(update).length === 0)
    return NextResponse.json({ error: "Nada que actualizar" }, { status: 400 });

  const { error } = await svc.from("matches").update(update).eq("id", params.matchId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; matchId: string } }
) {
  const token = req.nextUrl.searchParams.get("token");

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { error } = await svc
    .from("matches")
    .delete()
    .eq("id", params.matchId)
    .eq("tournament_id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
