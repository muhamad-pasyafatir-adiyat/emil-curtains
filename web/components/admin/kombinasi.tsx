"use client"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from "@/lib/klien"
import { Judul, Muat } from "./bagian"
import { simpan, useData } from "./data"

type Nama = { id: number; nama: string; kode_hex?: string; aktif: boolean }
type Varian = { pattern_id: number; color_id: number; aktif: boolean }

export function Kombinasi() {
  const jenis = useData<Nama[]>("/admin/types"), motif = useData<Nama[]>("/admin/patterns"), warna = useData<Nama[]>("/admin/colors")
  const [pilih, setPilih] = useState<number | null>(null)
  const id = pilih ?? jenis.data?.[0]?.id ?? null
  const varian = useData<Varian[]>(id ? `/admin/variants?type_id=${id}` : null)
  const [ubah, setUbah] = useState(new Map<string, boolean>())
  const [sibuk, setSibuk] = useState(false)
  const ada = useMemo(() => new Map(varian.data?.map((v) => [`${v.pattern_id}-${v.color_id}`, v.aktif])), [varian.data])
  const nilai = (k: string) => ubah.get(k) ?? ada.get(k) ?? false
  const set = (kunci: string[], v: boolean) => setUbah((l) => { const b = new Map(l); for (const k of kunci) if ((ada.get(k) ?? false) === v) b.delete(k); else b.set(k, v); return b })
  const siap = jenis.data && motif.data && warna.data && varian.data && !varian.memuat

  return (
    <>
      <Judul ket="Centang motif dan warna yang kainnya tersedia. Kombinasi yang tidak dicentang tidak muncul di halaman rancang.">Kombinasi</Judul>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2"><Label htmlFor="jenis">Jenis gorden</Label>
          <Select value={id ? String(id) : ""} disabled={ubah.size > 0} onValueChange={(v) => setPilih(Number(v))}><SelectTrigger id="jenis" className="h-11! w-64"><SelectValue /></SelectTrigger><SelectContent>{jenis.data?.map((j) => <SelectItem key={j.id} value={String(j.id)}>{j.nama}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex items-center gap-2">
          {ubah.size > 0 && <><span className="angka mr-2 text-sm">{ubah.size} perubahan belum disimpan</span><Button variant="outline" className="h-11" onClick={() => setUbah(new Map())}>Batalkan</Button></>}
          <Button className="h-11" disabled={!ubah.size || sibuk} onClick={async () => {
            setSibuk(true)
            const perubahan = [...ubah].map(([k, aktif]) => { const [p, c] = k.split("-").map(Number); return { pattern_id: p, color_id: c, aktif } })
            if (await simpan(() => api("/admin/variants", "PATCH", { type_id: id, perubahan }), "Kombinasi disimpan")) { setUbah(new Map()); varian.segarkan() }
            setSibuk(false)
          }}>Simpan</Button>
        </div>
      </div>
      {!siap ? <Muat galat={jenis.galat || motif.galat || warna.galat || varian.galat} segarkan={varian.segarkan} /> : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead><tr className="border-b"><th scope="col" className="sticky left-0 bg-background p-3 text-left">Motif</th>
              {warna.data!.map((w) => <th key={w.id} scope="col" className="p-2 align-bottom font-medium"><span className="mx-auto mb-1 block size-6 rounded-full ring-1 ring-black/15" style={{ background: w.kode_hex }} /><span className="block w-16 text-xs leading-tight">{w.nama}</span></th>)}</tr></thead>
            <tbody>{motif.data!.map((m) => {
              const kunci = warna.data!.map((w) => `${m.id}-${w.id}`), semua = kunci.every(nilai)
              return (
                <tr key={m.id} className="border-b last:border-0">
                  <th scope="row" className="sticky left-0 bg-background p-3 text-left font-semibold whitespace-nowrap">{m.nama}<button className="block py-1 text-xs font-normal underline underline-offset-2" onClick={() => set(kunci, !semua)}>{semua ? "Kosongkan baris" : "Pilih semua"}</button></th>
                  {warna.data!.map((w) => { const k = `${m.id}-${w.id}`; return <td key={k} className={ubah.has(k) ? "bg-muted text-center" : "text-center"}><label className="grid size-full min-h-11 cursor-pointer place-items-center"><span className="sr-only">{m.nama}, {w.nama}</span><input type="checkbox" checked={nilai(k)} onChange={(e) => set([k], e.target.checked)} className="size-5 accent-foreground" /></label></td> })}
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
    </>
  )
}
