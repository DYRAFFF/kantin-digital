from flask import Blueprint, jsonify, request
from app.database import get_connection

opsi_bp = Blueprint('opsi', __name__)

# GET /api/menu/<id>/opsi - ambil semua opsi menu
@opsi_bp.route('/menu/<int:menu_id>/opsi', methods=['GET'])
def get_opsi_menu(menu_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Ambil semua grup
        cursor.execute("""
            SELECT * FROM menu_opsi_grup WHERE menu_id = %s ORDER BY id
        """, (menu_id,))
        grups = cursor.fetchall()

        # Ambil pilihan per grup
        for g in grups:
            cursor.execute("""
                SELECT * FROM menu_opsi_pilihan WHERE grup_id = %s ORDER BY id
            """, (g['id'],))
            g['pilihan'] = cursor.fetchall()

        cursor.close()
        conn.close()
        return jsonify(grups), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# POST /api/menu/<id>/opsi/grup - tambah grup opsi
@opsi_bp.route('/menu/<int:menu_id>/opsi/grup', methods=['POST'])
def tambah_grup(menu_id):
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO menu_opsi_grup (menu_id, nama, wajib, tipe)
            VALUES (%s, %s, %s, %s)
        """, (menu_id, data['nama'], data.get('wajib', False), data.get('tipe', 'checkbox')))
        grup_id = cursor.lastrowid
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Grup opsi ditambahkan", "id": grup_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# POST /api/opsi/grup/<id>/pilihan - tambah pilihan ke grup
@opsi_bp.route('/opsi/grup/<int:grup_id>/pilihan', methods=['POST'])
def tambah_pilihan(grup_id):
    try:
        data = request.get_json()
        stok = data.get('stok')
        stok = int(stok) if stok not in (None, '', 0) else None
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO menu_opsi_pilihan (grup_id, nama, harga_tambahan, stok)
            VALUES (%s, %s, %s, %s)
        """, (grup_id, data['nama'], data.get('harga_tambahan', 0), stok))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Pilihan ditambahkan"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# DELETE /api/opsi/grup/<id> - hapus grup opsi
@opsi_bp.route('/opsi/grup/<int:id>', methods=['DELETE'])
def hapus_grup(id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Hapus order_item_opsi dulu lewat JOIN
        cursor.execute("""
            DELETE oio FROM order_item_opsi oio
            JOIN menu_opsi_pilihan mop ON oio.pilihan_id = mop.id
            WHERE mop.grup_id = %s
        """, (id,))

        # Hapus semua pilihan di grup
        cursor.execute("DELETE FROM menu_opsi_pilihan WHERE grup_id = %s", (id,))

        # Hapus grup
        cursor.execute("DELETE FROM menu_opsi_grup WHERE id = %s", (id,))

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Grup dihapus"}), 200
    except Exception as e:
        print(f"ERROR hapus_grup: {e}")
        return jsonify({"error": str(e)}), 500

# DELETE /api/opsi/pilihan/<id> - hapus pilihan
@opsi_bp.route('/opsi/pilihan/<int:id>', methods=['DELETE'])
def hapus_pilihan(id):
    try:
        conn = get_connection()
        cursor = conn.cursor()
        # Hapus order_item_opsi dulu biar tidak ada foreign key conflict
        cursor.execute("DELETE FROM order_item_opsi WHERE pilihan_id = %s", (id,))
        cursor.execute("DELETE FROM menu_opsi_pilihan WHERE id = %s", (id,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Pilihan dihapus"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
    # PUT /api/opsi/pilihan/<id>/stok - update stok pilihan
@opsi_bp.route('/opsi/pilihan/<int:id>/stok', methods=['PUT'])
def update_stok_pilihan(id):
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("UPDATE menu_opsi_pilihan SET stok=%s WHERE id=%s",
                      (data['stok'], id))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Stok diupdate"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500