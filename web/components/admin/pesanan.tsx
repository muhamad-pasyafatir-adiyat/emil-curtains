"use client"
import { ArrowDownIcon, ArrowUpIcon, SearchIcon } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useDeferredValue, useState } from "react"
import { IlustrasiGorden } from "@/components/ilustrasi-gorden"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { meter, rupiah, tanggal, telepon, waktu } from "@/lib/format"
import { api } from "@/lib/klien"
import { teks } from "@/lib/teks"
import type { Model, StatusPesanan } from "@/lib/tipe"
import { Judul, Muat, StatusBadge } from "./bagian"
import { simpan, useData } from "./data"

type Ringkas = { id: number; kode: string; nama: string; telepon: string; kota: string; total_estimasi: number; status: StatusPesanan; sumber: string; dibuat_pada: string; jumlah_baris: number; status_survei: string | null }
const ALUR: StatusPesanan[] = ["baru", "dihubungi", "survei_dijadwalkan", "sudah_diukur", "produksi", "pemasangan", "selesai"]
const nama = teks.id.status

export function Pesanan() {
  const router = useRouter(), id = useSearchParams().get("id")
  const [cari, setCari] = useState(""), [status, setStatus] = useState("semua"), [halaman, setHalaman] = useState(0)
  const [urut, setUrut] = useState({ k: "dibuat_pada", naik: false })
  const q = new URLSearchParams({ cari: useDeferredValue(cari), status: status === "semua" ? "" : status, halaman: String(halaman), urut: urut.k, naik: String(urut.naik) })
  const { data, galat, segarkan } = useData<{ jumlah: number; per_halaman: number; pesanan: Ringkas[] }>(`/admin/orders?${q}`)
  const buka = (id?: number) => router.replace(id ? `/admin/pesanan?id=${id}` : "/admin/pesanan", { scroll: false })
  const halamanAkhir = data ? Math.max(0, Math.ceil(data.jumlah / data.per_halaman) - 1) : 0

  const kepala = (k: string, children: string, kanan = false) => (
    <TableHead aria-sort={urut.k === k ? (urut.naik ? "ascending" : "descending") : "none"} className={kanan ? "text-right" : undefined}>
      <button className="inline-flex h-10 items-center gap-1" onClick={() => { setUrut({ k, naik: urut.k === k ? !urut.naik : false }); setHalaman(0) }}>{children}{urut.k === k && (urut.naik ? <ArrowUpIcon className="size-3.5" /> : <ArrowDownIcon className="size-3.5" />)}</button>
    </TableHead>
  )
  return (
    <>
      <Judul>Pesanan</Judul>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1 sm:max-w-sm"><SearchIcon className="absolute top-3.5 left-3 size-4 text-muted-foreground" /><Input type="search" aria-label="Cari pesanan" placeholder="Kode, nama, kota, atau telepon" value={cari} onChange={(e) => { setCari(e.target.value); setHalaman(0) }} className="h-11 pl-9" /></div>
        <Select value={status} onValueChange={(v) => { setStatus(v); setHalaman(0) }}><SelectTrigger aria-label="Saring status" className="h-11! w-52"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semua">Semua status</SelectItem>{[...ALUR, "batal" as const].map((s) => <SelectItem key={s} value={s}>{nama[s]}</SelectItem>)}</SelectContent></Select>
      </div>
      {!data ? <Muat galat={galat} segarkan={segarkan} /> : data.pesanan.length === 0 ? <p className="rounded-xl bg-muted p-6">{cari || status !== "semua" ? "Tidak ada pesanan yang cocok. Ubah pencarian atau saringannya." : "Belum ada pesanan. Pesanan dari website akan muncul di sini."}</p> : (
        <>
          <div className="overflow-hidden rounded-xl border"><Table>
            <TableHeader><TableRow><TableHead>Kode</TableHead>{kepala("nama", "Pelanggan")}{kepala("kota", "Kota")}{kepala("status", "Status")}{kepala("total_estimasi", "Estimasi", true)}{kepala("dibuat_pada", "Masuk", true)}</TableRow></TableHeader>
            <TableBody>{data.pesanan.map((p) => (
              <TableRow key={p.id} className="angka cursor-pointer" onClick={() => buka(p.id)}>
                <TableCell><button className="py-2 font-semibold underline-offset-4 hover:underline">{p.kode}</button></TableCell><TableCell>{p.nama}</TableCell><TableCell>{p.kota}</TableCell><TableCell><StatusBadge s={p.status} /></TableCell>
                <TableCell className="text-right">{p.jumlah_baris ? rupiah(p.total_estimasi) : "Survei saja"}</TableCell><TableCell className="text-right">{waktu(p.dibuat_pada)}</TableCell></TableRow>
            ))}</TableBody></Table></div>
          <div className="mt-4 flex items-center justify-between text-sm"><span className="angka">{data.jumlah} pesanan</span>
            {halamanAkhir > 0 && <span className="flex items-center gap-2"><Button variant="outline" className="h-10" disabled={!halaman} onClick={() => setHalaman(halaman - 1)}>Sebelumnya</Button><span className="angka">{halaman + 1} dari {halamanAkhir + 1}</span><Button variant="outline" className="h-10" disabled={halaman >= halamanAkhir} onClick={() => setHalaman(halaman + 1)}>Berikutnya</Button></span>}</div>
        </>
      )}
      <Sheet open={!!id} onOpenChange={(o) => !o && buka()}>
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl" aria-describedby={undefined}>{id && <Detail key={id} id={id} usai={segarkan} />}</SheetContent>
      </Sheet>
    </>
  )
}

