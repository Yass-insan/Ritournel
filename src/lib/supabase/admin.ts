import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Client avec la clé secrète : contourne la RLS.
 * À n'utiliser que côté serveur, APRÈS avoir vérifié soi-même les droits
 * (session de caisse, jeton de carte, appartenance au commerce, webhook signé).
 */
export function createAdminClient() {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
