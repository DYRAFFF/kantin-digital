    const API = 'http://localhost:5000/api';
    let user = JSON.parse(localStorage.getItem('user'));
    let semuaPesanan = [];
    let kategoriList = [];

    if (!user || user.role !== 'admin') window.location.href = 'login.html';
    document.getElementById('admin-nama').textContent = user.nama;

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

    function showPage(page, el) {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
        document.getElementById(`page-${page}`).classList.add('active');
        el.classList.add('active');

        if (page === 'dashboard') loadDashboard();
        if (page === 'pesanan') loadPesanan();
        if (page === 'menu') loadMenuAdmin();
        if (page === 'pengguna') loadPengguna();
        if (page === 'invite') loadInviteCodes();
        if (page === 'sewa') loadSewa();
        if (page === 'pengaturan') loadPengaturan();
    }

    function logout() {
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    }

    // ===== DASHBOARD =====
    async function loadDashboard() {
        try {
            const [ordersRes, usersRes, menuRes] = await Promise.all([
                fetch(`${API}/orders`),
                fetch(`${API}/users`),
                fetch(`${API}/menu`)
            ]);
            const orders = await ordersRes.json();
            const users = await usersRes.json();
            const menus = await menuRes.json();

            const menunggu = orders.filter(o => o.status === 'menunggu').length;
            // Pendapatan admin = dari sewa lapak yang lunas
            const sewaRes = await fetch(`${API}/sewa/pendapatan-admin`);
            const sewa = await sewaRes.json();
            const pendapatan = Number(sewa.sudah_dibayar || 0);

            document.getElementById('stat-total-order').textContent = orders.length;
            document.getElementById('stat-menunggu').textContent = menunggu;
            document.getElementById('stat-pendapatan').textContent = formatRupiah(pendapatan);
            document.getElementById('stat-pengguna').textContent = users.filter(u => u.role === 'mahasiswa').length;

            // Chart status — destroy dulu kalau sudah ada
            const statusCount = {};
            orders.forEach(o => statusCount[o.status] = (statusCount[o.status] || 0) + 1);
            const ctxStatus = document.getElementById('chart-status');
            if (ctxStatus._chart) ctxStatus._chart.destroy();
            const chartStatus = new Chart(ctxStatus, {
                type: 'doughnut',
                data: {
                    labels: Object.keys(statusCount),
                    datasets: [{
                        data: Object.values(statusCount),
                        backgroundColor: ['#fef3c7','#dbeafe','#dcfce7','#f3f4f6','#fee2e2'],
                        borderColor: ['#d97706','#2563eb','#16a34a','#6b7280','#dc2626'],
                        borderWidth: 2
                    }]
                },
                options: { plugins: { legend: { position: 'bottom' } } }
            });
            ctxStatus._chart = chartStatus;

            // Chart menu terlaris (top 5)
            const menuCount = {};
            // Fetch order items untuk chart menu
            const itemsRes = await fetch(`${API}/order-items`);
            const items = await itemsRes.json();
            items.forEach(i => {
                const nama = menus.find(m => m.id === i.menu_id)?.nama || 'Unknown';
                menuCount[nama] = (menuCount[nama] || 0) + i.jumlah;
            });
            const sorted = Object.entries(menuCount).sort((a,b) => b[1]-a[1]).slice(0,5);
            const ctxMenu = document.getElementById('chart-menu');
            if (ctxMenu._chart) ctxMenu._chart.destroy();
            const chartMenu = new Chart(ctxMenu, {
                type: 'bar',
                data: {
                    labels: sorted.map(s => s[0]),
                    datasets: [{
                        label: 'Terjual',
                        data: sorted.map(s => s[1]),
                        backgroundColor: '#667eea',
                        borderRadius: 6
                    }]
                },
                options: {
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true } }
                }
            });
             ctxMenu._chart = chartMenu;
        } catch (e) {
            console.error(e);
        }
    }

    // ===== PESANAN =====
    async function loadPesanan() {
        try {
            const res = await fetch(`${API}/orders`);
            semuaPesanan = await res.json();
            renderPesanan(semuaPesanan);
        } catch (e) {
            showToast('❌ Gagal memuat pesanan', '#dc2626');
        }
    }

    function renderPesanan(list) {
        const tbody = document.getElementById('tabel-pesanan');
        if (list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#aaa">Belum ada pesanan</td></tr>';
            return;
        }
        tbody.innerHTML = list.map(o => `
            <tr>
                <td>#${o.id}</td>
                <td>${o.nama_user}</td>
                <td>${formatRupiah(o.total)}</td>
                <td style="font-weight:700;color:#667eea">${o.nomor_antrian || '-'}</td>
                <td>${o.catatan || '-'}</td>
                <td style="font-size:12px">${o.created_at}</td>
                <td>
    <span class="status-badge status-${o.status}">${o.status}</span>
    <div style="font-size:11px;color:#888;margin-top:3px">
        ${o.metode_bayar === 'cash' ? '💵 Cash' : '💰 Saldo'}
    </div>
</td>
               <td>
                    ${o.nomor_antrian && o.status === 'diproses' ? `
                        <button class="btn btn-success" style="margin-bottom:4px;width:100%"
                            onclick="panggilAntrian('${o.nomor_antrian}')">
                            📢 Panggil ${o.nomor_antrian}
                        </button>
                    ` : o.nomor_antrian ? `
                        <div style="font-size:12px;font-weight:700;color:#667eea;margin-bottom:4px">
                            🎟️ ${o.nomor_antrian}
                        </div>
                    ` : ''}
                    <select onchange="updateStatus(${o.id}, this.value)" style="padding:5px;border-radius:6px;border:1px solid #ddd;font-size:12px">
                        <option value="">Ubah status</option>
                        <option value="diproses">Diproses</option>
                        <option value="siap">Siap</option>
                        <option value="selesai">Selesai</option>
                        <option value="dibatalkan">Dibatalkan</option>
                    </select>
                </td>
            </tr>
        `).join('');
    }

    function filterPesanan(keyword) {
        const filtered = semuaPesanan.filter(o =>
            o.nama_user.toLowerCase().includes(keyword.toLowerCase()) ||
            String(o.id).includes(keyword)
        );
        renderPesanan(filtered);
    }

    async function updateStatus(id, status) {
    if (!status) return;
    try {
        const res = await fetch(`${API}/orders/${id}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        if (res.ok) {
            showToast('✅ Status diupdate!', '#16a34a');
            // Update data lokal dulu biar tidak flash balik ke status lama
            const order = semuaPesanan.find(o => o.id === id);
            if (order) order.status = status;
            renderPesanan(semuaPesanan);
            // Lalu fetch ulang dari server
            setTimeout(() => loadPesanan(), 500);
        }
    } catch (e) {
        showToast('❌ Gagal update status', '#dc2626');
    }
}

    // ===== MENU =====
    async function loadMenuAdmin() {
        try {
            const [menuRes, katRes] = await Promise.all([
                fetch(`${API}/menu`),
                fetch(`${API}/kategori`)
            ]);
            const menus = await menuRes.json();
            kategoriList = await katRes.json();

            const tbody = document.getElementById('tabel-menu');
            tbody.innerHTML = menus.map((m, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td><strong>${m.nama}</strong></td>
                    <td>${m.kategori_nama || '-'}</td>
                    <td>${formatRupiah(m.harga)}</td>
                    <td>${m.stok}</td>
                    <td>
                        <span class="status-badge ${m.tersedia ? 'status-siap' : 'status-dibatalkan'}">
                            ${m.tersedia ? 'Tersedia' : 'Tidak Tersedia'}
                        </span>
                    </td>
                    <td style="display:flex;gap:6px">
                        <button class="btn btn-warning" onclick="editMenu(${m.id})">✏️ Edit</button>
                        <button class="btn" style="background:#f0f4ff;color:#667eea" onclick="kelolaOpsiAdmin(${m.id}, '${m.nama}')">⚙️ Opsi</button>
                        <button class="btn btn-danger" onclick="hapusMenu(${m.id})">🗑️</button>
                    </td>
                </tr>
            `).join('');
        } catch (e) {
            showToast('❌ Gagal memuat menu', '#dc2626');
        }
    }

    function bukaModalMenu(menu = null) {
        const select = document.getElementById('input-kategori');
        select.innerHTML = kategoriList.map(k =>
            `<option value="${k.id}">${k.nama}</option>`
        ).join('');

        // Load lapak ke dropdown
        fetch(`${API}/lapak`).then(r => r.json()).then(lapaks => {
            const selectLapak = document.getElementById('input-lapak-menu');
            selectLapak.innerHTML = lapaks.map(l =>
                `<option value="${l.id}" ${menu?.lapak_id == l.id ? 'selected' : ''}>
                    ${l.nama_lapak}
                </option>`
            ).join('');
        });

        document.getElementById('modal-title').textContent = menu ? 'Edit Menu' : 'Tambah Menu';
        document.getElementById('menu-id').value = menu?.id || '';
        document.getElementById('input-nama').value = menu?.nama || '';
        document.getElementById('input-deskripsi').value = menu?.deskripsi || '';
        document.getElementById('input-harga').value = menu?.harga || '';
        document.getElementById('input-stok').value = menu?.stok || '';
        document.getElementById('input-kategori').value = menu?.kategori_id || kategoriList[0]?.id;
        document.getElementById('input-tersedia').value = menu?.tersedia ? '1' : '0';
        document.getElementById('modal-menu').classList.add('open');
        // Reset foto preview
    document.getElementById('foto-preview-img').style.display = 'none';
    document.getElementById('foto-placeholder').style.display = 'block';
    document.getElementById('btn-hapus-foto').style.display = 'none';
    document.getElementById('input-foto').value = '';

    // Kalau menu sudah punya foto, tampilkan
    if (menu && menu.foto) {
        const img = document.getElementById('foto-preview-img');
        img.src = `http://localhost:5000/api/foto/${menu.foto}`;
        img.style.display = 'block';
        document.getElementById('foto-placeholder').style.display = 'none';
        document.getElementById('btn-hapus-foto').style.display = 'block';
    }
    }

    async function editMenu(id) {
        const res = await fetch(`${API}/menu/${id}`);
        const menu = await res.json();
        bukaModalMenu(menu);
    }

    async function simpanMenu() {
        const id = document.getElementById('menu-id').value;
        const body = {
            lapak_id: Number(document.getElementById('input-lapak-menu').value),
            nama: document.getElementById('input-nama').value,
            deskripsi: document.getElementById('input-deskripsi').value,
            harga: Number(document.getElementById('input-harga').value),
            kategori_id: Number(document.getElementById('input-kategori').value),
            stok: Number(document.getElementById('input-stok').value),
            tersedia: document.getElementById('input-tersedia').value === '1'
        };

        try {
            const res = await fetch(`${API}/menu${id ? '/' + id : ''}`, {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (res.ok) {
            // Kalau ada foto baru, upload dulu
            const data = await res.json();
            const menuId = id || data.id;
            if (menuId) await uploadFotoMenu(menuId);

            showToast('✅ Menu berhasil disimpan!', '#16a34a');
            tutupModal();
            loadMenuAdmin();
        }
        } catch (e) {
            showToast('❌ Gagal menyimpan menu', '#dc2626');
        }
    }

    async function hapusMenu(id) {
        if (!confirm('Yakin hapus menu ini?')) return;
        try {
            const res = await fetch(`${API}/menu/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('✅ Menu dihapus!', '#16a34a');
                loadMenuAdmin();
            }
        } catch (e) {
            showToast('❌ Gagal menghapus', '#dc2626');
        }
    }

    // ===== PENGGUNA =====
    async function loadPengguna() {
        try {
            const res = await fetch(`${API}/users`);
            const users = await res.json();
            const tbody = document.getElementById('tabel-pengguna');
            tbody.innerHTML = users.map(u => `
                <tr>
                    <td>${u.id}</td>
                    <td>${u.nama}</td>
                    <td>${u.email}</td>
                    <td><span class="status-badge ${u.role === 'admin' ? 'status-diproses' : 'status-siap'}">${u.role}</span></td>
                    <td>
                        <span style="color:#aaa;font-size:12px">-</span>
                    </td>
                </tr>
            `).join('');
        } catch (e) {
            showToast('❌ Gagal memuat pengguna', '#dc2626');
        }
    }

    function bukaTopup(id, nama) {
        document.getElementById('topup-user-id').value = id;
        document.getElementById('topup-nama').value = nama;
        document.getElementById('topup-jumlah').value = '';
        document.getElementById('modal-topup').classList.add('open');
    }

    async function simpanTopup() {
        const userId = document.getElementById('topup-user-id').value;
        const jumlah = Number(document.getElementById('topup-jumlah').value);
        if (!jumlah || jumlah <= 0) {
            showToast('❌ Jumlah tidak valid', '#dc2626');
            return;
        }
        try {
            const res = await fetch(`${API}/users/${userId}/topup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jumlah })
            });
            if (res.ok) {
                showToast('✅ Top up berhasil!', '#16a34a');
                tutupModal();
                loadPengguna();
            }
        } catch (e) {
            showToast('❌ Gagal top up', '#dc2626');
        }
    }

    function tutupModal() {
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('open'));
    }

