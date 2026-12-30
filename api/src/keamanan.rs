//! Sesi admin, pembatas laju, dan pemeriksaan anti-robot.

use std::{collections::{HashMap, VecDeque}, net::SocketAddr, sync::Mutex, time::{Duration, Instant}};

use argon2::{password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString}, Argon2};
use axum::{extract::{ConnectInfo, FromRequestParts}, http::{header, request::Parts, HeaderMap}};
use hmac::{Hmac, Mac};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::{galat::{Galat, Hasil}, Aplikasi};

pub const UMUR_SESI_DETIK: i64 = 8 * 3600;
const BIT_NOL: u32 = 16;
const UMUR_TANTANGAN_DETIK: i64 = 600;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Peran { Pemilik, Admin, Survei }

impl Peran {
    fn dari(s: &str) -> Option<Self> {
        match s { "pemilik" => Some(Self::Pemilik), "admin" => Some(Self::Admin), "survei" => Some(Self::Survei), _ => None }
    }
}

#[derive(Serialize, Deserialize)]
struct Klaim { sub: i64, exp: i64 }

pub fn buat_jwt(rahasia: &str, id: i64) -> Hasil<String> {
    let klaim = Klaim { sub: id, exp: chrono::Utc::now().timestamp() + UMUR_SESI_DETIK };
    encode(&Header::default(), &klaim, &EncodingKey::from_secret(rahasia.as_bytes())).map_err(Galat::dalam)
}

/// Admin yang sedang masuk. Peran dan status aktif dibaca ulang dari basis data
/// pada tiap permintaan, jadi akun yang dimatikan langsung kehilangan akses.
#[derive(Debug, Clone)]
pub struct Sesi { pub id: i64, pub nama: String, pub email: String, pub peran: Peran }

impl Sesi {
    pub fn pemilik(&self) -> Hasil<()> {
        if self.peran == Peran::Pemilik { Ok(()) } else { Err(Galat::dilarang()) }
    }
    pub fn pengelola(&self) -> Hasil<()> {
        if self.peran == Peran::Survei { Err(Galat::dilarang()) } else { Ok(()) }
    }
}

impl FromRequestParts<Aplikasi> for Sesi {
    type Rejection = Galat;
    async fn from_request_parts(bagian: &mut Parts, app: &Aplikasi) -> Hasil<Self> {
        let token = bagian.headers.get(header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok()).and_then(|v| v.strip_prefix("Bearer "))
            .ok_or_else(Galat::belum_masuk)?;
        let klaim = decode::<Klaim>(token, &DecodingKey::from_secret(app.rahasia.as_bytes()), &Validation::default())
            .map_err(|_| Galat::belum_masuk())?.claims;
        let (nama, email, peran): (String, String, String) =
            sqlx::query_as("SELECT nama, email, peran FROM admin_user WHERE id = $1 AND aktif")
                .bind(klaim.sub).fetch_optional(&app.db).await?.ok_or_else(Galat::belum_masuk)?;
        Ok(Self { id: klaim.sub, nama, email, peran: Peran::dari(&peran).ok_or_else(Galat::dilarang)? })
    }
}

pub fn acak_sandi(sandi: &str) -> Hasil<String> {
    if sandi.chars().count() < 10 || sandi.len() > 200 {
        return Err(Galat::tolak("sandi_terlalu_pendek", "Kata sandi minimal 10 karakter."));
    }
    let garam = SaltString::generate(&mut OsRng);
    // Argon2::default() = Argon2id
    Ok(Argon2::default().hash_password(sandi.as_bytes(), &garam).map_err(Galat::dalam)?.to_string())
}

pub fn cocok_sandi(sandi: &str, hash: &str) -> bool {
    PasswordHash::new(hash).is_ok_and(|h| Argon2::default().verify_password(sandi.as_bytes(), &h).is_ok())
}

/// Alamat pengunjung. API hanya boleh dijangkau lewat server Next.js/Caddy, yang
/// menulis alamat asli sebagai entri terakhir X-Forwarded-For.
pub struct Ip(pub String);

impl<S: Sync> FromRequestParts<S> for Ip {
    type Rejection = Galat;
    async fn from_request_parts(bagian: &mut Parts, _: &S) -> Hasil<Self> {
        Ok(Self(alamat(&bagian.headers).unwrap_or_else(|| {
            bagian.extensions.get::<ConnectInfo<SocketAddr>>().map_or("?".into(), |c| c.0.ip().to_string())
        })))
    }
}

fn alamat(h: &HeaderMap) -> Option<String> {
    let akhir = h.get("x-forwarded-for")?.to_str().ok()?.rsplit(',').next()?.trim();
    akhir.parse::<std::net::IpAddr>().ok().map(|ip| ip.to_string())
}

