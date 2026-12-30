// Membandingkan harga dari modul WASM (yang dipakai browser) dengan jawaban API untuk 50 kasus.
// Jalankan setelah `docker compose up`: node scripts/uji-harga.mjs [alamat API]
import { readFile } from "node:fs/promises"
import * as harga from "../web/public/wasm/harga_wasm.js"

const API = (process.argv[2] ?? "http://localhost:8180") + "/api/v1"
await harga.default({ module_or_path: await readFile(new URL("../web/public/wasm/harga_wasm_bg.wasm", import.meta.url)) })
const { jenis, aturan } = await (await fetch(`${API}/catalog`)).json()

// batas-batas penting dulu, sisanya acak dengan benih tetap supaya bisa diulang
const ukuran = [[50, 50], [99, 280], [100, 280], [101, 281], [1200, 500], [240, 260], [300, 340], [200, 280], [180, 260], [333, 333]]
let benih = 2612
const acak = (a, b) => a + ((benih = (benih * 48271) % 2147483647) % (b - a + 1))
while (ukuran.length < 50) ukuran.push([acak(50, 1200), acak(50, 500)])
const kasus = ukuran.map(([lebar_cm, tinggi_cm], i) => ({ lebar_cm, tinggi_cm, jumlah: 1 + (i % 4), j: jenis[i % jenis.length] }))

let beda = 0
for (let i = 0; i < 50; i += 10) {
  const bagian = kasus.slice(i, i + 10)
  const wasm = harga.hitung_harga(bagian.map(({ j, ...k }) => ({ ...k, tarif_per_meter: j.harga_per_meter })), aturan)
  const r = await fetch(`${API}/quote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jendela: bagian.map(({ j, ...k }) => ({ ...k, type_id: j.id })) }) })
  if (!r.ok) throw new Error(`API menjawab ${r.status}: ${await r.text()}`)
  const api = await r.json()
  bagian.forEach((k, n) => {
    if (wasm.baris[n].harga_baris !== api.baris[n].harga_baris) { beda++; console.error("BEDA", k.j.nama, k.lebar_cm, k.tinggi_cm, k.jumlah, wasm.baris[n], api.baris[n]) }
  })
  if (wasm.total !== api.total) beda++
}
console.log(beda ? `${beda} perbedaan ditemukan` : "50 kasus sama persis di WASM dan API")
process.exit(beda ? 1 : 0)
