import type { Bahasa } from "./tipe"

export const SITUS = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100").replace(/\/$/, "")
export const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP || "6285792487884"
export const WHATSAPP_TAMPIL = "0857 9248 7884"

/** Bahasa Indonesia tanpa awalan, Inggris dengan /en. */
export const jalur = (lang: Bahasa, p = "/") => (lang === "en" ? (p === "/" ? "/en" : `/en${p}`) : p)

export const alternatif = (lang: Bahasa, p = "/") => ({
  canonical: jalur(lang, p),
  languages: { id: jalur("id", p), en: jalur("en", p), "x-default": jalur("id", p) },
})
