import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Devuelve la info privada del torneo (links de votante y de cada capitán).
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.nextUrl.searchParams.get("token");
  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role !== "admin")
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { data: tournament } = await svc
    .from("tournaments")
    .select("*")
    .eq("id", params.id)
    .single();
  if (!tournament) return NextResponse.json({ error: "No existe" }, { status: 404 });

  const { data: secret } = await svc
    .from("secrets")
    .select("voter_token")
    .eq("tournament_id", params.id)
    .single();

  const { data: teams } = await svc
    .from("teams")
    .select("id, name, draft_order, captain_player_id, team_secrets(draft_token)")
    .eq("tournament_id", params.id)
    .order("draft_order");

  return NextResponse.json({
    tournament,
    voterToken: secret?.voter_token ?? null,
    teams: (teams ?? []).map((t: any) => ({
      id: t.id,
      name: t.name,
      draft_order: t.draft_order,
      captain_player_id: t.captain_player_id,
      draftToken: t.team_secrets?.[0]?.draft_token ?? t.team_secrets?.draft_token ?? null,
    })),
  });
}
