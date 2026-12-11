    const API = 'http://localhost:5000/api';
    let user = JSON.parse(localStorage.getItem('user'));
    let keranjang = [];
    let lapakAktif = null;
let semuaMenuLapak = [];
const lapakEmoji = ['🍜','🍗','🍱','🥤','🍔','🌮','🍕','🍣'];
    let semuaMenu = [];

    // Cek login
    if (!user) window.location.href = 'login.html';

    // Tampilkan info user
    document.getElementById('user-nama').textContent = user.nama;

    function formatRupiah(angka) {
        return 'Rp ' + Number(angka).toLocaleString('id-ID');
    }

    function showToast(msg, warna = '#333') {
        const t = document.getElementById('toast');
        t.textContent = msg;
        t.style.background = warna;
        t.style.display = 'block';
        setTimeout(() => t.style.display = 'none', 3000);
    }

    function showPage(page) {
    document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.page-tab').forEach(t => t.classList.remove('active'));
    document.getElementById(`page-${page}`).classList.add('active');
    event.target.classList.add('active');
    if (page === 'menu') loadLapak();
    if (page === 'riwayat') loadRiwayat();
    if (page === 'profil') loadProfil();
}

    function logout() {
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    }

    // LOAD MENU
    async function loadMenu() {
    if (lapakAktif) {
        await loadMenuLapak(lapakAktif);
    } else {
        loadLapak();
    }
}

    async function loadKategori() {
    try {
        // Cek kalau sudah pernah dimuat, skip
        if (document.querySelectorAll('.kategori-btn').length > 1) return;

        const res = await fetch(`${API}/kategori`);
        const kategori = await res.json();
        const filter = document.getElementById('kategori-filter');
        kategori.forEach(k => {
            const btn = document.createElement('button');
            btn.className = 'kategori-btn';
            btn.textContent = k.nama;
            btn.onclick = () => filterKategori(k.id, btn);
            filter.appendChild(btn);
        });
    } catch (e) {}
}

    function filterKategori(id, btn) {
    document.querySelectorAll('.kategori-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (id === 0) {
        tampilkanMenu(semuaMenuLapak);
    } else {
        tampilkanMenu(semuaMenuLapak.filter(m => m.kategori_id === id));
    }
}

    function getMenuEmoji(kategoriNama) {
        const map = { 'Makanan Berat': '🍱', 'Snack': '🍟', 'Minuman': '🥤', 'Paket Hemat': '🎁' };
        return map[kategoriNama] || '🍽️';
    }

    function tampilkanMenu(list) {
        const grid = document.getElementById('menu-grid');
        if (list.length === 0) {
            grid.innerHTML = '<p style="color:#aaa">Tidak ada menu</p>';
            return;
        }
        grid.innerHTML = list.map(m => `
            <div class="menu-card">
                <div class="menu-card-img">
    ${m.foto
        ? `<img src="http://localhost:5000/api/foto/${m.foto}"
               style="width:100%;height:100%;object-fit:cover"
               onerror="this.parentElement.innerHTML='${getMenuEmoji(m.kategori_nama)}'">`
        : getMenuEmoji(m.kategori_nama)
    }
</div>
                <div class="menu-card-body">
                        <h3>${m.nama}</h3>
                        <div class="kategori-tag">${m.kategori_nama || '-'}</div>
                        ${m.deskripsi ? `<div style="font-size:11px;color:#888;margin-bottom:6px;line-height:1.4">${m.deskripsi}</div>` : ''}
                        <div class="harga">${formatRupiah(m.harga)}</div>
                        <div class="stok">Stok: ${m.stok}</div>
                    <div style="color:#f59e0b;font-size:13px;margin-bottom:4px">
                        ${m.avg_rating ? '⭐'.repeat(Math.round(m.avg_rating)) + ` ${m.avg_rating}` : '☆ Belum ada rating'}
                    </div>
                    <button class="btn-tambah"
                        ${!m.tersedia || m.stok === 0 ? 'disabled' : ''}
                        onclick="tambahKeKeranjang(${m.id}, '${m.nama}', ${m.harga})">
                        ${!m.tersedia || m.stok === 0 ? 'Habis' : '+ Tambah'}
                    </button>
                    <button onclick="bukaRating(${m.id}, '${m.nama}')"
                        style="width:100%;margin-top:5px;padding:6px;border:2px solid #667eea;background:white;color:#667eea;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600">
                        ⭐ Lihat Ulasan
                    </button>
                </div>
            </div>
        `).join('');
    }

    // KERANJANG
    async function tambahKeKeranjang(id, nama, harga) {
        const menuData = semuaMenuLapak.find(m => m.id === id);
        const stokTersedia = menuData ? menuData.stok : 0;
        const existing = keranjang.find(k => k.id === id);
        const qtySaatIni = existing ? existing.qty : 0;

        if (qtySaatIni + 1 > stokTersedia) {
            showToast(`⚠️ Stok ${nama} tidak cukup! Tersisa ${stokTersedia}`, '#d97706');
            return;
        }

        // Cek apakah menu punya opsi
        const res = await fetch(`${API}/menu/${id}/opsi`);
        const grups = await res.json();

        if (grups.length > 0) {
            // Tampilkan popup pilih opsi dulu
            bukaModalOpsiPembeli(id, nama, harga, grups);
        } else {
            // Langsung masuk keranjang
            masukKeranjang(id, nama, harga, []);
        }
    }

    function masukKeranjang(id, nama, harga, opsiDipilih) {
        const totalHargaTambahan = opsiDipilih.reduce((s, o) => s + o.harga_tambahan, 0);
        const hargaFinal = harga + totalHargaTambahan;
        const labelOpsi = opsiDipilih.map(o => o.nama).join(', ');

        const existing = keranjang.find(k => k.id === id && k.labelOpsi === labelOpsi);
        if (existing) {
            existing.qty++;
        } else {
            keranjang.push({
                id, nama, harga: hargaFinal, qty: 1,
                opsi: opsiDipilih, labelOpsi
            });
        }
        updateKeranjang();
        showToast(`✅ ${nama} ditambahkan ke keranjang`);
    }

    function updateQty(id, delta) {
        const item = keranjang.find(k => k.id === id);
        if (!item) return;

        if (delta > 0) {
            const menuData = semuaMenuLapak.find(m => m.id === id);
            const stokTersedia = menuData ? menuData.stok : 0;
            if (item.qty + 1 > stokTersedia) {
                showToast(`⚠️ Stok ${item.nama} tidak cukup! Tersisa ${stokTersedia}`, '#d97706');
                return;
            }
        }

        item.qty += delta;
        if (item.qty <= 0) keranjang = keranjang.filter(k => k.id !== id);
        updateKeranjang();
    }

    function updateKeranjang() {
        const container = document.getElementById('keranjang-items');
        const totalEl = document.getElementById('keranjang-total');
        const countEl = document.getElementById('keranjang-count');

        const totalItem = keranjang.reduce((s, k) => s + k.qty, 0);
        countEl.textContent = totalItem;

        if (keranjang.length === 0) {
            container.innerHTML = '<div class="keranjang-empty">Keranjang masih kosong</div>';
            totalEl.style.display = 'none';
            return;
        }

       container.innerHTML = keranjang.map(k => `
            <div class="keranjang-item">
                <div class="keranjang-item-name">
                    ${k.nama}
                    ${k.labelOpsi ? `<div style="font-size:10px;color:#aaa;margin-top:2px">${k.labelOpsi}</div>` : ''}
                </div>
                <div class="keranjang-item-qty">
                    <button class="qty-btn" onclick="updateQty(${k.id}, -1)">−</button>
                    <span>${k.qty}</span>
                    <button class="qty-btn" onclick="updateQty(${k.id}, 1)">+</button>
                </div>
                <div class="keranjang-item-harga">${formatRupiah(k.harga * k.qty)}</div>
            </div>
        `).join('');

        const total = keranjang.reduce((s, k) => s + k.harga * k.qty, 0);
        document.getElementById('subtotal').textContent = formatRupiah(total);
        document.getElementById('grand-total').textContent = formatRupiah(total);
        totalEl.style.display = 'block';
    }

    // CHECKOUT
    async function checkout() {
    if (keranjang.length === 0) return;
    const total = keranjang.reduce((s, k) => s + k.harga * k.qty, 0);

    // Kalau QRIS, tampilkan QR dulu sebelum order
    if (metodeBayar === 'qris') {
        tampilkanQRIS(total);
        return;
    }

    // Cash langsung proses
    await prosesOrder(total);
}

