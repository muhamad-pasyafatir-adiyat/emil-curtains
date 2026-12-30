import type { Bahasa } from "./tipe"

const id = {
  nav: { katalog: "Katalog", rancang: "Rancang gorden", survei: "Survei gratis", panduan: "Cara mengukur", keranjang: "Keranjang", gelap: "Ganti mode terang atau gelap", menu: "Menu", lewati: "Langsung ke isi" },
  beranda: {
    judul: "Ukur jendelanya, lihat gordennya, tahu harganya.",
    sub: "Geser meteran di bawah. Gorden melebar, harga ikut berubah, dan Anda belum perlu bertanya ke siapa pun.",
    lebar: "Lebar jendela", pilihJenis: "Jenis kain", estimasi: "Estimasi", tinggi: "untuk tinggi sampai 2,8 m",
    rancang: "Rancang dalam 3D", katalogJudul: "Pilih cara menutup jendela",
    katalogSub: "Tarif dihitung per meter lebar jendela, bukan per meter persegi.",
    semua: "Lihat semua jenis",
    surveiJudul: "Kami yang datang mengukur",
    surveiIsi: "Gratis di Makassar, Kotamobagu, dan Labuan Bajo, setiap hari pukul 07.00 sampai 22.00 WITA. Harga final ditetapkan setelah jendela diukur di lokasi.",
    surveiTombol: "Minta survei gratis", luar: "Di kota lain? Ukur sendiri dengan panduan kami",
    termasukJudul: "Yang sudah termasuk", belumJudul: "Yang belum termasuk",
  },
  termasuk: ["Kain sesuai jenis, motif, dan warna terpilih", "Vitrase, pada paket yang menyertakannya", "Jasa jahit dan kerut", "Rel besi beserta bracket dan pengait", "Pemasangan di lokasi dalam area layanan"],
  belum: ["Pembongkaran rangka gorden lama yang sudah rusak", "Perbaikan dinding atau plafon", "Biaya transportasi ke luar tiga area layanan", "Jendela tambahan di luar yang dikonfigurasi"],
  katalog: { judul: "Katalog gorden", sub: "Pilih jenisnya dulu. Motif, warna, dan ukuran diatur di halaman rancang.", perMeter: "per meter", vitrase: "Termasuk vitrase", tanpaVitrase: "Tanpa vitrase", cocok: "Cocok untuk", rancang: "Rancang", tarif: "Tarif", motifAda: "Motif tersedia", warnaAda: "Warna tersedia", lain: "Jenis lain" },
  rancang: {
    judul: "Rancang gorden", jenis: "Jenis", motif: "Motif", warna: "Warna", ukuran: "Ukuran jendela", lebar: "Lebar", tinggi: "Tinggi", jumlah: "Jumlah jendela", ruangan: "Nama ruangan", ruanganContoh: "Ruang tamu",
    estimasi: "Estimasi", final: "Harga final ditetapkan setelah tim mengukur di lokasi.", tambah: "Tambah ke keranjang", simpan: "Simpan perubahan", menghitung: "Menghitung harga",
    warnaLayar: "Warna di layar bisa sedikit berbeda dari kain aslinya. Minta contoh kain lewat WhatsApp, atau pastikan saat survei.",
    luarBatas: "Kami menerima lebar 0,5 sampai 12 meter dan tinggi 0,5 sampai 5 meter. Untuk ukuran lain, minta tim kami mengukur di lokasi.", mintaSurvei: "Minta survei",
    tinggiNaik: "Tinggi di atas 2,8 m menaikkan harga secara proporsional.", lebarMin: "Lebar di bawah 1 m dihitung 1 m.",
    habis: "Kombinasi sebelumnya tidak tersedia, jadi motif atau warnanya kami sesuaikan.",
    gagalHarga: "Harga belum bisa dihitung di perangkat ini. Muat ulang halaman.",
    buka: "Buka gorden", tutup: "Tutup gorden", siang: "Siang", malam: "Malam", perbesar: "Perbesar", perkecil: "Perkecil", awal: "Kembali ke tampilan awal",
    memuat: "Menyiapkan preview 3D", petunjuk: "Geser untuk memutar", statis: "Perangkat ini tidak mendukung preview 3D, jadi yang tampil gambar biasa.",
    label3d: "Preview 3D gorden. Tombol panah memutar, tambah dan kurang mengubah jarak.", kurang: "Kurangi", tambahi: "Tambah",
  },
  keranjang: { judul: "Keranjang", kosong: "Belum ada gorden di keranjang.", kosongAksi: "Rancang gorden pertama", total: "Estimasi total", lanjut: "Lanjut pesan", lagi: "Tambah jendela lain", ubah: "Ubah", hapus: "Hapus", jendela: "jendela", tidakAda: "Kombinasi ini sudah tidak tersedia. Ubah atau hapus dulu.", ditambah: "Masuk ke keranjang", disimpan: "Perubahan disimpan" },
  pesan: {
    judul: "Kirim pesanan", sub: "Pesanan kami catat dulu, lalu WhatsApp terbuka dengan rincian yang siap dikirim.", data: "Data Anda", nama: "Nama", telepon: "Nomor WhatsApp", kota: "Kota", kotaLain: "Kota lain", namaKota: "Nama kota", alamat: "Alamat lengkap", catatan: "Catatan (tidak wajib)",
    surveiMau: "Minta tim datang mengukur, gratis", tanggal: "Tanggal survei", jam: "Jam (WITA)", pilihJam: "Pilih jam",
    luarArea: "Survei gratis belum ada di kota Anda. Kami siapkan penawaran berdasarkan ukuran yang Anda masukkan; pemasangan dihitung terpisah.", panduan: "Baca panduan mengukur sendiri",
    kirim: "Simpan dan buka WhatsApp", mengirim: "Menyimpan pesanan", tanpaBayar: "Tidak ada pembayaran di website ini. Pembayaran diatur bersama admin.",
    hargaBerubah: "Toko baru saja memperbarui harga. Total sekarang {total}. Periksa lagi, lalu kirim ulang.",
  },
  survei: { judul: "Survei dan ukur gratis", sub: "Pilih kota Anda untuk melihat apakah tim kami bisa datang.", ada: "Tim kami melayani {kota}. Survei, ukur, dan pemasangan sudah termasuk harga gorden.", tidak: "Kami belum punya tim survei di sana. Anda tetap bisa memesan: ukur sendiri dengan panduan, rancang gordennya, lalu minta penawaran.", kirim: "Minta survei gratis", mengirim: "Menyimpan permintaan", penawaran: "Rancang dan minta penawaran" },
  galat: {
    nama: "Isi nama, minimal 2 huruf.", telepon: "Isi nomor yang aktif, misalnya 0857 9248 7884.", kota: "Pilih atau isi kota Anda.", alamat: "Isi alamat supaya tim bisa datang.", tanggal: "Pilih tanggal survei.", jam: "Pilih jam survei.",
    jaringan: "Tidak ada sambungan ke server. Periksa internet lalu coba lagi.", kesalahan_server: "Server gagal menyimpan. Coba lagi sebentar.", terlalu_sering: "Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.", anti_robot_gagal: "Pemeriksaan keamanan gagal. Muat ulang halaman lalu coba lagi.", kombinasi_tidak_tersedia: "Salah satu kombinasi di keranjang sudah tidak tersedia. Ubah atau hapus dulu.", jadwal_tidak_sah: "Waktu survei itu sudah lewat atau di luar jam layanan. Pilih waktu lain.", telepon_tidak_sah: "Nomor telepon tidak dikenali.", di_luar_area: "Kota ini di luar area survei gratis.",
  },
  ringkasan: { judul: "Pesanan {kode}", tersimpan: "Pesanan Anda sudah tercatat. Kirim rinciannya ke WhatsApp supaya admin segera membalas.", tersimpanSurvei: "Permintaan survei sudah tercatat. Kirim ke WhatsApp supaya admin segera memastikan jadwalnya.", wa: "Kirim ke WhatsApp", dibuat: "Dibuat", survei: "Survei", diminta: "Diminta", dijadwalkan: "Dijadwalkan", selesai: "Selesai diukur", status: "Status pesanan", batal: "Pesanan ini dibatalkan.", tidakAda: "Pesanan tidak ditemukan. Periksa lagi kodenya.", total: "Estimasi total" },
  status: { baru: "Baru", dihubungi: "Dihubungi", survei_dijadwalkan: "Survei dijadwalkan", sudah_diukur: "Sudah diukur", produksi: "Produksi", pemasangan: "Pemasangan", selesai: "Selesai", batal: "Dibatalkan" },
  panduan: {
    judul: "Mengukur jendela sendiri", sub: "Siapkan meteran logam dan satu orang untuk membantu. Sepuluh menit cukup untuk satu ruangan.",
    langkah: [
      ["Ukur lebar di tiga titik", "Ukur kusen dari tepi luar kiri ke tepi luar kanan di bagian atas, tengah, dan bawah. Pakai angka terbesar."],
      ["Tambahkan ruang untuk rel", "Tambahkan 10 sampai 15 cm di kiri dan kanan supaya cahaya tidak masuk dari samping. Angka inilah lebar yang dimasukkan di halaman rancang."],
      ["Ukur tinggi dari posisi rel", "Tentukan letak rel, biasanya 10 sampai 15 cm di atas kusen, lalu ukur sampai titik jatuh kain: 1 cm di atas lantai, atau 15 cm di bawah kusen untuk gorden pendek."],
      ["Catat penghalang", "Foto AC, stopkontak, pegangan jendela, atau plafon miring di dekat jendela, lalu kirim lewat WhatsApp bersama pesanan."],
      ["Ukur sekali lagi", "Selisih 2 cm di lebar masih bisa diatur lipatan. Selisih di tinggi langsung terlihat, jadi pastikan angkanya."],
    ],
    lebar: "Lebar", tinggi: "Tinggi", rancang: "Masukkan ukuran saya",
  },
  kaki: { alamat: "Gorden, vitrase, dan blind. Diukur, dijahit, dan dipasang.", wa: "WhatsApp", area: "Area survei gratis", jam: "Setiap hari, 07.00 sampai 22.00 WITA" },
  salah: { judul: "Halaman tidak ditemukan", isi: "Alamatnya mungkin salah ketik atau halamannya sudah dipindah.", pulang: "Ke beranda", gagal: "Halaman gagal dimuat", gagalIsi: "Server belum menjawab. Coba muat ulang.", ulang: "Muat ulang" },
}

