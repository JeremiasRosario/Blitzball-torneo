import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Borra un elemento de la galería (solo admin): registro + archivo en Storage.
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; mediaId: string } }
) {
  const token = req.nextUrl.searchParams.get("token");

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: item } = await svc
    .from("media_items")
    .select("storage_path")
    .eq("id", params.mediaId)
    .eq("tournament_id", params.id)
    .single();

  await svc
    .from("media_items")
    .delete()
    .eq("id", params.mediaId)
    .eq("tournament_id", params.id);

  if (item?.storage_path) {
    await svc.storage.from("media").remove([item.storage_path]);
  }

  return NextResponse.json({ ok: true });
}
