import "server-only";
import { headers } from "next/headers";

/**
 * Second check on top of lib/admin/enabled.ts (ADMIN_ENABLED and not on Vercel):
 * only requests whose Host header is localhost. `next dev` and `next start`
 * listen on all network interfaces by default, so without this someone on your
 * Wi-Fi could open http://<your-ip>:3000/admin while the tools are enabled.
 */
export async function isLocalRequest(): Promise<boolean> {
  const host = (await headers()).get("host") ?? "";
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}
