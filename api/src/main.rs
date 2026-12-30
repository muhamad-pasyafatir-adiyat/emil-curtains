mod admin;
mod galat;
mod keamanan;
mod publik;
mod simpanan;

use std::{net::SocketAddr, sync::Arc, time::Duration};

use axum::{extract::DefaultBodyLimit, routing::{get, patch, post, put}, Router};
use sqlx::{postgres::PgPoolOptions, PgPool};
use tower_http::trace::TraceLayer;

use crate::{keamanan::{acak_sandi, Pembatas, Tantangan}, simpanan::Simpanan};

pub struct Isi {
    pub db: PgPool,
    pub rahasia: String,
    pub hash_kosong: String,
    pub pembatas: Pembatas,
    pub tantangan: Tantangan,
    pub simpanan: Simpanan,
}
pub type Aplikasi = Arc<Isi>;

fn env(nama: &str) -> String {
    std::env::var(nama).unwrap_or_else(|_| panic!("variabel lingkungan {nama} belum diisi"))
}

fn rute(app: Aplikasi) -> Router {
    Router::new()
        .route("/health", get(publik::sehat))
        .route("/catalog", get(publik::katalog))
        .route("/areas", get(publik::area))
        .route("/anti-robot", get(publik::anti_robot))
        .route("/quote", post(publik::quote))
        .route("/orders", post(publik::buat_pesanan))
        .route("/orders/{kode}", get(publik::lihat_pesanan))
        .route("/surveys", post(publik::buat_survei))
        .route("/auth/login", post(publik::masuk))
        .route("/auth/me", get(publik::saya))
        .route("/admin/summary", get(admin::beranda))
        .route("/admin/variants", get(admin::kombinasi).patch(admin::ubah_kombinasi))
        .route("/admin/pricing", put(admin::ubah_aturan).get(admin::aturan_harga))
        .route("/admin/orders", get(admin::daftar_pesanan))
        .route("/admin/orders/{id}", get(admin::detail_pesanan).patch(admin::ubah_pesanan))
        .route("/admin/surveys", get(admin::daftar_survei))
        .route("/admin/surveys/{id}", patch(admin::ubah_survei))
        .route("/admin/users", get(admin::daftar_pengguna).post(admin::tambah_pengguna))
        .route("/admin/users/{id}", patch(admin::ubah_pengguna))
        .route("/admin/uploads", post(admin::unggah))
        // types, patterns, colors, areas
        .route("/admin/{tabel}", get(admin::daftar).post(admin::tambah))
        .route("/admin/{tabel}/{id}", patch(admin::ubah).delete(admin::hapus))
        .layer(DefaultBodyLimit::max(512 * 1024))
        .layer(TraceLayer::new_for_http())
        .with_state(app)
}

#[tokio::main]
async fn main() {
    // `api sehat` dipakai healthcheck kontainer
    if std::env::args().nth(1).as_deref() == Some("sehat") {
        let ok = reqwest::get("http://127.0.0.1:8080/api/v1/health").await.is_ok_and(|r| r.status().is_success());
        std::process::exit(i32::from(!ok));
    }
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into())).init();

    let rahasia = env("JWT_SECRET");
    assert!(rahasia.len() >= 32, "JWT_SECRET minimal 32 karakter");
    let db = PgPoolOptions::new().max_connections(10).acquire_timeout(Duration::from_secs(10))
        .connect(&env("DATABASE_URL")).await.expect("gagal terhubung ke PostgreSQL");
    sqlx::migrate!().run(&db).await.expect("migrasi gagal");
    akun_pertama(&db).await;

    let app = Arc::new(Isi {
        db, rahasia,
        hash_kosong: acak_sandi("bukan-sandi-siapa-pun").unwrap(),
        pembatas: Pembatas::default(),
        tantangan: Tantangan::default(),
        simpanan: Simpanan {
            unggah: env("S3_UPLOAD_URL"), dalam: env("S3_INTERNAL_URL"), publik: env("S3_PUBLIC_URL"),
            bucket: env("S3_BUCKET"), wilayah: std::env::var("S3_REGION").unwrap_or_else(|_| "us-east-1".into()),
            kunci: env("S3_ACCESS_KEY"), rahasia: env("S3_SECRET_KEY"),
        },
    });
    let a = app.clone();
    tokio::spawn(async move {
        for _ in 0..20 {
            match a.simpanan.siapkan().await {
                Ok(()) => return tracing::info!("object storage siap"),
                Err(e) => tracing::warn!("object storage belum siap: {e}"),
            }
            tokio::time::sleep(Duration::from_secs(3)).await;
        }
    });

    let alamat = std::env::var("LISTEN").unwrap_or_else(|_| "0.0.0.0:8080".into());
    let pendengar = tokio::net::TcpListener::bind(&alamat).await.expect("alamat tidak bisa dipakai");
    tracing::info!("API berjalan di {alamat}");
    axum::serve(pendengar, Router::new().nest("/api/v1", rute(app)).into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(async {
            let mut henti = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).unwrap();
            tokio::select! { _ = henti.recv() => {}, _ = tokio::signal::ctrl_c() => {} }
        }).await.unwrap();
}

/// Membuat akun pemilik dari variabel lingkungan bila belum ada pengguna sama sekali.
async fn akun_pertama(db: &PgPool) {
    let ada: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM admin_user)").fetch_one(db).await.unwrap();
    if ada { return; }
    let hash = acak_sandi(&env("OWNER_PASSWORD")).unwrap_or_else(|g| panic!("OWNER_PASSWORD: {}", g.pesan));
    sqlx::query("INSERT INTO admin_user (nama, email, peran, kata_sandi_hash) VALUES ('Pemilik', lower($1), 'pemilik', $2)")
        .bind(env("OWNER_EMAIL")).bind(hash).execute(db).await.expect("gagal membuat akun pemilik");
    tracing::info!("akun pemilik pertama dibuat");
}
