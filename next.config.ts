import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Downloads and map layers are generated at build time (scripts/build/static-exports.ts)
  // and served from the CDN instead of a function, keeping the public URLs unchanged.
  async rewrites() {
    return [
      { source: "/api/downloads/:file", destination: "/static-data/downloads/:file" },
      { source: "/api/layers/:name", destination: "/static-data/layers/:name.geojson" },
    ];
  },
  async headers() {
    const cache = { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" };
    return [
      {
        source: "/api/downloads/:file",
        headers: [cache, { key: "Content-Disposition", value: 'attachment; filename=":file"' }],
      },
      {
        source: "/api/downloads/:file(.*\\.geojson)",
        headers: [{ key: "Content-Type", value: "application/geo+json" }],
      },
      {
        source: "/api/downloads/:file(.*\\.csv)",
        headers: [{ key: "Content-Type", value: "text/csv; charset=utf-8" }],
      },
      {
        source: "/api/layers/:name",
        headers: [cache, { key: "Content-Type", value: "application/geo+json" }],
      },
    ];
  },
};

export default nextConfig;
