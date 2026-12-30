//! Object storage yang kompatibel S3: tautan unggah bertanda tangan (SigV4).

use chrono::Utc;
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};

pub struct Simpanan {
    /// Alamat yang dijangkau browser admin saat mengunggah.
    pub unggah: String,
    /// Alamat yang dijangkau API sendiri, dipakai menyiapkan bucket.
    pub dalam: String,
    /// Awalan publik (CDN) untuk membaca tekstur.
    pub publik: String,
    pub bucket: String,
    pub wilayah: String,
    pub kunci: String,
    pub rahasia: String,
}

fn hmac(kunci: &[u8], isi: &str) -> Vec<u8> {
    let mut m = Hmac::<Sha256>::new_from_slice(kunci).unwrap();
    m.update(isi.as_bytes());
    m.finalize().into_bytes().to_vec()
}

fn sandi(s: &str, garis_miring: bool) -> String {
    s.bytes().map(|b| match b {
        b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
        b'/' if garis_miring => "/".into(),
        _ => format!("%{b:02X}"),
    }).collect()
}

impl Simpanan {
    fn tanda_tangani(&self, dasar: &str, metode: &str, jalur: &str, kueri: &[(&str, &str)], kepala: &[(&str, String)], detik: u32) -> String {
        let kini = Utc::now();
        let waktu = kini.format("%Y%m%dT%H%M%SZ").to_string();
        let hari = &waktu[..8];
        let host = dasar.split("://").nth(1).unwrap_or(dasar).trim_end_matches('/');
        let mut kepala: Vec<(String, String)> = kepala.iter().map(|(k, v)| (k.to_string(), v.clone())).collect();
        kepala.push(("host".into(), host.into()));
        kepala.sort();
        let nama_kepala = kepala.iter().map(|k| k.0.as_str()).collect::<Vec<_>>().join(";");
        let lingkup = format!("{hari}/{}/s3/aws4_request", self.wilayah);
        let mut q: Vec<(String, String)> = kueri.iter().map(|(k, v)| (sandi(k, false), sandi(v, false))).collect();
        for (k, v) in [
            ("X-Amz-Algorithm", "AWS4-HMAC-SHA256".to_string()),
            ("X-Amz-Credential", format!("{}/{lingkup}", self.kunci)),
            ("X-Amz-Date", waktu.clone()),
            ("X-Amz-Expires", detik.to_string()),
            ("X-Amz-SignedHeaders", nama_kepala.clone()),
        ] { q.push((k.into(), sandi(&v, false))); }
        q.sort();
        let q = q.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("&");
        let jalur = sandi(jalur, true);
        let kanonik = format!("{metode}\n{jalur}\n{q}\n{}\n{nama_kepala}\nUNSIGNED-PAYLOAD",
            kepala.iter().map(|(k, v)| format!("{k}:{v}\n")).collect::<String>());
        let untuk_ttd = format!("AWS4-HMAC-SHA256\n{waktu}\n{lingkup}\n{}", hex::encode(Sha256::digest(kanonik)));
        let k = hmac(format!("AWS4{}", self.rahasia).as_bytes(), hari);
        let k = hmac(&hmac(&hmac(&k, &self.wilayah), "s3"), "aws4_request");
        format!("{}{jalur}?{q}&X-Amz-Signature={}", dasar.trim_end_matches('/'), hex::encode(hmac(&k, &untuk_ttd)))
    }

    /// Tautan PUT 5 menit, terkunci pada tipe dan ukuran berkas yang diumumkan.
    pub fn tautan_unggah(&self, kunci: &str, tipe: &str, ukuran: u64) -> String {
        self.tanda_tangani(&self.unggah, "PUT", &format!("/{}/{kunci}", self.bucket), &[],
            &[("content-type", tipe.into()), ("content-length", ukuran.to_string())], 300)
    }

    pub fn alamat(&self, kunci: &str) -> String {
        format!("{}/{kunci}", self.publik.trim_end_matches('/'))
    }

    /// Membuat bucket (bila belum ada) dan membuka akses baca tekstur.
    pub async fn siapkan(&self) -> Result<(), String> {
        let klien = reqwest::Client::new();
        let jalur = format!("/{}", self.bucket);
        let r = klien.put(self.tanda_tangani(&self.dalam, "PUT", &jalur, &[], &[], 60)).send().await.map_err(|e| e.to_string())?;
        if !r.status().is_success() && r.status() != 409 {
            return Err(format!("membuat bucket: {}", r.status()));
        }
        let kebijakan = format!(
            r#"{{"Version":"2012-10-17","Statement":[{{"Effect":"Allow","Principal":{{"AWS":["*"]}},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::{}/tekstur/*"]}}]}}"#,
            self.bucket);
        let r = klien.put(self.tanda_tangani(&self.dalam, "PUT", &jalur, &[("policy", "")], &[], 60)).body(kebijakan)
            .send().await.map_err(|e| e.to_string())?;
        if r.status().is_success() { Ok(()) } else { Err(format!("kebijakan bucket: {}", r.status())) }
    }
}
