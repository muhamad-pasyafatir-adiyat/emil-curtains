"use client"
import { id as lokal } from "date-fns/locale"
import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { hariIni, keISO, meter, tanggal, telepon } from "@/lib/format"
import { api } from "@/lib/klien"
import type { Peran } from "@/lib/sesi"
import { Judul, Muat } from "./bagian"
import { simpan, useData } from "./data"

type Survei = {
  id: number; status: "diminta" | "dijadwalkan" | "selesai"; petugas: number | null; petugas_nama: string | null; kota: string; tanggal: string; jam: string
  kode: string; nama: string; telepon: string; alamat: string; catatan_pelanggan: string
  jendela: { id: number; label_ruangan: string; jenis: string; motif: string; warna: string; kode_hex: string; lebar_cm: number; tinggi_cm: number; lebar_ukur_cm: number | null; tinggi_ukur_cm: number | null; jumlah: number }[]
}
const tgl = (s: string) => new Date(`${s}T00:00`)

export function JadwalSurvei({ peran }: { peran: Peran }) {
  const kelola = peran !== "survei"
  const [hari, setHari] = useState(hariIni), [bulan, setBulan] = useState(() => tgl(hariIni()))
  const [atur, setAtur] = useState<Survei | null>(null), [ukur, setUkur] = useState<Survei | null>(null)
  const dari = keISO(new Date(bulan.getFullYear(), bulan.getMonth(), -6)), sampai = keISO(new Date(bulan.getFullYear(), bulan.getMonth() + 1, 7))
  const jadwal = useData<Survei[]>(`/admin/surveys?dari=${dari}&sampai=${sampai}`)
  const antre = useData<Survei[]>(kelola ? `/admin/surveys?dari=${dari}&sampai=${sampai}&belum_dijadwalkan=true` : null)
  const usai = () => { setAtur(null); setUkur(null); jadwal.segarkan(); antre.segarkan() }
  const terjadwal = useMemo(() => jadwal.data?.filter((s) => s.status !== "diminta") ?? [], [jadwal.data])
  const adaJadwal = useMemo(() => [...new Set(terjadwal.map((s) => s.tanggal))].map(tgl), [terjadwal])
  const hariItu = terjadwal.filter((s) => s.tanggal === hari)

  const kartu = (s: Survei) => (
    <li key={s.id} className="space-y-3 border-b py-5 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="angka text-lg font-bold">{s.status === "diminta" ? `Minta ${tanggal(s.tanggal)}, ${s.jam}` : s.jam} <span className="font-normal">{s.nama}</span></p>
          <p>{s.alamat}, {s.kota}</p>
          <p className="angka text-sm"><a href={`https://wa.me/${s.telepon}`} target="_blank" rel="noopener" className="font-semibold underline underline-offset-4">{telepon(s.telepon)}</a>, {s.kode}{kelola && s.status !== "diminta" && `, ${s.petugas_nama ? `petugas ${s.petugas_nama}` : "belum ada petugas"}`}</p></div>
        {s.status === "selesai" ? <Badge variant="secondary">Sudah diukur</Badge> : <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-11"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.alamat}, ${s.kota}`)}`} target="_blank" rel="noopener">Buka peta</a></Button>
          {kelola && <Button variant={s.status === "diminta" ? "default" : "outline"} className="h-11" onClick={() => setAtur(s)}>{s.status === "diminta" ? "Jadwalkan" : "Ubah jadwal"}</Button>}
          {s.status === "dijadwalkan" && <Button className="h-11" onClick={() => setUkur(s)}>Isi hasil ukur</Button>}</div>}
      </div>
      {s.jendela.length > 0 && <ul className="angka space-y-1 text-sm">{s.jendela.map((j) => <li key={j.id} className="flex items-center gap-2"><span className="size-4 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: j.kode_hex }} /><span>{j.label_ruangan || "Jendela"}: {j.jenis}, {j.motif}, {j.warna}, {meter(j.lebar_ukur_cm ?? j.lebar_cm)} × {meter(j.tinggi_ukur_cm ?? j.tinggi_cm)}{j.jumlah > 1 && `, ${j.jumlah} jendela`}</span></li>)}</ul>}
      {s.catatan_pelanggan && <p className="rounded-lg bg-muted p-3 text-sm">{s.catatan_pelanggan}</p>}
    </li>
  )
  return (
    <>
      <Judul>Jadwal survei</Judul>
      {!!antre.data?.length && <section className="mb-10"><h2 className="text-xl font-bold tracking-tight">Belum dijadwalkan ({antre.data.length})</h2><ul>{antre.data.map(kartu)}</ul></section>}
      <div className="grid gap-8 xl:grid-cols-[auto_1fr]">
        <Calendar mode="single" required locale={lokal} month={bulan} onMonthChange={setBulan} selected={tgl(hari)} onSelect={(d) => d && setHari(keISO(d))} modifiers={{ ada: adaJadwal }}
          modifiersClassNames={{ ada: "relative after:absolute after:bottom-1 after:left-1/2 after:z-10 after:size-1.5 after:-translate-x-1/2 after:rounded-full after:bg-merah after:pointer-events-none" }} className="self-start rounded-xl border p-4 [--cell-size:--spacing(11)]" />
        <section><h2 className="text-xl font-bold tracking-tight">{hari === hariIni() ? "Hari ini" : tanggal(hari)}</h2>
          {!jadwal.data ? <div className="mt-4"><Muat galat={jadwal.galat} segarkan={jadwal.segarkan} /></div> : hariItu.length ? <ul>{hariItu.map(kartu)}</ul> : <p className="mt-3 text-muted-foreground">Tidak ada survei di hari ini. Titik merah di kalender menandai hari yang terisi.</p>}</section>
      </div>
      {atur && <FormJadwal s={atur} tutup={() => setAtur(null)} usai={usai} />}
      {ukur && <FormUkur s={ukur} tutup={() => setUkur(null)} usai={usai} />}
    </>
  )
}

function FormJadwal({ s, tutup, usai }: { s: Survei; tutup: () => void; usai: () => void }) {
  const { data: orang } = useData<{ id: number; nama: string; peran: string; aktif: boolean }[]>("/admin/users")
  const [d, setD] = useState({ tanggal: s.tanggal, jam: s.jam, petugas: s.petugas ? String(s.petugas) : "" })
  return (
    <Dialog open onOpenChange={(o) => !o && tutup()}><DialogContent aria-describedby={undefined}><DialogHeader><DialogTitle>Jadwal survei {s.nama}</DialogTitle></DialogHeader>
      <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); if (await simpan(() => api(`/admin/surveys/${s.id}`, "PATCH", { tanggal_jadwal: d.tanggal, jam_jadwal: d.jam, petugas: d.petugas ? Number(d.petugas) : null }), "Jadwal survei disimpan")) usai() }}>
        <div className="grid grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="tj">Tanggal</Label><Input id="tj" type="date" required min={hariIni()} value={d.tanggal} onChange={(e) => setD({ ...d, tanggal: e.target.value })} className="h-11" /></div><div className="space-y-2"><Label htmlFor="jj">Jam (WITA)</Label><Input id="jj" type="time" required value={d.jam} onChange={(e) => setD({ ...d, jam: e.target.value })} className="h-11" /></div></div>
        <div className="space-y-2"><Label htmlFor="pt">Petugas</Label><Select value={d.petugas} onValueChange={(v) => setD({ ...d, petugas: v })}><SelectTrigger id="pt" className="h-11! w-full"><SelectValue placeholder="Pilih petugas" /></SelectTrigger><SelectContent>{orang?.filter((o) => o.aktif).map((o) => <SelectItem key={o.id} value={String(o.id)}>{o.nama}</SelectItem>)}</SelectContent></Select><p className="text-sm text-muted-foreground">Tim survei hanya melihat jadwal yang ditugaskan kepadanya.</p></div>
        <DialogFooter><Button type="button" variant="outline" className="h-11" onClick={tutup}>Batal</Button><Button className="h-11">Simpan jadwal</Button></DialogFooter></form></DialogContent></Dialog>
  )
}

