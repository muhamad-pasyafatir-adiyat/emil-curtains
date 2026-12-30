"use client"
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { rupiah, waktu } from "@/lib/format"
import { api } from "@/lib/klien"
import { Judul, Muat } from "./bagian"
import { simpan, useData } from "./data"

type Aturan = { id: number; tinggi_baku_m: number; lebar_minimum_m: number; pembulatan: number; biaya_tambahan: number; berlaku_sejak: string; pelaku: string | null }
const ISIAN = [
  ["tinggi_baku_m", "Tinggi baku (m)", 0.01, "Di atas angka ini harga naik proporsional."], ["lebar_minimum_m", "Lebar minimum dihitung (m)", 0.01, "Jendela lebih sempit tetap dihitung selebar ini."],
  ["pembulatan", "Dibulatkan ke atas ke kelipatan (Rp)", 1, ""], ["biaya_tambahan", "Biaya tambahan per jendela (Rp)", 1, "Isi 0 bila tidak ada."],
] as const

export function AturanHarga() {
  const { data, galat, segarkan } = useData<Aturan[]>("/admin/pricing")
  return (
    <>
      <Judul ket="Berlaku untuk semua jenis kain dan langsung dipakai estimasi baru. Pesanan yang sudah masuk tetap memakai aturan saat dipesan.">Aturan harga</Judul>
      <p className="mb-6">Tarif per meter diatur per jenis di <Link href="/admin/jenis" className="font-semibold underline underline-offset-4">Jenis gorden</Link>.</p>
      {!data ? <Muat galat={galat} segarkan={segarkan} /> : <><Form key={data[0].id} a={data[0]} usai={segarkan} />
        <h2 className="mt-12 mb-3 text-xl font-bold tracking-tight">Versi sebelumnya</h2>
        <div className="overflow-hidden rounded-xl border"><Table><TableHeader><TableRow><TableHead>Berlaku sejak</TableHead><TableHead>Diubah oleh</TableHead><TableHead className="text-right">Tinggi baku</TableHead><TableHead className="text-right">Lebar minimum</TableHead><TableHead className="text-right">Pembulatan</TableHead><TableHead className="text-right">Biaya tambahan</TableHead></TableRow></TableHeader>
          <TableBody>{data.map((a, i) => <TableRow key={a.id} className="angka"><TableCell>{waktu(a.berlaku_sejak)}{i === 0 && " (berlaku)"}</TableCell><TableCell>{a.pelaku ?? "Data awal"}</TableCell><TableCell className="text-right">{String(a.tinggi_baku_m).replace(".", ",")} m</TableCell><TableCell className="text-right">{String(a.lebar_minimum_m).replace(".", ",")} m</TableCell><TableCell className="text-right">{rupiah(a.pembulatan)}</TableCell><TableCell className="text-right">{rupiah(a.biaya_tambahan)}</TableCell></TableRow>)}</TableBody></Table></div></>}
    </>
  )
}

function Form({ a, usai }: { a: Aturan; usai: () => void }) {
  const [d, setD] = useState<Record<string, number>>({ tinggi_baku_m: a.tinggi_baku_m, lebar_minimum_m: a.lebar_minimum_m, pembulatan: a.pembulatan, biaya_tambahan: a.biaya_tambahan })
  const berubah = ISIAN.some(([k]) => d[k] !== a[k])
  return (
    <form className="max-w-2xl space-y-6" onSubmit={async (e) => { e.preventDefault(); if (await simpan(() => api("/admin/pricing", "PUT", d), "Aturan harga disimpan")) usai() }}>
      <div className="grid gap-5 sm:grid-cols-2">{ISIAN.map(([k, l, s, b]) => <div key={k} className="space-y-2"><Label htmlFor={k}>{l}</Label><Input id={k} type="number" step={s} min={0} required value={Number.isNaN(d[k]) ? "" : d[k]} onChange={(e) => setD({ ...d, [k]: e.target.valueAsNumber })} className="angka h-11" /><p className="text-sm text-muted-foreground empty:hidden">{b}</p></div>)}</div>
      <Button size="xl" disabled={!berubah}>Simpan aturan</Button>
    </form>
  )
}
