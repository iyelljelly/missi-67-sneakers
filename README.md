# MISSI — Website E-Commerce & Operasional 67 Sneakers Solo

**MISSI** (*Management & Intelligent Sneaker Store Interface*) adalah aplikasi web full-stack untuk **67 Sneakers Solo** yang dibangun selaras 100% dengan rancangan **ERD (27 Entitas, 3NF)**, **Class Diagram (27 Kelas)**, **20 Use Case (4 Role)**, dan **Design System Stitch (*Pure White × Soft Editorial Red · Cross-Stitch Craft & Ambient Aura*)**.

## Fitur Utama (20 Use Case · 4 Role)
- **Customer (8 UC):** Registrasi & Onboarding *"Kenalan Dulu"* (AI cold-start), Katalog real-time & **MISSI For You** (skor cocok + saran ukuran AI), **Vote Drop** (`getDataKandidatVoting()`), Keranjang & Checkout (promo/voucher + reservasi stok + upload transfer langsung di `Pesanan`), Tracking Pengiriman (`1..*`) & Konfirmasi Diterima (otomatis +MISSI Points, evaluasi Tier, & bonus referral), Pengajuan Retur/Tukar (≤24 jam ke `Pesanan`), Komplain + balasan Admin, Ulasan (terhubung ke `DetailPesanan`), serta Kampanye Loyalitas (Tukar Poin & Referral).
- **Staff Store (3 UC):** Quality Control 6-poin SOP + foto QC, Pengiriman Pesanan (`Pengiriman Awal` / `Pengiriman Pengganti Retur` / `Ambil di Store`), dan Proses Klaim Retur/Tukar dengan **Perbandingan Foto QC vs Foto Klaim** berdampingan.
- **Admin (6 UC):** Verifikasi Pembayaran langsung di `Pesanan`, Katalog Produk + Sync API Vendor, Kelola Kandidat Voting (tanpa `DropVoting`), Kelola Kampanye Terpadu (`Promo Diskon`, `Loyalitas & Poin`, `Hadiah & Voucher`, `Referral`) + Pemberian Hadiah/Poin Manual, Penanganan Komplain (`jawabKomplain()`, eskalasi Owner, `0..1` Refund), dan Proses Refund.
- **Owner (3 UC + Kampanye Loyalitas):** **MISSI Trend Radar** *on-the-fly* (tanpa tabel `InsightTren`) → Persetujuan Master–Detail `RencanaRestock` & `DetailRestock`, Kelola `AkunTim`, dan Laporan Eksekutif *on-the-fly* (tanpa tabel `Laporan`) dengan export **CSV/Excel & Cetak PDF**.

## Cara Menjalankan Lokal (Zero External Dependencies — Node.js 22+)
```bash
git clone https://github.com/iyelljelly/missi-67-sneakers.git
cd missi-67-sneakers
npm start
```
Buka `http://localhost:3000` di browser. Gunakan bar **Role Switcher** di bagian paling atas untuk langsung mencoba seluruh alur **Customer**, **Staff Store**, **Admin**, dan **Owner**.

Untuk reset ulang database SQLite (`data/missi.db`) ke data awal:
```bash
npm run seed
```
