import { createClient } from "@supabase/supabase-js";

const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!rawSupabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables.",
  );
}

// createClient() appends /rest/v1/... itself, so it needs the bare project
// origin rather than a full REST endpoint URL.
const supabaseUrl = new URL(rawSupabaseUrl).origin;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