type Jendela = { id: number; label_ruangan: string; jenis: string; model_3d: Model; motif: string; motif_slug: string; warna: string; kode_hex: string; lebar_cm: number; tinggi_cm: number; lebar_ukur_cm: number | null; tinggi_ukur_cm: number | null; jumlah: number; harga_baris: number; tarif_per_meter: number }
type Rinci = Ringkas & {
  alamat: string; catatan_pelanggan: string; catatan_internal: string; alasan_batal: string | null; total_ukur: number | null; jendela: Jendela[]; bahasa: string
  survei: { status: string; tanggal_diminta: string; jam_diminta: string; tanggal_jadwal: string | null; jam_jadwal: string | null; petugas_nama: string | null } | null
  riwayat: { pelaku: string; aksi: string; sebelum: Record<string, string> | null; sesudah: Record<string, unknown> | null; waktu: string }[]
}

function Detail({ id, usai }: { id: string; usai: () => void }) {
  const { data: p, galat, segarkan } = useData<Rinci>(`/admin/orders/${id}`)
  const [catatan, setCatatan] = useState<string | null>(null), [batal, setBatal] = useState(false), [alasan, setAlasan] = useState("")
  if (!p) return <><SheetHeader><SheetTitle>Pesanan</SheetTitle></SheetHeader><div className="px-4"><Muat galat={galat} segarkan={segarkan} /></div></>
  const posisi = ALUR.indexOf(p.status), lanjutan = posisi < 0 ? [] : ALUR.slice(posisi + 1)
  const ubah = async (isi: object, pesan: string) => { const ok = await simpan(() => api(`/admin/orders/${id}`, "PATCH", isi), pesan); segarkan(); usai(); return ok }
  return (
    <>
      <SheetHeader><SheetTitle className="angka flex items-center gap-3 text-2xl font-bold">{p.kode}<StatusBadge s={p.status} /></SheetTitle></SheetHeader>
      <div className="space-y-8 px-4 pb-10">
        {p.alasan_batal && <p className="rounded-xl bg-muted p-4">Dibatalkan: {p.alasan_batal}</p>}
        <section className="space-y-1"><p className="text-lg font-semibold">{p.nama}</p>
          <p className="angka"><a href={`https://wa.me/${p.telepon}`} target="_blank" rel="noopener" className="font-semibold underline decoration-merah decoration-2 underline-offset-4">{telepon(p.telepon)}</a>{p.bahasa === "en" && " (berbahasa Inggris)"}</p>
          <p>{[p.alamat, p.kota].filter(Boolean).join(", ")}</p>{p.catatan_pelanggan && <p className="rounded-xl bg-muted p-4">{p.catatan_pelanggan}</p>}</section>
        {posisi >= 0 && <section className="flex flex-wrap items-end gap-2">
          {lanjutan[0] && <Button size="xl" onClick={() => ubah({ status: lanjutan[0] }, `Status menjadi ${nama[lanjutan[0]]}`)}>Tandai {nama[lanjutan[0]].toLowerCase()}</Button>}
          {lanjutan.length > 1 && <Select value="" onValueChange={(s) => ubah({ status: s }, `Status menjadi ${nama[s as StatusPesanan]}`)}><SelectTrigger aria-label="Lompat ke status lain" className="h-12! w-44"><SelectValue placeholder="Status lain" /></SelectTrigger><SelectContent>{lanjutan.slice(1).map((s) => <SelectItem key={s} value={s}>{nama[s]}</SelectItem>)}</SelectContent></Select>}
          <Button size="xl" variant="ghost" onClick={() => setBatal(true)}>Batalkan pesanan</Button></section>}
        {p.survei && <section><h3 className="font-bold">Survei</h3><p>{p.survei.tanggal_jadwal ? `Dijadwalkan ${tanggal(p.survei.tanggal_jadwal)}, ${p.survei.jam_jadwal?.slice(0, 5)} WITA` : `Diminta ${tanggal(p.survei.tanggal_diminta)}, ${p.survei.jam_diminta.slice(0, 5)} WITA`}{p.survei.petugas_nama && `, petugas ${p.survei.petugas_nama}`}{p.survei.status === "selesai" && ", sudah diukur"}{p.survei.status === "batal" && ", dibatalkan"}</p></section>}
        {p.jendela.length > 0 && <section>
          <ul className="divide-y border-y">{p.jendela.map((j) => (
            <li key={j.id} className="flex gap-4 py-4"><div className="w-16 shrink-0 self-start bg-dinding p-1.5"><IlustrasiGorden id={`d${j.id}`} model={j.model_3d} hex={j.kode_hex} motif={j.motif_slug} /></div>
              <div className="angka min-w-0 flex-1 text-sm"><p className="text-base font-semibold break-words">{j.label_ruangan || "Tanpa nama ruangan"}</p><p>{j.jenis}, {j.motif}, {j.warna}</p><p>{meter(j.lebar_cm)} × {meter(j.tinggi_cm)}, {j.jumlah} jendela, {rupiah(j.tarif_per_meter)}/m</p>
                {j.lebar_ukur_cm && <p className="font-semibold">Hasil ukur {meter(j.lebar_ukur_cm)} × {meter(j.tinggi_ukur_cm!)}</p>}</div><span className="angka font-semibold">{rupiah(j.harga_baris)}</span></li>))}</ul>
          <p className="angka flex justify-between pt-3"><span>Estimasi</span><strong>{rupiah(p.total_estimasi)}</strong></p>
          {p.total_ukur !== null && <p className="angka flex justify-between pt-1 text-lg"><span>Menurut hasil ukur</span><strong>{rupiah(p.total_ukur)}</strong></p>}</section>}
        <section className="space-y-2"><Label htmlFor="catatan" className="text-base font-bold">Catatan internal</Label><Textarea id="catatan" rows={3} value={catatan ?? p.catatan_internal} onChange={(e) => setCatatan(e.target.value)} />
          <Button variant="outline" className="h-11" disabled={catatan === null || catatan === p.catatan_internal} onClick={async () => { if (await ubah({ catatan_internal: catatan }, "Catatan disimpan")) setCatatan(null) }}>Simpan catatan</Button></section>
        <section><h3 className="mb-2 font-bold">Riwayat</h3><ul className="space-y-1.5 text-sm">
          {p.riwayat.map((r, i) => <li key={i}><span className="angka text-muted-foreground">{waktu(r.waktu)}</span> {r.pelaku}: {r.aksi === "status" ? `status menjadi ${nama[r.sesudah?.status as StatusPesanan] ?? "-"}` : r.aksi === "ukur" ? "mengisi hasil ukur" : "mengubah catatan"}</li>)}
          <li><span className="angka text-muted-foreground">{waktu(p.dibuat_pada)}</span> Pesanan masuk dari website</li></ul></section>
      </div>
      <Dialog open={batal} onOpenChange={setBatal}><DialogContent><DialogHeader><DialogTitle>Batalkan {p.kode}?</DialogTitle><DialogDescription>Pesanan yang dibatalkan tidak bisa dibuka lagi. Jadwal surveinya ikut batal.</DialogDescription></DialogHeader>
        <div className="space-y-2"><Label htmlFor="alasan">Alasan singkat</Label><Input id="alasan" value={alasan} maxLength={200} onChange={(e) => setAlasan(e.target.value)} className="h-11" /></div>
        <DialogFooter><Button variant="outline" className="h-11" onClick={() => setBatal(false)}>Kembali</Button><Button variant="ajakan" className="h-11" disabled={!alasan.trim()} onClick={async () => { if (await ubah({ status: "batal", alasan_batal: alasan }, "Pesanan dibatalkan")) setBatal(false) }}>Batalkan pesanan</Button></DialogFooter></DialogContent></Dialog>
    </>
  )
}
