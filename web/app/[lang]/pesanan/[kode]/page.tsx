import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { IlustrasiGorden } from "@/components/ilustrasi-gorden"
import { Button } from "@/components/ui/button"
import { ambilPesanan } from "@/lib/api-server"
import { meter, rupiah, tanggal } from "@/lib/format"
import { pesanWhatsApp, tautanWhatsApp } from "@/lib/pesan-wa"
import { teks } from "@/lib/teks"
import type { Bahasa, StatusPesanan } from "@/lib/tipe"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
type P = { params: Promise<{ lang: Bahasa; kode: string }>; searchParams: Promise<{ baru?: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, kode } = await params
  return { title: teks[lang].ringkasan.judul.replace("{kode}", decodeURIComponent(kode).slice(0, 20)), robots: { index: false } }
}

const ALUR: StatusPesanan[] = ["baru", "dihubungi", "survei_dijadwalkan", "sudah_diukur", "produksi", "pemasangan", "selesai"]

export default async function HalamanPesanan({ params, searchParams }: P) {
  const { lang, kode } = await params
  const ip = (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() ?? null
  const p = await ambilPesanan(decodeURIComponent(kode), ip)
  if (!p) notFound()
  const t = teks[lang].ringkasan, status = teks[lang].status
  const baru = (await searchParams).baru === "1"
  const posisi = ALUR.indexOf(p.status)
  const alur = p.survei ? ALUR : ALUR.filter((s) => s !== "survei_dijadwalkan" || p.status === s)
  const en = lang === "en"
  return (
    <div className="wadah max-w-4xl pt-8">
      <h1 className="judul angka text-3xl sm:text-5xl">{t.judul.replace("{kode}", p.kode)}</h1>
      <p className="mt-3 text-muted-foreground">{t.dibuat} {tanggal(p.dibuat_pada, lang)}, {p.kota}</p>
      {p.status === "baru" && (
        <div className="mt-8 space-y-4 rounded-xl bg-muted p-6">
          {baru && <p className="text-lg">{p.jendela.length ? t.tersimpan : t.tersimpanSurvei}</p>}
          <Button asChild size="xl" variant="ajakan"><a href={tautanWhatsApp(pesanWhatsApp(p))} target="_blank" rel="noopener">{t.wa}</a></Button>
        </div>
      )}
      {p.survei && p.survei.status !== "batal" && (
        <p className="mt-8 text-lg"><strong>{t.survei}</strong> {tanggal(p.survei.tanggal, lang)}, {p.survei.jam.replace(":", ".")} WITA ({(p.survei.status === "diminta" ? t.diminta : p.survei.status === "selesai" ? t.selesai : t.dijadwalkan).toLowerCase()})</p>
      )}
      {p.jendela.length > 0 && (
        <>
          <ul className="mt-8 divide-y border-y">
            {p.jendela.map((j, i) => (
              <li key={i} className="flex items-center gap-5 py-5">
                <div className="w-20 shrink-0 bg-dinding p-2"><IlustrasiGorden id={`p${i}`} model={j.model_3d} hex={j.kode_hex} motif={j.motif_slug} corak={j.peta_corak} /></div>
                <div className="min-w-0 flex-1"><p className="text-lg font-semibold break-words">{j.label_ruangan || (en ? j.jenis_en : j.jenis)}</p>
                  <p className="text-sm text-muted-foreground">{en ? `${j.jenis_en}, ${j.motif_en}, ${j.warna_en}` : `${j.jenis}, ${j.motif}, ${j.warna}`}</p>
                  <p className="angka text-sm text-muted-foreground">{meter(j.lebar_cm, lang)} × {meter(j.tinggi_cm, lang)}{j.jumlah > 1 && `, ${j.jumlah} ${teks[lang].keranjang.jendela}`}</p></div>
                <span className="angka font-semibold">{rupiah(j.harga_baris)}</span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between pt-5"><span>{t.total}</span><span className="angka text-3xl font-bold tracking-tight">{rupiah(p.total_estimasi)}</span></p>
          <p className="mt-1 text-sm text-muted-foreground">{teks[lang].rancang.final}</p>
        </>
      )}
      <section className="mt-12">
        <h2 className="text-xl font-bold tracking-tight">{t.status}</h2>
        {p.status === "batal" ? <p className="mt-3">{t.batal}</p> : (
          <ol className="mt-4 space-y-2">
            {alur.map((s) => {
              const i = ALUR.indexOf(s)
              return <li key={s} aria-current={i === posisi ? "step" : undefined} className={cn("flex items-center gap-3", i > posisi && "text-muted-foreground", i === posisi && "font-bold")}>
                <span className={cn("size-3 rounded-full border-2", i < posisi && "border-foreground bg-foreground", i === posisi && "border-merah bg-merah")} />{status[s]}</li>
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
