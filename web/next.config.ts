import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components / Partial Prerendering are left off on purpose:
  // they don't work with the per-visit nonces our security policy uses.
  // Every page is built fresh on each visit instead.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Don't advertise the framework in a response header.
  poweredByHeader: false,
};

export default nextConfig;
