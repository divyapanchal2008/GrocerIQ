import os
from datetime import timedelta

basedir = os.path.abspath(os.path.dirname(__file__))
default_db = f"sqlite:///{os.path.join(basedir, 'instance', 'grocery_inventory.db').replace('\\', '/')}"

class Config:
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL') or default_db
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY') or 'super-secret-key-change-in-prod'
    JWT_ACCESS_TOKEN_EXPIRY = timedelta(hours=24)
    JWT_REFRESH_TOKEN_EXPIRY = timedelta(days=7)
    CORS_ORIGINS = ['*']
    DB_FILE_PATH = os.path.join(basedir, 'instance', 'grocery_inventory.db')

