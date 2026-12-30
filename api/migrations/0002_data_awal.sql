-- Data awal dari PRD 1.1. Tarif adalah angka contoh; pemilik menggantinya lewat dashboard.
INSERT INTO pricing_rule (tinggi_baku_m, lebar_minimum_m, pembulatan) VALUES (2.8, 1, 10000);

INSERT INTO service_area (kota, provinsi) VALUES
  ('Makassar', 'Sulawesi Selatan'), ('Kotamobagu', 'Sulawesi Utara'), ('Labuan Bajo', 'Nusa Tenggara Timur');

INSERT INTO curtain_type (urutan, nama, nama_en, slug, deskripsi, deskripsi_en, cocok_untuk, cocok_untuk_en, harga_per_meter, vitrase_termasuk, model_3d, tembus_cahaya) VALUES
 (1,'Blackout','Blackout','blackout','Menahan cahaya hampir penuh','Blocks almost all light','Kamar tidur, ruang menonton','Bedrooms, media rooms',750000,true,'polos',2),
 (2,'Semi-blackout (dimout)','Dimout','semi-blackout','Meredam cahaya, ruangan tetap terang','Softens the light and keeps the room bright','Ruang keluarga','Living rooms',650000,true,'polos',24),
 (3,'Vitrase (sheer)','Sheer','vitrase','Tipis dan tembus pandang','Thin and see-through','Lapisan dalam, bisa dipesan sendiri','Inner layer, can be ordered on its own',500000,false,'vitrase',80),
 (4,'Smokring (eyelet)','Eyelet','smokring','Lubang ring logam, lipatan besar dan rapi','Metal eyelets with large, even folds','Gaya modern, rel pipa','Modern rooms with a curtain pole',750000,true,'smokring',12),
 (5,'Kupu-kupu','Pinch pleat','kupu-kupu','Kerut rapat di bagian atas, kesan mewah','Tight pleats along the top for a formal look','Ruang tamu formal','Formal sitting rooms',900000,true,'kupu_kupu',12),
 (6,'Roman shade','Roman shade','roman-shade','Kain terlipat bertingkat saat ditarik naik','Fabric that stacks in tiers when raised','Jendela kecil dan sedang','Small and medium windows',1000000,false,'roman',26),
 (7,'Roller blind','Roller blind','roller-blind','Satu lembar kain menggulung','A single sheet of fabric that rolls up','Kantor, dapur','Offices, kitchens',850000,false,'roller',20),
 (8,'Vertical blind','Vertical blind','vertical-blind','Bilah tegak yang bisa diputar','Upright slats that can be turned','Jendela lebar, ruang kerja','Wide windows, workspaces',800000,false,'vertical',18),
 (9,'Zebra (combi) blind','Zebra blind','zebra-blind','Jalur bening dan buram bergantian','Alternating sheer and solid bands','Ruang kerja, kafe','Workspaces, cafés',950000,false,'zebra',30),
 (10,'Wooden blind','Wooden blind','wooden-blind','Bilah kayu atau imitasi kayu','Real or imitation wood slats','Ruang baca, interior kayu','Reading rooms, timber interiors',1300000,false,'wooden',0);

INSERT INTO pattern (urutan, nama, nama_en, slug, ukuran_ulang_cm, mode_ulang) VALUES
 (1,'Polos','Plain','polos',20,'ubin'),
 (2,'Garis vertikal','Vertical stripe','garis-vertikal',30,'lebar'),
 (3,'Garis horizontal','Horizontal stripe','garis-horizontal',40,'tinggi'),
 (4,'Bunga','Floral','bunga',60,'ubin'),
 (5,'Geometris','Geometric','geometris',40,'ubin'),
 (6,'Daun tropis','Tropical leaf','daun-tropis',80,'ubin'),
 (7,'Abstrak','Abstract','abstrak',100,'penuh'),
 (8,'Linen / anyaman','Linen weave','linen',20,'ubin');

INSERT INTO color (urutan, nama, nama_en, kode_hex, kelompok) VALUES
 (1,'Putih Gading','Ivory','#F5F1E8','Netral terang'),
 (2,'Abu Kabut','Mist grey','#C9CCD1','Netral'),
 (3,'Cokelat Tanah','Earth brown','#8B6B4A','Hangat'),
 (4,'Krem Pasir','Sand','#DCCAB0','Hangat terang'),
 (5,'Hijau Zaitun','Olive','#6B7A4F','Alami'),
 (6,'Hijau Botol','Bottle green','#2F4A3C','Gelap'),
 (7,'Biru Dongker','Navy','#26354F','Gelap'),
 (8,'Biru Debu','Dusty blue','#7E95AE','Dingin'),
 (9,'Marun','Maroon','#5E2733','Gelap hangat'),
 (10,'Terakota','Terracotta','#B5674D','Hangat'),
 (11,'Mustard','Mustard','#C9A227','Aksen'),
 (12,'Hitam Arang','Charcoal','#2B2B2B','Gelap');

-- Semua kombinasi disimpan; yang tidak lazim dimatikan sampai toko menyatakan kainnya ada.
INSERT INTO variant (type_id, pattern_id, color_id, aktif)
SELECT t.id, p.id, c.id, CASE t.slug
    WHEN 'wooden-blind'   THEN p.slug = 'polos' AND c.nama IN ('Putih Gading','Cokelat Tanah','Krem Pasir','Hitam Arang')
    WHEN 'vertical-blind' THEN p.slug IN ('polos','linen') AND c.nama NOT IN ('Marun','Mustard')
    WHEN 'zebra-blind'    THEN p.slug IN ('polos','linen') AND c.nama NOT IN ('Marun','Mustard')
    WHEN 'roller-blind'   THEN p.slug IN ('polos','linen','geometris','garis-vertikal','daun-tropis')
    WHEN 'vitrase'        THEN p.slug IN ('polos','bunga','linen','garis-vertikal','daun-tropis')
                               AND c.nama IN ('Putih Gading','Abu Kabut','Krem Pasir','Biru Debu')
    WHEN 'blackout'       THEN p.slug <> 'abstrak'
    ELSE true END
FROM curtain_type t CROSS JOIN pattern p CROSS JOIN color c ORDER BY t.id, p.id, c.id;
