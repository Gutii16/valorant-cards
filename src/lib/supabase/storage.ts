import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";

let cachedClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client used exclusively for Supabase Storage operations.
 * Database queries and ACID transactions run via PostgreSQL (Drizzle / postgres).
 * Never import this module in Client Components.
 */
export function getSupabaseStorageClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Supabase server client cannot be used in browser code.");
  }

  if (cachedClient) {
    return cachedClient;
  }

  const env = getServerEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return cachedClient;
}
