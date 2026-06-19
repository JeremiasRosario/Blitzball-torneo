import type { SupabaseClient } from "@supabase/supabase-js";

export type Role =
  | { role: "admin" }
  | { role: "captain"; teamId: string }
  | { role: "voter" }
  | { role: "spectator" };

/**
 * Determina qué puede hacer el portador de `token` en un torneo,
 * consultando las tablas secretas con la service_role.
 */
export async function resolveRole(
  svc: SupabaseClient,
  tournamentId: string,
  token: string | null | undefined
): Promise<Role> {
  if (!token) return { role: "spectator" };

  const { data: secret } = await svc
    .from("secrets")
    .select("admin_token, voter_token")
    .eq("tournament_id", tournamentId)
    .single();

  if (secret?.admin_token === token) return { role: "admin" };

  // ¿Es un token de capitán de este torneo?
  const { data: team } = await svc
    .from("teams")
    .select("id, team_secrets!inner(draft_token)")
    .eq("tournament_id", tournamentId)
    .eq("team_secrets.draft_token", token)
    .maybeSingle();

  if (team) return { role: "captain", teamId: team.id };

  if (secret?.voter_token === token) return { role: "voter" };

  return { role: "spectator" };
}
