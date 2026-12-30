"use client"
import { zodResolver } from "@hookform/resolvers/zod"
import { enGB, id as idLokal } from "date-fns/locale"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { hariIni, jamSekarang, keISO, pilihanJam, rupiah } from "@/lib/format"
import { keranjang } from "@/lib/keranjang"
import { api, buktiRobot, GalatApi } from "@/lib/klien"
import { pesanWhatsApp, tautanWhatsApp } from "@/lib/pesan-wa"
import { jalur } from "@/lib/situs"
import { pesanGalat, teks } from "@/lib/teks"
import type { Area, Bahasa, Katalog, RingkasanPesanan } from "@/lib/tipe"
import { IsiKeranjang, useTotal } from "./isi-keranjang"

const LAIN = "lain"

function skema(lang: Bahasa, survei: boolean) {
  const g = teks[lang].galat
  return z.object({
    nama: z.string().trim().min(2, g.nama).max(80, g.nama),
    telepon: z.string().trim().regex(/^\+?[\d\s().-]{9,22}$/, g.telepon),
    area: z.string().min(1, g.kota),
    kotaLain: z.string().trim().max(80),
    alamat: z.string().trim().max(400),
    catatan: z.string().trim().max(1000),
    survei: z.boolean(),
    tanggal: z.string(),
    jam: z.string(),
  }).superRefine((d, c) => {
    const salah = (path: string, message: string) => c.addIssue({ code: "custom", path: [path], message })
    if (d.area === LAIN) { if (!survei && d.kotaLain.length < 2) salah("kotaLain", g.kota); return }
    if (!survei && !d.survei) return
    if (d.alamat.length < 5) salah("alamat", g.alamat)
    if (!d.tanggal) salah("tanggal", g.tanggal)
    if (!d.jam) salah("jam", g.jam)
  })
}
type Isian = z.infer<ReturnType<typeof skema>>

/** `pesanan`: mengirim isi keranjang. `survei`: hanya meminta kunjungan ukur. */
export function FormPesanan({ lang, area, katalog, mode }: { lang: Bahasa; area: Area[]; katalog?: Katalog; mode: "pesanan" | "survei" }) {
  return katalog ? <Pesanan lang={lang} area={area} katalog={katalog} /> : <Form lang={lang} area={area} mode={mode} />
}

function Pesanan({ lang, area, katalog }: { lang: Bahasa; area: Area[]; katalog: Katalog }) {
  const { isi, total } = useTotal(katalog)
  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_25rem] lg:items-start">
      {isi.length > 0 && <Form lang={lang} area={area} mode="pesanan" total={total}
        jendela={isi.map((i) => ({ variant_id: i.varian, lebar_cm: i.lebar_cm, tinggi_cm: i.tinggi_cm, jumlah: i.jumlah, label_ruangan: i.ruangan }))} />}
      <aside className="max-lg:order-first lg:sticky lg:top-6">
        <h2 className="mb-3 text-xl font-bold tracking-tight">{teks[lang].keranjang.judul}</h2>
        <IsiKeranjang lang={lang} katalog={katalog} />
        {isi.length > 0 && <Button asChild variant="outline" size="xl" className="mt-4 w-full"><Link href={jalur(lang, "/rancang")}>{teks[lang].keranjang.lagi}</Link></Button>}
      </aside>
    </div>
  )
}

