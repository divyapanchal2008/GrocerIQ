from flask import Blueprint, request, jsonify
from models import db
from models.system import SystemAlert, AuditLog
from models.product import Product
from datetime import datetime

alerts_bp = Blueprint('alerts_bp', __name__)

@alerts_bp.route('/active', methods=['GET'])
def active_alerts():
    alerts = SystemAlert.query.filter_by(is_read=False).all()
    return jsonify([a.to_dict() for a in alerts]), 200

@alerts_bp.route('/', methods=['GET', 'POST'])
def manage_alerts():
    if request.method == 'POST':
        data = request.json
        new_alert = SystemAlert(
            alert_type=data.get('alert_type', 'WARNING'),
            message=data['message'],
            is_read=False,
            created_at=datetime.utcnow()
        )
        db.session.add(new_alert)
        
        user_id = getattr(request, 'user_id', 1)
        audit = AuditLog(user_id=user_id, action='ALERT_CREATED', details=f"Alert created: {data['message']}")
        db.session.add(audit)
        db.session.commit()
        return jsonify({"message": "Alert created", "id": new_alert.id}), 201
        
    alerts = SystemAlert.query.all()
    return jsonify([a.to_dict() for a in alerts]), 200

@alerts_bp.route('/<int:id>/acknowledge', methods=['PUT'])
def acknowledge(id):
    alert = SystemAlert.query.get_or_404(id)
    alert.is_read = True
    
    user_id = getattr(request, 'user_id', 1)
    audit = AuditLog(user_id=user_id, action='ALERT_ACKNOWLEDGED', details=f"Alert {id} acknowledged")
    db.session.add(audit)
    db.session.commit()
    return jsonify({"message": "Alert acknowledged"}), 200

@alerts_bp.route('/check', methods=['POST'])
def check_thresholds():
    products = Product.query.all()
    new_alerts = 0
    for p in products:
        if p.stock_quantity < p.reorder_level:
            alert = SystemAlert(
                alert_type="CRITICAL",
                message=f"Low stock for {p.name}",
                is_read=False,
                created_at=datetime.utcnow()
            )
            db.session.add(alert)
            new_alerts += 1
            
    if new_alerts > 0:
        user_id = getattr(request, 'user_id', 1)
        audit = AuditLog(user_id=user_id, action='SYSTEM_CHECK', details=f"Generated {new_alerts} alerts")
        db.session.add(audit)
        
    db.session.commit()
    return jsonify({"message": f"Check complete, generated {new_alerts} alerts"}), 200
