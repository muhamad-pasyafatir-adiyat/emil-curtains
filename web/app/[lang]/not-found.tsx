"use client"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { jalur } from "@/lib/situs"
import { teks } from "@/lib/teks"

export default function TidakAda() {
  const p = useParams<{ lang: string; kode?: string }>()
  const lang = p.lang === "en" ? "en" : "id"
  const t = teks[lang].salah
  return (
    <div className="wadah space-y-5 py-24">
      <h1 className="judul text-4xl sm:text-5xl">{t.judul}</h1>
      <p className="text-lg text-muted-foreground">{p.kode ? teks[lang].ringkasan.tidakAda : t.isi}</p>
      <Button asChild size="xl"><Link href={jalur(lang)}>{t.pulang}</Link></Button>
    </div>
  )
}
