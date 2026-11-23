import "server-only";
import { headers } from "next/headers";

/**
 * The admin tool holds a service-role key and can edit data, and it has no
 * login. So instead of auth we make sure it can only run on your own machine:
 *   1. never in production (`next build` + `next start`, or any deployment),
 *   2. only when the request's Host header is localhost
 *      (`next dev` listens on all network interfaces by default, so this
 *      stops someone on your Wi-Fi from opening http://<your-ip>:3000/admin).
 */
export async function isLocalRequest(): Promise<boolean> {
  if (process.env.NODE_ENV === "production") return false;

  const host = (await headers()).get("host") ?? "";
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}
