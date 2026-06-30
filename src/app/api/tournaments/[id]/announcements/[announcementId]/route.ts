import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Borra un anuncio (solo admin).
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; announcementId: string } }
) {
  const token = req.nextUrl.searchParams.get("token");

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { error } = await svc
    .from("announcements")
    .delete()
    .eq("id", params.announcementId)
    .eq("tournament_id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
