import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Agregar jugadores (solo admin, solo en fase setup).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.adminToken as string | undefined;
  const names: string[] = Array.isArray(body?.names)
    ? body.names.map((n: any) => String(n ?? "").trim()).filter(Boolean)
    : [];

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: t } = await svc
    .from("tournaments")
    .select("phase")
    .eq("id", params.id)
    .single();
  if (t?.phase !== "setup")
    return NextResponse.json(
      { error: "Solo puedes agregar jugadores antes de abrir la votación" },
      { status: 409 }
    );

  if (!names.length) return NextResponse.json({ error: "Sin nombres" }, { status: 400 });

  const { error } = await svc
    .from("players")
    .insert(names.map((n) => ({ tournament_id: params.id, name: n })));
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, added: names.length });
}

// Eliminar un jugador (solo admin, solo en fase setup).
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.nextUrl.searchParams.get("token");
  const playerId = req.nextUrl.searchParams.get("playerId");

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: t } = await svc
    .from("tournaments")
    .select("phase")
    .eq("id", params.id)
    .single();
  if (t?.phase !== "setup")
    return NextResponse.json(
      { error: "Solo puedes quitar jugadores antes de abrir la votación" },
      { status: 409 }
    );

  const { error } = await svc
    .from("players")
    .delete()
    .eq("id", playerId)
    .eq("tournament_id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
