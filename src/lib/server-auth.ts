import type { SupabaseClient } from "@supabase/supabase-js";

export type Role =
  | { role: "admin" }
  | { role: "captain"; teamId: string }
  | { role: "voter" }
  | { role: "spectator" };

/**
 * Determina qué puede hacer el portador de `token` en un torneo,
 * consultando las tablas secretas con la service_role.
 *
 * admin_token ("ADMIN") y draft_token de capitán ("CAPITAN01", "CAPITAN02"...)
 * son códigos FIJOS, iguales en todos los torneos (no son secretos aleatorios) —
 * se comparan sin importar mayúsculas/espacios. voter_token sigue siendo un
 * token aleatorio por torneo, comparado tal cual.
 *
 * No mira `tournaments.phase`: admin_token y cada draft_token de capitán
 * siguen siendo válidos para siempre después del draft. Esto es intencional:
 * voter_token (el enlace que se compartió para votar) se reusa tal cual como
 * "enlace público de participación" durante la temporada (chat, fotos, likes)
 * sin necesitar un token ni una tabla nueva.
 */
export async function resolveRole(
  svc: SupabaseClient,
  tournamentId: string,
  token: string | null | undefined
): Promise<Role> {
  if (!token) return { role: "spectator" };
  const normalized = token.trim().toUpperCase();
  if (!normalized) return { role: "spectator" };

  const { data: secret } = await svc
    .from("secrets")
    .select("admin_token, voter_token")
    .eq("tournament_id", tournamentId)
    .single();

  if (secret?.admin_token && secret.admin_token.toUpperCase() === normalized)
    return { role: "admin" };

  // ¿Es el código de un capitán de este torneo?
  const { data: team } = await svc
    .from("teams")
    .select("id, team_secrets!inner(draft_token)")
    .eq("tournament_id", tournamentId)
    .ilike("team_secrets.draft_token", normalized)
    .maybeSingle();

  if (team) return { role: "captain", teamId: team.id };

  if (secret?.voter_token === token) return { role: "voter" };

  return { role: "spectator" };
}
