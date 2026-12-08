import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * Fails if an admin page / route handler / Server Action exists without the guard
 * (lib/admin/guard.ts), if the service-role key or client is reachable from
 * non-admin code, or if the proxy no longer covers /admin and /api/admin.
 * These are source-level checks: they run in milliseconds and need no server.
 * (The live behaviour is checked by the production build described in the
 * deployment checklist.)
 */

const ROOT = join(import.meta.dirname, "..", "..", "..", "..");
const SRC = join(ROOT, "src");

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : walk(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

/** Path relative to the repo root, with forward slashes. */
const rel = (file: string) => relative(ROOT, file).split(sep).join("/");

/** File content without comments, so `// assertAdminEnabled()` does not count as a call. */
function code(file: string): string {
  return readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");
}

const allFiles = walk(SRC);
const isAdminPath = (file: string) => /^src\/(app\/admin|app\/api\/admin|lib\/admin)\//.test(rel(file));
const ROUTE_FILE = /\/(page|layout|template|default|route)(\.admin)?\.(ts|tsx)$/;

test("every admin page, layout and route handler calls assertAdminEnabled() before its first await", () => {
  const routeFiles = allFiles.filter((f) => /^src\/app\/(admin|api\/admin)\//.test(rel(f)) && ROUTE_FILE.test("/" + rel(f)));
  assert.ok(routeFiles.length > 0, "found no admin routes at all: is the test looking in the right place?");

  for (const file of routeFiles) {
    const source = code(file);
    const call = source.indexOf("assertAdminEnabled(");
    assert.ok(call !== -1, `${rel(file)} has no assertAdminEnabled() call`);
    const firstAwait = source.indexOf("await ");
    assert.ok(firstAwait === -1 || call < firstAwait, `${rel(file)}: assertAdminEnabled() must come before the first await`);
    if (/\/route(\.admin)?\.(ts|tsx)$/.test(rel(file))) {
      const handlers = source.match(/export\s+(async\s+function|function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g) ?? [];
      const calls = source.match(/assertAdminEnabled\(/g) ?? [];
      assert.ok(calls.length >= handlers.length, `${rel(file)}: ${handlers.length} handlers but only ${calls.length} guard calls`);
    }
  }
});

test("admin routes use the .admin extension, so they are left out of the Vercel build", () => {
  // next.config.ts only adds "admin.tsx"/"admin.ts" to pageExtensions when VERCEL is unset. A plain
  // page.tsx / route.ts under admin would be compiled and deployed (and shipped to browsers).
  const plain = allFiles.filter((f) => /^src\/app\/(admin|api\/admin)\//.test(rel(f)) && /\/(page|layout|template|default|route)\.(ts|tsx)$/.test("/" + rel(f)));
  assert.deepEqual(plain.map(rel), [], "rename these to page.admin.tsx / layout.admin.tsx / route.admin.ts");
  const config = readFileSync(join(ROOT, "next.config.ts"), "utf8");
  assert.match(config, /process\.env\.VERCEL\s*===\s*undefined/);
  assert.match(config, /pageExtensions\.push\(\s*"admin\.tsx",\s*"admin\.ts"\s*\)/);
});

test("admin pages are rendered per request, not frozen at build time", () => {
  for (const file of allFiles.filter((f) => /^src\/app\/admin\//.test(rel(f)) && /\/(page|layout)(\.admin)?\.tsx$/.test("/" + rel(f)))) {
    assert.match(code(file), /export const dynamic\s*=\s*["']force-dynamic["']/, `${rel(file)} needs: export const dynamic = "force-dynamic"`);
  }
});

test("every Server Action function calls assertAdminEnabled() first", () => {
  const actionFiles = allFiles.filter((f) => /^\s*["']use server["']/.test(readFileSync(f, "utf8")));
  for (const file of actionFiles) {
    assert.ok(/^src\/app\/admin\//.test(rel(file)), `${rel(file)}: Server Actions outside src/app/admin are not allowed (they would be callable on the live site)`);
    const source = code(file);
    const actions = source.match(/export\s+async\s+function\s+\w+/g) ?? [];
    const calls = source.match(/assertAdminEnabled\(/g) ?? [];
    assert.ok(calls.length >= actions.length, `${rel(file)}: ${actions.length} actions but only ${calls.length} guard calls`);
    const firstAwait = source.indexOf("await ");
    assert.ok(firstAwait === -1 || source.indexOf("assertAdminEnabled(") < firstAwait, `${rel(file)}: guard must precede the first await`);
  }
});

test("only admin code can reach the service-role client and key", () => {
  for (const file of allFiles) {
    const source = code(file);
    if (/supabaseAdmin/.test(source) && !isAdminPath(file)) {
      assert.fail(`${rel(file)} imports the admin Supabase client but is not under an admin folder`);
    }
    if (/SERVICE_ROLE/.test(source)) {
      assert.equal(rel(file), "src/lib/admin/supabaseAdmin.ts", `${rel(file)} must not read the service-role key`);
    }
  }
  // Public route handlers must not import anything from lib/admin either.
  for (const file of allFiles.filter((f) => ROUTE_FILE.test("/" + rel(f)) && !isAdminPath(f))) {
    assert.doesNotMatch(code(file), /@\/lib\/admin|\.\.\/admin/, `${rel(file)} is a public route but imports admin code`);
  }
});

test("the public Supabase server client uses the anon key only", () => {
  const source = code(join(SRC, "lib", "supabase", "server.ts"));
  assert.doesNotMatch(source, /SERVICE_ROLE|serviceRole/i);
  assert.match(source, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
});

test("the admin Supabase client refuses to exist on Vercel or without ADMIN_ENABLED", () => {
  const source = code(join(SRC, "lib", "admin", "supabaseAdmin.ts"));
  assert.match(source, /process\.env\.VERCEL\s*!==\s*undefined/);
  assert.match(source, /isAdminEnabled\(\)/);
  assert.match(source, /export function getSupabaseAdmin/);
});

test("the proxy returns 404 for /admin and /api/admin unless the admin tools are enabled", () => {
  const file = join(SRC, "proxy.ts");
  assert.ok(existsSync(file), "src/proxy.ts is missing (Next.js 16 name for middleware.ts)");
  assert.ok(!existsSync(join(SRC, "middleware.ts")) && !existsSync(join(ROOT, "middleware.ts")), "a middleware.ts next to proxy.ts would be a conflict in Next 16");
  const source = code(file);
  assert.match(source, /isAdminEnabled\(\)/);
  assert.match(source, /status:\s*404/);
  const matcher = source.match(/matcher:\s*\[([^\]]*)\]/)?.[1] ?? "";
  for (const needed of ["/admin", "/admin/:path*", "/api/admin", "/api/admin/:path*"]) {
    assert.ok(matcher.includes(`"${needed}"`), `proxy matcher is missing ${needed}`);
  }
});

test("isAdminEnabled: needs ADMIN_ENABLED=true and no VERCEL", async () => {
  const { isAdminEnabled } = await import("../enabled.ts");
  const saved = { ADMIN_ENABLED: process.env.ADMIN_ENABLED, VERCEL: process.env.VERCEL };
  const check = (admin: string | undefined, vercel: string | undefined) => {
    if (admin === undefined) delete process.env.ADMIN_ENABLED; else process.env.ADMIN_ENABLED = admin;
    if (vercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = vercel;
    return isAdminEnabled();
  };
  try {
    assert.equal(check(undefined, undefined), false);
    assert.equal(check("false", undefined), false);
    assert.equal(check("1", undefined), false); // exactly "true"
    assert.equal(check("TRUE", undefined), false);
    assert.equal(check("true", undefined), true);
    assert.equal(check("true", "1"), false); // on Vercel: never
    assert.equal(check("true", ""), false); // even an empty VERCEL counts as set
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
