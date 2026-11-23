import { notFound } from "next/navigation";
import { isLocalRequest } from "@/lib/admin/localOnly";

/**
 * Wraps every page under /admin. If the request isn't from localhost in
 * development, the whole section simply doesn't exist (404).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isLocalRequest())) notFound();

  return <main className="mx-auto w-full max-w-3xl px-4 py-6">{children}</main>;
}
