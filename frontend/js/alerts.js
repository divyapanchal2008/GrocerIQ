window.AlertsPage = (function() {
    let container = null;
    let state = {
        alerts: [],
        isLoading: false,
        error: null,
        filter: 'all'
    };

    function render() {
        container = document.getElementById('page-container');
        if (!container) return;
        fetchData();
    }

    async function fetchData() {
        state.isLoading = true;
        renderUI();

        try {
            state.alerts = await window.API.alerts.getAll();
            state.error = null;
        } catch(e) {
            state.error = "Failed to load alerts: " + e.message;
        } finally {
            state.isLoading = false;
            renderUI();
        }
    }
    
    function formatDate(dateStr) {
        if (!dateStr) return '';
        return new Date(dateStr).toLocaleString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    function getSeverityFromType(alertType) {
        const type = (alertType || '').toUpperCase();
        if (type === 'CRITICAL' || type === 'LOW_STOCK') return 'critical';
        if (type === 'WARNING') return 'high';
        if (type === 'INFO') return 'low';
        return 'medium';
    }

    function renderUI() {
        if (!container) return;

        let filteredAlerts = state.alerts;
        if (state.filter !== 'all') {
            if (state.filter === 'unread') {
                filteredAlerts = state.alerts.filter(a => !a.is_read);
            } else {
                filteredAlerts = state.alerts.filter(a => getSeverityFromType(a.alert_type) === state.filter);
            }
        }

        let html = `
            <div class="page-header">
                <h2>Alert Management</h2>
                <div class="filter-controls" style="display:flex;gap:10px;align-items:center;">
                    <label>Filter: </label>
                    <select id="severity-filter" class="form-control">
                        <option value="all" ${state.filter === 'all' ? 'selected' : ''}>All</option>
                        <option value="unread" ${state.filter === 'unread' ? 'selected' : ''}>Unread</option>
                        <option value="critical" ${state.filter === 'critical' ? 'selected' : ''}>Critical</option>
                        <option value="high" ${state.filter === 'high' ? 'selected' : ''}>High</option>
                        <option value="medium" ${state.filter === 'medium' ? 'selected' : ''}>Medium</option>
                        <option value="low" ${state.filter === 'low' ? 'selected' : ''}>Low</option>
                    </select>
                    <button class="btn btn-secondary" id="btn-check-alerts">Run Alert Check</button>
                </div>
            </div>
        `;

        if (state.isLoading) {
            html += `<div class="loading-spinner">Loading alerts...</div>`;
        } else if (state.error) {
            html += `<div class="error-message">${state.error}</div>`;
        } else if (filteredAlerts.length === 0) {
            html += `<div class="empty-state">No alerts found.</div>`;
        } else {
            html += `<div class="alerts-list">`;
            filteredAlerts.forEach(alert => {
                const severity = getSeverityFromType(alert.alert_type);
                html += `
                    <div class="alert-card ${severity} ${alert.is_read ? 'acknowledged' : ''}" data-id="${alert.id}" style="margin-bottom:12px;padding:16px;border-radius:8px;border-left:4px solid ${severity === 'critical' ? '#ef4444' : severity === 'high' ? '#f59e0b' : severity === 'medium' ? '#3b82f6' : '#10b981'};">
                        <div class="alert-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                            <h4 style="margin:0;">
                                ${alert.alert_type || 'ALERT'} 
                                <span class="badge badge-${severity}" style="font-size:0.75rem;">${severity}</span>
                            </h4>
                            <span class="alert-date" style="opacity:0.7;font-size:0.85rem;">${formatDate(alert.created_at)}</span>
                        </div>
                        <div class="alert-body" style="margin-bottom:10px;">
                            <p style="margin:0;">${alert.message || ''}</p>
                        </div>
                        <div class="alert-actions">
                            ${!alert.is_read 
                                ? `<button class="btn btn-secondary btn-sm btn-ack" data-id="${alert.id}">Acknowledge</button>` 
                                : `<span class="text-muted" style="opacity:0.6;">✓ Acknowledged</span>`}
                        </div>
                    </div>
                `;
            });
            html += `</div>`;
        }

        container.innerHTML = html;
        attachEvents();
    }

    function attachEvents() {
        const filterSelect = document.getElementById('severity-filter');
        if (filterSelect) {
            filterSelect.addEventListener('change', (e) => {
                state.filter = e.target.value;
                renderUI();
            });
        }

        const checkBtn = document.getElementById('btn-check-alerts');
        if (checkBtn) {
            checkBtn.addEventListener('click', async () => {
                checkBtn.disabled = true;
                checkBtn.textContent = 'Checking...';
                try {
                    const result = await window.API.alerts.check();
                    window.App.toast(result.message || 'Alert check complete', 'success');
                    fetchData();
                } catch (err) {
                    window.App.toast('Alert check failed: ' + err.message, 'error');
                    checkBtn.disabled = false;
                    checkBtn.textContent = 'Run Alert Check';
                }
            });
        }

        const ackBtns = document.querySelectorAll('.btn-ack');
        ackBtns.forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = parseInt(e.target.getAttribute('data-id'));
                e.target.disabled = true;
                e.target.textContent = 'Acknowledging...';
                try {
                    await window.API.alerts.acknowledge(id);
                    window.App.toast('Alert acknowledged', 'success');
                    // Update local state immediately for snappy UX
                    const alert = state.alerts.find(a => a.id === id);
                    if (alert) alert.is_read = true;
                    renderUI();
                } catch (err) {
                    window.App.toast('Failed to acknowledge: ' + err.message, 'error');
                    e.target.disabled = false;
                    e.target.textContent = 'Acknowledge';
                }
            });
        });
    }

    function destroy() {
        if (container) {
            container.innerHTML = '';
        }
    }

    return { render, destroy };
})();
