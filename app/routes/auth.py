from flask import Blueprint, jsonify, request
from app.database import get_connection

auth_bp = Blueprint('auth', __name__)

# POST /api/login
@auth_bp.route('/login', methods=['POST'])
def login():
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')

        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT id, nama, email, role
            FROM users WHERE nama=%s AND password=%s
        """, (username, password))
        user = cursor.fetchone()
        cursor.close()
        conn.close()

        if not user:
            return jsonify({"error": "Nama atau password salah"}), 401

        return jsonify({
            "message": "Login berhasil",
            "user": user
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# POST /api/register
@auth_bp.route('/register', methods=['POST'])
def register():
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        # Cek nama sudah terdaftar belum
        cursor.execute("SELECT id FROM users WHERE nama = %s", (data['nama'],))
        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({"error": "Nama sudah terdaftar, gunakan nama lain!"}), 400

        # Cek email sudah terdaftar belum (kalau diisi)
        email = data.get('email', '')
        if email:
            cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
            if cursor.fetchone():
                cursor.close()
                conn.close()
                return jsonify({"error": "Email sudah terdaftar, gunakan email lain!"}), 400

        cursor.execute("""
            INSERT INTO users (nama, email, password, role)
            VALUES (%s, %s, %s, 'mahasiswa')
        """, (data['nama'], email, data['password']))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Registrasi berhasil"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/users/<id> - ambil data user
@auth_bp.route('/users/<int:id>', methods=['GET'])
def get_user(id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT id, nama, email, role, saldo, created_at 
            FROM users WHERE id=%s
        """, (id,))
        user = cursor.fetchone()
        cursor.close()
        conn.close()
        if not user:
            return jsonify({"error": "User tidak ditemukan"}), 404
        return jsonify(user), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
# GET /api/users - semua user (untuk admin)
@auth_bp.route('/users', methods=['GET'])
def get_all_users():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, nama, email, role FROM users ORDER BY id")
        users = cursor.fetchall()
        cursor.close()
        conn.close()
        return jsonify(users), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
    # PUT /api/users/<id>/profil - update profil
@auth_bp.route('/users/<int:id>/profil', methods=['PUT'])
def update_profil(id):
    try:
        data = request.get_json()
        nama = data.get('nama')
        email = data.get('email', '')

        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Cek nama sudah dipakai user lain
        cursor.execute("SELECT id FROM users WHERE nama=%s AND id != %s", (nama, id))
        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({"error": "Nama sudah dipakai user lain!"}), 400

        # Cek email sudah dipakai user lain
        if email:
            cursor.execute("SELECT id FROM users WHERE email=%s AND id != %s", (email, id))
            if cursor.fetchone():
                cursor.close()
                conn.close()
                return jsonify({"error": "Email sudah dipakai user lain!"}), 400

        cursor.execute("""
            UPDATE users SET nama=%s, email=%s WHERE id=%s
        """, (nama, email, id))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Profil berhasil diupdate"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# PUT /api/users/<id>/password - ganti password
@auth_bp.route('/users/<int:id>/password', methods=['PUT'])
def ganti_password(id):
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Cek password lama
        cursor.execute("SELECT password FROM users WHERE id=%s", (id,))
        user = cursor.fetchone()

        if not user or user['password'] != data['password_lama']:
            cursor.close()
            conn.close()
            return jsonify({"error": "Password lama salah!"}), 400

        cursor.execute("UPDATE users SET password=%s WHERE id=%s",
                      (data['password_baru'], id))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Password berhasil diganti"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
