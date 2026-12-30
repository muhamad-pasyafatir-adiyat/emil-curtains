import type { Metadata } from "next"
import Link from "next/link"
import { Gantungan } from "@/components/gantungan"
import { HeroMeteran } from "@/components/hero-meteran"
import { Termasuk } from "@/components/termasuk"
import { Button } from "@/components/ui/button"
import { ambilArea, ambilKatalog } from "@/lib/api-server"
import { alternatif, jalur, SITUS, WHATSAPP } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

type P = { params: Promise<{ lang: Bahasa }> }
export async function generateMetadata({ params }: P): Promise<Metadata> { return { alternates: alternatif((await params).lang) } }

/** Warna pembuka tiap jenis di meteran beranda. */
const WARNA_HERO: Record<string, string> = { polos: "#5E2733", vitrase: "#F5F1E8", smokring: "#7E95AE", kupu_kupu: "#2F4A3C" }

export default async function Beranda({ params }: P) {
  const { lang } = await params
  const [k, area] = await Promise.all([ambilKatalog(), ambilArea()])
  const t = teks[lang].beranda
  const berlipat = k.jenis.filter((j) => j.model_3d in WARNA_HERO)
    .map((jenis, i) => ({ jenis, hex: i === 1 ? "#B5674D" : WARNA_HERO[jenis.model_3d] })).slice(0, 5)
  const ld = {
    "@context": "https://schema.org", "@type": "HomeGoodsStore", name: "Emil Gorden", url: SITUS, telephone: `+${WHATSAPP}`,
    areaServed: area.map((a) => a.kota), openingHours: "Mo-Su 07:00-22:00", priceRange: "Rp 500.000 - Rp 1.300.000 / m",
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="wadah grid gap-4 pt-6 pb-8 md:grid-cols-[1.7fr_1fr] md:items-end md:gap-10 md:pt-10 md:pb-10">
        <h1 className="judul text-[clamp(2.1rem,5.2vw,4.4rem)]">{t.judul}</h1>
        <p className="max-w-md text-lg text-pretty text-muted-foreground">{t.sub}</p>
      </div>
      {berlipat.length > 0 && <HeroMeteran lang={lang} pilihan={berlipat} aturan={k.aturan} />}

      <section className="wadah mt-20">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div><h2 className="judul text-3xl sm:text-4xl">{t.katalogJudul}</h2><p className="mt-3 text-muted-foreground">{t.katalogSub}</p></div>
          <Link href={jalur(lang, "/katalog")} className="py-2 font-semibold underline underline-offset-4">{t.semua}</Link>
        </div>
        <Gantungan lang={lang} katalog={k} jenis={k.jenis.slice(0, 10)} />
      </section>

      <Termasuk lang={lang} />

      <section className="mt-24 bg-foreground text-background">
        <div className="wadah grid gap-8 py-16 md:grid-cols-[1fr_1.2fr] md:gap-16 md:py-20">
          <h2 className="judul text-4xl sm:text-5xl">{t.surveiJudul}</h2>
          <div className="space-y-6">
            <p className="max-w-xl text-lg text-pretty">{t.surveiIsi}</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button asChild size="xl" variant="ajakan"><Link href={jalur(lang, "/survei")}>{t.surveiTombol}</Link></Button>
              <Link href={jalur(lang, "/panduan-ukur")} className="py-2 underline underline-offset-4">{t.luar}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
