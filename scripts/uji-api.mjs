// Uji alur lengkap API: pesanan, survei, peran, status, unggahan.
// Menulis data, jadi jalankan hanya terhadap basis data uji, bukan data toko.
// OWNER_EMAIL=… OWNER_PASSWORD=… node scripts/uji-api.mjs [alamat API]
import assert from "node:assert/strict"
import { createHash } from "node:crypto"

const API = (process.argv[2] ?? "http://localhost:8180") + "/api/v1"
let ip = 10
const jaringan = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` // beda tiap sesi supaya pembatas laju tidak terbawa
async function p(metode, jalur, isi, token) {
  const r = await fetch(API + jalur, {
    method: metode, body: isi && JSON.stringify(isi),
    headers: { "content-type": "application/json", "x-forwarded-for": `${jaringan}.${ip}`, ...(token && { authorization: `Bearer ${token}` }) },
  })
  const t = await r.text()
  return { s: r.status, d: t ? JSON.parse(t) : null }
}
async function bukti() {
  const { d } = await p("GET", "/anti-robot")
  for (let n = 0; ; n++) {
    if (createHash("sha256").update(`${d.tantangan}:${n}`).digest().readUInt32BE() >>> (32 - d.bit_nol) === 0) return { tantangan: d.tantangan, jawaban: String(n) }
  }
}
async function uji(nama, f) { ip++; try { await f(); console.log("ok   ", nama) } catch (e) { console.log("GAGAL", nama, "\n", e.message); process.exitCode = 1 } }

const besok = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10)
const { d: k } = await p("GET", "/catalog")
const v = (slug) => k.varian.find((x) => x[1] === k.jenis.find((j) => j.slug === slug).id)
const pelanggan = { nama: "Rani Uji Coba", telepon: "0812 3456 7890", kota: "Makassar", alamat: "Jl. Uji 1", bahasa: "id" }
const jendela = [{ variant_id: v("blackout")[0], lebar_cm: 240, tinggi_cm: 260, jumlah: 1, label_ruangan: "Ruang tamu" }, { variant_id: v("vitrase")[0], lebar_cm: 180, tinggi_cm: 260, jumlah: 2 }]
const tarif = (s) => k.jenis.find((j) => j.slug === s).harga_per_meter
const total = 2.4 * tarif("blackout") + 2 * 1.8 * tarif("vitrase")
const pesan = async (x = {}) => p("POST", "/orders", { pelanggan, jendela, survei: { area_id: 1, tanggal: besok, jam: "09:00" }, total_layar: total, anti_robot: await bukti(), ...x })

const masuk = async (email, kata_sandi) => (await p("POST", "/auth/login", { email, kata_sandi })).d.token
const pemilik = await masuk(process.env.OWNER_EMAIL, process.env.OWNER_PASSWORD)
assert.ok(pemilik, "pemilik bisa masuk")
let kode, id, admin, petugas, petugasId

await uji("pesanan tersimpan dengan kode tanggal-bulan", async () => {
  const r = await pesan(); assert.equal(r.s, 201, JSON.stringify(r.d)); assert.match(r.d.kode, /^GRD-\d{4}-\d{4}$/); assert.equal(r.d.total_estimasi, total); kode = r.d.kode
})
await uji("ringkasan publik tidak membocorkan data pribadi", async () => {
  const r = await p("GET", `/orders/${kode}`); const s = JSON.stringify(r.d)
  assert.equal(r.d.nama, "Rani"); assert.ok(!s.includes("81234567890") && !s.includes("Jl. Uji") && !s.includes("Coba"))
  assert.equal((await p("GET", "/orders/GRD-0000-9999")).s, 404)
})
await uji("harga berubah menghasilkan 409 beserta total baru", async () => {
  const r = await pesan({ total_layar: 1 }); assert.equal(r.s, 409); assert.equal(r.d.data.total, total)
})
await uji("anti-robot wajib dan sekali pakai", async () => {
  const b = await bukti(); assert.equal((await pesan({ anti_robot: { ...b, jawaban: "x" } })).d.galat, "anti_robot_gagal")
  assert.equal((await pesan({ anti_robot: b })).s, 201); assert.equal((await pesan({ anti_robot: b })).d.galat, "anti_robot_gagal")
})
await uji("masukan salah ditolak", async () => {
  assert.equal((await pesan({ survei: { area_id: 1, tanggal: besok, jam: "23:00" } })).d.galat, "jadwal_tidak_sah")
  assert.equal((await pesan({ survei: { area_id: 1, tanggal: "2020-01-01", jam: "09:00" } })).d.galat, "jadwal_tidak_sah")
  assert.equal((await pesan({ pelanggan: { ...pelanggan, kota: "Surabaya" } })).d.galat, "di_luar_area")
  assert.equal((await pesan({ jendela: [{ ...jendela[0], lebar_cm: 1300 }] })).d.galat, "lebar_di_luar_batas")
  assert.equal((await pesan({ jendela: [{ ...jendela[0], variant_id: 999999 }] })).d.galat, "kombinasi_tidak_tersedia")
  assert.equal((await pesan({ pelanggan: { ...pelanggan, telepon: "bukan" } })).d.galat, "telepon_tidak_sah")
})
await uji("di luar area tetap bisa memesan tanpa survei", async () => {
  assert.equal((await pesan({ survei: null, pelanggan: { ...pelanggan, kota: "Surabaya", alamat: "" } })).s, 201)
})
await uji("survei tanpa rancangan", async () => {
  const r = await p("POST", "/surveys", { pelanggan, survei: { area_id: 1, tanggal: besok, jam: "10:00" }, anti_robot: await bukti() })
  assert.equal(r.s, 201, JSON.stringify(r.d)); assert.equal((await p("GET", `/orders/${r.d.kode}`)).d.sumber, "survei")
})
await uji("pembatas laju: quote 30 per menit, login 5 per 15 menit", async () => {
  const q = { jendela: [{ type_id: k.jenis[0].id, lebar_cm: 100, tinggi_cm: 100 }] }
  for (let i = 0; i < 30; i++) assert.equal((await p("POST", "/quote", q)).s, 200)
  assert.equal((await p("POST", "/quote", q)).s, 429)
  for (let i = 0; i < 5; i++) assert.equal((await p("POST", "/auth/login", { email: "x@y.id", kata_sandi: "salah" })).s, 401)
  assert.equal((await p("POST", "/auth/login", { email: "x@y.id", kata_sandi: "salah" })).s, 429)
})
await uji("pemilik membuat akun admin dan petugas", async () => {
  const n = Date.now()
  for (const peran of ["admin", "survei"]) assert.equal((await p("POST", "/admin/users", { nama: `Uji ${peran}`, email: `${peran}${n}@uji.id`, peran, kata_sandi: "kata-sandi-uji" }, pemilik)).s, 201)
  admin = await masuk(`admin${n}@uji.id`, "kata-sandi-uji"); petugas = await masuk(`survei${n}@uji.id`, "kata-sandi-uji")
  petugasId = (await p("GET", "/auth/me", null, petugas)).d.id
})
await uji("hak akses tiap peran", async () => {
  const t = k.jenis[0].id
  assert.equal((await p("GET", "/admin/orders")).s, 401)
  assert.equal((await p("PATCH", `/admin/types/${t}`, { harga_per_meter: 1 }, admin)).s, 403)
  assert.equal((await p("GET", "/admin/pricing", null, admin)).s, 403)
  for (const t of [admin, petugas]) assert.equal((await p("PUT", "/admin/pricing", { tinggi_baku_m: 1, lebar_minimum_m: 1, pembulatan: 1, biaya_tambahan: 0 }, t)).s, 403)
  assert.equal((await p("POST", "/admin/users", { nama: "x" }, admin)).s, 403)
  assert.ok(!JSON.stringify((await p("GET", "/admin/users", null, admin)).d).includes("@"))
  for (const j of ["orders", "types", "summary", "users"]) assert.equal((await p("GET", `/admin/${j}`, null, petugas)).s, 403, j)
})
await uji("jadwal survei, hasil ukur, dan harga menurut ukuran", async () => {
  const o = (await p("GET", `/admin/orders?cari=${kode}`, null, admin)).d.pesanan[0]; id = o.id
  const q = `/admin/surveys?dari=2020-01-01&sampai=2099-01-01`
  const s = (await p("GET", `${q}&belum_dijadwalkan=true`, null, admin)).d.find((s) => s.kode === kode)
  assert.equal((await p("GET", q, null, petugas)).d.length, 0)
  assert.equal((await p("PATCH", `/admin/surveys/${s.id}`, { selesai: true }, petugas)).s, 404)
  assert.equal((await p("PATCH", `/admin/surveys/${s.id}`, { tanggal_jadwal: besok, jam_jadwal: "09:30", petugas: petugasId }, admin)).s, 204)
  assert.equal((await p("GET", `/admin/orders/${id}`, null, admin)).d.status, "survei_dijadwalkan")
  const milik = (await p("GET", q, null, petugas)).d; assert.equal(milik.length, 1)
  assert.ok(!/harga|tarif|estimasi/.test(JSON.stringify(milik)), "tim survei tidak melihat harga")
  assert.equal((await p("PATCH", `/admin/surveys/${s.id}`, { tanggal_jadwal: besok, jam_jadwal: "10:00" }, petugas)).s, 403)
  const u = milik[0].jendela.map((j) => ({ item_id: j.id, lebar_cm: 250, tinggi_cm: 280 }))
  assert.equal((await p("PATCH", `/admin/surveys/${s.id}`, { ukuran: u, selesai: true }, petugas)).s, 204)
  const d = (await p("GET", `/admin/orders/${id}`, null, admin)).d
  assert.equal(d.status, "sudah_diukur"); const naik = (n) => Math.ceil(n / 10000) * 10000
  assert.equal(d.total_ukur, naik(2.5 * tarif("blackout")) + 2 * naik(2.5 * tarif("vitrase")))
})
await uji("status hanya maju; batal wajib beralasan", async () => {
  const u = (x) => p("PATCH", `/admin/orders/${id}`, x, admin)
  assert.equal((await u({ status: "baru" })).s, 409); assert.equal((await u({ status: "produksi" })).s, 200)
  assert.equal((await u({ status: "batal", alasan_batal: " " })).d.galat, "alasan_wajib")
  const r = await u({ status: "batal", alasan_batal: "Pelanggan pindah" }); assert.equal(r.s, 200); assert.ok(r.d.riwayat.length >= 4)
  assert.equal((await u({ status: "selesai" })).s, 409)
})
await uji("motif baru langsung muncul di katalog, lalu bisa dihapus", async () => {
  const t = k.jenis[0].id
  const m = await p("POST", "/admin/patterns", { nama: "Kotak Uji", ukuran_ulang_cm: 25, pasangkan: [t] }, admin); assert.equal(m.s, 201, JSON.stringify(m.d))
  const b = (await p("GET", "/catalog")).d; assert.ok(b.varian.some((v) => v[1] === t && v[2] === m.d.id))
  assert.equal((await p("POST", "/admin/patterns", { nama: "Kotak Uji" }, admin)).s, 409)
  assert.equal((await p("PATCH", `/admin/patterns/${m.d.id}`, { peta_corak: "http://jahat/x.png" }, admin)).s, 422)
  assert.equal((await p("DELETE", `/admin/patterns/${m.d.id}`, null, admin)).s, 204)
  assert.equal((await p("DELETE", `/admin/types/${t}`, null, admin)).d.galat, "masih_dipakai")
})
await uji("jenis baru dari admin menunggu tarif pemilik", async () => {
  const j = await p("POST", "/admin/types", { nama: `Uji ${Date.now()}`, harga_per_meter: 5, aktif: true, pasangkan: [k.motif[0].id] }, admin)
  assert.equal(j.s, 201); assert.equal(j.d.aktif, false); assert.equal(j.d.harga_per_meter, 0)
  assert.equal((await p("PATCH", `/admin/types/${j.d.id}`, { aktif: true }, admin)).d.galat, "aktif_butuh_harga")
  assert.equal((await p("PATCH", `/admin/types/${j.d.id}`, { aktif: true, harga_per_meter: 600000 }, pemilik)).s, 200)
  assert.equal((await p("DELETE", `/admin/types/${j.d.id}`, null, pemilik)).s, 204)
})
await uji("aturan harga berversi dan langsung berlaku", async () => {
  const q = async () => (await p("POST", "/quote", { jendela: [{ type_id: k.jenis[0].id, lebar_cm: 200, tinggi_cm: 280 }] })).d.total
  const lama = await q(), a = { tinggi_baku_m: 2.8, lebar_minimum_m: 1, pembulatan: 10000 }
  assert.equal((await p("PUT", "/admin/pricing", { ...a, biaya_tambahan: 50000 }, pemilik)).s, 200); assert.equal(await q(), lama + 50000)
  assert.equal((await p("PUT", "/admin/pricing", { ...a, biaya_tambahan: 0 }, pemilik)).s, 200); assert.equal(await q(), lama)
  assert.ok((await p("GET", "/admin/pricing", null, pemilik)).d.length >= 3)
})
await uji("unggah tekstur lewat tautan bertanda tangan", async () => {
  const isi = Buffer.alloc(500, 7)
  assert.equal((await p("POST", "/admin/uploads", { tipe: "image/svg+xml", ukuran: 10 }, admin)).s, 422)
  assert.equal((await p("POST", "/admin/uploads", { tipe: "image/webp", ukuran: 500_000 }, admin)).s, 422)
  const { d } = await p("POST", "/admin/uploads", { tipe: "image/webp", ukuran: isi.length }, admin)
  const taruh = (b) => fetch(d.url_unggah, { method: "PUT", headers: { "content-type": "image/webp" }, body: b })
  assert.notEqual((await taruh(Buffer.alloc(900))).status, 200, "ukuran lain harus ditolak")
  const r = await taruh(isi); assert.equal(r.status, 200, await r.text())
  const b = await fetch(d.url_publik, { headers: { origin: "http://localhost:3100" } })
  assert.equal(b.status, 200); assert.ok(b.headers.get("access-control-allow-origin")); assert.equal(b.headers.get("content-type"), "image/webp")
})
await uji("akun yang dimatikan langsung kehilangan akses", async () => {
  assert.equal((await p("PATCH", `/admin/users/${petugasId}`, { aktif: false }, pemilik)).s, 204)
  assert.equal((await p("GET", "/auth/me", null, petugas)).s, 401)
})