type Kamus = typeof id

const en: Kamus = {
  nav: { katalog: "Catalogue", rancang: "Design yours", survei: "Free survey", panduan: "How to measure", keranjang: "Basket", gelap: "Switch light or dark mode", menu: "Menu", lewati: "Skip to content" },
  beranda: {
    judul: "Measure the window, see the curtain, know the price.",
    sub: "Drag the tape below. The curtain widens and the price follows, before you have to ask anyone.",
    lebar: "Window width", pilihJenis: "Fabric type", estimasi: "Estimate", tinggi: "for heights up to 2.8 m",
    rancang: "Design it in 3D", katalogJudul: "Choose how to cover the window",
    katalogSub: "Rates are per metre of window width, not per square metre.",
    semua: "See all types",
    surveiJudul: "We come and measure",
    surveiIsi: "Free in Makassar, Kotamobagu and Labuan Bajo, every day from 07.00 to 22.00 WITA (UTC+8). The final price is set once the window has been measured on site.",
    surveiTombol: "Book a free survey", luar: "Somewhere else? Measure it yourself with our guide",
    termasukJudul: "What is included", belumJudul: "What is not included",
  },
  termasuk: ["Fabric in your chosen type, pattern and colour", "Sheer layer, on packages that include it", "Sewing and pleating", "Steel rail with brackets and hooks", "Installation within our service areas"],
  belum: ["Removing damaged old curtain frames", "Wall or ceiling repairs", "Transport outside our three service areas", "Windows that were not part of the order"],
  katalog: { judul: "Curtain catalogue", sub: "Start with the type. Pattern, colour and size are set on the design page.", perMeter: "per metre", vitrase: "Sheer layer included", tanpaVitrase: "No sheer layer", cocok: "Good for", rancang: "Design", tarif: "Rate", motifAda: "Available patterns", warnaAda: "Available colours", lain: "Other types" },
  rancang: {
    judul: "Design your curtain", jenis: "Type", motif: "Pattern", warna: "Colour", ukuran: "Window size", lebar: "Width", tinggi: "Height", jumlah: "Number of windows", ruangan: "Room name", ruanganContoh: "Living room",
    estimasi: "Estimate", final: "The final price is set after our team measures on site.", tambah: "Add to basket", simpan: "Save changes", menghitung: "Calculating price",
    warnaLayar: "Colours on screen can differ slightly from the fabric. Ask for a sample on WhatsApp, or confirm during the survey.",
    luarBatas: "We accept widths from 0.5 to 12 metres and heights from 0.5 to 5 metres. For other sizes, ask our team to measure on site.", mintaSurvei: "Book a survey",
    tinggiNaik: "Heights above 2.8 m raise the price proportionally.", lebarMin: "Widths under 1 m are charged as 1 m.",
    habis: "That combination is not available, so we adjusted the pattern or colour.",
    gagalHarga: "The price cannot be calculated on this device. Reload the page.",
    buka: "Open curtain", tutup: "Close curtain", siang: "Day", malam: "Night", perbesar: "Zoom in", perkecil: "Zoom out", awal: "Reset view",
    memuat: "Preparing the 3D preview", petunjuk: "Drag to rotate", statis: "This device does not support the 3D preview, so you are seeing a still image.",
    label3d: "3D curtain preview. Arrow keys rotate, plus and minus change the distance.", kurang: "Decrease", tambahi: "Increase",
  },
  keranjang: { judul: "Basket", kosong: "There are no curtains in your basket yet.", kosongAksi: "Design your first curtain", total: "Estimated total", lanjut: "Continue to order", lagi: "Add another window", ubah: "Edit", hapus: "Remove", jendela: "windows", tidakAda: "This combination is no longer available. Edit or remove it first.", ditambah: "Added to basket", disimpan: "Changes saved" },
  pesan: {
    judul: "Send your order", sub: "We save your order first, then WhatsApp opens with the details ready to send.", data: "Your details", nama: "Name", telepon: "WhatsApp number", kota: "City", kotaLain: "Another city", namaKota: "City name", alamat: "Full address", catatan: "Notes (optional)",
    surveiMau: "Have our team come and measure, free of charge", tanggal: "Survey date", jam: "Time (WITA, UTC+8)", pilihJam: "Choose a time",
    luarArea: "Free surveys are not available in your city yet. We will prepare a quote from the sizes you entered; installation is priced separately.", panduan: "Read the measuring guide",
    kirim: "Save and open WhatsApp", mengirim: "Saving your order", tanpaBayar: "Nothing is paid on this website. Payment is arranged with our staff.",
    hargaBerubah: "The shop has just updated its prices. The total is now {total}. Check it, then send again.",
  },
  survei: { judul: "Free survey and measuring", sub: "Choose your city to see whether our team can visit.", ada: "Our team covers {kota}. The survey, measuring and installation are included in the curtain price.", tidak: "We do not have a survey team there yet. You can still order: measure with our guide, design the curtain, then ask for a quote.", kirim: "Book a free survey", mengirim: "Saving your request", penawaran: "Design and request a quote" },
  galat: {
    nama: "Enter your name, at least 2 letters.", telepon: "Enter an active number, for example +62 857 9248 7884.", kota: "Choose or enter your city.", alamat: "Enter an address so our team can visit.", tanggal: "Choose a survey date.", jam: "Choose a survey time.",
    jaringan: "Cannot reach the server. Check your connection and try again.", kesalahan_server: "The server could not save this. Try again shortly.", terlalu_sering: "Too many attempts. Wait a minute and try again.", anti_robot_gagal: "The security check failed. Reload the page and try again.", kombinasi_tidak_tersedia: "A combination in your basket is no longer available. Edit or remove it first.", jadwal_tidak_sah: "That survey time has passed or is outside service hours. Choose another.", telepon_tidak_sah: "That phone number was not recognised.", di_luar_area: "This city is outside our free survey area.",
  },
  ringkasan: { judul: "Order {kode}", tersimpan: "Your order is saved. Send the details on WhatsApp so our staff can reply.", tersimpanSurvei: "Your survey request is saved. Send it on WhatsApp so our staff can confirm the time.", wa: "Send on WhatsApp", dibuat: "Created", survei: "Survey", diminta: "Requested", dijadwalkan: "Scheduled", selesai: "Measured", status: "Order status", batal: "This order was cancelled.", tidakAda: "Order not found. Check the code and try again.", total: "Estimated total" },
  status: { baru: "New", dihubungi: "Contacted", survei_dijadwalkan: "Survey scheduled", sudah_diukur: "Measured", produksi: "In production", pemasangan: "Installation", selesai: "Done", batal: "Cancelled" },
  panduan: {
    judul: "Measure the window yourself", sub: "You need a steel tape and one helper. Ten minutes is enough for a room.",
    langkah: [
      ["Measure the width at three points", "Measure the frame from outer edge to outer edge at the top, middle and bottom. Use the largest figure."],
      ["Add room for the rail", "Add 10 to 15 cm on the left and right so light does not leak in from the sides. This is the width to enter on the design page."],
      ["Measure the height from the rail", "Decide where the rail goes, usually 10 to 15 cm above the frame, then measure to where the fabric ends: 1 cm above the floor, or 15 cm below the frame for short curtains."],
      ["Note any obstacles", "Take photos of air conditioners, sockets, window handles or a sloped ceiling near the window and send them on WhatsApp with your order."],
      ["Measure once more", "A 2 cm difference in width can be absorbed by the folds. A difference in height shows straight away, so check that figure."],
    ],
    lebar: "Width", tinggi: "Height", rancang: "Enter my measurements",
  },
  kaki: { alamat: "Curtains, sheers and blinds. Measured, sewn and installed.", wa: "WhatsApp", area: "Free survey areas", jam: "Every day, 07.00 to 22.00 WITA (UTC+8)" },
  salah: { judul: "Page not found", isi: "The address may be mistyped, or the page has moved.", pulang: "Go to the homepage", gagal: "This page did not load", gagalIsi: "The server has not answered. Try reloading.", ulang: "Reload" },
}

export const teks: Record<Bahasa, Kamus> = { id, en }

/** Kolom katalog dalam bahasa aktif. */
export const nama = (x: { nama: string; nama_en: string }, lang: Bahasa) => (lang === "en" ? x.nama_en : x.nama)
export const pesanGalat = (kode: string, lang: Bahasa) =>
  (teks[lang].galat as Record<string, string>)[kode] ?? teks[lang].galat.kesalahan_server
