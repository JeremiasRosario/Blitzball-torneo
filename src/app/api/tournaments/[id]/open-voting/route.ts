import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// setup -> voting
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.adminToken as string | undefined;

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
    return NextResponse.json({ error: "La votación ya fue abierta" }, { status: 409 });

  const { error } = await svc
    .from("tournaments")
    .update({ phase: "voting" })
    .eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
