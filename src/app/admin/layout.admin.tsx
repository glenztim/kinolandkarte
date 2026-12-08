import { notFound } from "next/navigation";
import { assertAdminEnabled } from "@/lib/admin/guard";
import { isLocalRequest } from "@/lib/admin/localOnly";

// Decided per request from the environment, never baked in at build time.
export const dynamic = "force-dynamic";

/**
 * Wraps every page under /admin. Unless the admin tools are enabled
 * (ADMIN_ENABLED=true, not on Vercel) and the request comes from localhost,
 * the whole section simply doesn't exist (404). A layout is NOT re-rendered
 * on client-side navigation between its pages, so each page checks as well.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  assertAdminEnabled();
  if (!(await isLocalRequest())) notFound();

  return <main className="mx-auto w-full max-w-3xl px-4 py-6">{children}</main>;
}
