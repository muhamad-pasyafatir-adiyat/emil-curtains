"use client"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { rupiah } from "@/lib/format"
import { api } from "@/lib/klien"
import type { Peran } from "@/lib/sesi"
import { Judul, Muat } from "./bagian"
import { simpan, useData } from "./data"
import { UnggahTekstur } from "./unggah-tekstur"

export type Baris = Record<string, unknown> & { id: number }
type Isian = {
  k: string; label: string; tipe?: "teks" | "angka" | "rupiah" | "ya" | "pilih" | "hex" | "tekstur" | "jam" | "petugas"
  opsi?: [string, string][]; bantu?: string; wajib?: boolean; lebar?: boolean; hanyaPemilik?: boolean
}
type Modul = {
  jalur: string; judul: string; ket?: string; satuan: string; isian: Isian[]; kolom: { label: string; isi: (b: Baris) => React.ReactNode; kanan?: boolean }[]
  awal: Record<string, unknown>; pasangkan?: { jalur: string; label: string }; namaKolom?: string
}

const MODEL: [string, string][] = [["polos", "Kain berlipat"], ["vitrase", "Vitrase tipis"], ["smokring", "Smokring dengan ring"], ["kupu_kupu", "Kupu-kupu"], ["roman", "Roman shade"], ["roller", "Roller"], ["vertical", "Bilah tegak"], ["zebra", "Zebra"], ["wooden", "Bilah kayu mendatar"]]
const MODE: [string, string][] = [["ubin", "Berulang tiap ukuran corak"], ["lebar", "Mengikuti lebar panel"], ["tinggi", "Mengikuti tinggi panel"], ["penuh", "Satu gambar, tidak berulang"]]
const Aktif = (b: Baris) => (b.aktif ? <Badge variant="secondary">Aktif</Badge> : <Badge variant="outline">Nonaktif</Badge>)
const jamPendek = (v: unknown) => String(v ?? "").slice(0, 5)

