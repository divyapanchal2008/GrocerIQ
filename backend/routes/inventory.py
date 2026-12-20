from flask import Blueprint, request, jsonify
from utils.jwt_utils import jwt_required, role_required
from models import db
from models.inventory import InventoryLog, StockAdjustment
from models.product import Product
from sqlalchemy import func, desc

inventory_bp = Blueprint('inventory', __name__)

@inventory_bp.route('/current', methods=['GET'])
@jwt_required
def current_inventory():
    try:
        products = Product.query.all()
        return jsonify([p.to_dict() for p in products]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@inventory_bp.route('/logs', methods=['GET'])
@jwt_required
def inventory_logs():
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        if page < 1:
            page = 1
        if per_page < 1:
            per_page = 20

        product_id = request.args.get('product_id', type=int)
        log_type = request.args.get('type')

        query = InventoryLog.query

        if product_id:
            query = query.filter(InventoryLog.product_id == product_id)

        if log_type:
            query = query.filter(InventoryLog.transaction_type.ilike(log_type))

        query = query.order_by(InventoryLog.created_at.desc(), InventoryLog.id.desc())

        pagination = query.paginate(page=page, per_page=per_page, error_out=False)

        items = []
        for log in pagination.items:
            log_dict = log.to_dict()
            prod_name = log.product.name if log.product else None
            log_dict['product_name'] = prod_name
            log_dict['product'] = prod_name
            items.append(log_dict)

        return jsonify({
            'items': items,
            'total': pagination.total,
            'page': pagination.page,
            'per_page': pagination.per_page,
            'pages': pagination.pages
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@inventory_bp.route('/stock-summary', methods=['GET'])
@jwt_required
def stock_summary():
    try:
        products = Product.query.order_by(Product.name.asc()).all()
        result = []
        for p in products:
            qty = p.stock_quantity if p.stock_quantity is not None else 0
            reorder = p.reorder_level if p.reorder_level is not None else 10
            if qty <= 0:
                status = 'OUT_OF_STOCK'
            elif qty <= reorder:
                status = 'LOW_STOCK'
            else:
                status = 'IN_STOCK'

            result.append({
                'product_id': p.id,
                'name': p.name,
                'stock_quantity': qty,
                'reorder_level': reorder,
                'status': status
            })
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@inventory_bp.route('/adjust', methods=['POST'])
@jwt_required
def adjust_inventory():
    data = request.get_json()
    user_id = request.user_id
    try:
        product_id = data.get('product_id')
        quantity_change = data.get('quantity_change')
        reason = data.get('reason', 'Adjustment')
        
        if not product_id or quantity_change is None:
            return jsonify({'error': 'product_id and quantity_change are required'}), 400
            
        product = Product.query.get(product_id)
        if not product:
            return jsonify({'error': 'Product not found'}), 404
            
        product.stock_quantity = (product.stock_quantity or 0) + quantity_change
        
        log = InventoryLog(
            product_id=product_id,
            transaction_type='ADJUSTMENT',
            quantity_changed=quantity_change,
            new_quantity=product.stock_quantity,
            notes=reason
        )
        
        adj = StockAdjustment(
            product_id=product_id,
            user_id=user_id,
            adjustment_type='MANUAL',
            quantity=quantity_change,
            reason=reason
        )
        
        db.session.add(log)
        db.session.add(adj)
        db.session.commit()
        return jsonify(log.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@inventory_bp.route('/adjust/<int:id>/approve', methods=['POST'])
@jwt_required
def approve_adjustment(id):
    try:
        adj = StockAdjustment.query.get(id)
        if not adj:
            return jsonify({'error': 'Adjustment not found'}), 404
            
        return jsonify({'message': 'Adjustment approved', 'log': adj.to_dict()}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@inventory_bp.route('/low-stock', methods=['GET'])
@jwt_required
def low_stock():
    try:
        products = Product.query.filter(Product.stock_quantity <= Product.reorder_level).all()
        return jsonify([p.to_dict() for p in products]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500
