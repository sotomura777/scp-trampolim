import { createClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase para Storage (fotos de atletas) — sem autenticação nesta fase.
 * A Auth do Supabase será ligada mais tarde.
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Cliente público (browser/servidor) — chave anónima. */
export function createSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY não definidos no .env",
    );
  }
  return createClient(supabaseUrl, supabaseAnonKey);
}

/** Cliente de administração (apenas servidor) — usa a service role key. */
export function createSupabaseAdminClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não definidos no .env",
    );
  }
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });
}
