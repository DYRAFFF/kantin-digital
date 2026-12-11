from flask import Blueprint, jsonify, request
from app.database import get_connection

rating_bp = Blueprint('rating', __name__)

# POST /api/rating - beri rating
@rating_bp.route('/rating', methods=['POST'])
def beri_rating():
    try:
        data = request.get_json()
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO ratings (user_id, menu_id, bintang, ulasan)
            VALUES (%s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE bintang=%s, ulasan=%s
        """, (
            data['user_id'], data['menu_id'],
            data['bintang'], data.get('ulasan', ''),
            data['bintang'], data.get('ulasan', '')
        ))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Rating berhasil disimpan"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/rating/menu/<id> - ambil rating sebuah menu
@rating_bp.route('/rating/menu/<int:menu_id>', methods=['GET'])
def get_rating_menu(menu_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT r.*, u.nama as nama_user
            FROM ratings r
            JOIN users u ON r.user_id = u.id
            WHERE r.menu_id = %s
            ORDER BY r.created_at DESC
        """, (menu_id,))
        ratings = cursor.fetchall()
        for r in ratings:
            if r['created_at']:
                r['created_at'] = str(r['created_at'])

        # Hitung rata-rata
        avg = 0
        if ratings:
            avg = sum(r['bintang'] for r in ratings) / len(ratings)

        cursor.close()
        conn.close()
        return jsonify({
            "ratings": ratings,
            "rata_rata": round(avg, 1),
            "total": len(ratings)
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/rating/user/<user_id>/menu/<menu_id> - cek sudah rating belum
@rating_bp.route('/rating/user/<int:user_id>/menu/<int:menu_id>', methods=['GET'])
def get_rating_user(user_id, menu_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT * FROM ratings
            WHERE user_id=%s AND menu_id=%s
        """, (user_id, menu_id))
        rating = cursor.fetchone()
        cursor.close()
        conn.close()
        return jsonify(rating if rating else {}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500