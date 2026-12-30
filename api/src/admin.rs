//! Endpoint dashboard. Setiap perubahan dicatat di `catatan_perubahan`.

use axum::{extract::{Path, Query, State}, http::StatusCode, Json};
use chrono::{NaiveDate, NaiveTime};
use serde::Deserialize;
use serde_json::{json, Map, Value};
use sqlx::{Postgres, Transaction};

use crate::{galat::{Galat, Hasil}, keamanan::{acak_sandi, Peran, Sesi}, publik::{kini_wita, total_ukur}, Aplikasi};

type Tx<'a> = Transaction<'a, Postgres>;

async fn catat(tx: &mut Tx<'_>, s: &Sesi, entitas: &str, id: i64, aksi: &str, sebelum: Option<Value>, sesudah: Option<Value>) -> Hasil<()> {
    // hanya simpan kolom yang benar-benar berubah
    let (sebelum, sesudah) = match (sebelum, sesudah) {
        (Some(Value::Object(mut a)), Some(Value::Object(mut b))) => {
            let sama: Vec<String> = a.iter().filter(|(k, v)| b.get(*k) == Some(v) || *k == "diubah_pada").map(|(k, _)| k.clone()).collect();
            for k in sama { a.remove(&k); b.remove(&k); }
            if b.is_empty() { return Ok(()); }
            (Some(Value::Object(a)), Some(Value::Object(b)))
        }
        x => x,
    };
    sqlx::query("INSERT INTO catatan_perubahan (pelaku_id, pelaku, entitas, entitas_id, aksi, sebelum, sesudah) VALUES ($1,$2,$3,$4,$5,$6,$7)")
        .bind(s.id).bind(&s.nama).bind(entitas).bind(id).bind(aksi).bind(sebelum).bind(sesudah).execute(&mut **tx).await?;
    Ok(())
}

// ───── Katalog: jenis, motif, warna, area ─────

/// Tabel yang boleh diubah lewat jalur umum, dengan kolom yang diizinkan.
/// Nama tabel dan kolom hanya pernah berasal dari sini, tidak dari permintaan.
struct Tabel { nama: &'static str, kolom: &'static [&'static str], urut: &'static str }

fn tabel(jalur: &str) -> Hasil<Tabel> {
    Ok(match jalur {
        "types" => Tabel { nama: "curtain_type", urut: "urutan, id", kolom: &["nama","nama_en","slug","deskripsi","deskripsi_en","cocok_untuk",
            "cocok_untuk_en","harga_per_meter","vitrase_termasuk","model_3d","tembus_cahaya","urutan","aktif"] },
        "patterns" => Tabel { nama: "pattern", urut: "urutan, id", kolom: &["nama","nama_en","slug","peta_corak","peta_normal","ukuran_ulang_cm","mode_ulang","urutan","aktif"] },
        "colors" => Tabel { nama: "color", urut: "urutan, id", kolom: &["nama","nama_en","kode_hex","kelompok","urutan","aktif"] },
        "areas" => Tabel { nama: "service_area", urut: "id", kolom: &["kota","provinsi","survei_gratis","jam_buka","jam_tutup","petugas_ids"] },
        _ => return Err(Galat::tidak_ada()),
    })
}

fn saring(t: &Tabel, isi: &Map<String, Value>) -> Hasil<Vec<&'static str>> {
    let kolom: Vec<_> = t.kolom.iter().copied().filter(|k| isi.contains_key(*k)).collect();
    if kolom.is_empty() { Err(Galat::tolak("tidak_ada_perubahan", "Tidak ada isian yang dikirim.")) } else { Ok(kolom) }
}

fn slug(s: &str) -> String {
    let s: String = s.to_lowercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '-' }).collect();
    s.split('-').filter(|p| !p.is_empty()).collect::<Vec<_>>().join("-")
}

async fn ambil(tx: &mut Tx<'_>, t: &Tabel, id: i64) -> Hasil<Value> {
    Ok(sqlx::query_scalar(&format!("SELECT to_jsonb(x) FROM {} x WHERE id = $1 FOR UPDATE", t.nama)).bind(id).fetch_one(&mut **tx).await?)
}

