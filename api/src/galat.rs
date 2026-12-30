use axum::{http::StatusCode, response::{IntoResponse, Response}, Json};
use serde_json::{json, Value};

pub type Hasil<T> = Result<T, Galat>;

/// Kesalahan yang dikirim ke klien: kode tetap untuk diterjemahkan, pesan untuk dibaca.
#[derive(Debug)]
pub struct Galat {
    pub status: StatusCode,
    pub kode: String,
    pub pesan: String,
    pub data: Option<Value>,
}

impl Galat {
    pub fn baru(status: StatusCode, kode: impl Into<String>, pesan: impl Into<String>) -> Self {
        Self { status, kode: kode.into(), pesan: pesan.into(), data: None }
    }
    pub fn tolak(kode: impl Into<String>, pesan: impl Into<String>) -> Self {
        Self::baru(StatusCode::UNPROCESSABLE_ENTITY, kode, pesan)
    }
    pub fn bentrok(kode: &str, pesan: &str) -> Self {
        Self::baru(StatusCode::CONFLICT, kode, pesan)
    }
    pub fn tidak_ada() -> Self {
        Self::baru(StatusCode::NOT_FOUND, "tidak_ditemukan", "Data tidak ditemukan.")
    }
    pub fn belum_masuk() -> Self {
        Self::baru(StatusCode::UNAUTHORIZED, "belum_masuk", "Masuk dulu untuk melanjutkan.")
    }
    pub fn dilarang() -> Self {
        Self::baru(StatusCode::FORBIDDEN, "tidak_berhak", "Peran Anda tidak punya akses untuk ini.")
    }
    pub fn terlalu_sering() -> Self {
        Self::baru(StatusCode::TOO_MANY_REQUESTS, "terlalu_sering", "Terlalu banyak percobaan. Coba lagi nanti.")
    }
    pub fn dalam(e: impl std::fmt::Display) -> Self {
        tracing::error!("kesalahan internal: {e}");
        Self::baru(StatusCode::INTERNAL_SERVER_ERROR, "kesalahan_server", "Server gagal memproses permintaan. Coba lagi.")
    }
}

impl From<harga_core::Galat> for Galat {
    fn from(g: harga_core::Galat) -> Self {
        Self::tolak(g.kode(), "Ukuran atau jumlah di luar batas yang diterima.")
    }
}

impl From<sqlx::Error> for Galat {
    fn from(e: sqlx::Error) -> Self {
        if let sqlx::Error::RowNotFound = e {
            return Self::tidak_ada();
        }
        if let Some(db) = e.as_database_error() {
            match db.code().as_deref() {
                Some("23505") => return Self::bentrok("sudah_ada", "Data dengan nama atau alamat itu sudah ada."),
                Some("23503") => {
                    return Self::bentrok("masih_dipakai", "Data ini masih dipakai pesanan atau menunjuk data yang tidak ada. Nonaktifkan saja.")
                }
                Some("23514") => {
                    let batasan = db.constraint().unwrap_or("data_tidak_sah").to_owned();
                    return Self::tolak(batasan.clone(), format!("Data ditolak: {}.", batasan.replace('_', " ")));
                }
                Some(k) if k.starts_with("22") || k == "23502" => {
                    return Self::tolak("data_tidak_sah", "Ada isian yang kosong atau formatnya salah.")
                }
                _ => {}
            }
        }
        Self::dalam(e)
    }
}

impl IntoResponse for Galat {
    fn into_response(self) -> Response {
        let mut isi = json!({ "galat": self.kode, "pesan": self.pesan });
        if let Some(d) = self.data {
            isi["data"] = d;
        }
        (self.status, Json(isi)).into_response()
    }
}
