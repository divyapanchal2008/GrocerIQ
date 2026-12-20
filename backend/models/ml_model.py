from datetime import datetime
from . import db

class MLModel(db.Model):
    __tablename__ = 'ml_models'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    version = db.Column(db.String(50), nullable=False)
    description = db.Column(db.Text)
    is_active = db.Column(db.Boolean, default=False)
    trained_at = db.Column(db.DateTime, default=datetime.utcnow)
    metrics = db.Column(db.JSON) # JSON field for storing accuracy, loss, etc.

    predictions = db.relationship('Prediction', backref='model', lazy=True)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'version': self.version,
            'description': self.description,
            'is_active': self.is_active,
            'trained_at': self.trained_at.isoformat() if self.trained_at else None,
            'metrics': self.metrics
        }

class Prediction(db.Model):
    __tablename__ = 'predictions'
    id = db.Column(db.Integer, primary_key=True)
    model_id = db.Column(db.Integer, db.ForeignKey('ml_models.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    predicted_date = db.Column(db.Date, nullable=False) # The date for which the prediction is made
    predicted_demand = db.Column(db.Numeric(10, 2), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    product = db.relationship('Product', backref='predictions')

    def to_dict(self):
        return {
            'id': self.id,
            'model_id': self.model_id,
            'product_id': self.product_id,
            'predicted_date': self.predicted_date.isoformat() if self.predicted_date else None,
            'predicted_demand': float(self.predicted_demand) if self.predicted_demand is not None else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
