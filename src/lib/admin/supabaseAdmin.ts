import "server-only"; // build error if a Client Component ever imports this file
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isAdminEnabled } from "./enabled";

/**
 * Supabase client with the SERVICE ROLE key: it bypasses Row Level Security,
 * so it can read and write everything. That is why:
 *   - this file is marked "server-only" (see first line),
 *   - the key lives in .env as SUPABASE_SERVICE_ROLE_KEY (no NEXT_PUBLIC_
 *     prefix, so Next.js never ships it to the browser),
 *   - it throws on Vercel (VERCEL is set there) and whenever ADMIN_ENABLED is
 *     not "true", even if some admin page forgot its own guard,
 *   - we do NOT fall back to the anon key: for an admin tool, "silently weaker
 *     permissions" would only hide bugs.
 *
 * It is created lazily, on first use, not when the module is imported:
 * `next build` imports every page module to collect route info, and on Vercel
 * (no service role key, VERCEL set) an import-time throw would fail the build.
 */
let client: SupabaseClient | undefined;

export function getSupabaseAdmin(): SupabaseClient {
  if (process.env.VERCEL !== undefined) {
    throw new Error("The admin Supabase client (service role) must never be created on Vercel.");
  }
  if (!isAdminEnabled()) {
    throw new Error("The admin Supabase client needs ADMIN_ENABLED=true (see lib/admin/enabled.ts).");
  }
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      "Admin tool needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env",
    );
  }

  client = createClient(new URL(url).origin, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
