import "server-only";
import { supabaseAdmin } from "./supabaseAdmin";
import { VERIFY_FIELD_KEYS, type VerifyFlags } from "./verifyFields";

export type SaveResult = { ok: true; changed: number } | { ok: false; error: string };

/**
 * Saves one reviewed cinema:
 *   1. read the CURRENT values from the DB (never trust "old" values sent by
 *      the browser),
 *   2. work out which toggles actually changed,
 *   3. write one log row per change (old -> new),
 *   4. update the cinema and stamp verified_at.
 *
 * Supabase can't run several statements in one transaction from JS, so if
 * step 4 fails we delete the log rows from step 3 again. That way the log
 * never claims a change that didn't happen.
 */
export async function saveVerification(input: {
  cinemaId: string;
  flags: VerifyFlags;
  notes: string;
}): Promise<SaveResult> {
  const { cinemaId, flags, notes } = input;

  // 1. current values
  const { data: current, error: readError } = await supabaseAdmin
    .from("cinemas")
    .select(VERIFY_FIELD_KEYS.join(","))
    .eq("id", cinemaId)
    .single();
  if (readError) return { ok: false, error: `Read failed: ${readError.message}` };
  const old = current as unknown as VerifyFlags;

  // 2. diff
  const logRows = VERIFY_FIELD_KEYS.filter((key) => old[key] !== flags[key]).map((key) => ({
    cinema_id: cinemaId,
    field: key,
    old_value: old[key],
    new_value: flags[key],
  }));

  // 3. log
  let logIds: string[] = [];
  if (logRows.length > 0) {
    const { data, error } = await supabaseAdmin
      .from("cinema_verification_log")
      .insert(logRows)
      .select("id");
    if (error) return { ok: false, error: `Log failed (nothing saved): ${error.message}` };
    logIds = data.map((r) => r.id as string);
  }

  // 4. update the cinema
  const { error: updateError } = await supabaseAdmin
    .from("cinemas")
    .update({ ...flags, verified_at: new Date().toISOString(), verified_notes: notes || null })
    .eq("id", cinemaId);

  if (updateError) {
    if (logIds.length > 0) {
      await supabaseAdmin.from("cinema_verification_log").delete().in("id", logIds);
    }
    return { ok: false, error: `Update failed (nothing saved): ${updateError.message}` };
  }

  return { ok: true, changed: logRows.length };
}
