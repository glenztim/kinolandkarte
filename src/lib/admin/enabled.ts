// Pure env check, no framework imports: used by the proxy, supabaseAdmin.ts, guard.ts and the tests.

/**
 * The one switch for everything under /admin and /api/admin.
 *
 * The admin tools can write to the database with the service-role key and have
 * no login, so on the live site they must not exist. They are on only if BOTH:
 *   - ADMIN_ENABLED is exactly "true" (set it in your local .env, never on Vercel), and
 *   - VERCEL is not set (Vercel sets it on every build and runtime, so even a
 *     mistakenly added ADMIN_ENABLED cannot switch the tools on there).
 *
 * NODE_ENV is deliberately not used: the tools are run locally with
 * `next build && next start`, where NODE_ENV is "production".
 *
 * Where it is enforced (src/lib/admin/__tests__/adminGuard.test.ts fails if one is missing;
 * pages, route handlers and Server Actions call assertAdminEnabled() from ./guard.ts):
 *   - src/proxy.ts           -> 404 for /admin and /api/admin before anything renders
 *   - every admin page/layout, route handler and Server Action -> assertAdminEnabled()
 *   - src/lib/admin/supabaseAdmin.ts -> refuses to create the service-role client
 */
export function isAdminEnabled(): boolean {
  // `=== undefined` (not a truthiness check): VERCEL="" still counts as "on Vercel".
  return process.env.ADMIN_ENABLED === "true" && process.env.VERCEL === undefined;
}