pub async fn daftar(State(app): State<Aplikasi>, s: Sesi, Path(jalur): Path<String>) -> Hasil<Json<Value>> {
    s.pengelola()?;
    let t = tabel(&jalur)?;
    let mut isi: Value = sqlx::query_scalar(&format!("SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY {}), '[]') FROM {} x", t.urut, t.nama))
        .fetch_one(&app.db).await?;
    if jalur == "patterns" {
        for m in isi.as_array_mut().into_iter().flatten() {
            for k in ["peta_corak", "peta_normal"] {
                let url = m[k].as_str().map(|v| app.simpanan.alamat(v));
                m[format!("url_{k}")] = json!(url);
            }
        }
    }
    Ok(Json(isi))
}

pub async fn tambah(State(app): State<Aplikasi>, s: Sesi, Path(jalur): Path<String>, Json(mut isi): Json<Map<String, Value>>) -> Hasil<(StatusCode, Json<Value>)> {
    s.pengelola()?;
    let t = tabel(&jalur)?;
    if jalur == "types" && s.peran != Peran::Pemilik {
        // tarif hanya ditetapkan pemilik; jenis baru dari admin menunggu dalam keadaan nonaktif
        isi.remove("harga_per_meter");
        isi.insert("aktif".into(), json!(false));
    }
    if t.kolom.contains(&"slug") && isi.get("slug").and_then(Value::as_str).unwrap_or("").is_empty() {
        isi.insert("slug".into(), json!(slug(isi.get("nama").and_then(Value::as_str).unwrap_or(""))));
    }
    let kolom = saring(&t, &isi)?.join(", ");
    let mut tx = app.db.begin().await?;
    let id: i64 = sqlx::query_scalar(&format!("INSERT INTO {0} ({kolom}) SELECT {kolom} FROM jsonb_populate_record(null::{0}, $1) RETURNING id", t.nama))
        .bind(Value::Object(isi.clone())).fetch_one(&mut *tx).await?;

    // langsung siapkan kombinasi supaya pilihan baru muncul di konfigurator
    let pasangan: Vec<i64> = isi.get("pasangkan").and_then(Value::as_array).into_iter().flatten().filter_map(Value::as_i64).collect();
    let sql = match jalur.as_str() {
        "types" => "INSERT INTO variant (type_id, pattern_id, color_id) SELECT $1, p.id, c.id FROM pattern p CROSS JOIN color c WHERE p.id = ANY($2) AND c.aktif",
        "patterns" => "INSERT INTO variant (type_id, pattern_id, color_id) SELECT DISTINCT v.type_id, $1, v.color_id FROM variant v JOIN color c ON c.id=v.color_id
             WHERE v.type_id = ANY($2) AND v.aktif AND c.aktif",
        "colors" => "INSERT INTO variant (type_id, pattern_id, color_id) SELECT DISTINCT v.type_id, v.pattern_id, $1 FROM variant v JOIN pattern p ON p.id=v.pattern_id
             WHERE v.type_id = ANY($2) AND v.aktif AND p.aktif",
        _ => "",
    };
    if !sql.is_empty() && !pasangan.is_empty() {
        sqlx::query(sql).bind(id).bind(&pasangan).execute(&mut *tx).await?;
    }
    let baru = ambil(&mut tx, &t, id).await?;
    catat(&mut tx, &s, t.nama, id, "tambah", None, Some(baru.clone())).await?;
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(baru)))
}

pub async fn ubah(State(app): State<Aplikasi>, s: Sesi, Path((jalur, id)): Path<(String, i64)>, Json(isi): Json<Map<String, Value>>) -> Hasil<Json<Value>> {
    s.pengelola()?;
    if isi.contains_key("harga_per_meter") { s.pemilik()?; }
    let t = tabel(&jalur)?;
    let kolom = saring(&t, &isi)?.join(", ");
    let mut tx = app.db.begin().await?;
    let lama = ambil(&mut tx, &t, id).await?;
    sqlx::query(&format!("UPDATE {0} x SET ({kolom}) = ROW(r.*) FROM (SELECT {kolom} FROM jsonb_populate_record(null::{0}, $1)) r WHERE x.id = $2", t.nama))
        .bind(Value::Object(isi)).bind(id).execute(&mut *tx).await?;
    let baru = ambil(&mut tx, &t, id).await?;
    catat(&mut tx, &s, t.nama, id, "ubah", Some(lama), Some(baru.clone())).await?;
    tx.commit().await?;
    Ok(Json(baru))
}

