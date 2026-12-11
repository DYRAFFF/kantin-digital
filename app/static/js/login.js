const API = 'http://localhost:5000/api';

function switchTab(tab, event) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.form-section').forEach(f => f.classList.remove('active'));
    document.querySelector(`#form-${tab}`).classList.add('active');
    if (event) event.target.classList.add('active');
    hideMessages();
}

function showError(msg) {
    const el = document.getElementById('error-msg');
    el.textContent = msg;
    el.style.display = 'block';
    document.getElementById('success-msg').style.display = 'none';
}

function showSuccess(msg) {
    const el = document.getElementById('success-msg');
    el.textContent = msg;
    el.style.display = 'block';
    document.getElementById('error-msg').style.display = 'none';
}

function hideMessages() {
    document.getElementById('error-msg').style.display = 'none';
    document.getElementById('success-msg').style.display = 'none';
}

async function login() {
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    if (!username || !password) {
        showError('Nama dan password wajib diisi!');
        return;
    }

    try {
        const res = await fetch(`${API}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.setItem('user', JSON.stringify(data.user));
            if (data.user.role === 'admin') {
                window.location.href = 'admin.html';
            } else if (data.user.role === 'penjual') {
                window.location.href = 'penjual.html';
            } else {
                window.location.href = 'mahasiswa.html';
            }
        } else {
            showError(data.error || 'Login gagal!');
        }
    } catch (err) {
        showError('Tidak bisa terhubung ke server!');
    }
}

async function register() {
    const nama = document.getElementById('reg-nama').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    if (!nama || !password) {
        showError('Nama dan password wajib diisi!');
        return;
    }

    try {
        const res = await fetch(`${API}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nama, email, password })
        });
        const data = await res.json();

        if (res.ok) {
            showSuccess('Registrasi berhasil! Silakan login.');
            switchTab('login', null);
        } else {
            showError(data.error || 'Registrasi gagal!');
        }
    } catch (err) {
        showError('Tidak bisa terhubung ke server!');
    }
}
