from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

from .user import Role, Permission, RolePermission, User
from .product import Category, Product
from .supplier import Supplier, ProductSupplier
from .inventory import InventoryLog, StockAdjustment
from .sales import SalesTransaction, SalesTransactionItem
from .procurement import PurchaseOrder, PurchaseOrderItem
from .ml_model import MLModel, Prediction
from .system import SystemAlert, AuditLog, StoreSetting
