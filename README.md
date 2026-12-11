<div align="center">

# 🍽️ Kantin Mahasiswa

**Sistem Pemesanan, Manajemen Lapak, dan Antrian Real-Time untuk Kantin Kampus**

[![Python](https://img.shields.io/badge/Python-3.x-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.1.3-000000?style=for-the-badge&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![MySQL](https://img.shields.io/badge/MySQL-Database-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![SSE](https://img.shields.io/badge/Real--Time-SSE-F59E0B?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)
[![HTML5](https://img.shields.io/badge/Frontend-HTML5%20%2F%20CSS3%20%2F%20JS-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/)

*Platform web full-stack berbasis Flask REST API & MySQL untuk digitalisasi kantin kampus: mulai dari pemesanan menu dengan kustomisasi opsi, pemanggilan antrian real-time, pengelolaan lapak tenant, hingga laporan keuangan Excel & PDF.*

</div>

---

## ✨ Tentang Project

**Kantin Mahasiswa** (`kantin-digital`) adalah aplikasi web terintegrasi yang menghubungkan **Mahasiswa**, **Penjual (Tenant Lapak)**, dan **Admin Kantin**, lengkap dengan **Display Antrian Real-Time** untuk layar TV/monitor di area kantin.

Aplikasi ini menggunakan arsitektur **Flask Blueprints** pada sisi backend, **MySQL** sebagai penyimpanan data relasional, serta **Server-Sent Events (SSE)** untuk mendorong pembaruan status pesanan dan panggilan antrian secara langsung tanpa reload halaman.

---

## 🚀 Fitur Utama

### 👨‍🎓 Mahasiswa (`app/mahasiswa.html`)
- **Jelajah Lapak & Menu:** Melihat daftar lapak kantin yang sedang buka, kategori menu, rating rata-rata, dan ketersediaan stok.
- **Opsi & Varian Menu:** Mendukung grup opsi (`radio` / `checkbox`), opsi wajib, harga tambahan, serta pengecekan stok per pilihan.
- **Keranjang & Checkout:** Pemesanan per lapak dengan catatan pesanan, pilihan metode pembayaran (`Cash` / `QRIS`), dan nomor antrian harian otomatis (`A-001`, dst.).
- **Notifikasi Real-Time (SSE):** Mendapat pembaruan langsung saat status pesanan berubah (`menunggu` → `diproses` → `siap` → `selesai` / `dibatalkan`).
- **Rating & Ulasan:** Memberikan rating bintang dan ulasan pada menu yang tersedia.
- **Manajemen Akun:** Ubah profil dan ganti password.

### 🧑‍🍳 Penjual / Tenant (`app/penjual.html` & `app/register-penjual.html`)
- **Registrasi via Kode Invite:** Pendaftaran akun penjual menggunakan kode invite unik dari admin sekaligus pembuatan lapak otomatis (dengan validasi batas maksimal lapak).
- **Kelola Lapak:** Mengubah nama lapak, deskripsi, status buka/tutup, dan upload foto lapak.
- **Kelola Menu & Opsi:** CRUD menu makanan/minuman, atur stok & ketersediaan, upload/hapus foto menu, serta konfigurasi grup opsi dan stok varian pilihan.
- **Manajemen Pesanan Harian:** Melihat pesanan masuk hari ini, memproses pesanan, dan memanggil nomor antrian langsung ke layar display.
- **Keuangan & Sewa Lapak:** Melihat ringkasan pendapatan penjualan serta membayar tagihan sewa lapak bulanan (`Cash` / `QRIS`).

### 🛡️ Admin Kantin (`app/admin.html`)
- **Dashboard Analitik:** Ringkasan statistik pesanan, pengguna, menu, pendapatan sewa, dan visualisasi grafik menggunakan **Chart.js**.
- **Kontrol Pesanan & Antrian:** Memantau semua pesanan, memperbarui status, dan memanggil nomor antrian.
- **Manajemen Menu, Opsi & Pengguna:** Mengelola daftar menu lintas lapak beserta foto dan opsinya, serta melihat daftar pengguna.
- **Manajemen Sewa Lapak:** Generate tagihan sewa bulanan otomatis untuk seluruh lapak dan mengonfirmasi pembayaran sewa dari penjual.
- **Kode Invite & Pengaturan:** Membuat/menghapus kode invite penjual dan mengatur batas maksimal lapak (`maks_lapak`).
- **Ekspor Laporan:** Unduh laporan kantin dalam format **Excel (`.xlsx`)** dan **PDF (`.pdf`)**.

### 📺 Display Antrian Real-Time (`app/display-antrian.html`)
- **Panggilan Antrian Live (SSE):** Menampilkan nomor antrian dan nama pembeli yang sedang dipanggil secara instan melalui `/api/antrian/display-stream`.
- **Notifikasi Suara:** Efek bunyi notifikasi otomatis menggunakan **Web Audio API** saat nomor antrian dipanggil.
- **Daftar Antrian Harian & Auto-Reset:** Menampilkan status antrian hari ini dan melakukan reset display antrian secara otomatis setiap tengah malam.

---

## 🛠️ Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| **Backend Framework** | Python, Flask `3.1.3`, Flask-CORS `6.0.5` |
| **Database** | MySQL (`mysql-connector-python` `9.7.0`) |
| **Real-Time Streaming** | Server-Sent Events (SSE) + `queue.Queue` |
| **Ekspor Dokumen** | `openpyxl` `3.1.5` (Excel), `reportlab` `4.5.1` (PDF) |
| **Media & Upload** | `Pillow` `12.2.0` (PNG, JPG, JPEG, WEBP — maks. 5 MB) |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Chart.js `4.4.1`, Web Audio API |

---

## 📁 Struktur Direktori

```text
kantin-digital/
├── .gitattributes                # Konfigurasi deteksi bahasa GitHub Linguist
├── .gitignore                    # Daftar file/folder yang diabaikan Git (venv, __pycache__, dll.)
├── requirements.txt              # Daftar dependensi Python project
├── run.py                        # Entry point server Flask (port 5000, threaded=True)
└── app/
    ├── __init__.py               # Inisialisasi Flask app, CORS, upload config & blueprints
    ├── database.py               # Konfigurasi koneksi MySQL (kantin_mahasiswa)
    ├── models/
    │   └── __init__.py
    ├── routes/
    │   ├── __init__.py
    │   ├── auth.py               # Login, register, profil, invite codes, pengaturan
    │   ├── lapak.py              # Manajemen lapak & pesanan per lapak
    │   ├── menu.py               # CRUD menu & kategori
    │   ├── opsi.py               # Grup opsi & pilihan varian menu
    │   ├── order.py              # Pembuatan order, status & SSE notifikasi user
    │   ├── antrian.py            # Generate nomor, panggil antrian & SSE display stream
    │   ├── rating.py             # Rating & ulasan menu
    │   ├── sewa.py               # Tagihan sewa lapak & ringkasan pendapatan
    │   ├── laporan.py            # Export laporan ke Excel (.xlsx) dan PDF (.pdf)
    │   └── upload.py             # Upload & serving foto menu dan lapak
    ├── static/
    │   ├── css/                  # Stylesheet halaman (login, mahasiswa, penjual, admin, display)
    │   ├── js/                   # Script JavaScript halaman & koneksi API/SSE
    │   └── uploads/              # Penyimpanan file gambar menu & lapak
    ├── login.html                # Halaman login & registrasi mahasiswa
    ├── register-penjual.html     # Halaman registrasi penjual dengan kode invite
    ├── mahasiswa.html            # Antarmuka pemesanan mahasiswa
    ├── penjual.html              # Dashboard penjual / tenant lapak
    ├── admin.html                # Dashboard admin kantin
    └── display-antrian.html      # Layar display panggilan antrian real-time
```

---

## ⚙️ Cara Menjalankan Project

### 1. Prasyarat
- **Python 3.10+**
- **MySQL Server** (misalnya via XAMPP / Laragon / MySQL Workbench)
- Ekstensi live server (misal **Live Server** di VS Code) atau HTTP server statis untuk membuka file HTML frontend

### 2. Clone Repository
```bash
git clone https://github.com/DYRAFFF/kantin-digital.git
cd kantin-digital
```

### 3. Buat Virtual Environment & Install Dependensi
**Windows (PowerShell / CMD):**
```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

**Linux / macOS:**
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 4. Konfigurasi Database MySQL
1. Jalankan service **MySQL** (misalnya melalui XAMPP).
2. Buat database bernama `kantin_mahasiswa` beserta tabel-tabel yang dibutuhkan (lihat bagian [Skema Tabel Database](#-skema-tabel-database)).
3. Sesuaikan kredensial koneksi pada [`app/database.py`](app/database.py) jika berbeda dari pengaturan default:
   ```python
   def get_connection():
       return mysql.connector.connect(
           host="localhost",
           user="root",
           password="",        # kosong kalau XAMPP default
           database="kantin_mahasiswa"
       )
   ```

### 5. Jalankan Server Backend
```bash
python run.py
```
Server Flask akan berjalan di `http://localhost:5000` dengan mode `threaded=True` agar koneksi SSE real-time berjalan lancar.

### 6. Buka Halaman Frontend
Semua halaman HTML berkomunikasi dengan API di `http://localhost:5000/api`. Jalankan folder `app/` menggunakan **Live Server** (atau web server lokal lainnya), lalu buka:
- **Login & Register Mahasiswa:** `app/login.html`
- **Register Penjual:** `app/register-penjual.html`
- **Halaman Mahasiswa:** `app/mahasiswa.html`
- **Dashboard Penjual:** `app/penjual.html`
- **Dashboard Admin:** `app/admin.html`
- **Layar Display Antrian:** `app/display-antrian.html`

---

## 🗄️ Skema Tabel Database

Database `kantin_mahasiswa` menggunakan tabel-tabel berikut:

- `users` — data akun (`mahasiswa`, `penjual`, `admin`)
- `lapak` — data lapak penjual dan status buka/tutup
- `kategori` — kategori menu
- `menu` — daftar menu, harga, stok, foto, dan relasi ke `lapak` & `kategori`
- `menu_opsi_grup` — grup opsi kustomisasi per menu (`radio` / `checkbox`, wajib/opsional)
- `menu_opsi_pilihan` — detail pilihan varian dalam grup opsi beserta harga tambahan & stok
- `orders` — data pesanan, metode bayar, status, total, dan nomor antrian
- `order_items` — item menu di setiap pesanan
- `order_item_opsi` — opsi pilihan yang dipilih pada tiap item pesanan
- `ratings` — rating bintang & ulasan pengguna untuk setiap menu
- `invite_codes` — kode invite registrasi penjual dari admin
- `tagihan_sewa` — tagihan sewa lapak bulanan beserta status konfirmasinya
- `antrian_display` — status nomor antrian terakhir yang dipanggil pada layar display
- `pengaturan` — konfigurasi sistem (seperti `maks_lapak`)

---

## 📡 Daftar API Endpoint

Semua endpoint diawali prefix `/api`.

<details>
<summary><strong>🔐 Auth, User, Invite Code & Pengaturan</strong></summary>

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `POST` | `/api/login` | Login user berdasarkan nama & password |
| `POST` | `/api/register` | Registrasi akun mahasiswa baru |
| `POST` | `/api/register-penjual` | Registrasi penjual dengan kode invite + buat lapak otomatis |
| `GET` | `/api/users` | Ambil semua data user (admin) |
| `GET` | `/api/users/<id>` | Ambil detail user berdasarkan ID |
| `PUT` | `/api/users/<id>/profil` | Update nama & email user |
| `PUT` | `/api/users/<id>/password` | Ganti password user |
| `POST` | `/api/invite-codes/verify` | Verifikasi validitas kode invite |
| `GET` | `/api/invite-codes` | Daftar seluruh kode invite (admin) |
| `POST` | `/api/invite-codes` | Buat kode invite baru (otomatis/kustom) |
| `DELETE` | `/api/invite-codes/<id>` | Hapus kode invite yang belum digunakan |
| `GET` | `/api/pengaturan/<kunci>` | Ambil nilai pengaturan sistem |
| `PUT` | `/api/pengaturan/<kunci>` | Simpan/perbarui pengaturan sistem |

</details>

<details>
<summary><strong>🏪 Lapak, Menu & Opsi Varian</strong></summary>

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/lapak` | Daftar seluruh lapak & jumlah menu tersedia |
| `GET` | `/api/lapak/<id>` | Detail informasi lapak |
| `GET` | `/api/lapak/<id>/menu` | Daftar menu pada lapak tertentu beserta rating |
| `GET` | `/api/penjual/lapak/<penjual_id>` | Ambil lapak milik penjual tertentu |
| `PUT` | `/api/lapak/<id>` | Update nama, deskripsi, dan status buka/tutup lapak |
| `GET` | `/api/lapak/<lapak_id>/pesanan` | Daftar pesanan masuk hari ini untuk lapak |
| `GET` | `/api/menu` | Ambil semua menu beserta kategori & rata-rata rating |
| `GET` | `/api/menu/<id>` | Ambil detail menu berdasarkan ID |
| `POST` | `/api/menu` | Tambah menu baru |
| `PUT` | `/api/menu/<id>` | Update data menu |
| `DELETE` | `/api/menu/<id>` | Hapus menu |
| `GET` | `/api/kategori` | Daftar kategori menu |
| `GET` | `/api/menu/<menu_id>/opsi` | Ambil semua grup & pilihan opsi suatu menu |
| `POST` | `/api/menu/<menu_id>/opsi/grup` | Tambah grup opsi menu |
| `POST` | `/api/opsi/grup/<grup_id>/pilihan` | Tambah pilihan varian ke dalam grup opsi |
| `PUT` | `/api/opsi/pilihan/<id>/stok` | Update stok pilihan varian |
| `DELETE` | `/api/opsi/grup/<id>` | Hapus grup opsi beserta pilihannya |
| `DELETE` | `/api/opsi/pilihan/<id>` | Hapus pilihan varian |

</details>

<details>
<summary><strong>🛒 Pesanan, Antrian Real-Time & Rating</strong></summary>

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `POST` | `/api/orders` | Buat pesanan baru, generate nomor antrian & kurangi stok |
| `GET` | `/api/orders` | Ambil semua pesanan (admin) |
| `GET` | `/api/orders/user/<user_id>` | Riwayat pesanan milik mahasiswa |
| `PUT` | `/api/orders/<id>/status` | Update status pesanan & kirim notifikasi SSE ke pembeli |
| `GET` | `/api/order-items` | Daftar seluruh item pesanan beserta opsi terpilih |
| `GET` | `/api/notif/<user_id>` | Stream SSE notifikasi status pesanan per user |
| `POST` | `/api/antrian/panggil/<nomor>` | Panggil nomor antrian & broadcast ke layar display |
| `GET` | `/api/antrian/list` | Daftar antrian hari ini |
| `GET` | `/api/antrian/display-stream` | Stream SSE untuk layar display antrian |
| `GET` | `/api/antrian/terakhir-dipanggil` | Ambil nomor antrian terakhir yang dipanggil |
| `DELETE` | `/api/antrian/reset` | Bersihkan data display antrian hari sebelumnya |
| `POST` | `/api/rating` | Simpan atau update rating & ulasan menu |
| `GET` | `/api/rating/menu/<menu_id>` | Daftar ulasan & rata-rata rating menu |
| `GET` | `/api/rating/user/<user_id>/menu/<menu_id>` | Cek rating user pada menu tertentu |

</details>

<details>
<summary><strong>💳 Sewa Lapak, Laporan & Upload Foto</strong></summary>

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/sewa/lapak/<lapak_id>` | Riwayat tagihan sewa milik lapak tertentu |
| `GET` | `/api/sewa/semua` | Semua tagihan sewa seluruh lapak (admin) |
| `POST` | `/api/sewa/<id>/bayar` | Ajukan pembayaran sewa lapak (`cash` / `qris`) |
| `PUT` | `/api/sewa/<id>/konfirmasi` | Konfirmasi pembayaran sewa menjadi `lunas` (admin) |
| `POST` | `/api/sewa/generate` | Generate tagihan sewa bulanan untuk seluruh lapak |
| `GET` | `/api/sewa/pendapatan-admin` | Ringkasan pendapatan sewa tahun berjalan (admin) |
| `GET` | `/api/sewa/pendapatan-penjual/<lapak_id>` | Ringkasan pendapatan penjualan selesai milik lapak |
| `GET` | `/api/laporan/excel` | Unduh laporan dalam format Excel (`.xlsx`) |
| `GET` | `/api/laporan/pdf` | Unduh laporan ringkasan keseluruhan dalam format PDF (`.pdf`) |
| `POST` | `/api/menu/<menu_id>/foto` | Upload foto menu (`png`, `jpg`, `jpeg`, `webp`) |
| `DELETE` | `/api/menu/<menu_id>/foto` | Hapus foto menu dari disk dan database |
| `POST` | `/api/lapak/<lapak_id>/foto` | Upload foto lapak |
| `GET` | `/api/foto/<nama_file>` | Ambil/tampilkan file gambar yang diupload |

</details>

---

## 🔒 Catatan Pengembangan

> **Catatan untuk pengembangan & produksi:**
> - File [`.gitignore`](.gitignore) sudah dikonfigurasi untuk mengabaikan `venv/`, `__pycache__/`, file `.env`, dan file sementara lainnya.
> - Kredensial database di [`app/database.py`](app/database.py) saat ini masih hardcoded untuk lingkungan lokal (`localhost`, user `root`). Untuk produksi, pertimbangkan penggunaan environment variables (`.env`) serta hashing password pada proses autentikasi.

---

<div align="center">
  Dibuat dengan ❤️ untuk digitalisasi layanan kantin kampus.
</div>

