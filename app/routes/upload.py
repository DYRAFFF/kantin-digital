from flask import Blueprint, jsonify, request, current_app, send_from_directory
from app.database import get_connection
import os
import uuid

upload_bp = Blueprint('upload', __name__)

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# POST /api/menu/<id>/foto - upload foto menu
@upload_bp.route('/menu/<int:menu_id>/foto', methods=['POST'])
def upload_foto(menu_id):
    try:
        if 'foto' not in request.files:
            return jsonify({"error": "Tidak ada file foto"}), 400

        file = request.files['foto']

        if file.filename == '':
            return jsonify({"error": "File kosong"}), 400

        if not allowed_file(file.filename):
            return jsonify({"error": "Format hanya PNG, JPG, JPEG, WEBP"}), 400

        # Generate nama file unik biar tidak tabrakan
        ext = file.filename.rsplit('.', 1)[1].lower()
        nama_file = f"menu_{menu_id}_{uuid.uuid4().hex[:8]}.{ext}"

        # Simpan file
        upload_folder = current_app.config['UPLOAD_FOLDER']
        os.makedirs(upload_folder, exist_ok=True)
        file.save(os.path.join(upload_folder, nama_file))

        # Update kolom foto di database
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("UPDATE menu SET foto=%s WHERE id=%s", (nama_file, menu_id))
        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            "message": "Foto berhasil diupload",
            "foto": nama_file,
            "url": f"/api/foto/{nama_file}"
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/foto/<nama_file> - ambil foto
@upload_bp.route('/foto/<nama_file>', methods=['GET'])
def get_foto(nama_file):
    upload_folder = current_app.config['UPLOAD_FOLDER']
    return send_from_directory(upload_folder, nama_file)

# DELETE /api/menu/<id>/foto - hapus foto menu
@upload_bp.route('/menu/<int:menu_id>/foto', methods=['DELETE'])
def hapus_foto(menu_id):
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT foto FROM menu WHERE id=%s", (menu_id,))
        menu = cursor.fetchone()

        if menu and menu['foto']:
            # Hapus file dari disk
            upload_folder = current_app.config['UPLOAD_FOLDER']
            path = os.path.join(upload_folder, menu['foto'])
            if os.path.exists(path):
                os.remove(path)

        # Kosongkan kolom foto
        cursor.execute("UPDATE menu SET foto=NULL WHERE id=%s", (menu_id,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"message": "Foto berhasil dihapus"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
    # POST /api/lapak/<id>/foto - upload foto lapak
@upload_bp.route('/lapak/<int:lapak_id>/foto', methods=['POST'])
def upload_foto_lapak(lapak_id):
    try:
        if 'foto' not in request.files:
            return jsonify({"error": "Tidak ada file foto"}), 400

        file = request.files['foto']
        if not allowed_file(file.filename):
            return jsonify({"error": "Format hanya PNG, JPG, JPEG, WEBP"}), 400

        ext = file.filename.rsplit('.', 1)[1].lower()
        nama_file = f"lapak_{lapak_id}_{uuid.uuid4().hex[:8]}.{ext}"

        upload_folder = current_app.config['UPLOAD_FOLDER']
        os.makedirs(upload_folder, exist_ok=True)
        file.save(os.path.join(upload_folder, nama_file))

        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("UPDATE lapak SET foto=%s WHERE id=%s", (nama_file, lapak_id))
        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            "message": "Foto lapak berhasil diupload",
            "foto": nama_file,
            "url": f"/api/foto/{nama_file}"
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500