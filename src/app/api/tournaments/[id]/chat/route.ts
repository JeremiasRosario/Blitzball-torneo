import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";
import type { ChatSenderRole } from "@/lib/types";

export const runtime = "nodejs";

const ROLE_LABEL: Record<"admin" | "captain" | "voter", ChatSenderRole> = {
  admin: "admin",
  captain: "captain",
  voter: "fan",
};

// Publica un mensaje en el chat de la liga. Cualquier rol con token válido
// (admin, capitán, o el voter_token reusado como enlace público de temporada).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;
  const senderName = String(body?.senderName ?? "").trim();
  const text = String(body?.text ?? "").trim();

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role === "spectator")
    return NextResponse.json({ error: "Necesitas un enlace válido para chatear" }, { status: 403 });

  if (!senderName) return NextResponse.json({ error: "Falta el nombre" }, { status: 400 });
  if (!text) return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });

  const { error } = await svc.from("chat_messages").insert({
    tournament_id: params.id,
    sender_name: senderName.slice(0, 30),
    team_id: role.role === "captain" ? role.teamId : null,
    sender_role: ROLE_LABEL[role.role],
    text: text.slice(0, 500),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
