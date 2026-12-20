from models import db, Product, InventoryTransaction

def get_current_stock(product_id):
    product = Product.query.get(product_id)
    if not product:
        raise ValueError("Product not found")
    return product.current_stock

def adjust_stock(product_id, quantity_change, reason):
    product = Product.query.get(product_id)
    if not product:
        raise ValueError("Product not found")
        
    product.current_stock += quantity_change
    
    transaction = InventoryTransaction(
        product_id=product_id,
        quantity_change=quantity_change,
        reason=reason
    )
    db.session.add(transaction)
    db.session.commit()
    
    return product.current_stock

def recalculate_stock(product_id):
    product = Product.query.get(product_id)
    if not product:
        raise ValueError("Product not found")
        
    transactions = InventoryTransaction.query.filter_by(product_id=product_id).all()
    calculated_stock = sum(t.quantity_change for t in transactions)
    
    product.current_stock = calculated_stock
    db.session.commit()
    return calculated_stock

def check_reorder_levels():
    products = Product.query.all()
    reorder_list = []
    for p in products:
        if p.current_stock <= getattr(p, 'reorder_level', 0):
            reorder_list.append(p)
    return reorder_list
