from models import db, Alert, Product

def create_alert(product_id, alert_type, message):
    alert = Alert(
        product_id=product_id,
        alert_type=alert_type,
        message=message,
        is_acknowledged=False
    )
    db.session.add(alert)
    db.session.commit()
    return alert

def check_low_stock_alerts():
    products = Product.query.all()
    alerts_created = []
    for p in products:
        reorder_level = getattr(p, 'reorder_level', 0)
        if p.current_stock <= reorder_level:
            existing_alert = Alert.query.filter_by(
                product_id=p.id, 
                alert_type='LOW_STOCK', 
                is_acknowledged=False
            ).first()
            if not existing_alert:
                alert = create_alert(p.id, 'LOW_STOCK', f"Low stock for product {p.name}")
                alerts_created.append(alert)
    return alerts_created

def check_overstock_alerts():
    products = Product.query.all()
    alerts_created = []
    for p in products:
        max_stock_level = getattr(p, 'max_stock_level', float('inf'))
        if p.current_stock >= max_stock_level:
            existing_alert = Alert.query.filter_by(
                product_id=p.id, 
                alert_type='OVERSTOCK', 
                is_acknowledged=False
            ).first()
            if not existing_alert:
                alert = create_alert(p.id, 'OVERSTOCK', f"Overstock for product {p.name}")
                alerts_created.append(alert)
    return alerts_created

def acknowledge_alert(alert_id):
    alert = Alert.query.get(alert_id)
    if not alert:
        raise ValueError("Alert not found")
        
    alert.is_acknowledged = True
    db.session.commit()
    return alert