async function prosesOrder(total) {
    try {
        const res = await fetch(`${API}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: user.id,
                lapak_id: lapakAktif,
                items: keranjang.map(k => ({
                    menu_id: k.id,
                    jumlah: k.qty,
                    harga_satuan: k.harga,
                    opsi: k.opsi || []
                })),
                total: total,
                catatan: document.getElementById('catatan').value,
                metode_bayar: metodeBayar
            })
        });
        const data = await res.json();

        if (res.ok) {
            const itemsStruk = [...keranjang];
            const catatanStruk = document.getElementById('catatan').value;

            keranjang = [];
            updateKeranjang();
            document.getElementById('catatan').value = '';
            pilihMetode('cash');

            // Tampilkan struk
            tampilkanStruk(data.order_id, data.nomor_antrian, total, itemsStruk, catatanStruk, metodeBayar);
            loadMenu();
        } else {
            showToast('❌ ' + (data.error || 'Gagal memesan'), '#dc2626');
        }
    } catch (e) {
        showToast('❌ Tidak bisa terhubung ke server!', '#dc2626');
    }
}

    // RIWAYAT
    async function loadRiwayat() {
        try {
            const res = await fetch(`${API}/orders/user/${user.id}`);
            const orders = await res.json();
            const grid = document.getElementById('riwayat-grid');

            if (orders.length === 0) {
                grid.innerHTML = '<p style="color:#aaa">Belum ada pesanan</p>';
                return;
            }

            grid.innerHTML = orders.map(o => `
                <div class="riwayat-card">
                    <div class="riwayat-header">
                        <div>
                            <div style="font-weight:600;font-size:14px">Order #${o.id}</div>
                            <div style="font-size:12px;color:#888">${o.created_at}</div>
                        </div>
                        <span class="status-badge status-${o.status}">${o.status}</span>
                    </div>
                    <div style="font-size:13px;color:#555;margin-bottom:8px">${o.catatan || 'Tidak ada catatan'}</div>
                    <div style="font-weight:700;color:#667eea">${formatRupiah(o.total)}</div>
                </div>
            `).join('');
        } catch (e) {
            document.getElementById('riwayat-grid').innerHTML = '<p style="color:red">Gagal memuat riwayat</p>';
        }
    }

let metodeBayar = 'cash';

function pilihMetode(metode) {
    metodeBayar = metode;
    const cash = document.getElementById('pilih-cash');
    const qris = document.getElementById('pilih-qris');

    if (metode === 'cash') {
        cash.style.background = '#667eea';
        cash.style.color = 'white';
        cash.style.borderColor = '#667eea';
        qris.style.background = 'white';
        qris.style.color = '#888';
        qris.style.borderColor = '#eee';
    } else {
        qris.style.background = '#667eea';
        qris.style.color = 'white';
        qris.style.borderColor = '#667eea';
        cash.style.background = 'white';
        cash.style.color = '#888';
        cash.style.borderColor = '#eee';
    }
}

// ===== QRIS CHECKOUT =====
let totalQRIS = 0;
let timerQRISCheckout = null;

function tampilkanQRIS(total) {
    totalQRIS = total;
    document.getElementById('qris-checkout-total').textContent = formatRupiah(total);

    // Timer 5 menit
    let detik = 300;
    if (timerQRISCheckout) clearInterval(timerQRISCheckout);
    timerQRISCheckout = setInterval(() => {
        detik--;
        const m = String(Math.floor(detik / 60)).padStart(2, '0');
        const s = String(detik % 60).padStart(2, '0');
        document.getElementById('qris-checkout-timer').textContent = `⏱ Berlaku: ${m}:${s}`;
        if (detik <= 0) {
            clearInterval(timerQRISCheckout);
            batalQRIS();
            showToast('⏰ QR kedaluwarsa!', '#d97706');
        }
    }, 1000);

    document.getElementById('modal-qris-checkout').classList.add('open');
}

async function konfirmasiQRIS() {
    if (timerQRISCheckout) clearInterval(timerQRISCheckout);
    document.getElementById('modal-qris-checkout').classList.remove('open');
    await prosesOrder(totalQRIS);
}

function batalQRIS() {
    if (timerQRISCheckout) clearInterval(timerQRISCheckout);
    document.getElementById('modal-qris-checkout').classList.remove('open');
}

// ===== STRUK =====
function tampilkanStruk(orderId, nomorAntrian, total, items, catatan, metode) {
    const now = new Date();
    const tgl = now.toLocaleDateString('id-ID', {
        weekday:'long', day:'numeric', month:'long', year:'numeric',
        hour:'2-digit', minute:'2-digit'
    });

    document.getElementById('struk-tanggal').textContent = tgl;
    document.getElementById('struk-order-id').textContent = `#${orderId}`;
    document.getElementById('struk-nama').textContent = user.nama;
    document.getElementById('struk-metode').textContent = metode === 'cash' ? '💵 Cash' : '📱 QRIS';
    document.getElementById('struk-total').textContent = formatRupiah(total);
    document.getElementById('struk-nomor-antrian').textContent = nomorAntrian || '-';

    // Items
    document.getElementById('struk-items').innerHTML = items.map(k => `
        <div class="struk-item" style="flex-direction:column;align-items:stretch">
            <div style="display:flex;justify-content:space-between">
                <span class="struk-item-nama">${k.nama}</span>
                <div style="display:flex;gap:8px">
                    <span class="struk-item-qty">x${k.qty}</span>
                    <span class="struk-item-harga">${formatRupiah(k.harga * k.qty)}</span>
                </div>
            </div>
            ${k.labelOpsi ? `
                <div style="font-size:11px;color:#aaa;font-style:italic;margin-top:2px">
                    📝 ${k.labelOpsi}
                </div>` : ''}
        </div>
    `).join('');

    // Catatan
    if (catatan) {
        document.getElementById('struk-catatan-box').style.display = 'block';
        document.getElementById('struk-catatan').textContent = catatan;
    } else {
        document.getElementById('struk-catatan-box').style.display = 'none';
    }

    document.getElementById('modal-struk').classList.add('open');
}

function tutupStruk() {
    document.getElementById('modal-struk').classList.remove('open');
    // Tampilkan nomor antrian juga
    const nomor = document.getElementById('struk-nomor-antrian').textContent;
    if (nomor && nomor !== '-') {
        tampilkanNomorAntrian(nomor);
    }
}

function printStruk() {
    window.print();
}

// ===== RATING =====
let bintangDipilih = 0;

function pilihBintang(n) {
    bintangDipilih = n;
    const bintangs = document.querySelectorAll('#bintang-input span');
    bintangs.forEach((b, i) => {
        b.classList.toggle('aktif', i < n);
    });
}

async function bukaRating(menuId, menuNama) {
    document.getElementById('rating-menu-id').value = menuId;
    document.getElementById('rating-menu-nama').textContent = '⭐ ' + menuNama;
    document.getElementById('input-ulasan').value = '';
    bintangDipilih = 0;

    // Reset bintang tampilan
    document.querySelectorAll('#bintang-input span').forEach(b => b.classList.remove('aktif'));

    // Cek rating user sebelumnya
    const cekRes = await fetch(`${API}/rating/user/${user.id}/menu/${menuId}`);
    const existing = await cekRes.json();
    if (existing && existing.bintang) {
        pilihBintang(existing.bintang);
        document.getElementById('input-ulasan').value = existing.ulasan || '';
    }

    // Load semua rating menu ini
    const res = await fetch(`${API}/rating/menu/${menuId}`);
    const data = await res.json();

    // Tampilkan rata-rata
    document.getElementById('avg-angka').textContent = data.rata_rata || '0';
    document.getElementById('avg-bintang').textContent =
        '⭐'.repeat(Math.round(data.rata_rata)) + '☆'.repeat(5 - Math.round(data.rata_rata));
    document.getElementById('avg-total').textContent = `${data.total} ulasan`;

    // Tampilkan list ulasan
    const list = document.getElementById('rating-list');
    if (data.ratings.length === 0) {
        list.innerHTML = '<p style="color:#aaa;font-size:13px;text-align:center;margin-top:10px">Belum ada ulasan</p>';
    } else {
        list.innerHTML = '<div style="font-weight:600;font-size:13px;margin:10px 0 5px">Ulasan Pembeli:</div>' +
            data.ratings.map(r => `
                <div class="rating-item">
                    <div class="rating-item-header">
                        <span class="rating-item-nama">${r.nama_user}</span>
                        <span class="rating-item-tgl">${r.created_at?.split('T')[0] || ''}</span>
                    </div>
                    <div class="rating-item-bintang">${'⭐'.repeat(r.bintang)}</div>
                    ${r.ulasan ? `<div class="rating-item-ulasan">${r.ulasan}</div>` : ''}
                </div>
            `).join('');
    }

    document.getElementById('modal-rating').classList.add('open');
}

async function kirimRating() {
    if (bintangDipilih === 0) {
        showToast('⚠️ Pilih bintang dulu!', '#d97706');
        return;
    }
    const menuId = document.getElementById('rating-menu-id').value;
    const ulasan = document.getElementById('input-ulasan').value;

    try {
        const res = await fetch(`${API}/rating`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: user.id,
                menu_id: Number(menuId),
                bintang: bintangDipilih,
                ulasan: ulasan
            })
        });
        if (res.ok) {
            showToast('✅ Rating berhasil dikirim!', '#16a34a');
            tutupModalRating();
            loadMenu();
        }
    } catch (e) {
        showToast('❌ Gagal kirim rating', '#dc2626');
    }
}

