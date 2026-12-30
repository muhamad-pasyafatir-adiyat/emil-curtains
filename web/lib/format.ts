import type { Bahasa } from "./tipe"

/** Rupiah tanpa desimal, sama di kedua bahasa. */
export const rupiah = (n: number) => "Rp\u00a0" + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")

/** 240 → "2,4 m" (Indonesia) atau "2.4 m" (Inggris). */
export function meter(cm: number, lang: Bahasa = "id") {
  const s = (cm / 100).toFixed(2).replace(/0$/, "")
  return (lang === "id" ? s.replace(".", ",") : s) + "\u00a0m"
}

const ZONA = "Asia/Makassar"

/** Tanggal kalender (YYYY-MM-DD) atau waktu lengkap, ditulis "26 Desember 2026". */
export function tanggal(s: string, lang: Bahasa = "id", opsi?: Intl.DateTimeFormatOptions) {
  const kalender = s.length === 10
  return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    day: "numeric", month: "long", year: "numeric", timeZone: kalender ? "UTC" : ZONA, ...opsi,
  }).format(new Date(s))
}

export const waktu = (s: string) =>
  tanggal(s, "id", { month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).replace(" pukul", ",")

/** Tanggal hari ini di WITA, YYYY-MM-DD. */
export const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date())
export const jamSekarang = () =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: ZONA, hour: "2-digit", hourCycle: "h23" }).format(new Date()))

export const keISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Jam mulai yang ditawarkan, mis. 07:00 … 21:00. */
export function pilihanJam(buka: string, tutup: string) {
  const [a, b] = [buka, tutup].map((j) => Number(j.slice(0, 2)) + Number(j.slice(3, 5)) / 60)
  const jam: string[] = []
  for (let j = Math.ceil(a); j < b; j++) jam.push(`${String(j).padStart(2, "0")}:00`)
  return jam
}

export const telepon = (s: string) =>
  s.startsWith("62") ? "0" + s.slice(2).replace(/(\d{3})(\d{4})(\d+)/, "$1 $2 $3") : "+" + s
