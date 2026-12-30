//! Pembungkus tipis `harga-core` untuk browser. Tidak ada rumus di sini.

use harga_core::{AturanHarga, Jendela};
use serde_wasm_bindgen::{from_value, Serializer};
use wasm_bindgen::prelude::*;

/// Masukan: daftar jendela dan aturan harga. Keluaran: `{ baris, total }`.
/// Melempar kode kesalahan (mis. `lebar_di_luar_batas`) jika masukan ditolak.
#[wasm_bindgen]
pub fn hitung_harga(jendela: JsValue, aturan: JsValue) -> Result<JsValue, JsValue> {
    let jendela: Vec<Jendela> = from_value(jendela)?;
    let aturan: AturanHarga = from_value(aturan)?;
    let rincian = harga_core::hitung_harga(&jendela, &aturan)
        .map_err(|g| JsValue::from_str(g.kode()))?;
    use harga_core::Rincian;
    fn ke_js(r: &Rincian) -> Result<JsValue, serde_wasm_bindgen::Error> {
        serde::Serialize::serialize(r, &Serializer::json_compatible())
    }
    Ok(ke_js(&rincian)?)
}

/// `undefined` bila lolos, kode kesalahan bila tidak.
#[wasm_bindgen]
pub fn validasi_ukuran(lebar_cm: u32, tinggi_cm: u32) -> Option<String> {
    harga_core::validasi_ukuran(lebar_cm, tinggi_cm).err().map(|g| g.kode().to_owned())
}
