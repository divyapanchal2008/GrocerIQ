import sqlite3
import pandas as pd
import numpy as np
import logging
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)

def get_db_connection(db_path):
    """Get a connection to SQLite database."""
    conn = sqlite3.connect(db_path)
    return conn

def get_sales_features(db_path, product_id=None):
    """
    Extract daily sales time-series features from sales_transactions
    and sales_transaction_items tables.
    Features engineered:
    - Daily sales quantity per product
    - Rolling averages (7-day, 14-day, 30-day)
    - Day of week, Month, Is weekend flag
    - Lag features (1-day, 7-day, 14-day)
    - Price point & moving trends
    """
    conn = get_db_connection(db_path)
    
    query = '''
        SELECT 
            DATE(st.transaction_date) as transaction_date,
            sti.product_id,
            SUM(sti.quantity) as daily_quantity,
            AVG(sti.unit_price) as avg_price
        FROM sales_transactions st
        JOIN sales_transaction_items sti ON st.id = sti.transaction_id
        WHERE st.transaction_date IS NOT NULL
    '''
    
    params = ()
    if product_id:
        query += " AND sti.product_id = ?"
        params = (product_id,)
        
    query += " GROUP BY DATE(st.transaction_date), sti.product_id ORDER BY sti.product_id, DATE(st.transaction_date)"
    
    df = pd.read_sql_query(query, conn, params=params)
    conn.close()
    
    if df.empty:
        return pd.DataFrame()
        
    df['transaction_date'] = pd.to_datetime(df['transaction_date'])
    
    product_dfs = []
    
    for pid, group in df.groupby('product_id'):
        group = group.sort_values('transaction_date').set_index('transaction_date')
        
        # Reindex to fill continuous date calendar range (zero sales on closed/quiet days)
        if len(group) > 1:
            full_idx = pd.date_range(start=group.index.min(), end=group.index.max(), freq='D')
            group = group.reindex(full_idx)
            
        group['product_id'] = pid
        group['daily_quantity'] = group['daily_quantity'].fillna(0.0)
        group['avg_price'] = group['avg_price'].ffill().bfill().fillna(50.0)
        
        # Calendar & seasonality features
        group['day_of_week'] = group.index.dayofweek
        group['month'] = group.index.month
        group['is_weekend'] = group.index.dayofweek.isin([5, 6]).astype(int)
        
        # Rolling window features
        group['rolling_7'] = group['daily_quantity'].rolling(window=7, min_periods=1).mean()
        group['rolling_14'] = group['daily_quantity'].rolling(window=14, min_periods=1).mean()
        group['rolling_30'] = group['daily_quantity'].rolling(window=30, min_periods=1).mean()
        
        # Lagged features (yesterday, last week, 2 weeks ago)
        group['lag_1'] = group['daily_quantity'].shift(1).fillna(0.0)
        group['lag_7'] = group['daily_quantity'].shift(7).fillna(0.0)
        group['lag_14'] = group['daily_quantity'].shift(14).fillna(0.0)
        
        # Trend and seasonal components using moving averages
        group['trend'] = group['rolling_7']
        group['seasonal'] = group['rolling_7'] - group['rolling_30']
        
        product_dfs.append(group)
        
    if not product_dfs:
        return pd.DataFrame()
        
    return pd.concat(product_dfs)

def get_inventory_features(db_path, product_id=None):
    """
    Extract inventory status: stock levels, reorder level ratio, restock frequency.
    """
    conn = get_db_connection(db_path)
    
    log_query = 'SELECT product_id, created_at, transaction_type, quantity_changed FROM inventory_logs'
    params = ()
    if product_id:
        log_query += " WHERE product_id = ?"
        params = (product_id,)
        
    logs = pd.read_sql_query(log_query, conn, params=params)
    
    prod_query = 'SELECT id as product_id, stock_quantity, reorder_level FROM products'
    prod_params = ()
    if product_id:
        prod_query += " WHERE id = ?"
        prod_params = (product_id,)
        
    prods = pd.read_sql_query(prod_query, conn, params=prod_params)
    conn.close()
    
    if prods.empty:
        return pd.DataFrame()
        
    results = []
    
    if not logs.empty:
        logs['created_at'] = pd.to_datetime(logs['created_at'], errors='coerce')
        restocks = logs[logs['quantity_changed'] > 0]
    else:
        restocks = pd.DataFrame()
        
    now = datetime.utcnow()
    for _, prod in prods.iterrows():
        pid = prod['product_id']
        curr_stock = prod['stock_quantity'] if pd.notnull(prod['stock_quantity']) else 0
        reorder = prod['reorder_level'] if pd.notnull(prod['reorder_level']) and prod['reorder_level'] > 0 else 10
        
        stock_ratio = float(curr_stock) / float(reorder)
        
        days_since_restock = 14
        if not restocks.empty:
            prod_restocks = restocks[restocks['product_id'] == pid]
            if not prod_restocks.empty:
                last_restock = prod_restocks['created_at'].max()
                if pd.notnull(last_restock):
                    days_since_restock = max(0, (now - last_restock.to_pydatetime()).days)
                
        results.append({
            'product_id': pid,
            'stock_to_reorder_ratio': stock_ratio,
            'days_since_restock': days_since_restock
        })
        
    return pd.DataFrame(results)

def prepare_training_data(db_path, product_id=None):
    """
    Combine sales time-series features with inventory dynamics.
    Splits into chronological Train (80%) and Test (20%) datasets.
    """
    sales_df = get_sales_features(db_path, product_id)
    if sales_df.empty:
        return None, None
        
    inv_df = get_inventory_features(db_path, product_id)
    
    sales_df = sales_df.reset_index().rename(columns={'index': 'date'})
    
    if not inv_df.empty:
        merged = pd.merge(sales_df, inv_df, on='product_id', how='left')
    else:
        merged = sales_df
        merged['stock_to_reorder_ratio'] = 1.0
        merged['days_since_restock'] = 14.0
        
    merged['stock_to_reorder_ratio'] = merged['stock_to_reorder_ratio'].fillna(1.0)
    merged['days_since_restock'] = merged['days_since_restock'].fillna(14.0)
    
    # Target: demand for the following day
    merged['target_demand'] = merged.groupby('product_id')['daily_quantity'].shift(-1)
    merged = merged.dropna(subset=['target_demand'])
    
    if merged.empty or len(merged) < 10:
        return None, None
        
    # Day-of-week one-hot encoding
    for i in range(7):
        merged[f'dow_{i}'] = (merged['day_of_week'] == i).astype(int)
        
    features = [
        'avg_price', 'month', 'is_weekend',
        'rolling_7', 'rolling_14', 'rolling_30',
        'lag_1', 'lag_7', 'lag_14',
        'trend', 'seasonal',
        'stock_to_reorder_ratio', 'days_since_restock'
    ] + [f'dow_{i}' for i in range(7)]
    
    merged = merged.sort_values(by='date')
    
    X = merged[features].astype(float)
    y = merged['target_demand'].astype(float)
    
    train_size = int(len(X) * 0.8)
    
    X_train = X.iloc[:train_size]
    X_test = X.iloc[train_size:]
    y_train = y.iloc[:train_size]
    y_test = y.iloc[train_size:]
    
    return (X_train, X_test, y_train, y_test), features
