import type { Aturan, Model } from "./tipe"

export type JendelaHitung = { lebar_cm: number; tinggi_cm: number; jumlah: number; tarif_per_meter: number }
export type Rincian = { baris: { harga_satuan: number; harga_baris: number }[]; total: number }

type ModulHarga = {
  default: (o: { module_or_path: string }) => Promise<unknown>
  hitung_harga: (j: JendelaHitung[], a: Aturan) => Rincian
  validasi_ukuran: (lebar_cm: number, tinggi_cm: number) => string | undefined
}
export type Lipatan = {
  jumlah: number; posisi: Float32Array; normal: Float32Array; uv: Float32Array; indeks: Uint32Array; free: () => void
}
export type ModulKain = {
  default: (o: { module_or_path: string }) => Promise<unknown>
  hitung_lipatan: (lebar_m: number, tinggi_m: number, jenis: Model, rapat: number) => Lipatan
  jumlah_lipatan: (lebar_m: number, jenis: Model) => number
}

// Berkas dilayani dari /public, di luar bundel, dan hanya diunduh saat pertama dipanggil.
const impor = (url: string) => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)

function sekali<T extends { default: (o: { module_or_path: string }) => Promise<unknown> }>(nama: string) {
  let janji: Promise<T> | null = null
  return () =>
    (janji ??= impor(`/wasm/${nama}.js`)
      .then(async (m: T) => { await m.default({ module_or_path: `/wasm/${nama}_bg.wasm` }); return m })
      .catch((e) => { janji = null; throw e }))
}

export const muatHarga = sekali<ModulHarga>("harga_wasm")
export const muatKain = sekali<ModulKain>("kain_sim")
