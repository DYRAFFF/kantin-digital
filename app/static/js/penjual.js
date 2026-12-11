    const API = 'http://localhost:5000/api';
    let user = JSON.parse(localStorage.getItem('user'));
    let semuaPesanan = [];
    let filterAktif = 'semua';
    let itemsMap = {};

    // Cek login & role
    if (!user || user.role !== 'penjual') window.location.href = 'login.html';
    document.getElementById('penjual-nama').textContent = user.nama;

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

    function logout() {
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    }

    // Load semua pesanan + items
    async function loadPesanan() {
        if (!window._lapakId) return;
        try {
            const [ordersRes, itemsRes] = await Promise.all([
                fetch(`${API}/lapak/${window._lapakId}/pesanan`),
                fetch(`${API}/order-items`)
            ]);
            semuaPesanan = await ordersRes.json();
            const items = await itemsRes.json();

            const menuRes = await fetch(`${API}/lapak/${window._lapakId}/menu`);
            const menus = await menuRes.json();
            const menuMap = {};
            menus.forEach(m => menuMap[m.id] = m.nama);

            itemsMap = {};
            items.forEach(i => {
                if (!itemsMap[i.order_id]) itemsMap[i.order_id] = [];
                itemsMap[i.order_id].push({ ...i, nama_menu: menuMap[i.menu_id] || 'Menu' });
            });

            updateStats();
            renderPesanan(filterAktif);
        } catch(e) {
            console.error(e);
        }
    }

    function updateStats() {
        const today = new Date().toDateString();
        const todayOrders = semuaPesanan.filter(o =>
            new Date(o.created_at).toDateString() === today
        );

        document.getElementById('stat-menunggu').textContent =
            todayOrders.filter(o => o.status === 'menunggu').length;
        document.getElementById('stat-diproses').textContent =
            todayOrders.filter(o => o.status === 'diproses').length;
        document.getElementById('stat-siap').textContent =
            todayOrders.filter(o => o.status === 'siap').length;
        document.getElementById('stat-selesai').textContent =
            todayOrders.filter(o => o.status === 'selesai').length;

        // Update badges
        document.getElementById('badge-semua').textContent =
            todayOrders.filter(o => ['menunggu','diproses'].includes(o.status)).length;
        document.getElementById('badge-menunggu').textContent =
            todayOrders.filter(o => o.status === 'menunggu').length;
        document.getElementById('badge-diproses').textContent =
            todayOrders.filter(o => o.status === 'diproses').length;
    }

    function filterPesanan(status, el) {
        filterAktif = status;
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        renderPesanan(status);
    }

    function renderPesanan(status) {
        const today = new Date().toDateString();
        let list = semuaPesanan.filter(o =>
            new Date(o.created_at).toDateString() === today
        );

        if (status !== 'semua') {
            list = list.filter(o => o.status === status);
        } else {
            // Di "semua", tampilkan yang aktif dulu
            list = list.filter(o => o.status !== 'dibatalkan');
        }

        // Urutkan: menunggu dulu
        const urutan = { 'menunggu': 0, 'diproses': 1, 'siap': 2, 'selesai': 3 };
        list.sort((a, b) => (urutan[a.status] || 0) - (urutan[b.status] || 0));

        const grid = document.getElementById('pesanan-grid');

        if (list.length === 0) {
            grid.innerHTML = `
                <div class="empty">
                    <div class="icon">🍽️</div>
                    <p>Tidak ada pesanan ${status === 'semua' ? 'hari ini' : status}</p>
                </div>`;
            return;
        }

        grid.innerHTML = list.map(o => {
            const items = itemsMap[o.id] || [];
            const waktu = o.created_at ? String(o.created_at).slice(11, 16) : '-';

            // Tombol aksi sesuai status
            let tombol = '';
            if (o.status === 'menunggu') {
                tombol = `
                    <button class="btn-action btn-proses" onclick="updateStatus(${o.id}, 'diproses')">
                        👨‍🍳 Mulai Proses
                    </button>
                    <button class="btn-action btn-batal" onclick="updateStatus(${o.id}, 'dibatalkan')">
                        ❌ Tolak
                    </button>`;
            } else if (o.status === 'diproses') {
                tombol = `
                    <button class="btn-action btn-siap" onclick="updateStatus(${o.id}, 'siap')">
                        ✅ Pesanan Siap!
                    </button>`;
            } else if (o.status === 'siap') {
                tombol = `
                    <button class="btn-action btn-selesai" onclick="updateStatus(${o.id}, 'selesai')">
                        📦 Sudah Diambil
                    </button>`;
            }

            return `
                <div class="pesanan-card ${o.status}" id="card-${o.id}">
                    <div class="pesanan-card-header">
                        <div>
                            <div class="no-order">
                                Order #${o.id}
                                ${o.nomor_antrian ?
                                    `<span class="nomor-antrian-badge">${o.nomor_antrian}</span>` : ''}
                            </div>
                            <div class="waktu">🕐 ${waktu} · ${o.metode_bayar?.toUpperCase()}</div>
                        </div>
                        <span class="status-badge badge-${o.status}">${o.status}</span>
                    </div>
                    <div class="pesanan-pembeli">
                        👤 <strong>${o.nama_user}</strong>
                    </div>
                    <div class="pesanan-items">
                       ${items.map(i => `
                        <div class="pesanan-item" style="flex-direction:column;align-items:flex-start;gap:2px">
                            <div style="display:flex;justify-content:space-between;width:100%">
                                <span class="nama-menu">${i.nama_menu}</span>
                                <div style="display:flex;align-items:center;gap:8px">
                                    <span style="font-size:12px;color:#888">x${i.jumlah}</span>
                                    <span style="font-size:12px;font-weight:600;color:#f59e0b">
                                        Rp ${Number(i.harga_satuan * i.jumlah).toLocaleString('id-ID')}
                                    </span>
                                </div>
                            </div>
                            ${i.opsi_label ? `
                                <div style="font-size:11px;color:#888;font-style:italic">
                                    📝 ${i.opsi_label}
                                </div>` : ''}
                        </div>
                    `).join('')}
                    </div>
                    ${o.catatan ? `<div class="pesanan-catatan">📝 ${o.catatan}</div>` : ''}
                    <div class="pesanan-actions">${tombol}</div>
                </div>
            `;
        }).join('');
    }

    async function updateStatus(id, status) {
        try {
            const res = await fetch(`${API}/orders/${id}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });

            if (res.ok) {
                const pesan = {
                    'diproses': '👨‍🍳 Pesanan mulai diproses!',
                    'siap': '✅ Pesanan siap diambil!',
                    'selesai': '📦 Pesanan selesai!',
                    'dibatalkan': '❌ Pesanan ditolak'
                };
                showToast(pesan[status] || 'Status diupdate', '#16a34a');

                // Kalau siap, panggil antrian otomatis
                if (status === 'siap') {
                    const order = semuaPesanan.find(o => o.id === id);
                    if (order?.nomor_antrian) {
                        await fetch(`${API}/antrian/panggil/${order.nomor_antrian}`, {
                            method: 'POST'
                        });
                    }
                }

                loadPesanan();
            }
        } catch(e) {
            showToast('❌ Gagal update status', '#dc2626');
        }
    }

    // SSE — auto refresh kalau ada pesanan baru
    function initSSE() {
        const es = new EventSource(`${API}/notif/0`);
        es.onmessage = (e) => {
            const data = JSON.parse(e.data);
            if (data.type === 'ping' || data.type === 'connected') return;
            loadPesanan();
        };
    }

    // Auto refresh tiap 15 detik
    setInterval(loadPesanan, 15000);

    // Init — load lapak penjual dulu
    async function init() {
        try {
            const res = await fetch(`${API}/penjual/lapak/${user.id}`);
            const lapak = await res.json();
            if (!lapak || !lapak.id) {
                document.getElementById('pesanan-grid').innerHTML =
                    '<p style="color:red;grid-column:1/-1;text-align:center;padding:40px">❌ Kamu belum punya lapak! Hubungi admin.</p>';
                return;
            }
            window._lapakId = lapak.id;
            document.getElementById('lapak-title').textContent = lapak.nama_lapak;
            loadPesanan();
        } catch(e) {
            console.error(e);
        }
    }

    init();
    setInterval(loadPesanan, 15000);

    function toggleSection(section) {
        document.querySelector('.container').style.display = section === 'pesanan' ? 'block' : 'none';
        document.getElementById('section-menu').style.display = section === 'menu' ? 'block' : 'none';
        document.getElementById('section-pengaturan').style.display = section === 'pengaturan' ? 'block' : 'none';
        document.getElementById('section-keuangan').style.display = section === 'keuangan' ? 'block' : 'none';

        // Update tombol aktif
        ['pesanan','menu','pengaturan'].forEach(s => {
            const btn = document.getElementById(`btn-nav-${s}`);
            if (btn) btn.style.background = s === section ?
                'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)';
        });

        if (section === 'menu') loadMenuPenjual();
        if (section === 'pengaturan') loadPengaturanLapak();
        if (section === 'keuangan') loadKeuangan();
    }

    // ===== KELOLA MENU PENJUAL =====
    async function loadMenuPenjual() {
        if (!window._lapakId) return;
        try {
            const [menuRes, katRes] = await Promise.all([
                fetch(`${API}/lapak/${window._lapakId}/menu`),
                fetch(`${API}/kategori`)
            ]);
            const menus = await menuRes.json();
            window._kategoriList = await katRes.json();

            const grid = document.getElementById('menu-penjual-grid');
            if (menus.length === 0) {
                grid.innerHTML = '<p style="color:#aaa">Belum ada menu. Tambah sekarang!</p>';
                return;
            }

            grid.innerHTML = menus.map(m => `
                <div class="menu-penjual-card">
                    <div class="menu-penjual-img">
                        ${m.foto ?
                            `<img src="http://localhost:5000/api/foto/${m.foto}"
                                style="width:100%;height:100%;object-fit:cover">` : '🍽️'}
                    </div>
                    <div class="menu-penjual-body">
                        <div class="menu-penjual-nama">${m.nama}</div>
                        <div class="menu-penjual-harga">Rp ${Number(m.harga).toLocaleString('id-ID')}</div>
                        <div class="menu-penjual-stok">Stok: ${m.stok} · ${m.kategori_nama || '-'}</div>
                        <div class="menu-penjual-actions">
                            <button class="btn-edit-menu" onclick="editMenuPenjual(${m.id})">✏️ Edit</button>
                            <button class="btn-edit-menu" onclick="kelolaOpsi(${m.id}, '${m.nama}')" 
    style="background:#f0f4ff;color:#667eea">
    ⚙️ Opsi
</button>
                            <button class="btn-hapus-menu" onclick="hapusMenuPenjual(${m.id})">🗑️</button>
                        </div>
                    </div>
                </div>
            `).join('');
        } catch(e) { console.error(e); }
    }

    let editMenuId = null;

    function bukaModalTambahMenu(menu = null) {
        editMenuId = menu?.id || null;
        const kat = (window._kategoriList || []).map(k =>
            `<option value="${k.id}" ${menu?.kategori_id == k.id ? 'selected' : ''}>${k.nama}</option>`
        ).join('');

        const modal = document.createElement('div');
        modal.id = 'modal-menu-penjual';
        modal.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,0.5);
            display:flex;align-items:center;justify-content:center;z-index:9999`;
        modal.innerHTML = `
            <div style="background:white;border-radius:16px;padding:25px;width:380px;max-height:90vh;overflow-y:auto">
                <h3 style="margin-bottom:20px">${menu ? 'Edit Menu' : 'Tambah Menu'}</h3>
                <div style="margin-bottom:12px">
                    <label style="font-size:12px;font-weight:600;color:#555;display:block;margin-bottom:5px">Nama Menu</label>
                    <input id="m-nama" value="${menu?.nama || ''}" placeholder="Nama menu"
                        style="width:100%;padding:9px;border:2px solid #eee;border-radius:8px;font-size:14px;outline:none">
                </div>
                <div style="margin-bottom:12px">
                    <label style="font-size:12px;font-weight:600;color:#555;display:block;margin-bottom:5px">Harga</label>
                    <input id="m-harga" type="number" value="${menu?.harga || ''}" placeholder="15000"
                        style="width:100%;padding:9px;border:2px solid #eee;border-radius:8px;font-size:14px;outline:none">
                </div>
                <div style="margin-bottom:12px">
                    <label style="font-size:12px;font-weight:600;color:#555;display:block;margin-bottom:5px">Kategori</label>
                    <select id="m-kategori" style="width:100%;padding:9px;border:2px solid #eee;border-radius:8px;font-size:14px;outline:none">
                        ${kat}
                    </select>
                </div>
                <div style="margin-bottom:12px">
                    <label style="font-size:12px;font-weight:600;color:#555;display:block;margin-bottom:5px">Stok</label>
                    <input id="m-stok" type="number" value="${menu?.stok || 0}"
                        style="width:100%;padding:9px;border:2px solid #eee;border-radius:8px;font-size:14px;outline:none">
                </div>
                <div style="margin-bottom:12px">
                    <label style="font-size:12px;font-weight:600;color:#555;display:block;margin-bottom:5px">Deskripsi</label>
                    <textarea id="m-desc" placeholder="Deskripsi menu..."
                        style="width:100%;padding:9px;border:2px solid #eee;border-radius:8px;font-size:14px;outline:none;resize:none"
                        rows="2">${menu?.deskripsi || ''}</textarea>
                </div>
                <div style="margin-bottom:12px">
                    <label style="font-size:12px;font-weight:600;color:#555;display:block;margin-bottom:5px">Foto Menu</label>
                    <div id="foto-preview-penjual" onclick="document.getElementById('input-foto-penjual').click()"
                        style="width:100%;height:120px;border:2px dashed #ddd;border-radius:10px;
                        display:flex;align-items:center;justify-content:center;cursor:pointer;
                        overflow:hidden;position:relative;background:#fafafa">
                        ${menu?.foto ?
                            `<img src="http://localhost:5000/api/foto/${menu.foto}"
                                style="width:100%;height:100%;object-fit:cover">` :
                            `<div style="text-align:center;color:#aaa">
                                <div style="font-size:28px">📷</div>
                                <div style="font-size:12px;margin-top:4px">Klik untuk upload foto</div>
                            </div>`
                        }
                    </div>
                    <input type="file" id="input-foto-penjual" accept="image/*"
                        style="display:none" onchange="previewFotoPenjual(this)">
                </div>
                <div style="display:flex;gap:8px;margin-top:15px">
                    <button onclick="document.getElementById('modal-menu-penjual').remove()"
                        style="flex:1;padding:10px;background:#f0f0f0;border:none;border-radius:8px;cursor:pointer">
                        Batal
                    </button>
                    <button onclick="simpanMenuPenjual()"
                        style="flex:2;padding:10px;background:linear-gradient(135deg,#f59e0b,#d97706);
                        color:white;border:none;border-radius:8px;cursor:pointer;font-weight:600">
                        Simpan
                    </button>
                </div>
            </div>`;
        document.body.appendChild(modal);
    }

    async function editMenuPenjual(id) {
        const res = await fetch(`${API}/menu/${id}`);
        const menu = await res.json();
        if (!window._kategoriList) {
            const katRes = await fetch(`${API}/kategori`);
            window._kategoriList = await katRes.json();
        }
        bukaModalTambahMenu(menu);
    }

    async function simpanMenuPenjual() {
        const body = {
            lapak_id: window._lapakId,
            nama: document.getElementById('m-nama').value,
            harga: Number(document.getElementById('m-harga').value),
            kategori_id: Number(document.getElementById('m-kategori').value),
            stok: Number(document.getElementById('m-stok').value),
            deskripsi: document.getElementById('m-desc').value,
            tersedia: true
        };

        const url = editMenuId ? `${API}/menu/${editMenuId}` : `${API}/menu`;
        const method = editMenuId ? 'PUT' : 'POST';

        try {
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (res.ok) {
                const data = await res.json();
                const menuId = editMenuId || data.id;
                if (menuId) await uploadFotoPenjual(menuId);
                showToast('✅ Menu berhasil disimpan!', '#16a34a');
                document.getElementById('modal-menu-penjual').remove();
                loadMenuPenjual();
            }
        } catch(e) {
            showToast('❌ Gagal menyimpan', '#dc2626');
        }
    }

    async function hapusMenuPenjual(id) {
        if (!confirm('Yakin hapus menu ini?')) return;
        const res = await fetch(`${API}/menu/${id}`, { method: 'DELETE' });
        if (res.ok) {
            showToast('✅ Menu dihapus!', '#16a34a');
            loadMenuPenjual();
        }
    }

function previewFotoPenjual(input) {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            document.getElementById('foto-preview-penjual').innerHTML =
                `<img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover">`;
        };
        reader.readAsDataURL(file);
    }

    async function uploadFotoPenjual(menuId) {
        const fileInput = document.getElementById('input-foto-penjual');
        if (!fileInput || !fileInput.files[0]) return;
        const formData = new FormData();
        formData.append('foto', fileInput.files[0]);
        await fetch(`${API}/menu/${menuId}/foto`, {
            method: 'POST',
            body: formData
        });
    }

// ===== PENGATURAN LAPAK =====
    let statusLapakBuka = true;

    async function loadPengaturanLapak() {
        if (!window._lapakId) return;
        try {
            const res = await fetch(`${API}/lapak/${window._lapakId}`);
            const lapak = await res.json();

            document.getElementById('input-lapak-nama').value = lapak.nama_lapak || '';
            document.getElementById('input-lapak-desc').value = lapak.deskripsi || '';
            statusLapakBuka = lapak.buka;
            setStatusLapak(lapak.buka, false);

            // Tampilkan foto kalau ada
            if (lapak.foto) {
                const img = document.getElementById('lapak-foto-img');
                img.src = `${API.replace('/api','')}//localhost:5000/api/foto/${lapak.foto}`;
                img.src = `http://localhost:5000/api/foto/${lapak.foto}`;
                img.style.display = 'block';
                document.getElementById('lapak-foto-placeholder').style.display = 'none';
            }
        } catch(e) { console.error(e); }
    }

    function previewFotoLapak(input) {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = document.getElementById('lapak-foto-img');
            img.src = e.target.result;
            img.style.display = 'block';
            document.getElementById('lapak-foto-placeholder').style.display = 'none';
            document.getElementById('btn-upload-foto-lapak').style.display = 'block';
        };
        reader.readAsDataURL(file);
    }

    async function uploadFotoLapak() {
        const fileInput = document.getElementById('input-foto-lapak');
        if (!fileInput.files[0]) return;

        const formData = new FormData();
        formData.append('foto', fileInput.files[0]);

        try {
            const res = await fetch(`${API}/lapak/${window._lapakId}/foto`, {
                method: 'POST',
                body: formData
            });
            if (res.ok) {
                showToast('✅ Foto lapak berhasil disimpan!', '#16a34a');
                document.getElementById('btn-upload-foto-lapak').style.display = 'none';
            }
        } catch(e) {
            showToast('❌ Gagal upload foto', '#dc2626');
        }
    }

    function setStatusLapak(buka, update = true) {
        if (update) statusLapakBuka = buka;
        const btnBuka = document.getElementById('btn-buka');
        const btnTutup = document.getElementById('btn-tutup');
        if (buka) {
            btnBuka.style.background = '#16a34a';
            btnBuka.style.color = 'white';
            btnBuka.style.borderColor = '#16a34a';
            btnTutup.style.background = 'white';
            btnTutup.style.color = '#888';
            btnTutup.style.borderColor = '#e5e5e5';
        } else {
            btnTutup.style.background = '#dc2626';
            btnTutup.style.color = 'white';
            btnTutup.style.borderColor = '#dc2626';
            btnBuka.style.background = 'white';
            btnBuka.style.color = '#888';
            btnBuka.style.borderColor = '#e5e5e5';
        }
    }

    async function simpanInfoLapak() {
        try {
            const res = await fetch(`${API}/lapak/${window._lapakId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nama_lapak: document.getElementById('input-lapak-nama').value,
                    deskripsi: document.getElementById('input-lapak-desc').value,
                    buka: statusLapakBuka
                })
            });
            if (res.ok) {
                showToast('✅ Info lapak disimpan!', '#16a34a');
                // Update nama di navbar
                 document.getElementById('lapak-title').textContent =
                    document.getElementById('input-lapak-nama').value;
            }
        } catch(e) {
            showToast('❌ Gagal menyimpan', '#dc2626');
        }
    }

// ===== KEUANGAN =====
    let tagihanAktifId = null;

    async function loadKeuangan() {
        if (!window._lapakId) return;
        try {
            // Load pendapatan
            const [pendRes, tagihanRes] = await Promise.all([
                fetch(`${API}/sewa/pendapatan-penjual/${window._lapakId}`),
                fetch(`${API}/sewa/lapak/${window._lapakId}`)
            ]);
            const pend = await pendRes.json();
            const tagihan = await tagihanRes.json();

            document.getElementById('pendapatan-bulan').textContent =
                'Rp ' + Number(pend.pendapatan_bulan_ini || 0).toLocaleString('id-ID');
            document.getElementById('order-bulan').textContent =
                `${pend.order_bulan_ini || 0} pesanan selesai bulan ini`;
            document.getElementById('pendapatan-total').textContent =
                'Rp ' + Number(pend.total_pendapatan || 0).toLocaleString('id-ID');
            document.getElementById('order-total').textContent =
                `${pend.total_order || 0} total pesanan selesai`;

            // Render tagihan
            const container = document.getElementById('tagihan-list');
            if (tagihan.length === 0) {
                container.innerHTML = '<p style="color:#aaa;font-size:13px">Belum ada tagihan</p>';
                return;
            }

            const namaBulan = ['','Januari','Februari','Maret','April','Mei','Juni',
                'Juli','Agustus','September','Oktober','November','Desember'];
            const warnaStatus = {
                'belum_bayar': { bg: '#fee2e2', color: '#dc2626', label: 'Belum Bayar' },
                'menunggu_konfirmasi': { bg: '#fef3c7', color: '#d97706', label: 'Menunggu Konfirmasi' },
                'lunas': { bg: '#dcfce7', color: '#16a34a', label: 'Lunas ✓' }
            };

            container.innerHTML = tagihan.map(t => {
                const ws = warnaStatus[t.status];
                return `
                    <div style="display:flex;justify-content:space-between;align-items:center;
                        padding:14px 0;border-bottom:1px solid #f5f5f0">
                        <div>
                            <div style="font-weight:600;font-size:14px">
                                ${namaBulan[t.bulan]} ${t.tahun}
                            </div>
                            <div style="font-size:12px;color:#888;margin-top:2px">
                                Sewa lapak · Rp ${Number(t.jumlah).toLocaleString('id-ID')}
                            </div>
                            ${t.tanggal_bayar ? `
                                <div style="font-size:11px;color:#aaa;margin-top:2px">
                                    Dibayar: ${t.tanggal_bayar.slice(0,10)} via ${t.metode_bayar?.toUpperCase()}
                                </div>` : ''}
                        </div>
                        <div style="display:flex;align-items:center;gap:10px">
                            <span style="background:${ws.bg};color:${ws.color};
                                font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px">
                                ${ws.label}
                            </span>
                            ${t.status === 'belum_bayar' ? `
                                <button onclick="bukaModalSewa(${t.id}, '${namaBulan[t.bulan]} ${t.tahun}')"
                                    style="padding:7px 14px;background:#1a1a1a;color:white;
                                    border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600">
                                    Bayar
                                </button>` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        } catch(e) { console.error(e); }
    }

    function bukaModalSewa(id, label) {
        tagihanAktifId = id;
        document.getElementById('bayar-sewa-label').textContent = `Tagihan ${label}`;
        document.getElementById('step-pilih-metode').style.display = 'block';
        document.getElementById('step-qris-sewa').style.display = 'none';
        document.getElementById('step-cash-sewa').style.display = 'none';
        document.getElementById('modal-bayar-sewa').style.display = 'flex';
    }

    function tutupModalSewa() {
        document.getElementById('modal-bayar-sewa').style.display = 'none';
        tagihanAktifId = null;
    }

    function bayarSewa(metode) {
        document.getElementById('step-pilih-metode').style.display = 'none';
        if (metode === 'qris') {
            document.getElementById('step-qris-sewa').style.display = 'block';
        } else {
            document.getElementById('step-cash-sewa').style.display = 'block';
        }
    }

    function kembaliPilihMetode() {
        document.getElementById('step-pilih-metode').style.display = 'block';
        document.getElementById('step-qris-sewa').style.display = 'none';
        document.getElementById('step-cash-sewa').style.display = 'none';
    }

    async function konfirmasiQRISSewa() {
        await kirimBayarSewa('qris');
    }

    async function konfirmasiCashSewa() {
        await kirimBayarSewa('cash');
    }

    async function kirimBayarSewa(metode) {
        try {
            const res = await fetch(`${API}/sewa/${tagihanAktifId}/bayar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ metode_bayar: metode })
            });
            if (res.ok) {
                tutupModalSewa();
                showToast('✅ Pembayaran terkirim! Menunggu konfirmasi admin.', '#16a34a');
                loadKeuangan();
            }
        } catch(e) {
            showToast('❌ Gagal mengirim pembayaran', '#dc2626');
        }
    }


    // ===== DROPDOWN PROFIL PENJUAL =====
    function toggleDropdownProfil() {
        const dropdown = document.getElementById('dropdown-profil-penjual');
        const isOpen = dropdown.style.display === 'block';
        dropdown.style.display = isOpen ? 'none' : 'block';
       if (!isOpen) {
            document.getElementById('dpp-nama').textContent = user.nama;
            document.getElementById('dpp-email').textContent = user.email || '-';
            document.getElementById('dpp-input-nama').value = user.nama;
            document.getElementById('dpp-input-email').value = user.email || '';
        }
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#dropdown-profil-penjual') &&
            !e.target.closest('[onclick="toggleDropdownProfil()"]')) {
            const dropdown = document.getElementById('dropdown-profil-penjual');
            if (dropdown) dropdown.style.display = 'none';
        }
    });

    async function simpanProfilPenjual() {
        const nama = document.getElementById('dpp-input-nama').value;
        const email = document.getElementById('dpp-input-email').value;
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
                document.getElementById('penjual-nama').textContent = nama;
                document.getElementById('dpp-nama').textContent = nama;
                document.getElementById('dpp-email').textContent = email;
                showToast('✅ Profil diupdate!', '#16a34a');
            } else {
                showToast('❌ ' + data.error, '#dc2626');
            }
        } catch(e) { showToast('❌ Gagal update profil', '#dc2626'); }
    }

    async function gantiPasswordPenjual() {
        const lama = document.getElementById('dpp-pw-lama').value;
        const baru = document.getElementById('dpp-pw-baru').value;
        const konfirm = document.getElementById('dpp-pw-konfirm').value;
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
                document.getElementById('dpp-pw-lama').value = '';
                document.getElementById('dpp-pw-baru').value = '';
                document.getElementById('dpp-pw-konfirm').value = '';
            } else {
                showToast('❌ ' + data.error, '#dc2626');
            }
        } catch(e) { showToast('❌ Gagal ganti password', '#dc2626'); }
    }

// ===== KELOLA OPSI MENU =====
    let opsiMenuId = null;

    async function kelolaOpsi(menuId, menuNama) {
        opsiMenuId = menuId;
        document.getElementById('opsi-menu-nama').textContent = `⚙️ Opsi — ${menuNama}`;
        document.getElementById('modal-opsi').style.display = 'flex';
        await loadOpsiGrup();
    }

    function tutupModalOpsi() {
        document.getElementById('modal-opsi').style.display = 'none';
        opsiMenuId = null;
    }

    async function loadOpsiGrup() {
        try {
            const res = await fetch(`${API}/menu/${opsiMenuId}/opsi`);
            const grups = await res.json();
            const container = document.getElementById('opsi-grup-list');

            if (grups.length === 0) {
                container.innerHTML = `
                    <div style="text-align:center;color:#aaa;padding:20px;font-size:13px">
                        Belum ada opsi. Tambah grup opsi di bawah!
                    </div>`;
                return;
            }

            container.innerHTML = grups.map(g => `
                <div style="background:white;border:1px solid #e5e5e5;border-radius:12px;
                    padding:16px;margin-bottom:12px">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                       <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <span style="font-weight:700;font-size:14px">${g.nama}</span>
                        <span style="background:${g.tipe === 'radio' ? '#dbeafe' : '#f0fdf4'};
                            color:${g.tipe === 'radio' ? '#2563eb' : '#16a34a'};
                            font-size:10px;font-weight:600;padding:2px 8px;border-radius:10px">
                            ${g.tipe === 'radio' ? '🔘 Pilih Satu' : '☑️ Pilih Banyak'}
                        </span>
                        ${g.wajib ? '<span style="background:#fee2e2;color:#dc2626;font-size:10px;font-weight:600;padding:2px 8px;border-radius:10px">Wajib</span>' : ''}
                    </div>
                        <button onclick="hapusGrup(${g.id})"
                            style="background:#fee2e2;color:#dc2626;border:none;border-radius:6px;
                            padding:4px 10px;cursor:pointer;font-size:12px">
                            🗑️ Hapus Grup
                        </button>
                    </div>

                    <!-- Pilihan yang sudah ada -->
                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
                        ${g.pilihan.map(p => `
                            <div style="display:flex;align-items:center;gap:6px;
                                background:${p.stok === 0 ? '#fee2e2' : '#f5f5f0'};
                                border-radius:8px;padding:5px 10px;
                                opacity:${p.stok === 0 ? '0.6' : '1'}">
                                <span style="font-size:13px">${p.nama}</span>
                                ${p.harga_tambahan > 0 ?
                                    `<span style="font-size:11px;color:#f59e0b;font-weight:600">
                                        +Rp ${Number(p.harga_tambahan).toLocaleString('id-ID')}
                                    </span>` : ''}
                                ${p.stok !== null ?
                                    `<span style="font-size:10px;color:${p.stok === 0 ? '#dc2626' : '#888'};font-weight:600">
                                        ${p.stok === 0 ? 'Habis' : `stok: ${p.stok}`}
                                    </span>` : ''}
                                <button onclick="hapusPilihan(${p.id})"
                                    style="background:none;border:none;color:#dc2626;
                                    cursor:pointer;font-size:12px;padding:0">✕</button>
                            </div>
                        `).join('')}
                    </div>

                    <!-- Tambah pilihan baru -->
                    <div style="display:flex;flex-wrap:wrap;gap:6px">
                        <input type="text" id="nama-pilihan-${g.id}"
                            placeholder="Nama pilihan (misal: Telor)"
                            style="flex:1;min-width:120px;padding:7px 10px;border:1px solid #e5e5e5;
                            border-radius:8px;font-size:12px;outline:none;font-family:inherit">
                        <input type="number" id="harga-pilihan-${g.id}"
                            placeholder="Harga tambahan (0=gratis)"
                            style="width:150px;padding:7px 10px;border:1px solid #e5e5e5;
                            border-radius:8px;font-size:12px;outline:none;font-family:inherit">
                        <input type="number" id="stok-pilihan-${g.id}"
                            placeholder="Stok (kosong=∞)"
                            style="width:130px;padding:7px 10px;border:1px solid #e5e5e5;
                            border-radius:8px;font-size:12px;outline:none;font-family:inherit">
                        <button onclick="tambahPilihan(${g.id})"
                            style="padding:7px 12px;background:#f59e0b;color:white;
                            border:none;border-radius:8px;cursor:pointer;font-size:12px;
                            font-weight:600;white-space:nowrap;font-family:inherit">
                            + Tambah
                        </button>
                    </div>
            `).join('');
        } catch(e) { console.error(e); }
    }

    async function tambahGrup() {
        const nama = document.getElementById('input-nama-grup').value.trim();
        const wajib = document.getElementById('input-wajib').checked;
        const tipe = document.querySelector('input[name="tipe-grup"]:checked').value;
        if (!nama) { showToast('⚠️ Nama grup wajib diisi!', '#d97706'); return; }

        try {
            const res = await fetch(`${API}/menu/${opsiMenuId}/opsi/grup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nama, wajib, tipe })
            });
            if (res.ok) {
                document.getElementById('input-nama-grup').value = '';
                document.getElementById('input-wajib').checked = false;
                document.getElementById('tipe-checkbox').checked = true;
                showToast('✅ Grup opsi ditambahkan!', '#16a34a');
                await loadOpsiGrup();
            }
        } catch(e) { showToast('❌ Gagal tambah grup', '#dc2626'); }
    }

    async function tambahPilihan(grupId) {
        const nama = document.getElementById(`nama-pilihan-${grupId}`).value.trim();
        const harga = Number(document.getElementById(`harga-pilihan-${grupId}`).value) || 0;
        const stokInput = document.getElementById(`stok-pilihan-${grupId}`).value;
        const stok = stokInput !== '' ? Number(stokInput) : null;
        if (!nama) { showToast('⚠️ Nama pilihan wajib diisi!', '#d97706'); return; }

        try {
            const res = await fetch(`${API}/opsi/grup/${grupId}/pilihan`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nama, harga_tambahan: harga, stok })
            });
            if (res.ok) {
                showToast('✅ Pilihan ditambahkan!', '#16a34a');
                await loadOpsiGrup();
            }
        } catch(e) { showToast('❌ Gagal tambah pilihan', '#dc2626'); }
    }

    async function hapusGrup(id) {
        if (!confirm('Hapus grup ini beserta semua pilihannya?')) return;
        try {
            const res = await fetch(`${API}/opsi/grup/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('✅ Grup dihapus!', '#16a34a');
                await loadOpsiGrup();
            }
        } catch(e) { showToast('❌ Gagal hapus grup', '#dc2626'); }
    }

    async function hapusPilihan(id) {
        try {
            const res = await fetch(`${API}/opsi/pilihan/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('✅ Pilihan dihapus!', '#16a34a');
                await loadOpsiGrup();
            }
        } catch(e) { showToast('❌ Gagal hapus pilihan', '#dc2626'); }
    }

function exportLaporanLapak() {
        if (!window._lapakId) {
            showToast('❌ Lapak belum dimuat!', '#dc2626');
            return;
        }
        showToast('⏳ Menyiapkan PDF...', '#2563eb');
        window.open(`http://localhost:5000/api/laporan/lapak/${window._lapakId}/pdf`, '_blank');
    }

    // Init
    loadPesanan();
