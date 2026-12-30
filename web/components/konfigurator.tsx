"use client"
import { MinusIcon, PlusIcon } from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useId, useMemo, useState } from "react"
import { toast } from "sonner"
import { IsiKeranjang } from "@/components/isi-keranjang"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useHarga } from "@/hooks/use-harga"
import { meter, rupiah } from "@/lib/format"
import { keranjang, useKeranjang } from "@/lib/keranjang"
import { terang, ubinMotif } from "@/lib/motif"
import { jalur } from "@/lib/situs"
import { nama, teks } from "@/lib/teks"
import type { Bahasa, Katalog, Motif } from "@/lib/tipe"

// Three.js diminta begitu halaman ini dimuat, sejajar dengan komponen preview.
if (typeof window !== "undefined") import("@/components/pratinjau/adegan").catch(() => {})

const Pratinjau = dynamic(() => import("@/components/pratinjau/pratinjau").then((m) => m.Pratinjau), {
  ssr: false, loading: () => <Skeleton className="h-full w-full rounded-none" />,
})

const kartu = "relative flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left has-[[data-state=checked]]:border-foreground has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-foreground hover:bg-muted/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground"

function ContohMotif({ m, hex }: { m: Motif; hex: string }) {
  const id = useId(), gelap = terang(hex) < 0.2
  // eslint-disable-next-line @next/next/no-img-element
  if (m.peta_corak) return <img src={m.peta_corak} alt="" className="size-14 rounded-lg object-cover" />
  return (
    <svg viewBox="0 0 100 100" className="size-14 rounded-lg ring-1 ring-black/10" style={{ background: hex }} aria-hidden>
      <defs><pattern id={id} width="100" height="100" patternUnits="userSpaceOnUse"><g opacity={gelap ? 0.28 : 0.34} dangerouslySetInnerHTML={{ __html: ubinMotif(m.slug, gelap ? "#fff" : "#000") }} /></pattern></defs>
      <rect width="100" height="100" fill={`url(#${id})`} />
    </svg>
  )
}

function Ukuran({ label, nilai, ubah, min, maks, lang, salah, bantu }: {
  label: string; nilai: number; ubah: (n: number) => void; min: number; maks: number; lang: Bahasa; salah: boolean; bantu?: string
}) {
  const id = useId()
  const [ketik, setKetik] = useState<string | null>(null)
  const tampil = ketik ?? (nilai / 100).toFixed(2).replace(/0$/, "").replace(".", lang === "id" ? "," : ".")
  const m = (maks - 0) / 100
  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between gap-3">
        <Label htmlFor={id} className="text-base font-semibold">{label}</Label>
        <div className="flex items-center gap-1.5">
          <Input id={id} inputMode="decimal" value={tampil} aria-invalid={salah} aria-describedby={`${id}-b`} className="angka h-11 w-22 text-right text-lg font-semibold"
            onFocus={(e) => e.target.select()} onBlur={() => setKetik(null)}
            onChange={(e) => {
              setKetik(e.target.value)
              const n = Math.round(parseFloat(e.target.value.replace(",", ".")) * 100)
              if (Number.isFinite(n) && n > 0) ubah(n)
            }} />
          <span aria-hidden>m</span>
        </div>
      </div>
      <div className="relative pt-1">
        <Slider value={[Math.min(maks, Math.max(min, nilai))]} min={0} max={maks} step={5} onValueChange={([v]) => { setKetik(null); ubah(Math.max(min, v)) }}
          aria-label={label} aria-valuetext={meter(nilai, lang)} className="h-8 [&_[data-slot=slider-range]]:bg-foreground [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-white [&_[data-slot=slider-thumb]]:bg-merah [&_[data-slot=slider-thumb]]:shadow-md" />
        <div aria-hidden className="meteran mx-3 h-7" style={{ "--m": `${100 / m}%` } as React.CSSProperties}>
          <div className="relative h-full">
            {Array.from({ length: Math.floor(m) }, (_, i) => i + 1).filter((i) => m <= 6 || i % 2 === 0).map((i) => (
              <span key={i} className="angka absolute -bottom-1 -translate-x-[120%] text-xs font-bold text-merah-teks" style={{ left: `${(i / m) * 100}%` }}>{i}</span>
            ))}
          </div>
        </div>
      </div>
      <p id={`${id}-b`} className="text-sm text-muted-foreground empty:hidden">{bantu}</p>
    </div>
  )
}

