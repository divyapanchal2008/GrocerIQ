import random
from datetime import datetime, timedelta

def esc(s):
    if s is None:
        return "NULL"
    s = str(s).replace("'", "''")
    return f"'{s}'"

def val_list(vals):
    return "(" + ", ".join(str(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else esc(v) for v in vals) + ")"

def main():
    f = open(r"C:\minor_project\database\seed_data.sql", "w", encoding="utf-8")
    f.write("USE grocery_inventory;\n")
    f.write("SET FOREIGN_KEY_CHECKS = 0;\n\n")

    # Clear tables
    tables = ["STORE_SETTINGS", "AUDIT_LOGS", "SYSTEM_ALERTS", "PREDICTIONS", "ML_MODELS", "PURCHASE_ORDER_ITEMS", "PURCHASE_ORDERS", "SALES_TRANSACTION_ITEMS", "SALES_TRANSACTIONS", "STOCK_ADJUSTMENTS", "INVENTORY_LOGS", "PRODUCT_SUPPLIERS", "SUPPLIERS", "PRODUCTS", "CATEGORIES", "USERS", "ROLE_PERMISSIONS", "PERMISSIONS", "ROLES"]
    for t in tables:
        f.write(f"TRUNCATE TABLE {t};\n")
    f.write("\n")

    # 1. Roles
    roles = [
        (1, 'Admin', 'Full access'),
        (2, 'Store Manager', 'Store operations'),
        (3, 'Analyst', 'Data and models'),
        (4, 'Cashier', 'Sales')
    ]
    f.write("INSERT INTO ROLES (role_id, role_name, description) VALUES\n")
    f.write(",\n".join(val_list(r) for r in roles) + ";\n\n")

    # 2. Permissions
    perms = [
        'manage_users', 'view_dashboard', 'manage_products', 'manage_inventory', 'view_reports', 
        'manage_suppliers', 'manage_orders', 'approve_adjustments', 'train_models', 'view_predictions', 
        'manage_alerts', 'view_audit_logs', 'manage_settings', 'create_purchase_orders', 
        'approve_purchase_orders', 'ingest_sales', 'export_data', 'manage_categories', 'view_suppliers', 
        'acknowledge_alerts'
    ]
    f.write("INSERT INTO PERMISSIONS (permission_id, permission_name, description) VALUES\n")
    f.write(",\n".join(val_list((i+1, p, p.replace('_', ' ').capitalize())) for i, p in enumerate(perms)) + ";\n\n")

    # 3. Role Permissions
    role_perms = []
    for i, p in enumerate(perms):
        pid = i + 1
        role_perms.append((1, pid)) # Admin gets all
        
        if p in ['view_dashboard', 'manage_products', 'manage_inventory', 'view_reports', 'manage_suppliers', 'manage_orders', 'approve_adjustments', 'view_predictions', 'manage_alerts', 'create_purchase_orders', 'approve_purchase_orders', 'manage_categories', 'view_suppliers', 'acknowledge_alerts']:
            role_perms.append((2, pid)) # Manager
            
        if p in ['view_dashboard', 'view_reports', 'train_models', 'view_predictions', 'export_data', 'view_suppliers']:
            role_perms.append((3, pid)) # Analyst
            
        if p in ['view_dashboard', 'ingest_sales']:
            role_perms.append((4, pid)) # Cashier
            
    f.write("INSERT INTO ROLE_PERMISSIONS (role_id, permission_id) VALUES\n")
    f.write(",\n".join(val_list(rp) for rp in role_perms) + ";\n\n")

    # 4. Users
    pw_hash = '$2b$12$LJ3m4ys3Lg2LcEOGOlWlruJgMHqXPqJZ5gN4S1eFyPFPJEooBzOBe'
    users = [
        (1, 1, 'Admin', 'User', 'admin@store.com', pw_hash),
        (2, 2, 'Rahul', 'Manager', 'manager@store.com', pw_hash),
        (3, 3, 'Amit', 'Analyst1', 'analyst1@store.com', pw_hash),
        (4, 3, 'Priya', 'Analyst2', 'analyst2@store.com', pw_hash),
        (5, 4, 'Ravi', 'Cashier', 'cashier@store.com', pw_hash),
    ]
    f.write("INSERT INTO USERS (user_id, role_id, first_name, last_name, email, password_hash) VALUES\n")
    f.write(",\n".join(val_list(u) for u in users) + ";\n\n")

    # 5. Categories
    cats = ['Fruits & Vegetables', 'Dairy & Eggs', 'Bakery', 'Beverages', 'Snacks', 'Grains & Cereals', 'Meat & Poultry', 'Frozen Foods', 'Personal Care', 'Household']
    f.write("INSERT INTO CATEGORIES (category_id, category_name) VALUES\n")
    f.write(",\n".join(val_list((i+1, c)) for i, c in enumerate(cats)) + ";\n\n")

    # 6. Products
    products = []
    base_products = [
        (1, 'Apple Fuji', 'kg', 150, 100), (1, 'Banana Robusta', 'kg', 60, 40), (1, 'Onion', 'kg', 40, 25), (1, 'Tomato', 'kg', 50, 30), (1, 'Potato', 'kg', 35, 20),
        (2, 'Milk Full Cream 1L', 'L', 66, 55), (2, 'Butter 500g', 'pack', 260, 210), (2, 'Eggs 6 pack', 'pack', 50, 40), (2, 'Cheese 200g', 'pack', 120, 95), (2, 'Yogurt 400g', 'pack', 80, 60),
        (3, 'White Bread', 'pack', 40, 30), (3, 'Brown Bread', 'pack', 50, 35), (3, 'Burger Buns 4pc', 'pack', 35, 25), (3, 'Croissant', 'pc', 60, 40), (3, 'Muffins 2pc', 'pack', 80, 60),
        (4, 'Cola 1.5L', 'bottle', 90, 70), (4, 'Orange Juice 1L', 'bottle', 110, 85), (4, 'Green Tea 50 bags', 'box', 150, 110), (4, 'Coffee 100g', 'jar', 250, 190), (4, 'Mineral Water 1L', 'bottle', 20, 12),
        (5, 'Potato Chips', 'pack', 20, 15), (5, 'Biscuits 100g', 'pack', 10, 7), (5, 'Chocolate Bar 50g', 'pack', 40, 30), (5, 'Mixed Nuts 200g', 'pack', 250, 180), (5, 'Popcorn', 'pack', 50, 35),
        (6, 'Basmati Rice 5kg', 'bag', 450, 350), (6, 'Wheat Flour 5kg', 'bag', 220, 170), (6, 'Toor Dal 1kg', 'kg', 160, 120), (6, 'Oats 500g', 'pack', 90, 70), (6, 'Quinoa 250g', 'pack', 300, 220),
        (7, 'Chicken Breast 500g', 'pack', 250, 190), (7, 'Mutton 500g', 'pack', 450, 380), (7, 'Fish Rohu 1kg', 'kg', 300, 240), (7, 'Pork Chops 500g', 'pack', 350, 280), (7, 'Chicken Sausages', 'pack', 180, 130),
        (8, 'Frozen Peas 500g', 'pack', 120, 90), (8, 'French Fries 1kg', 'pack', 180, 140), (8, 'Ice Cream 1L', 'tub', 250, 190), (8, 'Frozen Pizza', 'box', 200, 150), (8, 'Frozen Mixed Veg 500g', 'pack', 130, 100),
        (9, 'Soap 3x100g', 'pack', 120, 90), (9, 'Shampoo 400ml', 'bottle', 250, 180), (9, 'Toothpaste 150g', 'tube', 90, 65), (9, 'Deodorant 150ml', 'bottle', 180, 130), (9, 'Face Wash 100g', 'tube', 140, 100),
        (10, 'Detergent Powder 2kg', 'bag', 280, 210), (10, 'Dishwash Liquid 500ml', 'bottle', 110, 80), (10, 'Floor Cleaner 1L', 'bottle', 150, 110), (10, 'Toilet Cleaner 500ml', 'bottle', 85, 65), (10, 'Garbage Bags 30pc', 'roll', 90, 65)
    ]
    for i, (cat, name, uom, price, cost) in enumerate(base_products):
        products.append((i+1, cat, name, f'SKU{i+1:03d}', f'890103{i+1:06d}', uom, price, cost, 20, 50, 100, random.randint(30, 90)))
    
    f.write("INSERT INTO PRODUCTS (product_id, category_id, product_name, sku, barcode, unit_of_measure, unit_price, cost_price, reorder_level, reorder_quantity, max_stock_level, current_stock) VALUES\n")
    f.write(",\n".join(val_list(p) for p in products) + ";\n\n")

    # 7. Suppliers
    suppliers = [
        (1, 'Fresh Farms', 'Amit S', 'contact@freshfarms.in', '9876543210', 'Navi Mumbai', 'Mumbai', 'MH', '400701', 'India', 4.5),
        (2, 'Dairy Best', 'Priya K', 'sales@dairybest.in', '9876543211', 'Andheri', 'Mumbai', 'MH', '400053', 'India', 4.2),
        (3, 'Bakers Corp', 'Raj M', 'orders@bakerscorp.in', '9876543212', 'Bandra', 'Mumbai', 'MH', '400050', 'India', 4.8),
        (4, 'Bev India', 'Sunil T', 'info@bevindia.in', '9876543213', 'Thane', 'Mumbai', 'MH', '400601', 'India', 4.1),
        (5, 'Snack Co', 'Nitin V', 'hello@snackco.in', '9876543214', 'Pune', 'Pune', 'MH', '411001', 'India', 4.6),
        (6, 'Agri Foods', 'Vijay P', 'sales@agrifoods.in', '9876543215', 'Nashik', 'Nashik', 'MH', '422001', 'India', 4.4),
        (7, 'Meat Mart', 'Sameer J', 'support@meatmart.in', '9876543216', 'Dadar', 'Mumbai', 'MH', '400014', 'India', 4.0),
        (8, 'Home Essentials', 'Anil D', 'contact@homeessentials.in', '9876543217', 'Vashi', 'Mumbai', 'MH', '400703', 'India', 4.3),
    ]
    f.write("INSERT INTO SUPPLIERS (supplier_id, supplier_name, contact_person, email, phone, address, city, state, postal_code, country, rating) VALUES\n")
    f.write(",\n".join(val_list(s) for s in suppliers) + ";\n\n")

    # 8. Product Suppliers
    ps = []
    for p in products:
        pid = p[0]
        cat = p[1]
        sup = cat if cat <= 8 else 8
        ps.append((pid, pid, sup, p[7], random.randint(2, 5), 1))
    f.write("INSERT INTO PRODUCT_SUPPLIERS (product_supplier_id, product_id, supplier_id, supply_price, lead_time_days, is_preferred) VALUES\n")
    f.write(",\n".join(val_list(x) for x in ps) + ";\n\n")

    # 11. Sales & 12. Sales Items
    st = []
    sti = []
    item_id = 1
    end_date = datetime.now()
    start_date = end_date - timedelta(days=90)
    
    for i in range(1, 201):
        tx_date = start_date + timedelta(days=random.randint(0, 89), hours=random.randint(9, 21), minutes=random.randint(0, 59))
        num_items = random.randint(1, 5)
        tx_items = []
        total = 0
        for _ in range(num_items):
            p = random.choice(products)
            qty = random.randint(1, 3)
            price = p[6]
            sub = qty * price
            tx_items.append((item_id, i, p[0], qty, price, 0, sub))
            total += sub
            item_id += 1
        st.append((i, tx_date.strftime('%Y-%m-%d %H:%M:%S'), total, 0, 0, random.choice(['CASH','CARD','UPI']), 5))
        sti.extend(tx_items)
        
    f.write("INSERT INTO SALES_TRANSACTIONS (transaction_id, transaction_date, total_amount, discount_amount, tax_amount, payment_method, cashier_id) VALUES\n")
    f.write(",\n".join(val_list(x) for x in st) + ";\n\n")
    
    f.write("INSERT INTO SALES_TRANSACTION_ITEMS (item_id, transaction_id, product_id, quantity, unit_price, discount, subtotal) VALUES\n")
    f.write(",\n".join(val_list(x) for x in sti) + ";\n\n")

    # 9. Inventory Logs
    logs = []
    for i in range(1, 501):
        p = random.choice(products)
        qty_b = random.randint(20, 100)
        cng = random.randint(1, 10)
        ctype = random.choice(['SALE','SALE','SALE','PURCHASE','ADJUSTMENT'])
        if ctype == 'SALE':
            qty_a = qty_b - cng
            cng = -cng
        else:
            qty_a = qty_b + cng
        log_date = start_date + timedelta(days=random.randint(0, 89))
        logs.append((i, p[0], ctype, cng, qty_b, qty_a, None, None, 'Log entry', 1, log_date.strftime('%Y-%m-%d %H:%M:%S')))
        
    f.write("INSERT INTO INVENTORY_LOGS (log_id, product_id, change_type, quantity_change, quantity_before, quantity_after, reference_id, reference_type, notes, created_by, created_at) VALUES\n")
    f.write(",\n".join(val_list(x) for x in logs) + ";\n\n")

    # Some sample Purchase Orders
    pos = [
        (1, 1, '2026-09-20', '2026-09-25', None, 'SUBMITTED', 1000, 'Restock', 2, 1),
        (2, 2, '2026-09-21', '2026-09-26', None, 'DRAFT', 500, 'Urgent', 2, 1)
    ]
    f.write("INSERT INTO PURCHASE_ORDERS (po_id, supplier_id, order_date, expected_delivery_date, actual_delivery_date, status, total_amount, notes, created_by, approved_by) VALUES\n")
    f.write(",\n".join(val_list(x) for x in pos) + ";\n\n")

    # Predictions
    preds = [
        (1, 1, 1, '2026-09-23', '2026-09-24', 45, 40, 50, None),
        (2, 1, 2, '2026-09-23', '2026-09-24', 30, 25, 35, None)
    ]
    f.write("INSERT INTO ML_MODELS (model_id, model_name, model_type, algorithm, version, file_path, trained_by) VALUES\n")
    f.write("(1, 'Demand_v1', 'Forecasting', 'RandomForest', '1.0', '/models/v1.pkl', 3);\n\n")
    
    f.write("INSERT INTO PREDICTIONS (prediction_id, model_id, product_id, prediction_date, forecast_date, predicted_demand, confidence_lower, confidence_upper, actual_demand) VALUES\n")
    f.write(",\n".join(val_list(x) for x in preds) + ";\n\n")

    # System alerts
    alerts = [
        (1, 'LOW_STOCK', 'HIGH', 'Low Stock Alert', 'Product Onion is running low.', 3, 0, 0, None),
        (2, 'EXPIRY', 'CRITICAL', 'Expiry Warning', 'Milk batches expiring soon.', 6, 0, 0, None)
    ]
    f.write("INSERT INTO SYSTEM_ALERTS (alert_id, alert_type, severity, title, message, product_id, is_read, is_acknowledged, acknowledged_by) VALUES\n")
    f.write(",\n".join(val_list(x) for x in alerts) + ";\n\n")

    f.write("SET FOREIGN_KEY_CHECKS = 1;\n")
    f.close()

if __name__ == '__main__':
    main()
