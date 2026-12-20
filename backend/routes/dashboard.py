from datetime import datetime, timedelta
from flask import Blueprint, jsonify
from utils.jwt_utils import jwt_required
from models import db
from models.product import Product, Category
from models.sales import SalesTransaction, SalesTransactionItem
from models.supplier import Supplier
from models.system import SystemAlert
from sqlalchemy import func, desc

dashboard_bp = Blueprint('dashboard_bp', __name__)

@dashboard_bp.route('/summary', methods=['GET'])
@jwt_required
def summary():
    now = datetime.utcnow()
    today_start = datetime(now.year, now.month, now.day)
    
    total_products = Product.query.count()
    total_sales = db.session.query(func.sum(SalesTransaction.total_amount)).scalar() or 0.0
    active_alerts = SystemAlert.query.filter_by(is_read=False).count()
    low_stock = Product.query.filter(Product.stock_quantity < Product.reorder_level).count()
    
    today_sales = db.session.query(func.sum(SalesTransaction.total_amount))\
        .filter(SalesTransaction.transaction_date >= today_start).scalar() or 0.0
    total_suppliers = Supplier.query.count()
    avg_order_val = db.session.query(func.avg(SalesTransaction.total_amount)).scalar() or 0.0

    return jsonify({
        "total_products": total_products,
        "total_sales": float(round(total_sales, 2)),
        "active_alerts": active_alerts,
        "low_stock_items": low_stock,
        "today_sales": float(round(today_sales, 2)),
        "total_suppliers": total_suppliers,
        "avg_order_value": float(round(avg_order_val, 2))
    }), 200

@dashboard_bp.route('/monthly-revenue', methods=['GET'])
@jwt_required
def monthly_revenue():
    try:
        if db.engine.name == 'sqlite':
            month_col = func.strftime('%Y-%m', SalesTransaction.transaction_date)
        elif db.engine.name == 'postgresql':
            month_col = func.to_char(SalesTransaction.transaction_date, 'YYYY-MM')
        else:
            month_col = func.date_format(SalesTransaction.transaction_date, '%Y-%m')

        rows = db.session.query(
            month_col.label('month'),
            func.sum(SalesTransaction.total_amount).label('revenue')
        ).filter(SalesTransaction.transaction_date.isnot(None))\
         .group_by(month_col)\
         .order_by(desc(month_col))\
         .limit(12).all()

        result = [{"month": str(r.month), "revenue": float(round(r.revenue or 0.0, 2))} for r in reversed(rows)]
        return jsonify(result), 200
    except Exception:
        # Fallback to Python aggregation
        sales = SalesTransaction.query.filter(SalesTransaction.transaction_date.isnot(None))\
            .order_by(SalesTransaction.transaction_date.desc()).all()
        monthly_map = {}
        for s in sales:
            m = s.transaction_date.strftime('%Y-%m')
            monthly_map[m] = monthly_map.get(m, 0.0) + float(s.total_amount or 0.0)
        sorted_months = sorted(monthly_map.keys())[-12:]
        result = [{"month": m, "revenue": float(round(monthly_map[m], 2))} for m in sorted_months]
        return jsonify(result), 200

@dashboard_bp.route('/stock-health', methods=['GET'])
@jwt_required
def stock_health():
    out_of_stock = Product.query.filter(Product.stock_quantity <= 0).count()
    low_stock = Product.query.filter(Product.stock_quantity > 0, Product.stock_quantity <= Product.reorder_level).count()
    in_stock = Product.query.filter(Product.stock_quantity > Product.reorder_level).count()

    return jsonify({
        "in_stock": in_stock,
        "low_stock": low_stock,
        "out_of_stock": out_of_stock
    }), 200

@dashboard_bp.route('/payment-breakdown', methods=['GET'])
@jwt_required
def payment_breakdown():
    breakdown = db.session.query(
        SalesTransaction.payment_method.label('method'),
        func.count(SalesTransaction.id).label('count'),
        func.sum(SalesTransaction.total_amount).label('total')
    ).group_by(SalesTransaction.payment_method).all()

    total_sum = sum(float(b.total or 0.0) for b in breakdown)

    result = []
    for b in breakdown:
        total_amt = float(round(b.total or 0.0, 2))
        pct = round((total_amt / total_sum * 100), 1) if total_sum > 0 else 0.0
        result.append({
            "method": b.method or "OTHER",
            "count": int(b.count),
            "total": total_amt,
            "amount": total_amt,
            "percentage": pct
        })
    return jsonify(result), 200

@dashboard_bp.route('/sales-trend', methods=['GET'])
@jwt_required
def sales_trend():
    trends = db.session.query(
        func.date(SalesTransaction.transaction_date).label('date'),
        func.sum(SalesTransaction.total_amount).label('revenue')
    ).group_by(func.date(SalesTransaction.transaction_date)).order_by(func.date(SalesTransaction.transaction_date)).all()
    
    return jsonify([{"date": str(t.date), "revenue": float(t.revenue) if t.revenue else 0.0} for t in trends]), 200

@dashboard_bp.route('/top-products', methods=['GET'])
@jwt_required
def top_products():
    top = db.session.query(
        Product.name,
        func.sum(SalesTransactionItem.quantity).label('total_sold')
    ).join(SalesTransactionItem, Product.id == SalesTransactionItem.product_id)\
     .group_by(Product.id)\
     .order_by(func.sum(SalesTransactionItem.quantity).desc())\
     .limit(5).all()
    
    return jsonify([{"product": t.name, "total_sold": int(t.total_sold) if t.total_sold else 0} for t in top]), 200

@dashboard_bp.route('/category-distribution', methods=['GET'])
@jwt_required
def category_distribution():
    distribution = db.session.query(
        Category.name,
        func.count(Product.id).label('count')
    ).join(Product, Category.id == Product.category_id).group_by(Category.id).all()
    
    return jsonify([{"category": d.name, "count": d.count} for d in distribution]), 200

@dashboard_bp.route('/stock-alerts', methods=['GET'])
@jwt_required
def stock_alerts():
    alerts = SystemAlert.query.filter_by(is_read=False).order_by(SystemAlert.created_at.desc()).limit(10).all()
    return jsonify([{
        "id": a.id,
        "message": a.message,
        "type": a.alert_type,
        "created_at": a.created_at.isoformat() if a.created_at else None
    } for a in alerts]), 200
