import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Cliente para el NAVEGADOR (clave anon). Solo lee datos públicos y
 * se suscribe a cambios en tiempo real. No puede escribir.
 */
export function createBrowserClient() {
  if (!url || !anonKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local"
    );
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false },
  });
}

/**
 * Cliente para el SERVIDOR (service_role). Ignora RLS: se usa solo en
 * route handlers para validar tokens y escribir. NUNCA se importa en
 * componentes de cliente.
 */
export function createServiceClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env.local"
    );
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
}
