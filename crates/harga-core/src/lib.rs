//! Satu-satunya tempat rumus harga gorden ditulis.
//!
//! Dipakai dua kali: di browser (lewat `harga-wasm`) dan di API Axum.
//! `H = L × P_k × max(1, T / T_baku)`, dihitung dengan bilangan bulat supaya
//! hasilnya identik di kedua sisi, lalu dibulatkan ke atas.

use serde::{Deserialize, Serialize};

pub const LEBAR_MIN_CM: u32 = 50;
pub const LEBAR_MAKS_CM: u32 = 1200;
pub const TINGGI_MIN_CM: u32 = 50;
pub const TINGGI_MAKS_CM: u32 = 500;
pub const JUMLAH_MAKS: u32 = 50;

/// Aturan yang berlaku untuk semua jenis kain (tabel `pricing_rule`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AturanHarga {
    pub tinggi_baku_cm: u32,
    pub lebar_minimum_cm: u32,
    /// Hasil dibulatkan ke atas ke kelipatan ini, dalam rupiah.
    pub pembulatan: u64,
    /// Biaya tetap per jendela, dalam rupiah. Bawaan 0.
    #[serde(default)]
    pub biaya_tambahan: u64,
}

impl Default for AturanHarga {
    fn default() -> Self {
        Self { tinggi_baku_cm: 280, lebar_minimum_cm: 100, pembulatan: 10_000, biaya_tambahan: 0 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Jendela {
    pub lebar_cm: u32,
    pub tinggi_cm: u32,
    pub jumlah: u32,
    /// Tarif jenis kain terpilih, rupiah per meter lebar.
    pub tarif_per_meter: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Baris {
    pub harga_satuan: u64,
    pub harga_baris: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rincian {
    pub baris: Vec<Baris>,
    pub total: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Galat {
    LebarDiLuarBatas,
    TinggiDiLuarBatas,
    JumlahDiLuarBatas,
    TarifKosong,
    AturanTidakSah,
}

impl Galat {
    pub fn kode(self) -> &'static str {
        match self {
            Galat::LebarDiLuarBatas => "lebar_di_luar_batas",
            Galat::TinggiDiLuarBatas => "tinggi_di_luar_batas",
            Galat::JumlahDiLuarBatas => "jumlah_di_luar_batas",
            Galat::TarifKosong => "tarif_kosong",
            Galat::AturanTidakSah => "aturan_tidak_sah",
        }
    }
}

impl std::fmt::Display for Galat {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.kode())
    }
}
impl std::error::Error for Galat {}

pub fn validasi_ukuran(lebar_cm: u32, tinggi_cm: u32) -> Result<(), Galat> {
    if !(LEBAR_MIN_CM..=LEBAR_MAKS_CM).contains(&lebar_cm) {
        return Err(Galat::LebarDiLuarBatas);
    }
    if !(TINGGI_MIN_CM..=TINGGI_MAKS_CM).contains(&tinggi_cm) {
        return Err(Galat::TinggiDiLuarBatas);
    }
    Ok(())
}

pub fn harga_satuan(j: &Jendela, a: &AturanHarga) -> Result<u64, Galat> {
    validasi_ukuran(j.lebar_cm, j.tinggi_cm)?;
    if a.tinggi_baku_cm == 0 || a.pembulatan == 0 {
        return Err(Galat::AturanTidakSah);
    }
    if j.tarif_per_meter == 0 {
        return Err(Galat::TarifKosong);
    }
    let lebar = u128::from(j.lebar_cm.max(a.lebar_minimum_cm));
    let tinggi = u128::from(j.tinggi_cm.max(a.tinggi_baku_cm));
    // harga = pembilang / penyebut; pembagian ditunda sampai akhir agar tidak ada galat pembulatan
    let penyebut = 100 * u128::from(a.tinggi_baku_cm);
    let pembilang = lebar * u128::from(j.tarif_per_meter) * tinggi
        + u128::from(a.biaya_tambahan) * penyebut;
    let kelipatan = u128::from(a.pembulatan);
    let hasil = pembilang.div_ceil(penyebut * kelipatan) * kelipatan;
    u64::try_from(hasil).map_err(|_| Galat::AturanTidakSah)
}

pub fn hitung_harga(jendela: &[Jendela], a: &AturanHarga) -> Result<Rincian, Galat> {
    let mut baris = Vec::with_capacity(jendela.len());
    let mut total = 0u64;
    for j in jendela {
        if !(1..=JUMLAH_MAKS).contains(&j.jumlah) {
            return Err(Galat::JumlahDiLuarBatas);
        }
        let harga_satuan = harga_satuan(j, a)?;
        let harga_baris = harga_satuan
            .checked_mul(u64::from(j.jumlah))
            .ok_or(Galat::AturanTidakSah)?;
        total = total.checked_add(harga_baris).ok_or(Galat::AturanTidakSah)?;
        baris.push(Baris { harga_satuan, harga_baris });
    }
    Ok(Rincian { baris, total })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn h(l: u32, t: u32, p: u64) -> u64 {
        let j = Jendela { lebar_cm: l, tinggi_cm: t, jumlah: 1, tarif_per_meter: p };
        harga_satuan(&j, &AturanHarga::default()).unwrap()
    }

    #[test]
    fn contoh_di_prd() {
        assert_eq!(h(240, 260, 500_000), 1_200_000);
        assert_eq!(h(300, 340, 750_000), 2_740_000);
        assert_eq!(h(200, 280, 1_300_000), 2_600_000);
        assert_eq!(h(240, 260, 750_000), 1_800_000);
    }

    #[test]
    fn lebar_di_bawah_satu_meter_dihitung_satu_meter() {
        assert_eq!(h(50, 200, 750_000), h(100, 200, 750_000));
        assert_eq!(h(99, 200, 750_000), 750_000);
    }

    #[test]
    fn tinggi_baku_tidak_menambah_harga() {
        assert_eq!(h(200, 50, 750_000), h(200, 280, 750_000));
        assert!(h(200, 281, 750_000) > h(200, 280, 750_000));
    }

    #[test]
    fn dibulatkan_ke_atas_dan_tidak_melompat_saat_pas() {
        assert_eq!(h(101, 200, 500_000), 510_000); // 505.000
        assert_eq!(h(102, 200, 500_000), 510_000); // pas 510.000
    }

    #[test]
    fn batas_input() {
        assert_eq!(validasi_ukuran(49, 200), Err(Galat::LebarDiLuarBatas));
        assert_eq!(validasi_ukuran(1201, 200), Err(Galat::LebarDiLuarBatas));
        assert_eq!(validasi_ukuran(200, 49), Err(Galat::TinggiDiLuarBatas));
        assert_eq!(validasi_ukuran(200, 501), Err(Galat::TinggiDiLuarBatas));
        assert!(validasi_ukuran(50, 50).is_ok() && validasi_ukuran(1200, 500).is_ok());
    }

    #[test]
    fn jumlah_dan_total() {
        let j = |n| Jendela { lebar_cm: 240, tinggi_cm: 260, jumlah: n, tarif_per_meter: 500_000 };
        let r = hitung_harga(&[j(3), j(1)], &AturanHarga::default()).unwrap();
        assert_eq!(r.baris[0].harga_baris, 3_600_000);
        assert_eq!(r.total, 4_800_000);
        assert_eq!(hitung_harga(&[j(0)], &AturanHarga::default()), Err(Galat::JumlahDiLuarBatas));
    }
}
