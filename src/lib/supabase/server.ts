import { createClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client. Uses the service-role key when present so that
 * route handlers can read tables that are not exposed to the anon role (e.g.
 * `cinema_opening_hours`), falling back to the public anon key otherwise.
 *
 * Never import this from a Client Component — the service-role key must not
 * reach the browser. `SUPABASE_SERVICE_ROLE_KEY` has no `NEXT_PUBLIC_` prefix,
 * so it stays server-side.
 */
const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabaseKey = serviceRoleKey ?? anonKey;

if (!rawSupabaseUrl || !supabaseKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or a Supabase key (service role / anon).",
  );
}

// createClient() appends /rest/v1/... itself, so it needs the bare origin.
const supabaseUrl = new URL(rawSupabaseUrl).origin;

export const supabaseServer = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
