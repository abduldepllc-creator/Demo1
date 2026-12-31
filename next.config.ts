import type { NextConfig } from "next";

// Covers a custom Supabase domain too.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The local test database ships WebAssembly files that must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  images: {
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Product photos uploaded to Supabase Storage.
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      ...(supabaseUrl ? [new URL("/storage/v1/object/public/**", supabaseUrl)] : []),
    ],
  },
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
