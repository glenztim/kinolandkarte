import { createClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client for the public route handlers. It uses the public
 * anon key and nothing else: the live site does not have (and must not have) the
 * service-role key, so every table the public site reads needs a SELECT policy
 * for anon (see supabase/migrations/20261208000000_anon_read_policies.sql).
 *
 * There is intentionally NO service-role fallback here. Admin code that needs
 * the service role lives in src/lib/admin/supabaseAdmin.ts.
 */
const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!rawSupabaseUrl || !anonKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.",
  );
}

// createClient() appends /rest/v1/... itself, so it needs the bare origin.
const supabaseUrl = new URL(rawSupabaseUrl).origin;

export const supabaseServer = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
