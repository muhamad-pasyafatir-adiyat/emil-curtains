"use client"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { teks } from "@/lib/teks"

export default function Gagal() {
  const t = teks[useParams<{ lang: string }>().lang === "en" ? "en" : "id"].salah
  return (
    <div className="wadah space-y-5 py-24">
      <h1 className="judul text-4xl">{t.gagal}</h1><p className="text-lg text-muted-foreground">{t.gagalIsi}</p>
      <Button size="xl" onClick={() => location.reload()}>{t.ulang}</Button>
    </div>
  )
}
