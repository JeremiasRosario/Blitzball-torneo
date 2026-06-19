import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const tournamentId = body?.tournamentId as string | undefined;
  const token = body?.voterToken as string | undefined;
  const voterId = String(body?.voterId ?? "").trim();
  const scores = body?.scores as
    | Record<string, { def: number; pit: number; bat: number }>
    | undefined;

  if (!tournamentId || !voterId || !scores)
    return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });

  const svc = createServiceClient();
  const role = await resolveRole(svc, tournamentId, token);
  if (role.role !== "voter" && role.role !== "admin")
    return NextResponse.json({ error: "Enlace de votación inválido" }, { status: 403 });

  const { data: t } = await svc
    .from("tournaments")
    .select("phase")
    .eq("id", tournamentId)
    .single();
  if (t?.phase !== "voting")
    return NextResponse.json({ error: "La votación no está abierta" }, { status: 409 });

  const clamp = (n: unknown) => Math.max(1, Math.min(100, Math.round(Number(n))));

  const rows = Object.entries(scores)
    .map(([player_id, s]) => ({
      tournament_id: tournamentId,
      player_id,
      voter_id: voterId,
      def_score: clamp(s?.def),
      pit_score: clamp(s?.pit),
      bat_score: clamp(s?.bat),
    }))
    .filter(
      (r) =>
        Number.isFinite(r.def_score) &&
        Number.isFinite(r.pit_score) &&
        Number.isFinite(r.bat_score)
    );

  if (!rows.length) return NextResponse.json({ error: "Sin puntuaciones" }, { status: 400 });

  const { error } = await svc
    .from("votes")
    .upsert(rows, { onConflict: "player_id,voter_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, saved: rows.length });
}
