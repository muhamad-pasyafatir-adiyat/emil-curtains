//! Endpoint tanpa login: katalog, harga, pesanan, survei.

use std::time::Duration;

use axum::{extract::{Path, State}, http::{header, StatusCode}, response::IntoResponse, Json};
use chrono::{DateTime, FixedOffset, NaiveDate, NaiveTime, Utc};
use harga_core::{hitung_harga, AturanHarga, Jendela, Rincian};
use serde::Deserialize;
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool, Postgres, Transaction};

use crate::{galat::{Galat, Hasil}, keamanan::{buat_jwt, cocok_sandi, BuktiRobot, Ip, Sesi, Tantangan, UMUR_SESI_DETIK}, Aplikasi};

const MENIT: Duration = Duration::from_secs(60);

pub fn kini_wita() -> DateTime<FixedOffset> {
    Utc::now().with_timezone(&FixedOffset::east_opt(8 * 3600).unwrap())
}

pub async fn sehat(State(app): State<Aplikasi>) -> Hasil<Json<Value>> {
    sqlx::query("SELECT 1").execute(&app.db).await?;
    Ok(Json(json!({ "status": "ok" })))
}

pub async fn katalog(State(app): State<Aplikasi>) -> Hasil<impl IntoResponse> {
    let awalan = app.simpanan.alamat("");
    let isi: Value = sqlx::query_scalar(r#"SELECT json_build_object(
        'jenis', (SELECT coalesce(json_agg(t ORDER BY t.urutan, t.id), '[]') FROM (
            SELECT id, nama, coalesce(nullif(nama_en,''),nama) nama_en, slug, deskripsi, coalesce(nullif(deskripsi_en,''),deskripsi) deskripsi_en,
              cocok_untuk, coalesce(nullif(cocok_untuk_en,''),cocok_untuk) cocok_untuk_en, harga_per_meter, vitrase_termasuk, model_3d, tembus_cahaya, urutan
            FROM curtain_type t WHERE aktif AND EXISTS (SELECT 1 FROM variant v JOIN pattern p ON p.id=v.pattern_id AND p.aktif
              JOIN color c ON c.id=v.color_id AND c.aktif WHERE v.type_id=t.id AND v.aktif)) t),
        'motif', (SELECT coalesce(json_agg(p ORDER BY p.urutan, p.id), '[]') FROM (
            SELECT id, nama, coalesce(nullif(nama_en,''),nama) nama_en, slug, $1 || peta_corak peta_corak, $1 || peta_normal peta_normal, ukuran_ulang_cm, mode_ulang, urutan
            FROM pattern WHERE aktif) p),
        'warna', (SELECT coalesce(json_agg(c ORDER BY c.urutan, c.id), '[]') FROM (
            SELECT id, nama, coalesce(nullif(nama_en,''),nama) nama_en, kode_hex, kelompok, urutan FROM color WHERE aktif) c),
        -- [id, type_id, pattern_id, color_id], ringkas karena jumlahnya ratusan
        'varian', (SELECT coalesce(json_agg(json_build_array(v.id, v.type_id, v.pattern_id, v.color_id) ORDER BY v.id), '[]')
            FROM variant v JOIN curtain_type t ON t.id=v.type_id AND t.aktif JOIN pattern p ON p.id=v.pattern_id AND p.aktif
            JOIN color c ON c.id=v.color_id AND c.aktif WHERE v.aktif),
        'aturan', (SELECT json_build_object('tinggi_baku_cm', round(tinggi_baku_m*100)::int, 'lebar_minimum_cm', round(lebar_minimum_m*100)::int,
            'pembulatan', pembulatan, 'biaya_tambahan', biaya_tambahan)
            FROM pricing_rule WHERE berlaku_sejak <= now() ORDER BY berlaku_sejak DESC, id DESC LIMIT 1))"#)
        .bind(awalan).fetch_one(&app.db).await?;
    Ok(([(header::CACHE_CONTROL, "public, max-age=300")], Json(isi)))
}