pub async fn hapus(State(app): State<Aplikasi>, s: Sesi, Path((jalur, id)): Path<(String, i64)>) -> Hasil<StatusCode> {
    s.pengelola()?;
    let t = tabel(&jalur)?;
    let mut tx = app.db.begin().await?;
    let lama = ambil(&mut tx, &t, id).await?;
    sqlx::query(&format!("DELETE FROM {} WHERE id = $1", t.nama)).bind(id).execute(&mut *tx).await?;
    catat(&mut tx, &s, t.nama, id, "hapus", Some(lama), None).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

// ───── Kombinasi ─────

#[derive(Deserialize)]
pub struct PilihJenis { type_id: i64 }

pub async fn kombinasi(State(app): State<Aplikasi>, s: Sesi, Query(q): Query<PilihJenis>) -> Hasil<Json<Value>> {
    s.pengelola()?;
    Ok(Json(sqlx::query_scalar("SELECT coalesce(jsonb_agg(jsonb_build_object('pattern_id',pattern_id,'color_id',color_id,'aktif',aktif,'catatan_stok',catatan_stok)),'[]')
        FROM variant WHERE type_id = $1").bind(q.type_id).fetch_one(&app.db).await?))
}

#[derive(Deserialize)]
pub struct UbahKombinasi { type_id: i64, perubahan: Vec<SatuKombinasi> }
#[derive(Deserialize)]
pub struct SatuKombinasi { pattern_id: i64, color_id: i64, aktif: bool, catatan_stok: Option<String> }

pub async fn ubah_kombinasi(State(app): State<Aplikasi>, s: Sesi, Json(m): Json<UbahKombinasi>) -> Hasil<StatusCode> {
    s.pengelola()?;
    if m.perubahan.len() > 5000 { return Err(Galat::tolak("terlalu_banyak", "Terlalu banyak perubahan sekaligus.")); }
    let mut tx = app.db.begin().await?;
    for p in &m.perubahan {
        sqlx::query("INSERT INTO variant (type_id, pattern_id, color_id, aktif, catatan_stok) VALUES ($1,$2,$3,$4,coalesce($5,''))
            ON CONFLICT (type_id, pattern_id, color_id) DO UPDATE SET aktif = $4, catatan_stok = coalesce($5, variant.catatan_stok)")
            .bind(m.type_id).bind(p.pattern_id).bind(p.color_id).bind(p.aktif).bind(&p.catatan_stok).execute(&mut *tx).await?;
    }
    catat(&mut tx, &s, "variant", m.type_id, "ubah", None, Some(json!({ "jumlah_perubahan": m.perubahan.len() }))).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

// ───── Aturan harga ─────

pub async fn aturan_harga(State(app): State<Aplikasi>, s: Sesi) -> Hasil<Json<Value>> {
    s.pemilik()?;
    Ok(Json(sqlx::query_scalar("SELECT jsonb_agg(to_jsonb(p) || jsonb_build_object('pelaku',
        (SELECT pelaku FROM catatan_perubahan c WHERE c.entitas='pricing_rule' AND c.entitas_id=p.id LIMIT 1)) ORDER BY berlaku_sejak DESC, id DESC)
        FROM (SELECT * FROM pricing_rule ORDER BY berlaku_sejak DESC, id DESC LIMIT 50) p").fetch_one(&app.db).await?))
}

#[derive(Deserialize)]
pub struct AturanBaru { tinggi_baku_m: f64, lebar_minimum_m: f64, pembulatan: i64, biaya_tambahan: i64 }

pub async fn ubah_aturan(State(app): State<Aplikasi>, s: Sesi, Json(a): Json<AturanBaru>) -> Hasil<Json<Value>> {
    s.pemilik()?;
    let mut tx = app.db.begin().await?;
    let (id, baru): (i64, Value) = sqlx::query_as("INSERT INTO pricing_rule AS p (tinggi_baku_m, lebar_minimum_m, pembulatan, biaya_tambahan)
        VALUES ($1::float8::numeric, $2::float8::numeric, $3, $4) RETURNING id, to_jsonb(p)")
        .bind(a.tinggi_baku_m).bind(a.lebar_minimum_m).bind(a.pembulatan).bind(a.biaya_tambahan).fetch_one(&mut *tx).await?;
    catat(&mut tx, &s, "pricing_rule", id, "tambah", None, Some(baru.clone())).await?;
    tx.commit().await?;
    Ok(Json(baru))
}

// ───── Pesanan ─────

#[derive(Deserialize)]
pub struct SaringPesanan { #[serde(default)] cari: String, #[serde(default)] status: String, #[serde(default)] halaman: i64, #[serde(default)] urut: String, #[serde(default)] naik: bool }

pub async fn daftar_pesanan(State(app): State<Aplikasi>, s: Sesi, Query(q): Query<SaringPesanan>) -> Hasil<Json<Value>> {
    s.pengelola()?;
    let urut = match q.urut.as_str() { "nama" => "lower(nama)", "kota" => "kota", "total_estimasi" => "total_estimasi", "status" => "status", _ => "dibuat_pada" };
    let arah = if q.naik { "ASC" } else { "DESC" };
    let angka: String = q.cari.chars().filter(char::is_ascii_digit).collect();
    let angka = angka.strip_prefix('0').unwrap_or(&angka).to_owned();
    let pola = format!("%{}%", q.cari.trim().replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_"));
    let isi = sqlx::query_scalar(&format!(r#"WITH cocok AS (SELECT * FROM "order" WHERE ($1 = '' OR status = $1)
          AND ($2 = '%%' OR kode ILIKE $2 OR nama ILIKE $2 OR kota ILIKE $2 OR (length($3) >= 4 AND telepon LIKE '%'||$3||'%')))
        SELECT jsonb_build_object('jumlah', (SELECT count(*) FROM cocok), 'per_halaman', 25, 'pesanan', (SELECT coalesce(jsonb_agg(x), '[]') FROM (
          SELECT id, kode, nama, telepon, kota, total_estimasi, status, sumber, dibuat_pada,
            (SELECT count(*) FROM order_item i WHERE i.order_id = c.id) jumlah_baris,
            (SELECT s.status FROM survey_request s WHERE s.order_id = c.id) status_survei
          FROM cocok c ORDER BY {urut} {arah}, id DESC LIMIT 25 OFFSET $4) x))"#))
        .bind(&q.status).bind(pola).bind(angka).bind(q.halaman.clamp(0, 100_000) * 25).fetch_one(&app.db).await?;
    Ok(Json(isi))
}

const BARIS_RANCANGAN: &str = "SELECT i.id, i.order_id, i.label_ruangan, i.lebar_cm, i.tinggi_cm, i.jumlah, i.lebar_ukur_cm, i.tinggi_ukur_cm,
    t.nama jenis, t.model_3d, p.nama motif, p.slug motif_slug, c.nama warna, c.kode_hex";
const DARI_RANCANGAN: &str = "FROM order_item i JOIN variant v ON v.id=i.variant_id JOIN curtain_type t ON t.id=v.type_id
    JOIN pattern p ON p.id=v.pattern_id JOIN color c ON c.id=v.color_id";

pub async fn detail_pesanan(State(app): State<Aplikasi>, s: Sesi, Path(id): Path<i64>) -> Hasil<Json<Value>> {
    s.pengelola()?;
    let mut isi: Value = sqlx::query_scalar(&format!(r#"SELECT to_jsonb(o) || jsonb_build_object(
        'jendela', (SELECT coalesce(jsonb_agg(x ORDER BY x.id),'[]') FROM ({BARIS_RANCANGAN}, i.harga_baris, i.tarif_per_meter {DARI_RANCANGAN} WHERE i.order_id=o.id) x),
        'survei', (SELECT to_jsonb(s) || jsonb_build_object('petugas_nama', u.nama) FROM survey_request s LEFT JOIN admin_user u ON u.id=s.petugas WHERE s.order_id=o.id),
        'riwayat', (SELECT coalesce(jsonb_agg(jsonb_build_object('pelaku',c.pelaku,'aksi',c.aksi,'sebelum',c.sebelum,'sesudah',c.sesudah,'waktu',c.waktu) ORDER BY c.waktu DESC, c.id DESC),'[]')
            FROM catatan_perubahan c WHERE c.entitas='order' AND c.entitas_id=o.id))
        FROM "order" o WHERE id = $1"#)).bind(id).fetch_one(&app.db).await?;
    isi["total_ukur"] = json!(total_ukur(&app.db, id).await?);
    Ok(Json(isi))
}

const ALUR: [&str; 7] = ["baru", "dihubungi", "survei_dijadwalkan", "sudah_diukur", "produksi", "pemasangan", "selesai"];

/// Status hanya maju. Pembatalan boleh dari status mana pun, dengan alasan.
fn boleh_pindah(dari: &str, ke: &str) -> bool {
    let posisi = |s: &str| ALUR.iter().position(|a| *a == s);
    match (posisi(dari), posisi(ke)) {
        (Some(a), Some(b)) => b > a,
        (Some(_), None) => ke == "batal",
        _ => false,
    }
}

async fn pindah_status(tx: &mut Tx<'_>, s: &Sesi, id: i64, ke: &str, alasan: Option<&str>) -> Hasil<()> {
    let dari: String = sqlx::query_scalar(r#"SELECT status FROM "order" WHERE id = $1 FOR UPDATE"#).bind(id).fetch_one(&mut **tx).await?;
    if !boleh_pindah(&dari, ke) {
        return Err(Galat::bentrok("status_tidak_bisa_mundur", "Status pesanan hanya bisa maju. Muat ulang untuk melihat status terakhir."));
    }
    let alasan = alasan.map(str::trim).filter(|a| !a.is_empty());
    if ke == "batal" && alasan.is_none() {
        return Err(Galat::tolak("alasan_wajib", "Tulis alasan singkat pembatalan."));
    }
    sqlx::query(r#"UPDATE "order" SET status = $2, alasan_batal = $3 WHERE id = $1"#).bind(id).bind(ke).bind(alasan).execute(&mut **tx).await?;
    if ke == "batal" {
        sqlx::query("UPDATE survey_request SET status='batal' WHERE order_id=$1 AND status IN ('diminta','dijadwalkan')").bind(id).execute(&mut **tx).await?;
    }
    let mut sesudah = json!({ "status": ke });
    if let Some(a) = alasan { sesudah["alasan_batal"] = json!(a); }
    catat(tx, s, "order", id, "status", Some(json!({ "status": dari })), Some(sesudah)).await
}

#[derive(Deserialize)]
pub struct UbahPesanan { status: Option<String>, alasan_batal: Option<String>, catatan_internal: Option<String> }

pub async fn ubah_pesanan(State(app): State<Aplikasi>, s: Sesi, Path(id): Path<i64>, Json(m): Json<UbahPesanan>) -> Hasil<Json<Value>> {
    s.pengelola()?;
    let mut tx = app.db.begin().await?;
    if let Some(ke) = &m.status { pindah_status(&mut tx, &s, id, ke, m.alasan_batal.as_deref()).await?; }
    if let Some(c) = &m.catatan_internal {
        let lama: String = sqlx::query_scalar(r#"SELECT catatan_internal FROM "order" WHERE id=$1 FOR UPDATE"#).bind(id).fetch_one(&mut *tx).await?;
        let c: String = c.chars().take(4000).collect();
        sqlx::query(r#"UPDATE "order" SET catatan_internal=$2 WHERE id=$1"#).bind(id).bind(&c).execute(&mut *tx).await?;
        catat(&mut tx, &s, "order", id, "catatan", Some(json!({ "catatan_internal": lama })), Some(json!({ "catatan_internal": c }))).await?;
    }
    tx.commit().await?;
    detail_pesanan(State(app), s, Path(id)).await
}

// ───── Survei ─────

#[derive(Deserialize)]
pub struct RentangSurvei { dari: NaiveDate, sampai: NaiveDate, #[serde(default)] belum_dijadwalkan: bool }

/// Tanpa harga, karena dibuka juga oleh tim survei. Tim survei hanya melihat tugasnya sendiri.
pub async fn daftar_survei(State(app): State<Aplikasi>, s: Sesi, Query(q): Query<RentangSurvei>) -> Hasil<Json<Value>> {
    let hanya = (s.peran == Peran::Survei).then_some(s.id);
    Ok(Json(sqlx::query_scalar(&format!(r#"SELECT coalesce(jsonb_agg(x ORDER BY x.tanggal, x.jam, x.id),'[]') FROM (
        SELECT s.id, s.order_id, s.status, s.petugas, u.nama petugas_nama, a.kota, s.tanggal_diminta, to_char(s.jam_diminta,'HH24:MI') jam_diminta,
          s.tanggal_jadwal, to_char(s.jam_jadwal,'HH24:MI') jam_jadwal,
          coalesce(s.tanggal_jadwal,s.tanggal_diminta) tanggal, to_char(coalesce(s.jam_jadwal,s.jam_diminta),'HH24:MI') jam,
          o.kode, o.nama, o.telepon, o.alamat, o.catatan_pelanggan,
          (SELECT coalesce(jsonb_agg(j ORDER BY j.id),'[]') FROM ({BARIS_RANCANGAN} {DARI_RANCANGAN} WHERE i.order_id=o.id) j) jendela
        FROM survey_request s JOIN "order" o ON o.id=s.order_id JOIN service_area a ON a.id=s.area_id LEFT JOIN admin_user u ON u.id=s.petugas
        WHERE s.status <> 'batal' AND (CASE WHEN $4 THEN s.status='diminta' ELSE coalesce(s.tanggal_jadwal,s.tanggal_diminta) BETWEEN $1 AND $2 END)
          AND ($3::bigint IS NULL OR s.petugas = $3)) x"#))
        .bind(q.dari).bind(q.sampai).bind(hanya).bind(q.belum_dijadwalkan).fetch_one(&app.db).await?))
}

#[derive(Deserialize)]
pub struct Ukuran { item_id: i64, lebar_cm: i32, tinggi_cm: i32 }

#[derive(Deserialize)]
pub struct UbahSurvei {
    tanggal_jadwal: Option<NaiveDate>, jam_jadwal: Option<String>, petugas: Option<i64>,
    #[serde(default)] selesai: bool, #[serde(default)] ukuran: Vec<Ukuran>,
}

pub async fn ubah_survei(State(app): State<Aplikasi>, s: Sesi, Path(id): Path<i64>, Json(m): Json<UbahSurvei>) -> Hasil<StatusCode> {
    let mut tx = app.db.begin().await?;
    let (order_id, status, petugas, lama): (i64, String, Option<i64>, Value) =
        sqlx::query_as("SELECT order_id, status, petugas, to_jsonb(s) FROM survey_request s WHERE id=$1 FOR UPDATE").bind(id).fetch_one(&mut *tx).await?;
    if s.peran == Peran::Survei && petugas != Some(s.id) { return Err(Galat::tidak_ada()); }
    if matches!(status.as_str(), "selesai" | "batal") {
        return Err(Galat::bentrok("survei_sudah_ditutup", "Survei ini sudah selesai atau dibatalkan."));
    }

    if m.tanggal_jadwal.is_some() || m.jam_jadwal.is_some() || m.petugas.is_some() {
        s.pengelola()?;
        let (Some(tanggal), Some(jam)) = (m.tanggal_jadwal, m.jam_jadwal.as_deref()) else {
            return Err(Galat::tolak("jadwal_tidak_sah", "Isi tanggal dan jam survei."));
        };
        let jam = NaiveTime::parse_from_str(jam, "%H:%M").map_err(|_| Galat::tolak("jam_tidak_sah", "Jam survei tidak sah."))?;
        let dalam_jam: bool = sqlx::query_scalar("SELECT $2 >= jam_buka AND $2 < jam_tutup FROM service_area a JOIN survey_request s ON s.area_id=a.id WHERE s.id=$1")
            .bind(id).bind(jam).fetch_one(&mut *tx).await?;
        if !dalam_jam || tanggal < kini_wita().date_naive() {
            return Err(Galat::tolak("jadwal_tidak_sah", "Jadwal harus di jam layanan dan tidak di hari yang sudah lewat."));
        }
        if let Some(p) = m.petugas {
            let ada: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM admin_user WHERE id=$1 AND aktif)").bind(p).fetch_one(&mut *tx).await?;
            if !ada { return Err(Galat::tolak("petugas_tidak_aktif", "Petugas itu tidak aktif.")); }
        }
        sqlx::query("UPDATE survey_request SET tanggal_jadwal=$2, jam_jadwal=$3, petugas=$4, status='dijadwalkan' WHERE id=$1")
            .bind(id).bind(tanggal).bind(jam).bind(m.petugas).execute(&mut *tx).await?;
        maju_bila_bisa(&mut tx, &s, order_id, "survei_dijadwalkan").await?;
    }

    for u in &m.ukuran {
        let n = sqlx::query("UPDATE order_item SET lebar_ukur_cm=$3, tinggi_ukur_cm=$4 WHERE id=$1 AND order_id=$2")
            .bind(u.item_id).bind(order_id).bind(u.lebar_cm).bind(u.tinggi_cm).execute(&mut *tx).await?;
        if n.rows_affected() == 0 { return Err(Galat::tidak_ada()); }
    }
    if !m.ukuran.is_empty() {
        let ukuran: Vec<Value> = m.ukuran.iter().map(|u| json!([u.item_id, u.lebar_cm, u.tinggi_cm])).collect();
        catat(&mut tx, &s, "order", order_id, "ukur", None, Some(json!({ "ukuran": ukuran }))).await?;
    }
    if m.selesai {
        sqlx::query("UPDATE survey_request SET status='selesai', tanggal_jadwal=coalesce(tanggal_jadwal,$2) WHERE id=$1")
            .bind(id).bind(kini_wita().date_naive()).execute(&mut *tx).await?;
        maju_bila_bisa(&mut tx, &s, order_id, "sudah_diukur").await?;
    }
    let baru: Value = sqlx::query_scalar("SELECT to_jsonb(s) FROM survey_request s WHERE id=$1").bind(id).fetch_one(&mut *tx).await?;
    catat(&mut tx, &s, "survey_request", id, "ubah", Some(lama), Some(baru)).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn maju_bila_bisa(tx: &mut Tx<'_>, s: &Sesi, order_id: i64, ke: &str) -> Hasil<()> {
    let dari: String = sqlx::query_scalar(r#"SELECT status FROM "order" WHERE id=$1 FOR UPDATE"#).bind(order_id).fetch_one(&mut **tx).await?;
    if boleh_pindah(&dari, ke) { pindah_status(tx, s, order_id, ke, None).await?; }
    Ok(())
}

// ───── Beranda, pengguna, unggahan ─────

pub async fn beranda(State(app): State<Aplikasi>, s: Sesi) -> Hasil<Json<Value>> {
    s.pengelola()?;
    Ok(Json(sqlx::query_scalar(r#"SELECT jsonb_build_object(
        'pesanan_hari_ini', (SELECT count(*) FROM "order" WHERE (dibuat_pada AT TIME ZONE 'Asia/Makassar')::date = (now() AT TIME ZONE 'Asia/Makassar')::date),
        'survei_belum_dijadwalkan', (SELECT count(*) FROM survey_request WHERE status='diminta'),
        'nilai_berjalan', (SELECT coalesce(sum(total_estimasi),0)::bigint FROM "order" WHERE status NOT IN ('selesai','batal')),
        'jumlah_berjalan', (SELECT count(*) FROM "order" WHERE status NOT IN ('selesai','batal')),
        'belum_dihubungi', (SELECT coalesce(jsonb_agg(x),'[]') FROM (SELECT id, kode, nama, telepon, kota, total_estimasi, sumber, dibuat_pada FROM "order"
            WHERE status='baru' ORDER BY dibuat_pada LIMIT 12) x))"#).fetch_one(&app.db).await?))
}

pub async fn daftar_pengguna(State(app): State<Aplikasi>, s: Sesi) -> Hasil<Json<Value>> {
    s.pengelola()?;
    // admin toko butuh nama petugas untuk penugasan; email hanya untuk pemilik
    let sql = if s.peran == Peran::Pemilik {
        "SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'nama',nama,'email',email,'peran',peran,'aktif',aktif) ORDER BY id),'[]') FROM admin_user"
    } else {
        "SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'nama',nama,'peran',peran,'aktif',aktif) ORDER BY id),'[]') FROM admin_user WHERE aktif"
    };
    Ok(Json(sqlx::query_scalar(sql).fetch_one(&app.db).await?))
}

#[derive(Deserialize)]
pub struct IsiPengguna { nama: Option<String>, email: Option<String>, peran: Option<String>, aktif: Option<bool>, kata_sandi: Option<String> }

async fn sandi_baru(s: Option<String>) -> Hasil<Option<String>> {
    let Some(s) = s.filter(|s| !s.is_empty()) else { return Ok(None) };
    tokio::task::spawn_blocking(move || acak_sandi(&s)).await.map_err(Galat::dalam)?.map(Some)
}

pub async fn tambah_pengguna(State(app): State<Aplikasi>, s: Sesi, Json(m): Json<IsiPengguna>) -> Hasil<StatusCode> {
    s.pemilik()?;
    let hash = sandi_baru(m.kata_sandi).await?.ok_or_else(|| Galat::tolak("sandi_terlalu_pendek", "Kata sandi minimal 10 karakter."))?;
    let mut tx = app.db.begin().await?;
    let (id, baru): (i64, Value) = sqlx::query_as("INSERT INTO admin_user AS u (nama,email,peran,kata_sandi_hash) VALUES ($1,lower(trim($2)),$3,$4)
        RETURNING id, to_jsonb(u) - 'kata_sandi_hash'").bind(m.nama).bind(m.email).bind(m.peran).bind(hash).fetch_one(&mut *tx).await?;
    catat(&mut tx, &s, "admin_user", id, "tambah", None, Some(baru)).await?;
    tx.commit().await?;
    Ok(StatusCode::CREATED)
}

pub async fn ubah_pengguna(State(app): State<Aplikasi>, s: Sesi, Path(id): Path<i64>, Json(m): Json<IsiPengguna>) -> Hasil<StatusCode> {
    s.pemilik()?;
    if id == s.id && (m.aktif == Some(false) || m.peran.as_deref().is_some_and(|p| p != "pemilik")) {
        return Err(Galat::tolak("akun_sendiri", "Anda tidak bisa mematikan atau menurunkan peran akun sendiri."));
    }
    let hash = sandi_baru(m.kata_sandi).await?;
    let ganti_sandi = hash.is_some();
    let mut tx = app.db.begin().await?;
    let lama: Value = sqlx::query_scalar("SELECT to_jsonb(u) - 'kata_sandi_hash' FROM admin_user u WHERE id=$1 FOR UPDATE").bind(id).fetch_one(&mut *tx).await?;
    let mut baru: Value = sqlx::query_scalar("UPDATE admin_user u SET nama=coalesce($2,nama), email=coalesce(lower(trim($3)),email), peran=coalesce($4,peran),
        aktif=coalesce($5,aktif), kata_sandi_hash=coalesce($6,kata_sandi_hash) WHERE id=$1 RETURNING to_jsonb(u) - 'kata_sandi_hash'")
        .bind(id).bind(m.nama).bind(m.email).bind(m.peran).bind(m.aktif).bind(hash).fetch_one(&mut *tx).await?;
    if ganti_sandi { baru["kata_sandi"] = json!("diganti"); }
    catat(&mut tx, &s, "admin_user", id, "ubah", Some(lama), Some(baru)).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct MintaUnggah { tipe: String, ukuran: u64 }

pub async fn unggah(State(app): State<Aplikasi>, s: Sesi, Json(m): Json<MintaUnggah>) -> Hasil<Json<Value>> {
    s.pengelola()?;
    if m.tipe != "image/webp" { return Err(Galat::tolak("tipe_berkas", "Tekstur harus berformat WebP.")); }
    if !(1..=400 * 1024).contains(&m.ukuran) { return Err(Galat::tolak("berkas_terlalu_besar", "Ukuran tekstur maksimal 400 KB.")); }
    let kunci = format!("tekstur/{}.webp", hex::encode(rand::random::<[u8; 12]>()));
    Ok(Json(json!({ "kunci": kunci, "url_unggah": app.simpanan.tautan_unggah(&kunci, &m.tipe, m.ukuran), "url_publik": app.simpanan.alamat(&kunci) })))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn alur_status() {
        assert!(boleh_pindah("baru", "dihubungi") && boleh_pindah("dihubungi", "produksi"));
        assert!(!boleh_pindah("produksi", "baru") && !boleh_pindah("baru", "baru"));
        assert!(boleh_pindah("pemasangan", "batal") && boleh_pindah("selesai", "batal"));
        assert!(!boleh_pindah("batal", "baru") && !boleh_pindah("batal", "batal") && !boleh_pindah("baru", "ngawur"));
    }
    #[test]
    fn slug_rapi() { assert_eq!(slug("Linen / Anyaman (baru)"), "linen-anyaman-baru"); }
}
