from flask import Blueprint, jsonify, request
from app.database import get_connection

lapak_bp = Blueprint('lapak', __name__)

# GET /api/lapak - semua lapak yang buka
@lapak_bp.route('/lapak', methods=['GET'])
def get_all_lapak():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT l.*, u.nama as nama_penjual,
                COUNT(m.id) as total_menu
            FROM lapak l
            JOIN users u ON l.penjual_id = u.id
            LEFT JOIN menu m ON l.id = m.lapak_id AND m.tersedia = 1
            GROUP BY l.id
            ORDER BY l.id
        """)
        lapak = cursor.fetchall()
        cursor.close()
        conn.close()
        return jsonify(lapak), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/lapak/<id> - detail lapak
@lapak_bp.route('/lapak/<int:id>', methods=['GET'])
def get_lapak(id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT l.*, u.nama as nama_penjual
            FROM lapak l JOIN users u ON l.penjual_id = u.id
            WHERE l.id = %s
        """, (id,))
        lapak = cursor.fetchone()
        cursor.close()
        conn.close()
        if not lapak:
            return jsonify({"error": "Lapak tidak ditemukan"}), 404
        return jsonify(lapak), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/lapak/<id>/menu - menu dari lapak tertentu
@lapak_bp.route('/lapak/<int:id>/menu', methods=['GET'])
def get_menu_lapak(id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT m.*, k.nama as kategori_nama,
                ROUND(AVG(r.bintang), 1) as avg_rating,
                COUNT(r.id) as total_rating
            FROM menu m
            LEFT JOIN kategori k ON m.kategori_id = k.id
            LEFT JOIN ratings r ON m.id = r.menu_id
            WHERE m.lapak_id = %s
            GROUP BY m.id
            ORDER BY m.id
        """, (id,))
        menus = cursor.fetchall()
        cursor.close()
        conn.close()
        return jsonify(menus), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/penjual/lapak - lapak milik penjual yang login
@lapak_bp.route('/penjual/lapak/<int:penjual_id>', methods=['GET'])
def get_lapak_penjual(penjual_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM lapak WHERE penjual_id = %s", (penjual_id,))
        lapak = cursor.fetchone()
        cursor.close()
        conn.close()
        return jsonify(lapak if lapak else {}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# PUT /api/lapak/<id> - update info lapak
@lapak_bp.route('/lapak/<int:id>', methods=['PUT'])
def update_lapak(id):
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE lapak SET nama_lapak=%s, deskripsi=%s, buka=%s WHERE id=%s
        """, (data['nama_lapak'], data.get('deskripsi',''), data.get('buka', True), id))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Lapak diupdate"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/lapak/<id>/pesanan - pesanan masuk ke lapak ini
@lapak_bp.route('/lapak/<int:lapak_id>/pesanan', methods=['GET'])
def get_pesanan_lapak(lapak_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT o.*, u.nama as nama_user
            FROM orders o
            JOIN users u ON o.user_id = u.id
            WHERE o.lapak_id = %s
            AND DATE(o.created_at) = CURDATE()
            ORDER BY o.created_at DESC
        """, (lapak_id,))
        orders = cursor.fetchall()
        for o in orders:
            if o['created_at']:
                o['created_at'] = str(o['created_at'])
        cursor.close()
        conn.close()
        return jsonify(orders), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500