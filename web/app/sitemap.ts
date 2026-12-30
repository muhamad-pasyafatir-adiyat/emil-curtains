import type { MetadataRoute } from "next"
import { ambilKatalog } from "@/lib/api-server"
import { jalur, SITUS } from "@/lib/situs"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const k = await ambilKatalog()
  return ["/", "/katalog", "/rancang", "/survei", "/panduan-ukur", ...k.jenis.map((j) => `/katalog/${j.slug}`)].flatMap((p) =>
    (["id", "en"] as const).map((l) => ({ url: SITUS + jalur(l, p), alternates: { languages: { id: SITUS + jalur("id", p), en: SITUS + jalur("en", p) } } })))
}
