import type { Metadata } from "next"
import { Gantungan } from "@/components/gantungan"
import { ambilKatalog } from "@/lib/api-server"
import { alternatif } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

type P = { params: Promise<{ lang: Bahasa }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params
  const k = await ambilKatalog()
  return { title: teks[lang].katalog.judul, description: k.jenis.map((j) => (lang === "en" ? j.nama_en : j.nama)).join(", "), alternates: alternatif(lang, "/katalog") }
}

export default async function HalamanKatalog({ params }: P) {
  const { lang } = await params
  const k = await ambilKatalog()
  const t = teks[lang].katalog
  return (
    <div className="wadah pt-8">
      <h1 className="judul text-4xl sm:text-5xl">{t.judul}</h1>
      <p className="mt-4 mb-12 text-lg text-muted-foreground">{t.sub}</p>
      <Gantungan lang={lang} katalog={k} jenis={k.jenis} />
    </div>
  )
}
