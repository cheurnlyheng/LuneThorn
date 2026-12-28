import type { MetadataRoute } from "next";
import { production, searchablePages, site } from "../lib/search";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!production) return [];
  return Object.values(searchablePages).map(({ path }) => ({
    url: site + path,
  }));
}
