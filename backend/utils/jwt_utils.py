import jwt
from datetime import datetime, timezone
from functools import wraps
from flask import request, jsonify, current_app

def encode_token(user_id, role_name, token_type='access'):
    try:
        now = datetime.now(timezone.utc)
        
        if token_type == 'access':
            expires_in = current_app.config['JWT_ACCESS_TOKEN_EXPIRY']
        else:
            expires_in = current_app.config['JWT_REFRESH_TOKEN_EXPIRY']
            
        payload = {
            'exp': now + expires_in,
            'iat': now,
            'sub': user_id,
            'role': role_name,
            'type': token_type
        }
        return jwt.encode(
            payload,
            current_app.config['JWT_SECRET_KEY'],
            algorithm='HS256'
        )
    except Exception as e:
        return str(e)

def decode_token(token):
    try:
        payload = jwt.decode(
            token, 
            current_app.config['JWT_SECRET_KEY'], 
            algorithms=['HS256']
        )
        return payload
    except jwt.ExpiredSignatureError:
        return 'Token expired'
    except jwt.InvalidTokenError:
        return 'Invalid token'

def jwt_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        auth_header = request.headers.get('Authorization')
        
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]
            
        if not token:
            return jsonify({'message': 'Token is missing!'}), 401
            
        payload = decode_token(token)
        
        if isinstance(payload, str):
            return jsonify({'message': payload}), 401
            
        request.user_id = payload.get('sub')
        request.user_role = payload.get('role')
        
        return f(*args, **kwargs)
    return decorated

def role_required(roles):
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if not hasattr(request, 'user_role') or request.user_role not in roles:
                return jsonify({'message': 'Insufficient permissions!'}), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator
