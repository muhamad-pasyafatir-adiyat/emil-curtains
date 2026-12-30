import "server-only"
import type { Area, Katalog, RingkasanPesanan } from "./tipe"

export const API = process.env.API_URL || "http://localhost:8180"
export const TAG_KATALOG = "katalog"

async function ambil<T>(jalur: string, opsi: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}/api/v1${jalur}`, opsi)
  if (!r.ok) throw new Error(`API ${jalur}: ${r.status}`)
  return r.json()
}

const simpan = { next: { revalidate: 300, tags: [TAG_KATALOG] } }

export const ambilKatalog = () => ambil<Katalog>("/catalog", simpan)
export const ambilArea = () => ambil<Area[]>("/areas", simpan)

export async function ambilPesanan(kode: string, ip: string | null): Promise<RingkasanPesanan | null> {
  const r = await fetch(`${API}/api/v1/orders/${encodeURIComponent(kode)}`, {
    cache: "no-store", headers: ip ? { "x-forwarded-for": ip } : {},
  })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`API pesanan: ${r.status}`)
  return r.json()
}
