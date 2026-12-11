from flask import Blueprint, jsonify, request
from app.database import get_connection
import json
import time
from queue import Queue, Empty

# Tempat penyimpanan "saluran" per user
subscribers = {}

def kirim_notif(user_id, data):
    """Kirim notifikasi ke user tertentu"""
    if user_id in subscribers:
        for q in subscribers[user_id]:
            q.put(data)

order_bp = Blueprint('order', __name__)

# POST /api/orders - buat pesanan baru
@order_bp.route('/orders', methods=['POST'])
def buat_order():
    try:
        data = request.get_json()
        user_id = data['user_id']
        items = data['items']
        total = data['total']
        catatan = data.get('catatan', '')
        metode_bayar = data.get('metode_bayar', 'cash')  # 'cash' atau 'qris'

        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Buat order
        # Generate nomor antrian
        from app.routes.antrian import generate_nomor
        nomor_antrian = generate_nomor(conn)

        # Buat order
        lapak_id = data.get('lapak_id')

        lapak_id = data.get('lapak_id')

        # Cek apakah lapak sedang buka
        cursor.execute("SELECT buka, nama_lapak FROM lapak WHERE id = %s", (lapak_id,))
        lapak = cursor.fetchone()
        if not lapak or not lapak['buka']:
            cursor.close()
            conn.close()
            return jsonify({"error": "Maaf, lapak sedang tutup!"}), 400
        
# Cek stok opsi pilihan
        for item in items:
            for opsi in item.get('opsi', []):
                cursor.execute("""
                    SELECT nama, stok FROM menu_opsi_pilihan WHERE id = %s
                """, (opsi['id'],))
                p = cursor.fetchone()
                if p and p['stok'] is not None and p['stok'] <= 0:
                    cursor.close()
                    conn.close()
                    return jsonify({
                        "error": f"Opsi '{p['nama']}' sudah habis!"
                    }), 400

        # Cek stok semua item sebelum proses order
        for item in items:
            cursor.execute("SELECT nama, stok FROM menu WHERE id = %s", (item['menu_id'],))
            menu = cursor.fetchone()
            if not menu:
                cursor.close()
                conn.close()
                return jsonify({"error": "Menu tidak ditemukan!"}), 400
            if menu['stok'] < item['jumlah']:
                cursor.close()
                conn.close()
                return jsonify({
                    "error": f"Stok {menu['nama']} tidak cukup! Tersisa {menu['stok']}, kamu pesan {item['jumlah']}"
                }), 400

        # Buat order
        cursor.execute("""
            INSERT INTO orders (user_id, lapak_id, total, catatan, status, metode_bayar, nomor_antrian)
            VALUES (%s, %s, %s, %s, 'menunggu', %s, %s)
        """, (user_id, lapak_id, total, catatan, metode_bayar, nomor_antrian))
        order_id = cursor.lastrowid

        # Simpan items & kurangi stok
        for item in items:
            cursor.execute("""
                INSERT INTO order_items (order_id, menu_id, jumlah, harga_satuan)
                VALUES (%s, %s, %s, %s)
            """, (order_id, item['menu_id'], item['jumlah'], item['harga_satuan']))
            order_item_id = cursor.lastrowid

            # Simpan opsi yang dipilih & kurangi stok opsi
            for opsi in item.get('opsi', []):
                cursor.execute("""
                    INSERT INTO order_item_opsi (order_item_id, pilihan_id, nama_opsi, harga_tambahan)
                    VALUES (%s, %s, %s, %s)
                """, (order_item_id, opsi['id'], opsi['nama'], opsi['harga_tambahan']))
                # Kurangi stok opsi kalau ada stoknya
                cursor.execute("""
                    UPDATE menu_opsi_pilihan
                    SET stok = stok - 1
                    WHERE id = %s AND stok IS NOT NULL AND stok > 0
                """, (opsi['id'],))

            cursor.execute("""
                UPDATE menu SET stok = stok - %s WHERE id = %s
            """, (item['jumlah'], item['menu_id']))

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({
            "message": "Pesanan berhasil dibuat",
            "order_id": order_id,
            "nomor_antrian": nomor_antrian
        }), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/orders/user/<id> - riwayat pesanan user
