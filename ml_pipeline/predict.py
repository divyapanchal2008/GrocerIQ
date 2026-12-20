import sqlite3
import json
import os
import joblib
import logging
from datetime import datetime, timedelta, date
import pandas as pd
import numpy as np

from .feature_engineering import get_db_connection, get_sales_features, get_inventory_features

logger = logging.getLogger(__name__)

MODELS_DIR = os.path.join(os.path.dirname(__file__), 'models')

def get_active_model_info(db_path, model_id=None):
    """Retrieve active ML model record from database."""
    conn = get_db_connection(db_path)
    cursor = conn.cursor()
    
    if model_id:
        cursor.execute("SELECT id, name, version, metrics FROM ml_models WHERE id = ?", (model_id,))
    else:
        cursor.execute("SELECT id, name, version, metrics FROM ml_models WHERE is_active = 1 ORDER BY trained_at DESC LIMIT 1")
        
    row = cursor.fetchone()
    conn.close()
    
    if not row:
        return None
        
    m_id, name, version, metrics_raw = row
    metrics = {}
    if metrics_raw:
        try:
            metrics = json.loads(metrics_raw) if isinstance(metrics_raw, str) else metrics_raw
        except Exception:
            metrics = {}
            
    return {
        'id': m_id,
        'name': name,
        'version': version,
        'metrics': metrics,
        'file_path': metrics.get('file_path')
    }

def generate_forecast(db_path, product_id, days=7, model_id=None):
    """
    Generate future demand forecast for a given product over N days (7, 14, 30 days).
    Uses rolling lagged auto-regressive multi-step inference.
    Stores results in the predictions table.
    """
    model_info = get_active_model_info(db_path, model_id)
    if not model_info:
        # If no model trained in DB, train one on the fly!
        from .train_model import train_demand_model
        train_res = train_demand_model(db_path)
        model_info = get_active_model_info(db_path, train_res['id'])
        
    file_path = model_info.get('file_path')
    if not file_path or not os.path.exists(file_path):
        # Fallback to finding latest pkl in models directory
        if os.path.exists(MODELS_DIR):
            pkls = [os.path.join(MODELS_DIR, f) for f in os.listdir(MODELS_DIR) if f.endswith('.pkl')]
            if pkls:
                file_path = max(pkls, key=os.path.getmtime)
                
    if not file_path or not os.path.exists(file_path):
        from .train_model import train_demand_model
        train_res = train_demand_model(db_path)
        file_path = train_res['file_path']
        
    model_data = joblib.load(file_path)
    model = model_data['model']
    features = model_data['features']
    
    conn = get_db_connection(db_path)
    cursor = conn.cursor()
    
    # Get product info
    cursor.execute("SELECT id, name, sku, price, stock_quantity, reorder_level FROM products WHERE id = ?", (product_id,))
    prod_row = cursor.fetchone()
    if not prod_row:
        conn.close()
        raise ValueError(f"Product {product_id} not found.")
        
    _, p_name, p_sku, p_price, p_stock, p_reorder = prod_row
    p_price = float(p_price) if p_price else 50.0
    p_stock = int(p_stock) if p_stock is not None else 0
    p_reorder = int(p_reorder) if p_reorder is not None else 10
    
    # Historical base features
    sales_df = get_sales_features(db_path, product_id)
    
    if sales_df.empty:
        # Fallback if brand new product with zero historical sales
        base_demand = 3.0
        std_dev = 1.5
        last_features = {f: 0.0 for f in features}
        last_features['avg_price'] = p_price
        last_features['rolling_7'] = base_demand
        last_features['rolling_14'] = base_demand
        last_features['rolling_30'] = base_demand
        last_features['stock_to_reorder_ratio'] = p_stock / p_reorder
        last_features['days_since_restock'] = 7.0
    else:
        last_features = sales_df.iloc[-1].to_dict()
        std_dev = float(sales_df['daily_quantity'].std())
        if np.isnan(std_dev) or std_dev == 0:
            std_dev = 2.0
        last_features['stock_to_reorder_ratio'] = p_stock / p_reorder
        last_features['days_since_restock'] = 7.0
        
    today = datetime.utcnow().date()
    future_dates = [today + timedelta(days=i+1) for i in range(days)]
    
    predictions = []
    current_features = last_features.copy()
    
    now_str = datetime.utcnow().isoformat()
    
    # Delete existing future predictions for this product to prevent duplicate forecast dates
    cursor.execute(
        "DELETE FROM predictions WHERE product_id = ? AND predicted_date >= ?",
        (product_id, today.isoformat())
    )
    
    for f_date in future_dates:
        current_features['day_of_week'] = f_date.weekday()
        current_features['month'] = f_date.month
        current_features['is_weekend'] = 1 if f_date.weekday() in [5, 6] else 0
        
        for i in range(7):
            current_features[f'dow_{i}'] = 1.0 if f_date.weekday() == i else 0.0
            
        x_row = {f: current_features.get(f, 0.0) for f in features}
        X_df = pd.DataFrame([x_row]).astype(float)
        
        pred_val = float(model.predict(X_df)[0])
        pred_val = max(0.5, round(pred_val, 1)) # demand cannot be negative, min realistic rounding
        
        lower_bound = max(0.0, round(pred_val - 1.96 * std_dev, 1))
        upper_bound = round(pred_val + 1.96 * std_dev, 1)
        
        cursor.execute('''
            INSERT INTO predictions (model_id, product_id, predicted_date, predicted_demand, created_at)
            VALUES (?, ?, ?, ?, ?)
        ''', (
            model_info['id'],
            product_id,
            f_date.isoformat(),
            pred_val,
            now_str
        ))
        
        predictions.append({
            'date': f_date.isoformat(),
            'predicted_date': f_date.isoformat(),
            'forecast_date': f_date.isoformat(),
            'predicted_demand': pred_val,
            'confidence_interval': f"[{lower_bound} - {upper_bound}]",
            'confidence_lower': lower_bound,
            'confidence_upper': upper_bound
        })
        
        # Iterative rolling lag update for auto-regressive step
        current_features['lag_14'] = current_features.get('lag_7', pred_val)
        current_features['lag_7'] = current_features.get('lag_1', pred_val)
        current_features['lag_1'] = pred_val
        current_features['rolling_7'] = (current_features.get('rolling_7', pred_val) * 6 + pred_val) / 7.0
        
    conn.commit()
    conn.close()
    
    return predictions

