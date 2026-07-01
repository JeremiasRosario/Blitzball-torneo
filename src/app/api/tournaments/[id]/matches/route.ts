import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Programar un partido nuevo (solo admin, solo en fase season).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.adminToken as string | undefined;
  const team1Id = body?.team1Id as string | undefined;
  const team2Id = body?.team2Id as string | undefined;
  const scheduledDate = (body?.scheduledDate as string | undefined) || null;
  const scheduledTime = (body?.scheduledTime as string | undefined) || null;

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: t } = await svc
    .from("tournaments")
    .select("phase")
    .eq("id", params.id)
    .single();
  if (t?.phase !== "season")
    return NextResponse.json(
      { error: "Solo puedes programar partidos durante la temporada" },
      { status: 409 }
    );

  if (!team1Id || !team2Id || team1Id === team2Id)
    return NextResponse.json({ error: "Selecciona dos equipos distintos" }, { status: 400 });

  const { data: teams } = await svc
    .from("teams")
    .select("id")
    .eq("tournament_id", params.id)
    .in("id", [team1Id, team2Id]);
  if ((teams ?? []).length !== 2)
    return NextResponse.json({ error: "Equipo inválido" }, { status: 400 });

  const { data: match, error } = await svc
    .from("matches")
    .insert({
      tournament_id: params.id,
      team1_id: team1Id,
      team2_id: team2Id,
      scheduled_date: scheduledDate,
      scheduled_time: scheduledTime,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, match });
}
