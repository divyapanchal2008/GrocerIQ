from flask import Blueprint, request, jsonify
from utils.jwt_utils import jwt_required
from models import db
from models.product import Product, Category
from sqlalchemy import func, desc

products_bp = Blueprint('products', __name__)

@products_bp.route('/', methods=['GET'])
@products_bp.route('', methods=['GET'])
@jwt_required
def list_products():
    try:
        products = Product.query.all()
        return jsonify([p.to_dict() for p in products]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@products_bp.route('/', methods=['POST'])
@products_bp.route('', methods=['POST'])
@jwt_required
def create_product():
    data = request.get_json()
    try:
        product = Product(**data)
        db.session.add(product)
        db.session.commit()
        return jsonify(product.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@products_bp.route('/categories', methods=['GET'])
@jwt_required
def list_categories():
    try:
        categories = Category.query.all()
        return jsonify([c.to_dict() for c in categories]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@products_bp.route('/low-stock', methods=['GET'])
@jwt_required
def low_stock_products():
    try:
        products = Product.query.filter(Product.stock_quantity < Product.reorder_level).all()
        result = []
        for p in products:
            p_dict = p.to_dict()
            cat_name = p.category.name if p.category else None
            p_dict['category_name'] = cat_name
            p_dict['category'] = cat_name
            result.append(p_dict)
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@products_bp.route('/stats', methods=['GET'])
@jwt_required
def product_stats():
    try:
        total = Product.query.count()
        low_stock = Product.query.filter(Product.stock_quantity < Product.reorder_level).count()
        out_of_stock = Product.query.filter(Product.stock_quantity <= 0).count()
        categories = Category.query.count()
        return jsonify({
            'total': total,
            'low_stock': low_stock,
            'out_of_stock': out_of_stock,
            'categories': categories
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@products_bp.route('/<int:id>', methods=['GET'])
@jwt_required
def get_product(id):
    try:
        product = Product.query.get(id)
        if not product:
            return jsonify({'error': 'Product not found'}), 404
        return jsonify(product.to_dict()), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@products_bp.route('/<int:id>', methods=['PUT'])
@jwt_required
def update_product(id):
    data = request.get_json()
    try:
        product = Product.query.get(id)
        if not product:
            return jsonify({'error': 'Product not found'}), 404
        for key, value in data.items():
            setattr(product, key, value)
        db.session.commit()
        return jsonify(product.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@products_bp.route('/<int:id>', methods=['DELETE'])
@jwt_required
def delete_product(id):
    try:
        product = Product.query.get(id)
        if not product:
            return jsonify({'error': 'Product not found'}), 404
        db.session.delete(product)
        db.session.commit()
        return jsonify({'message': 'Product deleted successfully'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500
