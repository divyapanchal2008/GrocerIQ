from models import db, User, Role
from utils.jwt_utils import encode_token, decode_token

class AuthService:
    @staticmethod
    def register(data):
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        role_name = data.get('role_name', 'user')

        if User.query.filter((User.username == username) | (User.email == email)).first():
            raise ValueError("User already exists")
        
        role = Role.query.filter_by(name=role_name).first()
        if not role:
            role = Role(name=role_name)
            db.session.add(role)
            db.session.commit()
            
        new_user = User(username=username, email=email, role_id=role.id)
        new_user.set_password(password)
        db.session.add(new_user)
        db.session.commit()
        
        return new_user

    @staticmethod
    def login(identifier, password):
        user = User.query.filter((User.username == identifier) | (User.email == identifier)).first()
        if not user or not user.check_password(password):
            raise ValueError("Invalid credentials")
            
        role_name = user.role.name if user.role else 'user'
        access_token = encode_token(user.id, role_name, token_type='access')
        refresh_token = encode_token(user.id, role_name, token_type='refresh')
        
        return {
            'access_token': access_token,
            'refresh_token': refresh_token,
            'user': user.to_dict()
        }

    @staticmethod
    def refresh_token(token):
        payload = decode_token(token)
        if isinstance(payload, str) or 'sub' not in payload:
            raise ValueError("Invalid refresh token")
            
        user_id = payload['sub']
        role_name = payload.get('role', 'user')
        new_access_token = encode_token(user_id, role_name, token_type='access')
        return new_access_token

    @staticmethod
    def get_user_by_id(user_id):
        return User.query.get(user_id)