function tutupModalRating() {
    document.getElementById('modal-rating').classList.remove('open');
}

// ===== QRIS TOP UP =====
let nominalDipilih = 0;
let timerQRIS = null;

function bukaQRIS() {
    nominalDipilih = 0;
    document.getElementById('input-nominal-custom').value = '';
    document.querySelectorAll('.nominal-btn').forEach(b => b.classList.remove('aktif'));
    document.getElementById('step-nominal').style.display = 'block';
    document.getElementById('step-qris').style.display = 'none';
    document.getElementById('modal-qris').classList.add('open');
}

function pilihNominal(nominal) {
    nominalDipilih = nominal;
    document.getElementById('input-nominal-custom').value = '';
    document.querySelectorAll('.nominal-btn').forEach(b => {
        b.classList.toggle('aktif', parseInt(b.textContent.replace(/\D/g,'')) === nominal ||
            b.onclick.toString().includes(nominal));
    });
}

function highlightNominal(val) {
    nominalDipilih = 0;
    document.querySelectorAll('.nominal-btn').forEach(b => b.classList.remove('aktif'));
}

function lanjutQRIS() {
    const custom = parseInt(document.getElementById('input-nominal-custom').value);
    if (custom > 0) nominalDipilih = custom;

    if (!nominalDipilih || nominalDipilih < 5000) {
        showToast('⚠️ Minimal top up Rp 5.000', '#d97706');
        return;
    }

    document.getElementById('qris-amount-display').textContent = formatRupiah(nominalDipilih);
    document.getElementById('step-nominal').style.display = 'none';
    document.getElementById('step-qris').style.display = 'flex';

    // Mulai timer 5 menit
    let detik = 300;
    if (timerQRIS) clearInterval(timerQRIS);
    timerQRIS = setInterval(() => {
        detik--;
        const m = String(Math.floor(detik / 60)).padStart(2, '0');
        const s = String(detik % 60).padStart(2, '0');
        document.getElementById('qris-timer').textContent = `⏱ Berlaku: ${m}:${s}`;
        if (detik <= 0) {
            clearInterval(timerQRIS);
            showToast('⏰ QR kedaluwarsa! Silakan ulangi.', '#d97706');
            tutupQRIS();
        }
    }, 1000);
}

