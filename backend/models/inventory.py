from datetime import datetime
from . import db

class InventoryLog(db.Model):
    __tablename__ = 'inventory_logs'
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    transaction_type = db.Column(db.String(50), nullable=False) # e.g., 'SALE', 'RESTOCK', 'ADJUSTMENT'
    quantity_changed = db.Column(db.Integer, nullable=False)
    new_quantity = db.Column(db.Integer, nullable=False)
    reference_id = db.Column(db.String(100)) # Can link to sale or purchase order
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'product_id': self.product_id,
            'transaction_type': self.transaction_type,
            'quantity_changed': self.quantity_changed,
            'new_quantity': self.new_quantity,
            'reference_id': self.reference_id,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class StockAdjustment(db.Model):
    __tablename__ = 'stock_adjustments'
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    adjustment_type = db.Column(db.String(50), nullable=False) # e.g., 'DAMAGE', 'EXPIRED', 'FOUND'
    quantity = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    product = db.relationship('Product', backref='stock_adjustments')
    user = db.relationship('User', backref='stock_adjustments')

    def to_dict(self):
        return {
            'id': self.id,
            'product_id': self.product_id,
            'user_id': self.user_id,
            'adjustment_type': self.adjustment_type,
            'quantity': self.quantity,
            'reason': self.reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
