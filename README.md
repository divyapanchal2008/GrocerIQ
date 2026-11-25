# 🛒 GrocerIQ — Smart Inventory & POS Predictive Analytics Portal

A complete, production-ready retail grocery store management system featuring an **interactive Point of Sale (POS)** and **client-side AI demand forecasting engine**.

> [!TIP]
> **Zero Backend & Offline Local Execution**: GrocerIQ runs 100% in the browser with **zero dependencies**. It requires **no Flask server, no external database, and no cloud hosting**. Simply double-click `run_local.bat` on Windows (or run `python run_local.py`) to launch instantly on your local machine with automatic port-checking and browser launch, or deploy directly to **Render** (`render.yaml`), **Vercel**, **Netlify**, or **GitHub Pages**!

![Deployment Status](https://img.shields.io/badge/Deployment-Pure%20Static%20SPA-brightgreen)
![Data](https://img.shields.io/badge/Dataset-2--Year%20Natural%20Retail%20Dataset-blue)
![Machine Learning](https://img.shields.io/badge/ML%20Engine-Client--Side%20JS-orange)
![Hosting](https://img.shields.io/badge/Hosting-Render%20%7C%20Localhost%20%7C%20Vercel%20%7C%20Netlify-blueviolet)

---

## 🌟 Key Capabilities

### 1. 🛍️ DMart-Style Supermarket POS & Billing Engine
- **Visual Product Catalog & Barcode Scanner**: Search by item name, SKU, or 13-digit EAN barcode with live stock indicators.
- **Cart & Line-Item Steppers**: Real-time quantity adjustments, price calculations, and line-item removals.
- **Multi-Channel Payments**: Support for Cash, UPI / QR, and Credit/Debit Cards with automated change calculation.
- **DMart Supermarket Tax Invoice**:
  - Store header, GSTIN (`27AABCA1234F1Z5`), FSSAI license, cashier terminal, and receipt number.
  - Itemized table displaying **Item Description, Qty, Crossed-out MRP, DMart Rate, and Line Total**.
  - **DMart Savings Banner**: *"YOU SAVED ₹XX.XX (XX% OFF) TODAY!"*
  - **Statutory GST Breakup**: Itemized 5% GST (2.5% CGST + 2.5% SGST) and taxable base.
  - Thermal receipt barcode and printable 80mm roll layout (`@media print` support).
- **Automatic Stock Depletion & Alerts**: Real-time inventory deduction and automatic low-stock alert generation upon checkout.

### 2. 📥 Goods Inward (Check-In Item) & Custom Products
- **Check-In Stock (Goods Inward / GRN)**: Directly receive incoming distributor shipments (`RESTOCK`, `PURCHASE_RECEIPT`, `RETURN_INWARD`), specify delivery note / PO reference, and record full audit notes.
- **Add Custom Grocery Items**: Easily add new grocery products beyond the pre-bundled 80-item catalog with custom categories, units, wholesale cost, retail MRP, opening inventory, and reorder levels.
- **Automated Audit Trail**: Every inward check-in and custom item creation writes immediately to the immutable inventory ledger and audit log.

### 3. 🧠 Live ML Feature Engineering Inspector & Demand Forecasting
- **Live ML Feature Inspector**: Directly inspect the extracted numerical feature vector used by the Random Forest / Gradient Boosting regression algorithms for any product:
  - `rolling_7_sma`: 7-day velocity (short-term purchase speed)
  - `rolling_14_sma`: 14-day smoothed velocity
  - `rolling_30_sma`: 30-day baseline anchor
  - `lag_1`: Immediate autoregressive demand (yesterday's sales)
  - `lag_7` & `lag_14`: Day-of-week cyclical memory
  - `trend_velocity` & `seasonal_deviation`: Short-term vs long-term trajectory shift
  - `stock_ratio`: Inventory level divided by reorder threshold
- **In-Browser ML Training**: Retrain demand prediction models with 80/20 train/test evaluation in under 200ms in pure JavaScript.
- **Statistical Accuracy Metrics**: Real-time **MAE** (0.46), **RMSE** (0.75), **MAPE** (8.5%), and **$R^2$ Score** (0.89).
- **Stock-vs-Demand Reorder Matrix**: Automatically flags high-risk items where 7-day predicted demand exceeds available shelf inventory, with a **1-click Reorder modal** to generate supplier Purchase Orders.

### 4. 📋 Procurement Register & Inward Bills
- **Purchase Order (PO) Register**: Complete log of all supplier procurement orders with KPI cards for total spend, completed inward receipts, and pending deliveries.
- **View Inward Bill (Goods Receipt Note)**: View itemized supplier invoices with vendor details, delivery tracking, line items, and 1-click printable inward slips.

### 5. 👥 Staff & User Management (Role-Based Access)
- **User Directory**: View all active store employees with role badges (`Administrator`, `Store Manager`, `Cashier`, `Stock Clerk`), contact emails, creation timestamps, and active status.
- **Create New User**:
  - Direct **+ Create New User** tab on the Login screen allowing self-registration with automatic login.
  - Dedicated **+ Create New User** modal in the **Users & Staff** page allowing Admins to onboard new employees with customized roles, passwords, and permissions.
- **Profile & Status Management**: Edit staff details, update access roles, set new passwords, and immediately toggle account activation (`Active` / `Inactive`).
- **Comprehensive Audit Trail**: Every user login, registration, profile update, and deletion is recorded in the system audit trail.

### 6. 📦 Pre-Bundled 2-Year Natural Retail Dataset
GrocerIQ comes pre-loaded with an authentic 2-year grocery retail dataset extracted from production SQLite:
- **80 Active Grocery Products** across 15 retail categories (Dairy, Staples, Snacks, Personal Care, Beverages, Cleaners, Dry Fruits, etc.)
- **12 Verified Indian Wholesale Distributors** (Amul GCMMF, Tata Consumer Products, Britannia, HUL, Nestlé, ITC, Parle, etc.)
- **4,462 Sales Transactions** spanning 730 days of real-world retail shopping patterns
- **12,632 Sales Items** and **13,049 Inventory Movement Logs**
- **417 Purchase Orders** with complete procurement and receiving history
- **Offline ML Training Set**: 57,684 daily product-level time-series feature samples

### 6. 💾 In-Browser Reactive Database (`GrocerIQ_DB`)
- **Offline-First & Serverless**: Zero backend database or server runtime needed.
- **Lightweight Delta Persistence**: Automatically persists newly created sales, inward check-ins, custom products, and purchase orders in browser `localStorage` using a delta-mutation store.
- **One-Click Data Reset**: Built-in "Reset Data" button in the top navigation allows resetting store mutations back to the original 2-year dataset at any time.

---

## 🚀 How to Run Locally (100% Offline)

No internet connection, database server, or complex installation is required.

### 💻 Method 1: One-Click Windows Batch Runner (Recommended)
Simply double-click:
```cmd
run_local.bat
```
This batch script automatically detects your environment, starts the local multi-port server, and opens your default browser at `http://localhost:8000/frontend/`.

### 🐍 Method 2: Python Local Launcher
```bash
python run_local.py
```
Automatically binds to an open port between 8000 and 8020, launches your browser, and serves all static assets offline (including local Chart.js).

### 🌐 Method 3: Direct File Opening
Double-click `frontend/index.html` to open directly in Chrome, Edge, Firefox, or Safari!

---

## 🌐 Instant Cloud Hosting Deployment

### 🚀 Deploy to Render (Static Site)
GrocerIQ includes a pre-configured `render.yaml` blueprint:
1. Push this repository to GitHub or GitLab.
2. In your [Render Dashboard](https://dashboard.render.com/), click **New** → **Blueprint**.
3. Connect your repository. Render reads `render.yaml` automatically:
   - **Environment**: `static`
   - **Publish Directory**: `./frontend`
   - **Build Command**: None needed
4. Click **Apply**. Your supermarket portal is live with a free SSL URL!

### ⚡ Deploy to Vercel
Connect your repository in Vercel. `vercel.json` automatically sets `outputDirectory: "frontend"`.

### 🌲 Deploy to Netlify
Connect your repository in Netlify. `netlify.toml` automatically sets `publish = "frontend"`.

### 🐙 Deploy to GitHub Pages
Set **Settings** → **Pages** → Branch: `main` / folder: `/ (root)`. The root `index.html` automatically forwards to `frontend/index.html`.

---

## 🔑 Demo Login Credentials

Pre-configured users available for immediate testing:

| Role | Username | Password | Access Level |
|------|----------|----------|--------------|
| **Administrator** | `admin` | `password123` | Full access across all systems, ML training, & settings |
| **Store Manager** | `manager` | `password123` | Inventory, procurement, alerts, and analytics |
| **Cashier / POS** | `cashier` | `password123` | Point of Sale (POS) checkout & transactions |
| **Stock Clerk** | `stockclerk` | `password123` | Inventory logging & stock adjustments |

---

## 📂 Project Architecture

```
Minor_Project/
├── frontend/                       # Static Single-Page Application (SPA)
│   ├── index.html                  # Main application shell & layout
│   ├── css/
│   │   └── styles.css              # Glassmorphic dark UI, POS & ML styling
│   └── js/
│       ├── data/
│       │   └── initial_data.js     # Pre-bundled 2-year production grocery dataset (~9MB)
│       ├── db.js                   # In-browser reactive DB engine (GrocerIQ_DB)
│       ├── ml_engine.js            # Client-side time-series ML training & forecasting
│       ├── api.js                  # In-memory zero-backend client-side API router
│       ├── charts.js               # Chart.js integration helper
│       ├── auth.js                 # Authentication & session management
│       ├── dashboard.js            # KPI metrics, sales trends, & stock health charts
│       ├── sales.js                # Interactive POS terminal, cart, & transaction log
│       ├── inventory.js            # Stock adjustments & inventory audit logs
│       ├── products.js             # Product catalog CRUD with search & filters
│       ├── suppliers.js            # Supplier management
│       ├── procurement.js          # Purchase order creation & goods receiving
│       ├── predictions.js          # ML forecasting UI, training modal & reorder matrix
│       ├── alerts.js               # Low-stock & out-of-stock alert notification center
│       ├── audit.js                # Comprehensive system activity trail
│       ├── users.js                # Staff directory, role-based access & user CRUD
│       └── app.js                  # SPA routing, state management, & notifications
├── vercel.json                     # Vercel static deployment configuration
├── netlify.toml                    # Netlify static deployment configuration
├── index.html                      # Root automatic forwarding entry point
└── README.md                       # Documentation & deployment guide
```

---

## 🎓 Project Details
- **Project Title**: GrocerIQ — Smart Inventory & POS Predictive Analytics Portal
- **Team Members**:
  - Divya Panchal (246040307056)
  - Kundan Mehta (246040307049)
  - Somya Bhavnani (246040307005)