pub async fn area(State(app): State<Aplikasi>) -> Hasil<Json<Value>> {
    Ok(Json(sqlx::query_scalar("SELECT coalesce(json_agg(json_build_object('id',id,'kota',kota,'provinsi',provinsi,
        'jam_buka',to_char(jam_buka,'HH24:MI'),'jam_tutup',to_char(jam_tutup,'HH24:MI')) ORDER BY id),'[]') FROM service_area WHERE survei_gratis")
        .fetch_one(&app.db).await?))
}

pub async fn anti_robot(State(app): State<Aplikasi>, Ip(ip): Ip) -> Hasil<impl IntoResponse> {
    app.pembatas.catat(format!("tantangan:{ip}"), 30, MENIT)?;
    let (tantangan, bit_nol) = Tantangan::buat(&app.rahasia);
    Ok(([(header::CACHE_CONTROL, "no-store")], Json(json!({ "tantangan": tantangan, "bit_nol": bit_nol }))))
}

/// Aturan harga yang berlaku saat ini beserta id versinya.
async fn aturan_berlaku(db: &mut PgConnection) -> Hasil<(i64, AturanHarga)> {
    let (id, tinggi, lebar, pembulatan, biaya): (i64, i32, i32, i64, i64) = sqlx::query_as(
        "SELECT id, round(tinggi_baku_m*100)::int, round(lebar_minimum_m*100)::int, pembulatan, biaya_tambahan
         FROM pricing_rule WHERE berlaku_sejak <= now() ORDER BY berlaku_sejak DESC, id DESC LIMIT 1").fetch_one(db).await?;
    Ok((id, AturanHarga {
        tinggi_baku_cm: tinggi as u32, lebar_minimum_cm: lebar as u32,
        pembulatan: pembulatan as u64, biaya_tambahan: biaya as u64,
    }))
}

/// Harga menurut ukuran hasil survei, memakai tarif dan aturan saat pesanan dibuat.
pub async fn total_ukur(db: &PgPool, order_id: i64) -> Hasil<Option<u64>> {
    let (tinggi, lebar, pembulatan, biaya): (i32, i32, i64, i64) = sqlx::query_as(
        r#"SELECT round(tinggi_baku_m*100)::int, round(lebar_minimum_m*100)::int, pembulatan, biaya_tambahan
           FROM pricing_rule r JOIN "order" o ON o.pricing_rule_id = r.id WHERE o.id = $1"#).bind(order_id).fetch_one(db).await?;
    let baris: Vec<(i32, i32, i32, i64, bool)> = sqlx::query_as(
        "SELECT coalesce(lebar_ukur_cm,lebar_cm), coalesce(tinggi_ukur_cm,tinggi_cm), jumlah, tarif_per_meter, lebar_ukur_cm IS NOT NULL
         FROM order_item WHERE order_id = $1").bind(order_id).fetch_all(db).await?;
    if !baris.iter().any(|b| b.4) { return Ok(None); }
    let jendela: Vec<_> = baris.iter().map(|b| Jendela {
        lebar_cm: b.0 as u32, tinggi_cm: b.1 as u32, jumlah: b.2 as u32, tarif_per_meter: b.3 as u64 }).collect();
    let a = AturanHarga { tinggi_baku_cm: tinggi as u32, lebar_minimum_cm: lebar as u32, pembulatan: pembulatan as u64, biaya_tambahan: biaya as u64 };
    Ok(Some(hitung_harga(&jendela, &a)?.total))
}

#[derive(Deserialize)]
pub struct BarisQuote { type_id: i64, lebar_cm: u32, tinggi_cm: u32, #[serde(default = "satu")] jumlah: u32 }
fn satu() -> u32 { 1 }

#[derive(Deserialize)]
pub struct MintaQuote { jendela: Vec<BarisQuote> }

pub async fn quote(State(app): State<Aplikasi>, Ip(ip): Ip, Json(m): Json<MintaQuote>) -> Hasil<Json<Rincian>> {
    app.pembatas.catat(format!("quote:{ip}"), 30, MENIT)?;
    periksa_jumlah_baris(m.jendela.len())?;
    let tarif: Vec<(i64, i64)> = sqlx::query_as("SELECT id, harga_per_meter FROM curtain_type WHERE aktif").fetch_all(&app.db).await?;
    let mut db = app.db.acquire().await?;
    let (_, aturan) = aturan_berlaku(&mut db).await?;
    let jendela = m.jendela.iter().map(|j| {
        let t = tarif.iter().find(|t| t.0 == j.type_id).ok_or_else(kombinasi_hilang)?;
        Ok(Jendela { lebar_cm: j.lebar_cm, tinggi_cm: j.tinggi_cm, jumlah: j.jumlah, tarif_per_meter: t.1 as u64 })
    }).collect::<Hasil<Vec<_>>>()?;
    Ok(Json(hitung_harga(&jendela, &aturan)?))
}

fn kombinasi_hilang() -> Galat {
    Galat::tolak("kombinasi_tidak_tersedia", "Kombinasi jenis, motif, dan warna ini sudah tidak tersedia.")
}

fn periksa_jumlah_baris(n: usize) -> Hasil<()> {
    if (1..=50).contains(&n) { Ok(()) } else { Err(Galat::tolak("jumlah_baris", "Isi 1 sampai 50 baris jendela.")) }
}

#[derive(Deserialize)]
pub struct Pelanggan {
    nama: String, telepon: String, kota: String,
    #[serde(default)] alamat: String,
    #[serde(default)] catatan: String,
    #[serde(default)] bahasa: String,
}

impl Pelanggan {
    fn rapikan(mut self) -> Hasil<Self> {
        for s in [&mut self.nama, &mut self.kota, &mut self.alamat, &mut self.catatan] { *s = s.trim().to_owned(); }
        self.telepon = rapikan_telepon(&self.telepon)
            .ok_or_else(|| Galat::tolak("telepon_tidak_sah", "Nomor telepon tidak dikenali."))?;
        let n = |s: &str| s.chars().count();
        if !(2..=80).contains(&n(&self.nama)) { return Err(Galat::tolak("nama_tidak_sah", "Isi nama 2 sampai 80 huruf.")); }
        if !(2..=80).contains(&n(&self.kota)) { return Err(Galat::tolak("kota_tidak_sah", "Isi nama kota.")); }
        if n(&self.alamat) > 400 || n(&self.catatan) > 1000 { return Err(Galat::tolak("teks_terlalu_panjang", "Alamat atau catatan terlalu panjang.")); }
        if self.bahasa != "en" { self.bahasa = "id".into(); }
        Ok(self)
    }
}

/// 0857…, 62857…, dan +62 857-… disimpan sebagai 62857…; nomor asing dengan + dibiarkan.
fn rapikan_telepon(s: &str) -> Option<String> {
    let s = s.trim();
    if s.chars().any(|c| !(c.is_ascii_digit() || " +-().".contains(c))) { return None; }
    let angka: String = s.chars().filter(char::is_ascii_digit).collect();
    let hasil = match angka.strip_prefix('0') { Some(sisa) if !s.starts_with('+') => format!("62{sisa}"), _ => angka };
    (9..=15).contains(&hasil.len()).then_some(hasil)
}

#[derive(Deserialize)]
pub struct MintaSurvei { area_id: i64, tanggal: NaiveDate, jam: String }

async fn simpan_survei(tx: &mut Transaction<'_, Postgres>, order_id: i64, kota: &str, s: &MintaSurvei) -> Hasil<()> {
    let (nama, buka, tutup): (String, NaiveTime, NaiveTime) = sqlx::query_as(
        "SELECT kota, jam_buka, jam_tutup FROM service_area WHERE id = $1 AND survei_gratis")
        .bind(s.area_id).fetch_optional(&mut **tx).await?
        .filter(|a: &(String, NaiveTime, NaiveTime)| a.0 == kota)
        .ok_or_else(|| Galat::tolak("di_luar_area", "Kota ini di luar area survei gratis."))?;
    let _ = nama;
    let jam = NaiveTime::parse_from_str(&s.jam, "%H:%M").map_err(|_| Galat::tolak("jam_tidak_sah", "Jam survei tidak sah."))?;
    let kini = kini_wita().naive_local();
    if jam < buka || jam >= tutup || s.tanggal.and_time(jam) <= kini || s.tanggal > kini.date() + chrono::Days::new(90) {
        return Err(Galat::tolak("jadwal_tidak_sah", "Pilih waktu survei di jam layanan, mulai sekarang sampai 90 hari ke depan."));
    }
    sqlx::query("INSERT INTO survey_request (order_id, area_id, tanggal_diminta, jam_diminta) VALUES ($1,$2,$3,$4)")
        .bind(order_id).bind(s.area_id).bind(s.tanggal).bind(jam).execute(&mut **tx).await?;
    Ok(())
}

async fn simpan_pesanan(tx: &mut Transaction<'_, Postgres>, p: &Pelanggan, total: u64, aturan: i64, sumber: &str) -> Hasil<(i64, String)> {
    let kunci = kini_wita().format("%d%m").to_string();
    let nomor: i32 = sqlx::query_scalar("INSERT INTO nomor_harian VALUES ($1, 1)
        ON CONFLICT (kunci) DO UPDATE SET terakhir = nomor_harian.terakhir + 1 RETURNING terakhir")
        .bind(&kunci).fetch_one(&mut **tx).await?;
    let kode = format!("GRD-{kunci}-{nomor:04}");
    let id = sqlx::query_scalar(r#"INSERT INTO "order" (kode, nama, telepon, kota, alamat, catatan_pelanggan, bahasa, total_estimasi, pricing_rule_id, sumber)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id"#)
        .bind(&kode).bind(&p.nama).bind(&p.telepon).bind(&p.kota).bind(&p.alamat).bind(&p.catatan).bind(&p.bahasa)
        .bind(total as i64).bind(aturan).bind(sumber).fetch_one(&mut **tx).await?;
    Ok((id, kode))
}

#[derive(Deserialize)]
pub struct BarisPesanan {
    variant_id: i64, lebar_cm: u32, tinggi_cm: u32, jumlah: u32,
    #[serde(default)] label_ruangan: String,
}

#[derive(Deserialize)]
pub struct MintaPesanan {
    pelanggan: Pelanggan,
    jendela: Vec<BarisPesanan>,
    survei: Option<MintaSurvei>,
    /// Total yang dilihat pelanggan; pesanan ditolak bila berbeda dari hitungan server.
    total_layar: u64,
    anti_robot: BuktiRobot,
}

pub async fn buat_pesanan(State(app): State<Aplikasi>, Ip(ip): Ip, Json(m): Json<MintaPesanan>) -> Hasil<impl IntoResponse> {
    app.pembatas.catat(format!("pesanan:{ip}"), 10, MENIT)?;
    app.tantangan.periksa(&app.rahasia, &m.anti_robot)?;
    periksa_jumlah_baris(m.jendela.len())?;
    let pelanggan = m.pelanggan.rapikan()?;
    if m.survei.is_some() && pelanggan.alamat.is_empty() {
        return Err(Galat::tolak("alamat_wajib", "Isi alamat supaya tim survei bisa datang."));
    }

    let mut tx = app.db.begin().await?;
    let (aturan_id, aturan) = aturan_berlaku(&mut tx).await?;
    let ids: Vec<i64> = m.jendela.iter().map(|j| j.variant_id).collect();
    let tarif: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT v.id, t.harga_per_meter FROM variant v JOIN curtain_type t ON t.id=v.type_id AND t.aktif
         JOIN pattern p ON p.id=v.pattern_id AND p.aktif JOIN color c ON c.id=v.color_id AND c.aktif
         WHERE v.aktif AND v.id = ANY($1)").bind(&ids).fetch_all(&mut *tx).await?;
    let jendela = m.jendela.iter().map(|j| {
        let t = tarif.iter().find(|t| t.0 == j.variant_id).ok_or_else(kombinasi_hilang)?;
        Ok(Jendela { lebar_cm: j.lebar_cm, tinggi_cm: j.tinggi_cm, jumlah: j.jumlah, tarif_per_meter: t.1 as u64 })
    }).collect::<Hasil<Vec<_>>>()?;
    let rincian = hitung_harga(&jendela, &aturan)?;
    if rincian.total != m.total_layar {
        let mut g = Galat::bentrok("harga_berubah", "Harga baru saja diperbarui toko. Periksa total baru sebelum mengirim.");
        g.data = Some(json!({ "total": rincian.total }));
        return Err(g);
    }

    let (id, kode) = simpan_pesanan(&mut tx, &pelanggan, rincian.total, aturan_id, "konfigurator").await?;
    for ((j, h), b) in m.jendela.iter().zip(&jendela).zip(&rincian.baris) {
        let label: String = j.label_ruangan.trim().chars().take(60).collect();
        sqlx::query("INSERT INTO order_item (order_id, variant_id, label_ruangan, lebar_cm, tinggi_cm, jumlah, tarif_per_meter, harga_baris)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)")
            .bind(id).bind(j.variant_id).bind(label).bind(j.lebar_cm as i32).bind(j.tinggi_cm as i32).bind(j.jumlah as i32)
            .bind(h.tarif_per_meter as i64).bind(b.harga_baris as i64).execute(&mut *tx).await?;
    }
    if let Some(s) = &m.survei { simpan_survei(&mut tx, id, &pelanggan.kota, s).await?; }
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(json!({ "kode": kode, "total_estimasi": rincian.total }))))
}

#[derive(Deserialize)]
pub struct MintaSurveiSaja { pelanggan: Pelanggan, survei: MintaSurvei, anti_robot: BuktiRobot }

/// Survei tanpa rancangan: dicatat sebagai pesanan kosong agar tetap masuk alur admin.
pub async fn buat_survei(State(app): State<Aplikasi>, Ip(ip): Ip, Json(m): Json<MintaSurveiSaja>) -> Hasil<impl IntoResponse> {
    app.pembatas.catat(format!("pesanan:{ip}"), 10, MENIT)?;
    app.tantangan.periksa(&app.rahasia, &m.anti_robot)?;
    let pelanggan = m.pelanggan.rapikan()?;
    if pelanggan.alamat.is_empty() {
        return Err(Galat::tolak("alamat_wajib", "Isi alamat supaya tim survei bisa datang."));
    }
    let mut tx = app.db.begin().await?;
    let (aturan_id, _) = aturan_berlaku(&mut tx).await?;
    let (id, kode) = simpan_pesanan(&mut tx, &pelanggan, 0, aturan_id, "survei").await?;
    simpan_survei(&mut tx, id, &pelanggan.kota, &m.survei).await?;
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(json!({ "kode": kode }))))
}

/// Kode pesanan mudah ditebak, jadi ringkasan publik tidak memuat telepon, alamat,
/// maupun nama lengkap.
pub async fn lihat_pesanan(State(app): State<Aplikasi>, Ip(ip): Ip, Path(kode): Path<String>) -> Hasil<impl IntoResponse> {
    app.pembatas.catat(format!("lihat:{ip}"), 60, MENIT)?;
    let isi: Value = sqlx::query_scalar(r#"SELECT json_build_object('kode', o.kode, 'nama', split_part(o.nama,' ',1), 'kota', o.kota,
        'status', o.status, 'total_estimasi', o.total_estimasi, 'bahasa', o.bahasa, 'sumber', o.sumber, 'dibuat_pada', o.dibuat_pada,
        'survei', (SELECT json_build_object('tanggal', coalesce(s.tanggal_jadwal, s.tanggal_diminta),
            'jam', to_char(coalesce(s.jam_jadwal, s.jam_diminta),'HH24:MI'), 'status', s.status) FROM survey_request s WHERE s.order_id=o.id),
        'jendela', (SELECT coalesce(json_agg(json_build_object('label_ruangan', i.label_ruangan, 'lebar_cm', i.lebar_cm, 'tinggi_cm', i.tinggi_cm,
            'jumlah', i.jumlah, 'harga_baris', i.harga_baris, 'jenis', t.nama, 'jenis_en', coalesce(nullif(t.nama_en,''),t.nama), 'model_3d', t.model_3d,
            'motif', p.nama, 'motif_en', coalesce(nullif(p.nama_en,''),p.nama), 'motif_slug', p.slug, 'peta_corak', $2 || p.peta_corak,
            'warna', c.nama, 'warna_en', coalesce(nullif(c.nama_en,''),c.nama), 'kode_hex', c.kode_hex) ORDER BY i.id),'[]')
            FROM order_item i JOIN variant v ON v.id=i.variant_id JOIN curtain_type t ON t.id=v.type_id
            JOIN pattern p ON p.id=v.pattern_id JOIN color c ON c.id=v.color_id WHERE i.order_id=o.id))
        FROM "order" o WHERE o.kode = $1"#)
        .bind(kode.to_uppercase()).bind(app.simpanan.alamat("")).fetch_one(&app.db).await?;
    Ok(([(header::CACHE_CONTROL, "no-store")], Json(isi)))
}

#[derive(Deserialize)]
pub struct MintaMasuk { email: String, kata_sandi: String }

pub async fn masuk(State(app): State<Aplikasi>, Ip(ip): Ip, Json(m): Json<MintaMasuk>) -> Hasil<Json<Value>> {
    let email = m.email.trim().to_lowercase();
    let kunci = format!("masuk:{ip}:{email}");
    app.pembatas.catat(kunci.clone(), 5, 15 * MENIT)?;
    app.pembatas.catat(format!("masuk:{ip}"), 30, 15 * MENIT)?;
    let baris: Option<(i64, String, String, String)> =
        sqlx::query_as("SELECT id, nama, peran, kata_sandi_hash FROM admin_user WHERE email = $1 AND aktif")
            .bind(&email).fetch_optional(&app.db).await?;
    // email yang tidak terdaftar tetap diperiksa, supaya lamanya jawaban tidak membocorkan apa pun
    let hash = baris.as_ref().map_or_else(|| app.hash_kosong.clone(), |b| b.3.clone());
    let cocok = tokio::task::spawn_blocking(move || cocok_sandi(&m.kata_sandi, &hash)).await.map_err(Galat::dalam)?;
    let (id, nama, peran, _) = baris.filter(|_| cocok)
        .ok_or_else(|| Galat::baru(StatusCode::UNAUTHORIZED, "email_atau_sandi_salah", "Email atau kata sandi salah."))?;
    app.pembatas.lupakan(&kunci);
    Ok(Json(json!({ "token": buat_jwt(&app.rahasia, id)?, "berlaku_detik": UMUR_SESI_DETIK, "nama": nama, "peran": peran })))
}

pub async fn saya(s: Sesi) -> Json<Value> {
    let peran = format!("{:?}", s.peran).to_lowercase();
    Json(json!({ "id": s.id, "nama": s.nama, "email": s.email, "peran": peran }))
}

#[cfg(test)]
mod tests {
    use super::rapikan_telepon as r;
    #[test]
    fn telepon() {
        assert_eq!(r("0857 9248 7884").as_deref(), Some("6285792487884"));
        assert_eq!(r("+62 857-9248-7884").as_deref(), Some("6285792487884"));
        assert_eq!(r("+61 412 345 678").as_deref(), Some("61412345678"));
        assert_eq!(r("abc"), None);
        assert_eq!(r("0812"), None);
    }
}
