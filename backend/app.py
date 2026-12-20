
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from config import Config
from models import db, Role
from seed_data import seed_database
import os

# Import blueprints
from routes.auth import auth_bp
from routes.products import products_bp
from routes.suppliers import suppliers_bp
from routes.inventory import inventory_bp
from routes.sales import sales_bp
from routes.procurement import procurement_bp
from routes.predictions import predictions_bp
from routes.alerts import alerts_bp
from routes.dashboard import dashboard_bp
from routes.audit import audit_bp

def create_app(config_class=Config):
    app = Flask(__name__, static_folder='../frontend', static_url_path='/')
    app.config.from_object(config_class)

    CORS(app, resources={r"/api/*": {"origins": app.config['CORS_ORIGINS']}})
    
    db.init_app(app)

    # Register blueprints
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(products_bp, url_prefix='/api/products')
    app.register_blueprint(suppliers_bp, url_prefix='/api/suppliers')
    app.register_blueprint(inventory_bp, url_prefix='/api/inventory')
    app.register_blueprint(sales_bp, url_prefix='/api/sales')
    app.register_blueprint(procurement_bp, url_prefix='/api/procurement')
    app.register_blueprint(predictions_bp, url_prefix='/api/predictions')
    app.register_blueprint(alerts_bp, url_prefix='/api/alerts')
    app.register_blueprint(dashboard_bp, url_prefix='/api/dashboard')
    app.register_blueprint(audit_bp, url_prefix='/api/audit')

    @app.before_request
    def initialize_database():
        app.before_request_funcs[None].remove(initialize_database)
        db.create_all()
        if not Role.query.first():
            seed_database(app)

    @app.route('/api/health')
    def health_check():
        return jsonify({"status": "healthy"}), 200

    @app.route('/')
    def serve():
        return send_from_directory(app.static_folder, 'index.html')

    # Error handlers
    @app.errorhandler(400)
    def bad_request(error):
        return jsonify({"error": "Bad Request", "message": str(error)}), 400

    @app.errorhandler(401)
    def unauthorized(error):
        return jsonify({"error": "Unauthorized", "message": str(error)}), 401

    @app.errorhandler(403)
    def forbidden(error):
        return jsonify({"error": "Forbidden", "message": str(error)}), 403

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"error": "Not Found", "message": str(error)}), 404

    @app.errorhandler(500)
    def internal_server_error(error):
        return jsonify({"error": "Internal Server Error", "message": str(error)}), 500

    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True)
