import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Da "like" a un elemento de la galería (cualquier rol no-spectator).
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; mediaId: string } }
) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role === "spectator")
    return NextResponse.json({ error: "Necesitas un enlace válido" }, { status: 403 });

  const { data: item } = await svc
    .from("media_items")
    .select("id, likes")
    .eq("id", params.mediaId)
    .eq("tournament_id", params.id)
    .single();
  if (!item) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const { error } = await svc.from("media_items").update({ likes: item.likes + 1 }).eq("id", params.mediaId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