def check_reorder_trigger(db_path, product_id):
    """
    Compares 7-day predicted demand against current shelf stock.
    Returns recommendation status and creates low stock alerts if needed.
    """
    conn = get_db_connection(db_path)
    cursor = conn.cursor()
    
    cursor.execute("SELECT id, name, sku, stock_quantity, reorder_level FROM products WHERE id = ?", (product_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return {'status': 'UNKNOWN'}
        
    p_id, p_name, p_sku, curr_stock, reorder_lvl = row
    curr_stock = curr_stock or 0
    reorder_lvl = reorder_lvl or 10
    
    today_str = datetime.utcnow().date().isoformat()
    cursor.execute('''
        SELECT SUM(predicted_demand) 
        FROM predictions 
        WHERE product_id = ? AND predicted_date >= ?
        ORDER BY predicted_date ASC LIMIT 7
    ''', (product_id, today_str))
    
    sum_row = cursor.fetchone()
    predicted_7d = float(sum_row[0]) if sum_row and sum_row[0] else 15.0
    
    buffer_deficit = predicted_7d - curr_stock
    needs_reorder = buffer_deficit > 0 or curr_stock <= reorder_lvl
    
    if curr_stock <= 0:
        status = 'CRITICAL'
        recommended_po = int(predicted_7d * 2.0)
    elif needs_reorder:
        status = 'LOW'
        recommended_po = int(buffer_deficit + reorder_lvl * 1.5)
    else:
        status = 'OK'
        recommended_po = 0
        
    conn.close()
    return {
        'product_id': p_id,
        'product_name': p_name,
        'sku': p_sku,
        'current_stock': curr_stock,
        'reorder_level': reorder_lvl,
        'predicted_7d_demand': round(predicted_7d, 1),
        'status': status,
        'needs_reorder': needs_reorder,
        'recommended_po_quantity': max(0, recommended_po)
    }

def generate_all_forecasts(db_path, days=7):
    """Generates demand forecasts for all active products in the store."""
    conn = get_db_connection(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM products ORDER BY id ASC")
    pids = [row[0] for row in cursor.fetchall()]
    conn.close()
    
    results = {}
    for pid in pids:
        try:
            results[pid] = generate_forecast(db_path, pid, days=days)
        except Exception as e:
            logger.warning(f"Error forecasting for product {pid}: {e}")
    return results

