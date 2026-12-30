import type { Metadata, Viewport } from "next"
import { notFound } from "next/navigation"
import { Kaki } from "@/components/kaki"
import { Kepala } from "@/components/kepala"
import { Tema } from "@/components/tema"
import { ambilArea } from "@/lib/api-server"
import { huruf } from "@/lib/huruf"
import { SITUS } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"
import "../globals.css"

export const revalidate = 300
/** Kosong: halaman dirender saat pertama dibuka, lalu di-cache (ISR). API tidak perlu hidup saat build. */
export const generateStaticParams = () => []

type P = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const en = (await params).lang === "en"
  return {
    metadataBase: new URL(SITUS),
    title: { default: en ? "Emil Gorden | Curtains made to measure" : "Emil Gorden | Gorden sesuai ukuran jendela", template: "%s | Emil Gorden" },
    description: teks[en ? "en" : "id"].beranda.sub,
    openGraph: { siteName: "Emil Gorden", type: "website", locale: en ? "en_GB" : "id_ID" },
  }
}
export const viewport: Viewport = { themeColor: "#ffffff" }

export default async function Tata({ children, params }: P & { children: React.ReactNode }) {
  const { lang } = await params
  if (lang !== "id" && lang !== "en") notFound()
  const l = lang as Bahasa
  const area = await ambilArea()
  return (
    <html lang={l} suppressHydrationWarning className={huruf.variable}>
      <body className="antialiased">
        <Tema>
          <Kepala lang={l} />
          <main id="isi">{children}</main>
          <Kaki lang={l} area={area} />
        </Tema>
      </body>
    </html>
  )
}
