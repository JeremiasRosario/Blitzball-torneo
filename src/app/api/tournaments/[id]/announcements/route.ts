import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Publica un anuncio de la liga (solo admin).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.adminToken as string | undefined;
  const title = String(body?.title ?? "").trim();
  const content = String(body?.content ?? "").trim();
  const author = String(body?.author ?? "Administración").trim() || "Administración";

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  if (!title || !content)
    return NextResponse.json({ error: "Falta título o contenido" }, { status: 400 });

  const { error } = await svc.from("announcements").insert({
    tournament_id: params.id,
    title: title.slice(0, 150),
    content: content.slice(0, 2000),
    author: author.slice(0, 80),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