#[derive(Default)]
pub struct Pembatas(Mutex<HashMap<String, VecDeque<Instant>>>);

impl Pembatas {
    /// Mencatat satu kejadian; `Err` bila sudah ada `maks` kejadian dalam `jendela`.
    pub fn catat(&self, kunci: String, maks: usize, jendela: Duration) -> Hasil<()> {
        let mut peta = self.0.lock().unwrap();
        let kini = Instant::now();
        if peta.len() > 20_000 {
            peta.retain(|_, d| d.back().is_some_and(|t| kini.duration_since(*t) < Duration::from_secs(900)));
        }
        let d = peta.entry(kunci).or_default();
        while d.front().is_some_and(|t| kini.duration_since(*t) >= jendela) { d.pop_front(); }
        if d.len() >= maks { return Err(Galat::terlalu_sering()); }
        d.push_back(kini);
        Ok(())
    }
    pub fn lupakan(&self, kunci: &str) { self.0.lock().unwrap().remove(kunci); }
}

fn tanda(rahasia: &str, isi: &str) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(format!("anti-robot:{rahasia}").as_bytes()).unwrap();
    m.update(isi.as_bytes());
    m
}

/// Bukti kerja kecil: browser mencari angka yang membuat SHA-256 diawali 16 bit nol.
/// Tidak terasa bagi pembeli, tetapi mahal untuk pengirim massal; tanpa layanan luar.
#[derive(Deserialize)]
pub struct BuktiRobot { pub tantangan: String, pub jawaban: String }

#[derive(Default)]
pub struct Tantangan(Mutex<HashMap<String, i64>>);

impl Tantangan {
    pub fn buat(rahasia: &str) -> (String, u32) {
        let isi = format!("{}.{}", hex::encode(rand::random::<[u8; 12]>()), chrono::Utc::now().timestamp() + UMUR_TANTANGAN_DETIK);
        let ttd = hex::encode(tanda(rahasia, &isi).finalize().into_bytes());
        (format!("{isi}.{ttd}"), BIT_NOL)
    }

    pub fn periksa(&self, rahasia: &str, b: &BuktiRobot) -> Hasil<()> {
        let gagal = || Galat::tolak("anti_robot_gagal", "Pemeriksaan keamanan gagal. Muat ulang halaman lalu coba lagi.");
        let kini = chrono::Utc::now().timestamp();
        let (isi, ttd) = b.tantangan.rsplit_once('.').ok_or_else(gagal)?;
        tanda(rahasia, isi).verify_slice(&hex::decode(ttd).map_err(|_| gagal())?).map_err(|_| gagal())?;
        let habis: i64 = isi.rsplit_once('.').and_then(|(_, e)| e.parse().ok()).ok_or_else(gagal)?;
        if habis < kini || b.jawaban.len() > 20 { return Err(gagal()); }
        let sidik = Sha256::digest(format!("{}:{}", b.tantangan, b.jawaban));
        if u32::from_be_bytes([sidik[0], sidik[1], sidik[2], sidik[3]]).leading_zeros() < BIT_NOL { return Err(gagal()); }
        let mut terpakai = self.0.lock().unwrap();
        terpakai.retain(|_, e| *e >= kini);
        if terpakai.insert(isi.to_owned(), habis).is_some() { return Err(gagal()); }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pembatas_menolak_setelah_batas() {
        let p = Pembatas::default();
        for _ in 0..5 { p.catat("a".into(), 5, Duration::from_secs(60)).unwrap(); }
        assert!(p.catat("a".into(), 5, Duration::from_secs(60)).is_err());
        assert!(p.catat("b".into(), 5, Duration::from_secs(60)).is_ok());
        p.lupakan("a");
        assert!(p.catat("a".into(), 5, Duration::from_secs(60)).is_ok());
    }

    #[test]
    fn tantangan_sekali_pakai_dan_tidak_bisa_dipalsukan() {
        let t = Tantangan::default();
        let (tantangan, _) = Tantangan::buat("r");
        let jawaban = (0u64..).map(|n| n.to_string())
            .find(|n| { let s = Sha256::digest(format!("{tantangan}:{n}")); s[0] == 0 && s[1] == 0 }).unwrap();
        let b = BuktiRobot { tantangan, jawaban };
        assert!(t.periksa("lain", &b).is_err());
        assert!(t.periksa("r", &b).is_ok());
        assert!(t.periksa("r", &b).is_err());
    }

    #[test]
    fn sandi() {
        let h = acak_sandi("rahasia-panjang").unwrap();
        assert!(h.starts_with("$argon2id$"));
        assert!(cocok_sandi("rahasia-panjang", &h) && !cocok_sandi("salah", &h));
        assert!(acak_sandi("pendek").is_err());
    }
}