# POST /api/invite-codes/verify - verifikasi kode invite
@auth_bp.route('/invite-codes/verify', methods=['POST'])
def verify_invite():
    try:
        data = request.get_json()
        kode = data.get('kode', '').upper().strip()
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT * FROM invite_codes
            WHERE kode=%s AND digunakan=FALSE
        """, (kode,))
        invite = cursor.fetchone()
        cursor.close()
        conn.close()
        if not invite:
            return jsonify({"error": "Kode tidak valid atau sudah digunakan!"}), 400
        return jsonify({"message": "Kode valid!", "kode": kode}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

    # POST /api/register-penjual - register dengan kode invite
@auth_bp.route('/register-penjual', methods=['POST'])
def register_penjual():
    conn = None
    try:
        data = request.get_json()
        nama = data.get('nama')
        password = data.get('password')
        kode = data.get('kode_invite', '').upper().strip()
        nama_lapak = data.get('nama_lapak', f"Lapak {nama}")
        deskripsi = data.get('deskripsi', '')

        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Cek kode invite valid & belum dipakai
        cursor.execute("""
            SELECT * FROM invite_codes
            WHERE kode=%s AND digunakan=FALSE
        """, (kode,))
        invite = cursor.fetchone()

        if not invite:
            cursor.close()
            conn.close()
            return jsonify({"error": "Kode invite tidak valid atau sudah digunakan!"}), 400
        
        # Cek maksimal lapak
        cursor.execute("SELECT nilai FROM pengaturan WHERE kunci='maks_lapak'")
        setting = cursor.fetchone()
        if setting:
            maks = int(setting['nilai'])
            cursor.execute("SELECT COUNT(*) as total FROM lapak")
            total = cursor.fetchone()
            if total['total'] >= maks:
                cursor.close()
                conn.close()
                return jsonify({"error": f"Maaf, kapasitas lapak sudah penuh! Maksimal {maks} lapak."}), 400

        # Cek nama sudah ada belum
        cursor.execute("SELECT id FROM users WHERE nama=%s", (nama,))
        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({"error": "Nama sudah terdaftar, gunakan nama lain!"}), 400

        # Cek email sudah ada belum
        email = data.get('email', '')
        if email:
            cursor.execute("SELECT id FROM users WHERE email=%s", (email,))
            if cursor.fetchone():
                cursor.close()
                conn.close()
                return jsonify({"error": "Email sudah terdaftar, gunakan email lain!"}), 400

        # Buat akun penjual
        cursor.execute("""
            INSERT INTO users (nama, email, password, role)
            VALUES (%s, %s, %s, 'penjual')
        """, (nama, email, password))
        user_id = cursor.lastrowid

        # Buat lapak otomatis
        cursor.execute("""
            INSERT INTO lapak (penjual_id, nama_lapak, deskripsi, buka)
            VALUES (%s, %s, %s, TRUE)
        """, (user_id, nama_lapak, deskripsi))

        # Tandai kode sudah dipakai
        cursor.execute("""
            UPDATE invite_codes SET digunakan=TRUE, digunakan_oleh=%s
            WHERE kode=%s
        """, (user_id, kode))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({"message": "Registrasi penjual berhasil! Silakan login."}), 201

    except Exception as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"error": str(e)}), 500

# GET /api/invite-codes - lihat semua kode invite (admin)
@auth_bp.route('/invite-codes', methods=['GET'])
def get_invite_codes():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT ic.*, u.nama as nama_penjual
            FROM invite_codes ic
            LEFT JOIN users u ON ic.digunakan_oleh = u.id
            ORDER BY ic.id DESC
        """)
        codes = cursor.fetchall()
        for c in codes:
            if c['created_at']:
                c['created_at'] = str(c['created_at'])
        cursor.close()
        conn.close()
        return jsonify(codes), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# POST /api/invite-codes - buat kode invite baru (admin)
@auth_bp.route('/invite-codes', methods=['POST'])
def buat_invite_code():
    try:
        data = request.get_json()
        kode = data.get('kode', '').upper().strip()
        if not kode:
            import random, string
            kode = 'KANTIN-' + ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))

        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("INSERT INTO invite_codes (kode) VALUES (%s)", (kode,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Kode berhasil dibuat", "kode": kode}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# DELETE /api/invite-codes/<id> - hapus kode invite
@auth_bp.route('/invite-codes/<int:id>', methods=['DELETE'])
def hapus_invite_code(id):
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM invite_codes WHERE id=%s AND digunakan=FALSE", (id,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Kode dihapus"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
# GET /api/pengaturan/<kunci>
@auth_bp.route('/pengaturan/<kunci>', methods=['GET'])
def get_pengaturan(kunci):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT nilai FROM pengaturan WHERE kunci=%s", (kunci,))
        row = cursor.fetchone()
        cursor.close()
        conn.close()
        return jsonify({"nilai": row['nilai'] if row else None}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# PUT /api/pengaturan/<kunci>
@auth_bp.route('/pengaturan/<kunci>', methods=['PUT'])
def update_pengaturan(kunci):
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO pengaturan (kunci, nilai) VALUES (%s, %s)
            ON DUPLICATE KEY UPDATE nilai=%s
        """, (kunci, data['nilai'], data['nilai']))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Pengaturan disimpan"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500