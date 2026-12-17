PRAGMA foreign_keys = ON;

-- ============================================================================
-- MISSI (67 SNEAKERS SOLO) — 27 NORMALIZED ENTITIES (3NF, FINAL REVISION)
-- Removed: DropVoting, InsightTren, Laporan, Pembayaran, ProgramLoyalitas, Notifikasi
-- ============================================================================

-- ==================== AREA 1: PENGGUNA & KERANJANG (5) ====================
CREATE TABLE IF NOT EXISTS AkunTim (
  idAkunTim TEXT PRIMARY KEY,
  idPembuat TEXT REFERENCES AkunTim(idAkunTim),
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  noWhatsApp TEXT NOT NULL,
  password TEXT NOT NULL,
  peran TEXT NOT NULL CHECK(peran IN ('Owner', 'Admin', 'Staff Store')),
  statusAkun TEXT NOT NULL DEFAULT 'Aktif' CHECK(statusAkun IN ('Aktif', 'Nonaktif')),
  tanggalDibuat TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Kampanye (
  idKampanye TEXT PRIMARY KEY,
  idPembuat TEXT NOT NULL REFERENCES AkunTim(idAkunTim),
  tipeKampanye TEXT NOT NULL CHECK(tipeKampanye IN ('Promo Diskon', 'Loyalitas & Poin', 'Hadiah & Voucher', 'Referral')),
  namaKampanye TEXT NOT NULL,
  deskripsiKampanye TEXT NOT NULL,
  jenisPromo TEXT CHECK(jenisPromo IN ('Persentase', 'Nominal')),
  nilaiPromo REAL DEFAULT 0,
  kodePromo TEXT UNIQUE,
  minimalBelanja REAL DEFAULT 0,
  kuotaPromo INTEGER DEFAULT 0,
  kuotaTerpakai INTEGER NOT NULL DEFAULT 0,
  nominalPerPoin REAL DEFAULT 10000,
  bonusPoinReferral INTEGER DEFAULT 100,
  masaBerlakuPoin INTEGER DEFAULT 365,
  tanggalMulai TEXT NOT NULL,
  tanggalSelesai TEXT,
  statusKampanye TEXT NOT NULL DEFAULT 'Berjalan' CHECK(statusKampanye IN ('Terjadwal', 'Berjalan', 'Berakhir', 'Aktif', 'Nonaktif'))
);

CREATE TABLE IF NOT EXISTS Tier (
  idTier TEXT PRIMARY KEY,
  idKampanye TEXT NOT NULL REFERENCES Kampanye(idKampanye),
  namaTier TEXT NOT NULL,
  minPembelian INTEGER NOT NULL,
  periodeHitung INTEGER NOT NULL DEFAULT 365,
  benefit TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Customer (
  idCustomer TEXT PRIMARY KEY,
  idTier TEXT NOT NULL REFERENCES Tier(idTier),
  idPereferral TEXT REFERENCES Customer(idCustomer),
  kodeReferral TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  noWhatsApp TEXT NOT NULL,
  password TEXT NOT NULL,
  ukuranSepatu REAL NOT NULL DEFAULT 42,
  brandFavorit TEXT NOT NULL DEFAULT 'Nike',
  gayaSepatu TEXT NOT NULL DEFAULT 'Streetwear Hype',
  statusVerifikasi TEXT NOT NULL DEFAULT 'Terverifikasi' CHECK(statusVerifikasi IN ('Belum Verifikasi', 'Terverifikasi')),
  statusAkun TEXT NOT NULL DEFAULT 'Aktif' CHECK(statusAkun IN ('Aktif', 'Nonaktif')),
  saldoPoin INTEGER NOT NULL DEFAULT 0,
  tanggalDaftar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Alamat (
  idAlamat TEXT PRIMARY KEY,
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  namaPenerima TEXT NOT NULL,
  noHPPenerima TEXT NOT NULL,
  alamatLengkap TEXT NOT NULL,
  kota TEXT NOT NULL,
  kodePos TEXT NOT NULL,
  isAlamatUtama INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS Keranjang (
  idKeranjang TEXT PRIMARY KEY,
  idCustomer TEXT NOT NULL UNIQUE REFERENCES Customer(idCustomer),
  tanggalDiperbarui TEXT NOT NULL
);

-- ==================== AREA 2: PRODUK, PESANAN & ULASAN (5) ====================
CREATE TABLE IF NOT EXISTS Produk (
  idProduk TEXT PRIMARY KEY,
  idAdmin TEXT NOT NULL REFERENCES AkunTim(idAkunTim),
  kodeArtikelVendor TEXT NOT NULL UNIQUE,
  brand TEXT NOT NULL,
  namaModel TEXT NOT NULL,
  kategori TEXT NOT NULL,
  warna TEXT NOT NULL,
  harga REAL NOT NULL,
  deskripsi TEXT NOT NULL,
  foto TEXT NOT NULL,
  statusProduk TEXT NOT NULL CHECK(statusProduk IN ('Ready', 'Pre-Order')),
  estimasiTiba TEXT,
  statusPublikasi TEXT NOT NULL DEFAULT 'Tampil' CHECK(statusPublikasi IN ('Tampil', 'Disembunyikan'))
);

CREATE TABLE IF NOT EXISTS UkuranProduk (
  idUkuranProduk TEXT PRIMARY KEY,
  idProduk TEXT NOT NULL REFERENCES Produk(idProduk),
  ukuran REAL NOT NULL,
  stok INTEGER NOT NULL DEFAULT 0,
  stokDireservasi INTEGER NOT NULL DEFAULT 0,
  terakhirSinkron TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ItemKeranjang (
  idItemKeranjang TEXT PRIMARY KEY,
  idKeranjang TEXT NOT NULL REFERENCES Keranjang(idKeranjang),
  idUkuranProduk TEXT NOT NULL REFERENCES UkuranProduk(idUkuranProduk),
  jumlah INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS RewardVoucher (
  idReward TEXT PRIMARY KEY,
  idKampanye TEXT NOT NULL REFERENCES Kampanye(idKampanye),
  namaVoucher TEXT NOT NULL,
  jenisVoucher TEXT NOT NULL CHECK(jenisVoucher IN ('Potongan Harga', 'Gratis Ongkir', 'Kaos Kaki Gratis')),
  nilaiPotongan REAL NOT NULL DEFAULT 0,
  poinDibutuhkan INTEGER NOT NULL DEFAULT 0,
  kuotaReward INTEGER NOT NULL DEFAULT 0,
  masaBerlakuVoucher INTEGER NOT NULL DEFAULT 30,
  statusReward TEXT NOT NULL DEFAULT 'Tersedia' CHECK(statusReward IN ('Tersedia', 'Habis', 'Nonaktif'))
);

CREATE TABLE IF NOT EXISTS VoucherCustomer (
  idVoucher TEXT PRIMARY KEY,
  idReward TEXT REFERENCES RewardVoucher(idReward),
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  idAdminPemberi TEXT REFERENCES AkunTim(idAkunTim),
  kodeVoucher TEXT NOT NULL UNIQUE,
  sumberVoucher TEXT NOT NULL CHECK(sumberVoucher IN ('Penukaran Poin', 'Pemberian Admin')),
  catatanPemberian TEXT,
  tanggalDiperoleh TEXT NOT NULL,
  tanggalKedaluwarsa TEXT NOT NULL,
  statusVoucher TEXT NOT NULL DEFAULT 'Siap Diklaim' CHECK(statusVoucher IN ('Siap Diklaim', 'Sudah Diklaim', 'Kedaluwarsa'))
);

CREATE TABLE IF NOT EXISTS Pesanan (
  idPesanan TEXT PRIMARY KEY,
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  idAlamat TEXT REFERENCES Alamat(idAlamat),
  idKampanye TEXT REFERENCES Kampanye(idKampanye),
  idVoucher TEXT REFERENCES VoucherCustomer(idVoucher),
  idAdminVerifikasi TEXT REFERENCES AkunTim(idAkunTim),
  nomorPesanan TEXT NOT NULL UNIQUE,
  tanggalPesanan TEXT NOT NULL,
  metodePenerimaan TEXT NOT NULL CHECK(metodePenerimaan IN ('Kirim ke Alamat', 'Ambil di Store')),
  kurir TEXT,
  ongkir REAL NOT NULL DEFAULT 0,
  subtotal REAL NOT NULL,
  kodePromo TEXT,
  potonganPromo REAL NOT NULL DEFAULT 0,
  potonganVoucher REAL NOT NULL DEFAULT 0,
  totalBayar REAL NOT NULL,
  statusPesanan TEXT NOT NULL CHECK(statusPesanan IN ('Menunggu Pembayaran', 'Menunggu Verifikasi', 'Pembayaran Tidak Sesuai', 'Kedaluwarsa', 'Menunggu Barang Datang', 'Siap Diproses', 'Siap Dikirim', 'Siap Diambil', 'Dikirim', 'Selesai', 'Dibatalkan')),
  statusPembayaran TEXT NOT NULL DEFAULT 'Belum Bayar' CHECK(statusPembayaran IN ('Belum Bayar', 'Menunggu Verifikasi', 'Sesuai', 'Tidak Sesuai')),
  bankPengirim TEXT,
  namaPengirim TEXT,
  nominalTransfer REAL,
  tanggalTransfer TEXT,
  buktiTransfer TEXT,
  alasanTidakSesuai TEXT,
  tanggalKonfirmasiBayar TEXT,
  batasPembayaran TEXT NOT NULL,
  waktuPenerimaan TEXT
);

CREATE TABLE IF NOT EXISTS DetailPesanan (
  idDetailPesanan TEXT PRIMARY KEY,
  idPesanan TEXT NOT NULL REFERENCES Pesanan(idPesanan),
  idUkuranProduk TEXT NOT NULL REFERENCES UkuranProduk(idUkuranProduk),
  jumlah INTEGER NOT NULL DEFAULT 1,
  hargaSatuan REAL NOT NULL,
  subtotalItem REAL NOT NULL,
  statusItem TEXT NOT NULL DEFAULT 'Menunggu QC' CHECK(statusItem IN ('Menunggu QC', 'Lolos QC', 'QC Gagal', 'Menunggu Pengganti'))
);

-- Ulasan ONLY connects to DetailPesanan (1 -- 0..1)
CREATE TABLE IF NOT EXISTS Ulasan (
  idUlasan TEXT PRIMARY KEY,
  idDetailPesanan TEXT NOT NULL UNIQUE REFERENCES DetailPesanan(idDetailPesanan),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  kesesuaianUkuran TEXT NOT NULL CHECK(kesesuaianUkuran IN ('Kekecilan', 'Pas', 'Kebesaran')),
  komentar TEXT NOT NULL,
  fotoUlasan TEXT,
  tanggalUlasan TEXT NOT NULL
);

-- ==================== AREA 3: OPERASIONAL STORE (5) ====================
CREATE TABLE IF NOT EXISTS KlaimRetur (
  idKlaim TEXT PRIMARY KEY,
  idPesanan TEXT NOT NULL REFERENCES Pesanan(idPesanan),
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  idStaff TEXT REFERENCES AkunTim(idAkunTim),
  jenisKlaim TEXT NOT NULL CHECK(jenisKlaim IN ('Tukar Ukuran', 'Garansi Barang Cacat')),
  alasan TEXT NOT NULL,
  fotoKlaim TEXT NOT NULL,
  ukuranPengganti REAL,
  tanggalPengajuan TEXT NOT NULL,
  statusKlaim TEXT NOT NULL DEFAULT 'Menunggu Pengecekan' CHECK(statusKlaim IN ('Menunggu Pengecekan', 'Menunggu Barang Retur', 'Barang Diterima', 'Pengganti Dikirim', 'Menunggu Refund', 'Ditolak', 'Selesai')),
  resiRetur TEXT,
  ongkirRetur REAL DEFAULT 0,
  buktiOngkirRetur TEXT,
  tanggalBarangDiterima TEXT,
  kriteriaBelumDipakai INTEGER,
  kriteriaKelengkapan INTEGER,
  kriteriaKondisiSesuai INTEGER,
  kriteriaKerusakanProduk INTEGER,
  catatanPemeriksaan TEXT,
  resiPengganti TEXT,
  tanggalSelesai TEXT
);

CREATE TABLE IF NOT EXISTS QualityControl (
  idQC TEXT PRIMARY KEY,
  idDetailPesanan TEXT NOT NULL REFERENCES DetailPesanan(idDetailPesanan),
  idKlaim TEXT REFERENCES KlaimRetur(idKlaim),
  idStaff TEXT NOT NULL REFERENCES AkunTim(idAkunTim),
  tanggalQC TEXT NOT NULL,
  cekArtikelUkuran INTEGER NOT NULL DEFAULT 1,
  cekKondisiBox INTEGER NOT NULL DEFAULT 1,
  cekJahitanLem INTEGER NOT NULL DEFAULT 1,
  cekKondisiSol INTEGER NOT NULL DEFAULT 1,
  cekKebersihan INTEGER NOT NULL DEFAULT 1,
  cekAksesori INTEGER NOT NULL DEFAULT 1,
  fotoQC TEXT NOT NULL,
  hasilQC TEXT NOT NULL CHECK(hasilQC IN ('Lulus', 'Gagal')),
  catatanQC TEXT
);

CREATE TABLE IF NOT EXISTS Pengiriman (
  idPengiriman TEXT PRIMARY KEY,
  idPesanan TEXT NOT NULL REFERENCES Pesanan(idPesanan),
  idStaff TEXT NOT NULL REFERENCES AkunTim(idAkunTim),
  jenisPengiriman TEXT NOT NULL CHECK(jenisPengiriman IN ('Pengiriman Awal', 'Pengiriman Pengganti Retur', 'Ambil di Store')),
  nomorResi TEXT,
  tanggalKirim TEXT NOT NULL,
  statusPengiriman TEXT NOT NULL DEFAULT 'Dikirim' CHECK(statusPengiriman IN ('Siap Diambil', 'Dikirim', 'Diterima'))
);

CREATE TABLE IF NOT EXISTS Komplain (
  idKomplain TEXT PRIMARY KEY,
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  idPesanan TEXT REFERENCES Pesanan(idPesanan),
  idAdmin TEXT REFERENCES AkunTim(idAkunTim),
  idOwner TEXT REFERENCES AkunTim(idAkunTim),
  kategoriKomplain TEXT NOT NULL CHECK(kategoriKomplain IN ('Produk', 'Pengiriman', 'Pembayaran', 'Pelayanan', 'Lainnya')),
  deskripsiKomplain TEXT NOT NULL,
  buktiFoto TEXT,
  jawabanTanggapan TEXT,
  waktuTanggapan TEXT,
  statusKomplain TEXT NOT NULL DEFAULT 'Baru' CHECK(statusKomplain IN ('Baru', 'Diproses Admin', 'Dieskalasi ke Owner', 'Menunggu Refund', 'Selesai')),
  tanggalKomplain TEXT NOT NULL,
  tanggalSelesai TEXT
);

CREATE TABLE IF NOT EXISTS Refund (
  idRefund TEXT PRIMARY KEY,
  idPesanan TEXT NOT NULL REFERENCES Pesanan(idPesanan),
  idKlaim TEXT UNIQUE REFERENCES KlaimRetur(idKlaim),
  idKomplain TEXT UNIQUE REFERENCES Komplain(idKomplain),
  idAdmin TEXT REFERENCES AkunTim(idAkunTim),
  sumberRefund TEXT NOT NULL CHECK(sumberRefund IN ('Pembayaran Tidak Sesuai', 'Kelebihan Transfer', 'Transfer Kedaluwarsa', 'QC Gagal', 'Retur', 'Ongkir Retur', 'Komplain')),
  nominalRefund REAL NOT NULL,
  bankTujuan TEXT NOT NULL,
  noRekeningTujuan TEXT NOT NULL,
  namaPemilikRekening TEXT NOT NULL,
  buktiTransferRefund TEXT,
  statusRefund TEXT NOT NULL DEFAULT 'Menunggu Refund' CHECK(statusRefund IN ('Menunggu Refund', 'Refund Selesai')),
  tanggalDiajukan TEXT NOT NULL,
  tanggalSelesai TEXT
);

-- ==================== AREA 4: AI RESTOCK & VOTING (5) ====================
CREATE TABLE IF NOT EXISTS RencanaRestock (
  idRencana TEXT PRIMARY KEY,
  idOwner TEXT REFERENCES AkunTim(idAkunTim),
  periodeAnalisis TEXT NOT NULL,
  statusRencana TEXT NOT NULL DEFAULT 'Menunggu Persetujuan' CHECK(statusRencana IN ('Menunggu Persetujuan', 'Disetujui', 'Disetujui Sebagian', 'Ditolak')),
  catatanOwner TEXT,
  tanggalKeputusan TEXT
);

CREATE TABLE IF NOT EXISTS DetailRestock (
  idDetailRestock TEXT PRIMARY KEY,
  idRencana TEXT NOT NULL REFERENCES RencanaRestock(idRencana),
  idProduk TEXT REFERENCES Produk(idProduk),
  brand TEXT NOT NULL,
  namaModel TEXT NOT NULL,
  ukuran REAL NOT NULL,
  hypeScore INTEGER NOT NULL,
  labelHype TEXT NOT NULL CHECK(labelHype IN ('Hot', 'Warm', 'Cold')),
  stokTersedia INTEGER NOT NULL DEFAULT 0,
  rekomendasiJumlah INTEGER NOT NULL,
  jumlahDisetujui INTEGER NOT NULL DEFAULT 0,
  statusItemRestock TEXT NOT NULL DEFAULT 'Menunggu' CHECK(statusItemRestock IN ('Menunggu', 'Disetujui', 'Ditolak'))
);

CREATE TABLE IF NOT EXISTS KandidatVoting (
  idKandidat TEXT PRIMARY KEY,
  idAdmin TEXT NOT NULL REFERENCES AkunTim(idAkunTim),
  judulVoting TEXT NOT NULL,
  brand TEXT NOT NULL,
  namaModel TEXT NOT NULL,
  fotoKandidat TEXT NOT NULL,
  tanggalMulai TEXT NOT NULL,
  tanggalSelesai TEXT NOT NULL,
  statusVoting TEXT NOT NULL DEFAULT 'Aktif' CHECK(statusVoting IN ('Aktif', 'Selesai')),
  jumlahVote INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS Vote (
  idVote TEXT PRIMARY KEY,
  idKandidat TEXT NOT NULL REFERENCES KandidatVoting(idKandidat),
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  ukuranDipilih REAL NOT NULL,
  waktuVote TEXT NOT NULL,
  UNIQUE(idKandidat, idCustomer)
);

CREATE TABLE IF NOT EXISTS Rekomendasi (
  idRekomendasi TEXT PRIMARY KEY,
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  idProduk TEXT NOT NULL REFERENCES Produk(idProduk),
  skorRekomendasi REAL NOT NULL,
  saranUkuran TEXT NOT NULL,
  tanggalDibuat TEXT NOT NULL,
  diklik INTEGER NOT NULL DEFAULT 0,
  dibeli INTEGER NOT NULL DEFAULT 0
);

-- ==================== AREA 5: KAMPANYE RELATIONAL TABLES (3 more = 27 total) ====================
CREATE TABLE IF NOT EXISTS ProdukKampanye (
  idProdukKampanye TEXT PRIMARY KEY,
  idKampanye TEXT NOT NULL REFERENCES Kampanye(idKampanye),
  idProduk TEXT NOT NULL REFERENCES Produk(idProduk)
);

CREATE TABLE IF NOT EXISTS TargetKampanye (
  idTarget TEXT PRIMARY KEY,
  idKampanye TEXT NOT NULL REFERENCES Kampanye(idKampanye),
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  skorMinat REAL NOT NULL,
  statusNotifikasi TEXT NOT NULL DEFAULT 'Belum Dikirim' CHECK(statusNotifikasi IN ('Belum Dikirim', 'Terkirim'))
);

CREATE TABLE IF NOT EXISTS TransaksiPoin (
  idTransaksiPoin TEXT PRIMARY KEY,
  idCustomer TEXT NOT NULL REFERENCES Customer(idCustomer),
  idPesanan TEXT REFERENCES Pesanan(idPesanan),
  idVoucher TEXT UNIQUE REFERENCES VoucherCustomer(idVoucher),
  idAdminPemberi TEXT REFERENCES AkunTim(idAkunTim),
  jenisTransaksi TEXT NOT NULL CHECK(jenisTransaksi IN ('Perolehan', 'Penukaran', 'Pengembalian', 'Bonus Referral', 'Pemberian Admin')),
  jumlahPoin INTEGER NOT NULL,
  saldoSetelah INTEGER NOT NULL,
  keterangan TEXT,
  tanggalTransaksi TEXT NOT NULL
);