const MODUL: Record<string, Modul> = {
  jenis: {
    jalur: "types", judul: "Jenis gorden", satuan: "jenis", ket: "Tarif per meter hanya bisa diubah pemilik. Jenis baru dari admin toko tetap nonaktif sampai pemilik mengisi tarifnya.",
    awal: { model_3d: "polos", tembus_cahaya: 10, vitrase_termasuk: false, aktif: true, urutan: 100, harga_per_meter: 750000 },
    pasangkan: { jalur: "/admin/patterns", label: "Motif yang tersedia" },
    isian: [
      { k: "nama", label: "Nama", wajib: true }, { k: "nama_en", label: "Nama (Inggris)" },
      { k: "harga_per_meter", label: "Tarif per meter (Rp)", tipe: "rupiah", hanyaPemilik: true, wajib: true }, { k: "model_3d", label: "Model 3D", tipe: "pilih", opsi: MODEL },
      { k: "deskripsi", label: "Karakter" }, { k: "deskripsi_en", label: "Karakter (Inggris)" }, { k: "cocok_untuk", label: "Cocok untuk" }, { k: "cocok_untuk_en", label: "Cocok untuk (Inggris)" },
      { k: "tembus_cahaya", label: "Tembus cahaya (0–100)", tipe: "angka", bantu: "0 gelap total, 80 seperti vitrase. Dipakai di preview siang." }, { k: "urutan", label: "Urutan tampil", tipe: "angka" },
      { k: "vitrase_termasuk", label: "Tarif sudah termasuk vitrase", tipe: "ya" }, { k: "aktif", label: "Tampil di website", tipe: "ya" },
    ],
    kolom: [{ label: "Nama", isi: (b) => <span className="font-semibold">{String(b.nama)}</span> }, { label: "Tarif per meter", kanan: true, isi: (b) => b.harga_per_meter ? rupiah(Number(b.harga_per_meter)) : "Belum diisi" }, { label: "Vitrase", isi: (b) => (b.vitrase_termasuk ? "Termasuk" : "Tidak") }, { label: "Status", isi: Aktif }],
  },
  motif: {
    jalur: "patterns", judul: "Motif", satuan: "motif", ket: "Foto kain diunggah sebagai peta corak. Gambar diperkecil ke 1024 piksel dan diubah ke WebP otomatis.",
    awal: { ukuran_ulang_cm: 40, mode_ulang: "ubin", aktif: true, urutan: 100 }, pasangkan: { jalur: "/admin/types", label: "Tersedia untuk jenis" },
    isian: [
      { k: "nama", label: "Nama", wajib: true }, { k: "nama_en", label: "Nama (Inggris)" },
      { k: "peta_corak", label: "Peta corak", tipe: "tekstur", bantu: "Foto kain dari depan, cahaya rata. Untuk hasil terbaik pakai kain putih atau abu muda, karena warna dipilih pembeli." },
      { k: "peta_normal", label: "Peta normal (tidak wajib)", tipe: "tekstur", bantu: "Tekstur permukaan. Kosongkan untuk memakai serat kain bawaan." },
      { k: "ukuran_ulang_cm", label: "Ukuran corak (cm)", tipe: "angka", bantu: "Lebar kain yang tercakup satu gambar." }, { k: "mode_ulang", label: "Cara berulang", tipe: "pilih", opsi: MODE },
      { k: "urutan", label: "Urutan tampil", tipe: "angka" }, { k: "aktif", label: "Tampil di website", tipe: "ya" },
    ],
    kolom: [
      // eslint-disable-next-line @next/next/no-img-element
      { label: "Corak", isi: (b) => b.url_peta_corak ? <img src={String(b.url_peta_corak)} alt="" className="size-10 rounded-md object-cover" /> : <span className="text-muted-foreground">Bawaan</span> },
      { label: "Nama", isi: (b) => <span className="font-semibold">{String(b.nama)}</span> }, { label: "Ukuran corak", kanan: true, isi: (b) => `${b.ukuran_ulang_cm} cm` }, { label: "Status", isi: Aktif }],
  },
  warna: {
    jalur: "colors", judul: "Warna", satuan: "warna", ket: "Nonaktifkan warna yang stoknya habis; pesanan lama tidak berubah.", awal: { kode_hex: "#8B6B4A", kelompok: "Netral", aktif: true, urutan: 100 }, pasangkan: { jalur: "/admin/types", label: "Tersedia untuk jenis" },
    isian: [{ k: "nama", label: "Nama", wajib: true }, { k: "nama_en", label: "Nama (Inggris)" }, { k: "kode_hex", label: "Kode warna", tipe: "hex", wajib: true }, { k: "kelompok", label: "Kelompok" }, { k: "urutan", label: "Urutan tampil", tipe: "angka" }, { k: "aktif", label: "Tampil di website", tipe: "ya" }],
    kolom: [{ label: "Warna", isi: (b) => <span className="flex items-center gap-3 font-semibold"><span className="size-7 rounded-full ring-1 ring-black/15" style={{ background: String(b.kode_hex) }} />{String(b.nama)}</span> }, { label: "Kode", isi: (b) => String(b.kode_hex) }, { label: "Kelompok", isi: (b) => String(b.kelompok) }, { label: "Status", isi: Aktif }],
  },
  area: {
    jalur: "areas", judul: "Area layanan", satuan: "area", namaKolom: "kota", awal: { survei_gratis: true, jam_buka: "07:00", jam_tutup: "22:00", petugas_ids: [] },
    isian: [{ k: "kota", label: "Kota", wajib: true }, { k: "provinsi", label: "Provinsi" }, { k: "jam_buka", label: "Jam buka (WITA)", tipe: "jam" }, { k: "jam_tutup", label: "Jam tutup (WITA)", tipe: "jam" }, { k: "petugas_ids", label: "Petugas survei", tipe: "petugas", lebar: true }, { k: "survei_gratis", label: "Survei gratis dibuka", tipe: "ya" }],
    kolom: [{ label: "Kota", isi: (b) => <span className="font-semibold">{String(b.kota)}</span> }, { label: "Provinsi", isi: (b) => String(b.provinsi) }, { label: "Jam layanan", isi: (b) => `${jamPendek(b.jam_buka)}–${jamPendek(b.jam_tutup)} WITA` }, { label: "Petugas", kanan: true, isi: (b) => (b.petugas_ids as number[]).length }, { label: "Survei gratis", isi: (b) => (b.survei_gratis ? "Dibuka" : "Ditutup") }],
  },
}

