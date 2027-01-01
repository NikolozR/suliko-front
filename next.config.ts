import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

// The API's address: keep it the same as src/shared/constants/api.ts. Not imported
// from there, because `next start` loads this config without compiling the
// TypeScript it imports.
const API_BASE_URL = "https://content.api24.ge/api";

// Suliko Office is a part of this app (src/office-zone.ts): nothing is passed on
// to a separate Office deployment any more.

const withNextIntl = createNextIntlPlugin();
const api = new URL(API_BASE_URL);

const nextConfig: NextConfig = {
  // The year the static pages are built in, for the footer copyright line.
  env: { NEXT_PUBLIC_BUILD_YEAR: String(new Date().getFullYear()) },
  // Page title, description and canonical go in the <head> of the first chunk for
  // every visitor. Streamed metadata arrived ~100 KB into the document, where
  // PageSpeed and some crawlers do not see it.
  htmlLimitedBots: /.*/,
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    // Syncfusion 36.1: the module-by-module build of this package has a circular
    // import that crashes the Word editor on load ("Object prototype may only be
    // an Object or null"). Its one-file build declares classes in order.
    config.resolve.alias["@syncfusion/ej2-docx$"] = "@syncfusion/ej2-docx/dist/es6/ej2-docx.es2015.js";
    return config;
  },
  // Blog covers and images are served by the API (/api/files/{id}).
  images: {
    remotePatterns: [
      {
        protocol: api.protocol === "http:" ? "http" : "https",
        hostname: api.hostname,
        port: api.port,
        pathname: `${api.pathname.replace(/\/$/, "")}/files/**`,
      },
    ],
  },
  experimental: {
    mdxRs: false, // Disable MDX RS to avoid build issues
    serverActions: {
      // 50 MB as on Suliko Office, whose order screens moved here: documents go
      // through a server action on their way to the API, which sets the real limit.
      bodySizeLimit: "50mb",
    },
  },
  // The upload address of the first File API guide, still used by integrations.
  // The API answers it in the old shapes. Passed through rather than handled
  // here: a Vercel function refuses request bodies over 4.5 MB, and these are
  // documents of up to 20 MB.
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/api/gemini-upload", destination: `${API_BASE_URL}/Document/gemini-upload` },
      ],
      fallback: [],
    };
  },
  // Suliko is one product with one landing page, on suliko.ge and suliko.ai
  // alike. The old product pages (/office, /translate, and /tms before them)
  // lead to it, so links, bookmarks and search results keep working. Temporary
  // (307) so the choice can change.
  async redirects() {
    return [
      { source: "/:locale(en|ka|pl|hy)/:page(office|translate|tms)", destination: "/:locale", permanent: false },
      { source: "/:page(office|translate|tms)", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // Not under /app: Suliko Office answers there and sends its own,
        // stricter policy. Two values for one header cancel each other.
        source: "/((?!app/|app$).*)",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);