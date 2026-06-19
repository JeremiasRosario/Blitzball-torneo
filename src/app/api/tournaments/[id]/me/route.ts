import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

// Indica qué rol tiene el token (y, si es capitán, su teamId).
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.nextUrl.searchParams.get("token");
  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  return NextResponse.json(role);
}
