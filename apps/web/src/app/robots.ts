import type { MetadataRoute } from "next";
import { SITE_URL } from "@/site/constants";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/rooms", "/settings", "/share"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
