import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Lets admin forms (server actions) work behind GitHub Codespaces' forwarded URLs. Development only.
  experimental: { serverActions: { allowedOrigins: process.env.NODE_ENV !== "production" ? ["localhost:3000", "*.app.github.dev"] : [] } },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      // Placeholder photos from the Figma design. Remove once you upload your own.
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async headers() {
    // CSP is set per-request in middleware.ts (needs a nonce). These are the static ones.
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
        ],
      },
    ];
  },
};
export default config;