// ===== UPLOAD FOTO =====
function previewFoto(input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const img = document.getElementById('foto-preview-img');
        img.src = e.target.result;
        img.style.display = 'block';
        document.getElementById('foto-placeholder').style.display = 'none';
        document.getElementById('btn-hapus-foto').style.display = 'block';
    };
    reader.readAsDataURL(file);
}

async function uploadFotoMenu(menuId) {
    const fileInput = document.getElementById('input-foto');
    if (!fileInput.files[0]) return; // Tidak ada foto baru, skip

    const formData = new FormData();
    formData.append('foto', fileInput.files[0]);

    await fetch(`${API}/menu/${menuId}/foto`, {
        method: 'POST',
        body: formData
    });
}

async function hapusFotoMenu() {
    const id = document.getElementById('menu-id').value;
    if (!id) {
        // Menu baru, reset preview aja
        document.getElementById('foto-preview-img').style.display = 'none';
        document.getElementById('foto-placeholder').style.display = 'block';
        document.getElementById('btn-hapus-foto').style.display = 'none';
        document.getElementById('input-foto').value = '';
        return;
    }

    if (!confirm('Yakin hapus foto menu ini?')) return;
    const res = await fetch(`${API}/menu/${id}/foto`, { method: 'DELETE' });
    if (res.ok) {
        document.getElementById('foto-preview-img').style.display = 'none';
        document.getElementById('foto-placeholder').style.display = 'block';
        document.getElementById('btn-hapus-foto').style.display = 'none';
        showToast('✅ Foto dihapus!', '#16a34a');
    }
}

