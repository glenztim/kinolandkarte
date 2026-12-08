import "server-only";
import { getSupabaseAdmin } from "./supabaseAdmin";
import { VERIFY_KEYS, isKnownLanguage, valuesEqual, type VerifyValues } from "./verifyFields";

export type SaveResult = { ok: true; changed: number } | { ok: false; error: string };

/**
 * Saves one reviewed cinema:
 *   1. read the CURRENT values from the DB (never trust "old" values sent by
 *      the browser),
 *   2. work out which values actually changed,
 *   3. write one log row per change (old -> new),
 *   4. update ONLY the changed columns, and stamp verified_at.
 *
 * Supabase can't run several statements in one transaction from JS, so if
 * step 4 fails we delete the log rows from step 3 again. That way the log
 * never claims a change that didn't happen.
 */
export async function saveVerification(input: {
  cinemaId: string;
  values: VerifyValues;
  notes: string;
}): Promise<SaveResult> {
  const { cinemaId, values, notes } = input;

  // 1. current values
  const { data: current, error: readError } = await getSupabaseAdmin()
    .from("cinemas")
    .select(VERIFY_KEYS.join(","))
    .eq("id", cinemaId)
    .single();
  if (readError) return { ok: false, error: `Read failed: ${readError.message}` };
  const old = current as unknown as VerifyValues;
  old.tags = old.tags ?? []; // a NULL tags column counts as "no tags"
  old.languages = old.languages ?? [];

  // A language must be a code we know, or one the cinema ALREADY has (so an
  // existing odd spelling like "Omu" can be kept or removed, but no new
  // junk values can be introduced).
  const badLanguage = values.languages.find((l) => !isKnownLanguage(l) && !old.languages.includes(l));
  if (badLanguage) return { ok: false, error: `Unknown language code: ${badLanguage}` };

  // 2. diff
  const changedKeys = VERIFY_KEYS.filter((key) => !valuesEqual(key, old[key], values[key]));
  const logRows = changedKeys.map((key) => ({
    cinema_id: cinemaId,
    field: key,
    old_value: old[key],
    new_value: values[key],
  }));

  // 3. log
  let logIds: string[] = [];
  if (logRows.length > 0) {
    const { data, error } = await getSupabaseAdmin()
      .from("cinema_verification_log")
      .insert(logRows)
      .select("id");
    if (error) return { ok: false, error: `Log failed (nothing saved): ${error.message}` };
    logIds = data.map((r) => r.id as string);
  }

  // 4. update the cinema: only the columns that changed (+ the verified stamp)
  const patch: Record<string, unknown> = Object.fromEntries(
    changedKeys.map((key) => [key, values[key]]),
  );
  patch.verified_at = new Date().toISOString();
  patch.verified_notes = notes || null;

  const { error: updateError } = await getSupabaseAdmin().from("cinemas").update(patch).eq("id", cinemaId);

  if (updateError) {
    if (logIds.length > 0) {
      await getSupabaseAdmin().from("cinema_verification_log").delete().in("id", logIds);
    }
    return { ok: false, error: `Update failed (nothing saved): ${updateError.message}` };
  }

  return { ok: true, changed: logRows.length };
}
