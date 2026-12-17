import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const DB_PATH = path.resolve("data/missi.db");
const SCHEMA_PATH = path.resolve("db/schema.sql");

export function initDatabase(forceReset = false) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (forceReset && fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  const count = db.prepare("SELECT COUNT(*) as c FROM AkunTim").get().c;
  if (count === 0) {
    seedAll(db);
  }
  return db;
}

function seedAll(db) {
  const now = "2026-12-17T07:00:00Z";
  const ins = (sql, ...args) => db.prepare(sql).run(...args);

  // 1. AkunTim (Owner, Admin, Staff Store)
  ins(`INSERT INTO AkunTim VALUES (?,?,?,?,?,?,?,?,?)`,
    "TIM-001", null, "Pak Keanu", "keanu@67sneakers.id", "081226700001", "owner123", "Owner", "Aktif", "2026-01-05T08:00:00Z");
  ins(`INSERT INTO AkunTim VALUES (?,?,?,?,?,?,?,?,?)`,
    "TIM-002", "TIM-001", "Rina Kusuma", "rina@67sneakers.id", "081226700002", "admin123", "Admin", "Aktif", "2026-01-10T09:00:00Z");
  ins(`INSERT INTO AkunTim VALUES (?,?,?,?,?,?,?,?,?)`,
    "TIM-003", "TIM-001", "Budi Santoso", "budi@67sneakers.id", "081226700003", "staff123", "Staff Store", "Aktif", "2026-01-12T09:00:00Z");

  // 2. Kampanye (Unified: Promo Diskon, Loyalitas & Poin, Hadiah & Voucher, Referral)
  ins(`INSERT INTO Kampanye VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "KMP-LOYAL", "TIM-001", "Loyalitas & Poin", "MISSI Points & Tier 67 Sneakers",
    "Kumpulkan 1 poin setiap kelipatan Rp 10.000 belanja selesai dan naikkan tier Rookie -> Regular -> Sneakerhead.",
    null, 0, null, 0, 0, 0, 10000, 100, 365, "2026-01-01T00:00:00Z", null, "Aktif");
  ins(`INSERT INTO Kampanye VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "KMP-PROMO1", "TIM-002", "Promo Diskon", "End of Year Heat Drop 10%",
    "Diskon 10% untuk semua sneaker curated pilihan min. belanja Rp 1.500.000.",
    "Persentase", 10, "DROP67", 1500000, 100, 24, null, null, null, "2026-12-01T00:00:00Z", "2026-12-31T23:59:59Z", "Berjalan");
  ins(`INSERT INTO Kampanye VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "KMP-HADIAH", "TIM-002", "Hadiah & Voucher", "Apresiasi Kaos Kaki & Voucher Khusus",
    "Pemberian voucher hadiah kaos kaki 67 Sneakers atau diskon khusus oleh Admin untuk pelanggan setia & kompensasi.",
    "Nominal", 50000, null, 0, 200, 18, null, null, null, "2026-01-01T00:00:00Z", null, "Aktif");
  ins(`INSERT INTO Kampanye VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "KMP-REF", "TIM-001", "Referral", "Ajak Teman Sneakerhead +100 Poin",
    "Bagikan kode referral unikmu — dapatkan bonus +100 MISSI Points untuk kamu dan temanmu saat pesanan pertamanya selesai.",
    null, 0, null, 0, 0, 0, null, 100, 365, "2026-01-01T00:00:00Z", null, "Aktif");

  // 3. Tier
  ins(`INSERT INTO Tier VALUES (?,?,?,?,?,?)`,
    "TIER-1", "KMP-LOYAL", "Rookie", 0, 365, "Akses katalog real-time, Vote Drop mingguan & 1 poin per Rp 10.000");
  ins(`INSERT INTO Tier VALUES (?,?,?,?,?,?)`,
    "TIER-2", "KMP-LOYAL", "Regular", 3, 365, "Bonus voucher gratis ongkir & prioritas notifikasi Pre-Order");
  ins(`INSERT INTO Tier VALUES (?,?,?,?,?,?)`,
    "TIER-3", "KMP-LOYAL", "Sneakerhead", 6, 365, "Prioritas Vote Drop, tukar kaos kaki eksklusif & hadiah spesial Admin");

  // 4. Customer
  ins(`INSERT INTO Customer VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "CST-001", "TIER-3", null, "S67-ADIT99", "Adit Pratama", "adit@gmail.com", "081392001122", "cust123",
    42, "New Balance", "Running Retro", "Terverifikasi", "Aktif", 450, "2026-03-10T10:00:00Z");
  ins(`INSERT INTO Customer VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "CST-002", "TIER-1", "CST-001", "S67-NABILA", "Nabila Putri", "nabila@gmail.com", "081392003344", "cust123",
    39, "Adidas", "Casual Daily", "Terverifikasi", "Aktif", 120, "2026-11-20T14:00:00Z");

  // 5. Alamat & Keranjang
  ins(`INSERT INTO Alamat VALUES (?,?,?,?,?,?,?,?)`,
    "ALM-001", "CST-001", "Adit Pratama", "081392001122", "Jl. Slamet Riyadi No. 88, Laweyan", "Surakarta", "57141", 1);
  ins(`INSERT INTO Alamat VALUES (?,?,?,?,?,?,?,?)`,
    "ALM-002", "CST-001", "Adit Pratama (Kantor)", "081392001122", "Jl. Sudirman Kav. 45, Jakarta Selatan", "Jakarta Selatan", "12930", 0);
  ins(`INSERT INTO Keranjang VALUES (?,?,?)`, "KRJ-001", "CST-001", now);
  ins(`INSERT INTO Keranjang VALUES (?,?,?)`, "KRJ-002", "CST-002", now);

  // 6. Produk (6 studio sneakers!)
  const products = [
    ["PRD-001", "TIM-002", "ART-NB1906R-SLV", "New Balance", "1906R Silver Metallic Crimson", "Running Retro", "Silver / Crimson", 2450000,
     "Siluet runner retro 2000-an dengan mesh breathable, overlay silver metallic, dan aksen jahitan merah crimson khas streetwear modern. 100% BNIB Original.", "/images/nb1906r.jpg", "Ready", null, "Tampil"],
    ["PRD-002", "TIM-002", "ART-NKDUNK-PND", "Nike", "Dunk Low Retro Panda", "Streetwear Hype", "Black / White", 1899000,
     "Ikon streetwear serbaguna dengan upper kulit premium hitam-putih. Cocok untuk daily wear maupun koleksi rotasi sneaker harian.", "/images/dunk_panda.jpg", "Ready", null, "Tampil"],
    ["PRD-003", "TIM-002", "ART-ADSMBA-RED", "Adidas", "Samba OG Collegiate Red Gum", "Casual Daily", "White / Editorial Red", 2150000,
     "Kulit full-grain putih bersih dengan 3-Stripes merah editorial lembut, suede toe-cap abu muda, dan gum outsole klasik.", "/images/samba_red.jpg", "Ready", null, "Tampil"],
    ["PRD-004", "TIM-002", "ART-ASCKYN-CRM", "ASICS", "Gel-Kayano 14 Cream Burgundy", "Running Retro", "Cream / Silver / Burgundy", 2690000,
     "Bantalan GEL legendaris dengan palet cream-silver dan sentuhan burgundy elegan. Sangat nyaman dipakai seharian.", "/images/asics_kayano.jpg", "Ready", null, "Tampil"],
    ["PRD-005", "TIM-002", "ART-AJ1LOW-BRD", "Jordan", "Air Jordan 1 Low Editorial Red", "Streetwear Hype", "White / Black / Red", 2290000,
     "Potongan low-top basket klasik dengan kombinasi kulit putih, hitam, dan merah burgundy yang tegas namun nyaman dipandang.", "/images/jordan_red.jpg", "Pre-Order", "2026-12-28", "Tampil"],
    ["PRD-006", "TIM-002", "ART-NB2002-GRY", "New Balance", "2002R Protection Pack Rain Cloud", "Running Retro", "Rain Cloud Grey", 2850000,
     "Edisi suede raw-cut berlapis yang jadi buruan kolektor. Midsole ABZORB empuk dengan estetika deconstructed premium.", "/images/nb2002r.jpg", "Ready", null, "Tampil"],
  ];
  for (const p of products) ins(`INSERT INTO Produk VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...p);

  // 7. UkuranProduk (EU 39–44 per product)
  const sizes = [39, 40, 41, 42, 43, 44];
  let uid = 1;
  for (const p of products) {
    for (const sz of sizes) {
      const stok = (p[0] === "PRD-001" && sz === 39) ? 0 : (sz === 42 ? 4 : sz === 43 ? 2 : 3);
      ins(`INSERT INTO UkuranProduk VALUES (?,?,?,?,?,?)`,
        `UKR-${String(uid++).padStart(3, "0")}`, p[0], sz, stok, sz === 42 && p[0] === "PRD-001" ? 1 : 0, now);
    }
  }

  // 8. RewardVoucher & VoucherCustomer
  ins(`INSERT INTO RewardVoucher VALUES (?,?,?,?,?,?,?,?,?)`,
    "RWD-001", "KMP-LOYAL", "Kaos Kaki 67 Sneakers Gratis", "Kaos Kaki Gratis", 0, 150, 25, 30, "Tersedia");
  ins(`INSERT INTO RewardVoucher VALUES (?,?,?,?,?,?,?,?,?)`,
    "RWD-002", "KMP-LOYAL", "Potongan Harga Rp 100.000", "Potongan Harga", 100000, 300, 20, 30, "Tersedia");
  ins(`INSERT INTO RewardVoucher VALUES (?,?,?,?,?,?,?,?,?)`,
    "RWD-003", "KMP-LOYAL", "Gratis Ongkir Seluruh Indonesia", "Gratis Ongkir", 30000, 200, 40, 30, "Tersedia");

  ins(`INSERT INTO VoucherCustomer VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "VCH-001", "RWD-001", "CST-001", "TIM-002", "SOCK67-ADIT01", "Pemberian Admin",
    "Hadiah apresiasi Tier Sneakerhead dari 67 Sneakers Solo", "2026-12-05T10:00:00Z", "2027-01-05T23:59:59Z", "Siap Diklaim");
  ins(`INSERT INTO VoucherCustomer VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "VCH-002", "RWD-002", "CST-001", null, "POIN67-100K", "Penukaran Poin",
    null, "2026-12-10T10:00:00Z", "2027-01-10T23:59:59Z", "Siap Diklaim");

  // 9. Pesanan + DetailPesanan + QualityControl + Pengiriman + Ulasan + KlaimRetur + Komplain + Refund
  // Order 1: Selesai (has QC, Pengiriman, Ulasan, and recent waktuPenerimaan so Retur <=24h can be tested!)
  ins(`INSERT INTO Pesanan VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "PSN-001", "CST-001", "ALM-001", "KMP-PROMO1", null, "TIM-002", "S67-20261215-0001", "2026-12-15T09:00:00Z",
    "Kirim ke Alamat", "JNE Reguler", 24000, 2450000, "DROP67", 245000, 0, 2229000,
    "Selesai", "Sesuai", "BCA", "Adit Pratama", 2229000, "2026-12-15", "/images/nb1906r.jpg", null,
    "2026-12-15T10:30:00Z", "2026-12-16T09:00:00Z", new Date(Date.now() - 4 * 3600 * 1000).toISOString());
  ins(`INSERT INTO DetailPesanan VALUES (?,?,?,?,?,?,?)`,
    "DTL-001", "PSN-001", "UKR-004", 1, 2450000, 2450000, "Lolos QC");
  ins(`INSERT INTO QualityControl VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "QC-001", "DTL-001", null, "TIM-003", "2026-12-15T13:00:00Z", 1, 1, 1, 1, 1, 1,
    JSON.stringify(["/images/nb1906r.jpg", "/images/nb1906r.jpg"]), "Lulus", "Box mulus, jahitan & sol bersih sempurna.");
  ins(`INSERT INTO Pengiriman VALUES (?,?,?,?,?,?,?)`,
    "KRM-001", "PSN-001", "TIM-003", "Pengiriman Awal", "SOC8829104421", "2026-12-15T15:00:00Z", "Diterima");
  ins(`INSERT INTO Ulasan VALUES (?,?,?,?,?,?,?)`,
    "ULS-001", "DTL-001", 5, "Pas", "Original BNIB, foto QC sebelum kirim bikin tenang banget. Ukuran EU 42 pas banget di kaki!", "/images/nb1906r.jpg", "2026-12-16T18:00:00Z");

  // Order 2: Dikirim (ready for Customer to test "Pesanan Diterima" -> auto points!)
  ins(`INSERT INTO Pesanan VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "PSN-002", "CST-001", "ALM-001", null, null, "TIM-002", "S67-20261216-0002", "2026-12-16T10:00:00Z",
    "Kirim ke Alamat", "J&T Express", 22000, 2150000, null, 0, 0, 2172000,
    "Dikirim", "Sesuai", "BCA", "Adit Pratama", 2172000, "2026-12-16", "/images/samba_red.jpg", null,
    "2026-12-16T11:00:00Z", "2026-12-17T10:00:00Z", null);
  ins(`INSERT INTO DetailPesanan VALUES (?,?,?,?,?,?,?)`,
    "DTL-002", "PSN-002", "UKR-016", 1, 2150000, 2150000, "Lolos QC");
  ins(`INSERT INTO QualityControl VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "QC-002", "DTL-002", null, "TIM-003", "2026-12-16T13:00:00Z", 1, 1, 1, 1, 1, 1,
    JSON.stringify(["/images/samba_red.jpg", "/images/samba_red.jpg"]), "Lulus", "Semua 6 poin checklist lolos.");
  ins(`INSERT INTO Pengiriman VALUES (?,?,?,?,?,?,?)`,
    "KRM-002", "PSN-002", "TIM-003", "Pengiriman Awal", "JP992018842", "2026-12-16T16:00:00Z", "Dikirim");

  // Order 3: Menunggu Verifikasi (ready for Admin to verify!)
  ins(`INSERT INTO Pesanan VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "PSN-003", "CST-002", null, null, null, null, "S67-20261217-0003", "2026-12-17T05:30:00Z",
    "Ambil di Store", null, 0, 1899000, null, 0, 0, 1899000,
    "Menunggu Verifikasi", "Menunggu Verifikasi", "Mandiri", "Nabila Putri", 1899000, "2026-12-17", "/images/dunk_panda.jpg", null,
    null, "2026-12-18T05:30:00Z", null);
  ins(`INSERT INTO DetailPesanan VALUES (?,?,?,?,?,?,?)`,
    "DTL-003", "PSN-003", "UKR-007", 1, 1899000, 1899000, "Menunggu QC");

  // Order 4: Siap Diproses (ready for Staff Store QC!)
  ins(`INSERT INTO Pesanan VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "PSN-004", "CST-001", "ALM-001", null, null, "TIM-002", "S67-20261217-0004", "2026-12-17T06:00:00Z",
    "Kirim ke Alamat", "JNE Reguler", 24000, 2690000, null, 0, 0, 2714000,
    "Siap Diproses", "Sesuai", "BCA", "Adit Pratama", 2714000, "2026-12-17", "/images/asics_kayano.jpg", null,
    "2026-12-17T06:20:00Z", "2026-12-18T06:00:00Z", null);
  ins(`INSERT INTO DetailPesanan VALUES (?,?,?,?,?,?,?)`,
    "DTL-004", "PSN-004", "UKR-022", 1, 2690000, 2690000, "Menunggu QC");

  // Sample KlaimRetur (from Pesanan PSN-001) + Komplain + Refund
  ins(`INSERT INTO KlaimRetur VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "KLM-001", "PSN-001", "CST-001", "TIM-003", "Tukar Ukuran",
    "Ukuran EU 42 sedikit ketat di bagian depan, mohon tukar ke EU 43.", "/images/nb1906r.jpg", 43,
    "2026-12-17T06:10:00Z", "Barang Diterima", "JNE-RET-7712", 24000, "/images/nb1906r.jpg", "2026-12-17T06:40:00Z",
    1, 1, 1, 0, "Sepatu belum dipakai, box & tag lengkap.", null, null);

  ins(`INSERT INTO Komplain VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "KMPN-001", "CST-001", "PSN-002", "TIM-002", null, "Pengiriman",
    "Status resi kurir belum update sejak semalam, mohon dibantu cek ke pihak ekspedisi.", "/images/samba_red.jpg",
    "Halo Kak Adit, kami sudah konfirmasi ke cabang J&T Solo — paket sedang dalam perjalanan ke kota tujuan hari ini ya!",
    "2026-12-17T06:30:00Z", "Diproses Admin", "2026-12-17T05:00:00Z", null);

  ins(`INSERT INTO Refund VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    "RFD-001", "PSN-001", null, null, "TIM-002", "Ongkir Retur", 24000, "BCA", "8820192831", "Adit Pratama",
    null, "Menunggu Refund", "2026-12-17T06:45:00Z", null);

  // 10. KandidatVoting & Vote (No DropVoting!)
  ins(`INSERT INTO KandidatVoting VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "KND-001", "TIM-002", "Drop Akhir Tahun — Batch #14", "New Balance", "2002R Protection Pack Rain Cloud",
    "/images/nb2002r.jpg", "2026-12-14T00:00:00Z", "2026-12-22T23:59:59Z", "Aktif", 482);
  ins(`INSERT INTO KandidatVoting VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "KND-002", "TIM-002", "Drop Akhir Tahun — Batch #14", "Jordan", "Air Jordan 1 Low Editorial Red",
    "/images/jordan_red.jpg", "2026-12-14T00:00:00Z", "2026-12-22T23:59:59Z", "Aktif", 356);
  ins(`INSERT INTO KandidatVoting VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "KND-003", "TIM-002", "Drop Akhir Tahun — Batch #14", "ASICS", "Gel-Kayano 14 Cream Burgundy",
    "/images/asics_kayano.jpg", "2026-12-14T00:00:00Z", "2026-12-22T23:59:59Z", "Aktif", 294);

  ins(`INSERT INTO Vote VALUES (?,?,?,?,?)`, "VOT-001", "KND-001", "CST-002", 39, "2026-12-16T12:00:00Z");

  // 11. RencanaRestock + DetailRestock (Master-Detail AI Trend Radar output, NO InsightTren table!)
  ins(`INSERT INTO RencanaRestock VALUES (?,?,?,?,?,?)`,
    "RST-001", null, "2026-12-14", "Menunggu Persetujuan", null, null);
  ins(`INSERT INTO DetailRestock VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    "DRST-001", "RST-001", "PRD-006", "New Balance", "2002R Protection Pack Rain Cloud", 42, 94, "Hot", 4, 12, 12, "Menunggu");
  ins(`INSERT INTO DetailRestock VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    "DRST-002", "RST-001", "PRD-001", "New Balance", "1906R Silver Metallic Crimson", 42, 88, "Hot", 3, 10, 10, "Menunggu");
  ins(`INSERT INTO DetailRestock VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    "DRST-003", "RST-001", "PRD-005", "Jordan", "Air Jordan 1 Low Editorial Red", 43, 79, "Hot", 2, 8, 8, "Menunggu");
  ins(`INSERT INTO DetailRestock VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    "DRST-004", "RST-001", "PRD-003", "Adidas", "Samba OG Collegiate Red Gum", 40, 68, "Warm", 3, 6, 6, "Menunggu");

  // 12. ProdukKampanye, TargetKampanye, TransaksiPoin, Rekomendasi
  ins(`INSERT INTO ProdukKampanye VALUES (?,?,?)`, "PK-001", "KMP-PROMO1", "PRD-001");
  ins(`INSERT INTO ProdukKampanye VALUES (?,?,?)`, "PK-002", "KMP-PROMO1", "PRD-003");
  ins(`INSERT INTO TargetKampanye VALUES (?,?,?,?,?)`, "TK-001", "KMP-PROMO1", "CST-001", 94.5, "Terkirim");

  ins(`INSERT INTO TransaksiPoin VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "TP-001", "CST-001", "PSN-001", null, null, "Perolehan", 222, 450, "Poin belanja pesanan S67-20261215-0001", "2026-12-16T10:00:00Z");
  ins(`INSERT INTO TransaksiPoin VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "TP-002", "CST-001", null, null, "TIM-002", "Bonus Referral", 100, 228, "Bonus referral dari registrasi Nabila Putri", "2026-11-22T11:00:00Z");

  // Seed AI Rekomendasi
  const recs = [
    ["REK-001", "CST-001", "PRD-001", 96, "True to Size — Pas di EU 42", now, 1, 1],
    ["REK-002", "CST-001", "PRD-006", 93, "True to Size — Pas di EU 42", now, 1, 0],
    ["REK-003", "CST-001", "PRD-004", 90, "True to Size — Pas di EU 42", now, 0, 0],
    ["REK-004", "CST-001", "PRD-003", 86, "Naik 0.5 ukuran untuk kaki lebar", now, 0, 0],
  ];
  for (const r of recs) ins(`INSERT INTO Rekomendasi VALUES (?,?,?,?,?,?,?,?)`, ...r);

  console.log("Seeded MISSI (67 Sneakers) 27-table SQLite database successfully.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  initDatabase(true);
}
