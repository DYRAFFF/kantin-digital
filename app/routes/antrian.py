from flask import Blueprint, jsonify, request, Response
from app.database import get_connection
from queue import Queue, Empty
import json
from datetime import datetime

antrian_bp = Blueprint('antrian', __name__)

# SSE subscribers untuk display antrian
antrian_subscribers = []

def broadcast_antrian(data):
    """Kirim update ke semua display antrian"""
    for q in antrian_subscribers:
        q.put(data)

def generate_nomor(conn):
    """Generate nomor antrian hari ini, reset tiap hari"""
    cursor = conn.cursor(dictionary=True)
    today = datetime.now().strftime('%Y-%m-%d')
    cursor.execute("""
        SELECT COUNT(*) as total FROM orders
        WHERE DATE(created_at) = %s AND nomor_antrian IS NOT NULL
    """, (today,))
    result = cursor.fetchone()
    cursor.close()
    nomor = result['total'] + 1
    return f"A-{nomor:03d}"

# POST /api/antrian/panggil/<nomor> - admin panggil nomor
@antrian_bp.route('/antrian/panggil/<nomor>', methods=['POST'])
def panggil_antrian(nomor):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Ambil nama pembeli dari orders langsung
        cursor.execute("""
            SELECT u.nama FROM orders o
            JOIN users u ON o.user_id = u.id
            WHERE o.nomor_antrian = %s AND DATE(o.created_at) = CURDATE()
            ORDER BY o.created_at DESC
            LIMIT 1
        """, (nomor,))
        row = cursor.fetchone()
        nama = row['nama'] if row else '-'

        # Simpan ke antrian_display
        cursor.execute("""
            INSERT INTO antrian_display (nomor_antrian, nama_pembeli, status)
            VALUES (%s, %s, 'dipanggil')
            ON DUPLICATE KEY UPDATE
            nama_pembeli=%s, status='dipanggil', created_at=NOW()
        """, (nomor, nama, nama))

        # Update status order jadi siap — HANYA untuk hari ini
        cursor.execute("""
            UPDATE orders SET status='siap' 
            WHERE nomor_antrian=%s AND DATE(created_at) = CURDATE()
        """, (nomor,))

        conn.commit()
        cursor.close()
        conn.close()

        # Broadcast ke display
        broadcast_antrian({
            'type': 'panggil',
            'nomor': nomor,
            'nama': nama
        })

        return jsonify({"message": f"Nomor {nomor} dipanggil"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/antrian/list - daftar antrian hari ini
@antrian_bp.route('/antrian/list', methods=['GET'])
def get_antrian():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        today = datetime.now().strftime('%Y-%m-%d')
        cursor.execute("""
            SELECT o.id, o.nomor_antrian, u.nama, o.total,
                   o.status, o.metode_bayar, o.created_at
            FROM orders o
            JOIN users u ON o.user_id = u.id
            WHERE DATE(o.created_at) = %s
              AND o.nomor_antrian IS NOT NULL
            ORDER BY o.nomor_antrian ASC
        """, (today,))
        antrian = cursor.fetchall()
        for a in antrian:
            if a['created_at']:
                a['created_at'] = str(a['created_at'])
        cursor.close()
        conn.close()
        return jsonify(antrian), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/antrian/display-stream - SSE untuk display antrian
@antrian_bp.route('/antrian/display-stream', methods=['GET'])
def display_stream():
    def stream():
        q = Queue()
        antrian_subscribers.append(q)
        try:
            yield "data: {\"type\": \"connected\"}\n\n"
            while True:
                try:
                    data = q.get(timeout=30)
                    yield f"data: {json.dumps(data)}\n\n"
                except Empty:
                    yield "data: {\"type\": \"ping\"}\n\n"
        finally:
            antrian_subscribers.remove(q)

    return Response(
        stream(),
        mimetype='text/event-stream',
        headers={'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no'}
    )

# GET /api/antrian/terakhir-dipanggil - nomor terakhir dipanggil
@antrian_bp.route('/antrian/terakhir-dipanggil', methods=['GET'])
def terakhir_dipanggil():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT nomor_antrian, nama_pembeli FROM antrian_display
            WHERE status='dipanggil'
            ORDER BY created_at DESC LIMIT 1
        """)
        row = cursor.fetchone()
        cursor.close()
        conn.close()
        return jsonify(row if row else {}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
    # DELETE /api/antrian/reset - reset antrian display (dipanggil otomatis)
@antrian_bp.route('/antrian/reset', methods=['DELETE'])
def reset_antrian():
    try:
        conn = get_connection()
        cursor = conn.cursor()
        # Hapus antrian display yang bukan hari ini
        cursor.execute("""
            DELETE FROM antrian_display 
            WHERE DATE(created_at) < CURDATE()
        """)
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Antrian direset"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500