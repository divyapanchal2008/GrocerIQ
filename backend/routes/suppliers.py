from flask import Blueprint, request, jsonify
from utils.jwt_utils import jwt_required
from models import db
from models.supplier import Supplier

suppliers_bp = Blueprint('suppliers', __name__)

@suppliers_bp.route('/', methods=['GET'])
@jwt_required
def list_suppliers():
    try:
        suppliers = Supplier.query.all()
        return jsonify([s.to_dict() for s in suppliers]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@suppliers_bp.route('/', methods=['POST'])
@jwt_required
def create_supplier():
    data = request.get_json()
    try:
        supplier = Supplier(**data)
        db.session.add(supplier)
        db.session.commit()
        return jsonify(supplier.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@suppliers_bp.route('/<int:id>', methods=['GET'])
@jwt_required
def get_supplier(id):
    try:
        supplier = Supplier.query.get(id)
        if not supplier:
            return jsonify({'error': 'Supplier not found'}), 404
        return jsonify(supplier.to_dict()), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@suppliers_bp.route('/<int:id>', methods=['PUT'])
@jwt_required
def update_supplier(id):
    data = request.get_json()
    try:
        supplier = Supplier.query.get(id)
        if not supplier:
            return jsonify({'error': 'Supplier not found'}), 404
        for key, value in data.items():
            setattr(supplier, key, value)
        db.session.commit()
        return jsonify(supplier.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@suppliers_bp.route('/<int:id>', methods=['DELETE'])
@jwt_required
def delete_supplier(id):
    try:
        supplier = Supplier.query.get(id)
        if not supplier:
            return jsonify({'error': 'Supplier not found'}), 404
        db.session.delete(supplier)
        db.session.commit()
        return jsonify({'message': 'Supplier deleted successfully'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500