function FormUkur({ s, tutup, usai }: { s: Survei; tutup: () => void; usai: () => void }) {
  const [u, setU] = useState(() => s.jendela.map((j) => ({ item_id: j.id, lebar_cm: j.lebar_ukur_cm ?? j.lebar_cm, tinggi_cm: j.tinggi_ukur_cm ?? j.tinggi_cm })))
  const kirim = async (selesai: boolean) => { if (await simpan(() => api(`/admin/surveys/${s.id}`, "PATCH", { ukuran: u, selesai }), selesai ? "Survei ditandai sudah diukur" : "Ukuran disimpan")) usai() }
  return (
    <Dialog open onOpenChange={(o) => !o && tutup()}><DialogContent aria-describedby={undefined} className="max-h-[90svh] overflow-y-auto"><DialogHeader><DialogTitle>Hasil ukur {s.nama}</DialogTitle></DialogHeader>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); kirim(true) }}>
        {s.jendela.length === 0 && <p>Pesanan ini belum punya rancangan. Kirim ukurannya ke admin, lalu tandai sudah diukur.</p>}
        {s.jendela.map((j, i) => <fieldset key={j.id} className="space-y-2"><legend className="font-semibold">{j.label_ruangan || `Jendela ${i + 1}`}</legend><div className="grid grid-cols-2 gap-4">
          {([["lebar_cm", "Lebar (cm)", 50, 1200], ["tinggi_cm", "Tinggi (cm)", 50, 500]] as const).map(([k, l, a, b]) => <div key={k} className="space-y-1"><Label htmlFor={`${k}${j.id}`}>{l}</Label><Input id={`${k}${j.id}`} type="number" inputMode="numeric" min={a} max={b} required value={Number.isNaN(u[i][k]) ? "" : u[i][k]} onChange={(e) => setU(u.map((x, n) => (n === i ? { ...x, [k]: e.target.valueAsNumber } : x)))} className="angka h-12 text-lg" /></div>)}</div></fieldset>)}
        <DialogFooter>{s.jendela.length > 0 && <Button type="button" variant="outline" className="h-11" onClick={() => kirim(false)}>Simpan dulu</Button>}<Button className="h-11">Tandai sudah diukur</Button></DialogFooter></form></DialogContent></Dialog>
  )
}
