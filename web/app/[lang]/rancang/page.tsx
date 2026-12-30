import type { Metadata } from "next"
import { Suspense } from "react"
import { preload, preloadModule } from "react-dom"
import { Konfigurator } from "@/components/konfigurator"
import { Skeleton } from "@/components/ui/skeleton"
import { ambilKatalog } from "@/lib/api-server"
import { alternatif } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

type P = { params: Promise<{ lang: Bahasa }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params
  return { title: teks[lang].rancang.judul, description: teks[lang].beranda.sub, alternates: alternatif(lang, "/rancang") }
}

export default async function HalamanRancang({ params }: P) {
  const { lang } = await params
  // berkas WASM diunduh bersamaan dengan halaman, tidak menunggu JavaScript selesai
  for (const n of ["kain_sim", "harga_wasm"]) {
    preloadModule(`/wasm/${n}.js`, { as: "script" })
    preload(`/wasm/${n}_bg.wasm`, { as: "fetch", crossOrigin: "anonymous" })
  }
  const katalog = await ambilKatalog()
  if (!katalog.jenis.length) return <p className="wadah py-24">{teks[lang].salah.gagalIsi}</p>
  return <Suspense fallback={<Skeleton className="h-svh rounded-none" />}><Konfigurator lang={lang} katalog={katalog} /></Suspense>
}
