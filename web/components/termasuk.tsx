import { CheckIcon, MinusIcon } from "lucide-react"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"

export function Termasuk({ lang }: { lang: Bahasa }) {
  const t = teks[lang]
  const Daftar = ({ judul, isi, ya }: { judul: string; isi: string[]; ya: boolean }) => (
    <div>
      <h2 className="text-2xl font-bold tracking-tight">{judul}</h2>
      <ul className="mt-5 space-y-3">
        {isi.map((x) => (
          <li key={x} className="flex gap-3">{ya ? <CheckIcon className="mt-0.5 size-5 shrink-0" /> : <MinusIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />}{x}</li>
        ))}
      </ul>
    </div>
  )
  return (
    <section className="wadah mt-24 grid gap-12 md:grid-cols-2">
      <Daftar judul={t.beranda.termasukJudul} isi={t.termasuk} ya /><Daftar judul={t.beranda.belumJudul} isi={t.belum} ya={false} />
    </section>
  )
}
