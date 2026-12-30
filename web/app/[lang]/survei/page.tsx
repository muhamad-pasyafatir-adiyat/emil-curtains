import type { Metadata } from "next"
import { FormPesanan } from "@/components/form-pesanan"
import { ambilArea } from "@/lib/api-server"
import { alternatif } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

type P = { params: Promise<{ lang: Bahasa }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params
  return { title: teks[lang].survei.judul, description: teks[lang].beranda.surveiIsi, alternates: alternatif(lang, "/survei") }
}

export default async function HalamanSurvei({ params }: P) {
  const { lang } = await params
  const t = teks[lang].survei
  return (
    <div className="wadah pt-8">
      <h1 className="judul text-4xl sm:text-5xl">{t.judul}</h1>
      <p className="mt-4 mb-10 max-w-xl text-lg text-muted-foreground">{t.sub}</p>
      <FormPesanan lang={lang} area={await ambilArea()} mode="survei" />
    </div>
  )
}
