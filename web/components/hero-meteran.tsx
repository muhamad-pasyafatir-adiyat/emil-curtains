"use client"
import Link from "next/link"
import { useId, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Lekuk, lipatanSvg } from "@/components/ilustrasi-gorden"
import { useHarga } from "@/hooks/use-harga"
import { meter, rupiah } from "@/lib/format"
import { jalur } from "@/lib/situs"
import { nama, teks } from "@/lib/teks"
import type { Aturan, Bahasa, Jenis } from "@/lib/tipe"

const MAKS = 600, MIN = 50, T = 270
const jarak = (m: Jenis["model_3d"]) => (m === "smokring" ? 19 : m === "kupu_kupu" ? 11 : m === "vitrase" ? 8 : 14)

/**
 * Tepi gorden adalah gagang meterannya: menggeser angka berarti menarik kain.
 * Bidang gambar 600 cm × 270 cm, jadi satu satuan SVG sama dengan satu sentimeter.
 */
export function HeroMeteran({ lang, pilihan, aturan }: { lang: Bahasa; pilihan: { jenis: Jenis; hex: string }[]; aturan: Aturan }) {
  const t = teks[lang].beranda
  const id = useId().replace(/[^a-z0-9]/gi, "")
  const [lebar, setLebar] = useState(240)
  const [ke, setKe] = useState(0)
  const { jenis, hex } = pilihan[ke]
  const { modul } = useHarga()

  // sebelum WASM siap harga dikosongkan, bukan ditebak dengan rumus kedua di JavaScript
  const harga = useMemo(() => {
    try {
      return modul?.hitung_harga([{ lebar_cm: lebar, tinggi_cm: 260, jumlah: 1, tarif_per_meter: jenis.harga_per_meter }], aturan).total
    } catch { return undefined }
  }, [modul, lebar, jenis, aturan])

  const n = Math.max(3, Math.round(lebar / jarak(jenis.model_3d)))
  const kain = lipatanSvg(0, lebar, 0, 262, n)
  const persen = `${(lebar / MAKS) * 100}%`

  return (
    <section>
      <div className="relative border-t-[10px] border-rel bg-dinding">
        <svg viewBox={`0 0 ${MAKS} ${T}`} preserveAspectRatio="none" aria-hidden className="block h-[clamp(200px,40svh,460px)] w-full overflow-visible">
          <defs>
            <Lekuk id={`${id}-l`} x0={0} w={lebar / n} hex={hex} />
            <linearGradient id={`${id}-langit`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#cfdde8" /><stop offset="1" stopColor="#f7fafc" /></linearGradient>
          </defs>
          {[14, 162, 310, 458].map((x) => (
            <g key={x}><rect x={x} y="12" width="128" height="238" fill="#fff" /><rect x={x + 4} y="19" width="120" height="224" fill={`url(#${id}-langit)`} /><rect x={x + 62} y="19" width="4" height="224" fill="#fff" /></g>
          ))}
          <g opacity={jenis.model_3d === "vitrase" ? 0.7 : 1}>
            <path d={kain} fill={hex} className="transition-[fill] duration-300" /><path d={kain} fill={`url(#${id}-l)`} />
          </g>
        </svg>

        <div className="relative h-16 bg-background">
          <div className="meteran absolute inset-0 border-b" style={{ "--m": `${100 / 6}%` } as React.CSSProperties} aria-hidden>
            {[1, 2, 3, 4, 5].map((m) => (
              <span key={m} className="angka absolute bottom-1 ml-1.5 text-lg font-bold text-merah-teks" style={{ left: `${(m / 6) * 100}%` }}>{m}</span>
            ))}
          </div>
          <div aria-hidden className="pointer-events-none absolute -top-[min(6rem,18vw)] bottom-0 w-0" style={{ left: persen }}>
            <span className="absolute inset-y-0 -left-px w-[3px] bg-merah" />
            <span className="absolute bottom-3 left-0 grid h-10 -translate-x-1/2 place-items-center rounded-lg bg-merah px-3 font-bold whitespace-nowrap text-white angka">{meter(lebar, lang)}</span>
          </div>
          <input
            type="range" min={0} max={MAKS} step={5} value={lebar} aria-label={t.lebar} aria-valuetext={meter(lebar, lang)}
            onChange={(e) => setLebar(Math.max(MIN, Number(e.target.value)))}
            className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y appearance-none bg-transparent opacity-0"
          />
          <span className="pointer-events-none absolute inset-0 [input:focus-visible~&]:outline-2 [input:focus-visible~&]:-outline-offset-2 [input:focus-visible~&]:outline-foreground" />
        </div>
      </div>

      <div className="wadah grid gap-6 py-6 md:grid-cols-[1fr_auto] md:items-center">
        <fieldset>
          <legend className="sr-only">{t.pilihJenis}</legend>
          <div className="flex flex-wrap gap-2">
            {pilihan.map((p, i) => (
              <label key={p.jenis.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-sm has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground">
                <input type="radio" name="jenis-hero" checked={ke === i} onChange={() => setKe(i)} className="sr-only" />
                <span className="size-4 rounded-full ring-1 ring-black/20" style={{ background: p.hex }} />{nama(p.jenis, lang)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 md:justify-end">
          <p aria-live="polite">
            <span className="block text-sm text-muted-foreground">{t.estimasi} {t.tinggi}</span>
            <output className="angka block min-h-10 text-3xl font-bold tracking-tight">{harga ? rupiah(harga) : "\u00a0"}</output>
          </p>
          <Button asChild size="xl" variant="ajakan"><Link href={jalur(lang, `/rancang?jenis=${jenis.slug}&lebar=${lebar}`)}>{t.rancang}</Link></Button>
        </div>
      </div>
    </section>
  )
}
