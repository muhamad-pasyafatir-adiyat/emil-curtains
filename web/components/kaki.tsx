import Link from "next/link"
import { jalur, WHATSAPP_TAMPIL } from "@/lib/situs"
import { tautanWhatsApp } from "@/lib/pesan-wa"
import { teks } from "@/lib/teks"
import type { Area, Bahasa } from "@/lib/tipe"
import { Merek } from "./merek"

export function Kaki({ lang, area }: { lang: Bahasa; area: Area[] }) {
  const t = teks[lang]
  return (
    <footer className="mt-24 border-t">
      <div className="wadah grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3"><Merek /><p className="max-w-xs text-sm text-muted-foreground">{t.kaki.alamat}</p></div>
        <nav className="grid content-start gap-2 text-sm">
          {([["/katalog", t.nav.katalog], ["/rancang", t.nav.rancang], ["/survei", t.nav.survei], ["/panduan-ukur", t.nav.panduan]] as const).map(([h, l]) => (
            <Link key={h} href={jalur(lang, h)} className="w-fit py-0.5 underline-offset-4 hover:underline">{l}</Link>
          ))}
        </nav>
        <div className="text-sm"><h2 className="font-semibold">{t.kaki.area}</h2><p className="mt-2 text-muted-foreground">{area.map((a) => a.kota).join(", ")}</p><p className="text-muted-foreground">{t.kaki.jam}</p></div>
        <div className="text-sm"><h2 className="font-semibold">{t.kaki.wa}</h2><a href={tautanWhatsApp()} className="angka mt-2 inline-block text-lg font-semibold underline decoration-merah decoration-2 underline-offset-4">{WHATSAPP_TAMPIL}</a></div>
      </div>
    </footer>
  )
}
