"use client"
import { useSyncExternalStore } from "react"
import type { Katalog } from "./tipe"
import type { JendelaHitung } from "./wasm"

/** Disimpan di perangkat pembeli; harga selalu dihitung ulang dari katalog terbaru. */
export type Item = { id: string; varian: number; lebar_cm: number; tinggi_cm: number; jumlah: number; ruangan: string }

const KUNCI = "emil-gorden:keranjang"
const KOSONG: Item[] = []
let isi: Item[] | null = null
const pendengar = new Set<() => void>()

function baca(): Item[] {
  if (isi) return isi
  try {
    const j = JSON.parse(localStorage.getItem(KUNCI) ?? "[]")
    isi = Array.isArray(j) ? j.filter((i) => typeof i?.varian === "number" && typeof i?.lebar_cm === "number") : []
  } catch { isi = [] }
  return isi!
}

function tulis(baru: Item[]) {
  isi = baru
  try { localStorage.setItem(KUNCI, JSON.stringify(baru)) } catch { /* mode privat: keranjang hidup selama tab terbuka */ }
  pendengar.forEach((f) => f())
}

function langganan(f: () => void) {
  pendengar.add(f)
  const lain = (e: StorageEvent) => { if (e.key === KUNCI) { isi = null; f() } }
  window.addEventListener("storage", lain)
  return () => { pendengar.delete(f); window.removeEventListener("storage", lain) }
}

export const useKeranjang = () => useSyncExternalStore(langganan, baca, () => KOSONG)

export const keranjang = {
  simpan(item: Omit<Item, "id">, id?: string) {
    const lama = baca()
    if (id && lama.some((i) => i.id === id)) tulis(lama.map((i) => (i.id === id ? { ...item, id } : i)))
    else tulis([...lama, { ...item, id: Math.random().toString(36).slice(2) }])
  },
  hapus: (id: string) => tulis(baca().filter((i) => i.id !== id)),
  kosongkan: () => tulis([]),
}

/** Melengkapi item dengan data katalog; `null` bila kombinasinya sudah dimatikan admin. */
export function uraikan(item: Item, k: Katalog) {
  const v = k.varian.find((v) => v[0] === item.varian)
  const jenis = v && k.jenis.find((j) => j.id === v[1])
  const motif = v && k.motif.find((m) => m.id === v[2])
  const warna = v && k.warna.find((w) => w.id === v[3])
  if (!jenis || !motif || !warna) return null
  const hitung: JendelaHitung = { lebar_cm: item.lebar_cm, tinggi_cm: item.tinggi_cm, jumlah: item.jumlah, tarif_per_meter: jenis.harga_per_meter }
  return { jenis, motif, warna, hitung }
}
