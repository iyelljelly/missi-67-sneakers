const state = {
  role: "Customer",         // Customer | Staff Store | Admin | Owner
  tab: "home",              // active visual tab per role
  customerId: "CST-001",
  search: "",
  catalogFilter: "Semua",
  campaignFilter: "Semua",
  selectedProduct: null,
  selectedSize: {},
  voteSize: {},
  toast: "",
  data: null,
};

const rp = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

function statusBadge(st) {
  const s = String(st || "");
  if (["Ready", "Sesuai", "Lulus", "Lolos QC", "Selesai", "Disetujui", "Aktif", "Berjalan", "Tersedia", "Siap Diklaim", "Refund Selesai", "Diterima"].includes(s))
    return `<span class="badge badge-success">${esc(s)}</span>`;
  if (["Pre-Order", "Menunggu Verifikasi", "Menunggu QC", "Siap Diproses", "Siap Dikirim", "Siap Diambil", "Dikirim", "Menunggu Persetujuan", "Menunggu Pengecekan", "Barang Diterima", "Diproses Admin", "Menunggu Refund", "Warm", "Terjadwal"].includes(s))
    return `<span class="badge badge-warn">${esc(s)}</span>`;
  if (["Hot", "Sneakerhead"].includes(s))
    return `<span class="badge badge-burgundy">${esc(s)}</span>`;
  if (["Tidak Sesuai", "Pembayaran Tidak Sesuai", "QC Gagal", "Gagal", "Ditolak", "Dibatalkan", "Kedaluwarsa", "Nonaktif", "Dieskalasi ke Owner"].includes(s))
    return `<span class="badge badge-danger">${esc(s)}</span>`;
  return `<span class="badge badge-neutral">${esc(s)}</span>`;
}

function showToast(msg) {
  state.toast = msg;
  render();
  setTimeout(() => { if (state.toast === msg) { state.toast = ""; render(); } }, 3800);
}

async function api(url, method = "GET", body) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Terjadi kesalahan");
  return data;
}

async function refresh() {
  state.data = await api(`/api/bootstrap?customerId=${encodeURIComponent(state.customerId)}`);
  render();
}

function switchRole(role) {
  state.role = role;
  state.selectedProduct = null;
  if (role === "Customer") state.tab = "home";
  if (role === "Staff Store") state.tab = "staff_qc";
  if (role === "Admin") state.tab = "admin_verify";
  if (role === "Owner") state.tab = "owner_restock";
  render();
}

// ==================== TOP BAR & ROLE SWITCHER ====================
function renderHeader() {
  const d = state.data;
  const cust = d.customer;
  const cartCount = d.cartItems.reduce((s, i) => s + i.jumlah, 0);
  return `
    <div class="role-strip">
      <div><strong>MISSI · 67 Sneakers Solo</strong> — Demo Multi-Role (27 Entitas/Kelas · 20 Use Case · SQLite Live)</div>
      <div class="role-pills">
        ${["Customer", "Staff Store", "Admin", "Owner"].map((r) => `
          <button class="role-pill ${state.role === r ? "active" : ""}" data-role="${r}">${r}</button>
        `).join("")}
      </div>
    </div>
    <header class="topbar">
      <div class="topbar-inner">
        <a class="brand" id="brand-home">
          <div class="brand-mark">67</div>
          <div>
            <div class="xstitch brand-title">67 SNEAKERS</div>
            <div class="brand-sub">× MISSI SOLO</div>
          </div>
        </a>
        ${state.role === "Customer" ? `
          <div class="search-box">
            <span>🔍</span>
            <input id="global-search" placeholder="Cari Nike Dunk, Samba, NB 1906R, ASICS..." value="${esc(state.search)}" />
          </div>
          <div class="nav-actions">
            <button class="tier-chip" data-tab="kampanye">${esc(cust.namaTier)} · <span class="mono">${cust.saldoPoin} Poin</span></button>
            <button class="cart-btn" data-tab="checkout">🛒 Keranjang <span class="cart-count">${cartCount}</span></button>
            <button class="btn btn-stitch btn-sm" data-tab="register">Daftar / Kenalan</button>
          </div>
        ` : `
          <div class="nav-actions">
            <span class="badge badge-burgundy">${esc(state.role.toUpperCase())} PANEL</span>
            <span class="muted">Aktif sebagai: <strong>${state.role === "Owner" ? "Pak Keanu" : state.role === "Admin" ? "Rina Kusuma" : "Budi Santoso"}</strong></span>
          </div>
        `}
      </div>
    </header>
  `;
}

// ==================== VISUAL INTERACTIVE TABS ====================
function renderVisualTabs() {
  const d = state.data;
  let tabs = [];
  if (state.role === "Customer") {
    const activeOrders = d.orders.filter((o) => o.idCustomer === d.customer.idCustomer && o.statusPesanan !== "Selesai").length;
    tabs = [
      { id: "home", thumb: `<img src="/images/nb1906r.jpg" alt="Katalog"/>`, title: "Katalog & MISSI AI", sub: `${d.products.length} Model · EU ${d.customer.ukuranSepatu}` },
      { id: "vote", thumb: `<img src="/images/nb2002r.jpg" alt="Vote"/>`, title: "Vote Drop Aktif", sub: `LIVE · ${d.candidates.filter((c) => c.statusVoting === "Aktif").length} Kandidat` },
      { id: "kampanye", thumb: "🎁", title: "Kampanye & Poin", sub: `${d.customer.saldoPoin} Poin · Referral` },
      { id: "pesanan", thumb: "📦", title: "Pesanan Saya", sub: `${activeOrders} Diproses · Tracking` },
      { id: "purnajual", thumb: "🔄", title: "Retur & Komplain", sub: "Garansi 1×24 Jam" },
    ];
  } else if (state.role === "Staff Store") {
    const qcPending = d.orders.filter((o) => o.statusPesanan === "Siap Diproses").length;
    const shipPending = d.orders.filter((o) => ["Siap Dikirim", "Siap Diambil"].includes(o.statusPesanan)).length;
    tabs = [
      { id: "staff_qc", thumb: "✅", title: "Quality Control (QC)", sub: `${qcPending} Antrian · 6 Checklist` },
      { id: "staff_ship", thumb: "🚚", title: "Pengiriman & Store", sub: `${shipPending} Siap Kirim (1..*)` },
      { id: "staff_retur", thumb: "🔄", title: "Klaim Retur / Tukar", sub: `${d.returns.length} Klaim · Foto QC vs Klaim` },
    ];
  } else if (state.role === "Admin") {
    const verif = d.orders.filter((o) => o.statusPembayaran === "Menunggu Verifikasi").length;
    const refPend = d.refunds.filter((r) => r.statusRefund === "Menunggu Refund").length;
    tabs = [
      { id: "admin_verify", thumb: "💳", title: "Verifikasi Bayar", sub: `${verif} Menunggu · Pesanan` },
      { id: "admin_catalog", thumb: `<img src="/images/dunk_panda.jpg" alt="Katalog"/>`, title: "Katalog & Vendor", sub: `${d.products.length} Produk · API Sync` },
      { id: "admin_voting", thumb: "🗳️", title: "Kandidat Voting", sub: `${d.candidates.length} Kandidat Aktif` },
      { id: "admin_campaigns", thumb: "🏷️", title: "Kelola Kampanye", sub: "Promo · Hadiah · Poin" },
      { id: "admin_complaints", thumb: "💬", title: "Komplain & Refund", sub: `${d.complaints.length} Komplain · ${refPend} Refund` },
    ];
  } else {
    const pendingRestock = d.restockPlans.filter((r) => r.statusRencana === "Menunggu Persetujuan").length;
    tabs = [
      { id: "owner_restock", thumb: "✨", title: "Restock AI Trend Radar", sub: `${pendingRestock} Menunggu Persetujuan` },
      { id: "owner_reports", thumb: "📊", title: "Laporan & Export", sub: "On-the-Fly PDF / Excel" },
      { id: "owner_team", thumb: "👥", title: "Kelola Akun Tim", sub: `${d.team.length} Anggota Tim` },
      { id: "admin_campaigns", thumb: "⭐", title: "Kampanye Loyalitas", sub: "Poin · Tier · Referral" },
    ];
  }

  return `
    <nav class="visual-tabs" aria-label="Navigasi Utama">
      ${tabs.map((t) => `
        <button class="vtab ${state.tab === t.id ? "active" : ""}" data-tab="${t.id}">
          <div class="vtab-thumb">${t.thumb}</div>
          <div>
            <div class="vtab-title">${t.title}</div>
            <div class="vtab-sub">${t.sub}</div>
          </div>
        </button>
      `).join("")}
    </nav>
  `;
}