export function Kelola({ modul, peran }: { modul: keyof typeof MODUL; peran: Peran }) {
  const m = MODUL[modul]
  const { data, galat, segarkan } = useData<Baris[]>(`/admin/${m.jalur}`)
  const [form, setForm] = useState<Baris | "baru" | null>(null)
  const [hapus, setHapus] = useState<Baris | null>(null)
  const nama = (b: Baris) => String(b[m.namaKolom ?? "nama"])
  return (
    <>
      <Judul ket={m.ket} aksi={<Button size="xl" onClick={() => setForm("baru")}>Tambah {m.satuan}</Button>}>{m.judul}</Judul>
      {!data ? <Muat galat={galat} segarkan={segarkan} /> : (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader><TableRow>{m.kolom.map((k) => <TableHead key={k.label} className={k.kanan ? "text-right" : undefined}>{k.label}</TableHead>)}<TableHead className="text-right"><span className="sr-only">Aksi</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {data.map((b) => (
                <TableRow key={b.id}>
                  {m.kolom.map((k) => <TableCell key={k.label} className={k.kanan ? "angka text-right" : "angka"}>{k.isi(b)}</TableCell>)}
                  <TableCell className="text-right whitespace-nowrap"><Button variant="ghost" className="h-10" aria-label={`Ubah ${nama(b)}`} onClick={() => setForm(b)}>Ubah</Button><Button variant="ghost" className="h-10" aria-label={`Hapus ${nama(b)}`} onClick={() => setHapus(b)}>Hapus</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {form && <FormBaris key={form === "baru" ? "baru" : form.id} m={m} baris={form === "baru" ? null : form} peran={peran} tutup={() => setForm(null)} usai={() => { setForm(null); segarkan() }} />}
      <Dialog open={!!hapus} onOpenChange={(o) => !o && setHapus(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Hapus {hapus && nama(hapus)}?</DialogTitle><DialogDescription>Data yang pernah dipakai pesanan tidak bisa dihapus, hanya dinonaktifkan. Penghapusan tidak bisa dibatalkan.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" className="h-11" onClick={() => setHapus(null)}>Batal</Button>
            <Button variant="ajakan" className="h-11" onClick={async () => { if (await simpan(() => api(`/admin/${m.jalur}/${hapus!.id}`, "DELETE"), `${nama(hapus!)} dihapus`)) { setHapus(null); segarkan() } }}>Hapus</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function FormBaris({ m, baris, peran, tutup, usai }: { m: Modul; baris: Baris | null; peran: Peran; tutup: () => void; usai: () => void }) {
  const isian = m.isian.filter((i) => !i.hanyaPemilik || peran === "pemilik")
  const [d, setD] = useState<Record<string, unknown>>(() => ({ ...m.awal, ...baris }))
  const [sibuk, setSibuk] = useState(false)
  const pasangan = useData<Baris[]>(!baris && m.pasangkan ? m.pasangkan.jalur : null)
  const petugas = useData<{ id: number; nama: string; peran: string }[]>(isian.some((i) => i.tipe === "petugas") ? "/admin/users" : null)
  const [pilih, setPilih] = useState<number[] | null>(null)
  const terpilih = pilih ?? pasangan.data?.filter((p) => p.aktif).map((p) => p.id) ?? []
  const set = (k: string, v: unknown) => setD((x) => ({ ...x, [k]: v }))

  async function kirim(e: React.FormEvent) {
    e.preventDefault()
    // hanya kirim yang berubah, supaya catatan perubahan tetap terbaca
    const isi: Record<string, unknown> = {}
    for (const i of isian) if (d[i.k] !== undefined && JSON.stringify(d[i.k]) !== JSON.stringify(baris?.[i.k])) isi[i.k] = d[i.k]
    if (baris && !Object.keys(isi).length) return tutup()
    if (!baris && m.pasangkan) isi.pasangkan = terpilih
    setSibuk(true)
    const nama = String(d[m.namaKolom ?? "nama"])
    if (await simpan(() => api(`/admin/${m.jalur}${baris ? `/${baris.id}` : ""}`, baris ? "PATCH" : "POST", isi), `${nama} disimpan`)) usai()
    setSibuk(false)
  }

  const kotak = (id: number, label: string, ada: boolean, ubah: (a: boolean) => void) => (
    <label key={id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-foreground"><input type="checkbox" checked={ada} onChange={(e) => ubah(e.target.checked)} className="size-4 accent-foreground" />{label}</label>
  )

  return (
    <Dialog open onOpenChange={(o) => !o && tutup()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle className="text-xl">{baris ? `Ubah ${String(baris[m.namaKolom ?? "nama"])}` : `Tambah ${m.satuan}`}</DialogTitle></DialogHeader>
        <form onSubmit={kirim} className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            {isian.map((i) => {
              const id = `f-${i.k}`, v = d[i.k]
              if (i.tipe === "ya") return <label key={i.k} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 text-sm font-medium">{i.label}<Switch checked={!!v} onCheckedChange={(x) => set(i.k, x)} /></label>
              if (i.tipe === "tekstur") return <UnggahTekstur key={i.k} label={i.label} bantu={i.bantu} awal={(baris?.[`url_${i.k}`] as string) ?? null} ubah={(kunci) => set(i.k, kunci)} />
              if (i.tipe === "petugas") return <fieldset key={i.k} className="sm:col-span-2"><legend className="mb-2 text-sm font-medium">{i.label}</legend><div className="flex flex-wrap gap-2">
                {petugas.data?.filter((p) => p.peran === "survei").map((p) => { const ada = (v as number[]) ?? []; return kotak(p.id, p.nama, ada.includes(p.id), (a) => set(i.k, a ? [...ada, p.id] : ada.filter((x) => x !== p.id))) })}
                {petugas.data && !petugas.data.some((p) => p.peran === "survei") && <p className="text-sm text-muted-foreground">Belum ada akun tim survei. Tambahkan di modul Pengguna.</p>}</div></fieldset>
              return (
                <div key={i.k} className="space-y-2">
                  <Label htmlFor={id}>{i.label}</Label>
                  {i.tipe === "pilih" ? (
                    <Select value={String(v)} onValueChange={(x) => set(i.k, x)}><SelectTrigger id={id} className="h-11! w-full"><SelectValue /></SelectTrigger><SelectContent>{i.opsi!.map(([a, b]) => <SelectItem key={a} value={a}>{b}</SelectItem>)}</SelectContent></Select>
                  ) : i.tipe === "hex" ? (
                    <div className="flex gap-2"><input type="color" aria-label={`${i.label}, pemilih`} value={String(v)} onChange={(e) => set(i.k, e.target.value.toUpperCase())} className="h-11 w-14 cursor-pointer rounded-lg border bg-transparent p-1" />
                      <Input id={id} value={String(v)} pattern="#[0-9A-Fa-f]{6}" required onChange={(e) => set(i.k, e.target.value)} className="h-11" /></div>
                  ) : i.tipe === "angka" || i.tipe === "rupiah" ? (
                    <><Input id={id} type="number" min={0} step={1} inputMode="numeric" required value={v === undefined || Number.isNaN(v) ? "" : String(v)} onChange={(e) => set(i.k, e.target.valueAsNumber)} className="angka h-11" />
                      {i.tipe === "rupiah" && Number(v) > 0 && <p className="angka text-sm text-muted-foreground">{rupiah(Number(v))}</p>}</>
                  ) : i.tipe === "jam" ? <Input id={id} type="time" required value={jamPendek(v)} onChange={(e) => set(i.k, e.target.value)} className="h-11" />
                    : <Input id={id} value={String(v ?? "")} required={i.wajib} maxLength={200} onChange={(e) => set(i.k, e.target.value)} className="h-11" />}
                  {i.bantu && <p className="text-sm text-muted-foreground">{i.bantu}</p>}
                </div>
              )
            })}
          </div>
          {!baris && m.pasangkan && (
            <fieldset><legend className="mb-2 text-sm font-medium">{m.pasangkan.label}</legend><div className="flex flex-wrap gap-2">
              {pasangan.data?.map((p) => kotak(p.id, String(p.nama), terpilih.includes(p.id), (a) => setPilih(a ? [...terpilih, p.id] : terpilih.filter((x) => x !== p.id))))}
            </div><p className="mt-2 text-sm text-muted-foreground">Rinciannya bisa diatur lagi di modul Kombinasi.</p></fieldset>
          )}
          <DialogFooter><Button type="button" variant="outline" className="h-11" onClick={tutup}>Batal</Button><Button className="h-11" disabled={sibuk}>{sibuk ? "Menyimpan" : "Simpan"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
