import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // The LMS is an authenticated, cookie-driven app: every protected page is dynamic.
  // We use the previous caching model (no Cache Components) to keep rendering simple. See D-34.
  cacheComponents: false,
  // TypeORM and pg must not be bundled (decorator metadata, optional native drivers).
  serverExternalPackages: ["typeorm", "pg"],
  experimental: {
    // TypeORM identifies entities by class name; server minification renames every entity
    // class to the same short name and breaks metadata (CircularRelationsError). See D-36.
    serverMinification: false,
  },
  images: {
    // Covers are stored as local /covers/… files or https URLs; only Open Library is optimised remotely.
    remotePatterns: [{ protocol: "https", hostname: "covers.openlibrary.org" }],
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

export default withNextIntl(nextConfig);
