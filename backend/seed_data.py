import os
import random
from datetime import datetime, timedelta, date
from decimal import Decimal
import bcrypt

from models import db
from models.user import Role, Permission, RolePermission, User
from models.product import Category, Product
from models.supplier import Supplier, ProductSupplier
from models.inventory import InventoryLog, StockAdjustment
from models.sales import SalesTransaction, SalesTransactionItem
from models.procurement import PurchaseOrder, PurchaseOrderItem
from models.ml_model import MLModel, Prediction
from models.system import SystemAlert, AuditLog, StoreSetting


def seed_database(app, reset=False):
    """
    Seeds the database with comprehensive, production-grade initial data:
    1. Roles & Permissions (4 roles, 22 permissions, mapped)
    2. Users (8 users: admin, 2 managers, 3 cashiers, 2 stock clerks)
    3. Categories (15 Indian grocery categories)
    4. Products (80 real Indian grocery products with realistic MRP in INR)
    5. Suppliers (12 real Indian wholesale suppliers with correct field names)
    6. ProductSupplier mappings (with supply_price and lead_time_days)
    7. Sales Transactions (2 years / 730 days, ~3500 transactions, seasonality)
    8. Inventory Logs (~8000-10000 total: sales, restocks, adjustments)
    9. Purchase Orders (~120 POs: 70% RECEIVED, 15% PENDING, 15% CANCELLED)
    10. MLModel (3 records with metrics JSON)
    11. Predictions (top 30 products, next 30 days including 7/14/30 days)
    12. SystemAlerts (25 alerts: LOW_STOCK, OVERSTOCK, EXPIRING_SOON)
    13. AuditLogs (~50 audit entries across operations)
    """
    with app.app_context():
        print("=" * 60)
        print("Starting KiranaFlow Database Seeding...")
        print("=" * 60)

        if reset:
            print("[INFO] Reset requested. Dropping all existing database tables...")
            db.drop_all()

        db.create_all()

        now = datetime.utcnow()

        # =====================================================================
        # 1. ROLES & PERMISSIONS
        # =====================================================================
        try:
            print("\n[1/13] Seeding Roles & Permissions...")
            roles_spec = [
                ("Admin", "Full administrative access across all store systems"),
                ("Manager", "Store manager with access to inventory, reports, procurement, and staff"),
                ("Cashier", "Point of Sale (POS) checkout and sales transaction management"),
                ("StockClerk", "Inventory monitoring, stock adjustments, and goods receiving")
            ]

            roles_map = {}
            for r_name, r_desc in roles_spec:
                role = Role.query.filter_by(name=r_name).first()
                if not role:
                    role = Role(name=r_name, description=r_desc)
                    db.session.add(role)
                    db.session.flush()
                roles_map[r_name] = role

            permissions_spec = [
                ("view_users", "View system users and their profiles"),
                ("create_users", "Create new system user accounts"),
                ("edit_users", "Edit user profiles and access roles"),
                ("delete_users", "Deactivate or remove user accounts"),
                ("view_products", "Browse and search product catalogue"),
                ("create_products", "Add new products to catalogue"),
                ("edit_products", "Update product pricing and information"),
                ("delete_products", "Remove products from catalogue"),
                ("view_categories", "View product category hierarchy"),
                ("create_categories", "Create new product categories"),
                ("edit_categories", "Edit existing category details"),
                ("delete_categories", "Remove product categories"),
                ("view_sales", "View sales receipts and order history"),
                ("create_sales", "Process new POS sales transactions"),
                ("edit_sales", "Modify or process returns on sales transactions"),
                ("delete_sales", "Void or cancel sales transactions"),
                ("view_inventory", "View real-time stock levels and logs"),
                ("adjust_inventory", "Perform manual stock adjustments"),
                ("view_suppliers", "View wholesale suppliers directory"),
                ("edit_suppliers", "Create and edit supplier profiles"),
                ("view_reports", "Access sales, inventory, and ML analytics"),
                ("manage_settings", "Modify store configurations and preferences")
            ]

            perms_map = {}
            for p_name, p_desc in permissions_spec:
                perm = Permission.query.filter_by(name=p_name).first()
                if not perm:
                    perm = Permission(name=p_name, description=p_desc)
                    db.session.add(perm)
                    db.session.flush()
                perms_map[p_name] = perm

            # Role -> Permission mapping rules
            for r_name, role in roles_map.items():
                for p_name, perm in perms_map.items():
                    grant = False
                    if r_name == "Admin":
                        grant = True
                    elif r_name == "Manager":
                        # Manager gets all except delete_users and manage_settings
                        grant = p_name not in ("delete_users", "manage_settings")
                    elif r_name == "Cashier":
                        grant = p_name in ("view_products", "view_categories", "view_sales", "create_sales")
                    elif r_name == "StockClerk":
                        grant = p_name in (
                            "view_products", "edit_products", "view_categories",
                            "view_inventory", "adjust_inventory", "view_suppliers"
                        )

                    if grant:
                        rp = RolePermission.query.filter_by(role_id=role.id, permission_id=perm.id).first()
                        if not rp:
                            db.session.add(RolePermission(role_id=role.id, permission_id=perm.id))

            db.session.commit()
            print(f" -> Successfully seeded 4 Roles and {len(perms_map)} Permissions.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Roles & Permissions: {e}")

        # =====================================================================
        # 2. USERS (8 Users)
        # =====================================================================
        db_users = {}
        try:
            print("\n[2/13] Seeding Users...")
            users_spec = [
                ("admin", "admin@kiranaflow.com", "Admin"),
                ("manager1", "rajesh.manager@kiranaflow.com", "Manager"),
                ("manager2", "priya.manager@kiranaflow.com", "Manager"),
                ("cashier1", "amit.cashier@kiranaflow.com", "Cashier"),
                ("cashier2", "sneha.cashier@kiranaflow.com", "Cashier"),
                ("cashier3", "vikram.cashier@kiranaflow.com", "Cashier"),
                ("clerk1", "suresh.clerk@kiranaflow.com", "StockClerk"),
                ("clerk2", "pooja.clerk@kiranaflow.com", "StockClerk")
            ]

            for username, email, role_name in users_spec:
                user = User.query.filter_by(username=username).first()
                role_obj = roles_map.get(role_name)
                role_id = role_obj.id if role_obj else None
                if not user:
                    user = User(
                        username=username,
                        email=email,
                        role_id=role_id,
                        active=True,
                        created_at=now - timedelta(days=730)
                    )
                    user.set_password("password123")
                    db.session.add(user)
                    db.session.flush()
                db_users[username] = user

            db.session.commit()
            print(f" -> Successfully seeded {len(db_users)} Users with password 'password123'.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Users: {e}")

        # =====================================================================
        # 3. CATEGORIES (15 Indian Grocery Categories)
        # =====================================================================
        db_categories = {}
        try:
            print("\n[3/13] Seeding Categories...")
            categories_spec = [
                ("Dal & Pulses", "Staple lentils, whole pulses, and dried beans commonly cooked in Indian homes"),
                ("Rice & Grains", "Basmati rice, daily cooking rice, whole wheat, millets, and poha"),
                ("Atta & Flours", "Chakki fresh whole wheat atta, besan, maida, and semolina"),
                ("Edible Oils & Ghee", "Mustard oil, sunflower oil, groundnut oil, blended oils, and pure desi ghee"),
                ("Spices & Masalas", "Whole spices, ground spices, and blended traditional masalas"),
                ("Salt, Sugar & Jaggery", "Iodised vacuum salt, crystal salt, refined sugar, and natural jaggery"),
                ("Snacks & Namkeen", "Traditional Indian namkeens, bhujia, sev, papad, and potato chips"),
                ("Biscuits & Bakery", "Glucose, Marie, butter cookies, cream biscuits, and crispy rusks"),
                ("Beverages & Tea", "CTC leaf tea, green tea, instant filter coffee, and health drinks"),
                ("Dairy Products", "Pasteurised fresh milk, paneer, butter, cheese slices, and curd"),
                ("Dry Fruits & Nuts", "Premium almonds, cashew nuts, raisins, walnuts, and pistachios"),
                ("Instant & Packaged Foods", "Instant noodles, pasta, vermicelli, papad, and ready-to-eat meals"),
                ("Sauces, Spreads & Pickles", "Tomato ketchup, sauces, fruit jams, natural honey, and mango pickles"),
                ("Personal Care & Hygiene", "Bathing soaps, herbal shampoos, toothpastes, and hair oils"),
                ("Cleaning & Household", "Detergent powders, dishwash bars, and disinfectant floor cleaners")
            ]

            for c_name, c_desc in categories_spec:
                cat = Category.query.filter_by(name=c_name).first()
                if not cat:
                    cat = Category(name=c_name, description=c_desc)
                    db.session.add(cat)
                    db.session.flush()
                db_categories[c_name] = cat

            db.session.commit()
            print(f" -> Successfully seeded {len(db_categories)} Categories.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Categories: {e}")

        # =====================================================================
        # 4. PRODUCTS (80 Indian Grocery Products with Realistic MRPs in INR)
        # =====================================================================
        db_products = []
        try:
            print("\n[4/13] Seeding Products (80 Indian Grocery Products)...")
            products_spec = [
                # Dal & Pulses (6 items)
                ("Tata Sampann Toor Dal 1kg", "Dal & Pulses", 135.00, 168.00, 45, 15),
                ("Fortune Unpolished Moong Dal 1kg", "Dal & Pulses", 110.00, 138.00, 50, 15),
                ("24 Mantra Organic Chana Dal 1kg", "Dal & Pulses", 88.00, 115.00, 40, 12),
                ("Tata Sampann Urad Dal White 1kg", "Dal & Pulses", 140.00, 175.00, 35, 10),
                ("Rajdhani Masoor Dal 1kg", "Dal & Pulses", 85.00, 110.00, 55, 15),
                ("Catch Premium Kabuli Chana 1kg", "Dal & Pulses", 125.00, 155.00, 30, 10),

                # Rice & Grains (5 items)
                ("India Gate Basmati Rice Classic 5kg", "Rice & Grains", 490.00, 610.00, 60, 20),
                ("Daawat Rozana Super Basmati Rice 5kg", "Rice & Grains", 295.00, 375.00, 40, 15),
                ("Fortune Everyday Basmati Rice 1kg", "Rice & Grains", 68.00, 85.00, 80, 25),
                ("BB Royal Sona Masoori Raw Rice 5kg", "Rice & Grains", 240.00, 305.00, 50, 15),
                ("Rajdhani Thick Poha 1kg", "Rice & Grains", 45.00, 60.00, 70, 20),

                # Atta & Flours (5 items)
                ("Aashirvaad Shudh Chakki Atta 5kg", "Atta & Flours", 205.00, 248.00, 6, 20), # Low stock
                ("Fortune Chakki Fresh Atta 5kg", "Atta & Flours", 190.00, 230.00, 65, 20),
                ("Rajdhani Besan (Gram Flour) 1kg", "Atta & Flours", 72.00, 92.00, 50, 15),
                ("Fortune Maida (Refined Flour) 1kg", "Atta & Flours", 36.00, 48.00, 60, 15),
                ("Rajdhani Sooji (Semolina) 1kg", "Atta & Flours", 40.00, 52.00, 55, 15),

                # Edible Oils & Ghee (6 items)
                ("Fortune Sunlite Sunflower Oil 1L Pouch", "Edible Oils & Ghee", 120.00, 148.00, 5, 25), # Low stock
                ("Fortune Kachi Ghani Mustard Oil 1L Pouch", "Edible Oils & Ghee", 132.00, 162.00, 75, 20),
                ("Emami Healthy & Tasty Mustard Oil 1L", "Edible Oils & Ghee", 126.00, 154.00, 60, 15),
                ("Saffola Gold Pro Healthy Blend Oil 1L", "Edible Oils & Ghee", 158.00, 192.00, 80, 20),
                ("Amul Pure Ghee 1L Tin", "Edible Oils & Ghee", 530.00, 625.00, 4, 15), # Low stock
                ("Mother Dairy Desi Ghee 500ml", "Edible Oils & Ghee", 270.00, 320.00, 45, 12),

                # Spices & Masalas (6 items)
                ("Everest Turmeric Powder (Haldi) 200g", "Spices & Masalas", 42.00, 56.00, 90, 20),
                ("MDH Deggi Mirch Powder 100g", "Spices & Masalas", 70.00, 90.00, 85, 20),
                ("Catch Coriander Powder (Dhania) 200g", "Spices & Masalas", 38.00, 52.00, 80, 20),
                ("Everest Garam Masala 100g", "Spices & Masalas", 66.00, 86.00, 8, 20), # Low stock
                ("Catch Cumin Seeds (Jeera) 100g", "Spices & Masalas", 46.00, 62.00, 70, 15),
                ("MDH Kitchen King Masala 100g", "Spices & Masalas", 62.00, 80.00, 75, 15),

                # Salt, Sugar & Jaggery (5 items)
                ("Tata Salt Vacuum Evaporated Iodised 1kg", "Salt, Sugar & Jaggery", 21.00, 28.00, 9, 30), # Low stock
                ("Aashirvaad Himalayan Pink Salt 1kg", "Salt, Sugar & Jaggery", 78.00, 105.00, 45, 12),
                ("Madhur Pure & Hygienic Sugar 1kg", "Salt, Sugar & Jaggery", 42.00, 54.00, 220, 25), # Overstock
                ("Dhampure Natural Organic Jaggery 1kg", "Salt, Sugar & Jaggery", 82.00, 110.00, 40, 10),
                ("Trust Classic Pure White Sugar 5kg", "Salt, Sugar & Jaggery", 205.00, 255.00, 50, 15),

                # Snacks & Namkeen (6 items)
                ("Haldiram's Nagpur Aloo Bhujia 400g", "Snacks & Namkeen", 88.00, 112.00, 150, 25), # Overstock
                ("Bikaji Bhujia Sev 400g", "Snacks & Namkeen", 84.00, 108.00, 70, 20),
                ("Haldiram's Khatta Meetha Mixture 400g", "Snacks & Namkeen", 80.00, 102.00, 65, 20),
                ("Haldiram's Moong Dal Namkeen 350g", "Snacks & Namkeen", 92.00, 118.00, 60, 15),
                ("Lay's India's Magic Masala Chips 50g", "Snacks & Namkeen", 15.00, 20.00, 120, 30),
                ("Kurkure Masala Munch 85g", "Snacks & Namkeen", 15.00, 20.00, 115, 30),

                # Biscuits & Bakery (5 items)
                ("Parle-G Gold Biscuits 1kg Family Pack", "Biscuits & Bakery", 72.00, 88.00, 180, 25), # Overstock
                ("Britannia Good Day Butter Cookies 200g", "Biscuits & Bakery", 34.00, 44.00, 95, 25),
                ("Sunfeast Dark Fantasy Choco Fills 300g", "Biscuits & Bakery", 104.00, 135.00, 55, 15),
                ("Britannia Marie Gold Biscuits 300g", "Biscuits & Bakery", 34.00, 44.00, 90, 20),
                ("Britannia Toastea Premium Bake Rusk 400g", "Biscuits & Bakery", 48.00, 62.00, 60, 15),

                # Beverages & Tea (6 items)
                ("Brooke Bond Red Label Tea 500g", "Beverages & Tea", 218.00, 268.00, 135, 25), # Overstock
                ("Tata Tea Gold 500g", "Beverages & Tea", 248.00, 305.00, 70, 20),
                ("Wagh Bakri Premium Leaf Tea 500g", "Beverages & Tea", 225.00, 278.00, 65, 15),
                ("Nescafe Classic Instant Coffee 100g Jar", "Beverages & Tea", 162.00, 205.00, 50, 15),
                ("Bru Instant Coffee 100g Pouch", "Beverages & Tea", 124.00, 155.00, 55, 15),
                ("Cadbury Bournvita Health Drink 500g", "Beverages & Tea", 198.00, 245.00, 45, 12),

                # Dairy Products (5 items)
                ("Amul Taaza Homogenised Toned Milk 1L", "Dairy Products", 60.00, 72.00, 40, 15),
                ("Amul Pasteurised Salted Butter 500g", "Dairy Products", 232.00, 270.00, 50, 15),
                ("Mother Dairy Classic Paneer 200g", "Dairy Products", 72.00, 88.00, 35, 12),
                ("Britannia Cheese Slices 200g (10 Slices)", "Dairy Products", 115.00, 142.00, 40, 12),
                ("Milky Mist Fresh Curd 400g Pouch", "Dairy Products", 28.00, 36.00, 35, 10),

                # Dry Fruits & Nuts (5 items)
                ("BB Royal California Almonds 500g", "Dry Fruits & Nuts", 395.00, 485.00, 95, 15), # Overstock
                ("Happilo Premium Whole Cashews 500g", "Dry Fruits & Nuts", 435.00, 535.00, 45, 12),
                ("BB Royal Golden Raisins (Kishmish) 500g", "Dry Fruits & Nuts", 145.00, 192.00, 50, 15),
                ("Nutraj Premium Walnut Kernels 250g", "Dry Fruits & Nuts", 285.00, 365.00, 35, 10),
                ("Happilo Roasted Salted Pistachios 200g", "Dry Fruits & Nuts", 220.00, 280.00, 40, 10),

                # Instant & Packaged Foods (5 items)
                ("Maggi 2-Minute Masala Noodles 280g (4-Pack)", "Instant & Packaged Foods", 42.00, 54.00, 10, 35), # Low stock
                ("Sunfeast Yippee Magic Masala Noodles 260g", "Instant & Packaged Foods", 39.00, 50.00, 80, 25),
                ("Bambino Roasted Vermicelli 400g", "Instant & Packaged Foods", 34.00, 46.00, 65, 15),
                ("Lijjat Moong Papad 200g", "Instant & Packaged Foods", 52.00, 68.00, 75, 20),
                ("MTR Ready to Eat Paneer Butter Masala 300g", "Instant & Packaged Foods", 100.00, 130.00, 40, 10),

                # Sauces, Spreads & Pickles (5 items)
                ("Kissan Fresh Tomato Ketchup 950g", "Sauces, Spreads & Pickles", 102.00, 130.00, 50, 15),
                ("Maggi Rich Tomato Sauce 1kg Pouch", "Sauces, Spreads & Pickles", 90.00, 115.00, 55, 15),
                ("Kissan Mixed Fruit Jam 500g Jar", "Sauces, Spreads & Pickles", 132.00, 168.00, 45, 12),
                ("Dabur 100% Pure Honey 500g Glass Jar", "Sauces, Spreads & Pickles", 182.00, 230.00, 40, 12),
                ("Mother's Recipe Mango Pickle 500g", "Sauces, Spreads & Pickles", 80.00, 105.00, 60, 15),

                # Personal Care & Hygiene (5 items)
                ("Dettol Original Bathing Soap 125g (Pack of 4)", "Personal Care & Hygiene", 136.00, 175.00, 65, 20),
                ("Lifebuoy Total 10 Soap Bar 125g (Pack of 4)", "Personal Care & Hygiene", 105.00, 135.00, 70, 20),
                ("Head & Shoulders Anti-Dandruff Shampoo 180ml", "Personal Care & Hygiene", 142.00, 185.00, 50, 15),
                ("Colgate Strong Teeth Dental Cream 300g", "Personal Care & Hygiene", 120.00, 155.00, 80, 20),
                ("Bajaj Almond Drops Hair Oil 200ml", "Personal Care & Hygiene", 98.00, 128.00, 55, 15),

                # Cleaning & Household (5 items)
                ("Surf Excel Easy Wash Detergent Powder 1kg", "Cleaning & Household", 112.00, 142.00, 5, 25), # Low stock
                ("Ariel Matic Top Load Detergent Powder 1kg", "Cleaning & Household", 188.00, 235.00, 45, 15),
                ("Vim Lemon Dishwash Gel 500ml Bottle", "Cleaning & Household", 86.00, 110.00, 75, 20),
                ("Lizol Disinfectant Floor Cleaner Citrus 1L", "Cleaning & Household", 160.00, 205.00, 120, 20), # Overstock
                ("Harpic Power Plus Toilet Cleaner 500ml", "Cleaning & Household", 78.00, 102.00, 70, 20)
            ]

            for idx, (p_name, cat_name, cost, price, stock, reorder) in enumerate(products_spec):
                sku = f"SKU-IN-{idx+1:03d}"
                barcode = f"89010300{idx+1:04d}"
                cat = db_categories.get(cat_name)
                cat_id = cat.id if cat else None

                prod = Product.query.filter_by(sku=sku).first()
                if not prod:
                    prod = Product(
                        name=p_name,
                        sku=sku,
                        barcode=barcode,
                        category_id=cat_id,
                        price=price,
                        cost=cost,
                        stock_quantity=stock,
                        reorder_level=reorder,
                        created_at=now - timedelta(days=730)
                    )
                    db.session.add(prod)
                    db.session.flush()
                db_products.append(prod)

            db.session.commit()
            print(f" -> Successfully seeded {len(db_products)} Products.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Products: {e}")

        # =====================================================================
        # 5. SUPPLIERS (12 Real Indian Wholesale FMCG Suppliers)
        # =====================================================================
        db_suppliers = []
        try:
            print("\n[5/13] Seeding Suppliers (12 Wholesale Suppliers)...")
            suppliers_spec = [
                ("Metro Cash & Carry India Pvt Ltd", "Vikramaditya Singhania", "orders@metrocashcarry.in", "+91 98201 11223", "Plot 1-B, APMC Market Yard, Vashi, Navi Mumbai, Maharashtra 400705"),
                ("Udaan B2B Wholesale Commerce", "Sandeep Goyal", "supply@udaan-trade.com", "+91 98302 22334", "Building 4A, Indiqube Gamma, Outer Ring Road, Bengaluru, Karnataka 560103"),
                ("Reliance Retail Wholesale Depot", "Kishore Ambani", "b2b.support@relianceretail.com", "+91 98403 33445", "Reliance Corporate Park, Thane-Belapur Road, Ghansoli, Navi Mumbai 400701"),
                ("JioMart Wholesale Distribution Hub", "Anand Deshmukh", "wholesales@jiomartdist.in", "+91 98504 44556", "Godown 12, Transport Nagar, Bhiwandi, Maharashtra 421302"),
                ("ITC FMCG Distribution Network", "Subhash Banerjee", "b2b@itclimited.in", "+91 98605 55667", "Virginia House, 37 J.L. Nehru Road, Kolkata, West Bengal 700071"),
                ("Hindustan Unilever Regional Depot", "Pooja Venkataraman", "orders@hulwholesale.in", "+91 98706 66778", "Unilever House, B.D. Sawant Marg, Chakala, Andheri East, Mumbai 400099"),
                ("Tata Consumer Products Depot", "Naveen Nambiar", "trade@tataconsumer.com", "+91 98807 77889", "11/1 Palace Road, Vasanth Nagar, Bengaluru, Karnataka 560052"),
                ("Adani Wilmar Edible Oils Supply", "Haresh Patel", "fmcg.trade@adaniwilmar.com", "+91 98908 88990", "Fortune House, Near Navrangpura Railway Crossing, Ahmedabad, Gujarat 380009"),
                ("Amul GCMMF Regional Dairy Depot", "Bhavesh Mehta", "sales@amul.coop", "+91 98119 99001", "Amul Dairy Road, Anand, Gujarat 388001"),
                ("Britannia Distribution Agency", "Rohit Mukherjee", "distributors@britannia.co.in", "+91 98220 00112", "5/1A Hungerford Street, Kolkata, West Bengal 700017"),
                ("Nestle India Wholesale Logistics", "Karan Kapoor", "northtrade@in.nestle.com", "+91 98331 11223", "Nestle House, Jacaranda Marg, DLF Phase II, Gurugram, Haryana 122002"),
                ("Dabur & Marico Regional Stockist", "Sunil Aggarwal", "stockist@ayurconsumer.in", "+91 98442 22334", "8/3 Asaf Ali Road, Daryaganj, New Delhi, Delhi 110002")
            ]

            for s_name, contact, email, phone, addr in suppliers_spec:
                sup = Supplier.query.filter_by(name=s_name).first()
                if not sup:
                    sup = Supplier(
                        name=s_name,
                        contact_person=contact,
                        email=email,
                        phone=phone,
                        address=addr,
                        created_at=now - timedelta(days=730)
                    )
                    db.session.add(sup)
                    db.session.flush()
                db_suppliers.append(sup)

            db.session.commit()
            print(f" -> Successfully seeded {len(db_suppliers)} Suppliers.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Suppliers: {e}")

        # =====================================================================
        # 6. PRODUCT-SUPPLIER MAPPINGS (with supply_price and lead_time_days)
        # =====================================================================
        try:
            print("\n[6/13] Seeding Product-Supplier Mappings...")
            mapping_count = 0
            cat_preferred_suppliers = {
                "Dal & Pulses": [0, 1, 2],
                "Rice & Grains": [0, 1, 2],
                "Atta & Flours": [4, 7, 0],
                "Edible Oils & Ghee": [7, 8, 0],
                "Spices & Masalas": [6, 1, 0],
                "Salt, Sugar & Jaggery": [6, 2, 1],
                "Snacks & Namkeen": [2, 3, 4],
                "Biscuits & Bakery": [9, 4, 3],
                "Beverages & Tea": [6, 5, 10],
                "Dairy Products": [8, 9, 0],
                "Dry Fruits & Nuts": [2, 0, 1],
                "Instant & Packaged Foods": [10, 4, 1],
                "Sauces, Spreads & Pickles": [5, 10, 11],
                "Personal Care & Hygiene": [5, 11, 3],
                "Cleaning & Household": [5, 2, 3]
            }

            for prod in db_products:
                category_name = prod.category.name if prod.category else "Dal & Pulses"
                preferred_indices = cat_preferred_suppliers.get(category_name, [0, 1, 2])
                supplier_indices = preferred_indices[:2]

                for s_idx in supplier_indices:
                    if s_idx < len(db_suppliers):
                        supplier = db_suppliers[s_idx]
                        ps = ProductSupplier.query.filter_by(product_id=prod.id, supplier_id=supplier.id).first()
                        if not ps:
                            supply_price = round(float(prod.cost) * random.uniform(0.97, 1.02), 2)
                            lead_days = random.choice([2, 3, 4, 5, 7])
                            ps = ProductSupplier(
                                product_id=prod.id,
                                supplier_id=supplier.id,
                                supply_price=supply_price,
                                lead_time_days=lead_days
                            )
                            db.session.add(ps)
                            mapping_count += 1

            db.session.commit()
            print(f" -> Successfully seeded {mapping_count} ProductSupplier mappings.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding ProductSupplier mappings: {e}")

        # Setup stock simulation state for inventory logs and stock levels
        simulated_stock = {p.id: p.stock_quantity for p in db_products}
        all_inventory_logs = []

        # =====================================================================
        # 9. PURCHASE ORDERS (~120 POs across 2 years)
        # Seeded before sales so restocks can be matched into inventory logs
        # =====================================================================
        db_pos = []
        try:
            print("\n[9/13] Seeding Purchase Orders (~120 POs)...")
            if PurchaseOrder.query.first():
                db_pos = PurchaseOrder.query.all()
                print(f" -> Purchase Orders already exist ({len(db_pos)} found). Skipping creation.")
            else:
                manager_users = [u for u in db_users.values() if u.role and u.role.name in ("Manager", "Admin")]
                if not manager_users:
                    manager_users = list(db_users.values())

                # Distribution: ~70% RECEIVED (85), ~15% PENDING (18), ~15% CANCELLED (17) = 120 total
                statuses = ["RECEIVED"] * 85 + ["PENDING"] * 18 + ["CANCELLED"] * 17
                random.seed(42) # Reproducible realistic distribution
                random.shuffle(statuses)

                po_dates = []
                for i in range(120):
                    # Spread evenly over 730 days with some randomness
                    day_offset = int((i / 120.0) * 725) + random.randint(0, 3)
                    day_offset = min(729, day_offset)
                    po_dates.append(day_offset)

                # Sort ascending so older POs happen first
                po_dates.sort()

                # Ensure recent POs (last 10 days) have higher probability of PENDING
                for i in range(120):
                    days_ago = 729 - po_dates[i]
                    if days_ago <= 10 and statuses[i] == "RECEIVED":
                        statuses[i] = "PENDING"

                for i in range(120):
                    days_ago = 729 - po_dates[i]
                    order_dt = now - timedelta(days=days_ago, hours=random.randint(9, 17), minutes=random.randint(0, 59))
                    lead_days = random.randint(2, 6)
                    expected_deliv_dt = order_dt + timedelta(days=lead_days)
                    po_status = statuses[i]

                    supplier = random.choice(db_suppliers)
                    user = random.choice(manager_users)

                    po = PurchaseOrder(
                        supplier_id=supplier.id,
                        user_id=user.id,
                        order_date=order_dt,
                        expected_delivery_date=expected_deliv_dt,
                        status=po_status,
                        total_cost=0.0
                    )
                    db.session.add(po)
                    db.session.flush()

                    # 3 to 7 products per PO
                    po_products = random.sample(db_products, random.randint(3, 7))
                    po_total_cost = 0.0

                    for prod in po_products:
                        qty = random.randint(25, 80)
                        unit_cost = prod.cost
                        rec_qty = qty if po_status == "RECEIVED" else 0

                        item = PurchaseOrderItem(
                            purchase_order_id=po.id,
                            product_id=prod.id,
                            quantity=qty,
                            unit_cost=unit_cost,
                            received_quantity=rec_qty
                        )
                        db.session.add(item)
                        po_total_cost += float(unit_cost) * qty

                        # If RECEIVED, create RESTOCK inventory log
                        if po_status == "RECEIVED":
                            current_level = simulated_stock[prod.id] + rec_qty
                            simulated_stock[prod.id] = current_level
                            restock_log = InventoryLog(
                                product_id=prod.id,
                                transaction_type="RESTOCK",
                                quantity_changed=rec_qty,
                                new_quantity=current_level,
                                reference_id=f"PO-{po.id:04d}",
                                notes=f"Restocked {rec_qty} units from {supplier.name} (PO #{po.id})",
                                created_at=expected_deliv_dt
                            )
                            all_inventory_logs.append(restock_log)

                    po.total_cost = round(po_total_cost, 2)
                    db_pos.append(po)

                db.session.commit()
                print(f" -> Successfully seeded {len(db_pos)} Purchase Orders (70% RECEIVED, 15% PENDING, 15% CANCELLED).")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Purchase Orders: {e}")

        # =====================================================================
        # 7. SALES TRANSACTIONS (2 Years, ~3500 Transactions)
        # 8. INVENTORY LOGS (Sales logs generated synchronously)
        # =====================================================================
        sales_count = 0
        sale_items_count = 0
        try:
            print("\n[7/13] Seeding Sales Transactions (2 Years / 730 Days, ~3500 Transactions)...")
            if SalesTransaction.query.first():
                sales_count = SalesTransaction.query.count()
                print(f" -> Sales Transactions already exist ({sales_count} found). Skipping creation.")
            else:
                cashier_users = [u for u in db_users.values() if u.role and u.role.name == "Cashier"]
                if not cashier_users:
                    cashier_users = list(db_users.values())

                start_date = now - timedelta(days=730)

                # Pre-calculate daily weights:
                # Weekend 30-50% more (1.4x)
                # Festival months (Oct, Nov, Mar, Aug, Sep) 40-60% more (1.5x)
                weights = []
                for day_idx in range(730):
                    cur_day = start_date + timedelta(days=day_idx)
                    weekday = cur_day.weekday() # 5=Sat, 6=Sun
                    month = cur_day.month

                    w = 1.0
                    if weekday in (5, 6):
                        w *= 1.40 # Weekend boost
                    if month in (3, 8, 9, 10, 11):
                        w *= 1.50 # Festival season boost
                    weights.append(w)

                total_weight = sum(weights)
                target_sales = 3500
                scale = target_sales / total_weight

                # Distribute ~3500 transactions across 730 days
                daily_tx_counts = []
                for w in weights:
                    expected = w * scale
                    count = int(expected) + (1 if random.random() < (expected - int(expected)) else 0)
                    daily_tx_counts.append(max(1, count))

                # Fine tune to ensure around 3500
                diff = target_sales - sum(daily_tx_counts)
                if diff != 0:
                    step = 1 if diff > 0 else -1
                    for _ in range(abs(diff)):
                        idx = random.randint(0, 729)
                        if step > 0 or daily_tx_counts[idx] > 1:
                            daily_tx_counts[idx] += step

                txn_counter = 1

                for day_idx in range(730):
                    cur_day = start_date + timedelta(days=day_idx)
                    tx_today = daily_tx_counts[day_idx]

                    for _ in range(tx_today):
                        txn_hour = random.randint(9, 21)
                        txn_minute = random.randint(0, 59)
                        txn_second = random.randint(0, 59)
                        txn_dt = cur_day.replace(hour=txn_hour, minute=txn_minute, second=txn_second)

                        # Payment method: CASH(40%), UPI(35%), CARD(25%)
                        pay_method = random.choices(["CASH", "UPI", "CARD"], weights=[40, 35, 25])[0]
                        cashier = random.choice(cashier_users)
                        receipt_num = f"REC-{cur_day.strftime('%Y%m%d')}-{txn_counter:05d}"

                        txn = SalesTransaction(
                            transaction_date=txn_dt,
                            total_amount=0.0,
                            payment_method=pay_method,
                            cashier_id=cashier.id,
                            receipt_number=receipt_num
                        )
                        db.session.add(txn)
                        db.session.flush()

                        # 1-8 items per transaction, weighted toward 2-4 items (avg ~2.5 items)
                        num_items = random.choices([1, 2, 3, 4, 5, 6, 7, 8], weights=[24, 34, 21, 11, 5, 3, 1, 1])[0]
                        selected_prods = random.sample(db_products, num_items)

                        txn_total = 0.0
                        for prod in selected_prods:
                            # Quantity 1 to 4
                            qty = random.choices([1, 2, 3, 4], weights=[60, 26, 10, 4])[0]
                            unit_p = float(prod.price)
                            subtot = round(qty * unit_p, 2)

                            item = SalesTransactionItem(
                                transaction_id=txn.id,
                                product_id=prod.id,
                                quantity=qty,
                                unit_price=unit_p,
                                subtotal=subtot
                            )
                            db.session.add(item)
                            txn_total += subtot
                            sale_items_count += 1

                            # Inventory Log for this sale
                            current_level = max(5, simulated_stock[prod.id] - qty)
                            simulated_stock[prod.id] = current_level

                            sale_log = InventoryLog(
                                product_id=prod.id,
                                transaction_type="SALE",
                                quantity_changed=-qty,
                                new_quantity=current_level,
                                reference_id=receipt_num,
                                notes=f"Sold {qty} units at POS receipt #{receipt_num}",
                                created_at=txn_dt
                            )
                            all_inventory_logs.append(sale_log)

                        txn.total_amount = round(txn_total, 2)
                        sales_count += 1
                        txn_counter += 1

                    if (day_idx + 1) % 50 == 0:
                        db.session.commit()

                db.session.commit()
                print(f" -> Successfully seeded {sales_count} Sales Transactions with {sale_items_count} items.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Sales Transactions: {e}")

        # =====================================================================
        # 8. INVENTORY LOGS (Batch commit sales + restocks + adjustments)
        # Target: ~8000-10000 total
        # =====================================================================
        try:
            print(f"\n[8/13] Seeding Inventory Logs (Matching sales, restocks & adjustments)...")
            if InventoryLog.query.first():
                existing_logs = InventoryLog.query.count()
                print(f" -> Inventory Logs already exist ({existing_logs} found). Skipping creation.")
            else:
                # Add ~60 realistic inventory adjustment logs (damaged goods, audit corrections)
                adjustment_reasons = [
                    "Packaging damaged in aisle during shelf stocking",
                    "Moisture damage during monsoon storage inspection",
                    "Product container seal leak detected at shelf audit",
                    "Customer return inspected and written off",
                    "Routine monthly physical count reconciliation adjustment"
                ]

                for i in range(65):
                    prod = random.choice(db_products)
                    adj_date = now - timedelta(days=random.randint(1, 720), hours=random.randint(10, 18))
                    qty_lost = random.randint(1, 3)
                    current_level = max(4, simulated_stock[prod.id] - qty_lost)
                    simulated_stock[prod.id] = current_level

                    adj_log = InventoryLog(
                        product_id=prod.id,
                        transaction_type="ADJUSTMENT",
                        quantity_changed=-qty_lost,
                        new_quantity=current_level,
                        reference_id=f"ADJ-{i+1:04d}",
                        notes=f"{random.choice(adjustment_reasons)} (-{qty_lost} units)",
                        created_at=adj_date
                    )
                    all_inventory_logs.append(adj_log)

                # Insert all logs in fast batches
                batch_size = 500
                for i in range(0, len(all_inventory_logs), batch_size):
                    batch = all_inventory_logs[i:i + batch_size]
                    db.session.add_all(batch)
                    db.session.commit()

                # Align product final stock levels to realistic targets for alerts
                for p in db_products:
                    if p.stock_quantity < p.reorder_level:
                        # Keep low stock items low (5 to 9 units)
                        p.stock_quantity = random.randint(4, 9)
                    elif p.stock_quantity > 140:
                        # Keep overstock items high (150 to 220 units)
                        p.stock_quantity = random.randint(145, 215)
                    else:
                        p.stock_quantity = random.randint(35, 95)
                db.session.commit()

                print(f" -> Successfully seeded {len(all_inventory_logs)} total Inventory Logs.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Inventory Logs: {e}")

        # =====================================================================
        # 10. ML MODEL (3 Records with Metrics JSON)
        # =====================================================================
        active_model = None
        try:
            print("\n[10/13] Seeding ML Models (3 records with metrics JSON)...")
            models_spec = [
                (
                    "DemandForecaster-LightGBM",
                    "v2.1.0",
                    "Gradient Boosted Decision Tree model trained on 2-year daily POS transactions, weekday and festival features.",
                    True,
                    now - timedelta(days=2),
                    {
                        "algorithm": "LightGBM Regressor",
                        "r2_score": 0.914,
                        "rmse": 4.12,
                        "mae": 2.85,
                        "mape": 8.7,
                        "accuracy_pct": 91.3,
                        "features": ["lag_1", "lag_7", "rolling_mean_7", "is_weekend", "is_festival", "mrp_price"],
                        "training_records": 3500
                    }
                ),
                (
                    "DemandForecaster-Prophet",
                    "v1.4.0",
                    "Facebook Prophet additive time-series forecasting model with custom Indian holiday and festival seasonality.",
                    False,
                    now - timedelta(days=16),
                    {
                        "algorithm": "Prophet",
                        "r2_score": 0.862,
                        "rmse": 5.48,
                        "mae": 3.92,
                        "mape": 12.3,
                        "accuracy_pct": 87.7,
                        "seasonalities": ["weekly", "yearly", "festivals"],
                        "training_records": 3200
                    }
                ),
                (
                    "DemandForecaster-SARIMAX",
                    "v1.0.0",
                    "Seasonal Autoregressive Integrated Moving Average baseline model for supermarket inventory demand.",
                    False,
                    now - timedelta(days=45),
                    {
                        "algorithm": "SARIMAX(1,1,1)(1,1,1,7)",
                        "r2_score": 0.785,
                        "rmse": 7.31,
                        "mae": 5.15,
                        "mape": 16.1,
                        "accuracy_pct": 83.9,
                        "training_records": 2800
                    }
                )
            ]

            for m_name, m_ver, m_desc, is_act, trained_dt, metrics_data in models_spec:
                m_obj = MLModel.query.filter_by(name=m_name, version=m_ver).first()
                if not m_obj:
                    m_obj = MLModel(
                        name=m_name,
                        version=m_ver,
                        description=m_desc,
                        is_active=is_act,
                        trained_at=trained_dt,
                        metrics=metrics_data
                    )
                    db.session.add(m_obj)
                    db.session.flush()
                if is_act:
                    active_model = m_obj

            db.session.commit()
            print(f" -> Successfully seeded 3 ML Models (Active: {active_model.name if active_model else 'None'}).")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding ML Models: {e}")

        # =====================================================================
        # 11. PREDICTIONS (Top 30 products, next 30 days including 7/14/30)
        # Model schema: model_id, product_id, predicted_date, predicted_demand, created_at
        # CRITICAL: NO confidence_score field!
        # =====================================================================
        try:
            print("\n[11/13] Seeding Predictions (Top 30 Products, next 30 days)...")
            pred_count = 0
            model_id = active_model.id if active_model else 1
            top_products = db_products[:30]

            for prod in top_products:
                base_daily_demand = random.uniform(15.0, 45.0)
                for day_offset in range(1, 31):
                    target_dt = now + timedelta(days=day_offset)
                    target_date = target_dt.date()

                    # Weekend factor (30-40% increase)
                    day_mult = 1.35 if target_dt.weekday() in (5, 6) else 1.0
                    pred_demand = round(base_daily_demand * day_mult * random.uniform(0.92, 1.08), 2)

                    pred = Prediction.query.filter_by(
                        model_id=model_id,
                        product_id=prod.id,
                        predicted_date=target_date
                    ).first()

                    if not pred:
                        pred = Prediction(
                            model_id=model_id,
                            product_id=prod.id,
                            predicted_date=target_date,
                            predicted_demand=pred_demand,
                            created_at=now
                        )
                        db.session.add(pred)
                        pred_count += 1

            db.session.commit()
            print(f" -> Successfully seeded {pred_count} Predictions for top 30 products.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Predictions: {e}")

        # =====================================================================
        # 12. SYSTEM ALERTS (25 Alerts: LOW_STOCK, OVERSTOCK, EXPIRING_SOON)
        # =====================================================================
        try:
            print("\n[12/13] Seeding System Alerts (25 Realistic Alerts)...")
            alerts_spec = [
                # LOW_STOCK alerts (9 alerts)
                ("LOW_STOCK", "Critical stock level: Tata Sampann Toor Dal 1kg inventory down to 6 units (Reorder threshold: 15).", False, 2),
                ("LOW_STOCK", "Urgent replenishment needed: Fortune Sunlite Sunflower Oil 1L Pouch at 5 units (Reorder threshold: 25).", False, 4),
                ("LOW_STOCK", "Low stock warning: Amul Pure Ghee 1L Tin has only 4 units remaining (Reorder threshold: 15).", False, 6),
                ("LOW_STOCK", "Inventory low: Aashirvaad Shudh Chakki Atta 5kg at 6 units (Reorder threshold: 20).", False, 8),
                ("LOW_STOCK", "Depleted stock: Everest Garam Masala 100g at 8 units (Reorder threshold: 20).", True, 14),
                ("LOW_STOCK", "Low stock alert: Tata Salt Vacuum Evaporated Iodised 1kg at 9 units (Reorder threshold: 30).", False, 18),
                ("LOW_STOCK", "Fast moving item low: Maggi 2-Minute Masala Noodles 280g at 10 units (Reorder threshold: 35).", False, 22),
                ("LOW_STOCK", "Stock depleted: Surf Excel Easy Wash Detergent Powder 1kg at 5 units (Reorder threshold: 25).", True, 30),
                ("LOW_STOCK", "Low inventory: Catch Premium Kabuli Chana 1kg at 7 units (Reorder threshold: 15).", True, 48),

                # EXPIRING_SOON alerts (8 alerts)
                ("EXPIRING_SOON", "Batch MP-2026-A of Mother Dairy Classic Paneer 200g expires in 3 days (14 units remaining).", False, 1),
                ("EXPIRING_SOON", "Milky Mist Fresh Curd 400g Pouch batch MM-09 expires in 4 days (18 units on shelf).", False, 3),
                ("EXPIRING_SOON", "Amul Taaza Homogenised Toned Milk 1L batch AT-772 expires in 5 days (15 units remaining).", False, 5),
                ("EXPIRING_SOON", "Britannia Cheese Slices 200g batch BCS-88 expires in 12 days (10 packs in chiller).", True, 12),
                ("EXPIRING_SOON", "Mother's Recipe Mango Pickle 500g batch MRP-44 best before date within 20 days (8 units).", False, 16),
                ("EXPIRING_SOON", "MTR Ready to Eat Paneer Butter Masala 300g batch MTR-22 near shelf-life end in 25 days.", True, 24),
                ("EXPIRING_SOON", "Kissan Fresh Tomato Ketchup 950g batch KTK-105 expires within 30 days (12 bottles).", True, 36),
                ("EXPIRING_SOON", "Britannia Toastea Premium Bake Rusk 400g batch BTR-19 best before date in 28 days.", False, 40),

                # OVERSTOCK alerts (8 alerts)
                ("OVERSTOCK", "High inventory holding: Madhur Pure & Hygienic Sugar 1kg at 220 units (Normal maximum: 70).", False, 5),
                ("OVERSTOCK", "Excess stock detected: Parle-G Gold Biscuits 1kg Family Pack at 180 units (Normal maximum: 60).", False, 10),
                ("OVERSTOCK", "Overstock notice: Haldiram's Nagpur Aloo Bhujia 400g at 150 units in backroom (Normal maximum: 50).", True, 15),
                ("OVERSTOCK", "Capital tied up: Brooke Bond Red Label Tea 500g at 135 units (Normal maximum: 45).", False, 20),
                ("OVERSTOCK", "Storage constraint: Lizol Disinfectant Floor Cleaner Citrus 1L at 120 units (Normal maximum: 40).", True, 28),
                ("OVERSTOCK", "Excess inventory: BB Royal California Almonds 500g at 95 units (Value: ₹37,525, Normal: 30).", False, 32),
                ("OVERSTOCK", "Overstock alert: Lay's India's Magic Masala Chips 50g at 120 units (Normal maximum: 60).", True, 45),
                ("OVERSTOCK", "Bulk holding: India Gate Basmati Rice Classic 5kg at 60 units (Normal maximum: 25).", False, 52)
            ]

            alerts_count = 0
            for a_type, msg, is_r, hours_ago in alerts_spec:
                alert = SystemAlert.query.filter_by(message=msg).first()
                if not alert:
                    alert = SystemAlert(
                        alert_type=a_type,
                        message=msg,
                        is_read=is_r,
                        created_at=now - timedelta(hours=hours_ago)
                    )
                    db.session.add(alert)
                    alerts_count += 1

            db.session.commit()
            print(f" -> Successfully seeded {alerts_count} System Alerts (LOW_STOCK, OVERSTOCK, EXPIRING_SOON).")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding System Alerts: {e}")

        # =====================================================================
        # 13. AUDIT LOGS (~50 Entries)
        # =====================================================================
        try:
            print("\n[13/13] Seeding Audit Logs (~50 entries)...")
            if AuditLog.query.first():
                existing_audit = AuditLog.query.count()
                print(f" -> Audit Logs already exist ({existing_audit} found). Skipping creation.")
            else:
                audit_events = [
                    (1, "USER_LOGIN", "User", 1, "Admin user logged in via Web UI from IP 192.168.1.10", 60),
                    (1, "STORE_SETTINGS_UPDATE", "StoreSetting", 1, "Updated tax GST rate to 5.0% and store name", 59),
                    (2, "USER_LOGIN", "User", 2, "Manager Rajesh logged in via POS terminal 1", 58),
                    (2, "CATEGORY_CREATE", "Category", 1, "Created category 'Dal & Pulses'", 57),
                    (2, "PRODUCT_CREATE", "Product", 1, "Created product 'Tata Sampann Toor Dal 1kg' (MRP: 168.0)", 56),
                    (2, "SUPPLIER_CREATE", "Supplier", 1, "Added supplier 'Metro Cash & Carry India Pvt Ltd'", 55),
                    (2, "PURCHASE_ORDER_CREATE", "PurchaseOrder", 1, "Created PO #1 for Metro Cash & Carry (Total: ₹45,200)", 54),
                    (7, "PURCHASE_ORDER_RECEIVE", "PurchaseOrder", 1, "Goods receiving completed for PO #1. 4 items restocked.", 50),
                    (1, "USER_CREATE", "User", 4, "Created cashier account 'cashier1' for Amit", 48),
                    (4, "USER_LOGIN", "User", 4, "Cashier Amit signed in to POS register #1", 47),
                    (4, "SALES_TRANSACTION_CREATE", "SalesTransaction", 1, "Processed POS checkout receipt REC-20241015-00001", 46),
                    (2, "STOCK_ADJUSTMENT", "InventoryLog", 1, "Manual stock adjustment: -2 units damaged during handling", 44),
                    (1, "ROLE_PERMISSION_UPDATE", "Role", 2, "Added 'view_reports' permission to Manager role", 42),
                    (3, "USER_LOGIN", "User", 3, "Manager Priya signed in from mobile dashboard", 40),
                    (3, "PURCHASE_ORDER_CREATE", "PurchaseOrder", 15, "Created PO #15 for Amul GCMMF Regional Dairy Depot", 38),
                    (8, "PURCHASE_ORDER_RECEIVE", "PurchaseOrder", 15, "Clerk Pooja acknowledged receipt of dairy products for PO #15", 35),
                    (1, "ML_MODEL_TRAIN", "MLModel", 1, "Trained DemandForecaster-SARIMAX v1.0.0 on transaction data", 33),
                    (2, "PRICE_UPDATE", "Product", 12, "Updated MRP for 'Aashirvaad Shudh Chakki Atta 5kg' from 240 to 248", 31),
                    (5, "USER_LOGIN", "User", 5, "Cashier Sneha started shift on POS register #2", 30),
                    (5, "SALES_TRANSACTION_CREATE", "SalesTransaction", 450, "Processed POS checkout receipt REC-20250110-00450", 29),
                    (3, "ALERT_ACKNOWLEDGE", "SystemAlert", 5, "Manager Priya acknowledged low stock alert for Garam Masala", 28),
                    (1, "ML_MODEL_TRAIN", "MLModel", 2, "Trained DemandForecaster-Prophet v1.4.0 with festive calendar", 26),
                    (2, "PURCHASE_ORDER_CANCEL", "PurchaseOrder", 24, "Cancelled PO #24 due to supplier dispatch delay", 25),
                    (7, "STOCK_ADJUSTMENT", "InventoryLog", 20, "Cycle count adjustment: -1 unit leak in edible oil bottle", 24),
                    (1, "USER_UPDATE", "User", 6, "Reset password and updated profile for cashier3", 22),
                    (6, "USER_LOGIN", "User", 6, "Cashier Vikram logged in to POS register #3", 21),
                    (2, "SUPPLIER_UPDATE", "Supplier", 8, "Updated contact details for Adani Wilmar Edible Oils Supply", 20),
                    (3, "PURCHASE_ORDER_CREATE", "PurchaseOrder", 48, "Created PO #48 for Tata Consumer Products Depot", 19),
                    (7, "PURCHASE_ORDER_RECEIVE", "PurchaseOrder", 48, "Goods received and verified for PO #48 (Tata Tea & Salt)", 17),
                    (1, "ML_MODEL_TRAIN", "MLModel", 3, "Trained DemandForecaster-LightGBM v2.1.0 (RMSE: 4.12, R2: 0.914)", 15),
                    (1, "ML_MODEL_ACTIVATE", "MLModel", 3, "Activated DemandForecaster-LightGBM as primary forecasting engine", 14),
                    (2, "PREDICTION_BATCH_RUN", "Prediction", None, "Generated 30-day demand forecast for top 30 products", 13),
                    (4, "SALES_TRANSACTION_CREATE", "SalesTransaction", 1820, "Processed Diwali festive sales order REC-20251020-01820", 12),
                    (2, "ALERT_ACKNOWLEDGE", "SystemAlert", 8, "Manager Rajesh acknowledged low stock for Surf Excel Easy Wash", 11),
                    (3, "STOCK_ADJUSTMENT", "InventoryLog", 42, "Monthly inventory reconciliation: written off 2 expired yogurts", 10),
                    (1, "BACKUP_TRIGGERED", "System", None, "Manual database snapshot and backup completed successfully", 9),
                    (2, "PURCHASE_ORDER_CREATE", "PurchaseOrder", 88, "Created PO #88 for ITC FMCG Distribution Network", 8),
                    (8, "PURCHASE_ORDER_RECEIVE", "PurchaseOrder", 88, "Verified and stored 45 units of Aashirvaad Atta from PO #88", 7),
                    (3, "PRICE_UPDATE", "Product", 21, "Updated price for Amul Pure Ghee 1L Tin from ₹610 to ₹625", 6),
                    (5, "SALES_TRANSACTION_CREATE", "SalesTransaction", 2750, "Processed weekend rush POS order REC-20260412-02750", 5),
                    (1, "SYSTEM_DIAGNOSTIC", "System", None, "Executed system integrity verification: all tables healthy", 4),
                    (2, "ALERT_ACKNOWLEDGE", "SystemAlert", 14, "Manager Rajesh acknowledged expiring dairy batches", 3),
                    (7, "STOCK_ADJUSTMENT", "InventoryLog", 55, "Shelf reorganization audit adjustment: 1 unit damaged", 2),
                    (3, "PURCHASE_ORDER_CREATE", "PurchaseOrder", 112, "Created emergency restocking PO #112 for Fortune Sunflower Oil", 2),
                    (1, "USER_LOGIN", "User", 1, "Admin signed in to inspect monthly sales reports", 1),
                    (2, "SALES_REPORT_EXPORT", "SalesTransaction", None, "Exported 2-year sales analytics report to CSV format", 1),
                    (4, "USER_LOGIN", "User", 4, "Cashier Amit signed in for afternoon shift", 0),
                    (1, "ML_MODEL_EVALUATE", "MLModel", 3, "Model inference benchmark: average latency 18ms per forecast", 0),
                    (3, "SYSTEM_AUDIT_LOG_VIEW", "AuditLog", None, "Manager Priya inspected security and operational logs", 0),
                    (1, "STORE_SETTINGS_UPDATE", "StoreSetting", 2, "Verified store operating hours and POS hardware peripherals", 0)
                ]

                audit_count = 0
                for u_id, action, ent_type, ent_id, details, days_back in audit_events:
                    a_log = AuditLog(
                        user_id=u_id,
                        action=action,
                        entity_type=ent_type,
                        entity_id=ent_id,
                        details=details,
                        created_at=now - timedelta(days=days_back, minutes=random.randint(5, 55))
                    )
                    db.session.add(a_log)
                    audit_count += 1

                db.session.commit()
                print(f" -> Successfully seeded {audit_count} Audit Logs.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Audit Logs: {e}")

        # =====================================================================
        # STORE SETTINGS (Bonus standard configurations)
        # =====================================================================
        try:
            print("\n[+] Seeding Store Settings...")
            settings_spec = [
                ("store_name", "KiranaFlow Supermarket", "Store display and receipt banner name"),
                ("currency", "INR", "Base currency for all POS pricing and accounting"),
                ("tax_gst_rate", "5.0", "Default Goods & Services Tax percentage rate"),
                ("low_stock_threshold_percent", "20", "Percentage of stock level to trigger LOW_STOCK alert"),
                ("timezone", "Asia/Kolkata", "Standard local timezone for transaction timestamps"),
                ("receipt_footer_note", "Thank you for shopping with KiranaFlow! Please visit again.", "POS receipt footer message")
            ]

            for s_key, s_val, s_desc in settings_spec:
                setting = StoreSetting.query.filter_by(setting_key=s_key).first()
                if not setting:
                    setting = StoreSetting(
                        setting_key=s_key,
                        setting_value=s_val,
                        description=s_desc,
                        updated_at=now
                    )
                    db.session.add(setting)

            db.session.commit()
            print(" -> Successfully seeded Store Settings.")
        except Exception as e:
            db.session.rollback()
            print(f"[ERROR] Failed seeding Store Settings: {e}")

        print("\n" + "=" * 60)
        print("KiranaFlow Database Seeding Completed Successfully!")
        print("=" * 60)


if __name__ == '__main__':
    from app import create_app
    app = create_app()
    seed_database(app, reset=True)