function Form({ lang, area, mode, total = null, jendela }: {
  lang: Bahasa; area: Area[]; mode: "pesanan" | "survei"; total?: number | null; jendela?: unknown[]
}) {
  const t = teks[lang].pesan, ts = teks[lang].survei
  const saja = mode === "survei"
  const router = useRouter()
  const [galat, setGalat] = useState("")
  const s = useMemo(() => skema(lang, saja), [lang, saja])
  const f = useForm<Isian>({
    resolver: zodResolver(s),
    defaultValues: { nama: "", telepon: "", area: "", kotaLain: "", alamat: "", catatan: "", survei: true, tanggal: "", jam: "" },
  })
  const { errors, isSubmitting } = f.formState
  const [idArea, mauSurvei, tgl] = f.watch(["area", "survei", "tanggal"])
  const terpilih = area.find((a) => String(a.id) === idArea)
  const denganSurvei = !!terpilih && (saja || mauSurvei)
  const jam = terpilih ? pilihanJam(terpilih.jam_buka, terpilih.jam_tutup).filter((j) => tgl !== hariIni() || Number(j.slice(0, 2)) > jamSekarang()) : []

  async function kirim(d: Isian) {
    setGalat("")
    const kota = terpilih?.kota ?? d.kotaLain
    const pelanggan = { nama: d.nama, telepon: d.telepon, kota, alamat: d.alamat, catatan: d.catatan, bahasa: lang }
    const survei = denganSurvei ? { area_id: terpilih!.id, tanggal: d.tanggal, jam: d.jam } : null
    try {
      const anti_robot = await buktiRobot()
      const { kode } = saja
        ? await api<{ kode: string }>("/surveys", "POST", { pelanggan, survei, anti_robot })
        : await api<{ kode: string }>("/orders", "POST", { pelanggan, survei, anti_robot, jendela, total_layar: total })
      // tersimpan dulu, baru WhatsApp; bila peramban memblokir jendela baru, tombolnya ada di halaman ringkasan
      const tujuan = jalur(lang, `/pesanan/${kode}?baru=1`)
      try {
        const p = await api<RingkasanPesanan>(`/orders/${kode}`)
        window.open(tautanWhatsApp(pesanWhatsApp(p)), "_blank", "noopener")
      } catch { /* pesanan sudah aman */ }
      router.push(tujuan)
      if (!saja) setTimeout(keranjang.kosongkan, 1500)
    } catch (e) {
      const g = e as GalatApi
      if (g.kode === "harga_berubah") { setGalat(t.hargaBerubah.replace("{total}", rupiah(g.data?.total ?? 0))); router.refresh() }
      else setGalat(pesanGalat(g.kode, lang))
    }
  }

  const isian = (n: "nama" | "telepon" | "kotaLain", label: string, p: React.ComponentProps<"input"> = {}) => (
    <Field data-invalid={!!errors[n]}>
      <FieldLabel htmlFor={n}>{label}</FieldLabel>
      <Input id={n} className="h-12 text-base" aria-invalid={!!errors[n]} aria-describedby={`${n}-g`} {...p} {...f.register(n)} />
      <FieldError id={`${n}-g`} errors={[errors[n]]} />
    </Field>
  )

  return (
    <form noValidate onSubmit={f.handleSubmit(kirim)} className="max-w-2xl space-y-8">
      <Field>
        <h2 className="text-xl font-bold tracking-tight">{t.kota}</h2>
        <Controller control={f.control} name="area" render={({ field }) => (
          <RadioGroup value={field.value} onValueChange={field.onChange} aria-label={t.kota} className="grid gap-2 sm:grid-cols-2">
            {[...area.map((a) => ({ id: String(a.id), kota: a.kota, ket: a.provinsi })), { id: LAIN, kota: t.kotaLain, ket: "" }].map((a) => (
              <label key={a.id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 has-[[data-state=checked]]:border-foreground has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-foreground">
                <RadioGroupItem value={a.id} /><span><span className="block font-semibold">{a.kota}</span><span className="block text-sm text-muted-foreground empty:hidden">{a.ket}</span></span>
              </label>
            ))}
          </RadioGroup>
        )} />
        <FieldError errors={[errors.area]} />
      </Field>

      {idArea === LAIN && (
        <div className="space-y-3 rounded-xl bg-muted p-5">
          <p>{saja ? ts.tidak : t.luarArea}</p>
          <Link href={jalur(lang, "/panduan-ukur")} className="inline-block font-semibold underline underline-offset-4">{t.panduan}</Link>
        </div>
      )}
      {saja && idArea === LAIN && <Button asChild size="xl" variant="ajakan"><Link href={jalur(lang, "/rancang")}>{ts.penawaran}</Link></Button>}
      {saja && terpilih && <p className="rounded-xl bg-muted p-5">{ts.ada.replace("{kota}", terpilih.kota)}</p>}

      {(saja ? !!terpilih : true) && (
        <>
          {!saja && idArea === LAIN && isian("kotaLain", t.namaKota, { autoComplete: "address-level2" })}
          <fieldset className="space-y-5">
            <legend className="mb-4 text-xl font-bold tracking-tight">{t.data}</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              {isian("nama", t.nama, { autoComplete: "name" })}
              {isian("telepon", t.telepon, { type: "tel", autoComplete: "tel", placeholder: "0857 9248 7884" })}
            </div>
            {!saja && terpilih && (
              <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 font-medium">
                {t.surveiMau}
                <Controller control={f.control} name="survei" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />
              </label>
            )}
            <Field data-invalid={!!errors.alamat}>
              <FieldLabel htmlFor="alamat">{t.alamat}</FieldLabel>
              <Textarea id="alamat" rows={2} autoComplete="street-address" className="text-base" aria-invalid={!!errors.alamat} aria-describedby="alamat-g" {...f.register("alamat")} />
              <FieldError id="alamat-g" errors={[errors.alamat]} />
            </Field>
          </fieldset>

          {denganSurvei && (
            <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
              <Controller control={f.control} name="tanggal" render={({ field }) => (
                <Field data-invalid={!!errors.tanggal}>
                  <FieldLabel asChild><span>{t.tanggal}</span></FieldLabel>
                  <Calendar mode="single" lang={lang} locale={lang === "id" ? idLokal : enGB} className="rounded-xl border [--cell-size:--spacing(10)]"
                    selected={field.value ? new Date(`${field.value}T00:00`) : undefined}
                    onSelect={(d) => { field.onChange(d ? keISO(d) : ""); f.setValue("jam", "") }}
                    disabled={{ before: new Date(`${hariIni()}T00:00`), after: new Date(Date.now() + 89 * 864e5) }} />
                  <FieldError errors={[errors.tanggal]} />
                </Field>
              )} />
              <Controller control={f.control} name="jam" render={({ field }) => (
                <Field data-invalid={!!errors.jam} className="self-start">
                  <FieldLabel htmlFor="jam">{t.jam}</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="jam" className="h-12! w-full text-base" aria-invalid={!!errors.jam}><SelectValue placeholder={t.pilihJam} /></SelectTrigger>
                    <SelectContent>{jam.map((j) => <SelectItem key={j} value={j}>{j.replace(":", ".")}</SelectItem>)}</SelectContent>
                  </Select>
                  <FieldError errors={[errors.jam]} />
                </Field>
              )} />
            </div>
          )}

          <Field>
            <FieldLabel htmlFor="catatan">{t.catatan}</FieldLabel>
            <Textarea id="catatan" rows={2} className="text-base" {...f.register("catatan")} />
          </Field>

          <div className="space-y-3">
            {galat && <p role="alert" className="rounded-xl border-2 border-merah p-4">{galat}</p>}
            <Button type="submit" size="xl" variant="ajakan" className="w-full sm:w-auto" disabled={isSubmitting || (!saja && total === null)}>
              {isSubmitting ? (saja ? ts.mengirim : t.mengirim) : saja ? ts.kirim : t.kirim}
            </Button>
            <p className="text-sm text-muted-foreground">{t.tanpaBayar}</p>
          </div>
        </>
      )}
    </form>
  )
}
