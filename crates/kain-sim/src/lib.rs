//! Membentuk geometri lipatan kain untuk preview 3D.
//!
//! Panjang kain sebuah panel tetap; ketika panel dirapatkan, lebar tiap lipatan
//! mengecil sehingga kedalamannya membesar. Titik asal panel ada di tepi atas,
//! `x` dari 0 sampai lebar panel, `y` turun ke bawah, `z` ke arah ruangan.
//! UV disimpan dalam meter kain agar ukuran corak selalu benar.

use std::f32::consts::{PI, TAU};
use wasm_bindgen::prelude::*;

struct Karakter {
    /// Lebar satu lipatan saat gorden tertutup, meter.
    lebar_lipatan: f32,
    /// Panjang kain dibagi lebar jadi.
    kelebatan: f32,
    /// Kedalaman di pita atas dibanding di bawah (0 = pita rata).
    pita: f32,
    /// 1 = lekuk bulat (sinus), makin besar makin runcing seperti kerut jepit.
    runcing: f32,
}

fn karakter(jenis: &str) -> Karakter {
    match jenis {
        "smokring" => Karakter { lebar_lipatan: 0.19, kelebatan: 1.7, pita: 0.95, runcing: 1.0 },
        "kupu_kupu" => Karakter { lebar_lipatan: 0.13, kelebatan: 2.1, pita: 0.28, runcing: 1.7 },
        "vitrase" => Karakter { lebar_lipatan: 0.09, kelebatan: 1.9, pita: 0.55, runcing: 1.1 },
        // roller & roman: satu lembar rata, lipatannya dibentuk ke arah tegak
        "roller" | "roman" => Karakter { lebar_lipatan: 0.0, kelebatan: 1.0, pita: 0.0, runcing: 1.0 },
        _ => Karakter { lebar_lipatan: 0.15, kelebatan: 1.9, pita: 0.6, runcing: 1.2 },
    }
}

/// Jumlah lipatan = lebar jadi / lebar satu lipatan menurut jenis gorden.
#[wasm_bindgen]
pub fn jumlah_lipatan(lebar_m: f32, jenis: &str) -> u32 {
    let k = karakter(jenis);
    if k.lebar_lipatan == 0.0 { 0 } else { (lebar_m / k.lebar_lipatan).round().max(2.0) as u32 }
}

#[wasm_bindgen]
pub struct Lipatan {
    jumlah: u32,
    posisi: Vec<f32>,
    normal: Vec<f32>,
    uv: Vec<f32>,
    indeks: Vec<u32>,
}

#[wasm_bindgen]
impl Lipatan {
    #[wasm_bindgen(getter)]
    pub fn jumlah(&self) -> u32 { self.jumlah }
    #[wasm_bindgen(getter)]
    pub fn posisi(&self) -> Vec<f32> { self.posisi.clone() }
    #[wasm_bindgen(getter)]
    pub fn normal(&self) -> Vec<f32> { self.normal.clone() }
    #[wasm_bindgen(getter)]
    pub fn uv(&self) -> Vec<f32> { self.uv.clone() }
    #[wasm_bindgen(getter)]
    pub fn indeks(&self) -> Vec<u32> { self.indeks.clone() }
}

/// `lebar_m`: lebar jadi panel saat tertutup. `rapat`: 0 tertutup, 1 terbuka penuh.
#[wasm_bindgen]
pub fn hitung_lipatan(lebar_m: f32, tinggi_m: f32, jenis: &str, rapat: f32) -> Lipatan {
    let lebar = lebar_m.clamp(0.1, 14.0);
    let tinggi = tinggi_m.clamp(0.1, 6.0);
    let rapat = rapat.clamp(0.0, 1.0);
    match jenis {
        "roman" => roman(lebar, tinggi, rapat),
        "roller" => {
            let t = tinggi * (1.0 - 0.88 * rapat);
            // kain yang tergulung hilang dari atas, jadi corak ikut naik
            susun(8, 8, 0, |s, t0| [s * lebar, -t0 * t, 0.0], |s, t0| [s * lebar, tinggi - t + t0 * t])
        }
        _ => tirai(lebar, tinggi, jenis, rapat),
    }
}

fn tirai(lebar: f32, tinggi: f32, jenis: &str, rapat: f32) -> Lipatan {
    let k = karakter(jenis);
    let n = jumlah_lipatan(lebar, jenis);
    let nf = n as f32;
    // lebar terkumpul: tiap lipatan butuh sekitar 2,6 cm di rel
    let terkumpul = (nf * 0.026).clamp(lebar * 0.14, lebar * 0.4);
    let l = lebar + (terkumpul - lebar) * rapat;
    let panjang_kain = lebar * k.kelebatan;
    // amplitudo dari panjang busur: seperempat gelombang kira-kira segitiga siku-siku
    let seperempat_kain = panjang_kain / nf / 4.0;
    let seperempat_lebar = l / nf / 4.0;
    let amp = (seperempat_kain * seperempat_kain - seperempat_lebar * seperempat_lebar)
        .max(0.0).sqrt() * 0.82;
    let amp = amp.min(0.11);

    let kolom = (n * 10).clamp(48, 420);
    let baris = if kolom > 260 { 12 } else { 18 };
    let ayun = move |s: f32| (s * 7.3).sin() * 0.6 + (s * 17.9 + 1.7).sin() * 0.4;

    susun(
        kolom, baris, n,
        move |s, t| {
            let fase = s * nf * TAU;
            let g = fase.sin();
            let g = g.signum() * g.abs().powf(1.0 / k.runcing);
            // pita atas lebih rapi, kain di bawahnya jatuh bebas
            let jatuh = 1.0 - (-t * tinggi * 4.0).exp();
            let kedalaman = amp * (k.pita + (1.0 - k.pita) * jatuh);
            let geser = ayun(s) * 0.012 * jatuh * (l / nf / 0.12).min(1.2);
            let kelim = ayun(s + 0.3) * 0.004 * t;
            [s * l + geser * (PI * s).sin(), -t * tinggi + kelim, g * kedalaman * (1.0 + 0.12 * ayun(s) * jatuh)]
        },
        move |s, t| [s * panjang_kain, t * tinggi],
    )
}

