import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/"],
      },
      // AI search and answer engines: public pages may be read and cited.
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Claude-SearchBot",
          "PerplexityBot",
          "Google-Extended",
        ],
        allow: ["/", "/llms.txt"],
        disallow: ["/api/", "/admin/"],
      },
    ],
    // One sitemap lists both domains' pages; robots.txt on each domain naming
    // it is what lets it carry the other domain's addresses.
    sitemap: "https://www.suliko.ge/sitemap.xml",
  };
}
