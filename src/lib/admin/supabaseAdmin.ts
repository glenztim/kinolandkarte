import "server-only"; // build error if a Client Component ever imports this file
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with the SERVICE ROLE key: it bypasses Row Level Security,
 * so it can read and write everything. That is why:
 *   - this file is marked "server-only" (see first line),
 *   - the key lives in .env as SUPABASE_SERVICE_ROLE_KEY (no NEXT_PUBLIC_
 *     prefix, so Next.js never ships it to the browser),
 *   - we do NOT fall back to the anon key like src/lib/supabase/server.ts does:
 *     for an admin tool, "silently weaker permissions" would only hide bugs.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error(
    "Admin tool needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env",
  );
}

export const supabaseAdmin = createClient(new URL(url).origin, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
