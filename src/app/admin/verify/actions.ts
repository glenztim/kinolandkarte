"use server";

import { revalidatePath } from "next/cache";
import { isLocalRequest } from "@/lib/admin/localOnly";
import { saveVerification, type SaveResult } from "@/lib/admin/saveVerification";
import { VERIFY_FIELD_KEYS, type VerifyFlags } from "@/lib/admin/verifyFields";

/**
 * The ONLY place the browser can trigger a database write.
 *
 * A Server Action is a function that runs on the server but can be called
 * from a Client Component like a normal async function (Next.js turns the
 * call into a POST request for us). Anyone who can reach the server can
 * call it directly, so it re-checks "local only" and validates its input
 * instead of trusting the form.
 */
export async function saveCinemaAction(input: {
  cinemaId: string;
  flags: Record<string, unknown>;
  notes: string;
}): Promise<SaveResult> {
  if (!(await isLocalRequest())) return { ok: false, error: "Not allowed." };

  if (typeof input.cinemaId !== "string" || input.cinemaId.length === 0) {
    return { ok: false, error: "Missing cinema id." };
  }

  // Keep only the known toggle keys, and require each one to be a boolean.
  const flags = {} as VerifyFlags;
  for (const key of VERIFY_FIELD_KEYS) {
    const value = input.flags?.[key];
    if (typeof value !== "boolean") return { ok: false, error: `Invalid value for ${key}.` };
    flags[key] = value;
  }

  const notes = String(input.notes ?? "").trim().slice(0, 2000);

  const result = await saveVerification({ cinemaId: input.cinemaId, flags, notes });
  if (result.ok) revalidatePath("/admin/verify"); // make sure the next render is fresh
  return result;
}
