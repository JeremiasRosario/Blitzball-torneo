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

// Publica un mensaje en el chat de la liga. Abierto a cualquiera (solo nombre,
// sin código). Si manda un código válido (admin/capitán), se etiqueta el mensaje.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const token = body?.token as string | undefined;
  const senderName = String(body?.senderName ?? "").trim();
  const text = String(body?.text ?? "").trim();

  if (!senderName) return NextResponse.json({ error: "Falta el nombre" }, { status: 400 });
  if (!text) return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  const senderRole: ChatSenderRole = role.role === "spectator" ? "fan" : ROLE_LABEL[role.role];

  const { error } = await svc.from("chat_messages").insert({
    tournament_id: params.id,
    sender_name: senderName.slice(0, 30),
    team_id: role.role === "captain" ? role.teamId : null,
    sender_role: senderRole,
    text: text.slice(0, 500),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
