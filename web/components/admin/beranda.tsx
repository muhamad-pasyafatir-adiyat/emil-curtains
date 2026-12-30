"use client"
import Link from "next/link"
import { rupiah, telepon, waktu } from "@/lib/format"
import { Judul, Muat } from "./bagian"
import { useData } from "./data"

type Isi = {
  pesanan_hari_ini: number; survei_belum_dijadwalkan: number; nilai_berjalan: number; jumlah_berjalan: number
  belum_dihubungi: { id: number; kode: string; nama: string; telepon: string; kota: string; total_estimasi: number; sumber: string; dibuat_pada: string }[]
}

export function Beranda() {
  const { data: d, galat, segarkan } = useData<Isi>("/admin/summary")
  if (!d) return <><Judul>Beranda</Judul><Muat galat={galat} segarkan={segarkan} /></>
  return (
    <>
      <Judul>Beranda</Judul>
      <dl className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
        {([["Pesanan baru hari ini", d.pesanan_hari_ini, "/admin/pesanan"], ["Survei belum dijadwalkan", d.survei_belum_dijadwalkan, "/admin/survei"], [`Estimasi nilai ${d.jumlah_berjalan} pesanan berjalan`, rupiah(d.nilai_berjalan), "/admin/pesanan"]] as const).map(([l, n, h]) => (
          <Link key={l} href={h} className="flex flex-col-reverse justify-end gap-1 bg-background p-5 hover:bg-muted"><dt className="text-sm text-muted-foreground">{l}</dt><dd className="angka text-3xl font-bold tracking-tight">{n}</dd></Link>
        ))}
      </dl>
      <h2 className="mt-10 mb-3 text-xl font-bold tracking-tight">Belum dihubungi</h2>
      {d.belum_dihubungi.length === 0 ? <p className="text-muted-foreground">Semua pesanan sudah dihubungi.</p> : (
        <ul className="divide-y rounded-xl border">
          {d.belum_dihubungi.map((p) => (
            <li key={p.id}><Link href={`/admin/pesanan?id=${p.id}`} className="grid gap-x-6 gap-y-1 p-4 hover:bg-muted sm:grid-cols-[9rem_1fr_auto]">
              <span className="angka font-semibold">{p.kode}</span><span>{p.nama}, {p.kota}<span className="angka block text-sm text-muted-foreground">{telepon(p.telepon)}</span></span>
              <span className="angka sm:text-right">{p.sumber === "survei" ? "Minta survei" : rupiah(p.total_estimasi)}<span className="block text-sm text-muted-foreground">{waktu(p.dibuat_pada)}</span></span>
            </Link></li>
          ))}
        </ul>
      )}
    </>
  )
}