function kembaliNominal() {
    if (timerQRIS) clearInterval(timerQRIS);
    document.getElementById('step-nominal').style.display = 'block';
    document.getElementById('step-qris').style.display = 'none';
}

async function konfirmasiTopUp() {
    if (timerQRIS) clearInterval(timerQRIS);
    try {
        const res = await fetch(`${API}/users/${user.id}/topup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jumlah: nominalDipilih })
        });
        if (res.ok) {
            user.saldo = parseFloat(user.saldo) + nominalDipilih;
            localStorage.setItem('user', JSON.stringify(user));
            document.getElementById('saldo-display').textContent = formatRupiah(user.saldo);
            tutupQRIS();
            showToast(`✅ Top up ${formatRupiah(nominalDipilih)} berhasil!`, '#16a34a');
        }
    } catch (e) {
        showToast('❌ Gagal top up', '#dc2626');
    }
}

function tutupQRIS() {
    if (timerQRIS) clearInterval(timerQRIS);
    document.getElementById('modal-qris').classList.remove('open');
}

// ===== PROFIL =====
function loadProfil() {
    document.getElementById('profil-nama-display').textContent = user.nama;
    document.getElementById('profil-email-display').textContent = user.email;
    document.getElementById('profil-saldo-display').textContent = formatRupiah(user.saldo);
    document.getElementById('input-profil-nama').value = user.nama;
    document.getElementById('input-profil-email').value = user.email;
    loadRiwayatSaldo();
}

async function simpanProfil() {
    const nama = document.getElementById('input-profil-nama').value;
    const email = document.getElementById('input-profil-email').value;

    if (!nama || !email) {
        showToast('⚠️ Nama dan email wajib diisi!', '#d97706');
        return;
    }

    try {
        const res = await fetch(`${API}/users/${user.id}/profil`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nama, email })
        });
        if (res.ok) {
            user.nama = nama;
            user.email = email;
            localStorage.setItem('user', JSON.stringify(user));
            document.getElementById('user-nama').textContent = nama;
            loadProfil();
            showToast('✅ Profil berhasil diupdate!', '#16a34a');
        }
    } catch (e) {
        showToast('❌ Gagal update profil', '#dc2626');
    }
}

async function gantiPassword() {
    const lama = document.getElementById('input-pw-lama').value;
    const baru = document.getElementById('input-pw-baru').value;
    const konfirm = document.getElementById('input-pw-konfirm').value;

    if (!lama || !baru || !konfirm) {
        showToast('⚠️ Semua field wajib diisi!', '#d97706');
        return;
    }
    if (baru !== konfirm) {
        showToast('❌ Password baru tidak cocok!', '#dc2626');
        return;
    }
    if (baru.length < 5) {
        showToast('⚠️ Password minimal 5 karakter!', '#d97706');
        return;
    }

    try {
        const res = await fetch(`${API}/users/${user.id}/password`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password_lama: lama, password_baru: baru })
        });
        const data = await res.json();
        if (res.ok) {
            showToast('✅ Password berhasil diganti!', '#16a34a');
            document.getElementById('input-pw-lama').value = '';
            document.getElementById('input-pw-baru').value = '';
            document.getElementById('input-pw-konfirm').value = '';
        } else {
            showToast('❌ ' + data.error, '#dc2626');
        }
    } catch (e) {
        showToast('❌ Gagal ganti password', '#dc2626');
    }
}

async function loadRiwayatSaldo() {
    try {
        const res = await fetch(`${API}/users/${user.id}/riwayat-saldo`);
        const riwayat = await res.json();
        const container = document.getElementById('riwayat-saldo-list');

        if (riwayat.length === 0) {
            container.innerHTML = '<p style="color:#aaa;font-size:13px">Belum ada transaksi</p>';
            return;
        }

        container.innerHTML = riwayat.slice(0, 10).map(r => `
            <div class="riwayat-saldo-item">
                <div>
                    <div class="${r.tipe === 'topup' ? 'tipe-topup' : 'tipe-pembayaran'}">
                        ${r.tipe === 'topup' ? '⬆️ Top Up' : '⬇️ Pembayaran'}
                    </div>
                    <div style="color:#888;font-size:11px">${r.keterangan || '-'}</div>
                    <div style="color:#aaa;font-size:11px">${r.created_at?.split('T')[0] || ''}</div>
                </div>
                <div class="${r.tipe === 'topup' ? 'tipe-topup' : 'tipe-pembayaran'}">
                    ${r.tipe === 'topup' ? '+' : '-'}${formatRupiah(r.jumlah)}
                </div>
            </div>
        `).join('');
    } catch (e) {
        console.error(e);
    }
}

// ===== ANTRIAN =====
function tampilkanNomorAntrian(nomor) {
    document.getElementById('antrian-nomor-display').textContent = nomor;
    document.getElementById('antrian-popup').classList.add('open');
}

function tutupAntrianPopup() {
    document.getElementById('antrian-popup').classList.remove('open');
}

// ===== DROPDOWN NAVBAR =====
function toggleDropdown(tipe) {
    const notif = document.getElementById('dropdown-notif');
    const profil = document.getElementById('dropdown-profil');

    if (tipe === 'notif') {
        const isOpen = notif.style.display === 'block';
        notif.style.display = isOpen ? 'none' : 'block';
        profil.style.display = 'none';
        if (!isOpen) loadNotifDropdown();
    } else {
        const isOpen = profil.style.display === 'block';
        profil.style.display = isOpen ? 'none' : 'block';
        notif.style.display = 'none';
        if (!isOpen) {
            document.getElementById('dp-nama').textContent = user.nama;
            document.getElementById('dp-email').textContent = user.email;
            document.getElementById('dp-input-nama').value = user.nama;
            document.getElementById('dp-input-email').value = user.email;
        }
    }
}

// Tutup dropdown kalau klik di luar
document.addEventListener('click', (e) => {
    if (!e.target.closest('.navbar-right')) {
        document.getElementById('dropdown-notif').style.display = 'none';
        document.getElementById('dropdown-profil').style.display = 'none';
    }
});

async function loadNotifDropdown() {
    try {
        const res = await fetch(`${API}/orders/user/${user.id}`);
        const orders = await res.json();
        const container = document.getElementById('notif-dropdown-list');

        if (orders.length === 0) {
            container.innerHTML = '<p style="color:#aaa;font-size:13px;text-align:center;padding:20px">Belum ada pesanan</p>';
            return;
        }

        const warna = {
            'menunggu': '#d97706', 'diproses': '#2563eb',
            'siap': '#16a34a', 'selesai': '#6b7280', 'dibatalkan': '#dc2626'
        };

        container.innerHTML = orders.slice(0, 8).map(o => `
            <div style="padding:10px;border-radius:10px;margin-bottom:6px;
                background:#f8f9fa;border-left:3px solid ${warna[o.status] || '#667eea'}">
                <div style="display:flex;justify-content:space-between;margin-bottom:2px">
                    <span style="font-weight:600;font-size:13px">Order #${o.id}</span>
                    <span style="font-size:11px;padding:2px 8px;border-radius:8px;
                        background:${warna[o.status]}22;color:${warna[o.status]};font-weight:600">
                        ${o.status}
                    </span>
                </div>
                <div style="font-size:12px;color:#888">${formatRupiah(o.total)} · ${o.metode_bayar?.toUpperCase()}</div>
                <div style="font-size:11px;color:#aaa;margin-top:2px">${String(o.created_at).slice(0,16)}</div>
            </div>
        `).join('');
    } catch(e) {}
}

async function simpanProfilDropdown() {
    const nama = document.getElementById('dp-input-nama').value;
    const email = document.getElementById('dp-input-email').value;
    if (!nama) { showToast('⚠️ Nama wajib diisi!', '#d97706'); return; }
    try {
        const res = await fetch(`${API}/users/${user.id}/profil`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nama, email })
        });
        const data = await res.json();
        if (res.ok) {
            user.nama = nama;
            user.email = email;
            localStorage.setItem('user', JSON.stringify(user));
            document.getElementById('user-nama').textContent = nama;
            document.getElementById('dp-nama').textContent = nama;
            document.getElementById('dp-email').textContent = email;
            showToast('✅ Profil diupdate!', '#16a34a');
        } else {
            showToast('❌ ' + data.error, '#dc2626');
        }
    } catch(e) { showToast('❌ Gagal update profil', '#dc2626'); }
}

async function gantiPasswordDropdown() {
    const lama = document.getElementById('dp-pw-lama').value;
    const baru = document.getElementById('dp-pw-baru').value;
    const konfirm = document.getElementById('dp-pw-konfirm').value;
    if (!lama || !baru || !konfirm) { showToast('⚠️ Semua field wajib diisi!', '#d97706'); return; }
    if (baru !== konfirm) { showToast('❌ Password baru tidak cocok!', '#dc2626'); return; }
    if (baru.length < 5) { showToast('⚠️ Minimal 5 karakter!', '#d97706'); return; }
    try {
        const res = await fetch(`${API}/users/${user.id}/password`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password_lama: lama, password_baru: baru })
        });
        const data = await res.json();
        if (res.ok) {
            showToast('✅ Password berhasil diganti!', '#16a34a');
            document.getElementById('dp-pw-lama').value = '';
            document.getElementById('dp-pw-baru').value = '';
            document.getElementById('dp-pw-konfirm').value = '';
        } else {
            showToast('❌ ' + data.error, '#dc2626');
        }
    } catch(e) { showToast('❌ Gagal ganti password', '#dc2626'); }
}

// ===== LAPAK =====
async function loadLapak() {
    try {
        const res = await fetch(`${API}/lapak`);
        const lapaks = await res.json();
        const grid = document.getElementById('lapak-grid');

        if (lapaks.length === 0) {
            grid.innerHTML = '<p style="color:#aaa">Belum ada lapak tersedia</p>';
            return;
        }

        grid.innerHTML = `<div class="lapak-section-title">Tersedia ${lapaks.length} lapak</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px">` +
        lapaks.map((l, i) => `
            <div class="lapak-card" onclick="pilihLapak(${l.id}, '${l.nama_lapak}', '${l.deskripsi || ''}')">
                <div class="lapak-card-img">
    ${l.foto ?
        `<img src="http://localhost:5000/api/foto/${l.foto}"
            style="width:100%;height:100%;object-fit:cover"
            onerror="this.parentElement.innerHTML='${lapakEmoji[i % lapakEmoji.length]}'">` :
        lapakEmoji[i % lapakEmoji.length]
    }
</div>
                <div class="lapak-card-body">
                    <h3>${l.nama_lapak}</h3>
                    <div class="desc">${l.deskripsi || 'Makanan lezat siap disajikan'}</div>
                    <div class="lapak-card-footer">
                        <span class="lapak-menu-count">🍽️ ${l.total_menu} menu</span>
                        <span class="lapak-status ${l.buka ? 'status-buka' : 'status-tutup'}">
                            ${l.buka ? 'Buka' : 'Tutup'}
                        </span>
                    </div>
                </div>
            </div>
        `).join('') + `</div>`;
    } catch(e) {
        console.error(e);
    }
}

async function pilihLapak(id, nama, desc) {
    lapakAktif = id;
    keranjang = [];
    updateKeranjang();

    document.getElementById('lapak-nama-display').textContent = nama;
    document.getElementById('lapak-desc-display').textContent = desc || '';
    document.getElementById('lapak-emoji').textContent =
        lapakEmoji[id % lapakEmoji.length] || '🏪';

    document.getElementById('view-lapak').style.display = 'none';
    document.getElementById('view-menu').style.display = 'block';

    // Reset kategori
    const filter = document.getElementById('kategori-filter');
    filter.innerHTML = '<button class="kategori-btn active" onclick="filterKategori(0, this)">Semua</button>';

    await loadMenuLapak(id);
    await loadKategori();
}

function kembaliLapak() {
    lapakAktif = null;
    keranjang = [];
    updateKeranjang();
    document.getElementById('view-lapak').style.display = 'block';
    document.getElementById('view-menu').style.display = 'none';
}

async function loadMenuLapak(lapakId) {
    try {
        const res = await fetch(`${API}/lapak/${lapakId}/menu`);
        semuaMenuLapak = await res.json();
        tampilkanMenu(semuaMenuLapak);
    } catch(e) {
        document.getElementById('menu-grid').innerHTML = '<p style="color:red">Gagal memuat menu!</p>';
    }
}

// ===== OPSI MENU PEMBELI =====
    let opsiMenuAktif = { id: null, nama: '', harga: 0, grups: [] };

    function bukaModalOpsiPembeli(id, nama, harga, grups) {
        opsiMenuAktif = { id, nama, harga, grups };
        document.getElementById('opsi-menu-nama-pembeli').textContent = nama;
        document.getElementById('opsi-menu-harga-base').textContent = formatRupiah(harga);

        const container = document.getElementById('opsi-grup-container');
        container.innerHTML = grups.map(g => `
            <div class="opsi-grup">
                <div class="opsi-grup-nama">
                    ${g.nama}
                    ${g.wajib ? '<span style="background:#fee2e2;color:#dc2626;font-size:10px;font-weight:600;padding:2px 8px;border-radius:10px">Wajib</span>' : '<span style="font-size:11px;color:#aaa;font-weight:400">(opsional)</span>'}
                </div>
                <div class="opsi-pilihan-list">
                    ${g.pilihan.map(p => `
                        <label class="opsi-pilihan-item ${p.stok === 0 ? 'habis' : ''}"
                            id="label-pilihan-${p.id}"
                            style="${p.stok === 0 ? 'opacity:0.5;cursor:not-allowed' : ''}">
                            ${g.tipe === 'radio' ?
                                `<input type="radio" name="opsi-grup-${g.id}"
                                    id="cb-pilihan-${p.id}"
                                    value="${p.id}" data-nama="${p.nama}"
                                    data-harga="${p.harga_tambahan}"
                                    data-grup="${g.id}"
                                    ${p.stok === 0 ? 'disabled' : ''}
                                    onchange="updateTotalOpsi()">` :
                                `<input type="checkbox"
                                    id="cb-pilihan-${p.id}"
                                    value="${p.id}" data-nama="${p.nama}"
                                    data-harga="${p.harga_tambahan}"
                                    data-grup="${g.id}"
                                    ${p.stok === 0 ? 'disabled' : ''}
                                    onchange="updateTotalOpsi()">`
                            }
                            <span class="opsi-pilihan-nama">${p.nama}</span>
                            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">
                                <span class="opsi-pilihan-harga">
                                    ${p.harga_tambahan > 0 ? '+' + formatRupiah(p.harga_tambahan) : 'Gratis'}
                                </span>
                                ${p.stok !== null ?
                                    `<span style="font-size:10px;color:${p.stok === 0 ? '#dc2626' : '#aaa'}">
                                        ${p.stok === 0 ? '❌ Habis' : `stok: ${p.stok}`}
                                    </span>` : ''}
                            </div>
                        </label>
                    `).join('')}
                </div>
            </div>
        `).join('');

        document.getElementById('modal-opsi-pembeli').classList.add('open');
        updateTotalOpsi();
    }

    function updateTotalOpsi() {
        // Ambil semua input yang tercheck (checkbox dan radio)
        const checked = document.querySelectorAll(
            '#opsi-grup-container input[type="checkbox"]:checked, #opsi-grup-container input[type="radio"]:checked'
        );
        const totalTambahan = Array.from(checked).reduce((s, cb) => s + Number(cb.dataset.harga), 0);
        const total = opsiMenuAktif.harga + totalTambahan;

        document.getElementById('btn-konfirmasi-opsi').textContent =
            `Tambah ke Keranjang — ${formatRupiah(total)}`;

        // Update style item yang dipilih
        document.querySelectorAll('.opsi-pilihan-item').forEach(label => {
            const input = label.querySelector('input');
            if (input) label.classList.toggle('dipilih', input.checked);
        });
    }

    function tutupModalOpsiPembeli() {
        document.getElementById('modal-opsi-pembeli').classList.remove('open');
    }

    function konfirmasiOpsiPembeli() {
        const checkboxes = document.querySelectorAll(
            '#opsi-grup-container input[type="checkbox"]:checked, #opsi-grup-container input[type="radio"]:checked'
        );

        // Cek apakah semua grup wajib sudah dipilih
        for (const g of opsiMenuAktif.grups) {
            if (g.wajib) {
                const adaPilihan = Array.from(checkboxes).some(cb => cb.dataset.grup == g.id);
                if (!adaPilihan) {
                    showToast(`⚠️ Pilih opsi "${g.nama}" dulu!`, '#d97706');
                    return;
                }
            }
        }

        const opsiDipilih = Array.from(checkboxes).map(cb => ({
            id: Number(cb.value),
            nama: cb.dataset.nama,
            harga_tambahan: Number(cb.dataset.harga)
        }));

        tutupModalOpsiPembeli();
        masukKeranjang(opsiMenuAktif.id, opsiMenuAktif.nama, opsiMenuAktif.harga, opsiDipilih);
    }

// Init
loadLapak();
initNotifikasi();

function initNotifikasi() {
    const evtSource = new EventSource(`${API}/notif/${user.id}`);

    evtSource.onmessage = function(e) {
        const data = JSON.parse(e.data);

        // Skip ping dan connected
        if (data.type === 'ping' || data.type === 'connected') return;

        if (data.type === 'status_update') {
            // Tampilkan notifikasi popup
            tampilkanNotifPopup(data.pesan, data.status);

            // Kalau lagi di halaman riwayat, refresh otomatis
            if (document.getElementById('page-riwayat').classList.contains('active')) {
                loadRiwayat();
            }
        }
    };

    evtSource.onerror = function() {
        // Reconnect otomatis kalau putus (browser handle sendiri)
        console.log('Koneksi notifikasi terputus, mencoba reconnect...');
    };
}

function tampilkanNotifPopup(pesan, status) {
    // Hapus popup lama kalau ada
    const existing = document.getElementById('notif-popup');
    if (existing) existing.remove();

    const warna = {
        'diproses': '#2563eb',
        'siap': '#16a34a',
        'selesai': '#6b7280',
        'dibatalkan': '#dc2626',
        'menunggu': '#d97706'
    };

    const popup = document.createElement('div');
    popup.id = 'notif-popup';
    popup.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: white;
        border-left: 4px solid ${warna[status] || '#667eea'};
        border-radius: 10px;
        padding: 15px 20px;
        box-shadow: 0 5px 20px rgba(0,0,0,0.15);
        z-index: 9999;
        max-width: 300px;
        animation: slideInRight 0.3s ease;
    `;
    popup.innerHTML = `
        <div style="font-weight:600;font-size:13px;margin-bottom:4px">🔔 Update Pesanan</div>
        <div style="font-size:13px;color:#555">${pesan}</div>
    `;
    document.body.appendChild(popup);

    // Hilang otomatis setelah 5 detik
    setTimeout(() => {
        popup.style.opacity = '0';
        popup.style.transition = 'opacity 0.3s';
        setTimeout(() => popup.remove(), 300);
    }, 5000);
}