// ===== EXPORT LAPORAN =====
function exportLaporan(tipe) {
    const url = `http://localhost:5000/api/laporan/${tipe}`;
    showToast(`⏳ Menyiapkan PDF...`, '#2563eb');
    window.open(url, '_blank');
}

async function panggilAntrian(nomor) {
    try {
        const res = await fetch(`${API}/antrian/panggil/${nomor}`, {
            method: 'POST'
        });
        if (res.ok) {
            showToast(`📢 Nomor ${nomor} dipanggil!`, '#16a34a');
            loadPesanan();
        }
    } catch(e) {
        showToast('❌ Gagal memanggil antrian', '#dc2626');
    }
}

// ===== KODE INVITE =====
async function loadInviteCodes() {
    try {
        const res = await fetch(`${API}/invite-codes`);
        const codes = await res.json();
        const tbody = document.getElementById('tabel-invite');

        if (codes.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#aaa">Belum ada kode</td></tr>';
            return;
        }

        tbody.innerHTML = codes.map(c => `
            <tr>
                <td>${c.id}</td>
                <td>
                    <code style="background:#f0f4ff;padding:4px 10px;border-radius:6px;
                        font-weight:700;color:#667eea;font-size:14px;letter-spacing:1px">
                        ${c.kode}
                    </code>
                </td>
                <td>
                    <span class="status-badge ${c.digunakan ? 'status-selesai' : 'status-siap'}">
                        ${c.digunakan ? 'Sudah dipakai' : 'Tersedia'}
                    </span>
                </td>
                <td>${c.nama_penjual || '-'}</td>
                <td style="font-size:12px">${c.created_at?.slice(0,10) || '-'}</td>
                <td>
                    ${!c.digunakan ? `
                        <button onclick="salinKode('${c.kode}')"
                            style="padding:5px 10px;background:#f0f4ff;color:#667eea;
                            border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;margin-right:4px">
                            📋 Salin
                        </button>
                        <button onclick="hapusKode(${c.id})"
                            style="padding:5px 10px;background:#fee2e2;color:#dc2626;
                            border:none;border-radius:6px;cursor:pointer;font-size:12px">
                            🗑️
                        </button>
                    ` : '-'}
                </td>
            </tr>
        `).join('');
    } catch(e) { console.error(e); }
}