// ==================== CUSTOMER VIEWS ====================
function renderCustomerHome() {
  const d = state.data;
  const q = state.search.trim().toLowerCase();
  const prods = d.products.filter((p) => {
    if (p.statusPublikasi !== "Tampil") return false;
    if (state.catalogFilter === "Ready" && p.statusProduk !== "Ready") return false;
    if (state.catalogFilter === "Pre-Order" && p.statusProduk !== "Pre-Order") return false;
    if (q && !`${p.brand} ${p.namaModel} ${p.kategori}`.toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => b.ai.skorRekomendasi - a.ai.skorRekomendasi);

  return `
    <section class="hero aura-wrap">
      <div class="aura-glow" style="width:480px;height:480px;right:-60px;top:-80px;"></div>
      <div class="aura-content">
        <span class="badge badge-red">× 67 SNEAKERS SOLO · ORIGINAL & QC VERIFIED</span>
        <h1 class="xstitch">CURATED HEAT.<br><span class="xstitch-red">STITCHED WITH TRUST.</span></h1>
        <p>Stok real-time per ukuran langsung dari store fisik Solo, foto 6-poin Quality Control sebelum dikirim, dan rekomendasi AI <strong>MISSI For You</strong> khusus gaya & ukuran <strong>EU ${d.customer.ukuranSepatu}</strong> milikmu.</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <button class="btn btn-red" onclick="document.getElementById('katalog-grid').scrollIntoView({behavior:'smooth'})">Jelajahi Katalog</button>
          <button class="btn btn-stitch" data-tab="vote">Ikut Vote Drop Minggu Ini</button>
        </div>
      </div>
      <div class="hero-visual aura-content">
        <img class="hero-shoe" src="/images/nb1906r.jpg" alt="New Balance 1906R 67 Sneakers" />
        <div class="hero-floats">
          <span class="float-pill">✨ Saran AI: Pas di EU ${d.customer.ukuranSepatu}</span>
          <span class="float-pill">✅ 6-Point Foto QC Terverifikasi</span>
        </div>
      </div>
    </section>

    <hr class="stitch-divider" />

    <section id="katalog-grid">
      <div class="section-head">
        <div>
          <h2 class="xstitch">MISSI FOR YOU <span class="xstitch-red">× KATALOG</span></h2>
          <div class="muted">Diurutkan otomatis oleh AI sesuai profil <strong>${esc(d.customer.nama)}</strong> (${esc(d.customer.brandFavorit)} · EU ${d.customer.ukuranSepatu})</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${["Semua", "Ready", "Pre-Order"].map((f) => `
            <button class="btn btn-sm ${state.catalogFilter === f ? "btn-red" : "btn-outline"}" data-cfilter="${f}">${f}</button>
          `).join("")}
        </div>
      </div>

      <div class="grid-3">
        ${prods.map((p) => {
          const sel = state.selectedSize[p.idProduk] || p.ukuran.find((u) => u.stok - u.stokDireservasi > 0)?.idUkuranProduk;
          return `
            <article class="card card-aura">
              <div class="prod-img-wrap" style="cursor:pointer" data-open-prod="${p.idProduk}">
                <img src="${esc(p.foto)}" alt="${esc(p.namaModel)}" />
                <div class="prod-badges">
                  ${statusBadge(p.statusProduk)}
                  <span class="badge badge-red">✨ ${p.ai.skorRekomendasi}% Cocok</span>
                </div>
              </div>
              <div style="font-size:11.5px;font-weight:700;color:var(--red);letter-spacing:0.08em;">${esc(p.brand.toUpperCase())}</div>
              <h3 style="margin:4px 0 6px;font-size:16px;cursor:pointer;" data-open-prod="${p.idProduk}">${esc(p.namaModel)}</h3>
              <div class="mono" style="font-size:16px;font-weight:700;margin-bottom:6px;">${rp(p.harga)}</div>
              <div style="font-size:12px;color:var(--ink-2);background:var(--bg-blush);padding:6px 10px;border-radius:8px;border:1px dashed var(--red-stitch);margin-bottom:10px;">
                ✨ <strong>Saran AI:</strong> ${esc(p.ai.saranUkuran)}
              </div>
              <div class="size-grid">
                ${p.ukuran.map((u) => {
                  const avail = u.stok - u.stokDireservasi;
                  return `<button class="size-chip ${sel === u.idUkuranProduk ? "active" : ""}" ${avail <= 0 ? "disabled" : ""} data-pick-size="${p.idProduk}:${u.idUkuranProduk}" title="Stok: ${avail}">EU ${u.ukuran}</button>`;
                }).join("")}
              </div>
              <div style="display:flex;gap:8px;margin-top:12px;">
                <button class="btn btn-red btn-sm" style="flex:1" data-add-cart="${p.idProduk}">+ Keranjang</button>
                <button class="btn btn-outline btn-sm" data-open-prod="${p.idProduk}">Detail & Ulasan (${p.ulasan.length})</button>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    </section>
  `;
}

function renderCustomerVote() {
  const d = state.data;
  const totalV = d.candidates.reduce((s, c) => s + c.jumlahVote, 0) || 1;
  return `
    <div class="card stitch-box aura-wrap" style="background:linear-gradient(135deg,#FFF5F5 0%,#FFFFFF 65%);margin-bottom:24px;">
      <div class="aura-glow" style="width:360px;height:360px;right:-40px;top:-60px;"></div>
      <div class="aura-content section-head" style="margin-bottom:0;">
        <div>
          <span class="badge badge-red">LIVE · getDataKandidatVoting()</span>
          <h2 class="xstitch" style="margin-top:8px;">VOTE DROP <span class="xstitch-red">MINGGU INI</span></h2>
          <p class="muted" style="margin:6px 0 0;">Pilih sneaker yang ingin didatangkan 67 Sneakers + ukuran kakimu. 1 akun = 1 vote per kandidat.</p>
        </div>
        <div class="mono" style="text-align:right;">
          <div style="font-size:22px;font-weight:800;color:var(--red);">${totalV} SUARA</div>
          <div class="muted">Input langsung ke AI Trend Radar</div>
        </div>
      </div>
    </div>

    <div class="grid-3">
      ${d.candidates.map((c, idx) => {
        const pct = Math.round((c.jumlahVote / totalV) * 100);
        const vsz = state.voteSize[c.idKandidat] || d.customer.ukuranSepatu;
        return `
          <div class="card card-aura ${idx === 0 ? "stitch-box" : ""}">
            <div class="prod-img-wrap">
              <img src="${esc(c.fotoKandidat)}" alt="${esc(c.namaModel)}" />
              <div class="prod-badges">
                ${idx === 0 ? `<span class="badge badge-burgundy">#1 TERFAVORIT</span>` : statusBadge(c.statusVoting)}
                <span class="badge badge-neutral mono">${c.jumlahVote} suara</span>
              </div>
            </div>
            <div style="font-size:11.5px;color:var(--ink-2);">${esc(c.judulVoting)}</div>
            <h3 style="margin:4px 0 6px;">${esc(c.brand)} ${esc(c.namaModel)}</h3>
            <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink-2);margin-bottom:12px;">
              <span class="mono">${pct}% suara</span>
              <span>Selesai: ${c.tanggalSelesai.slice(0, 10)}</span>
            </div>
            ${c.myVote ? `
              <button class="btn btn-ghost" style="width:100%" disabled>✓ Sudah Divote (EU ${c.myVote.ukuranDipilih})</button>
            ` : `
              <div class="form-group">
                <label>Pilih Ukuran Incaranmu</label>
                <select data-vote-size="${c.idKandidat}">
                  ${[39, 40, 41, 42, 43, 44].map((sz) => `<option value="${sz}" ${Number(vsz) === sz ? "selected" : ""}>EU ${sz}</option>`).join("")}
                </select>
              </div>
              <button class="btn btn-red" style="width:100%" data-submit-vote="${c.idKandidat}">Kirim Vote & Ukuran</button>
            `}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderCustomerCheckout() {
  const d = state.data;
  const sub = d.cartItems.reduce((s, it) => s + it.harga * it.jumlah, 0);
  const myVouchers = d.vouchers.filter((v) => v.idCustomer === d.customer.idCustomer && v.statusVoucher === "Siap Diklaim");
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">KERANJANG & <span class="xstitch-red">CHECKOUT</span></h2>
        <div class="muted">Reservasi stok otomatis ke store fisik · Pembayaran transfer manual langsung tercatat di Pesanan</div>
      </div>
    </div>
    ${d.cartItems.length === 0 ? `
      <div class="card stitch-box" style="text-align:center;padding:48px;">
        <h3 class="xstitch">KERANJANG MASIH KOSONG</h3>
        <p class="muted">Yuk pilih sneaker favoritmu di Katalog dulu!</p>
        <button class="btn btn-red" data-tab="home">Lihat Katalog Sneaker</button>
      </div>
    ` : `
      <form id="checkout-form" class="split-60-40">
        <div style="display:flex;flex-direction:column;gap:18px;">
          <div class="card">
            <h3 style="margin-top:0;">1. Item di Keranjang (${d.cartItems.length})</h3>
            ${d.cartItems.map((it) => `
              <div style="display:flex;align-items:center;gap:14px;padding:10px 0;border-bottom:1px solid var(--bg-subtle);">
                <img src="${esc(it.foto)}" style="width:72px;height:54px;object-fit:cover;border-radius:8px;" />
                <div style="flex:1;">
                  <strong>${esc(it.brand)} ${esc(it.namaModel)}</strong>
                  <div class="muted mono">EU ${it.ukuran} · Qty ${it.jumlah} · ${rp(it.harga)}</div>
                </div>
                <button type="button" class="btn btn-danger btn-sm" data-rm-cart="${it.idItemKeranjang}">Hapus</button>
              </div>
            `).join("")}
          </div>

          <div class="card">
            <h3 style="margin-top:0;">2. Metode Penerimaan & Alamat</h3>
            <div class="grid-2">
              <div class="form-group">
                <label>Metode Penerimaan</label>
                <select name="metodePenerimaan">
                  <option value="Kirim ke Alamat">Kirim ke Alamat (Kurir Rp 24.000)</option>
                  <option value="Ambil di Store">Ambil di Store 67 Sneakers Solo (Gratis)</option>
                </select>
              </div>
              <div class="form-group">
                <label>Alamat Pengiriman</label>
                <select name="idAlamat">
                  ${d.addresses.map((a) => `<option value="${a.idAlamat}">${esc(a.kota)} — ${esc(a.alamatLengkap)}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="grid-2">
              <div class="form-group">
                <label>Kode Kampanye Promo (coba: <span class="mono">DROP67</span>)</label>
                <input class="input mono" name="kodePromo" placeholder="DROP67" />
              </div>
              <div class="form-group">
                <label>Voucher Saya (${myVouchers.length} Siap Diklaim)</label>
                <select name="idVoucher">
                  <option value="">-- Tidak pakai voucher --</option>
                  ${myVouchers.map((v) => `<option value="${v.idVoucher}">${esc(v.kodeVoucher)} — ${esc(v.namaVoucher || v.sumberVoucher)}</option>`).join("")}
                </select>
              </div>
            </div>
          </div>

          <div class="card stitch-box" style="background:var(--bg-blush);">
            <h3 style="margin-top:0;">3. Konfirmasi Transfer Manual (BCA 67 Sneakers: <span class="mono">015-670-8899</span>)</h3>
            <div class="grid-2">
              <div class="form-group"><label>Bank Pengirim</label><input class="input" name="bankPengirim" value="BCA" required /></div>
              <div class="form-group"><label>Nama Pengirim</label><input class="input" name="namaPengirim" value="${esc(d.customer.nama)}" required /></div>
            </div>
            <div class="form-group"><label>Nominal Transfer (Rp)</label><input class="input mono" type="number" name="nominalTransfer" value="${sub + 24000}" required /></div>
          </div>
        </div>

        <div class="card stitch-box">
          <h3 class="xstitch" style="margin-top:0;">RINGKASAN PESANAN</h3>
          <div style="display:flex;justify-content:space-between;margin:10px 0;"><span>Subtotal</span><strong class="mono">${rp(sub)}</strong></div>
          <div style="display:flex;justify-content:space-between;margin:10px 0;"><span>Estimasi Ongkir</span><span class="mono">${rp(24000)}</span></div>
          <hr class="stitch-divider" style="margin:14px 0;" />
          <div style="display:flex;justify-content:space-between;font-size:18px;margin-bottom:16px;">
            <strong>Estimasi Total</strong><strong class="mono" style="color:var(--red);">${rp(sub + 24000)}</strong>
          </div>
          <button type="submit" class="btn btn-red" style="width:100%;">Buat Pesanan & Saya Sudah Transfer</button>
          <div class="muted" style="margin-top:10px;font-size:12px;">✨ Potensi perolehan: <strong>+${Math.floor(sub / 10000)} MISSI Points</strong> setelah pesanan diterima.</div>
        </div>
      </form>
    `}
  `;
}

function renderCustomerOrders() {
  const d = state.data;
  const myOrders = d.orders.filter((o) => o.idCustomer === d.customer.idCustomer);
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">PESANAN <span class="xstitch-red">SAYA</span></h2>
        <div class="muted">Pantau status pembayaran, foto 6-poin QC, riwayat pengiriman (1..*), dan konfirmasi penerimaan</div>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:18px;">
      ${myOrders.map((o) => `
        <div class="card card-aura">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <strong class="mono" style="font-size:15px;">${esc(o.nomorPesanan)}</strong>
              <span class="muted"> · ${o.tanggalPesanan.slice(0, 10)} · ${esc(o.metodePenerimaan)}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${statusBadge(o.statusPembayaran)}
              ${statusBadge(o.statusPesanan)}
            </div>
          </div>

          <div class="stepper">
            <span class="step done">1. Dibuat</span>
            <span class="step ${o.statusPembayaran === "Sesuai" ? "done" : "now"}">2. Verifikasi Bayar</span>
            <span class="step ${o.details.some((x) => x.statusItem === "Lolos QC") ? "done" : o.statusPesanan === "Siap Diproses" ? "now" : ""}">3. QC 6-Poin</span>
            <span class="step ${o.pengiriman.length ? "done" : ""}">4. Pengiriman (${o.pengiriman.length}x)</span>
            <span class="step ${o.statusPesanan === "Selesai" ? "done" : ""}">5. Selesai</span>
          </div>

          ${o.alasanTidakSesuai ? `<div class="badge badge-danger" style="margin-bottom:10px;">Alasan Pembayaran Tidak Sesuai: ${esc(o.alasanTidakSesuai)}</div>` : ""}

          ${o.details.map((dt) => `
            <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--bg-subtle);">
              <img src="${esc(dt.foto)}" style="width:64px;height:48px;object-fit:cover;border-radius:8px;" />
              <div style="flex:1;">
                <strong>${esc(dt.brand)} ${esc(dt.namaModel)}</strong>
                <div class="muted mono">EU ${dt.ukuran} × ${dt.jumlah} · ${rp(dt.subtotalItem)} · ${statusBadge(dt.statusItem)}</div>
              </div>
              ${o.statusPesanan === "Selesai" && !dt.ulasan ? `<button class="btn btn-stitch btn-sm" data-open-review="${dt.idDetailPesanan}">⭐ Beri Ulasan</button>` : dt.ulasan ? `<span class="badge badge-success">★ ${dt.ulasan.rating} (${dt.ulasan.kesesuaianUkuran})</span>` : ""}
            </div>
          `).join("")}

          ${o.pengiriman.length ? `
            <div style="background:var(--bg-subtle);border-radius:10px;padding:10px 14px;margin-top:10px;font-size:12.5px;">
              <strong>Riwayat Pengiriman (${o.pengiriman.length}):</strong>
              ${o.pengiriman.map((k) => `<div class="mono" style="margin-top:4px;">• [${esc(k.jenisPengiriman)}] Resi: <strong>${esc(k.nomorResi)}</strong> — ${statusBadge(k.statusPengiriman)}</div>`).join("")}
            </div>
          ` : ""}

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:14px;padding-top:12px;border-top:1px dashed var(--red-stitch);">
            <div>Total Bayar: <strong class="mono" style="color:var(--red);font-size:16px;">${rp(o.totalBayar)}</strong></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${o.statusPesanan === "Dikirim" ? `<button class="btn btn-red btn-sm" data-confirm-order="${o.idPesanan}">✓ Konfirmasi Pesanan Diterima (+Poin)</button>` : ""}
              ${o.statusPesanan === "Selesai" ? `<button class="btn btn-outline btn-sm" data-tab="purnajual">🔄 Retur / Komplain</button>` : ""}
            </div>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderCustomerAfterSales() {
  const d = state.data;
  const completedOrders = d.orders.filter((o) => o.idCustomer === d.customer.idCustomer && o.statusPesanan === "Selesai");
  const myReturns = d.returns.filter((r) => r.idCustomer === d.customer.idCustomer);
  const myComplaints = d.complaints.filter((c) => c.idCustomer === d.customer.idCustomer);
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">RETUR/TUKAR & <span class="xstitch-red">KOMPLAIN</span></h2>
        <div class="muted">Retur terhubung langsung ke Pesanan (≤1×24 jam) · Komplain dengan balasan resmi Admin</div>
      </div>
    </div>
    <div class="grid-2">
      <div class="card stitch-box">
        <h3 style="margin-top:0;">🔄 Ajukan Retur / Tukar Ukuran (UC-05)</h3>
        <form id="return-form">
          <div class="form-group">
            <label>Pilih Pesanan Selesai (≤24 jam)</label>
            <select name="idPesanan" required>
              ${completedOrders.map((o) => `<option value="${o.idPesanan}">${esc(o.nomorPesanan)} (${rp(o.totalBayar)})</option>`).join("") || `<option value="">Belum ada pesanan selesai</option>`}
            </select>
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label>Jenis Klaim</label>
              <select name="jenisKlaim"><option>Tukar Ukuran</option><option>Garansi Barang Cacat</option></select>
            </div>
            <div class="form-group">
              <label>Ukuran Pengganti (jika tukar)</label>
              <input class="input mono" type="number" name="ukuranPengganti" value="43" />
            </div>
          </div>
          <div class="form-group"><label>Alasan Retur / Tukar</label><textarea name="alasan" rows="2" required placeholder="Contoh: Ukuran sedikit sempit, mohon tukar ke EU 43"></textarea></div>
          <button class="btn btn-red" type="submit" ${completedOrders.length ? "" : "disabled"}>Kirim Pengajuan Retur</button>
        </form>
        <hr class="stitch-divider" style="margin:18px 0;" />
        <h4>Riwayat Klaim Retur Saya (${myReturns.length})</h4>
        ${myReturns.map((r) => `
          <div style="padding:8px 0;border-bottom:1px solid var(--bg-subtle);font-size:13px;">
            <strong class="mono">${esc(r.nomorPesanan)}</strong> · ${esc(r.jenisKlaim)} ${statusBadge(r.statusKlaim)}
            <div class="muted">${esc(r.alasan)} ${r.resiPengganti ? `· Resi Pengganti: <strong class="mono">${esc(r.resiPengganti)}</strong>` : ""}</div>
          </div>
        `).join("")}
      </div>

      <div class="card">
        <h3 style="margin-top:0;">💬 Ajukan Komplain (UC-06)</h3>
        <form id="complaint-form">
          <div class="grid-2">
            <div class="form-group">
              <label>Kategori Komplain</label>
              <select name="kategoriKomplain"><option>Pengiriman</option><option>Produk</option><option>Pembayaran</option><option>Pelayanan</option><option>Lainnya</option></select>
            </div>
            <div class="form-group">
              <label>Pesanan Terkait (Opsional)</label>
              <select name="idPesanan">
                <option value="">-- Umum --</option>
                ${d.orders.filter((o) => o.idCustomer === d.customer.idCustomer).map((o) => `<option value="${o.idPesanan}">${esc(o.nomorPesanan)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="form-group"><label>Deskripsi Keluhan</label><textarea name="deskripsiKomplain" rows="2" required placeholder="Tuliskan keluhanmu secara detail..."></textarea></div>
          <button class="btn btn-dark" type="submit">Kirim Komplain</button>
        </form>
        <hr class="stitch-divider" style="margin:18px 0;" />
        <h4>Status Komplain & Jawaban Admin (${myComplaints.length})</h4>
        ${myComplaints.map((c) => `
          <div style="padding:10px;border:1px solid var(--border);border-radius:10px;margin-bottom:10px;font-size:13px;">
            <div style="display:flex;justify-content:space-between;"><strong>${esc(c.kategoriKomplain)}</strong> ${statusBadge(c.statusKomplain)}</div>
            <p style="margin:6px 0;">${esc(c.deskripsiKomplain)}</p>
            ${c.jawabanTanggapan ? `<div style="background:var(--bg-blush);border-left:3px solid var(--red);padding:8px 10px;border-radius:6px;"><strong>Jawaban Admin:</strong> ${esc(c.jawabanTanggapan)}</div>` : `<div class="muted">Menunggu tanggapan Admin...</div>`}
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function renderCustomerCampaigns() {
  const d = state.data;
  const c = d.customer;
  const myVouchers = d.vouchers.filter((v) => v.idCustomer === c.idCustomer);
  const myPoints = d.pointTx.filter((t) => t.idCustomer === c.idCustomer);
  return `
    <div class="grid-2" style="margin-bottom:24px;">
      <div class="card stitch-box aura-wrap" style="background:linear-gradient(135deg,#FFF5F5 0%,#FFFFFF 75%);">
        <div class="aura-glow" style="width:280px;height:280px;right:-40px;top:-40px;"></div>
        <div class="aura-content">
          <span class="badge badge-burgundy">TIER ${esc(c.namaTier.toUpperCase())}</span>
          <div class="mono" style="font-size:36px;font-weight:800;color:var(--red);margin:10px 0 4px;">${c.saldoPoin} POIN</div>
          <div class="muted">${esc(c.benefit)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
            ${d.tiers.map((t) => `<span class="badge ${t.idTier === c.idTier ? "badge-burgundy" : "badge-neutral"}">${esc(t.namaTier)} (${t.minPembelian}+ beli)</span>`).join("")}
          </div>
        </div>
      </div>

      <div class="card stitch-box">
        <span class="badge badge-red">KAMPANYE REFERRAL</span>
        <h3 class="xstitch" style="margin:10px 0 6px;">AJAK TEMAN +100 POIN</h3>
        <p class="muted" style="margin:0 0 12px;">Bagikan kode referral unikmu — saat pesanan pertama temanmu selesai, kalian berdua dapat bonus poin!</p>
        <div style="display:flex;gap:10px;align-items:center;">
          <input class="input mono" readonly value="${esc(c.kodeReferral)}" style="font-weight:700;font-size:16px;color:var(--red);" />
          <button class="btn btn-red" onclick="navigator.clipboard?.writeText('${esc(c.kodeReferral)}'); alert('Kode referral ${esc(c.kodeReferral)} disalin!');">Salin Kode</button>
        </div>
      </div>
    </div>

    <div class="section-head"><h2 class="xstitch">TUKAR <span class="xstitch-red">MISSI POINTS</span></h2></div>
    <div class="grid-3" style="margin-bottom:28px;">
      ${d.rewards.map((r) => `
        <div class="card card-aura">
          <span class="badge badge-red">${esc(r.jenisVoucher)}</span>
          <h3 style="margin:10px 0 6px;">${esc(r.namaVoucher)}</h3>
          <div class="mono" style="font-size:20px;font-weight:800;color:var(--red);margin-bottom:6px;">${r.poinDibutuhkan} Poin</div>
          <div class="muted" style="margin-bottom:14px;">Kuota tersedia: <strong>${r.kuotaReward}</strong> · Berlaku ${r.masaBerlakuVoucher} hari</div>
          <button class="btn btn-red btn-sm" style="width:100%" data-redeem="${r.idReward}" ${c.saldoPoin < r.poinDibutuhkan || r.kuotaReward <= 0 ? "disabled" : ""}>Tukar Poin Sekarang</button>
        </div>
      `).join("")}
    </div>

    <div class="grid-2">
      <div class="card">
        <h3 style="margin-top:0;">🎟️ Voucher Saya (${myVouchers.length})</h3>
        ${myVouchers.map((v) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--bg-subtle);">
            <div>
              <strong class="mono" style="color:var(--red);">${esc(v.kodeVoucher)}</strong> · ${esc(v.namaVoucher || "Voucher Hadiah")}
              <div class="muted" style="font-size:12px;">Sumber: ${esc(v.sumberVoucher)} ${v.catatanPemberian ? `· ${esc(v.catatanPemberian)}` : ""}</div>
            </div>
            ${statusBadge(v.statusVoucher)}
          </div>
        `).join("")}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">📜 Riwayat Mutasi Poin</h3>
        ${myPoints.map((t) => `
          <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--bg-subtle);font-size:13px;">
            <div><strong>${esc(t.jenisTransaksi)}</strong><div class="muted" style="font-size:12px;">${esc(t.keterangan || "")}</div></div>
            <strong class="mono" style="color:${t.jumlahPoin >= 0 ? "var(--success)" : "var(--red)"};">${t.jumlahPoin >= 0 ? "+" : ""}${t.jumlahPoin}</strong>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function renderCustomerRegister() {
  return `
    <div class="grid-2">
      <div class="card stitch-box aura-wrap" style="background:linear-gradient(135deg,#FFF5F5 0%,#FFFFFF 75%);">
        <div class="aura-glow" style="width:320px;height:320px;right:-40px;bottom:-40px;"></div>
        <div class="aura-content">
          <span class="badge badge-red">× UC-01 · REGISTRASI & KENALAN DULU</span>
          <h2 class="xstitch" style="margin:12px 0;">GABUNG KE <span class="xstitch-red">67 SNEAKERS</span></h2>
          <p class="muted">Isi profil <strong>Kenalan Dulu</strong> supaya AI <strong>MISSI For You</strong> langsung merekomendasikan sneaker sesuai ukuran kaki, brand favorit, dan gayamu sejak hari pertama!</p>
          <img src="/images/samba_red.jpg" style="width:100%;border-radius:14px;margin-top:12px;" alt="67 Sneakers" />
        </div>
      </div>
      <form id="register-form" class="card">
        <h3 style="margin-top:0;">Data Akun & Preferensi AI</h3>
        <div class="grid-2">
          <div class="form-group"><label>Nama Lengkap</label><input class="input" name="nama" required placeholder="Raka Mahendra" /></div>
          <div class="form-group"><label>Email</label><input class="input" type="email" name="email" required placeholder="raka@gmail.com" /></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>No. WhatsApp</label><input class="input" name="noWhatsApp" required placeholder="0812..." /></div>
          <div class="form-group"><label>Kode Referral Teman (Opsional — coba: S67-ADIT99)</label><input class="input mono" name="kodeReferral" placeholder="S67-ADIT99" /></div>
        </div>
        <hr class="stitch-divider" style="margin:14px 0;" />
        <div class="grid-3">
          <div class="form-group"><label>Ukuran Sepatu (EU)</label><select name="ukuranSepatu">${[39,40,41,42,43,44].map((s) => `<option value="${s}" ${s===42?"selected":""}>EU ${s}</option>`).join("")}</select></div>
          <div class="form-group"><label>Brand Favorit</label><select name="brandFavorit"><option>New Balance</option><option>Nike</option><option>Adidas</option><option>ASICS</option><option>Jordan</option></select></div>
          <div class="form-group"><label>Gaya Sepatu</label><select name="gayaSepatu"><option>Running Retro</option><option>Streetwear Hype</option><option>Casual Daily</option></select></div>
        </div>
        <div class="form-group"><label>Alamat Utama</label><input class="input" name="alamatLengkap" placeholder="Jl. Slamet Riyadi No. 12, Surakarta" /></div>
        <button class="btn btn-red" type="submit" style="width:100%;">Daftar & Aktifkan Profil AI</button>
      </form>
    </div>
  `;
}

// ==================== STAFF STORE VIEWS ====================
function renderStaffQC() {
  const d = state.data;
  const queue = d.orders.filter((o) => o.statusPesanan === "Siap Diproses");
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">QUALITY CONTROL <span class="xstitch-red">6-POIN SOP</span></h2>
        <div class="muted">Periksa fisik sepatu & unggah minimal 2 foto QC sebelum dikemas (UC-09)</div>
      </div>
    </div>
    ${queue.length === 0 ? `<div class="card stitch-box">Semua antrian QC sudah beres! 🎉</div>` : queue.map((o) => o.details.map((dt) => `
      <form class="card stitch-box qc-form" data-detail="${dt.idDetailPesanan}" style="margin-bottom:18px;">
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
          <img src="${esc(dt.foto)}" style="width:88px;height:66px;object-fit:cover;border-radius:10px;" />
          <div>
            <div class="mono"><strong>${esc(o.nomorPesanan)}</strong> · ${esc(o.namaCustomer)}</div>
            <h3 style="margin:4px 0;">${esc(dt.brand)} ${esc(dt.namaModel)} — <span class="mono" style="color:var(--red);">EU ${dt.ukuran}</span></h3>
          </div>
        </div>
        <div class="grid-3" style="margin-bottom:12px;">
          ${[
            ["cekArtikelUkuran", "1. Artikel & Ukuran Sesuai"],
            ["cekKondisiBox", "2. Kondisi Box Utuh"],
            ["cekJahitanLem", "3. Jahitan & Lem Rapi"],
            ["cekKondisiSol", "4. Kondisi Sol Bersih"],
            ["cekKebersihan", "5. Kebersihan Upper"],
            ["cekAksesori", "6. Tali & Aksesori Lengkap"],
          ].map(([k, lbl]) => `
            <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1px solid var(--border);border-radius:9px;cursor:pointer;background:var(--bg-subtle);">
              <input type="checkbox" name="${k}" checked /> <span style="font-size:13px;font-weight:600;">${lbl}</span>
            </label>
          `).join("")}
        </div>
        <div class="form-group"><label>Catatan QC (foto QC otomatis terlampir min. 2 foto)</label><input class="input" name="catatanQC" value="Kondisi fisik mulus, 6 poin SOP terpenuhi." /></div>
        <button class="btn btn-red" type="submit">Simpan Hasil QC</button>
      </form>
    `).join("")).join("")}
  `;
}

function renderStaffShipments() {
  const d = state.data;
  const readyShip = d.orders.filter((o) => ["Siap Dikirim", "Siap Diambil", "Dikirim"].includes(o.statusPesanan));
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">PENGIRIMAN <span class="xstitch-red">(1..* PER PESANAN)</span></h2>
        <div class="muted">Mendukung Pengiriman Awal, Pengiriman Pengganti Retur, maupun serah terima Ambil di Store (UC-10)</div>
      </div>
    </div>
    <div class="grid-2">
      ${readyShip.map((o) => `
        <form class="card ship-form" data-order="${o.idPesanan}">
          <div style="display:flex;justify-content:space-between;">
            <strong class="mono">${esc(o.nomorPesanan)}</strong> ${statusBadge(o.statusPesanan)}
          </div>
          <div class="muted" style="margin:6px 0 12px;">${esc(o.namaCustomer)} · ${esc(o.metodePenerimaan)} · Riwayat kirim: ${o.pengiriman.length}x</div>
          <div class="grid-2">
            <div class="form-group">
              <label>Jenis Pengiriman</label>
              <select name="jenisPengiriman">
                <option value="Pengiriman Awal">Pengiriman Awal</option>
                <option value="Pengiriman Pengganti Retur">Pengiriman Pengganti Retur</option>
                <option value="Ambil di Store" ${o.metodePenerimaan === "Ambil di Store" ? "selected" : ""}>Ambil di Store</option>
              </select>
            </div>
            <div class="form-group"><label>Nomor Resi</label><input class="input mono" name="nomorResi" placeholder="SOC88912004" /></div>
          </div>
          <button class="btn btn-red btn-sm" type="submit">Simpan Pengiriman / Serah Terima</button>
        </form>
      `).join("")}
    </div>
  `;
}

function renderStaffReturns() {
  const d = state.data;
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">PROSES KLAIM <span class="xstitch-red">RETUR / TUKAR</span></h2>
        <div class="muted">Bandingkan Foto QC Sebelum Kirim vs Foto Klaim Customer berdampingan (UC-11)</div>
      </div>
    </div>
    ${d.returns.map((r) => `
      <div class="card stitch-box" style="margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div><strong class="mono">${esc(r.nomorPesanan)}</strong> · ${esc(r.namaCustomer)} · <strong>${esc(r.jenisKlaim)}</strong> ${r.ukuranPengganti ? `(→ EU ${r.ukuranPengganti})` : ""}</div>
          ${statusBadge(r.statusKlaim)}
        </div>
        <div class="grid-2" style="margin-bottom:12px;">
          <div style="background:var(--bg-subtle);padding:10px;border-radius:10px;">
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;">📸 Foto QC Sebelum Kirim (Store)</div>
            <img src="${esc(r.fotoQCAwal)}" style="width:100%;max-height:180px;object-fit:cover;border-radius:8px;" />
          </div>
          <div style="background:var(--bg-blush);padding:10px;border-radius:10px;">
            <div style="font-size:12px;font-weight:700;color:var(--red);margin-bottom:6px;">📸 Foto Klaim Customer (≤24 Jam)</div>
            <img src="${esc(r.fotoKlaim)}" style="width:100%;max-height:180px;object-fit:cover;border-radius:8px;" />
          </div>
        </div>
        <p style="margin:6px 0 12px;"><strong>Alasan:</strong> ${esc(r.alasan)}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-red btn-sm" data-proc-ret="${r.idKlaim}:kirim_pengganti">✓ Lolos → Kirim Pengganti (1..* Pengiriman)</button>
          <button class="btn btn-stitch btn-sm" data-proc-ret="${r.idKlaim}:refund">💸 Stok Habis → Ajukan Refund (0..1)</button>
          <button class="btn btn-danger btn-sm" data-proc-ret="${r.idKlaim}:tolak">✕ Tolak Klaim</button>
        </div>
      </div>
    `).join("")}
  `;
}

// ==================== ADMIN VIEWS ====================
function renderAdminVerify() {
  const d = state.data;
  const list = d.orders;
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">VERIFIKASI <span class="xstitch-red">PEMBAYARAN</span></h2>
        <div class="muted">Status & bukti transfer disimpan langsung di Pesanan (1-to-1) — UC-14</div>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Nomor Pesanan</th><th>Customer</th><th>Bank & Pengirim</th><th>Tagihan / Transfer</th><th>Status Bayar</th><th>Aksi Admin</th></tr></thead>
        <tbody>
          ${list.map((o) => `
            <tr>
              <td class="mono"><strong>${esc(o.nomorPesanan)}</strong></td>
              <td>${esc(o.namaCustomer)}</td>
              <td>${esc(o.bankPengirim || "-")} · ${esc(o.namaPengirim || "-")}</td>
              <td class="mono"><strong>${rp(o.totalBayar)}</strong><div class="muted" style="font-size:11.5px;">Tf: ${o.nominalTransfer ? rp(o.nominalTransfer) : "-"}</div></td>
              <td>${statusBadge(o.statusPembayaran)}</td>
              <td>
                ${o.statusPembayaran !== "Sesuai" ? `
                  <div style="display:flex;gap:6px;">
                    <button class="btn btn-red btn-sm" data-verify="${o.idPesanan}:1">✓ Sesuai</button>
                    <button class="btn btn-danger btn-sm" data-verify="${o.idPesanan}:0">✕ Tidak Sesuai</button>
                  </div>
                ` : `<span class="muted">Terverifikasi ✓</span>`}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderAdminCatalog() {
  const d = state.data;
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">KATALOG PRODUK & <span class="xstitch-red">VENDOR API</span></h2>
        <div class="muted">Tarik artikel & sinkronisasi stok per ukuran dengan store fisik 67 Sneakers (UC-12)</div>
      </div>
      <button class="btn btn-stitch" id="btn-sync-vendor">🔄 Sync Stok API Vendor Sekarang</button>
    </div>
    <div class="split-60-40">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Sneaker</th><th>SKU Vendor</th><th>Harga</th><th>Status</th><th>Stok EU</th></tr></thead>
          <tbody>
            ${d.products.map((p) => `
              <tr>
                <td><strong>${esc(p.brand)}</strong> ${esc(p.namaModel)}</td>
                <td class="mono" style="font-size:12px;">${esc(p.kodeArtikelVendor)}</td>
                <td class="mono">${rp(p.harga)}</td>
                <td>${statusBadge(p.statusProduk)}</td>
                <td class="mono" style="font-size:11.5px;">${p.ukuran.map((u) => `${u.ukuran}:${u.stok}`).join(" · ")}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      <form id="add-prod-form" class="card stitch-box">
        <h3 style="margin-top:0;">+ Tambah Produk Katalog</h3>
        <div class="form-group"><label>Brand</label><input class="input" name="brand" required placeholder="Nike / New Balance" /></div>
        <div class="form-group"><label>Nama Model</label><input class="input" name="namaModel" required placeholder="Air Max 95 Neon" /></div>
        <div class="grid-2">
          <div class="form-group"><label>Harga (Rp)</label><input class="input mono" type="number" name="harga" value="2350000" required /></div>
          <div class="form-group"><label>Status</label><select name="statusProduk"><option>Ready</option><option>Pre-Order</option></select></div>
        </div>
        <div class="form-group"><label>Foto Studio</label><select name="foto">
          <option value="/images/nb1906r.jpg">NB 1906R Silver</option>
          <option value="/images/dunk_panda.jpg">Dunk Low Panda</option>
          <option value="/images/samba_red.jpg">Samba OG Red</option>
          <option value="/images/asics_kayano.jpg">ASICS Kayano 14</option>
          <option value="/images/jordan_red.jpg">Jordan 1 Low Red</option>
          <option value="/images/nb2002r.jpg">NB 2002R Grey</option>
        </select></div>
        <button class="btn btn-red" type="submit" style="width:100%;">Simpan ke Katalog</button>
      </form>
    </div>
  `;
}

function renderAdminVoting() {
  const d = state.data;
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">KELOLA <span class="xstitch-red">KANDIDAT VOTING</span></h2>
        <div class="muted">Tanpa DropVoting — tanggal & status langsung di KandidatVoting (UC-13)</div>
      </div>
    </div>
    <div class="split-60-40">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Judul & Model</th><th>Periode</th><th>Suara</th><th>Status</th></tr></thead>
          <tbody>
            ${d.candidates.map((c) => `
              <tr>
                <td><strong>${esc(c.brand)} ${esc(c.namaModel)}</strong><div class="muted" style="font-size:12px;">${esc(c.judulVoting)}</div></td>
                <td class="mono" style="font-size:12px;">${c.tanggalMulai.slice(0,10)} → ${c.tanggalSelesai.slice(0,10)}</td>
                <td class="mono"><strong>${c.jumlahVote}</strong></td>
                <td>${statusBadge(c.statusVoting)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      <form id="add-vote-form" class="card stitch-box">
        <h3 style="margin-top:0;">+ Tambah Kandidat Voting</h3>
        <div class="form-group"><label>Judul Voting</label><input class="input" name="judulVoting" value="Drop Awal Tahun — Batch #15" required /></div>
        <div class="form-group"><label>Brand</label><input class="input" name="brand" required placeholder="Adidas" /></div>
        <div class="form-group"><label>Nama Model</label><input class="input" name="namaModel" required placeholder="Gazelle Indoor Collegiate Red" /></div>
        <div class="form-group"><label>Foto Kandidat</label><select name="fotoKandidat">
          <option value="/images/samba_red.jpg">Samba / Gazelle Red</option>
          <option value="/images/jordan_red.jpg">Jordan 1 Low Red</option>
          <option value="/images/nb2002r.jpg">NB 2002R Rain Cloud</option>
        </select></div>
        <button class="btn btn-red" type="submit" style="width:100%;">Publikasikan Kandidat</button>
      </form>
    </div>
  `;
}

function renderAdminCampaigns() {
  const d = state.data;
  const list = state.campaignFilter === "Semua" ? d.campaigns : d.campaigns.filter((c) => c.tipeKampanye === state.campaignFilter);
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">KELOLA <span class="xstitch-red">KAMPANYE TERPADU</span></h2>
        <div class="muted">Promo Diskon, Loyalitas & Poin, Hadiah & Voucher, dan Referral dalam 1 tabel Kampanye (UC-17)</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${["Semua", "Promo Diskon", "Loyalitas & Poin", "Hadiah & Voucher", "Referral"].map((t) => `
          <button class="btn btn-sm ${state.campaignFilter === t ? "btn-red" : "btn-outline"}" data-cmp-filter="${t}">${t}</button>
        `).join("")}
      </div>
    </div>

    <div class="table-wrap" style="margin-bottom:22px;">
      <table>
        <thead><tr><th>Nama Kampanye</th><th>Tipe Kampanye</th><th>Kode / Aturan</th><th>Kuota</th><th>Status</th></tr></thead>
        <tbody>
          ${list.map((c) => `
            <tr>
              <td><strong>${esc(c.namaKampanye)}</strong><div class="muted" style="font-size:12px;">${esc(c.deskripsiKampanye)}</div></td>
              <td><span class="badge badge-red">${esc(c.tipeKampanye)}</span></td>
              <td class="mono" style="font-size:12px;">${c.kodePromo ? `${esc(c.kodePromo)} (${c.nilaiPromo}${c.jenisPromo === "Persentase" ? "%" : " Rp"})` : c.nominalPerPoin ? `1 Poin / ${rp(c.nominalPerPoin)}` : `Bonus ${c.bonusPoinReferral || 0} Poin`}</td>
              <td class="mono">${c.kuotaPromo ? `${c.kuotaTerpakai}/${c.kuotaPromo}` : "Unlimited"}</td>
              <td>${statusBadge(c.statusKampanye)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <div class="grid-2">
      <form id="add-campaign-form" class="card">
        <h3 style="margin-top:0;">+ Buat Kampanye Baru</h3>
        <div class="grid-2">
          <div class="form-group"><label>Tipe Kampanye</label><select name="tipeKampanye"><option>Promo Diskon</option><option>Loyalitas & Poin</option><option>Hadiah & Voucher</option><option>Referral</option></select></div>
          <div class="form-group"><label>Nama Kampanye</label><input class="input" name="namaKampanye" required placeholder="Flash Drop Solo 15%" /></div>
        </div>
        <div class="grid-3">
          <div class="form-group"><label>Kode Promo</label><input class="input mono" name="kodePromo" placeholder="SOLO15" /></div>
          <div class="form-group"><label>Nilai (%)</label><input class="input mono" type="number" name="nilaiPromo" value="15" /></div>
          <div class="form-group"><label>Kuota</label><input class="input mono" type="number" name="kuotaPromo" value="50" /></div>
        </div>
        <button class="btn btn-red" type="submit">Buat Kampanye</button>
      </form>

      <form id="grant-form" class="card stitch-box" style="background:var(--bg-blush);">
        <h3 style="margin-top:0;">🎁 Berikan Hadiah / Voucher / Poin Manual ke Customer</h3>
        <div class="grid-2">
          <div class="form-group">
            <label>Pilih Customer</label>
            <select name="idCustomer">${d.customers.map((c) => `<option value="${c.idCustomer}">${esc(c.nama)} (${c.saldoPoin} Poin)</option>`).join("")}</select>
          </div>
          <div class="form-group">
            <label>Jenis Pemberian</label>
            <select name="mode"><option value="voucher">Hadiah Voucher / Kaos Kaki Gratis</option><option value="poin">Tambah MISSI Points Manual</option></select>
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Jumlah Poin (jika poin)</label><input class="input mono" type="number" name="jumlahPoin" value="100" /></div>
          <div class="form-group"><label>Catatan Pemberian</label><input class="input" name="catatan" value="Apresiasi pelanggan setia 67 Sneakers" /></div>
        </div>
        <button class="btn btn-red" type="submit">Kirim Hadiah / Poin</button>
      </form>
    </div>
  `;
}

function renderAdminComplaintsRefunds() {
  const d = state.data;
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">KOMPLAIN & <span class="xstitch-red">REFUND (0..1)</span></h2>
        <div class="muted">Admin menjawab komplain (`jawabKomplain()`), eskalasi ke Owner, dan mengeksekusi antrian Refund (UC-15, UC-16)</div>
      </div>
    </div>
    <div class="grid-2">
      <div class="card">
        <h3 style="margin-top:0;">💬 Antrian Komplain (${d.complaints.length})</h3>
        ${d.complaints.map((c) => `
          <form class="reply-form" data-complaint="${c.idKomplain}" style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;">
              <strong>${esc(c.namaCustomer)} · ${esc(c.kategoriKomplain)}</strong> ${statusBadge(c.statusKomplain)}
            </div>
            <p style="margin:6px 0;font-size:13px;">${esc(c.deskripsiKomplain)}</p>
            <div class="form-group"><textarea name="jawabanTanggapan" rows="2" placeholder="Tulis jawaban resmi Admin...">${esc(c.jawabanTanggapan || "")}</textarea></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-red btn-sm" type="submit">Kirim Jawaban (Selesai)</button>
              <button class="btn btn-outline btn-sm" type="button" data-comp-act="${c.idKomplain}:eskalasi">Eskalasi Owner</button>
              <button class="btn btn-stitch btn-sm" type="button" data-comp-act="${c.idKomplain}:refund">Ajukan Refund (0..1)</button>
            </div>
          </form>
        `).join("")}
      </div>

      <div class="card stitch-box">
        <h3 style="margin-top:0;">💸 Antrian Refund (${d.refunds.length})</h3>
        ${d.refunds.map((r) => `
          <div style="padding:12px;border:1px solid var(--border);border-radius:10px;margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;">
              <strong class="mono">${esc(r.nomorPesanan)}</strong> ${statusBadge(r.statusRefund)}
            </div>
            <div style="margin:6px 0;font-size:13px;">
              Sumber: <span class="badge badge-neutral">${esc(r.sumberRefund)}</span> · Nominal: <strong class="mono" style="color:var(--red);">${rp(r.nominalRefund)}</strong>
            </div>
            <div class="muted" style="font-size:12px;margin-bottom:8px;">Rekening: ${esc(r.bankTujuan)} ${esc(r.noRekeningTujuan)} a.n. ${esc(r.namaPemilikRekening)}</div>
            ${r.statusRefund === "Menunggu Refund" ? `<button class="btn btn-red btn-sm" data-complete-refund="${r.idRefund}">✓ Selesaikan Transfer Refund</button>` : `<span class="badge badge-success">Transfer Selesai ✓</span>`}
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

// ==================== OWNER VIEWS ====================
function renderOwnerRestock() {
  const d = state.data;
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">MISSI TREND RADAR <span class="xstitch-red">× RESTOCK</span></h2>
        <div class="muted">AI menganalisis sinyal tren on-the-fly (tanpa tabel InsightTren) → Master–Detail RencanaRestock & DetailRestock (UC-18)</div>
      </div>
      <button class="btn btn-red" id="btn-gen-restock">✨ Jalankan AI Trend Radar Sekarang</button>
    </div>

    ${d.restockPlans.map((r) => `
      <form class="card stitch-box restock-form" data-plan="${r.idRencana}" style="margin-bottom:22px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <strong class="mono">${esc(r.idRencana)}</strong> · Periode Analisis: <strong>${esc(r.periodeAnalisis)}</strong>
          </div>
          ${statusBadge(r.statusRencana)}
        </div>
        <div class="table-wrap" style="margin-bottom:14px;">
          <table>
            <thead><tr><th>Brand & Model</th><th>Ukuran</th><th>Hype Score</th><th>Stok</th><th>Rek. AI</th><th>Disetujui Owner</th><th>Status</th></tr></thead>
            <tbody>
              ${r.details.map((dt) => `
                <tr>
                  <td><strong>${esc(dt.brand)}</strong> ${esc(dt.namaModel)}</td>
                  <td class="mono">EU ${dt.ukuran}</td>
                  <td><strong class="mono">${dt.hypeScore}/100</strong> ${statusBadge(dt.labelHype)}</td>
                  <td class="mono">${dt.stokTersedia}</td>
                  <td class="mono" style="color:var(--red);">+${dt.rekomendasiJumlah}</td>
                  <td><input class="input mono" type="number" style="width:84px;" data-drst="${dt.idDetailRestock}" value="${dt.jumlahDisetujui}" ${r.statusRencana !== "Menunggu Persetujuan" ? "disabled" : ""} /></td>
                  <td>${statusBadge(dt.statusItemRestock)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        ${r.statusRencana === "Menunggu Persetujuan" ? `
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <input class="input" name="catatanOwner" placeholder="Catatan Owner untuk supplier / Admin..." style="flex:1;min-width:240px;" />
            <button class="btn btn-red" type="submit">✓ Setujui Rencana Restock</button>
            <button class="btn btn-danger" type="button" data-reject-restock="${r.idRencana}">✕ Tolak</button>
          </div>
        ` : `<div class="muted">Catatan Owner: ${esc(r.catatanOwner || "-")}</div>`}
      </form>
    `).join("")}
  `;
}

function renderOwnerReports() {
  const d = state.data;
  const a = d.analytics;
  return `
    <div class="section-head">
      <div>
        <h2 class="xstitch">LAPORAN EKSEKUTIF <span class="xstitch-red">(ON-THE-FLY)</span></h2>
        <div class="muted">Dihitung langsung dari data transaksi tanpa tabel Laporan di database (UC-20)</div>
      </div>
      <div style="display:flex;gap:8px;">
        <a class="btn btn-stitch" href="/api/owner/reports/export">📥 Unduh Excel / CSV</a>
        <button class="btn btn-red" onclick="window.print()">🖨️ Cetak / Simpan PDF</button>
      </div>
    </div>
    <div class="grid-4" style="margin-bottom:24px;">
      <div class="kpi-card stitch-box" style="background:var(--bg-blush);"><div class="kpi-label">Total Omzet Terverifikasi</div><div class="kpi-val mono" style="color:var(--red);">${rp(a.totalRevenue)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Total / Pesanan Selesai</div><div class="kpi-val mono">${a.completedOrders} / ${a.totalOrders}</div></div>
      <div class="kpi-card"><div class="kpi-label">Tingkat Lulus QC 6-Poin</div><div class="kpi-val mono" style="color:var(--success);">${a.qcPassRate}%</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Vote Drop & Poin</div><div class="kpi-val mono">${a.totalVotes} Vote · ${a.totalPoinIssued} Pt</div></div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Nomor Pesanan</th><th>Customer</th><th>Tanggal</th><th>Total Bayar</th><th>Status Bayar</th><th>Status Pesanan</th></tr></thead>
        <tbody>
          ${d.orders.map((o) => `
            <tr>
              <td class="mono"><strong>${esc(o.nomorPesanan)}</strong></td>
              <td>${esc(o.namaCustomer)}</td>
              <td class="mono">${o.tanggalPesanan.slice(0, 10)}</td>
              <td class="mono">${rp(o.totalBayar)}</td>
              <td>${statusBadge(o.statusPembayaran)}</td>
              <td>${statusBadge(o.statusPesanan)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderOwnerTeam() {
  const d = state.data;
  return `
    <div class="section-head">
      <div><h2 class="xstitch">KELOLA <span class="xstitch-red">AKUN TIM</span></h2><div class="muted">Owner, Admin, & Staff Store dalam 1 tabel AkunTim (UC-19)</div></div>
    </div>
    <div class="split-60-40">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Nama</th><th>Email & WA</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${d.team.map((t) => `
              <tr>
                <td><strong>${esc(t.nama)}</strong></td>
                <td style="font-size:12.5px;">${esc(t.email)}<div class="muted mono">${esc(t.noWhatsApp)}</div></td>
                <td><span class="badge badge-burgundy">${esc(t.peran)}</span></td>
                <td>${statusBadge(t.statusAkun)}</td>
                <td>${t.peran !== "Owner" ? `<button class="btn btn-outline btn-sm" data-toggle-team="${t.idAkunTim}">${t.statusAkun === "Aktif" ? "Nonaktifkan" : "Aktifkan"}</button>` : "—"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      <form id="add-team-form" class="card stitch-box">
        <h3 style="margin-top:0;">+ Tambah Anggota Tim</h3>
        <div class="form-group"><label>Nama</label><input class="input" name="nama" required placeholder="Dimas Pratama" /></div>
        <div class="form-group"><label>Email</label><input class="input" type="email" name="email" required placeholder="dimas@67sneakers.id" /></div>
        <div class="grid-2">
          <div class="form-group"><label>No. WhatsApp</label><input class="input" name="noWhatsApp" value="081226700088" /></div>
          <div class="form-group"><label>Peran</label><select name="peran"><option>Staff Store</option><option>Admin</option></select></div>
        </div>
        <button class="btn btn-red" type="submit" style="width:100%;">Simpan Anggota Tim</button>
      </form>
    </div>
  `;
}

// ==================== PRODUCT DETAIL MODAL ====================
function renderProductModal() {
  if (!state.selectedProduct) return "";
  const p = state.data.products.find((x) => x.idProduk === state.selectedProduct);
  if (!p) return "";
  return `
    <div class="modal-backdrop" id="modal-bg">
      <div class="modal">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <span class="badge badge-red">× DETAIL PRODUK & ULASAN</span>
          <button class="btn btn-outline btn-sm" id="close-modal">Tutup ✕</button>
        </div>
        <div class="grid-2">
          <img src="${esc(p.foto)}" style="width:100%;border-radius:12px;" alt="${esc(p.namaModel)}" />
          <div>
            <div style="font-size:12px;color:var(--red);font-weight:700;">${esc(p.brand.toUpperCase())} · <span class="mono">${esc(p.kodeArtikelVendor)}</span></div>
            <h2 class="xstitch" style="font-size:20px;margin:6px 0;">${esc(p.namaModel)}</h2>
            <div class="mono" style="font-size:20px;font-weight:800;margin-bottom:8px;">${rp(p.harga)}</div>
            <p class="muted" style="font-size:13px;">${esc(p.deskripsi)}</p>
            <div style="background:var(--bg-blush);border:1px dashed var(--red-stitch);padding:8px 12px;border-radius:8px;font-size:12.5px;">
              ✨ <strong>Saran Ukuran AI:</strong> ${esc(p.ai.saranUkuran)}
            </div>
          </div>
        </div>
        <hr class="stitch-divider" style="margin:18px 0;" />
        <h4 style="margin-top:0;">Ulasan Terverifikasi (${p.ulasan.length}) — Terhubung ke DetailPesanan</h4>
        ${p.ulasan.length === 0 ? `<p class="muted">Belum ada ulasan untuk model ini.</p>` : p.ulasan.map((u) => `
          <div style="padding:10px 0;border-bottom:1px solid var(--bg-subtle);font-size:13px;">
            <strong>${esc(u.namaCustomer)}</strong> · <span class="mono">EU ${u.ukuran}</span> · ★ ${u.rating}/5 · <span class="badge badge-red">${esc(u.kesesuaianUkuran)}</span>
            <p style="margin:4px 0 0;">${esc(u.komentar)}</p>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

// ==================== MAIN RENDER & EVENTS ====================
function render() {
  if (!state.data) {
    document.getElementById("app").innerHTML = `<div class="container" style="text-align:center;padding-top:100px;"><h2 class="xstitch">MEMUAT MISSI 67 SNEAKERS...</h2></div>`;
    return;
  }

  let body = "";
  if (state.tab === "home") body = renderCustomerHome();
  else if (state.tab === "vote") body = renderCustomerVote();
  else if (state.tab === "checkout") body = renderCustomerCheckout();
  else if (state.tab === "pesanan") body = renderCustomerOrders();
  else if (state.tab === "purnajual") body = renderCustomerAfterSales();
  else if (state.tab === "kampanye") body = renderCustomerCampaigns();
  else if (state.tab === "register") body = renderCustomerRegister();
  else if (state.tab === "staff_qc") body = renderStaffQC();
  else if (state.tab === "staff_ship") body = renderStaffShipments();
  else if (state.tab === "staff_retur") body = renderStaffReturns();
  else if (state.tab === "admin_verify") body = renderAdminVerify();
  else if (state.tab === "admin_catalog") body = renderAdminCatalog();
  else if (state.tab === "admin_voting") body = renderAdminVoting();
  else if (state.tab === "admin_campaigns") body = renderAdminCampaigns();
  else if (state.tab === "admin_complaints") body = renderAdminComplaintsRefunds();
  else if (state.tab === "owner_restock") body = renderOwnerRestock();
  else if (state.tab === "owner_reports") body = renderOwnerReports();
  else if (state.tab === "owner_team") body = renderOwnerTeam();

  document.getElementById("app").innerHTML = `
    ${renderHeader()}
    <main class="container">
      ${renderVisualTabs()}
      ${body}
    </main>
    ${renderProductModal()}
    ${state.toast ? `<div class="toast">${esc(state.toast)}</div>` : ""}
  `;
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-role]").forEach((b) => b.onclick = () => switchRole(b.dataset.role));
  document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { state.tab = b.dataset.tab; render(); });
  const bh = document.getElementById("brand-home");
  if (bh) bh.onclick = () => switchRole("Customer");

  const srch = document.getElementById("global-search");
  if (srch) srch.oninput = (e) => { state.search = e.target.value; state.tab = "home"; render(); document.getElementById("global-search")?.focus(); };

  document.querySelectorAll("[data-cfilter]").forEach((b) => b.onclick = () => { state.catalogFilter = b.dataset.cfilter; render(); });
  document.querySelectorAll("[data-cmp-filter]").forEach((b) => b.onclick = () => { state.campaignFilter = b.dataset.cmpFilter; render(); });
  document.querySelectorAll("[data-open-prod]").forEach((el) => el.onclick = () => { state.selectedProduct = el.dataset.openProd; render(); });
  document.getElementById("close-modal")?.addEventListener("click", () => { state.selectedProduct = null; render(); });
  document.getElementById("modal-bg")?.addEventListener("click", (e) => { if (e.target.id === "modal-bg") { state.selectedProduct = null; render(); } });

  document.querySelectorAll("[data-pick-size]").forEach((b) => b.onclick = () => {
    const [pid, uid] = b.dataset.pickSize.split(":");
    state.selectedSize[pid] = uid; render();
  });

  document.querySelectorAll("[data-add-cart]").forEach((b) => b.onclick = async () => {
    const pid = b.dataset.addCart;
    const prod = state.data.products.find((x) => x.idProduk === pid);
    const idUkuranProduk = state.selectedSize[pid] || prod.ukuran.find((u) => u.stok - u.stokDireservasi > 0)?.idUkuranProduk;
    try {
      await api("/api/cart/add", "POST", { idCustomer: state.customerId, idUkuranProduk, jumlah: 1 });
      await refresh(); showToast("Sneaker masuk ke keranjang!");
    } catch (e) { showToast(e.message); }
  });

  document.querySelectorAll("[data-rm-cart]").forEach((b) => b.onclick = async () => {
    await api("/api/cart/remove", "POST", { idItemKeranjang: b.dataset.rmCart });
    await refresh(); showToast("Item dihapus dari keranjang.");
  });

  document.querySelectorAll("[data-vote-size]").forEach((s) => s.onchange = () => { state.voteSize[s.dataset.voteSize] = s.value; });
  document.querySelectorAll("[data-submit-vote]").forEach((b) => b.onclick = async () => {
    const idKandidat = b.dataset.submitVote;
    try {
      const r = await api("/api/vote", "POST", { idKandidat, idCustomer: state.customerId, ukuranDipilih: state.voteSize[idKandidat] || state.data.customer.ukuranSepatu });
      await refresh(); showToast(r.message);
    } catch (e) { showToast(e.message); }
  });

  document.getElementById("checkout-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      const r = await api("/api/orders", "POST", { ...fd, idCustomer: state.customerId });
      state.tab = "pesanan"; await refresh(); showToast(r.message);
    } catch (err) { showToast(err.message); }
  });

  document.querySelectorAll("[data-confirm-order]").forEach((b) => b.onclick = async () => {
    const r = await api(`/api/orders/${b.dataset.confirmOrder}/confirm-received`, "POST", {});
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll("[data-open-review]").forEach((b) => b.onclick = async () => {
    const komentar = prompt("Tulis ulasan singkatmu tentang sepatu ini:", "Nyaman banget & ukuran pas sesuai saran AI!");
    if (!komentar) return;
    const kesesuaianUkuran = prompt("Kesesuaian ukuran? (Kekecilan / Pas / Kebesaran)", "Pas") || "Pas";
    try {
      const r = await api("/api/reviews", "POST", { idDetailPesanan: b.dataset.openReview, rating: 5, kesesuaianUkuran, komentar });
      await refresh(); showToast(r.message);
    } catch (e) { showToast(e.message); }
  });

  document.getElementById("return-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await api("/api/returns", "POST", { ...Object.fromEntries(new FormData(e.target)), idCustomer: state.customerId });
      await refresh(); showToast(r.message);
    } catch (err) { showToast(err.message); }
  });

  document.getElementById("complaint-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await api("/api/complaints", "POST", { ...Object.fromEntries(new FormData(e.target)), idCustomer: state.customerId });
      await refresh(); showToast(r.message);
    } catch (err) { showToast(err.message); }
  });

  document.querySelectorAll("[data-redeem]").forEach((b) => b.onclick = async () => {
    try {
      const r = await api("/api/loyalty/redeem", "POST", { idCustomer: state.customerId, idReward: b.dataset.redeem });
      await refresh(); showToast(r.message);
    } catch (e) { showToast(e.message); }
  });

  document.getElementById("register-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await api("/api/customer/register", "POST", Object.fromEntries(new FormData(e.target)));
      state.customerId = r.idCustomer; state.tab = "home"; await refresh(); showToast(r.message);
    } catch (err) { showToast(err.message); }
  });

  // Staff Store
  document.querySelectorAll(".qc-form").forEach((f) => f.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const body = { idDetailPesanan: f.dataset.detail, catatanQC: fd.get("catatanQC") };
    ["cekArtikelUkuran","cekKondisiBox","cekJahitanLem","cekKondisiSol","cekKebersihan","cekAksesori"].forEach((k) => body[k] = fd.has(k));
    const r = await api("/api/staff/qc", "POST", body);
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll(".ship-form").forEach((f) => f.onsubmit = async (e) => {
    e.preventDefault();
    const r = await api("/api/staff/shipments", "POST", { idPesanan: f.dataset.order, ...Object.fromEntries(new FormData(f)) });
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll("[data-proc-ret]").forEach((b) => b.onclick = async () => {
    const [idKlaim, aksi] = b.dataset.procRet.split(":");
    try {
      const r = await api(`/api/staff/returns/${idKlaim}/process`, "POST", { aksi });
      await refresh(); showToast(r.message);
    } catch (e) { showToast(e.message); }
  });

  // Admin
  document.querySelectorAll("[data-verify]").forEach((b) => b.onclick = async () => {
    const [id, ok] = b.dataset.verify.split(":");
    const alasanTidakSesuai = ok === "0" ? prompt("Alasan pembayaran tidak sesuai:", "Nominal transfer kurang Rp 24.000") : null;
    const r = await api(`/api/admin/orders/${id}/verify-payment`, "POST", { sesuai: ok === "1", alasanTidakSesuai });
    await refresh(); showToast(r.message);
  });

  document.getElementById("btn-sync-vendor")?.addEventListener("click", async () => {
    const r = await api("/api/admin/products/sync-vendor", "POST", {});
    await refresh(); showToast(r.message);
  });

  document.getElementById("add-prod-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await api("/api/admin/products", "POST", Object.fromEntries(new FormData(e.target)));
    await refresh(); showToast(r.message);
  });

  document.getElementById("add-vote-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await api("/api/admin/voting", "POST", Object.fromEntries(new FormData(e.target)));
    await refresh(); showToast(r.message);
  });

  document.getElementById("add-campaign-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await api("/api/admin/campaigns", "POST", Object.fromEntries(new FormData(e.target)));
    await refresh(); showToast(r.message);
  });

  document.getElementById("grant-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await api("/api/admin/campaigns/grant", "POST", Object.fromEntries(new FormData(e.target)));
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll(".reply-form").forEach((f) => f.onsubmit = async (e) => {
    e.preventDefault();
    const r = await api(`/api/admin/complaints/${f.dataset.complaint}/reply`, "POST", { ...Object.fromEntries(new FormData(f)), statusKomplain: "Selesai" });
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll("[data-comp-act]").forEach((b) => b.onclick = async () => {
    const [id, aksi] = b.dataset.compAct.split(":");
    try {
      const r = await api(`/api/admin/complaints/${id}/reply`, "POST", { aksi });
      await refresh(); showToast(r.message);
    } catch (e) { showToast(e.message); }
  });

  document.querySelectorAll("[data-complete-refund]").forEach((b) => b.onclick = async () => {
    const r = await api(`/api/admin/refunds/${b.dataset.completeRefund}/complete`, "POST", {});
    await refresh(); showToast(r.message);
  });

  // Owner
  document.getElementById("btn-gen-restock")?.addEventListener("click", async () => {
    const r = await api("/api/owner/restock/generate", "POST", {});
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll(".restock-form").forEach((f) => f.onsubmit = async (e) => {
    e.preventDefault();
    const items = [...f.querySelectorAll("[data-drst]")].map((i) => ({ idDetailRestock: i.dataset.drst, jumlahDisetujui: i.value }));
    const r = await api(`/api/owner/restock/${f.dataset.plan}/decide`, "POST", { keputusan: "setujui", catatanOwner: new FormData(f).get("catatanOwner"), items });
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll("[data-reject-restock]").forEach((b) => b.onclick = async () => {
    const r = await api(`/api/owner/restock/${b.dataset.rejectRestock}/decide`, "POST", { keputusan: "tolak", catatanOwner: "Ditunda ke minggu berikutnya." });
    await refresh(); showToast(r.message);
  });

  document.getElementById("add-team-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await api("/api/owner/team", "POST", Object.fromEntries(new FormData(e.target)));
    await refresh(); showToast(r.message);
  });

  document.querySelectorAll("[data-toggle-team]").forEach((b) => b.onclick = async () => {
    await api(`/api/owner/team/${b.dataset.toggleTeam}/toggle`, "POST", {});
    await refresh(); showToast("Status akun tim diperbarui.");
  });
}

refresh();
