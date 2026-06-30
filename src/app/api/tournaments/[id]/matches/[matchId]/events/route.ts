import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Agrega una línea al play-by-play en vivo (admin o capitán de uno de los dos equipos).
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; matchId: string } }
) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;
  const text = String(body?.text ?? "").trim();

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

  if (role.role === "captain" && role.teamId !== match.team1_id && role.teamId !== match.team2_id)
    return NextResponse.json({ error: "No eres capitán de ninguno de estos equipos" }, { status: 403 });

  if (!text) return NextResponse.json({ error: "Falta el texto" }, { status: 400 });

  const { error } = await svc.from("match_events").insert({
    match_id: params.matchId,
    tournament_id: params.id,
    text: text.slice(0, 300),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