async function buatKodeBaru() {
    try {
        const res = await fetch(`${API}/invite-codes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        const data = await res.json();
        if (res.ok) {
            showToast(`✅ Kode baru: ${data.kode}`, '#16a34a');
            loadInviteCodes();
        }
    } catch(e) { showToast('❌ Gagal buat kode', '#dc2626'); }
}

function salinKode(kode) {
    navigator.clipboard.writeText(kode);
    showToast(`📋 Kode "${kode}" disalin!`, '#2563eb');
}

async function hapusKode(id) {
    if (!confirm('Yakin hapus kode ini?')) return;
    const res = await fetch(`${API}/invite-codes/${id}`, { method: 'DELETE' });
    if (res.ok) {
        showToast('✅ Kode dihapus', '#16a34a');
        loadInviteCodes();
    }
}

// ===== SEWA LAPAK =====
async function loadSewa() {
    try {
        const [semuaRes, pendRes] = await Promise.all([
            fetch(`${API}/sewa/semua`),
            fetch(`${API}/sewa/pendapatan-admin`)
        ]);
        const tagihan = await semuaRes.json();
        const pend = await pendRes.json();

        // Update summary
        document.getElementById('sewa-total-lunas').textContent =
            'Rp ' + Number(pend.sudah_dibayar || 0).toLocaleString('id-ID');
        document.getElementById('sewa-menunggu').textContent =
            'Rp ' + Number(pend.menunggu || 0).toLocaleString('id-ID');
        document.getElementById('sewa-belum').textContent =
            'Rp ' + Number(pend.belum_dibayar || 0).toLocaleString('id-ID');
        document.getElementById('sewa-total-tagihan').textContent = pend.total_tagihan || 0;

        // Render tabel
        const namaBulan = ['','Januari','Februari','Maret','April','Mei','Juni',
            'Juli','Agustus','September','Oktober','November','Desember'];
        const tbody = document.getElementById('tabel-sewa');

        tbody.innerHTML = tagihan.map(t => `
            <tr>
                <td><strong>${t.nama_lapak}</strong></td>
                <td>${t.nama_penjual}</td>
                <td>${namaBulan[t.bulan]} ${t.tahun}</td>
                <td>Rp ${Number(t.jumlah).toLocaleString('id-ID')}</td>
                <td>${t.metode_bayar ? t.metode_bayar.toUpperCase() : '-'}</td>
                <td>
                    <span class="status-badge ${
                        t.status === 'lunas' ? 'status-siap' :
                        t.status === 'menunggu_konfirmasi' ? 'status-diproses' : 'status-dibatalkan'
                    }">
                        ${t.status === 'lunas' ? 'Lunas' :
                          t.status === 'menunggu_konfirmasi' ? 'Menunggu Konfirmasi' : 'Belum Bayar'}
                    </span>
                </td>
                <td>
                    ${t.status === 'menunggu_konfirmasi' ? `
                        <button onclick="konfirmasiSewa(${t.id})"
                            style="padding:5px 12px;background:#dcfce7;color:#16a34a;
                            border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">
                            ✅ Konfirmasi
                        </button>
                    ` : '-'}
                </td>
            </tr>
        `).join('');
    } catch(e) { console.error(e); }
}

async function konfirmasiSewa(id) {
    if (!confirm('Konfirmasi pembayaran sewa ini?')) return;
    try {
        const res = await fetch(`${API}/sewa/${id}/konfirmasi`, { method: 'PUT' });
        if (res.ok) {
            showToast('✅ Pembayaran dikonfirmasi!', '#16a34a');
            loadSewa();
        }
    } catch(e) { showToast('❌ Gagal konfirmasi', '#dc2626'); }
}

async function generateTagihanBaru() {
    if (!confirm('Generate tagihan bulan ini untuk semua lapak?')) return;
    try {
        const res = await fetch(`${API}/sewa/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        const data = await res.json();
        if (res.ok) {
            showToast(`✅ ${data.message}`, '#16a34a');
            loadSewa();
        }
    } catch(e) { showToast('❌ Gagal generate tagihan', '#dc2626'); }
}

