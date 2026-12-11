from flask import Flask, app
from flask_cors import CORS
import os

def create_app():
    app = Flask(__name__)
    CORS(app)
    
    app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(__file__), 'static', 'uploads')
    app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024

    from app.routes.menu import menu_bp
    from app.routes.auth import auth_bp
    from app.routes.order import order_bp
    from app.routes.rating import rating_bp
    from app.routes.upload import upload_bp
    from app.routes.laporan import laporan_bp
    from app.routes.antrian import antrian_bp
    from app.routes.lapak import lapak_bp
    from app.routes.sewa import sewa_bp
    from app.routes.opsi import opsi_bp
    
    app.register_blueprint(opsi_bp, url_prefix='/api')
    app.register_blueprint(sewa_bp, url_prefix='/api')
    app.register_blueprint(menu_bp, url_prefix='/api')
    app.register_blueprint(auth_bp, url_prefix='/api')
    app.register_blueprint(order_bp, url_prefix='/api')
    app.register_blueprint(rating_bp, url_prefix='/api')
    app.register_blueprint(upload_bp, url_prefix='/api')
    app.register_blueprint(laporan_bp, url_prefix='/api')
    app.register_blueprint(antrian_bp, url_prefix='/api')
    app.register_blueprint(lapak_bp, url_prefix='/api')

    return app