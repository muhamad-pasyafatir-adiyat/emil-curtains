"use client"
import { MinusIcon, MoonIcon, PlusIcon, RotateCcwIcon, SunIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { IlustrasiGorden } from "@/components/ilustrasi-gorden"
import { Button } from "@/components/ui/button"
import { teks } from "@/lib/teks"
import type { Bahasa, Jenis, Motif, Warna } from "@/lib/tipe"
import type { Adegan, Konfig } from "./adegan"

/** Latar preview selalu terang, jadi tombolnya tidak ikut mode gelap. */
const TERANG = "border-black/15 bg-white text-black hover:bg-neutral-100 hover:text-black dark:border-black/15 dark:bg-white dark:hover:bg-neutral-100"

type Props = { lang: Bahasa; jenis: Jenis; motif: Motif; warna: Warna; lebar: number; tinggi: number }

const konfig = (p: Props): Konfig => ({
  model: p.jenis.model_3d, tembus: p.jenis.tembus_cahaya, vitrase: p.jenis.vitrase_termasuk && p.jenis.model_3d !== "vitrase",
  hex: p.warna.kode_hex, motif: p.motif, lebar: p.lebar / 100, tinggi: p.tinggi / 100,
})

export function Pratinjau(p: Props) {
  const t = teks[p.lang].rancang
  const kanvas = useRef<HTMLCanvasElement>(null)
  const adegan = useRef<Adegan | null>(null)
  const [keadaan, setKeadaan] = useState<"memuat" | "siap" | "statis">("memuat")
  const [buka, setBuka] = useState(false)
  const [malam, setMalam] = useState(false)
  const terkini = useRef(p)
  const jari = useRef(new Map<number, { x: number; y: number }>())

  useEffect(() => { terkini.current = p; adegan.current?.atur(konfig(p)) })

  useEffect(() => {
    let batal = false
    let a: Adegan | null = null
    const el = kanvas.current!
    const roda = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); a?.perbesar(Math.exp(-e.deltaY * 0.004)) } }
    el.addEventListener("wheel", roda, { passive: false })
    ;(async () => {
      try {
        const [{ Adegan }, sim] = await Promise.all([import("./adegan"), import("@/lib/wasm").then((m) => m.muatKain())])
        if (batal) return
        a = new Adegan(el, sim)
        await a.mulai(konfig(terkini.current))
        if (batal) return
        a.atur(konfig(terkini.current))
        adegan.current = a
        setKeadaan("siap")
      } catch (e) {
        console.warn("Preview 3D tidak tersedia:", e)
        if (!batal) setKeadaan("statis")
      }
    })()
    return () => { batal = true; el.removeEventListener("wheel", roda); a?.buang(); adegan.current = null }
  }, [])

  const gerak = (e: React.PointerEvent) => {
    const lama = jari.current.get(e.pointerId)
    if (!lama) return
    const kini = { x: e.clientX, y: e.clientY }
    if (jari.current.size === 2) {
      const lain = [...jari.current].find(([id]) => id !== e.pointerId)![1]
      const j = (q: { x: number; y: number }) => Math.hypot(q.x - lain.x, q.y - lain.y)
      adegan.current?.perbesar(j(kini) / Math.max(1, j(lama)))
    } else adegan.current?.putar(-(kini.x - lama.x) * 0.005, (kini.y - lama.y) * 0.004)
    jari.current.set(e.pointerId, kini)
  }
  const lepas = (e: React.PointerEvent) => { jari.current.delete(e.pointerId) }

  const tombol = (e: React.KeyboardEvent) => {
    const a = adegan.current
    const aksi: Record<string, () => void> = {
      ArrowLeft: () => a?.putar(-0.12, 0), ArrowRight: () => a?.putar(0.12, 0), ArrowUp: () => a?.putar(0, 0.07), ArrowDown: () => a?.putar(0, -0.07),
      "+": () => a?.perbesar(1.15), "=": () => a?.perbesar(1.15), "-": () => a?.perbesar(1 / 1.15), "0": () => a?.awal(),
    }
    if (aksi[e.key]) { e.preventDefault(); aksi[e.key]() }
  }

  const statis = keadaan === "statis"
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#e4e4e5]" data-pratinjau={keadaan}>
      {!statis && (
        <canvas ref={kanvas} tabIndex={0} role="img" aria-label={t.label3d} onKeyDown={tombol}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); jari.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }}
          onPointerMove={gerak} onPointerUp={lepas} onPointerCancel={lepas}
          className="absolute inset-0 h-full w-full cursor-grab touch-none -outline-offset-4 active:cursor-grabbing" />
      )}
      {keadaan !== "siap" && (
        <div className="absolute inset-0 grid place-items-center bg-[#e4e4e5] p-4 text-black">
          <IlustrasiGorden id="statis" model={p.jenis.model_3d} hex={p.warna.kode_hex} motif={p.motif.slug} corak={p.motif.peta_corak} vitrase={p.jenis.vitrase_termasuk} className="h-full max-h-[34rem] min-h-0 w-full" />
          <p role="status" className="absolute bottom-3 rounded-lg bg-white px-3 py-1.5 text-center text-sm">{statis ? t.statis : t.memuat}</p>
        </div>
      )}
      {keadaan === "siap" && (
        <>
          <div className="absolute inset-x-3 bottom-3 flex items-center gap-1.5">
            <Button className="h-11 rounded-xl bg-black px-4 text-white hover:bg-neutral-800" onClick={() => { setBuka(!buka); adegan.current?.buka(!buka) }}>{buka ? t.tutup : t.buka}</Button>
            <Button variant="outline" className={`h-11 rounded-xl px-3 sm:px-4 ${TERANG}`} role="switch" aria-checked={malam} aria-label={t.malam} onClick={() => { setMalam(!malam); adegan.current?.malam(!malam) }}>
              {malam ? <MoonIcon /> : <SunIcon />}<span className="max-sm:hidden">{malam ? t.malam : t.siang}</span>
            </Button>
            <span className="ml-auto hidden rounded-lg bg-white/80 px-2.5 py-1 text-sm text-black xl:block">{t.petunjuk}</span>
            <div className="flex gap-1.5 max-xl:ml-auto">
              <Button size="icon-xl" variant="outline" className={TERANG} aria-label={t.perkecil} onClick={() => adegan.current?.perbesar(0.8)}><MinusIcon /></Button>
              <Button size="icon-xl" variant="outline" className={TERANG} aria-label={t.perbesar} onClick={() => adegan.current?.perbesar(1.25)}><PlusIcon /></Button>
              <Button size="icon-xl" variant="outline" className={TERANG} aria-label={t.awal} onClick={() => adegan.current?.awal()}><RotateCcwIcon /></Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
