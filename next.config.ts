import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // The LMS is an authenticated, cookie-driven app: every protected page is dynamic.
  // We use the previous caching model (no Cache Components) to keep rendering simple. See D-34.
  cacheComponents: false,
  // TypeORM and pg must not be bundled (decorator metadata, optional native drivers).
  serverExternalPackages: ["typeorm", "pg"],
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