export function Konfigurator({ lang, katalog: k }: { lang: Bahasa; katalog: Katalog }) {
  const t = teks[lang].rancang, tk = teks[lang].keranjang
  const cari = useSearchParams(), router = useRouter()
  const isi = useKeranjang()
  const { modul, gagal } = useHarga()

  const awal = useMemo(() => {
    const jenis = k.jenis.find((j) => j.slug === cari.get("jenis")) ?? k.jenis[0]
    const v = k.varian.filter((v) => v[1] === jenis?.id)
    // mulai dari warna yang terbaca di dinding abu, bukan putih
    const pilih = v.find((v) => v[3] === k.warna[2]?.id) ?? v[0]
    const l = Number(cari.get("lebar"))
    return { jenis: jenis?.id, motif: pilih?.[2], warna: pilih?.[3], lebar: l >= 50 && l <= 1200 ? l : 240 }
    // hanya untuk nilai awal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [pilih, setPilih] = useState({ jenis: awal.jenis, motif: awal.motif, warna: awal.warna })
  const [lebar, setLebar] = useState(awal.lebar)
  const [tinggi, setTinggi] = useState(260)
  const [jumlah, setJumlah] = useState(1)
  const [ruangan, setRuangan] = useState("")
  const [terbuka, setTerbuka] = useState(false)

  const ubahId = cari.get("ubah")
  const diubah = ubahId ? isi.find((i) => i.id === ubahId) : undefined
  const [dimuat, setDimuat] = useState<string | null>(null)
  useEffect(() => {
    if (!diubah || dimuat === diubah.id) return
    const v = k.varian.find((v) => v[0] === diubah.varian)
    if (v) setPilih({ jenis: v[1], motif: v[2], warna: v[3] })
    setLebar(diubah.lebar_cm); setTinggi(diubah.tinggi_cm); setJumlah(diubah.jumlah); setRuangan(diubah.ruangan); setDimuat(diubah.id)
  }, [diubah, dimuat, k])

  const jenis = k.jenis.find((j) => j.id === pilih.jenis)!
  const milik = useMemo(() => k.varian.filter((v) => v[1] === pilih.jenis), [k, pilih.jenis])
  const motifAda = new Set(milik.map((v) => v[2]))
  const warnaAda = new Set(milik.filter((v) => v[2] === pilih.motif).map((v) => v[3]))
  const motif = k.motif.find((m) => m.id === pilih.motif)!
  const warna = k.warna.find((w) => w.id === pilih.warna)!
  const varian = milik.find((v) => v[2] === pilih.motif && v[3] === pilih.warna)

  /** Bila kombinasi tidak ada, pindah ke pilihan terdekat dan beri tahu pembeli. */
  function ganti(baru: Partial<typeof pilih>) {
    const p = { ...pilih, ...baru }
    const v = k.varian.filter((v) => v[1] === p.jenis)
    const pas = v.find((v) => v[2] === p.motif && v[3] === p.warna)
      ?? v.find((v) => v[2] === p.motif) ?? v.find((v) => v[3] === p.warna) ?? v[0]
    if (pas[2] !== p.motif || pas[3] !== p.warna) toast.info(t.habis)
    setPilih({ jenis: p.jenis, motif: pas[2], warna: pas[3] })
  }

  const hasil = useMemo(() => {
    if (!modul) return null
    const salah = modul.validasi_ukuran(lebar, tinggi)
    if (salah) return { salah }
    try {
      return { total: modul.hitung_harga([{ lebar_cm: lebar, tinggi_cm: tinggi, jumlah, tarif_per_meter: jenis.harga_per_meter }], k.aturan).total }
    } catch { return { salah: "jumlah_di_luar_batas" } }
  }, [modul, lebar, tinggi, jumlah, jenis, k.aturan])

  function simpan() {
    if (!varian || !hasil?.total) return
    keranjang.simpan({ varian: varian[0], lebar_cm: lebar, tinggi_cm: tinggi, jumlah, ruangan: ruangan.trim() }, diubah?.id)
    toast.success(diubah ? tk.disimpan : tk.ditambah)
    if (diubah) router.push(jalur(lang, "/pesan"))
    else { setTerbuka(true); setRuangan(""); setJumlah(1) }
  }

  // ukuran di luar batas tidak diteruskan ke scene 3D
  const aman = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
  const Harga = (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <span className="block text-sm text-muted-foreground">{t.estimasi}{jumlah > 1 && ` × ${jumlah}`}</span>
        <output aria-live="polite" className="angka block min-h-8 text-2xl font-bold tracking-tight sm:text-3xl">
          {hasil?.total ? rupiah(hasil.total) : hasil?.salah || gagal ? "–" : <><Skeleton className="h-8 w-36" /><span className="sr-only">{t.menghitung}</span></>}
        </output>
      </div>
      <Button size="xl" variant="ajakan" disabled={!hasil?.total || !varian} onClick={simpan}>{diubah ? t.simpan : t.tambah}</Button>
    </div>
  )

  return (
    <div className="lg:grid lg:h-[calc(100svh-4rem)] lg:min-h-[36rem] lg:grid-cols-[minmax(0,1fr)_27rem] xl:grid-cols-[minmax(0,1fr)_30rem]">
      <div className="sticky top-0 z-20 h-[44svh] lg:relative lg:h-full">
        <Pratinjau lang={lang} jenis={jenis} motif={motif} warna={warna} lebar={aman(lebar, 50, 1200)} tinggi={aman(tinggi, 50, 500)} />
      </div>

      <div className="space-y-8 px-4 pt-6 pb-32 sm:px-6 lg:overflow-y-auto lg:pb-0">
        <h1 className="judul text-3xl">{t.judul}</h1>

        <Tabs defaultValue="jenis" className="gap-4">
          <TabsList className="grid h-12! w-full grid-cols-3 rounded-xl p-1">
            {([["jenis", t.jenis], ["motif", t.motif], ["warna", t.warna]] as const).map(([v, l]) => (
              <TabsTrigger key={v} value={v} className="rounded-lg text-base">{l}</TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="jenis">
            <RadioGroup value={String(pilih.jenis)} onValueChange={(v) => ganti({ jenis: Number(v) })} aria-label={t.jenis} className="grid gap-2">
              {k.jenis.map((j) => (
                <label key={j.id} className={kartu}>
                  <RadioGroupItem value={String(j.id)} />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{nama(j, lang)}</span>
                    <span className="block text-sm text-muted-foreground">{lang === "en" ? j.deskripsi_en : j.deskripsi}</span></span>
                  <span className="angka shrink-0 text-sm">{rupiah(j.harga_per_meter)}/m</span>
                </label>
              ))}
            </RadioGroup>
          </TabsContent>

          <TabsContent value="motif">
            <RadioGroup value={String(pilih.motif)} onValueChange={(v) => ganti({ motif: Number(v) })} aria-label={t.motif} className="grid grid-cols-2 gap-2">
              {k.motif.filter((m) => motifAda.has(m.id)).map((m) => (
                <label key={m.id} className={kartu}>
                  <RadioGroupItem value={String(m.id)} className="sr-only" /><ContohMotif m={m} hex={warna.kode_hex} />
                  <span className="text-sm leading-tight font-medium">{nama(m, lang)}</span>
                </label>
              ))}
            </RadioGroup>
          </TabsContent>

          <TabsContent value="warna" className="space-y-3">
            <RadioGroup value={String(pilih.warna)} onValueChange={(v) => ganti({ warna: Number(v) })} aria-label={t.warna} className="grid grid-cols-2 gap-2">
              {k.warna.filter((w) => warnaAda.has(w.id)).map((w) => (
                <label key={w.id} className={kartu}>
                  <RadioGroupItem value={String(w.id)} className="sr-only" />
                  <span className="size-9 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: w.kode_hex }} />
                  <span className="text-sm font-medium">{nama(w, lang)}</span>
                </label>
              ))}
            </RadioGroup>
            <p className="text-sm text-muted-foreground">{t.warnaLayar}</p>
          </TabsContent>
        </Tabs>

        <section className="space-y-6" aria-labelledby="ukuran">
          <h2 id="ukuran" className="text-xl font-bold tracking-tight">{t.ukuran}</h2>
          <Ukuran label={t.lebar} nilai={lebar} ubah={setLebar} min={50} maks={1200} lang={lang} salah={hasil?.salah === "lebar_di_luar_batas"} bantu={lebar < k.aturan.lebar_minimum_cm ? t.lebarMin : undefined} />
          <Ukuran label={t.tinggi} nilai={tinggi} ubah={setTinggi} min={50} maks={500} lang={lang} salah={hasil?.salah === "tinggi_di_luar_batas"} bantu={tinggi > k.aturan.tinggi_baku_cm ? t.tinggiNaik.replace("2,8", String(k.aturan.tinggi_baku_cm / 100).replace(".", ",")).replace("2.8", String(k.aturan.tinggi_baku_cm / 100)) : undefined} />
          {(hasil?.salah === "lebar_di_luar_batas" || hasil?.salah === "tinggi_di_luar_batas") && (
            <div role="alert" className="rounded-xl border-2 border-merah p-4 text-sm">
              <p>{t.luarBatas}</p>
              <Link href={jalur(lang, "/survei")} className="mt-2 inline-block font-semibold underline underline-offset-4">{t.mintaSurvei}</Link>
            </div>
          )}
          {gagal && <p role="alert" className="text-sm text-merah-teks">{t.gagalHarga}</p>}
          <div className="grid grid-cols-[auto_1fr] gap-4">
            <div className="space-y-2">
              <span id="jumlah" className="block text-sm font-medium">{t.jumlah}</span>
              <div role="group" aria-labelledby="jumlah" className="flex items-center">
                <Button variant="outline" size="icon-xl" aria-label={t.kurang} disabled={jumlah <= 1} onClick={() => setJumlah(jumlah - 1)}><MinusIcon /></Button>
                <output aria-live="polite" className="angka w-11 text-center text-lg font-semibold">{jumlah}</output>
                <Button variant="outline" size="icon-xl" aria-label={t.tambahi} disabled={jumlah >= 50} onClick={() => setJumlah(jumlah + 1)}><PlusIcon /></Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ruangan">{t.ruangan}</Label>
              <Input id="ruangan" value={ruangan} maxLength={60} placeholder={t.ruanganContoh} onChange={(e) => setRuangan(e.target.value)} className="h-11" />
            </div>
          </div>
        </section>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background px-4 py-3 lg:sticky lg:-mx-6 lg:px-6">
          {Harga}
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{t.final}</p>
        </div>
      </div>

      <Sheet open={terbuka} onOpenChange={setTerbuka}>
        <SheetContent aria-describedby={undefined} className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <SheetHeader><SheetTitle className="text-xl font-bold">{tk.judul}</SheetTitle></SheetHeader>
          <div className="space-y-5 px-4 pb-6">
            <IsiKeranjang lang={lang} katalog={k} />
            <div className="grid gap-2">
              <Button asChild size="xl" variant="ajakan"><Link href={jalur(lang, "/pesan")}>{tk.lanjut}</Link></Button>
              <Button size="xl" variant="outline" onClick={() => setTerbuka(false)}>{tk.lagi}</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
