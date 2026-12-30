"use server";

import { revalidatePath } from "next/cache";
import { assertAdminEnabled } from "@/lib/admin/guard";
import { isLocalRequest } from "@/lib/admin/localOnly";
import { reviewPhoto, type PhotoDecision, type ReviewResult } from "@/lib/admin/photos";
import { saveVerification, type SaveResult } from "@/lib/admin/saveVerification";
import {
  MAX_SCREEN_COUNT,
  THREE_D_OPTIONS,
  VERIFY_FIELD_KEYS,
  cleanList,
  orderLanguages,
  type ThreeDValue,
  type VerifyFlags,
  type VerifyValues,
} from "@/lib/admin/verifyFields";

const MAX_TAGS = 30;
const MAX_TAG_LENGTH = 40;
const MAX_LANGUAGES = 10;
const MAX_LANGUAGE_LENGTH = 20;
const MAX_AUTHOR_LENGTH = 200;

/**
 * The Server Actions in this file are the ONLY places the browser can trigger a database write.
 *
 * A Server Action is a function that runs on the server but can be called
 * from a Client Component like a normal async function (Next.js turns the
 * call into a POST request for us). Anyone who can reach the server can
 * call it directly, so it re-checks "admin enabled" and "local only" and validates its input
 * instead of trusting the form.
 */
export async function saveCinemaAction(input: {
  cinemaId: string;
  values: Record<string, unknown>;
  notes: string;
}): Promise<SaveResult> {
  assertAdminEnabled(); // 404 when the admin tools are off (also on Vercel)
  if (!(await isLocalRequest())) return { ok: false, error: "Not allowed." };

  if (typeof input.cinemaId !== "string" || input.cinemaId.length === 0) {
    return { ok: false, error: "Missing cinema id." };
  }

  // Yes/no toggles: keep only the known keys, each must be a boolean.
  const flags = {} as VerifyFlags;
  for (const key of VERIFY_FIELD_KEYS) {
    const value = input.values?.[key];
    if (typeof value !== "boolean") return { ok: false, error: `Invalid value for ${key}.` };
    flags[key] = value;
  }

  // 3D: null (no 3D) or one of the enum members. Anything else would make Postgres reject it anyway.
  const has3d = input.values?.has_3d;
  if (has3d !== null && !(THREE_D_OPTIONS as readonly unknown[]).includes(has3d)) {
    return { ok: false, error: "Invalid value for has_3d." };
  }

  // Tags: an array of short strings.
  const rawTags = input.values?.tags;
  if (!Array.isArray(rawTags) || !rawTags.every((t) => typeof t === "string")) {
    return { ok: false, error: "Invalid value for tags." };
  }
  const tags = cleanList(rawTags as string[]);
  if (tags.length > MAX_TAGS || tags.some((t) => t.length > MAX_TAG_LENGTH)) {
    return { ok: false, error: `Tags: at most ${MAX_TAGS}, each at most ${MAX_TAG_LENGTH} characters.` };
  }

  // Languages: an array of short codes. (Whether each code is allowed is checked in
  // saveVerification, which can see what the cinema already has.)
  const rawLanguages = input.values?.languages;
  if (!Array.isArray(rawLanguages) || !rawLanguages.every((l) => typeof l === "string")) {
    return { ok: false, error: "Invalid value for languages." };
  }
  const languages = orderLanguages(cleanList(rawLanguages as string[]));
  if (languages.length > MAX_LANGUAGES || languages.some((l) => l.length > MAX_LANGUAGE_LENGTH)) {
    return { ok: false, error: "Languages: too many, or a code is too long." };
  }

  // Screen count: empty (unknown) or a whole number between 1 and MAX_SCREEN_COUNT.
  const screenCount = input.values?.screen_count;
  if (
    screenCount !== null &&
    !(typeof screenCount === "number" && Number.isInteger(screenCount) && screenCount >= 1 && screenCount <= MAX_SCREEN_COUNT)
  ) {
    return { ok: false, error: `Screens must be empty or a whole number from 1 to ${MAX_SCREEN_COUNT}.` };
  }

  const values: VerifyValues = {
    ...flags,
    has_3d: has3d as ThreeDValue,
    languages,
    tags,
    screen_count: screenCount as number | null,
  };
  const notes = String(input.notes ?? "").trim().slice(0, 2000);

  const result = await saveVerification({ cinemaId: input.cinemaId, values, notes });
  if (result.ok) revalidatePath("/admin/verify"); // make sure the next render is fresh
  return result;
}

/** Approve or reject one Commons photo (the photo review card). */
export async function reviewPhotoAction(input: {
  photoId: string;
  decision: PhotoDecision;
  author?: string;
}): Promise<ReviewResult> {
  assertAdminEnabled();
  if (!(await isLocalRequest())) return { ok: false, error: "Not allowed." };

  if (typeof input.photoId !== "string" || input.photoId.length === 0) {
    return { ok: false, error: "Missing photo id." };
  }
  if (input.decision !== "approved" && input.decision !== "rejected") {
    return { ok: false, error: "Invalid decision." };
  }
  const author = String(input.author ?? "").trim();
  if (author.length > MAX_AUTHOR_LENGTH) {
    return { ok: false, error: `Author: at most ${MAX_AUTHOR_LENGTH} characters.` };
  }

  // No revalidatePath on purpose: the card must stay put after a decision, even though
  // the cinema may have just dropped out of the "pending photos" filter.
  return reviewPhoto({ photoId: input.photoId, decision: input.decision, author: author || undefined });
}
