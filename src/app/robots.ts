import type { MetadataRoute } from "next";

// Keep crawlers off filter/sort/page combinations and the JSON API: each one runs a function,
// and there are thousands. The plain pages and the download files stay crawlable.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/downloads/"],
      disallow: ["/admin", "/api/", "/islands?", "/conflicts?", "/atolls/*?"],
    },
  };
}
