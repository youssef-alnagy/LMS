import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isProd = process.env.NODE_ENV === "production";

// Next.js emits inline bootstrap scripts and next/font inline styles, so script-src/style-src keep
// 'unsafe-inline' (a nonce-based CSP would force every page to be dynamic and is out of scope).
// Dev additionally needs eval (React refresh) and the HMR websocket.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://covers.openlibrary.org",
  "font-src 'self' data:",
  `connect-src 'self'${isProd ? "" : " ws: wss:"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
