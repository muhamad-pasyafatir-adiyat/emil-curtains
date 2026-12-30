import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Gantungan, hexContoh } from "@/components/gantungan"
import { IlustrasiGorden } from "@/components/ilustrasi-gorden"
import { Button } from "@/components/ui/button"
import { ambilKatalog } from "@/lib/api-server"
import { rupiah } from "@/lib/format"
import { alternatif, jalur, SITUS } from "@/lib/situs"
import { nama, teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

export const generateStaticParams = () => []
type P = { params: Promise<{ lang: Bahasa; slug: string }> }

async function data(params: P["params"]) {
  const { lang, slug } = await params
  const k = await ambilKatalog()
  const j = k.jenis.find((j) => j.slug === slug)
  if (!j) notFound()
  return { lang, k, j }
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, j } = await data(params)
  const isi = lang === "en"
    ? `${j.nama_en}: ${j.deskripsi_en.toLowerCase()}. From ${rupiah(j.harga_per_meter)} per metre.`
    : `${j.nama}: ${j.deskripsi.toLowerCase()}. Mulai ${rupiah(j.harga_per_meter)} per meter lebar.`
  return { title: nama(j, lang), description: isi, alternates: alternatif(lang, `/katalog/${j.slug}`) }
}

export default async function HalamanJenis({ params }: P) {
  const { lang, k, j } = await data(params)
  const t = teks[lang].katalog
  const v = k.varian.filter((v) => v[1] === j.id)
  const motif = k.motif.filter((m) => v.some((x) => x[2] === m.id)), warna = k.warna.filter((w) => v.some((x) => x[3] === w.id))
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: nama(j, lang), description: lang === "en" ? j.deskripsi_en : j.deskripsi,
    brand: { "@type": "Brand", name: "Emil Gorden" }, color: warna.map((w) => nama(w, lang)).join(", "),
    offers: {
      "@type": "Offer", priceCurrency: "IDR", price: j.harga_per_meter, availability: "https://schema.org/InStock", url: SITUS + jalur(lang, `/katalog/${j.slug}`),
      priceSpecification: { "@type": "UnitPriceSpecification", price: j.harga_per_meter, priceCurrency: "IDR", unitCode: "MTR" },
    },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="wadah grid gap-10 pt-4 md:grid-cols-2 md:gap-16">
        <div className="bg-dinding p-6 sm:p-12">
          <IlustrasiGorden id="utama" model={j.model_3d} hex={hexContoh(k, j)} vitrase={j.vitrase_termasuk} judul={nama(j, lang)} className="mx-auto max-h-[34rem] w-full" />
        </div>
        <div className="space-y-7 self-center">
          <div><h1 className="judul text-4xl sm:text-5xl">{nama(j, lang)}</h1><p className="mt-4 text-xl text-muted-foreground">{lang === "en" ? j.deskripsi_en : j.deskripsi}</p></div>
          <p className="angka"><span className="text-3xl font-bold tracking-tight">{rupiah(j.harga_per_meter)}</span> {t.perMeter}<br />
            <span className="text-muted-foreground">{j.model_3d === "vitrase" ? "" : j.vitrase_termasuk ? t.vitrase : t.tanpaVitrase}</span></p>
          <dl className="grid gap-5">
            <div><dt className="font-semibold">{t.cocok}</dt><dd className="mt-1">{lang === "en" ? j.cocok_untuk_en : j.cocok_untuk}</dd></div>
            <div><dt className="font-semibold">{t.motifAda}</dt><dd className="mt-1">{motif.map((m) => nama(m, lang)).join(", ")}</dd></div>
            <div><dt className="font-semibold">{t.warnaAda}</dt>
              <dd><ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{warna.map((w) => <li key={w.id} className="flex items-center gap-2 text-sm"><span className="size-5 rounded-full ring-1 ring-black/15" style={{ background: w.kode_hex }} />{nama(w, lang)}</li>)}</ul></dd></div>
          </dl>
          <Button asChild size="xl" variant="ajakan"><Link href={jalur(lang, `/rancang?jenis=${j.slug}`)}>{t.rancang} {nama(j, lang)}</Link></Button>
        </div>
      </div>
      <section className="wadah mt-24"><h2 className="mb-8 text-2xl font-bold tracking-tight">{t.lain}</h2>
        <Gantungan lang={lang} katalog={k} jenis={k.jenis.filter((x) => x.id !== j.id).slice(0, 5)} /></section>
    </>
  )
}
