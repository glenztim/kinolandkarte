export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

export interface ShareContent {
  title: string;
  text: string;
  url: string;
}

/** The parts of `navigator` used here; each can be missing in some browser. */
interface ShareNavigator {
  share?: (data: ShareContent) => Promise<void>;
  canShare?: (data: ShareContent) => boolean;
  clipboard?: { writeText: (text: string) => Promise<void> };
}

/**
 * Opens the system share sheet, or copies the link where there is none
 * (desktop Firefox) or it doesn't work. Decided by what the browser offers, not
 * by its name: Firefox on Android has a share sheet and gets to use it.
 *
 * - "shared": handed to the share sheet.
 * - "copied": the link is in the clipboard; the caller has to say so.
 * - "cancelled": the user closed the share sheet; nothing else happens.
 * - "failed": no way to share or copy (denied, or an insecure http context).
 */
export async function shareLink(
  content: ShareContent,
  nav: ShareNavigator = navigator,
): Promise<ShareOutcome> {
  if (nav.share && (nav.canShare?.(content) ?? true)) {
    try {
      await nav.share(content);
      return "shared";
    } catch (error) {
      if ((error as { name?: string } | null)?.name === "AbortError") return "cancelled";
    }
  }

  try {
    if (!nav.clipboard) return "failed";
    await nav.clipboard.writeText(content.url);
    return "copied";
  } catch {
    return "failed";
  }
}