// Auto refresh dashboard tiap 30 detik
setInterval(() => {
    const dashboardActive = document.getElementById('page-dashboard').classList.contains('active');
    if (dashboardActive) loadDashboard();
}, 30000);

// ===== KELOLA OPSI MENU ADMIN =====
    let opsiAdminMenuId = null;

    async function kelolaOpsiAdmin(menuId, menuNama) {
        opsiAdminMenuId = menuId;
        document.getElementById('opsi-admin-menu-nama').textContent = `⚙️ Opsi — ${menuNama}`;
        document.getElementById('modal-opsi-admin').style.display = 'flex';
        await loadOpsiGrupAdmin();
    }

    function tutupModalOpsiAdmin() {
        document.getElementById('modal-opsi-admin').style.display = 'none';
        opsiAdminMenuId = null;
    }

    async function loadOpsiGrupAdmin() {
        try {
            const res = await fetch(`${API}/menu/${opsiAdminMenuId}/opsi`);
            const grups = await res.json();
            const container = document.getElementById('opsi-admin-grup-list');

            if (grups.length === 0) {
                container.innerHTML = `<div style="text-align:center;color:#aaa;padding:20px;font-size:13px">
                    Belum ada opsi. Tambah grup opsi di bawah!</div>`;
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
                        <button onclick="adminHapusGrup(${g.id})"
                            style="background:#fee2e2;color:#dc2626;border:none;border-radius:6px;
                            padding:4px 10px;cursor:pointer;font-size:12px">
                            🗑️ Hapus Grup
                        </button>
                    </div>

                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
                        ${g.pilihan.map(p => `
                            <div style="display:flex;align-items:center;gap:6px;
                                background:${p.stok === 0 ? '#fee2e2' : '#f5f5f0'};
                                border-radius:8px;padding:5px 10px">
                                <span style="font-size:13px">${p.nama}</span>
                                ${p.harga_tambahan > 0 ?
                                    `<span style="font-size:11px;color:#f59e0b;font-weight:600">
                                        +Rp ${Number(p.harga_tambahan).toLocaleString('id-ID')}
                                    </span>` : ''}
                                ${p.stok !== null ?
                                    `<span style="font-size:10px;color:${p.stok === 0 ? '#dc2626' : '#888'};font-weight:600">
                                        ${p.stok === 0 ? 'Habis' : `stok: ${p.stok}`}
                                    </span>` : ''}
                                <button onclick="adminHapusPilihan(${p.id})"
                                    style="background:none;border:none;color:#dc2626;
                                    cursor:pointer;font-size:12px;padding:0">✕</button>
                            </div>
                        `).join('')}
                    </div>

                    <div style="display:flex;flex-wrap:wrap;gap:6px">
                        <input type="text" id="admin-nama-pilihan-${g.id}"
                            placeholder="Nama pilihan"
                            style="flex:1;min-width:120px;padding:7px 10px;border:1px solid #e5e5e5;
                            border-radius:8px;font-size:12px;outline:none;font-family:inherit">
                        <input type="number" id="admin-harga-pilihan-${g.id}"
                            placeholder="Harga tambahan (0=gratis)"
                            style="width:150px;padding:7px 10px;border:1px solid #e5e5e5;
                            border-radius:8px;font-size:12px;outline:none;font-family:inherit">
                        <input type="number" id="admin-stok-pilihan-${g.id}"
                            placeholder="Stok (kosong=∞)"
                            style="width:120px;padding:7px 10px;border:1px solid #e5e5e5;
                            border-radius:8px;font-size:12px;outline:none;font-family:inherit">
                        <button onclick="adminTambahPilihan(${g.id})"
                            style="padding:7px 12px;background:#f59e0b;color:white;
                            border:none;border-radius:8px;cursor:pointer;font-size:12px;
                            font-weight:600;white-space:nowrap;font-family:inherit">
                            + Tambah
                        </button>
                    </div>
                </div>
            `).join('');
        } catch(e) { console.error(e); }
    }

    async function adminTambahGrup() {
        const nama = document.getElementById('admin-input-nama-grup').value.trim();
        const wajib = document.getElementById('admin-input-wajib').checked;
        const tipe = document.querySelector('input[name="admin-tipe-grup"]:checked').value;
        if (!nama) { showToast('⚠️ Nama grup wajib diisi!', '#d97706'); return; }

        try {
            const res = await fetch(`${API}/menu/${opsiAdminMenuId}/opsi/grup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nama, wajib, tipe })
            });
            if (res.ok) {
                document.getElementById('admin-input-nama-grup').value = '';
                document.getElementById('admin-input-wajib').checked = false;
                document.getElementById('admin-tipe-checkbox').checked = true;
                showToast('✅ Grup opsi ditambahkan!', '#16a34a');
                await loadOpsiGrupAdmin();
            }
        } catch(e) { showToast('❌ Gagal tambah grup', '#dc2626'); }
    }

    async function adminTambahPilihan(grupId) {
        const nama = document.getElementById(`admin-nama-pilihan-${grupId}`).value.trim();
        const harga = Number(document.getElementById(`admin-harga-pilihan-${grupId}`).value) || 0;
        const stokInput = document.getElementById(`admin-stok-pilihan-${grupId}`).value;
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
                await loadOpsiGrupAdmin();
            }
        } catch(e) { showToast('❌ Gagal tambah pilihan', '#dc2626'); }
    }

    async function adminHapusGrup(id) {
        if (!confirm('Hapus grup ini beserta semua pilihannya?')) return;
        try {
            const res = await fetch(`${API}/opsi/grup/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('✅ Grup dihapus!', '#16a34a');
                await loadOpsiGrupAdmin();
            }
        } catch(e) { showToast('❌ Gagal hapus grup', '#dc2626'); }
    }

    async function adminHapusPilihan(id) {
        try {
            const res = await fetch(`${API}/opsi/pilihan/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('✅ Pilihan dihapus!', '#16a34a');
                await loadOpsiGrupAdmin();
            }
        } catch(e) { showToast('❌ Gagal hapus pilihan', '#dc2626'); }
    }

    // ===== PENGATURAN =====
    async function loadPengaturan() {
        try {
            const [maksRes, lapakRes] = await Promise.all([
                fetch(`${API}/pengaturan/maks_lapak`),
                fetch(`${API}/lapak`)
            ]);
            const maks = await maksRes.json();
            const lapaks = await lapakRes.json();

            document.getElementById('input-maks-lapak').value = maks.nilai || 10;
            document.getElementById('total-lapak-skrg').textContent = lapaks.length;
        } catch(e) { console.error(e); }
    }

    async function simpanMaksLapak() {
        const nilai = document.getElementById('input-maks-lapak').value;
        if (!nilai || nilai < 1) {
            showToast('⚠️ Masukkan angka yang valid!', '#d97706');
            return;
        }
        try {
            const res = await fetch(`${API}/pengaturan/maks_lapak`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nilai: String(nilai) })
            });
            if (res.ok) {
                showToast(`✅ Maks lapak diset ke ${nilai}!`, '#16a34a');
            }
        } catch(e) { showToast('❌ Gagal simpan pengaturan', '#dc2626'); }
    }
    // Init
    loadDashboard();
