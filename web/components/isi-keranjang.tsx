"use client"
import Link from "next/link"
import { useMemo } from "react"
import { Button } from "@/components/ui/button"
import { useHarga } from "@/hooks/use-harga"
import { meter, rupiah } from "@/lib/format"
import { keranjang, uraikan, useKeranjang } from "@/lib/keranjang"
import { jalur } from "@/lib/situs"
import { nama, teks } from "@/lib/teks"
import type { Bahasa, Katalog } from "@/lib/tipe"
import { IlustrasiGorden } from "./ilustrasi-gorden"

/** Total keranjang; null selama modul harga dimuat atau ada kombinasi yang sudah hilang. */
export function useTotal(k: Katalog) {
  const isi = useKeranjang()
  const { modul } = useHarga()
  return useMemo(() => {
    const u = isi.map((i) => uraikan(i, k))
    const lengkap = u.every(Boolean)
    const sah = u.filter((x) => x !== null)
    let rincian = null
    try { rincian = modul?.hitung_harga(sah.map((x) => x.hitung), k.aturan) ?? null } catch { /* ukuran tersimpan tidak sah */ }
    let n = 0
    return { isi, baris: isi.map((item, i) => ({ item, u: u[i], harga: u[i] ? rincian?.baris[n++]?.harga_baris : undefined })), total: lengkap && isi.length ? rincian?.total ?? null : null, lengkap }
  }, [isi, k, modul])
}

export function IsiKeranjang({ lang, katalog }: { lang: Bahasa; katalog: Katalog }) {
  const t = teks[lang].keranjang
  const { baris, total } = useTotal(katalog)
  if (!baris.length)
    return (
      <div className="space-y-4 rounded-xl bg-muted p-6">
        <p>{t.kosong}</p>
        <Button asChild size="xl"><Link href={jalur(lang, "/rancang")}>{t.kosongAksi}</Link></Button>
      </div>
    )
  return (
    <div>
      <ul className="divide-y border-y">
        {baris.map(({ item, u, harga }) => (
          <li key={item.id} className="flex gap-4 py-4">
            <div className="w-18 shrink-0 self-start rounded-lg bg-dinding p-1.5">
              {u && <IlustrasiGorden id={`k${item.id}`} model={u.jenis.model_3d} hex={u.warna.kode_hex} motif={u.motif.slug} corak={u.motif.peta_corak} vitrase={u.jenis.vitrase_termasuk} />}
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-base font-semibold break-words">{item.ruangan || (u ? nama(u.jenis, lang) : "–")}</p>
              {u ? <p className="text-muted-foreground">{nama(u.jenis, lang)}, {nama(u.motif, lang)}, {nama(u.warna, lang)}</p> : <p className="text-merah-teks">{t.tidakAda}</p>}
              <p className="angka text-muted-foreground">{meter(item.lebar_cm, lang)} × {meter(item.tinggi_cm, lang)}{item.jumlah > 1 && `, ${item.jumlah} ${t.jendela}`}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="-ml-2 flex">
                  <Button asChild variant="ghost" className="h-11 px-2"><Link href={jalur(lang, `/rancang?ubah=${item.id}`)}>{t.ubah}</Link></Button>
                  <Button variant="ghost" className="h-11 px-2" onClick={() => keranjang.hapus(item.id)}>{t.hapus}</Button>
                </span>
                <span className="angka text-base font-semibold">{harga ? rupiah(harga) : ""}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between pt-4"><span>{t.total}</span><output className="angka text-2xl font-bold tracking-tight">{total ? rupiah(total) : "–"}</output></p>
    </div>
  )
}
