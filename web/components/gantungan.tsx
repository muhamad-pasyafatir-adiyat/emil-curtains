import Link from "next/link"
import { rupiah } from "@/lib/format"
import { jalur } from "@/lib/situs"
import { nama, teks } from "@/lib/teks"
import type { Bahasa, Jenis, Katalog } from "@/lib/tipe"
import { IlustrasiGorden } from "./ilustrasi-gorden"

/** Tiap jenis punya warna contoh sendiri supaya deretnya mudah dibedakan. */
export function hexContoh(k: Katalog, j: Jenis) {
  const ada = new Set(k.varian.filter((v) => v[1] === j.id).map((v) => v[3]))
  const w = k.warna.filter((w) => ada.has(w.id))
  return w[(j.id * 5 + 1) % (w.length || 1)]?.kode_hex ?? "#8B6B4A"
}

/** Katalog sebagai gorden yang digantung berjajar di satu rel. */
export function Gantungan({ lang, katalog: k, jenis }: { lang: Bahasa; katalog: Katalog; jenis: Jenis[] }) {
  const t = teks[lang].katalog
  return (
    <ul className="grid grid-cols-2 gap-y-12 md:grid-cols-3 lg:grid-cols-5">
      {jenis.map((j) => (
        <li key={j.id} className="group relative border-t-[7px] border-rel">
          <Link href={jalur(lang, `/katalog/${j.slug}`)} className="block h-full px-2 pb-1 sm:px-3">
            <IlustrasiGorden id={`g${j.id}`} model={j.model_3d} hex={hexContoh(k, j)} vitrase={j.vitrase_termasuk} rel={false} className="-mt-1.5 w-full" />
            <h3 className="mt-3 text-lg leading-tight font-bold tracking-tight decoration-merah decoration-[3px] underline-offset-4 group-hover:underline">{nama(j, lang)}</h3>
            <p className="angka mt-1 text-sm">{rupiah(j.harga_per_meter)} {t.perMeter}</p>
            <p className="mt-1 text-sm text-muted-foreground">{lang === "en" ? j.deskripsi_en : j.deskripsi}</p>
          </Link>
        </li>
      ))}
    </ul>
  )
}
