import sqlite3
import pandas as pd
import numpy as np
import logging
import uuid
from datetime import datetime, timedelta
from sklearn.metrics import mean_absolute_error, mean_squared_error, mean_absolute_percentage_error, r2_score

from .feature_engineering import get_db_connection

logger = logging.getLogger(__name__)

def evaluate_model(db_path, model_id):
    """
    Load model and get predictions vs actuals from PREDICTIONS table.
    Compute: MAE, RMSE, MAPE, R² score.
    """
    conn = get_db_connection(db_path)
    
    query = '''
        SELECT predicted_demand, actual_demand
        FROM PREDICTIONS
        WHERE model_id = ? AND actual_demand IS NOT NULL
    '''
    df = pd.read_sql(query, conn, params=(model_id,))
    conn.close()
    
    if df.empty or len(df) < 2:
        return None
        
    y_pred = df['predicted_demand']
    y_true = df['actual_demand']
    
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    
    with np.errstate(divide='ignore', invalid='ignore'):
        mape = mean_absolute_percentage_error(y_true, y_pred)
    if not np.isfinite(mape):
        mape = 0.0
        
    r2 = r2_score(y_true, y_pred)
    
    return {
        'mae': mae,
        'rmse': rmse,
        'mape': mape,
        'r2': r2,
        'samples': len(df)
    }

def backtest(db_path, model_id, test_days=30):
    """
    Walk-forward validation logic.
    For simplicity, evaluate existing predictions for the past `test_days`.
    """
    conn = get_db_connection(db_path)
    
    cutoff_date = (datetime.now() - timedelta(days=test_days)).isoformat()
    
    query = '''
        SELECT forecast_date, predicted_demand, actual_demand
        FROM PREDICTIONS
        WHERE model_id = ? AND actual_demand IS NOT NULL AND forecast_date >= ?
        ORDER BY forecast_date ASC
    '''
    df = pd.read_sql(query, conn, params=(model_id, cutoff_date))
    conn.close()
    
    if df.empty:
        return pd.DataFrame()
        
    df['error'] = df['predicted_demand'] - df['actual_demand']
    df['abs_error'] = df['error'].abs()
    
    return df

def detect_drift(db_path, model_id):
    """
    Compare recent prediction errors vs historical errors.
    If error increases significantly, return drift=True and create SYSTEM_ALERT.
    """
    conn = get_db_connection(db_path)
    
    query = '''
        SELECT forecast_date, predicted_demand, actual_demand
        FROM PREDICTIONS
        WHERE model_id = ? AND actual_demand IS NOT NULL
        ORDER BY forecast_date ASC
    '''
    df = pd.read_sql(query, conn, params=(model_id,))
    
    if df.empty or len(df) < 14:
        conn.close()
        return False
        
    df['forecast_date'] = pd.to_datetime(df['forecast_date'])
    df['abs_error'] = (df['predicted_demand'] - df['actual_demand']).abs()
    
    recent_cutoff = df['forecast_date'].max() - timedelta(days=7)
    
    historical = df[df['forecast_date'] < recent_cutoff]
    recent = df[df['forecast_date'] >= recent_cutoff]
    
    if historical.empty or recent.empty:
        conn.close()
        return False
        
    hist_mae = historical['abs_error'].mean()
    recent_mae = recent['abs_error'].mean()
    
    drift_detected = False
    
    if recent_mae > hist_mae * 1.5 and hist_mae > 0:
        drift_detected = True
        
        cursor = conn.cursor()
        cursor.execute('''
            SELECT alert_id FROM SYSTEM_ALERTS 
            WHERE alert_type = 'model_drift' AND is_read = 0 AND message LIKE ?
        ''', (f"%{model_id}%",))
        
        if not cursor.fetchone():
            alert_id = str(uuid.uuid4())
            now = datetime.now().isoformat()
            msg = f"Model drift detected for model {model_id}. Recent MAE ({recent_mae:.2f}) is significantly higher than historical MAE ({hist_mae:.2f}). Consider retraining."
            
            try:
                cursor.execute('''
                    INSERT INTO SYSTEM_ALERTS (
                        alert_id, alert_type, severity, title, message, is_read, is_acknowledged, created_at
                    ) VALUES (?, ?, ?, ?, ?, 0, 0, ?)
                ''', (
                    alert_id, 'model_drift', 'medium', "Model Performance Drift", msg, now
                ))
            except sqlite3.OperationalError:
                # Fallback in case table doesn't have some columns like product_id defaults
                cursor.execute('''
                    INSERT INTO SYSTEM_ALERTS (
                        alert_id, alert_type, severity, title, message, product_id, is_read, is_acknowledged, created_at
                    ) VALUES (?, ?, ?, ?, ?, NULL, 0, 0, ?)
                ''', (
                    alert_id, 'model_drift', 'medium', "Model Performance Drift", msg, now
                ))
            conn.commit()
            
    conn.close()
    return drift_detected
