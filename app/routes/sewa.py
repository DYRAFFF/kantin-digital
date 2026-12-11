from flask import Blueprint, jsonify, request
from app.database import get_connection
from datetime import datetime

sewa_bp = Blueprint('sewa', __name__)

# GET /api/sewa/lapak/<lapak_id> - tagihan sewa lapak
@sewa_bp.route('/sewa/lapak/<int:lapak_id>', methods=['GET'])
def get_tagihan_lapak(lapak_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT ts.*, l.nama_lapak
            FROM tagihan_sewa ts
            JOIN lapak l ON ts.lapak_id = l.id
            WHERE ts.lapak_id = %s
            ORDER BY ts.tahun DESC, ts.bulan DESC
        """, (lapak_id,))
        tagihan = cursor.fetchall()
        for t in tagihan:
            if t['tanggal_bayar']: t['tanggal_bayar'] = str(t['tanggal_bayar'])
            if t['dikonfirmasi_at']: t['dikonfirmasi_at'] = str(t['dikonfirmasi_at'])
            if t['created_at']: t['created_at'] = str(t['created_at'])
        cursor.close()
        conn.close()
        return jsonify(tagihan), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/sewa/semua - semua tagihan (admin)
@sewa_bp.route('/sewa/semua', methods=['GET'])
def get_semua_tagihan():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT ts.*, l.nama_lapak, u.nama as nama_penjual
            FROM tagihan_sewa ts
            JOIN lapak l ON ts.lapak_id = l.id
            JOIN users u ON l.penjual_id = u.id
            ORDER BY ts.tahun DESC, ts.bulan DESC, ts.status
        """)
        tagihan = cursor.fetchall()
        for t in tagihan:
            if t['tanggal_bayar']: t['tanggal_bayar'] = str(t['tanggal_bayar'])
            if t['dikonfirmasi_at']: t['dikonfirmasi_at'] = str(t['dikonfirmasi_at'])
            if t['created_at']: t['created_at'] = str(t['created_at'])
        cursor.close()
        conn.close()
        return jsonify(tagihan), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# POST /api/sewa/<id>/bayar - penjual bayar tagihan
@sewa_bp.route('/sewa/<int:id>/bayar', methods=['POST'])
def bayar_tagihan(id):
    try:
        data = request.get_json()
        metode = data.get('metode_bayar', 'cash')
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE tagihan_sewa
            SET status='menunggu_konfirmasi',
                metode_bayar=%s,
                tanggal_bayar=NOW()
            WHERE id=%s AND status='belum_bayar'
        """, (metode, id))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Pembayaran berhasil dikirim, menunggu konfirmasi admin"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# PUT /api/sewa/<id>/konfirmasi - admin konfirmasi pembayaran
@sewa_bp.route('/sewa/<int:id>/konfirmasi', methods=['PUT'])
def konfirmasi_tagihan(id):
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE tagihan_sewa
            SET status='lunas', dikonfirmasi_at=NOW()
            WHERE id=%s
        """, (id,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Pembayaran dikonfirmasi"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# POST /api/sewa/generate - generate tagihan bulan baru
@sewa_bp.route('/sewa/generate', methods=['POST'])
def generate_tagihan():
    try:
        data = request.get_json()
        bulan = data.get('bulan', datetime.now().month)
        tahun = data.get('tahun', datetime.now().year)
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT IGNORE INTO tagihan_sewa (lapak_id, bulan, tahun, jumlah, status)
            SELECT id, %s, %s, 300000, 'belum_bayar' FROM lapak
        """, (bulan, tahun))
        conn.commit()
        jumlah = cursor.rowcount
        cursor.close()
        conn.close()
        return jsonify({"message": f"{jumlah} tagihan berhasil dibuat"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/sewa/pendapatan-admin - total pendapatan admin dari sewa
@sewa_bp.route('/sewa/pendapatan-admin', methods=['GET'])
def pendapatan_admin():
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT
                SUM(jumlah) as total_pendapatan,
                COUNT(*) as total_tagihan,
                SUM(CASE WHEN status='lunas' THEN jumlah ELSE 0 END) as sudah_dibayar,
                SUM(CASE WHEN status='belum_bayar' THEN jumlah ELSE 0 END) as belum_dibayar,
                SUM(CASE WHEN status='menunggu_konfirmasi' THEN jumlah ELSE 0 END) as menunggu
            FROM tagihan_sewa
            WHERE tahun = YEAR(NOW())
        """)
        result = cursor.fetchone()
        cursor.close()
        conn.close()
        return jsonify(result), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/sewa/pendapatan-penjual/<lapak_id> - pendapatan penjual dari jualan
@sewa_bp.route('/sewa/pendapatan-penjual/<int:lapak_id>', methods=['GET'])
def pendapatan_penjual(lapak_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        # Total pendapatan dari pesanan selesai
        cursor.execute("""
            SELECT
                SUM(o.total) as total_pendapatan,
                COUNT(o.id) as total_order,
                SUM(CASE WHEN MONTH(o.created_at)=MONTH(NOW()) AND YEAR(o.created_at)=YEAR(NOW())
                    THEN o.total ELSE 0 END) as pendapatan_bulan_ini,
                COUNT(CASE WHEN MONTH(o.created_at)=MONTH(NOW()) AND YEAR(o.created_at)=YEAR(NOW())
                    THEN 1 END) as order_bulan_ini
            FROM orders o
            WHERE o.lapak_id = %s AND o.status = 'selesai'
        """, (lapak_id,))
        result = cursor.fetchone()
        cursor.close()
        conn.close()
        return jsonify(result), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500