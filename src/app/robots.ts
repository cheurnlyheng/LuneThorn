import type { MetadataRoute } from "next";
import { production, site } from "../lib/search";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (!production) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: site + "/sitemap.xml",
  };
}
