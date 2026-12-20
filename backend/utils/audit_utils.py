import json
from functools import wraps
from flask import request
from models import db, AuditLog 

def log_audit(user_id, action, entity_type, entity_id, old_values=None, new_values=None):
    try:
        audit_entry = AuditLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            old_values=json.dumps(old_values) if old_values else None,
            new_values=json.dumps(new_values) if new_values else None
        )
        db.session.add(audit_entry)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Failed to create audit log: {e}")

def audit_action(action, entity_type, get_entity_id_fn=None):
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            response = f(*args, **kwargs)
            
            if isinstance(response, tuple) and len(response) >= 2 and response[1] >= 400:
                return response
                
            user_id = getattr(request, 'user_id', None)
            
            entity_id = None
            if get_entity_id_fn:
                try:
                    entity_id = get_entity_id_fn(response, kwargs)
                except Exception:
                    pass
            elif 'id' in kwargs:
                entity_id = kwargs['id']
                
            log_audit(
                user_id=user_id,
                action=action,
                entity_type=entity_type,
                entity_id=entity_id
            )
            return response
        return decorated_function
    return decorator
