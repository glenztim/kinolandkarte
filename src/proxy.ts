import { NextResponse } from "next/server";
import { isAdminEnabled } from "@/lib/admin/enabled";

/**
 * Next.js 16 name for what used to be `middleware.ts`.
 *
 * First line of defence for the admin tools: unless they are explicitly enabled
 * (see lib/admin/enabled.ts) /admin and /api/admin answer 404 and nothing under
 * them is rendered or executed. Pages, route handlers and Server Actions check
 * again on their own (a Server Action POST to /admin/... passes through here too).
 */
export function proxy() {
  if (isAdminEnabled()) return NextResponse.next();
  return new NextResponse("Not Found", { status: 404 });
}

// Constants only (statically analysed at build time). "/admin" and "/admin/:path*"
// are both listed so the bare prefix is covered no matter how the matcher treats `*`.
export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin", "/api/admin/:path*"],
};
