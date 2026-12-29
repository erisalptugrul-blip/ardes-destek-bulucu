import type { MetadataRoute } from "next";
import { siteUrl } from "@/modules/site/url";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/firmalar", "/api"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
