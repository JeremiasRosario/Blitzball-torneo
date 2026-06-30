import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Reemplaza el reglamento completo del torneo (solo admin).
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.adminToken as string | undefined;
  const sections: { title: string; content: string[] }[] = Array.isArray(body?.sections)
    ? body.sections
    : [];

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  await svc.from("rule_sections").delete().eq("tournament_id", params.id);

  const clean = sections
    .map((s) => ({ title: String(s.title ?? "").trim(), content: (s.content ?? []).map((c) => String(c).trim()).filter(Boolean) }))
    .filter((s) => s.title);

  if (clean.length > 0) {
    const { error } = await svc.from("rule_sections").insert(
      clean.map((s, i) => ({
        tournament_id: params.id,
        title: s.title,
        content: s.content,
        sort_order: i,
      }))
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
