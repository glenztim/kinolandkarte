import { notFound } from "next/navigation";
import { isAdminEnabled } from "./enabled";

// The rules (ADMIN_ENABLED=true, never on Vercel) and where they are enforced are
// documented on isAdminEnabled in ./enabled.ts.

/**
 * Call first thing in every admin page, route handler and Server Action.
 * Ends the request with a 404 when the admin tools are not enabled.
 */
export function assertAdminEnabled(): void {
  if (!isAdminEnabled()) notFound();
}
