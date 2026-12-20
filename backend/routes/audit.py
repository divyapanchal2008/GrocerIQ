from flask import Blueprint, jsonify
from models import db
from models import AuditLog

audit_bp = Blueprint('audit_bp', __name__)

@audit_bp.route('/logs', methods=['GET'])
def get_logs():
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(100).all()
    return jsonify([{
        "id": log.id,
        "user_id": log.user_id,
        "action": log.action,
        "details": log.details,
        "timestamp": log.created_at.isoformat() if log.created_at else None
    } for log in logs]), 200
