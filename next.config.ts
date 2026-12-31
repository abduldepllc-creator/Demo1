import type { NextConfig } from "next";

// Covers a custom Supabase domain too.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Gives a slow server time to resize a photo. When the time runs out, the
  // full-size photo is sent and remembered instead.
  experimental: { imgOptTimeoutInSeconds: 30, imgOptConcurrency: 2 },
  partialPrefetching: true,
  // The local test database ships WebAssembly files that must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  images: {
    qualities: [70],
    imageSizes: [64, 96, 128, 192, 256, 320, 384],
    deviceSizes: [480, 640, 750, 828, 1080, 1200, 1920],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Product photos uploaded to Supabase Storage.
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      ...(supabaseUrl ? [new URL("/storage/v1/object/public/**", supabaseUrl)] : []),
    ],
  },
  // Next.js tells browsers to show an old copy of a page while they fetch the new
  // one. An open page that refreshes after a change in the admin panel would then
  // always be one change behind. The server's own cache is not affected.
  headers: async () => [
    {
      source: "/((?!_next/|api/|media/|images/|admin-kktraders-pakistan|order/|.*\\.).*)",
      headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
