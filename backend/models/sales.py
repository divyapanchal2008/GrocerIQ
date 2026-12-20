from datetime import datetime
from . import db

class SalesTransaction(db.Model):
    __tablename__ = 'sales_transactions'
    id = db.Column(db.Integer, primary_key=True)
    transaction_date = db.Column(db.DateTime, default=datetime.utcnow)
    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    payment_method = db.Column(db.String(50))
    cashier_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    receipt_number = db.Column(db.String(100), unique=True)
    
    cashier = db.relationship('User', backref='sales')
    items = db.relationship('SalesTransactionItem', backref='transaction', lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            'id': self.id,
            'transaction_date': self.transaction_date.isoformat() if self.transaction_date else None,
            'total_amount': float(self.total_amount) if self.total_amount is not None else None,
            'payment_method': self.payment_method,
            'cashier_id': self.cashier_id,
            'receipt_number': self.receipt_number,
            'items': [item.to_dict() for item in self.items]
        }

class SalesTransactionItem(db.Model):
    __tablename__ = 'sales_transaction_items'
    id = db.Column(db.Integer, primary_key=True)
    transaction_id = db.Column(db.Integer, db.ForeignKey('sales_transactions.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    unit_price = db.Column(db.Numeric(10, 2), nullable=False)
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'transaction_id': self.transaction_id,
            'product_id': self.product_id,
            'product_name': self.product.name if self.product else f'Product #{self.product_id}',
            'quantity': self.quantity,
            'unit_price': float(self.unit_price) if self.unit_price is not None else None,
            'subtotal': float(self.subtotal) if self.subtotal is not None else None
        }
