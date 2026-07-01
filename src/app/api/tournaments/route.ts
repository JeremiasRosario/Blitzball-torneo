import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { makeToken, ADMIN_CODE } from "@/lib/tokens";

export const runtime = "nodejs";

function cleanNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of raw) {
    const name = String(r ?? "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const name = String(body?.name ?? "").trim();
  const numTeams = Number(body?.num_teams ?? 4);
  const rosterSize = Number(body?.roster_size ?? 6);
  const players = cleanNames(body?.players);

  if (!name) return NextResponse.json({ error: "Falta el nombre del torneo" }, { status: 400 });
  if (!Number.isInteger(numTeams) || numTeams < 2 || numTeams > 8)
    return NextResponse.json({ error: "num_teams debe estar entre 2 y 8" }, { status: 400 });
  if (!Number.isInteger(rosterSize) || rosterSize < 2 || rosterSize > 20)
    return NextResponse.json({ error: "roster_size debe estar entre 2 y 20" }, { status: 400 });
  if (players.length < numTeams)
    return NextResponse.json(
      { error: `Necesitas al menos ${numTeams} jugadores (uno por capitán)` },
      { status: 400 }
    );

  const svc = createServiceClient();
  const adminToken = ADMIN_CODE;
  const voterToken = makeToken();

  const { data: tournament, error: tErr } = await svc
    .from("tournaments")
    .insert({ name, num_teams: numTeams, roster_size: rosterSize, phase: "setup" })
    .select()
    .single();

  if (tErr || !tournament)
    return NextResponse.json({ error: tErr?.message ?? "No se pudo crear" }, { status: 500 });

  const { error: sErr } = await svc.from("secrets").insert({
    tournament_id: tournament.id,
    admin_token: adminToken,
    voter_token: voterToken,
  });
  if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 });

  const { error: pErr } = await svc.from("players").insert(
    players.map((n) => ({ tournament_id: tournament.id, name: n }))
  );
  if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 });

  return NextResponse.json({
    id: tournament.id,
    adminToken,
    voterToken,
  });
}
