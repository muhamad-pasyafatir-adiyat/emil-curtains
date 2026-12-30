# Emil Gorden

Website penjualan gorden: konfigurator dengan preview 3D, estimasi harga, pesanan ke WhatsApp, permintaan survei, dan dashboard admin. Dibangun dari PRD 1.1.

## Menjalankan

Hanya butuh Docker dan Node.js.

```sh
node scripts/buat-env.mjs        # sekali saja; membuat .env dengan rahasia acak
docker compose up -d --build
```

| Alamat | Isi |
| --- | --- |
| http://localhost:3100 | Website, versi Inggris di `/en` |
| http://localhost:3100/admin | Dashboard; email dan kata sandi pemilik ada di `.env` (`OWNER_EMAIL`, `OWNER_PASSWORD`) |

Akun pemilik dibuat sekali saat basis data kosong. Setelah itu ganti kata sandinya di modul Pengguna; mengubah `.env` tidak berpengaruh lagi.

## Susunan

| Folder | Isi |
| --- | --- |
| `crates/harga-core` | Rumus harga, satu-satunya tempat. Dipakai API dan browser. |
| `crates/harga-wasm` | Pembungkus `harga-core` untuk browser |
| `crates/kain-sim` | Geometri lipatan kain untuk preview 3D |
| `api` | API Axum, migrasi, dan data awal (`api/migrations`) |
| `web` | Next.js 15: situs publik di `app/[lang]`, dashboard di `app/admin` |
| `web/components/pratinjau` | Scene Three.js |

Browser hanya berbicara dengan Next.js, yang meneruskan `/api/v1` ke Axum. Token admin disimpan di kuki httpOnly. Perubahan katalog dari dashboard langsung menyegarkan cache halaman.

## Mengembangkan

```sh
./scripts/bangun-wasm.sh                                  # setelah mengubah crates/
docker compose up -d db storage api && docker compose stop web
cd web && npm install && API_URL=http://localhost:8180 npm run dev -- -p 3100
```

## Uji

```sh
./scripts/uji-rust.sh            # uji unit
node scripts/uji-harga.mjs       # 50 kasus: harga WASM = harga API
set -a; . ./.env; set +a; node scripts/uji-api.mjs   # menulis data; jangan di basis data toko
```

## Produksi

1. Isi `.env`: `SITE_URL=https://domain.id`, `DOMAIN=domain.id`, `S3_UPLOAD_URL=https://media.domain.id`, `S3_PUBLIC_URL=https://media.domain.id/gorden`.
2. Arahkan DNS `domain.id`, `www.domain.id`, dan `media.domain.id` ke server.
3. `docker compose --profile produksi up -d --build`. Caddy mengurus HTTPS dan pengalihan www.

`SITE_URL` dan `WHATSAPP` tertanam saat build, jadi bangun ulang `web` bila keduanya berubah.

### Cadangan

Layanan `cadangan` menulis satu berkas per hari ke `./cadangan`. **Berkas lama belum dibersihkan otomatis**, padahal PRD meminta masa simpan 30 hari. Atur sendiri lewat cron server, dan salin berkasnya ke tempat lain. Memulihkan:

```sh
docker compose exec -T db pg_restore -U gorden -d gorden --clean --if-exists < cadangan/gorden-TANGGAL.dump
```

## Keputusan yang berbeda atau menambah PRD

- **Kode pesanan** memakai tanggal lalu bulan (`GRD-2612-0041` untuk 26 Desember), mengikuti contoh di PRD; pola tertulisnya kebalikannya. Nomor urut tidak direset tiap tahun agar kode tidak berulang.
- **Ringkasan pesanan publik** tidak memuat telepon, alamat, atau nama lengkap, karena kodenya mudah ditebak.
- **Tarif per meter** hanya bisa diubah pemilik, mengikuti tabel peran. Jenis baru dari admin toko nonaktif sampai pemilik mengisi tarifnya.
- **Anti-robot** memakai bukti kerja kecil di browser, tanpa layanan pihak ketiga.
- **Vitrase** di preview memakai transparansi, bukan `transmission` Three.js, yang merender scene dua kali dan berat di HP.
- **Endpoint tambahan** untuk modul yang ada di PRD tetapi belum punya jalur: `anti-robot`, `auth/me`, `admin/summary`, `admin/areas`, `admin/users`.
- **Corak bawaan** digambar kode sampai foto kain asli diunggah di modul Motif.
- **Logo** masih tulisan sementara; ganti isi `web/components/merek.tsx` setelah berkasnya ada.
