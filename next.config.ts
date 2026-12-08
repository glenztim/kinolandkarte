import type { NextConfig } from "next";

// The admin tools' routes are named layout.admin.tsx / page.admin.tsx / route.admin.ts.
// Next.js only treats a file as a route if its extension is in `pageExtensions`, so on
// Vercel (VERCEL is set during the build) the admin routes are not part of the app at
// all: no server code, no client chunk in .next/static, nothing to guard. Locally the
// extension is added and they work. (src/proxy.ts and assertAdminEnabled() still
// guard them as further layers; see src/lib/admin/enabled.ts.)
const pageExtensions = ["tsx", "ts", "jsx", "js"];
if (process.env.VERCEL === undefined) pageExtensions.push("admin.tsx", "admin.ts");

const nextConfig: NextConfig = {
  pageExtensions,
  // Cinema photos are NOT configured here: they are already-resized WebP files
  // in the R2 bucket (NEXT_PUBLIC_R2_URL) and are rendered with `unoptimized`
  // (src/lib/imageUrl.ts), so Next's image optimizer never fetches them and no
  // remotePatterns entry is needed. Only local files (category pictures in
  // /public/images/fallbacks) go through the optimizer.
  images: {
    // Optimized variants of those local files practically never change.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
};

export default nextConfig;
