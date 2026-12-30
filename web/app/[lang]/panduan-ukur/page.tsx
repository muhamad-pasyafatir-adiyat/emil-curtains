import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { alternatif, jalur } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

type P = { params: Promise<{ lang: Bahasa }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params
  return { title: teks[lang].panduan.judul, description: teks[lang].panduan.sub, alternates: alternatif(lang, "/panduan-ukur") }
}

export default async function HalamanPanduan({ params }: P) {
  const { lang } = await params
  const t = teks[lang].panduan
  return (
    <div className="wadah grid gap-12 pt-8 lg:grid-cols-[1fr_26rem] lg:gap-20">
      <div>
        <h1 className="judul text-4xl sm:text-5xl">{t.judul}</h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">{t.sub}</p>
        <ol className="mt-12 max-w-2xl space-y-9">
          {t.langkah.map(([judul, isi], i) => (
            <li key={judul} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
              <span className="angka text-2xl leading-none font-bold text-merah-teks">{i + 1}</span>
              <div><h2 className="text-xl leading-tight font-bold tracking-tight">{judul}</h2><p className="mt-2 text-pretty">{isi}</p></div>
            </li>
          ))}
        </ol>
        <Button asChild size="xl" variant="ajakan" className="mt-12"><Link href={jalur(lang, "/rancang")}>{t.rancang}</Link></Button>
      </div>
      <figure className="self-start bg-dinding p-6 text-foreground lg:sticky lg:top-6">
        <svg viewBox="0 0 320 380" className="w-full" role="img" aria-label={`${t.lebar}, ${t.tinggi}`}>
          <rect x="40" y="62" width="206" height="7" rx="3.5" className="fill-rel" />
          <rect x="66" y="92" width="154" height="200" fill="#fff" stroke="#9a9a9e" /><path d="M74 100h65v184H74ZM147 100h65v184h-65Z" fill="#dfe8ef" />
          <path d="M20 350H300" stroke="currentColor" strokeWidth="2" />
          <g className="stroke-merah-teks" strokeWidth="2.5" fill="none"><path d="M43 40H243M43 32v16M243 32v16M272 66V346M264 66h16M264 346h16" /></g>
          <g strokeDasharray="4 4" stroke="currentColor" opacity=".5"><path d="M43 48V346M243 48V346" /></g>
          <g className="fill-current font-bold" fontSize="16"><text x="143" y="26" textAnchor="middle">{t.lebar}</text><text transform="translate(300 206) rotate(-90)" textAnchor="middle">{t.tinggi}</text></g>
        </svg>
      </figure>
    </div>
  )
}
