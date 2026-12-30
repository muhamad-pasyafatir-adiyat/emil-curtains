import type { MetadataRoute } from "next"
import { SITUS } from "@/lib/situs"

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: ["/admin", "/api", "/pesanan", "/en/pesanan"] }, sitemap: `${SITUS}/sitemap.xml` }
}
