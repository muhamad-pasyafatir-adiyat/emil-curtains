export type Bahasa = "id" | "en"

export type Model =
  | "polos" | "vitrase" | "smokring" | "kupu_kupu" | "roman" | "roller" | "vertical" | "zebra" | "wooden"

export type Jenis = {
  id: number; nama: string; nama_en: string; slug: string
  deskripsi: string; deskripsi_en: string; cocok_untuk: string; cocok_untuk_en: string
  harga_per_meter: number; vitrase_termasuk: boolean; model_3d: Model; tembus_cahaya: number
}
export type ModeUlang = "ubin" | "lebar" | "tinggi" | "penuh"
export type Motif = {
  id: number; nama: string; nama_en: string; slug: string
  peta_corak: string | null; peta_normal: string | null; ukuran_ulang_cm: number; mode_ulang: ModeUlang
}
export type Warna = { id: number; nama: string; nama_en: string; kode_hex: string; kelompok: string }
export type Aturan = { tinggi_baku_cm: number; lebar_minimum_cm: number; pembulatan: number; biaya_tambahan: number }
export type Katalog = {
  jenis: Jenis[]; motif: Motif[]; warna: Warna[]
  /** [id, type_id, pattern_id, color_id] */
  varian: [number, number, number, number][]
  aturan: Aturan
}
export type Area = { id: number; kota: string; provinsi: string; jam_buka: string; jam_tutup: string }

export type StatusPesanan =
  | "baru" | "dihubungi" | "survei_dijadwalkan" | "sudah_diukur" | "produksi" | "pemasangan" | "selesai" | "batal"

export type JendelaPesanan = {
  label_ruangan: string; lebar_cm: number; tinggi_cm: number; jumlah: number; harga_baris: number
  jenis: string; jenis_en: string; model_3d: Model; motif: string; motif_en: string; motif_slug: string
  peta_corak: string | null; warna: string; warna_en: string; kode_hex: string
}
export type RingkasanPesanan = {
  kode: string; nama: string; kota: string; status: StatusPesanan; total_estimasi: number; bahasa: Bahasa
  sumber: "konfigurator" | "survei"; dibuat_pada: string
  survei: { tanggal: string; jam: string; status: string } | null
  jendela: JendelaPesanan[]
}
