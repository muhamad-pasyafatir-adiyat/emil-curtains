import type { Metadata } from "next"
import { FormPesanan } from "@/components/form-pesanan"
import { ambilArea, ambilKatalog } from "@/lib/api-server"
import { alternatif } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

type P = { params: Promise<{ lang: Bahasa }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params
  return { title: teks[lang].pesan.judul, alternates: alternatif(lang, "/pesan"), robots: { index: false } }
}

export default async function HalamanPesan({ params }: P) {
  const { lang } = await params
  const [katalog, area] = await Promise.all([ambilKatalog(), ambilArea()])
  const t = teks[lang].pesan
  return (
    <div className="wadah pt-8">
      <h1 className="judul text-4xl sm:text-5xl">{t.judul}</h1>
      <p className="mt-4 mb-10 max-w-xl text-lg text-muted-foreground">{t.sub}</p>
      <FormPesanan lang={lang} area={area} katalog={katalog} mode="pesanan" />
    </div>
  )
}
