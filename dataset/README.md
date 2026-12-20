# 📊 GrocerIQ — Natural Retail Grocery Store Dataset & Data Dictionary

This dataset represents an authentic **2-year commercial retail grocery store timeline (November 24, 2024 – November 24, 2026)** with realistic retail behavior:
- **Footfall & Seasonality**: Weekend peaks (~1.6x vs weekdays), post-weekend Monday dips, festival surges (Diwali, Eid, Holi, Christmas, Navratri, Republic Day).
- **Time-of-Day Dynamics**: Morning rush (7–10 AM for daily milk & bread), afternoon lull, evening rush (5–9 PM for household staples).
- **Realistic Basket Sizes**: Naturally decaying Poisson basket distributions ranging from 1 to 12 items.
- **Genuine Pricing & Margins**: Authentic Indian MRPs (ending in ₹9, ₹5, etc.) with real retail gross margins (15–28%).
- **Depletion & Restocking Cycles**: Inventory levels deplete dynamically based on customer demand and automatically trigger supplier replenishment cycles.

---

## 📁 Dataset Files Overview

| File Name | Records | File Size | Description |
| :--- | :--- | :--- | :--- |
| **`grocery_demand_features_train.csv`** | **57,684** | **8.43 MB** | **Core ML Training Matrix**: 27 engineered time-series features + target variable ($y$) across 80 products over 730 consecutive days. |
| **`daily_product_sales_2years.csv`** | **10,892** | **833 KB** | Daily aggregated sales time series per product with volume, unit prices, and turnover. |
| **`sales_transactions_2years.csv`** | **4,462** | **277 KB** | Real retail customer transactions with receipt numbers, timestamps, cashier, and payment methods (UPI, Cash, Card, UPI QR). |
| **`sales_transaction_items.csv`** | **12,632** | **1.20 MB** | Itemized receipt lines with product SKU, quantity, unit price, and line subtotal. |
| **`products_catalog.csv`** | **80** | **7.6 KB** | Master product catalog of 80 grocery products across 15 retail categories with prices, costs, stock, and reorder levels. |

---

## 🔬 ML Feature Dictionary (`grocery_demand_features_train.csv`)

### 1. Metadata Identifiers
- `date` *(datetime)*: Date of observation (`YYYY-MM-DD`).
- `product_id` *(int)*: Unique product identifier (1 to 80).
- `product_name` *(string)*: Real branded retail grocery item (e.g. *Tata Sampann Toor Dal 1kg*, *Amul Taaza Milk 1L*, *Fortune Sunflower Oil 1L*).
- `category_name` *(string)*: Retail department/category (e.g. *Dal & Pulses*, *Dairy & Refrigerated*, *Edible Oils & Ghee*).

### 2. Base Transaction Velocity
- `daily_units_sold` *(float)*: Total quantity purchased on this date ($q_t$).
- `avg_unit_price` *(float)*: Effective average retail selling price in ₹.
- `daily_revenue` *(float)*: Daily sales turnover ($\text{daily\_units\_sold} \times \text{avg\_unit\_price}$) in ₹.

### 3. Calendar & Seasonality Encodings
- `month` *(int, 1–12)*: Calendar month index (captures festival surges such as Diwali, Eid, Holi, Christmas).
- `day_of_week` *(int, 0–6)*: Day of week (0 = Monday, 6 = Sunday).
- `is_weekend` *(binary, 0 or 1)*: 1 if Saturday or Sunday (captures weekend grocery stocking peaks).
- `dow_0` to `dow_6` *(binary, 0 or 1)*: One-hot encoded day-of-week vector.

### 4. Moving Average Velocity Features (SMA)
- `rolling_7_sma` *(float)*: 7-day Simple Moving Average capturing short-term sales velocity.
- `rolling_14_sma` *(float)*: 14-day Simple Moving Average smoothing mid-term fluctuations.
- `rolling_30_sma` *(float)*: 30-day Simple Moving Average establishing long-term baseline product demand.

### 5. Autoregressive Lags
- `lag_1` *(float)*: Sales quantity on previous day ($q_{t-1}$).
- `lag_7` *(float)*: Sales quantity on the same weekday of the previous week ($q_{t-7}$).
- `lag_14` *(float)*: Sales quantity two weeks prior on the same weekday ($q_{t-14}$).

### 6. Trend & Inventory Dynamics
- `trend_velocity` *(float)*: Short-term momentum equal to `rolling_7_sma`.
- `seasonal_deviation` *(float)*: Difference between 7-day velocity and 30-day baseline ($\text{rolling\_7\_sma} - \text{rolling\_30\_sma}$).
- `stock_to_reorder_ratio` *(float)*: Ratio of current shelf inventory to the reorder threshold ($\frac{\text{Current Stock}}{\text{Reorder Level}}$).

### 7. Supervised Target Variable ($y$)
- **`target_demand`** *(float)*: The actual quantity demanded on day $t + 1$. This is the ground truth variable the machine learning regression models are trained to predict.

---

## 📈 Feature Importance (Trained Random Forest Regressor)

When evaluated on the 80/20 chronological train-test split, the model demonstrates authentic feature importance rankings:
1. **`rolling_30_sma`** (~32.3%): Long-term baseline product velocity is the strongest predictor of daily demand.
2. **`seasonal_deviation`** (~10.1%): Captures temporary acceleration above or below baseline.
3. **`rolling_14_sma`** (~9.4%): Mid-term trend smoothing.
4. **`month`** (~6.9%): Macro-seasonality & festival buying cycles.
5. **`avg_unit_price`** (~6.1%): Price elasticity & premium vs staple purchasing behavior.
6. **`dow` / Day of Week** (~5.8%): Weekend vs weekday shopping variance.
7. **`lag_7` / `lag_1`** (~5.2%): Day-of-week autoregressive memory.
