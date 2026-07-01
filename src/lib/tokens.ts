import { randomBytes } from "crypto";

/** Genera un token secreto url-safe (solo en el servidor). Hoy solo se usa para voter_token. */
export function makeToken(bytes = 12): string {
  return randomBytes(bytes).toString("base64url");
}

/** Código fijo del organizador: el mismo en todos los torneos. */
export const ADMIN_CODE = "ADMIN";

/** Código fijo de un capitán según su orden de draft (1 → "CAPITAN01"). El mismo patrón en todos los torneos. */
export function captainCode(draftOrder: number): string {
  return `CAPITAN${String(draftOrder).padStart(2, "0")}`;
}
