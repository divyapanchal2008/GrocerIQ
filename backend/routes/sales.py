import random
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from utils.jwt_utils import jwt_required
from models import db
from models.sales import SalesTransaction, SalesTransactionItem
from models.product import Product
from models.user import User
from models.system import AuditLog, SystemAlert
from models.inventory import InventoryLog
from sqlalchemy import func, desc

sales_bp = Blueprint('sales_bp', __name__)

@sales_bp.route('/', methods=['GET'])
@sales_bp.route('', methods=['GET'])
@jwt_required
def get_sales():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    if page < 1:
        page = 1
    if per_page < 1:
        per_page = 20

    start_date_str = request.args.get('start_date')
    end_date_str = request.args.get('end_date')
    payment_method = request.args.get('payment_method')

    query = SalesTransaction.query

    if start_date_str:
        try:
            start_date = datetime.fromisoformat(start_date_str)
        except ValueError:
            try:
                start_date = datetime.strptime(start_date_str, "%Y-%m-%d")
            except ValueError:
                start_date = None
        if start_date:
            query = query.filter(SalesTransaction.transaction_date >= start_date)

    if end_date_str:
        try:
            end_date = datetime.fromisoformat(end_date_str)
        except ValueError:
            try:
                end_date = datetime.strptime(end_date_str, "%Y-%m-%d")
                end_date = datetime.combine(end_date.date(), datetime.max.time())
            except ValueError:
                end_date = None
        if end_date:
            query = query.filter(SalesTransaction.transaction_date <= end_date)

    if payment_method:
        query = query.filter(SalesTransaction.payment_method.ilike(payment_method))

    query = query.order_by(SalesTransaction.transaction_date.desc(), SalesTransaction.id.desc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    items = []
    for txn in pagination.items:
        cashier_name = txn.cashier.username if txn.cashier else None
        items.append({
            'id': txn.id,
            'transaction_date': txn.transaction_date.isoformat() if txn.transaction_date else None,
            'receipt_number': txn.receipt_number,
            'cashier_name': cashier_name,
            'cashier': cashier_name,
            'items_count': len(txn.items),
            'total_amount': float(txn.total_amount) if txn.total_amount is not None else 0.0,
            'payment_method': txn.payment_method
        })

    return jsonify({
        'items': items,
        'total': pagination.total,
        'page': pagination.page,
        'per_page': pagination.per_page,
        'pages': pagination.pages
    }), 200

@sales_bp.route('/<int:id>', methods=['GET'])
@jwt_required
def get_sale(id):
    sale = SalesTransaction.query.get(id)
    if not sale:
        return jsonify({'error': 'Sale not found'}), 404

    cashier_name = sale.cashier.username if sale.cashier else None
    items_data = []
    for item in sale.items:
        prod_name = item.product.name if item.product else None
        items_data.append({
            'id': item.id,
            'transaction_id': item.transaction_id,
            'product_id': item.product_id,
            'product_name': prod_name,
            'name': prod_name,
            'quantity': item.quantity,
            'unit_price': float(item.unit_price) if item.unit_price is not None else 0.0,
            'subtotal': float(item.subtotal) if item.subtotal is not None else 0.0
        })

    return jsonify({
        'id': sale.id,
        'transaction_date': sale.transaction_date.isoformat() if sale.transaction_date else None,
        'receipt_number': sale.receipt_number,
        'cashier_id': sale.cashier_id,
        'cashier_name': cashier_name,
        'cashier': cashier_name,
        'total_amount': float(sale.total_amount) if sale.total_amount is not None else 0.0,
        'payment_method': sale.payment_method,
        'items_count': len(sale.items),
        'items': items_data
    }), 200

@sales_bp.route('/summary', methods=['GET'])
@jwt_required
def summary():
    now = datetime.utcnow()
    today_start = datetime(now.year, now.month, now.day)
    week_start = today_start - timedelta(days=now.weekday())
    month_start = datetime(now.year, now.month, 1)

    today = db.session.query(func.sum(SalesTransaction.total_amount))\
        .filter(SalesTransaction.transaction_date >= today_start).scalar() or 0.0
    this_week = db.session.query(func.sum(SalesTransaction.total_amount))\
        .filter(SalesTransaction.transaction_date >= week_start).scalar() or 0.0
    this_month = db.session.query(func.sum(SalesTransaction.total_amount))\
        .filter(SalesTransaction.transaction_date >= month_start).scalar() or 0.0
    total_transactions = SalesTransaction.query.count()

    total_revenue = db.session.query(func.sum(SalesTransaction.total_amount)).scalar() or 0.0
    total_items_sold = db.session.query(func.sum(SalesTransactionItem.quantity)).scalar() or 0

    return jsonify({
        "today": float(round(today, 2)),
        "this_week": float(round(this_week, 2)),
        "this_month": float(round(this_month, 2)),
        "total_transactions": int(total_transactions),
        "total_revenue": float(round(total_revenue, 2)),
        "total_items_sold": int(total_items_sold),
        "transaction_count": int(total_transactions)
    }), 200

@sales_bp.route('/ingest', methods=['POST'])
@sales_bp.route('/', methods=['POST'])
@sales_bp.route('', methods=['POST'])
@jwt_required
def ingest():
    data = request.json or request.get_json() or {}
    try:
        user_id = getattr(request, 'user_id', None)
        if not user_id:
            first_user = User.query.first()
            user_id = first_user.id if first_user else 1

        items_data = data.get('items', [])
        
        total_amount = data.get('total_amount')
        if total_amount is None or total_amount == 0:
            total_amount = sum(float(item['quantity']) * float(item['unit_price']) for item in items_data)

        receipt_number = data.get('receipt_number')
        if not receipt_number:
            receipt_number = f"REC{int(datetime.utcnow().timestamp())}{random.randint(100, 999)}"

        new_transaction = SalesTransaction(
            transaction_date=datetime.utcnow(),
            total_amount=total_amount,
            payment_method=data.get('payment_method', 'CASH'),
            cashier_id=user_id,
            receipt_number=receipt_number
        )
        db.session.add(new_transaction)
        db.session.flush()

        for item in items_data:
            product = Product.query.get(item['product_id'])
            subtotal = item.get('subtotal')
            if subtotal is None:
                subtotal = float(item['quantity']) * float(item['unit_price'])

            new_item = SalesTransactionItem(
                transaction_id=new_transaction.id,
                product_id=item['product_id'],
                quantity=item['quantity'],
                unit_price=item['unit_price'],
                subtotal=subtotal
            )
            db.session.add(new_item)

            if product:
                prev_stock = product.stock_quantity or 0
                new_stock = prev_stock - int(item['quantity'])
                product.stock_quantity = new_stock

                # Log inventory change
                inv_log = InventoryLog(
                    product_id=product.id,
                    transaction_type='SALE',
                    quantity_changed=-int(item['quantity']),
                    new_quantity=new_stock,
                    reference_id=receipt_number,
                    notes=f"POS Sale {receipt_number}",
                    created_at=new_transaction.transaction_date
                )
                db.session.add(inv_log)

                # Low stock alert check
                if new_stock <= (product.reorder_level or 10):
                    existing_alert = SystemAlert.query.filter_by(
                        alert_type='LOW_STOCK',
                        is_read=False
                    ).filter(SystemAlert.message.like(f"%{product.name}%")).first()

                    if not existing_alert:
                        alert = SystemAlert(
                            alert_type='LOW_STOCK',
                            message=f"Low Stock Alert: {product.name} (SKU: {product.sku}) current stock is {new_stock}, below reorder level {product.reorder_level}.",
                            is_read=False,
                            created_at=datetime.utcnow()
                        )
                        db.session.add(alert)
            
        audit = AuditLog(
            action='SALE_INGEST',
            details=f"Ingested sale transaction {new_transaction.id} ({receipt_number}) with {len(items_data)} items, total: Rs. {total_amount}",
            user_id=user_id,
            entity_type='SalesTransaction',
            entity_id=new_transaction.id
        )
        db.session.add(audit)
        
        db.session.commit()

        # Build detailed response
        cashier_user = User.query.get(user_id)
        sale_dict = new_transaction.to_dict()
        sale_dict['cashier_name'] = cashier_user.username if cashier_user else 'Cashier'
        sale_dict['items_count'] = len(new_transaction.items)

        return jsonify({
            "message": "Sale completed successfully",
            "id": new_transaction.id,
            "sale": sale_dict
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400
