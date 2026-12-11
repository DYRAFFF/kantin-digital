from flask import Blueprint, jsonify, request
from app.database import get_connection

menu_bp = Blueprint('menu', __name__)

# GET /api/menu - ambil semua menu
@menu_bp.route('/menu', methods=['GET'])
def get_all_menu():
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
            GROUP BY m.id
            ORDER BY m.id
        """)
        menus = cursor.fetchall()
        cursor.close()
        conn.close()
        return jsonify(menus), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/menu/<id> - ambil menu by id
@menu_bp.route('/menu/<int:id>', methods=['GET'])
def get_menu_by_id(id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT m.*, k.nama as kategori_nama 
            FROM menu m 
            LEFT JOIN kategori k ON m.kategori_id = k.id
            WHERE m.id = %s
        """, (id,))
        menu = cursor.fetchone()
        cursor.close()
        conn.close()
        if not menu:
            return jsonify({"error": "Menu tidak ditemukan"}), 404
        return jsonify(menu), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# POST /api/menu - tambah menu baru
@menu_bp.route('/menu', methods=['POST'])
def tambah_menu():
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO menu (lapak_id, nama, deskripsi, harga, kategori_id, stok, tersedia)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (
            data.get('lapak_id'),
            data['nama'], data.get('deskripsi', ''),
            data['harga'], data['kategori_id'],
            data.get('stok', 0), data.get('tersedia', True)
        ))
        new_id = cursor.lastrowid
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Menu berhasil ditambahkan", "id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# PUT /api/menu/<id> - update menu
@menu_bp.route('/menu/<int:id>', methods=['PUT'])
def update_menu(id):
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE menu SET nama=%s, deskripsi=%s, harga=%s,
            kategori_id=%s, stok=%s, tersedia=%s WHERE id=%s
        """, (
            data['nama'], data.get('deskripsi', ''),
            data['harga'], data['kategori_id'],
            data.get('stok', 0), data.get('tersedia', True), id
        ))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Menu berhasil diupdate"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# DELETE /api/menu/<id> - hapus menu
@menu_bp.route('/menu/<int:id>', methods=['DELETE'])
def hapus_menu(id):
    try:
        conn = get_connection()
        cursor = conn.cursor()

        # Hapus order_items yang pakai menu ini dulu
        cursor.execute("DELETE FROM order_items WHERE menu_id = %s", (id,))

        # Hapus ratings menu ini
        cursor.execute("DELETE FROM ratings WHERE menu_id = %s", (id,))

        # Baru hapus menu
        cursor.execute("DELETE FROM menu WHERE id = %s", (id,))

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Menu berhasil dihapus"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
# GET /api/kategori - ambil semua kategori
@menu_bp.route('/kategori', methods=['GET'])
def get_kategori():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM kategori ORDER BY id")
        kategori = cursor.fetchall()
        cursor.close()
        conn.close()
        return jsonify(kategori), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500