fn roman(lebar: f32, tinggi: f32, rapat: f32) -> Lipatan {
    let n = (tinggi / 0.28).round().max(2.0);
    // tertutup pun kain roman menyimpan lekuk tipis di tiap tulangan
    let t_jadi = tinggi * (1.0 - 0.72 * rapat);
    let tekuk = 0.012 + 0.075 * rapat;
    let mut l = susun(
        10, (n as u32 * 9).min(170), n as u32,
        move |s, t| {
            let p = (t * n).fract();
            let ke = (t * n).floor();
            // tiap ruas menggantung melewati tulangan di bawahnya
            let turun = (ke + p) / n * t_jadi + (PI * p).sin() * 0.05 * rapat;
            let z = (PI * p).sin().powf(0.8) * tekuk + (1.0 - t) * 0.03 * rapat;
            [s * lebar, -turun, z]
        },
        move |s, t| [s * lebar, t * tinggi],
    );
    l.jumlah = n as u32;
    l
}

fn susun(
    kolom: u32, baris: u32, jumlah: u32,
    titik: impl Fn(f32, f32) -> [f32; 3],
    kain: impl Fn(f32, f32) -> [f32; 2],
) -> Lipatan {
    let total = ((kolom + 1) * (baris + 1)) as usize;
    let mut posisi = Vec::with_capacity(total * 3);
    let mut normal = Vec::with_capacity(total * 3);
    let mut uv = Vec::with_capacity(total * 2);
    let mut indeks = Vec::with_capacity((kolom * baris * 6) as usize);
    let (ds, dt) = (0.35 / kolom as f32, 0.35 / baris as f32);
    for b in 0..=baris {
        let t = b as f32 / baris as f32;
        for c in 0..=kolom {
            let s = c as f32 / kolom as f32;
            posisi.extend_from_slice(&titik(s, t));
            // turunan terpusat; di tepi sampelnya dijepit ke dalam panel
            let (s0, s1) = ((s - ds).max(0.0), (s + ds).min(1.0));
            let (t0, t1) = ((t - dt).max(0.0), (t + dt).min(1.0));
            let (a, z) = (titik(s0, t), titik(s1, t));
            let (u, w) = (titik(s, t0), titik(s, t1));
            let e = [z[0] - a[0], z[1] - a[1], z[2] - a[2]];
            let f = [u[0] - w[0], u[1] - w[1], u[2] - w[2]];
            let v = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
            let p = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt().max(1e-9);
            normal.extend_from_slice(&[v[0] / p, v[1] / p, v[2] / p]);
            uv.extend_from_slice(&kain(s, t));
            if b < baris && c < kolom {
                let i = b * (kolom + 1) + c;
                let j = i + kolom + 1;
                indeks.extend_from_slice(&[i, j, i + 1, i + 1, j, j + 1]);
            }
        }
    }
    Lipatan { jumlah, posisi, normal, uv, indeks }
}

#[cfg(test)]
mod tests {
    use super::*;

    const JENIS: [&str; 6] = ["polos", "smokring", "kupu_kupu", "vitrase", "roller", "roman"];

    #[test]
    fn semua_angka_berhingga_dan_normal_menghadap_ruangan() {
        for j in JENIS {
            for (l, t) in [(0.25, 0.5), (1.2, 2.6), (6.0, 5.0)] {
                for r in [0.0, 0.5, 1.0] {
                    let p = hitung_lipatan(l, t, j, r);
                    assert!(p.posisi.iter().chain(&p.normal).chain(&p.uv).all(|v| v.is_finite()), "{j}");
                    // kain roman yang terangkat terlipat ke belakang, jadi sebagian normalnya wajar membelakangi
                    if j == "roman" && r > 0.0 { continue; }
                    let depan = p.normal.chunks(3).filter(|n| n[2] > 0.0).count();
                    assert!(depan * 10 > p.normal.len() / 3 * 7, "{j} {l} {t} {r}: {depan}");
                }
            }
        }
    }

    #[test]
    fn panel_menyempit_saat_dibuka_dan_lipatan_ikut_lebar() {
        let lebar = |r| hitung_lipatan(1.5, 2.6, "polos", r).posisi.chunks(3).map(|p| p[0]).fold(0.0, f32::max);
        assert!((lebar(0.0) - 1.5).abs() < 0.03);
        assert!(lebar(1.0) < 0.7);
        assert!(jumlah_lipatan(3.0, "polos") > jumlah_lipatan(1.5, "polos"));
    }

    #[test]
    fn anggaran_segitiga_terjaga() {
        // jendela terlebar: dua panel utama dan dua panel vitrase
        let utama = hitung_lipatan(6.1, 5.0, "kupu_kupu", 0.0).indeks.len() / 3;
        let vitrase = hitung_lipatan(6.1, 5.0, "vitrase", 0.0).indeks.len() / 3;
        assert!(2 * (utama + vitrase) < 70_000, "{}", 2 * (utama + vitrase));
    }
}
