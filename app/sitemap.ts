import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/setup`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/dashboard`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/review`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
