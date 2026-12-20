window.PredictionsPage = (function () {
    let container = null;
    let state = {
        isLoading: false,
        error: null,
        accuracy: null,
        forecast: [],
        products: [],
        stockDemand: [],
        selectedProductId: null,
        selectedFeatures: null,
        forecastDays: 7,
        matrixSearch: '',
        isTraining: false,
        isForecasting: false,
        explainerOpen: true
    };

    // ── Render entry point ─────────────────────────────────────────────
    function render() {
        container = document.getElementById('page-container');
        if (!container) return;
        fetchData();
    }

    // ── Data fetching ──────────────────────────────────────────────────
    async function fetchData() {
        state.isLoading = true;
        renderUI();

        try {
            const [products, accuracy] = await Promise.all([
                window.API.products.getAll().catch(() => []),
                window.API.predictions.getAccuracy().catch(() => null)
            ]);
            state.products = products;
            state.accuracy = accuracy;

            if (!state.selectedProductId && products.length > 0) {
                state.selectedProductId = products[0].id;
            }

            // Fetch initial forecast & live engineered features for selected product
            if (state.selectedProductId) {
                try {
                    const [fc, feats] = await Promise.all([
                        window.API.predictions.getForecast(state.selectedProductId).catch(() => []),
                        window.API.predictions.getFeatures(state.selectedProductId).catch(() => null)
                    ]);
                    state.forecast = Array.isArray(fc) ? fc : (fc.forecast || []);
                    state.selectedFeatures = feats;
                } catch (_) {
                    state.forecast = [];
                    state.selectedFeatures = null;
                }
            }

            // Build stock‑vs‑demand table
            await buildStockDemand(products);

            state.error = null;
        } catch (e) {
            state.error = 'Failed to load predictions data: ' + e.message;
        } finally {
            state.isLoading = false;
            renderUI();
        }
    }

    async function buildStockDemand(products) {
        try {
            // Ensure all products have live forecasts generated
            await window.API.predictions.getAllForecasts().catch(() => []);
            const matrix = await window.API.predictions.getReorderRecommendations().catch(() => []);
            if (Array.isArray(matrix) && matrix.length > 0) {
                state.stockDemand = matrix.map(m => ({
                    id: m.product_id,
                    name: m.product_name || m.name,
                    stock: m.current_stock ?? m.stock ?? 0,
                    demand7: m.predicted_7d_demand ?? m.demand7 ?? 0,
                    status: (m.status || 'OK').toLowerCase(),
                    recommended_po_quantity: m.recommended_po_quantity || 0
                }));
            } else {
                state.stockDemand = products.map(p => ({
                    id: p.id,
                    name: p.name,
                    stock: p.stock_quantity ?? 0,
                    demand7: 0,
                    status: 'ok'
                }));
            }
        } catch (_) {
            state.stockDemand = [];
        }
    }

    // ── Main render ────────────────────────────────────────────────────
    function renderUI() {
        if (!container) return;

        let html = `
            <div class="page-header">
                <h2>ML Predictions</h2>
            </div>
        `;

        if (state.isLoading) {
            html += '<div class="loading-spinner">Loading predictions…</div>';
            container.innerHTML = html;
            return;
        }

        if (state.error) {
            html += `<div class="error-message">${state.error}</div>`;
            container.innerHTML = html;
            return;
        }

        html += renderExplainer();
        html += renderMetrics();
        html += renderTrainingControls();
        html += renderForecastSection();
        html += renderFeatureInspector();
        html += renderStockDemandTable();

        container.innerHTML = html;
        attachEvents();
    }

    // ── 1. ML Explainer Panel ──────────────────────────────────────────
    function renderExplainer() {
        const steps = [
            { icon: '📊', title: 'Data Collection', desc: '2 years of sales data analyzed' },
            { icon: '⚙️', title: 'Feature Engineering', desc: 'Weekly trends, seasonal spikes, weekend patterns extracted' },
            { icon: '🤖', title: 'Model Training', desc: 'RandomForest with cross‑validation learns demand patterns' },
            { icon: '📈', title: 'Prediction', desc: 'Forecasts demand 7‑30 days ahead per product' },
            { icon: '🔔', title: 'Smart Alerts', desc: 'Auto‑alerts when predicted demand exceeds stock' }
        ];

        const flowItems = steps.map((s, i) => {
            let arrow = '';
            if (i < steps.length - 1) {
                arrow = '<div class="ml-arrow">→</div>';
            }
            return `
                <div class="ml-step">
                    <div class="ml-step-icon">${s.icon}</div>
                    <div class="ml-step-title">${s.title}</div>
                    <div class="ml-step-desc">${s.desc}</div>
                </div>
                ${arrow}
            `;
        }).join('');

        return `
            <div class="ml-explainer">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
                    <h3 style="margin:0;">How Our AI Demand Forecasting Works</h3>
                    <button class="btn btn-sm" id="btn-toggle-explainer" style="font-size:0.85rem;">
                        ${state.explainerOpen ? 'Hide' : 'Show'}
                    </button>
                </div>
                <div class="ml-flow" id="ml-flow-container" style="display:${state.explainerOpen ? 'flex' : 'none'};">
                    ${flowItems}
                </div>
            </div>
        `;
    }

    // ── 2. Model Metrics ───────────────────────────────────────────────
    function renderMetrics() {
        const a = state.accuracy;
        const noModel = !a;

        const cards = [
            { label: 'MAE', value: noModel ? '—' : App.formatNumber(parseFloat(a.mae).toFixed(2)) },
            { label: 'RMSE', value: noModel ? '—' : App.formatNumber(parseFloat(a.rmse).toFixed(2)) },
            { label: 'MAPE (%)', value: noModel ? '—' : parseFloat(a.mape).toFixed(1) + '%' },
            { label: 'R² Score', value: noModel ? '—' : parseFloat(a.r2 ?? a.r2_score ?? 0).toFixed(3) }
        ];

        const lastTrained = noModel
            ? null
            : (a.last_trained || a.last_evaluated || a.trained_at || null);

        return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:var(--spacing-md, 1rem);margin-bottom:var(--spacing-lg, 1.5rem);">
                ${cards.map(c => `
                    <div class="metric-card">
                        <div class="metric-value">${c.value}</div>
                        <div class="metric-label">${c.label}</div>
                    </div>
                `).join('')}
            </div>
            <div style="text-align:right;font-size:0.8rem;color:var(--color-text-secondary, #94a3b8);margin-top:-0.75rem;margin-bottom:var(--spacing-lg, 1.5rem);">
                ${noModel
                    ? '<em>No model trained yet</em>'
                    : `Last Trained: ${App.formatDate(lastTrained) || '—'}`}
            </div>
        `;
    }

    // ── 3. Training Controls ───────────────────────────────────────────
    function renderTrainingControls() {
        return `
            <div class="card" style="padding:var(--spacing-lg, 1.5rem);margin-bottom:var(--spacing-lg, 1.5rem);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem;">
                <div style="display:flex;align-items:flex-end;gap:1rem;flex-wrap:wrap;">
                    <div style="display:flex;flex-direction:column;gap:0.35rem;">
                        <label style="font-size:0.75rem;text-transform:uppercase;color:var(--color-text-secondary, #94a3b8);font-weight:600;letter-spacing:0.05em;">Algorithm</label>
                        <select id="train-algo-select" class="form-control" style="min-width:200px;padding:0.5rem 0.75rem;">
                            <option value="random_forest">🌲 Random Forest (Ensemble)</option>
                            <option value="gradient_boosting">⚡ Gradient Boosting</option>
                            <option value="linear_regression">📐 Linear Regression (Baseline)</option>
                        </select>
                    </div>
                    <button class="btn btn-primary" id="btn-train" style="height:38px;display:inline-flex;align-items:center;gap:0.5rem;font-weight:600;" ${state.isTraining ? 'disabled' : ''}>
                        ${state.isTraining ? '⏳ Retraining Model…' : '🚀 Train ML Model'}
                    </button>
                    <span style="font-size:0.8rem;color:var(--color-text-muted);margin-bottom:8px;">
                        Trains on 2 years of daily sales with 80/20 train/test evaluation.
                    </span>
                </div>
                <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                    <a href="dataset/grocery_demand_features_train.csv" download="grocery_demand_features_train.csv" class="btn btn-secondary" style="height:38px;display:inline-flex;align-items:center;gap:0.5rem;font-size:0.875rem;text-decoration:none;">
                        <span>📥</span> Download Dataset (.CSV)
                    </a>
                    <button class="btn btn-secondary" id="btn-deep-dive" style="height:38px;display:inline-flex;align-items:center;gap:0.5rem;font-size:0.875rem;">
                        <span>🧠</span> Architecture & Math Deep-Dive
                    </button>
                </div>
            </div>
        `;
    }

    // ── 4. Product Forecast Section ────────────────────────────────────
    function renderForecastSection() {
        const productOptions = state.products.map(p =>
            `<option value="${p.id}" ${state.selectedProductId === p.id ? 'selected' : ''}>${p.name}${p.sku ? ' (' + p.sku + ')' : ''}</option>`
        ).join('');

        const horizons = [7, 14, 30];

        return `
            <div class="card" style="padding:var(--spacing-lg, 1.5rem);margin-bottom:var(--spacing-lg, 1.5rem);">
                <h3 style="margin:0 0 1rem 0;">Product Demand Forecast</h3>

                <div class="forecast-controls">
                    <div style="flex:1;min-width:200px;">
                        <label style="font-size:0.8rem;color:var(--color-text-secondary, #94a3b8);display:block;margin-bottom:0.35rem;">Product</label>
                        <select id="forecast-product-select" class="form-control">
                            ${state.products.length > 0 ? productOptions : '<option>No products available</option>'}
                        </select>
                    </div>

                    <div>
                        <label style="font-size:0.8rem;color:var(--color-text-secondary, #94a3b8);display:block;margin-bottom:0.35rem;">Forecast Horizon</label>
                        <div style="display:flex;gap:0.5rem;">
                            ${horizons.map(d => `
                                <button class="horizon-btn ${state.forecastDays === d ? 'active' : ''}" data-days="${d}">
                                    ${d} days
                                </button>
                            `).join('')}
                        </div>
                    </div>

                    <div style="align-self:flex-end;">
                        <button class="btn btn-primary" id="btn-generate-forecast" ${state.isForecasting ? 'disabled' : ''}>
                            ${state.isForecasting ? '⏳ Generating…' : '📈 Generate Forecast'}
                        </button>
                    </div>
                </div>

                <!-- Chart -->
                <div style="position:relative;height:320px;margin-bottom:1.5rem;">
                    <canvas id="forecast-chart"></canvas>
                </div>

                <!-- Forecast Table -->
                <div id="forecast-table-wrapper">
                    ${renderForecastTable()}
                </div>
            </div>
        `;
    }

    function renderForecastTable() {
        if (!state.forecast || state.forecast.length === 0) {
            return '<div class="empty-state">No forecast data yet. Select a product and click Generate Forecast.</div>';
        }

        const curProd = state.products.find(p => p.id === state.selectedProductId) || {};
        let runningStock = Number(curProd.stock_quantity ?? 0);

        const rows = state.forecast.map(f => {
            const dem = Number(f.predicted_demand || 0);
            runningStock = parseFloat((runningStock - dem).toFixed(1));
            const confRange = f.confidence_interval || `[${f.confidence_lower ?? 0} - ${f.confidence_upper ?? dem}]`;
            const stockClass = runningStock <= 0 ? 'color:#ef4444;font-weight:700;' : (runningStock <= (curProd.reorder_level || 10) ? 'color:#f59e0b;font-weight:600;' : 'color:#10b981;');

            return `
                <tr>
                    <td>${App.formatDate(f.forecast_date || f.date)}</td>
                    <td style="font-weight:600;color:var(--color-primary);font-family:var(--font-family-mono);">${dem.toFixed(1)} units</td>
                    <td style="font-size:0.82rem;color:var(--color-text-secondary);font-family:var(--font-family-mono);">${confRange}</td>
                    <td style="${stockClass}font-family:var(--font-family-mono);">${runningStock <= 0 ? '0.0 (Stockout!)' : runningStock.toFixed(1) + ' left'}</td>
                </tr>
            `;
        }).join('');

        return `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Forecast Date</th>
                        <th>Predicted Demand</th>
                        <th>95% Confidence Range</th>
                        <th>Projected Closing Stock</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        `;
    }

    // ── 4b. Live Feature Inspector Panel ────────────────────────────────
    function renderFeatureInspector() {
        const feats = state.selectedFeatures;
        if (!feats) return '';

        const curProd = state.products.find(p => p.id === state.selectedProductId) || {};

        return `
            <div class="card" style="padding:var(--spacing-lg, 1.5rem);margin-bottom:var(--spacing-lg, 1.5rem);border-left:4px solid var(--color-primary);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:8px;">
                    <div>
                        <span style="font-size:0.75rem;text-transform:uppercase;color:var(--color-primary);font-weight:700;letter-spacing:0.05em;">Real-Time Feature Engineering</span>
                        <h3 style="margin:2px 0 0 0;font-size:1.15rem;">Live ML Feature Vector: ${curProd.name || feats.product_name}</h3>
                    </div>
                    <span class="badge badge-info" style="font-family:var(--font-family-mono);padding:4px 10px;">
                        Department: ${curProd.category_name || feats.category_name}
                    </span>
                </div>

                <p style="font-size:0.85rem;color:var(--color-text-secondary);margin-bottom:1.25rem;">
                    These are the exact numerical features extracted from the 2-year transactional timeline that the regression algorithm (Random Forest / Gradient Boosting) uses to predict forward demand for this specific SKU:
                </p>

                <!-- Grid of Features -->
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:1.25rem;">
                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">7-Day Velocity (SMA)</div>
                        <div style="font-size:1.25rem;font-weight:700;color:var(--color-primary);">${feats.rolling_7_sma} units/day</div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">Short-term purchase speed</div>
                    </div>

                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">14-Day Velocity (SMA)</div>
                        <div style="font-size:1.25rem;font-weight:700;color:var(--color-text-primary);">${feats.rolling_14_sma} units/day</div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">Mid-term smoothed velocity</div>
                    </div>

                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">30-Day Baseline (SMA)</div>
                        <div style="font-size:1.25rem;font-weight:700;color:#38bdf8;">${feats.rolling_30_sma} units/day</div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">Long-term baseline anchor (32% wt)</div>
                    </div>

                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">Lag-1 (Yesterday)</div>
                        <div style="font-size:1.25rem;font-weight:700;color:var(--color-text-primary);">${feats.lag_1} units</div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">Immediate autoregression</div>
                    </div>

                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">Lag-7 (Same Weekday)</div>
                        <div style="font-size:1.25rem;font-weight:700;color:var(--color-text-primary);">${feats.lag_7} units</div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">Day-of-week memory</div>
                    </div>

                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">Seasonal Deviation</div>
                        <div style="font-size:1.25rem;font-weight:700;color:${feats.seasonal_deviation >= 0 ? '#10b981' : '#f59e0b'};">
                            ${feats.seasonal_deviation >= 0 ? '+' : ''}${feats.seasonal_deviation}
                        </div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">SMA(7) - SMA(30) shift</div>
                    </div>

                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">Stock-to-Reorder Ratio</div>
                        <div style="font-size:1.25rem;font-weight:700;color:${feats.stock_ratio <= 1.0 ? '#ef4444' : '#10b981'};">
                            ${feats.stock_ratio}x
                        </div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">${feats.stock} stock / ${feats.reorder_level} threshold</div>
                    </div>

                    <div style="background:rgba(0,0,0,0.25);border:1px solid var(--color-border);border-radius:6px;padding:10px 14px;">
                        <div style="font-size:0.75rem;color:var(--color-text-muted);">Day of Week & Calendar</div>
                        <div style="font-size:1.15rem;font-weight:700;color:var(--color-text-primary);">${feats.day_of_week}</div>
                        <div style="font-size:0.7rem;color:var(--color-text-secondary);">Weekend Multiplier: ${feats.is_weekend ? '1.6x (Active Peak)' : '1.0x (Standard)'}</div>
                    </div>
                </div>

                <div style="font-size:0.82rem;background:rgba(0,212,170,0.06);border:1px dashed var(--color-primary);border-radius:6px;padding:10px 14px;color:var(--color-text-secondary);line-height:1.5;">
                    <strong>Supervised Target Formulation (y<sub>t+1</sub>):</strong>
                    <span style="font-family:var(--font-family-mono);color:var(--color-text-primary);">
                        Predicted Demand<sub>t+1</sub> = f(Rolling30 &times; 0.32 + Seasonal &times; 0.10 + Rolling14 &times; 0.09 + Month &times; 0.07 + Price &times; 0.06 + Weekday &times; 0.06 + Lags &times; 0.05)
                    </span>
                    <div style="margin-top:4px;font-size:0.78rem;color:var(--color-text-muted);">
                        Today's Live Sold: <strong style="color:var(--color-primary);">${feats.today_sold ?? 0} units</strong> &bull;
                        Last 90 Days Total Volume: <strong>${feats.recent_90d_sold ?? 0} units</strong>
                    </div>
                </div>
            </div>
        `;
    }

    // ── 5. All Products Stock vs Demand Table ──────────────────────────
    function renderStockDemandTable() {
        if (state.stockDemand.length === 0) {
            return '';
        }

        const q = (state.matrixSearch || '').trim().toLowerCase();
        const filteredRows = q
            ? state.stockDemand.filter(r => r.name.toLowerCase().includes(q))
            : state.stockDemand;

        const totalPred7 = state.stockDemand.reduce((acc, r) => acc + (Number(r.demand7) || 0), 0);
        const riskCount = state.stockDemand.filter(r => r.status === 'critical' || r.status === 'low').length;

        const statusBadge = (s) => {
            const map = {
                ok: { cls: 'stock-status-ok', label: 'OK' },
                low: { cls: 'stock-status-low', label: 'LOW' },
                critical: { cls: 'stock-status-critical', label: 'CRITICAL' }
            };
            const info = map[s] || map.ok;
            return `<span class="badge ${info.cls}" style="font-weight:600;">${info.label}</span>`;
        };

        const rows = filteredRows.map(r => {
            const deficit = Math.max(0, r.demand7 - r.stock);
            const suggestedReorder = r.recommended_po_quantity || (r.status === 'ok' ? 0 : Math.max(15, Math.round(deficit + (r.demand7 * 0.5))));

            return `
                <tr>
                    <td><strong>${r.name}</strong></td>
                    <td style="font-weight:600;font-family:var(--font-family-mono);">${App.formatNumber(r.stock)}</td>
                    <td style="font-weight:600;color:var(--color-primary);font-family:var(--font-family-mono);">${Number(r.demand7).toFixed(1)}</td>
                    <td>${statusBadge(r.status)}</td>
                    <td style="font-family:var(--font-family-mono);color:${suggestedReorder > 0 ? '#f59e0b' : 'var(--color-text-muted)'};font-weight:${suggestedReorder > 0 ? '600' : 'normal'};">
                        ${suggestedReorder > 0 ? `+${suggestedReorder} pcs` : '—'}
                    </td>
                    <td>
                        <div style="display:flex;gap:6px;">
                            <button class="btn btn-sm btn-outline view-forecast-btn" data-pid="${r.id}">Forecast</button>
                            ${suggestedReorder > 0 ? `
                                <button class="btn btn-sm btn-primary reorder-btn" data-pid="${r.id}" data-name="${r.name}" data-qty="${suggestedReorder}">
                                    📦 Reorder
                                </button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="card" style="padding:var(--spacing-lg, 1.5rem);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:12px;">
                    <div>
                        <h3 style="margin:0;">Stock vs Predicted Demand (Automated Reorder Matrix)</h3>
                        <span style="font-size:0.8rem;color:var(--color-text-secondary);">
                            ${state.stockDemand.length} products tracked &bull;
                            <strong>${totalPred7.toFixed(1)} units</strong> predicted next 7 days &bull;
                            <strong style="color:${riskCount > 0 ? '#f59e0b' : '#10b981'};">${riskCount} items</strong> at stockout risk
                        </span>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <input type="text" id="matrix-search-input" class="form-control" style="min-width:220px;padding:0.45rem 0.75rem;font-size:0.85rem;" placeholder="Filter matrix by product..." value="${state.matrixSearch || ''}">
                        <button class="btn btn-sm btn-secondary" id="btn-refresh-matrix" title="Recalculate forecasts across all products">↻ Recalculate All</button>
                    </div>
                </div>
                <div style="overflow-x:auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Product Name</th>
                                <th>Current Stock</th>
                                <th>7‑Day Predicted Demand</th>
                                <th>Status</th>
                                <th>Suggested Reorder</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>${rows.length > 0 ? rows : '<tr><td colspan="6" style="text-align:center;padding:20px;">No products match your search.</td></tr>'}</tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ── Event binding ──────────────────────────────────────────────────
    function attachEvents() {
        // Toggle explainer
        const toggleBtn = document.getElementById('btn-toggle-explainer');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                state.explainerOpen = !state.explainerOpen;
                const flow = document.getElementById('ml-flow-container');
                if (flow) flow.style.display = state.explainerOpen ? 'flex' : 'none';
                toggleBtn.textContent = state.explainerOpen ? 'Hide' : 'Show';
            });
        }

        // Train
        const trainBtn = document.getElementById('btn-train');
        if (trainBtn) {
            trainBtn.addEventListener('click', handleTrain);
        }

        // Deep-Dive Modal
        const deepDiveBtn = document.getElementById('btn-deep-dive');
        if (deepDiveBtn) {
            deepDiveBtn.addEventListener('click', showDeepDiveModal);
        }

        // Product select
        const productSelect = document.getElementById('forecast-product-select');
        if (productSelect) {
            productSelect.addEventListener('change', async (e) => {
                state.selectedProductId = parseInt(e.target.value);
                await handleGenerateForecast();
            });
        }

        // Horizon buttons (immediately regenerate forecast for chosen horizon)
        document.querySelectorAll('.horizon-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                state.forecastDays = parseInt(btn.dataset.days);
                document.querySelectorAll('.horizon-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                await handleGenerateForecast();
            });
        });

        // Matrix search & recalculate all
        const matrixSearchInput = document.getElementById('matrix-search-input');
        if (matrixSearchInput) {
            matrixSearchInput.addEventListener('input', (e) => {
                state.matrixSearch = e.target.value;
                renderUI();
                const el = document.getElementById('matrix-search-input');
                if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
            });
        }

        const refreshMatrixBtn = document.getElementById('btn-refresh-matrix');
        if (refreshMatrixBtn) {
            refreshMatrixBtn.addEventListener('click', async () => {
                refreshMatrixBtn.disabled = true;
                refreshMatrixBtn.textContent = 'Recalculating...';
                for (const p of state.products) {
                    try { await window.API.post(`/predictions/generate/${p.id}?days=7`); } catch (_) {}
                }
                await buildStockDemand(state.products);
                window.App.toast('All product forecasts recalculated from latest sales!', 'success');
                renderUI();
            });
        }

        // Generate forecast
        const genBtn = document.getElementById('btn-generate-forecast');
        if (genBtn) {
            genBtn.addEventListener('click', handleGenerateForecast);
        }

        // View Forecast buttons in stock table
        document.querySelectorAll('.view-forecast-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const pid = parseInt(btn.dataset.pid);
                state.selectedProductId = pid;
                state.forecastDays = 7;
                handleGenerateForecast();
                // Scroll to forecast section
                const forecastCard = document.getElementById('forecast-product-select');
                if (forecastCard) forecastCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });

        // 1-Click Reorder button
        document.querySelectorAll('.reorder-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const pid = parseInt(btn.dataset.pid);
                const name = btn.dataset.name;
                const qty = parseInt(btn.dataset.qty) || 20;

                window.App.showModal(`Create Reorder PO — ${name}`, `
                    <form id="reorder-po-form">
                        <p style="font-size:0.85rem;color:var(--color-text-secondary);margin-bottom:15px;">
                            Auto-generated Purchase Order to prevent stockout based on 7-day forward demand predictions.
                        </p>
                        <div class="form-group" style="margin-bottom:12px;">
                            <label style="display:block;margin-bottom:4px;font-weight:600;">Product</label>
                            <input type="text" class="form-control" value="${name}" disabled style="width:100%;">
                        </div>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:15px;">
                            <div class="form-group">
                                <label style="display:block;margin-bottom:4px;font-weight:600;">Recommended Qty *</label>
                                <input type="number" id="quick-po-qty" class="form-control" value="${qty}" min="1" style="width:100%;font-size:1.1rem;font-weight:700;" required>
                            </div>
                            <div class="form-group">
                                <label style="display:block;margin-bottom:4px;font-weight:600;">Supplier</label>
                                <select id="quick-po-sup" class="form-control" style="width:100%;">
                                    <option value="1">Reliance Fresh Supply Chain</option>
                                    <option value="2">ITC Agri Business</option>
                                    <option value="3">Amul Wholesale Depot</option>
                                    <option value="6">Adani Wilmar Distribution</option>
                                    <option value="12" selected>Metro Cash & Carry</option>
                                </select>
                            </div>
                        </div>
                        <div style="display:flex;justify-content:flex-end;gap:10px;">
                            <button type="button" class="btn btn-secondary" onclick="App.hideModal()">Cancel</button>
                            <button type="submit" class="btn btn-primary" style="font-weight:600;">✓ Issue Purchase Order</button>
                        </div>
                    </form>
                `);

                document.getElementById('reorder-po-form').addEventListener('submit', async (ev) => {
                    ev.preventDefault();
                    const subQty = parseInt(document.getElementById('quick-po-qty').value) || qty;
                    const supId = parseInt(document.getElementById('quick-po-sup').value) || 12;
                    const supSelect = document.getElementById('quick-po-sup');
                    const supName = supSelect.options[supSelect.selectedIndex].text;

                    try {
                        await window.API.procurement.create({
                            supplier_id: supId,
                            supplier_name: supName,
                            total_cost: subQty * 85,
                            items: [{
                                product_id: pid,
                                product_name: name,
                                quantity: subQty,
                                unit_cost: 85,
                                subtotal: subQty * 85
                            }]
                        });
                        window.App.hideModal();
                        window.App.toast(`Purchase Order created for ${name} (+${subQty} pcs)!`, 'success');
                    } catch (err) {
                        window.App.toast('Failed to create PO: ' + err.message, 'error');
                    }
                });
            });
        });

        // Render chart if forecast data exists
        renderForecastChart();
    }

    // ── Handlers ───────────────────────────────────────────────────────
    async function handleTrain() {
        const algo = document.getElementById('train-algo-select')?.value || 'random_forest';
        state.isTraining = true;
        renderUI();
        try {
            await window.API.predictions.train(algo);
            window.App.toast(`Model trained successfully using ${algo.replace('_', ' ')}!`, 'success');
            try {
                state.accuracy = await window.API.predictions.getAccuracy();
                if (state.selectedProductId) {
                    const [result, feats] = await Promise.all([
                        window.API.post(`/predictions/generate/${state.selectedProductId}?days=${state.forecastDays}`),
                        window.API.predictions.getFeatures(state.selectedProductId).catch(() => null)
                    ]);
                    state.forecast = Array.isArray(result) ? result : (result.predictions || result.forecast || []);
                    state.selectedFeatures = feats;
                }
                await buildStockDemand(state.products);
            } catch (_) {}
        } catch (err) {
            window.App.toast('Training failed: ' + err.message, 'error');
        } finally {
            state.isTraining = false;
            renderUI();
        }
    }

    async function showDeepDiveModal() {
        try {
            const data = await window.API.predictions.getHowItWorks();
            const stagesHTML = (data.stages || []).map(s => `
                <div style="background:var(--color-bg-card);border:1px solid var(--color-border);border-radius:var(--radius-md);padding:1rem;margin-bottom:0.75rem;">
                    <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.5rem;">
                        <span style="font-size:1.5rem;width:38px;height:38px;border-radius:8px;background:rgba(0,212,170,0.12);display:inline-flex;align-items:center;justify-content:center;">${s.icon}</span>
                        <div>
                            <span style="font-size:0.7rem;text-transform:uppercase;color:var(--color-primary);font-weight:700;letter-spacing:0.05em;">Stage ${s.step}</span>
                            <h4 style="margin:0;font-size:1rem;color:var(--color-text-primary);">${s.title}</h4>
                        </div>
                    </div>
                    <p style="font-size:0.85rem;color:var(--color-text-secondary);margin-bottom:0.5rem;line-height:1.4;">${s.summary}</p>
                    ${Array.isArray(s.details) ? `
                        <ul style="margin:0;padding-left:1.25rem;font-size:0.8rem;color:var(--color-text-muted);line-height:1.6;">
                            ${s.details.map(d => `<li>${d}</li>`).join('')}
                        </ul>
                    ` : `<div style="font-size:0.8rem;color:var(--color-text-muted);line-height:1.5;">${s.details}</div>`}
                </div>
            `).join('');

            const formulasHTML = (data.formulas || []).map(f => `
                <div style="background:rgba(0,0,0,0.3);border-left:3px solid var(--color-primary);padding:0.75rem 1rem;border-radius:4px;margin-bottom:0.5rem;">
                    <div style="font-weight:600;font-size:0.85rem;color:var(--color-text-primary);">${f.name}</div>
                    <div style="font-family:var(--font-family-mono);color:var(--color-secondary);font-size:0.85rem;margin:0.25rem 0;">${f.formula}</div>
                    <div style="font-size:0.75rem;color:var(--color-text-muted);">${f.purpose}</div>
                </div>
            `).join('');

            const modalHTML = `
                <div style="max-height:75vh;overflow-y:auto;padding-right:0.5rem;">
                    <p style="font-size:0.9rem;color:var(--color-text-secondary);margin-bottom:1.25rem;line-height:1.5;">
                        ${data.description}
                    </p>

                    <h4 style="font-size:0.95rem;text-transform:uppercase;letter-spacing:0.05em;color:var(--color-primary);margin-bottom:0.75rem;">
                        Pipeline Execution Architecture
                    </h4>
                    ${stagesHTML}

                    <h4 style="font-size:0.95rem;text-transform:uppercase;letter-spacing:0.05em;color:var(--color-primary);margin:1.25rem 0 0.75rem 0;">
                        Statistical Evaluation Metrics & Formulations
                    </h4>
                    ${formulasHTML}

                    <div style="display:flex;justify-content:flex-end;margin-top:1.25rem;">
                        <button class="btn btn-primary" onclick="App.hideModal()">Understood</button>
                    </div>
                </div>
            `;

            App.showModal('Machine Learning Architecture & Mathematical Formulation', modalHTML, 'modal-wide');
        } catch (e) {
            App.toast('Could not load ML details: ' + e.message, 'error');
        }
    }

    async function handleGenerateForecast() {
        if (!state.selectedProductId) {
            window.App.toast('Please select a product first.', 'error');
            return;
        }

        state.isForecasting = true;
        renderUI();

        try {
            const [result, feats] = await Promise.all([
                window.API.post(`/predictions/generate/${state.selectedProductId}?days=${state.forecastDays}`),
                window.API.predictions.getFeatures(state.selectedProductId).catch(() => null)
            ]);

            state.forecast = Array.isArray(result) ? result : (result.predictions || result.forecast || []);
            state.selectedFeatures = feats;
            await buildStockDemand(state.products);

            window.App.toast('Forecast & live sales features updated!', 'success');
        } catch (err) {
            window.App.toast('Forecast failed: ' + err.message, 'error');
            state.forecast = [];
        } finally {
            state.isForecasting = false;
            renderUI();
        }
    }

    // ── Chart rendering ────────────────────────────────────────────────
    function renderForecastChart() {
        if (!state.forecast || state.forecast.length === 0) return;

        const labels = state.forecast.map(f => {
            const d = f.forecast_date || f.date;
            return App.formatDate(d);
        });
        const data = state.forecast.map(f => parseFloat(Number(f.predicted_demand || 0).toFixed(1)));
        const upperData = state.forecast.map(f => parseFloat(Number(f.confidence_upper ?? f.predicted_demand ?? 0).toFixed(1)));

        window.ChartHelper.createAreaChart('forecast-chart', labels, [
            {
                label: 'Predicted Demand (units)',
                data: data,
                borderColor: '#00d4aa'
            },
            {
                label: 'Upper 95% Bound',
                data: upperData,
                borderColor: '#38bdf8',
                borderDash: [5, 5]
            }
        ]);
    }

    // ── Cleanup ────────────────────────────────────────────────────────
    function destroy() {
        window.ChartHelper.destroyChart('forecast-chart');
        if (container) {
            container.innerHTML = '';
        }
        // Reset transient state but keep explainer preference
        state.forecast = [];
        state.selectedProductId = null;
    }

    return { render, destroy };
})();
