import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { initDatabase } from "./seed.mjs";

const db = initDatabase(false);
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.resolve("public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const uid = (prefix) => `${prefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
const nowIso = () => new Date().toISOString();

function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

// ==================== AI ENGINE 1: MISSI FOR YOU (HYBRID) ====================
function computeRecommendations(customerId) {
  const cust = db.prepare("SELECT * FROM Customer WHERE idCustomer = ?").get(customerId);
  if (!cust) return [];
  const products = db.prepare("SELECT * FROM Produk WHERE statusPublikasi = 'Tampil'").all();
  const reviewsByProd = {};
  const allRevs = db.prepare(`
    SELECT u.kesesuaianUkuran, uk.idProduk
    FROM Ulasan u
    JOIN DetailPesanan dp ON dp.idDetailPesanan = u.idDetailPesanan
    JOIN UkuranProduk uk ON uk.idUkuranProduk = dp.idUkuranProduk
  `).all();
  for (const r of allRevs) {
    reviewsByProd[r.idProduk] ||= [];
    reviewsByProd[r.idProduk].push(r.kesesuaianUkuran);
  }

  return products.map((p) => {
    const sizes = db.prepare("SELECT * FROM UkuranProduk WHERE idProduk = ?").all(p.idProduk);
    const hasSize = sizes.some((s) => Number(s.ukuran) === Number(cust.ukuranSepatu) && s.stok - s.stokDireservasi > 0);
    const brandMatch = p.brand.toLowerCase() === cust.brandFavorit.toLowerCase() ? 30 : 12;
    const styleMatch = p.kategori.toLowerCase() === cust.gayaSepatu.toLowerCase() ? 20 : 10;
    const sizeMatch = hasSize ? 25 : 8;
    const voteRow = db.prepare("SELECT MAX(jumlahVote) as v FROM KandidatVoting WHERE namaModel LIKE ?").get(`%${p.namaModel.split(" ")[0]}%`);
    const hypeBoost = voteRow && voteRow.v ? Math.min(20, Math.round(voteRow.v / 25)) : 12;
    const score = Math.min(99, brandMatch + styleMatch + sizeMatch + hypeBoost);

    const revs = reviewsByProd[p.idProduk] || [];
    const kecil = revs.filter((x) => x === "Kekecilan").length;
    const besar = revs.filter((x) => x === "Kebesaran").length;
    let saranUkuran = `True to Size — Pas di EU ${cust.ukuranSepatu}`;
    if (revs.length > 0 && kecil / revs.length > 0.4) saranUkuran = `Disarankan naik 0.5 ukuran (EU ${Number(cust.ukuranSepatu) + 0.5})`;
    else if (revs.length > 0 && besar / revs.length > 0.4) saranUkuran = `Disarankan turun 0.5 ukuran (EU ${Number(cust.ukuranSepatu) - 0.5})`;

    return { idProduk: p.idProduk, skorRekomendasi: score, saranUkuran };
  }).sort((a, b) => b.skorRekomendasi - a.skorRekomendasi);
}

// ==================== BOOTSTRAP STATE ====================
function getBootstrap(customerId = "CST-001") {
  const customer = db.prepare(`
    SELECT c.*, t.namaTier, t.minPembelian, t.benefit
    FROM Customer c JOIN Tier t ON t.idTier = c.idTier
    WHERE c.idCustomer = ?
  `).get(customerId) || db.prepare(`
    SELECT c.*, t.namaTier, t.minPembelian, t.benefit
    FROM Customer c JOIN Tier t ON t.idTier = c.idTier LIMIT 1
  `).get();

  const customers = db.prepare(`
    SELECT c.*, t.namaTier FROM Customer c JOIN Tier t ON t.idTier = c.idTier ORDER BY c.tanggalDaftar DESC
  `).all();

  const team = db.prepare("SELECT * FROM AkunTim ORDER BY peran, nama").all();
  const addresses = customer ? db.prepare("SELECT * FROM Alamat WHERE idCustomer = ?").all(customer.idCustomer) : [];

  const recs = customer ? computeRecommendations(customer.idCustomer) : [];
  const recMap = Object.fromEntries(recs.map((r) => [r.idProduk, r]));

  const products = db.prepare("SELECT * FROM Produk ORDER BY idProduk").all().map((p) => {
    const ukuran = db.prepare("SELECT * FROM UkuranProduk WHERE idProduk = ? ORDER BY ukuran").all(p.idProduk);
    const ulasan = db.prepare(`
      SELECT u.*, c.nama as namaCustomer, uk.ukuran
      FROM Ulasan u
      JOIN DetailPesanan dp ON dp.idDetailPesanan = u.idDetailPesanan
      JOIN Pesanan ps ON ps.idPesanan = dp.idPesanan
      JOIN Customer c ON c.idCustomer = ps.idCustomer
      JOIN UkuranProduk uk ON uk.idUkuranProduk = dp.idUkuranProduk
      WHERE uk.idProduk = ?
      ORDER BY u.tanggalUlasan DESC
    `).all(p.idProduk);
    return { ...p, ukuran, ulasan, ai: recMap[p.idProduk] || { skorRekomendasi: 82, saranUkuran: "True to Size" } };
  });

  // Cart
  let cartItems = [];
  if (customer) {
    cartItems = db.prepare(`
      SELECT ik.*, uk.ukuran, uk.stok, uk.stokDireservasi, p.idProduk, p.brand, p.namaModel, p.harga, p.foto, p.statusProduk
      FROM ItemKeranjang ik
      JOIN Keranjang k ON k.idKeranjang = ik.idKeranjang
      JOIN UkuranProduk uk ON uk.idUkuranProduk = ik.idUkuranProduk
      JOIN Produk p ON p.idProduk = uk.idProduk
      WHERE k.idCustomer = ?
    `).all(customer.idCustomer);
  }

  // getDataKandidatVoting()
  const candidates = db.prepare("SELECT * FROM KandidatVoting ORDER BY statusVoting ASC, jumlahVote DESC").all().map((k) => {
    const votes = db.prepare("SELECT ukuranDipilih, COUNT(*) as jml FROM Vote WHERE idKandidat = ? GROUP BY ukuranDipilih ORDER BY jml DESC").all(k.idKandidat);
    const myVote = customer ? db.prepare("SELECT * FROM Vote WHERE idKandidat = ? AND idCustomer = ?").get(k.idKandidat, customer.idCustomer) : null;
    return { ...k, distribusiUkuran: votes, myVote };
  });

  // Orders with Details, QC, Shipments (1..*), Reviews (via DetailPesanan)
  const orders = db.prepare(`
    SELECT ps.*, c.nama as namaCustomer, c.noWhatsApp as waCustomer, a.alamatLengkap, a.kota
    FROM Pesanan ps
    JOIN Customer c ON c.idCustomer = ps.idCustomer
    LEFT JOIN Alamat a ON a.idAlamat = ps.idAlamat
    ORDER BY ps.tanggalPesanan DESC
  `).all().map((o) => {
    const details = db.prepare(`
      SELECT dp.*, uk.ukuran, p.idProduk, p.brand, p.namaModel, p.foto, p.kodeArtikelVendor
      FROM DetailPesanan dp
      JOIN UkuranProduk uk ON uk.idUkuranProduk = dp.idUkuranProduk
      JOIN Produk p ON p.idProduk = uk.idProduk
      WHERE dp.idPesanan = ?
    `).all(o.idPesanan).map((d) => {
      const qc = db.prepare("SELECT * FROM QualityControl WHERE idDetailPesanan = ? ORDER BY tanggalQC DESC").all(d.idDetailPesanan);
      const ulasan = db.prepare("SELECT * FROM Ulasan WHERE idDetailPesanan = ?").get(d.idDetailPesanan);
      return { ...d, qc, ulasan };
    });
    const pengiriman = db.prepare("SELECT * FROM Pengiriman WHERE idPesanan = ? ORDER BY tanggalKirim ASC").all(o.idPesanan);
    return { ...o, details, pengiriman };
  });

  // Returns (linked to Pesanan!) + comparison QC photo
  const returns = db.prepare(`
    SELECT kr.*, ps.nomorPesanan, c.nama as namaCustomer
    FROM KlaimRetur kr
    JOIN Pesanan ps ON ps.idPesanan = kr.idPesanan
    JOIN Customer c ON c.idCustomer = kr.idCustomer
    ORDER BY kr.tanggalPengajuan DESC
  `).all().map((r) => {
    const qcRow = db.prepare(`
      SELECT qc.fotoQC FROM QualityControl qc
      JOIN DetailPesanan dp ON dp.idDetailPesanan = qc.idDetailPesanan
      WHERE dp.idPesanan = ? LIMIT 1
    `).get(r.idPesanan);
    let fotoQCAwal = "/images/nb1906r.jpg";
    if (qcRow?.fotoQC) {
      try { fotoQCAwal = JSON.parse(qcRow.fotoQC)[0] || fotoQCAwal; } catch { fotoQCAwal = qcRow.fotoQC; }
    }
    return { ...r, fotoQCAwal };
  });

  const complaints = db.prepare(`
    SELECT km.*, c.nama as namaCustomer, ps.nomorPesanan
    FROM Komplain km
    JOIN Customer c ON c.idCustomer = km.idCustomer
    LEFT JOIN Pesanan ps ON ps.idPesanan = km.idPesanan
    ORDER BY km.tanggalKomplain DESC
  `).all();

  const refunds = db.prepare(`
    SELECT rf.*, ps.nomorPesanan, c.nama as namaCustomer
    FROM Refund rf
    JOIN Pesanan ps ON ps.idPesanan = rf.idPesanan
    JOIN Customer c ON c.idCustomer = ps.idCustomer
    ORDER BY rf.tanggalDiajukan DESC
  `).all();

  const campaigns = db.prepare("SELECT * FROM Kampanye ORDER BY tanggalMulai DESC").all();
  const tiers = db.prepare("SELECT * FROM Tier ORDER BY minPembelian ASC").all();
  const rewards = db.prepare("SELECT * FROM RewardVoucher ORDER BY poinDibutuhkan ASC").all();
  const vouchers = db.prepare(`
    SELECT vc.*, rv.namaVoucher, rv.jenisVoucher, rv.nilaiPotongan, c.nama as namaCustomer
    FROM VoucherCustomer vc
    LEFT JOIN RewardVoucher rv ON rv.idReward = vc.idReward
    JOIN Customer c ON c.idCustomer = vc.idCustomer
    ORDER BY vc.tanggalDiperoleh DESC
  `).all();
  const pointTx = db.prepare(`
    SELECT tp.*, c.nama as namaCustomer
    FROM TransaksiPoin tp JOIN Customer c ON c.idCustomer = tp.idCustomer
    ORDER BY tp.tanggalTransaksi DESC
  `).all();

  const restockPlans = db.prepare("SELECT * FROM RencanaRestock ORDER BY periodeAnalisis DESC").all().map((r) => ({
    ...r,
    details: db.prepare("SELECT * FROM DetailRestock WHERE idRencana = ? ORDER BY hypeScore DESC").all(r.idRencana),
  }));

  // On-the-fly Executive Report Metrics (NO Laporan table!)
  const totalRevenue = orders.filter((o) => o.statusPembayaran === "Sesuai").reduce((s, o) => s + Number(o.totalBayar), 0);
  const completedOrders = orders.filter((o) => o.statusPesanan === "Selesai").length;
  const totalQC = db.prepare("SELECT COUNT(*) as c FROM QualityControl").get().c;
  const passQC = db.prepare("SELECT COUNT(*) as c FROM QualityControl WHERE hasilQC = 'Lulus'").get().c;
  const totalPoinIssued = pointTx.filter((t) => t.jumlahPoin > 0).reduce((s, t) => s + t.jumlahPoin, 0);

  return {
    customer, customers, team, addresses, products, cartItems, candidates,
    orders, returns, complaints, refunds, campaigns, tiers, rewards, vouchers, pointTx, restockPlans,
    analytics: {
      totalRevenue,
      totalOrders: orders.length,
      completedOrders,
      qcPassRate: totalQC ? Math.round((passQC / totalQC) * 100) : 100,
      totalPoinIssued,
      totalVotes: candidates.reduce((s, k) => s + k.jumlahVote, 0),
    },
  };
}

// ==================== ROUTE HANDLER ====================
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;
  const m = req.method;

  try {
    // 1. Bootstrap
    if (m === "GET" && p === "/api/bootstrap") {
      return json(res, 200, getBootstrap(url.searchParams.get("customerId") || "CST-001"));
    }

    // 2. UC-01: Customer Registration + Kenalan Dulu
    if (m === "POST" && p === "/api/customer/register") {
      const b = await readBody(req);
      let refCust = null;
      if (b.kodeReferral?.trim()) {
        refCust = db.prepare("SELECT * FROM Customer WHERE kodeReferral = ?").get(b.kodeReferral.trim().toUpperCase());
        if (!refCust) return json(res, 400, { error: "Kode referral tidak ditemukan." });
      }
      const idCustomer = uid("CST");
      const kodeReferral = `S67-${(b.nama || "USER").replace(/[^a-zA-Z]/g, "").slice(0, 4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
      db.prepare(`INSERT INTO Customer VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        idCustomer, "TIER-1", refCust?.idCustomer || null, kodeReferral,
        b.nama, b.email, b.noWhatsApp, b.password || "cust123",
        Number(b.ukuranSepatu || 42), b.brandFavorit || "New Balance", b.gayaSepatu || "Streetwear Hype",
        "Terverifikasi", "Aktif", 0, nowIso()
      );
      db.prepare(`INSERT INTO Keranjang VALUES (?,?,?)`).run(uid("KRJ"), idCustomer, nowIso());
      if (b.alamatLengkap) {
        db.prepare(`INSERT INTO Alamat VALUES (?,?,?,?,?,?,?,?)`).run(
          uid("ALM"), idCustomer, b.nama, b.noWhatsApp, b.alamatLengkap, b.kota || "Surakarta", b.kodePos || "57141", 1
        );
      }
      return json(res, 201, { ok: true, idCustomer, kodeReferral, message: "Registrasi berhasil! Akun aktif di Tier Rookie & profil AI Kenalan Dulu tersimpan." });
    }

    // 3. UC-02: Vote Drop (cekVoteGanda + kirimVote + tambahSuara)
    if (m === "POST" && p === "/api/vote") {
      const b = await readBody(req);
      const exists = db.prepare("SELECT 1 FROM Vote WHERE idKandidat = ? AND idCustomer = ?").get(b.idKandidat, b.idCustomer);
      if (exists) return json(res, 409, { error: "Kamu sudah memberikan vote untuk kandidat ini (1 akun = 1 suara)." });
      db.prepare("INSERT INTO Vote VALUES (?,?,?,?,?)").run(uid("VOT"), b.idKandidat, b.idCustomer, Number(b.ukuranDipilih || 42), nowIso());
      db.prepare("UPDATE KandidatVoting SET jumlahVote = jumlahVote + 1 WHERE idKandidat = ?").run(b.idKandidat);
      return json(res, 201, { ok: true, message: "Vote & ukuran pilihanmu berhasil dicatat!" });
    }

    // 4. Cart Add / Remove
    if (m === "POST" && p === "/api/cart/add") {
      const b = await readBody(req);
      const krj = db.prepare("SELECT * FROM Keranjang WHERE idCustomer = ?").get(b.idCustomer);
      const uk = db.prepare("SELECT * FROM UkuranProduk WHERE idUkuranProduk = ?").get(b.idUkuranProduk);
      if (!uk || uk.stok - uk.stokDireservasi < (b.jumlah || 1)) {
        return json(res, 400, { error: "Stok ukuran tersebut tidak mencukupi." });
      }
      const ex = db.prepare("SELECT * FROM ItemKeranjang WHERE idKeranjang = ? AND idUkuranProduk = ?").get(krj.idKeranjang, b.idUkuranProduk);
      if (ex) {
        db.prepare("UPDATE ItemKeranjang SET jumlah = jumlah + ? WHERE idItemKeranjang = ?").run(b.jumlah || 1, ex.idItemKeranjang);
      } else {
        db.prepare("INSERT INTO ItemKeranjang VALUES (?,?,?,?)").run(uid("ITM"), krj.idKeranjang, b.idUkuranProduk, b.jumlah || 1);
      }
      db.prepare("UPDATE Keranjang SET tanggalDiperbarui = ? WHERE idKeranjang = ?").run(nowIso(), krj.idKeranjang);
      return json(res, 200, { ok: true });
    }

    if (m === "POST" && p === "/api/cart/remove") {
      const b = await readBody(req);
      db.prepare("DELETE FROM ItemKeranjang WHERE idItemKeranjang = ?").run(b.idItemKeranjang);
      return json(res, 200, { ok: true });
    }

    // 5. UC-03: Create Order + Apply Promo/Voucher + Reserve Stock + Upload Payment Proof on Pesanan
    if (m === "POST" && p === "/api/orders") {
      const b = await readBody(req);
      const krj = db.prepare("SELECT * FROM Keranjang WHERE idCustomer = ?").get(b.idCustomer);
      const items = db.prepare(`
        SELECT ik.*, uk.stok, uk.stokDireservasi, p.harga, p.statusProduk
        FROM ItemKeranjang ik
        JOIN UkuranProduk uk ON uk.idUkuranProduk = ik.idUkuranProduk
        JOIN Produk p ON p.idProduk = uk.idProduk
        WHERE ik.idKeranjang = ?
      `).all(krj.idKeranjang);
      if (!items.length) return json(res, 400, { error: "Keranjang masih kosong." });

      const subtotal = items.reduce((s, it) => s + it.harga * it.jumlah, 0);
      const ongkir = b.metodePenerimaan === "Ambil di Store" ? 0 : Number(b.ongkir || 24000);

      let idKampanye = null, potonganPromo = 0, kodePromo = null;
      if (b.kodePromo?.trim()) {
        const cmp = db.prepare("SELECT * FROM Kampanye WHERE kodePromo = ? AND statusKampanye IN ('Berjalan','Aktif')").get(b.kodePromo.trim().toUpperCase());
        if (!cmp) return json(res, 400, { error: "Kode promo tidak valid atau sudah berakhir." });
        if (subtotal < (cmp.minimalBelanja || 0)) return json(res, 400, { error: `Minimal belanja Rp ${Number(cmp.minimalBelanja).toLocaleString("id-ID")}` });
        idKampanye = cmp.idKampanye;
        kodePromo = cmp.kodePromo;
        potonganPromo = cmp.jenisPromo === "Persentase" ? Math.round(subtotal * (cmp.nilaiPromo / 100)) : Number(cmp.nilaiPromo || 0);
        db.prepare("UPDATE Kampanye SET kuotaTerpakai = kuotaTerpakai + 1 WHERE idKampanye = ?").run(cmp.idKampanye);
      }

      let idVoucher = null, potonganVoucher = 0;
      if (b.idVoucher) {
        const vc = db.prepare(`
          SELECT vc.*, rv.jenisVoucher, rv.nilaiPotongan FROM VoucherCustomer vc
          LEFT JOIN RewardVoucher rv ON rv.idReward = vc.idReward
          WHERE vc.idVoucher = ? AND vc.statusVoucher = 'Siap Diklaim'
        `).get(b.idVoucher);
        if (vc) {
          idVoucher = vc.idVoucher;
          potonganVoucher = vc.jenisVoucher === "Gratis Ongkir" ? ongkir : Number(vc.nilaiPotongan || 0);
          db.prepare("UPDATE VoucherCustomer SET statusVoucher = 'Sudah Diklaim' WHERE idVoucher = ?").run(vc.idVoucher);
        }
      }

      const totalBayar = Math.max(0, subtotal + ongkir - potonganPromo - potonganVoucher);
      const idPesanan = uid("PSN");
      const nomorPesanan = `S67-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(Math.floor(1000 + Math.random() * 8999))}`;
      const batasPembayaran = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
      const hasTransfer = Boolean(b.bankPengirim && b.namaPengirim);

      db.prepare(`INSERT INTO Pesanan VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        idPesanan, b.idCustomer, b.metodePenerimaan === "Ambil di Store" ? null : (b.idAlamat || null),
        idKampanye, idVoucher, null, nomorPesanan, nowIso(), b.metodePenerimaan || "Kirim ke Alamat",
        b.metodePenerimaan === "Ambil di Store" ? null : (b.kurir || "JNE Reguler"), ongkir, subtotal,
        kodePromo, potonganPromo, potonganVoucher, totalBayar,
        hasTransfer ? "Menunggu Verifikasi" : "Menunggu Pembayaran",
        hasTransfer ? "Menunggu Verifikasi" : "Belum Bayar",
        b.bankPengirim || null, b.namaPengirim || null, hasTransfer ? Number(b.nominalTransfer || totalBayar) : null,
        hasTransfer ? new Date().toISOString().slice(0, 10) : null,
        hasTransfer ? (b.buktiTransfer || "/images/nb1906r.jpg") : null,
        null, null, batasPembayaran, null
      );

      for (const it of items) {
        db.prepare("INSERT INTO DetailPesanan VALUES (?,?,?,?,?,?,?)").run(
          uid("DTL"), idPesanan, it.idUkuranProduk, it.jumlah, it.harga, it.harga * it.jumlah, "Menunggu QC"
        );
        // Reserve stock (Vendor API simulation)
        db.prepare("UPDATE UkuranProduk SET stokDireservasi = stokDireservasi + ? WHERE idUkuranProduk = ?").run(it.jumlah, it.idUkuranProduk);
      }
      db.prepare("DELETE FROM ItemKeranjang WHERE idKeranjang = ?").run(krj.idKeranjang);
      return json(res, 201, { ok: true, idPesanan, nomorPesanan, totalBayar, message: `Pesanan ${nomorPesanan} berhasil dibuat & stok telah direservasi!` });
    }

    // 6. UC-04: Confirm Order Received -> Auto MISSI Points + Tier Upgrade + Referral Bonus
    if (m === "POST" && p.match(/^\/api\/orders\/([^/]+)\/confirm-received$/)) {
      const idPesanan = p.split("/")[3];
      const ps = db.prepare("SELECT * FROM Pesanan WHERE idPesanan = ?").get(idPesanan);
      if (!ps) return json(res, 404, { error: "Pesanan tidak ditemukan." });
      db.prepare("UPDATE Pesanan SET statusPesanan = 'Selesai', waktuPenerimaan = ? WHERE idPesanan = ?").run(nowIso(), idPesanan);
      db.prepare("UPDATE Pengiriman SET statusPengiriman = 'Diterima' WHERE idPesanan = ?").run(idPesanan);

      // Calculate points from Kampanye (tipe = Loyalitas & Poin)
      const loyal = db.prepare("SELECT * FROM Kampanye WHERE tipeKampanye = 'Loyalitas & Poin' LIMIT 1").get();
      const poinEarned = Math.floor(Number(ps.totalBayar) / Number(loyal?.nominalPerPoin || 10000));
      const cust = db.prepare("SELECT * FROM Customer WHERE idCustomer = ?").get(ps.idCustomer);
      const newSaldo = cust.saldoPoin + poinEarned;
      db.prepare("UPDATE Customer SET saldoPoin = ? WHERE idCustomer = ?").run(newSaldo, cust.idCustomer);
      db.prepare("INSERT INTO TransaksiPoin VALUES (?,?,?,?,?,?,?,?,?,?)").run(
        uid("TP"), cust.idCustomer, idPesanan, null, null, "Perolehan", poinEarned, newSaldo,
        `Poin otomatis pesanan ${ps.nomorPesanan}`, nowIso()
      );

      // Evaluate Tier
      const completedCount = db.prepare("SELECT COUNT(*) as c FROM Pesanan WHERE idCustomer = ? AND statusPesanan = 'Selesai'").get(cust.idCustomer).c;
      const bestTier = db.prepare("SELECT * FROM Tier WHERE minPembelian <= ? ORDER BY minPembelian DESC LIMIT 1").get(completedCount);
      if (bestTier) db.prepare("UPDATE Customer SET idTier = ? WHERE idCustomer = ?").run(bestTier.idTier, cust.idCustomer);

      // Referral bonus on 1st completed order
      if (completedCount === 1 && cust.idPereferral) {
        const bonus = Number(loyal?.bonusPoinReferral || 100);
        const ref = db.prepare("SELECT * FROM Customer WHERE idCustomer = ?").get(cust.idPereferral);
        if (ref) {
          db.prepare("UPDATE Customer SET saldoPoin = saldoPoin + ? WHERE idCustomer = ?").run(bonus, ref.idCustomer);
          db.prepare("INSERT INTO TransaksiPoin VALUES (?,?,?,?,?,?,?,?,?,?)").run(
            uid("TP"), ref.idCustomer, idPesanan, null, null, "Bonus Referral", bonus, ref.saldoPoin + bonus,
            `Bonus referral pesanan pertama ${cust.nama}`, nowIso()
          );
        }
      }
      return json(res, 200, { ok: true, poinEarned, message: `Pesanan diterima! +${poinEarned} MISSI Points otomatis masuk ke saldo kamu.` });
    }

    // 7. UC-05: Customer Return/Exchange Claim (linked to Pesanan, <=24h check!)
    if (m === "POST" && p === "/api/returns") {
      const b = await readBody(req);
      const ps = db.prepare("SELECT * FROM Pesanan WHERE idPesanan = ?").get(b.idPesanan);
      if (!ps) return json(res, 404, { error: "Pesanan tidak ditemukan." });
      if (ps.waktuPenerimaan) {
        const hours = (Date.now() - new Date(ps.waktuPenerimaan).getTime()) / 3600000;
        if (hours > 24) return json(res, 400, { error: "Batas pengajuan retur 1×24 jam sejak penerimaan telah terlewati." });
      }
      const idKlaim = uid("KLM");
      db.prepare(`INSERT INTO KlaimRetur VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        idKlaim, b.idPesanan, b.idCustomer, null, b.jenisKlaim || "Tukar Ukuran", b.alasan,
        b.fotoKlaim || "/images/nb1906r.jpg", b.ukuranPengganti ? Number(b.ukuranPengganti) : null,
        nowIso(), "Menunggu Pengecekan", null, 0, null, null, null, null, null, null, null, null, null
      );
      return json(res, 201, { ok: true, idKlaim, message: "Pengajuan retur/tukar berhasil dikirim ke Staff Store!" });
    }

    // 8. UC-06: Customer Complaint
    if (m === "POST" && p === "/api/complaints") {
      const b = await readBody(req);
      const idKomplain = uid("KMPN");
      db.prepare(`INSERT INTO Komplain VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        idKomplain, b.idCustomer, b.idPesanan || null, null, null, b.kategoriKomplain || "Pelayanan",
        b.deskripsiKomplain, b.buktiFoto || null, null, null, "Baru", nowIso(), null
      );
      return json(res, 201, { ok: true, idKomplain, message: "Komplain berhasil dikirim. Admin akan segera menanggapi!" });
    }

    // 9. UC-07: Product Review (ONLY linked to DetailPesanan!)
    if (m === "POST" && p === "/api/reviews") {
      const b = await readBody(req);
      const ex = db.prepare("SELECT 1 FROM Ulasan WHERE idDetailPesanan = ?").get(b.idDetailPesanan);
      if (ex) return json(res, 409, { error: "Item pesanan ini sudah pernah diulas." });
      db.prepare("INSERT INTO Ulasan VALUES (?,?,?,?,?,?,?)").run(
        uid("ULS"), b.idDetailPesanan, Number(b.rating || 5), b.kesesuaianUkuran || "Pas",
        b.komentar, b.fotoUlasan || null, nowIso()
      );
      return json(res, 201, { ok: true, message: "Ulasan tersimpan & langsung memperbarui Saran Ukuran AI!" });
    }

    // 10. UC-08: Customer Redeem Points for RewardVoucher
    if (m === "POST" && p === "/api/loyalty/redeem") {
      const b = await readBody(req);
      const cust = db.prepare("SELECT * FROM Customer WHERE idCustomer = ?").get(b.idCustomer);
      const rw = db.prepare("SELECT * FROM RewardVoucher WHERE idReward = ?").get(b.idReward);
      if (!cust || !rw) return json(res, 404, { error: "Data reward tidak ditemukan." });
      if (cust.saldoPoin < rw.poinDibutuhkan) return json(res, 400, { error: "Saldo MISSI Points belum mencukupi." });
      if (rw.kuotaReward <= 0) return json(res, 400, { error: "Kuota reward sedang habis." });

      const idVoucher = uid("VCH");
      const kodeVoucher = `RWD67-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
      const exp = new Date(Date.now() + rw.masaBerlakuVoucher * 86400000).toISOString();
      const newSaldo = cust.saldoPoin - rw.poinDibutuhkan;

      db.prepare("UPDATE Customer SET saldoPoin = ? WHERE idCustomer = ?").run(newSaldo, cust.idCustomer);
      db.prepare("UPDATE RewardVoucher SET kuotaReward = kuotaReward - 1 WHERE idReward = ?").run(rw.idReward);
      db.prepare("INSERT INTO VoucherCustomer VALUES (?,?,?,?,?,?,?,?,?,?)").run(
        idVoucher, rw.idReward, cust.idCustomer, null, kodeVoucher, "Penukaran Poin",
        `Penukaran ${rw.poinDibutuhkan} poin untuk ${rw.namaVoucher}`, nowIso(), exp, "Siap Diklaim"
      );
      db.prepare("INSERT INTO TransaksiPoin VALUES (?,?,?,?,?,?,?,?,?,?)").run(
        uid("TP"), cust.idCustomer, null, idVoucher, null, "Penukaran", -rw.poinDibutuhkan, newSaldo,
        `Tukar poin: ${rw.namaVoucher}`, nowIso()
      );
      return json(res, 201, { ok: true, kodeVoucher, message: `Berhasil ditukar! Kode voucher ${kodeVoucher} siap dipakai saat checkout.` });
    }

    // 11. UC-09: Staff Store Quality Control (6 Checklist + min. 2 photos)
    if (m === "POST" && p === "/api/staff/qc") {
      const b = await readBody(req);
      const checks = [b.cekArtikelUkuran, b.cekKondisiBox, b.cekJahitanLem, b.cekKondisiSol, b.cekKebersihan, b.cekAksesori];
      const hasilQC = checks.every(Boolean) ? "Lulus" : "Gagal";
      db.prepare("INSERT INTO QualityControl VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
        uid("QC"), b.idDetailPesanan, b.idKlaim || null, "TIM-003", nowIso(),
        b.cekArtikelUkuran ? 1 : 0, b.cekKondisiBox ? 1 : 0, b.cekJahitanLem ? 1 : 0,
        b.cekKondisiSol ? 1 : 0, b.cekKebersihan ? 1 : 0, b.cekAksesori ? 1 : 0,
        JSON.stringify(b.fotoQC || ["/images/asics_kayano.jpg", "/images/asics_kayano.jpg"]),
        hasilQC, b.catatanQC || ""
      );
      db.prepare("UPDATE DetailPesanan SET statusItem = ? WHERE idDetailPesanan = ?").run(
        hasilQC === "Lulus" ? "Lolos QC" : "QC Gagal", b.idDetailPesanan
      );
      const dtl = db.prepare("SELECT idPesanan FROM DetailPesanan WHERE idDetailPesanan = ?").get(b.idDetailPesanan);
      if (dtl) {
        const ps = db.prepare("SELECT metodePenerimaan FROM Pesanan WHERE idPesanan = ?").get(dtl.idPesanan);
        const nextStatus = hasilQC === "Lulus" ? (ps.metodePenerimaan === "Ambil di Store" ? "Siap Diambil" : "Siap Dikirim") : "Siap Diproses";
        db.prepare("UPDATE Pesanan SET statusPesanan = ? WHERE idPesanan = ?").run(nextStatus, dtl.idPesanan);
      }
      return json(res, 201, { ok: true, hasilQC, message: `Hasil QC tersimpan: ${hasilQC}!` });
    }

    // 12. UC-10: Staff Store Shipment (1..* Pengiriman per Pesanan)
    if (m === "POST" && p === "/api/staff/shipments") {
      const b = await readBody(req);
      const isPickup = b.jenisPengiriman === "Ambil di Store";
      db.prepare("INSERT INTO Pengiriman VALUES (?,?,?,?,?,?,?)").run(
        uid("KRM"), b.idPesanan, "TIM-003", b.jenisPengiriman || "Pengiriman Awal",
        isPickup ? "AMBIL-DI-STORE" : (b.nomorResi || `SOC${Math.floor(1000000 + Math.random() * 8999999)}`),
        nowIso(), isPickup ? "Diterima" : "Dikirim"
      );
      db.prepare("UPDATE Pesanan SET statusPesanan = ? WHERE idPesanan = ?").run(isPickup ? "Selesai" : "Dikirim", b.idPesanan);
      return json(res, 201, { ok: true, message: "Pengiriman berhasil dicatat & status pesanan diperbarui!" });
    }

    // 13. UC-11: Staff Store Process Return Claim (Approve / Send Replacement / Request 0..1 Refund / Reject)
    if (m === "POST" && p.match(/^\/api\/staff\/returns\/([^/]+)\/process$/)) {
      const idKlaim = p.split("/")[4];
      const b = await readBody(req);
      const klm = db.prepare("SELECT * FROM KlaimRetur WHERE idKlaim = ?").get(idKlaim);
      if (!klm) return json(res, 404, { error: "Klaim retur tidak ditemukan." });

      if (b.aksi === "kirim_pengganti") {
        const resi = b.resiPengganti || `REP-${Math.floor(100000 + Math.random() * 899999)}`;
        db.prepare("UPDATE KlaimRetur SET idStaff = 'TIM-003', statusKlaim = 'Pengganti Dikirim', resiPengganti = ?, catatanPemeriksaan = ? WHERE idKlaim = ?")
          .run(resi, b.catatanPemeriksaan || "Lolos pemeriksaan fisik, unit pengganti dikirim.", idKlaim);
        db.prepare("INSERT INTO Pengiriman VALUES (?,?,?,?,?,?,?)").run(
          uid("KRM"), klm.idPesanan, "TIM-003", "Pengiriman Pengganti Retur", resi, nowIso(), "Dikirim"
        );
        return json(res, 200, { ok: true, message: `Unit pengganti dikirim dengan resi ${resi} (tercatat di Pengiriman 1..*).` });
      }
      if (b.aksi === "refund") {
        const exRef = db.prepare("SELECT 1 FROM Refund WHERE idKlaim = ?").get(idKlaim);
        if (exRef) return json(res, 409, { error: "Klaim retur ini sudah memiliki 1 Refund (relasi 0..1)." });
        const ps = db.prepare("SELECT * FROM Pesanan WHERE idPesanan = ?").get(klm.idPesanan);
        db.prepare("UPDATE KlaimRetur SET idStaff = 'TIM-003', statusKlaim = 'Menunggu Refund', catatanPemeriksaan = ? WHERE idKlaim = ?")
          .run(b.catatanPemeriksaan || "Stok pengganti habis, diteruskan ke Refund Admin.", idKlaim);
        db.prepare("INSERT INTO Refund VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
          uid("RFD"), klm.idPesanan, idKlaim, null, null, "Retur", ps.totalBayar,
          ps.bankPengirim || "BCA", "8820192831", ps.namaPengirim || "Customer", null, "Menunggu Refund", nowIso(), null
        );
        return json(res, 200, { ok: true, message: "Klaim diteruskan ke antrian Refund Admin (0..1)." });
      }
      db.prepare("UPDATE KlaimRetur SET idStaff = 'TIM-003', statusKlaim = ?, catatanPemeriksaan = ? WHERE idKlaim = ?")
        .run(b.aksi === "tolak" ? "Ditolak" : "Menunggu Barang Retur", b.catatanPemeriksaan || "", idKlaim);
      return json(res, 200, { ok: true, message: "Status klaim retur diperbarui." });
    }

    // 14. UC-12: Admin Catalog Add / Vendor API Sync
    if (m === "POST" && p === "/api/admin/products/sync-vendor") {
      db.prepare("UPDATE UkuranProduk SET terakhirSinkron = ?").run(nowIso());
      return json(res, 200, { ok: true, message: "Sinkronisasi stok per ukuran dengan API Vendor 67 Sneakers berhasil!" });
    }
    if (m === "POST" && p === "/api/admin/products") {
      const b = await readBody(req);
      const idProduk = uid("PRD");
      db.prepare("INSERT INTO Produk VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
        idProduk, "TIM-002", b.kodeArtikelVendor || `ART-${uid("VND")}`, b.brand, b.namaModel,
        b.kategori || "Streetwear Hype", b.warna || "White / Red", Number(b.harga || 2000000),
        b.deskripsi || "Sneaker original 100% BNIB 67 Sneakers Solo.", b.foto || "/images/nb1906r.jpg",
        b.statusProduk || "Ready", b.estimasiTiba || null, "Tampil"
      );
      for (const sz of [40, 41, 42, 43]) {
        db.prepare("INSERT INTO UkuranProduk VALUES (?,?,?,?,?,?)").run(uid("UKR"), idProduk, sz, Number(b.stokAwal || 3), 0, nowIso());
      }
      return json(res, 201, { ok: true, idProduk, message: "Produk baru berhasil ditambahkan ke katalog!" });
    }

    // 15. UC-13: Admin Create Voting Candidate (No DropVoting)
    if (m === "POST" && p === "/api/admin/voting") {
      const b = await readBody(req);
      db.prepare("INSERT INTO KandidatVoting VALUES (?,?,?,?,?,?,?,?,?,?)").run(
        uid("KND"), "TIM-002", b.judulVoting || "Drop Spesial 67 Sneakers", b.brand, b.namaModel,
        b.fotoKandidat || "/images/jordan_red.jpg", nowIso(),
        b.tanggalSelesai || new Date(Date.now() + 7 * 86400000).toISOString(), "Aktif", 0
      );
      return json(res, 201, { ok: true, message: "Kandidat voting baru dipublikasikan!" });
    }

    // 16. UC-14: Admin Verify Payment (Directly on Pesanan!)
    if (m === "POST" && p.match(/^\/api\/admin\/orders\/([^/]+)\/verify-payment$/)) {
      const idPesanan = p.split("/")[4];
      const b = await readBody(req);
      if (b.sesuai) {
        db.prepare(`
          UPDATE Pesanan SET idAdminVerifikasi = 'TIM-002', statusPembayaran = 'Sesuai',
          statusPesanan = 'Siap Diproses', alasanTidakSesuai = NULL, tanggalKonfirmasiBayar = ?
          WHERE idPesanan = ?
        `).run(nowIso(), idPesanan);
        return json(res, 200, { ok: true, message: "Pembayaran diverifikasi Sesuai & penjualan disinkron ke Vendor API → masuk antrian QC!" });
      } else {
        db.prepare(`
          UPDATE Pesanan SET idAdminVerifikasi = 'TIM-002', statusPembayaran = 'Tidak Sesuai',
          statusPesanan = 'Pembayaran Tidak Sesuai', alasanTidakSesuai = ?, tanggalKonfirmasiBayar = ?
          WHERE idPesanan = ?
        `).run(b.alasanTidakSesuai || "Nominal transfer belum sesuai total tagihan.", nowIso(), idPesanan);
        return json(res, 200, { ok: true, message: "Ditandai Pembayaran Tidak Sesuai dengan alasan untuk perbaikan customer." });
      }
    }

    // 17. UC-15: Admin Answer Complaint (jawabKomplain / eskalasi / 0..1 refund)
    if (m === "POST" && p.match(/^\/api\/admin\/complaints\/([^/]+)\/reply$/)) {
      const idKomplain = p.split("/")[4];
      const b = await readBody(req);
      const km = db.prepare("SELECT * FROM Komplain WHERE idKomplain = ?").get(idKomplain);
      if (!km) return json(res, 404, { error: "Komplain tidak ditemukan." });

      if (b.aksi === "eskalasi") {
        db.prepare("UPDATE Komplain SET idAdmin = 'TIM-002', idOwner = 'TIM-001', statusKomplain = 'Dieskalasi ke Owner', jawabanTanggapan = ?, waktuTanggapan = ? WHERE idKomplain = ?")
          .run(b.jawabanTanggapan || "Komplain dieskalasikan ke Owner untuk keputusan lebih lanjut.", nowIso(), idKomplain);
        return json(res, 200, { ok: true, message: "Komplain berhasil dieskalasikan ke Owner!" });
      }
      if (b.aksi === "refund") {
        const ex = db.prepare("SELECT 1 FROM Refund WHERE idKomplain = ?").get(idKomplain);
        if (ex) return json(res, 409, { error: "Komplain ini sudah memiliki 1 Refund (relasi 0..1)." });
        if (!km.idPesanan) return json(res, 400, { error: "Komplain tidak terhubung dengan pesanan." });
        db.prepare("UPDATE Komplain SET idAdmin = 'TIM-002', statusKomplain = 'Menunggu Refund', jawabanTanggapan = ?, waktuTanggapan = ? WHERE idKomplain = ?")
          .run(b.jawabanTanggapan || "Refund diajukan sebagai kompensasi.", nowIso(), idKomplain);
        db.prepare("INSERT INTO Refund VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
          uid("RFD"), km.idPesanan, null, idKomplain, "TIM-002", "Komplain", Number(b.nominalRefund || 100000),
          "BCA", "8820192831", "Customer 67 Sneakers", null, "Menunggu Refund", nowIso(), null
        );
        return json(res, 200, { ok: true, message: "Jawaban tersimpan & 1 Refund komplain berhasil dibuat!" });
      }
      const nextStatus = b.statusKomplain || "Selesai";
      db.prepare("UPDATE Komplain SET idAdmin = 'TIM-002', jawabanTanggapan = ?, waktuTanggapan = ?, statusKomplain = ?, tanggalSelesai = ? WHERE idKomplain = ?")
        .run(b.jawabanTanggapan, nowIso(), nextStatus, nextStatus === "Selesai" ? nowIso() : null, idKomplain);
      return json(res, 200, { ok: true, message: "Jawaban komplain berhasil dikirim ke Customer!" });
    }

    // 18. UC-16: Admin Complete Refund
    if (m === "POST" && p.match(/^\/api\/admin\/refunds\/([^/]+)\/complete$/)) {
      const idRefund = p.split("/")[4];
      db.prepare("UPDATE Refund SET idAdmin = 'TIM-002', statusRefund = 'Refund Selesai', buktiTransferRefund = '/images/nb1906r.jpg', tanggalSelesai = ? WHERE idRefund = ?")
        .run(nowIso(), idRefund);
      return json(res, 200, { ok: true, message: "Refund selesai & bukti transfer refund tersimpan!" });
    }

    // 19. UC-17: Admin / Owner Unified Kampanye (Create Campaign + Grant Gift/Points)
    if (m === "POST" && p === "/api/admin/campaigns") {
      const b = await readBody(req);
      db.prepare("INSERT INTO Kampanye VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
        uid("KMP"), b.idPembuat || "TIM-002", b.tipeKampanye || "Promo Diskon", b.namaKampanye,
        b.deskripsiKampanye || "Kampanye resmi 67 Sneakers Solo.", b.jenisPromo || "Persentase",
        Number(b.nilaiPromo || 10), b.kodePromo ? b.kodePromo.trim().toUpperCase() : null,
        Number(b.minimalBelanja || 0), Number(b.kuotaPromo || 50), 0,
        Number(b.nominalPerPoin || 10000), Number(b.bonusPoinReferral || 100), 365,
        nowIso(), b.tanggalSelesai || null, "Berjalan"
      );
      return json(res, 201, { ok: true, message: `Kampanye bertipe "${b.tipeKampanye}" berhasil dibuat!` });
    }

    if (m === "POST" && p === "/api/admin/campaigns/grant") {
      const b = await readBody(req);
      const cust = db.prepare("SELECT * FROM Customer WHERE idCustomer = ?").get(b.idCustomer);
      if (!cust) return json(res, 404, { error: "Customer tidak ditemukan." });
      if (b.mode === "poin") {
        const jml = Number(b.jumlahPoin || 50);
        const newSaldo = cust.saldoPoin + jml;
        db.prepare("UPDATE Customer SET saldoPoin = ? WHERE idCustomer = ?").run(newSaldo, cust.idCustomer);
        db.prepare("INSERT INTO TransaksiPoin VALUES (?,?,?,?,?,?,?,?,?,?)").run(
          uid("TP"), cust.idCustomer, null, null, "TIM-002", "Pemberian Admin", jml, newSaldo,
          b.catatan || "Bonus poin apresiasi dari Admin 67 Sneakers", nowIso()
        );
        return json(res, 201, { ok: true, message: `+${jml} MISSI Points berhasil diberikan ke ${cust.nama}!` });
      } else {
        const kode = `GIFT67-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
        const exp = new Date(Date.now() + 30 * 86400000).toISOString();
        db.prepare("INSERT INTO VoucherCustomer VALUES (?,?,?,?,?,?,?,?,?,?)").run(
          uid("VCH"), b.idReward || "RWD-001", cust.idCustomer, "TIM-002", kode, "Pemberian Admin",
          b.catatan || "Hadiah khusus dari Admin 67 Sneakers", nowIso(), exp, "Siap Diklaim"
        );
        return json(res, 201, { ok: true, message: `Hadiah/Voucher ${kode} berhasil diberikan ke ${cust.nama}!` });
      }
    }

    // 20. UC-18: Owner Restock Plan (On-the-Fly MISSI Trend Radar + Approve/Reject Master-Detail)
    if (m === "POST" && p === "/api/owner/restock/generate") {
      const idRencana = uid("RST");
      db.prepare("INSERT INTO RencanaRestock VALUES (?,?,?,?,?,?)").run(
        idRencana, null, new Date().toISOString().slice(0, 10), "Menunggu Persetujuan", null, null
      );
      const cands = db.prepare("SELECT * FROM KandidatVoting ORDER BY jumlahVote DESC LIMIT 3").all();
      for (const c of cands) {
        const hype = Math.min(98, 55 + Math.round(c.jumlahVote / 10));
        const label = hype >= 75 ? "Hot" : hype >= 45 ? "Warm" : "Cold";
        const rek = hype >= 75 ? 12 : 6;
        db.prepare("INSERT INTO DetailRestock VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").run(
          uid("DRST"), idRencana, null, c.brand, c.namaModel, 42, hype, label, 2, rek, rek, "Menunggu"
        );
      }
      return json(res, 201, { ok: true, idRencana, message: "MISSI Trend Radar (on-the-fly) selesai menghasilkan Rencana Restock baru!" });
    }

    if (m === "POST" && p.match(/^\/api\/owner\/restock\/([^/]+)\/decide$/)) {
      const idRencana = p.split("/")[4];
      const b = await readBody(req);
      const status = b.keputusan === "tolak" ? "Ditolak" : "Disetujui";
      db.prepare("UPDATE RencanaRestock SET idOwner = 'TIM-001', statusRencana = ?, catatanOwner = ?, tanggalKeputusan = ? WHERE idRencana = ?")
        .run(status, b.catatanOwner || "", nowIso(), idRencana);
      if (Array.isArray(b.items)) {
        for (const it of b.items) {
          db.prepare("UPDATE DetailRestock SET jumlahDisetujui = ?, statusItemRestock = ? WHERE idDetailRestock = ?")
            .run(Number(it.jumlahDisetujui || 0), status === "Ditolak" ? "Ditolak" : "Disetujui", it.idDetailRestock);
        }
      } else {
        db.prepare("UPDATE DetailRestock SET statusItemRestock = ? WHERE idRencana = ?").run(status, idRencana);
      }
      return json(res, 200, { ok: true, message: `Rencana Restock ${idRencana} berhasil ${status}!` });
    }

    // 21. UC-19: Owner Manage AkunTim
    if (m === "POST" && p === "/api/owner/team") {
      const b = await readBody(req);
      db.prepare("INSERT INTO AkunTim VALUES (?,?,?,?,?,?,?,?,?)").run(
        uid("TIM"), "TIM-001", b.nama, b.email, b.noWhatsApp || "081226700099", "tim123",
        b.peran || "Staff Store", "Aktif", nowIso()
      );
      return json(res, 201, { ok: true, message: `Anggota tim ${b.nama} berhasil ditambahkan!` });
    }
    if (m === "POST" && p.match(/^\/api\/owner\/team\/([^/]+)\/toggle$/)) {
      const idAkunTim = p.split("/")[4];
      const row = db.prepare("SELECT statusAkun FROM AkunTim WHERE idAkunTim = ?").get(idAkunTim);
      const next = row?.statusAkun === "Aktif" ? "Nonaktif" : "Aktif";
      db.prepare("UPDATE AkunTim SET statusAkun = ? WHERE idAkunTim = ?").run(next, idAkunTim);
      return json(res, 200, { ok: true, statusAkun: next });
    }

    // 22. UC-20: On-the-Fly CSV/Excel Export (NO Laporan table!)
    if (m === "GET" && p === "/api/owner/reports/export") {
      const rows = db.prepare(`
        SELECT ps.nomorPesanan, ps.tanggalPesanan, c.nama as customer, ps.metodePenerimaan,
               ps.totalBayar, ps.statusPembayaran, ps.statusPesanan
        FROM Pesanan ps JOIN Customer c ON c.idCustomer = ps.idCustomer
        ORDER BY ps.tanggalPesanan DESC
      `).all();
      const header = "NomorPesanan,Tanggal,Customer,Metode,TotalBayar,StatusPembayaran,StatusPesanan";
      const csv = [header, ...rows.map((r) =>
        `"${r.nomorPesanan}","${r.tanggalPesanan}","${r.customer}","${r.metodePenerimaan}",${r.totalBayar},"${r.statusPembayaran}","${r.statusPesanan}"`
      )].join("\n");
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="Laporan_MISSI_67_Sneakers.csv"',
      });
      return res.end(csv);
    }

    // Static files
    const filePath = path.join(PUBLIC_DIR, p === "/" ? "index.html" : p);
    if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      return fs.createReadStream(filePath).pipe(res);
    }
    res.writeHead(404);
    res.end("Not Found");
  } catch (err) {
    console.error(err);
    return json(res, 500, { error: err.message || "Internal server error" });
  }
});

server.listen(PORT, () => {
  console.log(`MISSI — 67 Sneakers running at http://localhost:${PORT}`);
});
