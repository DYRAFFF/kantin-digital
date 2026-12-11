const API = 'http://localhost:5000/api';
let kodeValid = '';

function showAlert(msg, tipe = 'error') {
    const el = document.getElementById('alert');
    el.textContent = msg;
    el.className = `alert alert-${tipe}`;
    el.style.display = 'block';
    setTimeout(() => el.style.display = 'none', 4000);
}

function setStep(n) {
    // Update step indicators
    for (let i = 1; i <= 3; i++) {
        const el = document.getElementById(`step-${i}`);
        el.className = 'step' + (i < n ? ' done' : i === n ? ' active' : '');
    }
    // Show form
    document.querySelectorAll('.form-step').forEach(f => f.classList.remove('active'));
    const formEl = document.getElementById(`form-step-${n}`);
    if (formEl) formEl.classList.add('active');
}

function kembaliStep(n) { setStep(n); }

async function lanjutStep2() {
    const kode = document.getElementById('input-kode').value.trim().toUpperCase();
    if (!kode) { showAlert('Masukkan kode invite dulu!'); return; }

    // Verifikasi kode ke backend
    try {
        const res = await fetch(`${API}/invite-codes/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kode })
        });
        const data = await res.json();
        if (!res.ok) {
            showAlert(data.error || 'Gagal mendaftar!');
            return;
        }
        if (res.ok) {
            kodeValid = kode;
            document.getElementById('kode-status').textContent = '';
            setStep(2);
        } else {
            showAlert(data.error || 'Kode tidak valid!');
        }
    } catch(e) {
        showAlert('Tidak bisa terhubung ke server!');
    }
}

function lanjutStep3() {
    const nama = document.getElementById('input-nama').value.trim();
    const pw = document.getElementById('input-password').value;
    const konfirm = document.getElementById('input-konfirm').value;

    if (!nama) { showAlert('Nama wajib diisi!'); return; }
    if (!pw) { showAlert('Password wajib diisi!'); return; }
    if (pw.length < 5) { showAlert('Password minimal 5 karakter!'); return; }
    if (pw !== konfirm) { showAlert('Password tidak cocok!'); return; }

    // Auto-fill nama lapak
    if (!document.getElementById('input-lapak').value) {
        document.getElementById('input-lapak').value = `Lapak ${nama}`;
    }
    setStep(3);
}

async function daftar() {
    const namaLapak = document.getElementById('input-lapak').value.trim();
    if (!namaLapak) { showAlert('Nama lapak wajib diisi!'); return; }

    try {
        const res = await fetch(`${API}/register-penjual`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nama: document.getElementById('input-nama').value.trim(),
                email: document.getElementById('input-email').value.trim(),
                password: document.getElementById('input-password').value,
                kode_invite: kodeValid,
                nama_lapak: namaLapak,
                deskripsi: document.getElementById('input-desc').value.trim()
            })
        });
        const data = await res.json();
        if (res.ok) {
            // Sembunyikan steps & form, tampilkan success
            document.querySelector('.steps').style.display = 'none';
            document.querySelectorAll('.form-step').forEach(f => f.style.display = 'none');
            document.getElementById('success-state').style.display = 'block';
        } else {
            showAlert(data.error || 'Gagal mendaftar!');
        }
    } catch(e) {
        showAlert('Tidak bisa terhubung ke server!');
    }
}