@order_bp.route('/orders/user/<int:user_id>', methods=['GET'])
def get_orders_by_user(user_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT * FROM orders WHERE user_id = %s ORDER BY created_at DESC
        """, (user_id,))
        orders = cursor.fetchall()
        # Convert datetime ke string
        for o in orders:
            if o['created_at']:
                o['created_at'] = str(o['created_at'])
        cursor.close()
        conn.close()
        return jsonify(orders), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/orders - semua pesanan (untuk admin)
@order_bp.route('/orders', methods=['GET'])
def get_all_orders():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT o.*, u.nama as nama_user 
            FROM orders o 
            JOIN users u ON o.user_id = u.id
            ORDER BY o.created_at DESC
        """)
        orders = cursor.fetchall()
        for o in orders:
            if o['created_at']:
                o['created_at'] = str(o['created_at'])
        cursor.close()
        conn.close()
        return jsonify(orders), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# PUT /api/orders/<id>/status - update status pesanan (admin)
@order_bp.route('/orders/<int:id>/status', methods=['PUT'])
def update_status(id):
    try:
        data = request.get_json()
        status_baru = data['status']

        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Ambil info order dulu (untuk tahu user_id-nya)
        cursor.execute("SELECT * FROM orders WHERE id = %s", (id,))
        order = cursor.fetchone()

        if not order:
            return jsonify({"error": "Order tidak ditemukan"}), 404

        # Update status
        cursor.execute("UPDATE orders SET status = %s WHERE id = %s", (status_baru, id))
        conn.commit()
        cursor.close()
        conn.close()

        # Kirim notifikasi realtime ke mahasiswa
        pesan_status = {
            'menunggu': 'sedang menunggu konfirmasi',
            'diproses': 'sedang diproses oleh kantin 👨‍🍳',
            'siap': 'sudah siap diambil! 🎉',
            'selesai': 'telah selesai ✅',
            'dibatalkan': 'dibatalkan ❌'
        }
        kirim_notif(order['user_id'], {
            'type': 'status_update',
            'order_id': id,
            'status': status_baru,
            'pesan': f"Pesanan #{id} {pesan_status.get(status_baru, status_baru)}"
        })

        return jsonify({"message": "Status diupdate"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
# GET /api/order-items - semua item pesanan (untuk chart)
@order_bp.route('/order-items', methods=['GET'])
def get_order_items():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT oi.*,
                GROUP_CONCAT(oio.nama_opsi ORDER BY oio.id SEPARATOR ', ') as opsi_label
            FROM order_items oi
            LEFT JOIN order_item_opsi oio ON oi.id = oio.order_item_id
            GROUP BY oi.id
        """)
        items = cursor.fetchall()
        cursor.close()
        conn.close()
        return jsonify(items), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
# GET /api/notif/<user_id> - SSE stream notifikasi
@order_bp.route('/notif/<int:user_id>', methods=['GET'])
def notif_stream(user_id):
    from flask import Response, stream_with_context

    def stream():
        q = Queue()
        # Daftarkan user ke subscribers
        if user_id not in subscribers:
            subscribers[user_id] = []
        subscribers[user_id].append(q)

        try:
            # Kirim ping awal biar koneksi tidak langsung putus
            yield "data: {\"type\": \"connected\"}\n\n"
            while True:
                try:
                    # Tunggu notifikasi max 30 detik
                    data = q.get(timeout=30)
                    yield f"data: {json.dumps(data)}\n\n"
                except Empty:
                    # Kirim heartbeat biar koneksi tetap hidup
                    yield "data: {\"type\": \"ping\"}\n\n"
        finally:
            # Hapus dari subscribers kalau koneksi putus
            subscribers[user_id].remove(q)
            if not subscribers[user_id]:
                del subscribers[user_id]

    return Response(
        stream_with_context(stream()),
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'X-Accel-Buffering': 'no'
        }
    )