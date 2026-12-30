import { meter, rupiah, tanggal } from "./format"
import { jalur, SITUS, WHATSAPP } from "./situs"
import type { RingkasanPesanan } from "./tipe"

/** Isi pesan WhatsApp mengikuti format di PRD, dalam bahasa yang dipakai pelanggan. */
export function pesanWhatsApp(p: RingkasanPesanan) {
  const en = p.bahasa === "en"
  const baris: string[] = [
    p.jendela.length
      ? en ? `Hello, I would like to order curtains. Order code: ${p.kode}` : `Halo, saya mau pesan gorden. Kode pesanan: ${p.kode}`
      : en ? `Hello, I would like a free survey. Code: ${p.kode}` : `Halo, saya mau minta survei gratis. Kode: ${p.kode}`,
    "",
  ]
  p.jendela.forEach((j, i) => {
    const jumlah = j.jumlah > 1 ? ` x ${j.jumlah} ${en ? "windows" : "jendela"}` : ""
    baris.push(
      en
        ? `${i + 1}. ${j.label_ruangan || "Window"} - ${j.jenis_en}, ${j.motif_en} pattern, ${j.warna_en}`
        : `${i + 1}. ${j.label_ruangan || "Jendela"} - ${j.jenis}, motif ${j.motif}, warna ${j.warna}`,
      `   ${meter(j.lebar_cm, p.bahasa)} x ${meter(j.tinggi_cm, p.bahasa)}${jumlah} - ${en ? "estimate" : "estimasi"} ${rupiah(j.harga_baris)}`,
    )
  })
  if (p.jendela.length) baris.push("", `${en ? "Estimated total" : "Estimasi total"}: ${rupiah(p.total_estimasi)}`)
  const survei = p.survei
    ? en ? `free survey requested, ${tanggal(p.survei.tanggal, "en")} ${p.survei.jam} WITA` : `minta survei gratis, ${tanggal(p.survei.tanggal)} pukul ${p.survei.jam.replace(":", ".")} WITA`
    : en ? "please send a quote" : "minta penawaran harga"
  baris.push(`${en ? "City" : "Kota"}: ${p.kota} - ${survei}`, `${en ? "Summary" : "Ringkasan"}: ${SITUS}${jalur(p.bahasa, `/pesanan/${p.kode}`)}`)
  return baris.join("\n").replaceAll("\u00a0", " ")
}

export const tautanWhatsApp = (teks?: string) =>
  `https://wa.me/${WHATSAPP}${teks ? `?text=${encodeURIComponent(teks)}` : ""}`
