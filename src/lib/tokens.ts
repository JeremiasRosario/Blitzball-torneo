import { randomBytes } from "crypto";

/** Genera un token secreto url-safe (solo en el servidor). */
export function makeToken(bytes = 12): string {
  return randomBytes(bytes).toString("base64url");
}
