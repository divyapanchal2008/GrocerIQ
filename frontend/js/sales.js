/**
 * GrocerIQ - Sales Page
 * Comprehensive transaction management: summary stats, advanced filters,
 * paginated transaction log, and interactive receipt modal inspection.
 */

window.SalesPage = {
    allSales: [],
    filteredSales: [],
    currentPage: 1,
    perPage: 20,
    totalPages: 1,
    summary: {
        todayRevenue: 0,
        todayCount: 0,
        weekRevenue: 0,
        weekCount: 0,
        monthRevenue: 0,
        monthCount: 0,
        totalRevenue: 0,
        totalCount: 0
    },
    filters: {
        dateFrom: '',
        dateTo: '',
        paymentMethod: 'all',
        searchQuery: ''
    },
    // Point of Sale (POS) Checkout State
    posProducts: [],
    posCategories: [],
    posCart: [],
    posPaymentMethod: 'Cash',
    posCashTendered: 0,
    posSearchQuery: '',
    posCategoryFilter: 'all',

    render: async function() {
        const container = document.getElementById('page-container');
        if (!container) return;

        // Loading state
        container.innerHTML = `
            <div class="page-header">
                <h2>Sales Transactions</h2>
            </div>
            <div class="stats-row">
                ${[1, 2, 3, 4].map(() => `<div class="stat-item skeleton" style="height: 90px;"></div>`).join('')}
            </div>
            <div class="filter-bar skeleton" style="height: 70px; margin-top: 1rem;"></div>
            <div class="card skeleton" style="height: 400px; margin-top: 1rem;"></div>
        `;

        await this.loadData();
        this.renderView();
    },

    loadData: async function() {
        let salesData = [];
        let summaryData = {};

        // 1. Fetch All Sales Transactions till date (newest first)
        try {
            const res = await window.API.get('/sales?page=1&per_page=10000');
            if (Array.isArray(res)) {
                salesData = res;
            } else if (res && Array.isArray(res.items)) {
                salesData = res.items;
            } else if (res && Array.isArray(res.sales)) {
                salesData = res.sales;
            }
        } catch (e) {
            console.warn('API /sales error:', e);
        }

        // 2. Fetch Exact Sales Summary
        try {
            summaryData = await window.API.get('/sales/summary');
        } catch (e) {
            console.warn('API /sales/summary error:', e);
        }

        if (!Array.isArray(salesData)) {
            salesData = [];
        }

        this.allSales = salesData;
        this.computeSummary(summaryData);
        this.applyFilters(false);
    },

    computeSummary: function(apiSummary = {}) {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const sevenDaysAgo = startOfToday - 6 * 86400000;
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

        let todayRev = 0, todayCnt = 0;
        let weekRev = 0, weekCnt = 0;
        let monthRev = 0, monthCnt = 0;
        let totalRev = 0, totalCnt = this.allSales.length;

        this.allSales.forEach(s => {
            const amt = parseFloat(s.total_amount) || 0;
            totalRev += amt;

            if (s.transaction_date) {
                const normalized = s.transaction_date.replace(' ', 'T');
                const txTime = new Date(normalized).getTime();
                if (!isNaN(txTime)) {
                    if (txTime >= startOfToday) {
                        todayRev += amt;
                        todayCnt++;
                    }
                    if (txTime >= sevenDaysAgo) {
                        weekRev += amt;
                        weekCnt++;
                    }
                    if (txTime >= startOfMonth) {
                        monthRev += amt;
                        monthCnt++;
                    }
                }
            }
        });

        this.summary = {
            todayRevenue: apiSummary.today_revenue !== undefined ? apiSummary.today_revenue : parseFloat(todayRev.toFixed(2)),
            todayCount: apiSummary.today_count !== undefined ? apiSummary.today_count : todayCnt,
            weekRevenue: apiSummary.week_revenue !== undefined ? apiSummary.week_revenue : parseFloat(weekRev.toFixed(2)),
            weekCount: apiSummary.week_count !== undefined ? apiSummary.week_count : weekCnt,
            monthRevenue: apiSummary.month_revenue !== undefined ? apiSummary.month_revenue : parseFloat(monthRev.toFixed(2)),
            monthCount: apiSummary.month_count !== undefined ? apiSummary.month_count : monthCnt,
            totalRevenue: apiSummary.total_revenue !== undefined ? apiSummary.total_revenue : parseFloat(totalRev.toFixed(2)),
            totalCount: apiSummary.transaction_count !== undefined ? apiSummary.transaction_count : totalCnt
        };
    },

    renderView: function() {
        const container = document.getElementById('page-container');
        if (!container) return;

        container.innerHTML = `
            <div class="page-header">
                <div>
                    <h2>Sales Transactions</h2>
                    <p class="text-secondary" style="margin-bottom:0; font-size:0.875rem;">Monitor point-of-sale operations, order histories & revenue streams</p>
                </div>
                <div class="page-actions" style="display:flex; gap:0.75rem; align-items:center;">
                    <button class="btn btn-primary" onclick="SalesPage.openPOSModal()" style="display:inline-flex; align-items:center; gap:0.5rem; font-weight:600; box-shadow: 0 4px 15px rgba(0, 212, 170, 0.35);">
                        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
                        + New Sale / Checkout
                    </button>
                    <button class="btn btn-secondary" onclick="SalesPage.loadData().then(() => SalesPage.renderView())">
                        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
                        Refresh
                    </button>
                </div>
            </div>

            <!-- SUMMARY STATS: TODAY, THIS WEEK, THIS MONTH, TOTAL -->
            <div class="stats-row">
                <div class="stat-item">
                    <div class="stat-item-label">Today's Sales</div>
                    <div class="stat-item-value" style="color: var(--color-primary);">${App.formatCurrency(this.summary.todayRevenue)}</div>
                    <div class="stat-item-sub">
                        <span>${App.formatNumber(this.summary.todayCount)} transactions today</span>
                    </div>
                </div>

                <div class="stat-item">
                    <div class="stat-item-label">This Week</div>
                    <div class="stat-item-value" style="color: var(--color-secondary);">${App.formatCurrency(this.summary.weekRevenue)}</div>
                    <div class="stat-item-sub">
                        <span>${App.formatNumber(this.summary.weekCount)} transactions (7 days)</span>
                    </div>
                </div>

                <div class="stat-item">
                    <div class="stat-item-label">This Month</div>
                    <div class="stat-item-value" style="color: var(--color-accent-2);">${App.formatCurrency(this.summary.monthRevenue)}</div>
                    <div class="stat-item-sub">
                        <span>${App.formatNumber(this.summary.monthCount)} transactions this month</span>
                    </div>
                </div>

                <div class="stat-item">
                    <div class="stat-item-label">Total Revenue</div>
                    <div class="stat-item-value">${App.formatCurrency(this.summary.totalRevenue)}</div>
                    <div class="stat-item-sub">
                        <span>${App.formatNumber(this.summary.totalCount)} total orders recorded</span>
                    </div>
                </div>
            </div>

            <!-- 2-YEAR QUICK DATE PRESETS & LEDGER SPAN -->
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                    <span style="font-size:0.78rem; color:var(--color-text-secondary); font-weight:600; margin-right:4px;">Quick Range:</span>
                    <button class="btn btn-sm ${!this.filters.dateFrom && !this.filters.dateTo ? 'btn-primary' : 'btn-secondary'}" onclick="SalesPage.setQuickRange('all')">All 2 Years (${App.formatNumber(this.allSales.length)})</button>
                    <button class="btn btn-sm btn-secondary" onclick="SalesPage.setQuickRange('today')">Today</button>
                    <button class="btn btn-sm btn-secondary" onclick="SalesPage.setQuickRange('7d')">Last 7 Days</button>
                    <button class="btn btn-sm btn-secondary" onclick="SalesPage.setQuickRange('month')">This Month</button>
                    <button class="btn btn-sm btn-secondary" onclick="SalesPage.setQuickRange('2026')">Year 2026</button>
                    <button class="btn btn-sm btn-secondary" onclick="SalesPage.setQuickRange('2025')">Year 2025</button>
                    <button class="btn btn-sm btn-secondary" onclick="SalesPage.setQuickRange('2024')">Year 2024</button>
                </div>
                <div style="font-size:0.8rem; color:var(--color-text-secondary);" id="sales-range-info">
                    ${this.getRangeSummaryText()}
                </div>
            </div>

            <!-- FILTER BAR: DATE RANGE, PAYMENT METHOD, SEARCH -->
            <div class="filter-bar">
                <div class="filter-group">
                    <label for="sales-date-from">From Date</label>
                    <input type="date" id="sales-date-from" class="form-control" value="${this.filters.dateFrom}" onchange="SalesPage.onFilterChange()">
                </div>

                <div class="filter-group">
                    <label for="sales-date-to">To Date</label>
                    <input type="date" id="sales-date-to" class="form-control" value="${this.filters.dateTo}" onchange="SalesPage.onFilterChange()">
                </div>

                <div class="filter-group">
                    <label for="sales-payment-method">Payment Method</label>
                    <select id="sales-payment-method" class="form-control" onchange="SalesPage.onFilterChange()">
                        <option value="all" ${this.filters.paymentMethod === 'all' ? 'selected' : ''}>All Methods</option>
                        <option value="UPI" ${this.filters.paymentMethod === 'UPI' ? 'selected' : ''}>UPI</option>
                        <option value="UPI QR" ${this.filters.paymentMethod === 'UPI QR' ? 'selected' : ''}>UPI QR</option>
                        <option value="Cash" ${this.filters.paymentMethod === 'Cash' ? 'selected' : ''}>Cash</option>
                        <option value="Card" ${this.filters.paymentMethod === 'Card' ? 'selected' : ''}>Card</option>
                    </select>
                </div>

                <div class="filter-group" style="flex: 1; min-width: 200px;">
                    <label for="sales-search">Search Receipt, Cashier or Product</label>
                    <input type="text" id="sales-search" class="form-control" placeholder="e.g. REC-2026, Rajesh, Milk" value="${this.filters.searchQuery}" oninput="SalesPage.onFilterChange()">
                </div>

                <div class="filter-group" style="min-width: 110px;">
                    <label for="sales-per-page">Rows / Page</label>
                    <select id="sales-per-page" class="form-control" onchange="SalesPage.onPerPageChange(this.value)">
                        <option value="20" ${this.perPage === 20 ? 'selected' : ''}>20</option>
                        <option value="50" ${this.perPage === 50 ? 'selected' : ''}>50</option>
                        <option value="100" ${this.perPage === 100 ? 'selected' : ''}>100</option>
                        <option value="250" ${this.perPage === 250 ? 'selected' : ''}>250</option>
                    </select>
                </div>

                <div style="display:flex; gap:0.5rem; align-self:flex-end;">
                    <button class="btn btn-secondary" onclick="SalesPage.resetFilters()" title="Reset all filters">
                        Clear
                    </button>
                    <button class="btn btn-secondary" onclick="SalesPage.exportFilteredCSV()" title="Download filtered 2-year sales CSV">
                        📥 CSV
                    </button>
                </div>
            </div>

            <!-- TRANSACTIONS TABLE -->
            <div class="card">
                <div class="table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Date & Time</th>
                                <th>Receipt #</th>
                                <th>Cashier</th>
                                <th style="text-align: center;">Items</th>
                                <th style="text-align: right;">Total Amount</th>
                                <th>Payment Method</th>
                                <th style="text-align: center;">Action</th>
                            </tr>
                        </thead>
                        <tbody id="sales-table-body">
                            ${this.renderTableRows()}
                        </tbody>
                    </table>
                </div>

                <!-- PAGINATION CONTROLS -->
                <div class="pagination" id="sales-pagination">
                    ${this.renderPagination()}
                </div>
            </div>
        `;
    },

    getRangeSummaryText: function() {
        const list = this.filteredSales || [];
        if (list.length === 0) return '0 transactions matched';
        const filteredRev = list.reduce((acc, s) => acc + (parseFloat(s.total_amount) || 0), 0);
        const dates = list.map(s => (s.transaction_date || '').slice(0, 10)).filter(Boolean).sort();
        const minD = dates[0] ? App.formatDate(dates[0]) : '—';
        const maxD = dates[dates.length - 1] ? App.formatDate(dates[dates.length - 1]) : '—';
        return `Span: <strong>${minD}</strong> to <strong>${maxD}</strong> &bull; Filtered Total: <strong style="color:var(--color-primary);">${App.formatCurrency(parseFloat(filteredRev.toFixed(2)))}</strong> (${App.formatNumber(list.length)} bills)`;
    },

    setQuickRange: function(preset) {
        const now = new Date();
        const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const todayStr = fmt(now);

        if (preset === 'all') {
            this.filters.dateFrom = '';
            this.filters.dateTo = '';
        } else if (preset === 'today') {
            this.filters.dateFrom = todayStr;
            this.filters.dateTo = todayStr;
        } else if (preset === '7d') {
            const d7 = new Date(now);
            d7.setDate(d7.getDate() - 6);
            this.filters.dateFrom = fmt(d7);
            this.filters.dateTo = todayStr;
        } else if (preset === 'month') {
            const mStart = new Date(now.getFullYear(), now.getMonth(), 1);
            this.filters.dateFrom = fmt(mStart);
            this.filters.dateTo = todayStr;
        } else if (preset === '2026') {
            this.filters.dateFrom = '2026-01-01';
            this.filters.dateTo = '2026-12-31';
        } else if (preset === '2025') {
            this.filters.dateFrom = '2025-01-01';
            this.filters.dateTo = '2025-12-31';
        } else if (preset === '2024') {
            this.filters.dateFrom = '2024-01-01';
            this.filters.dateTo = '2024-12-31';
        }

        const fromEl = document.getElementById('sales-date-from');
        const toEl = document.getElementById('sales-date-to');
        if (fromEl) fromEl.value = this.filters.dateFrom;
        if (toEl) toEl.value = this.filters.dateTo;

        this.applyFilters(true);
    },

    onPerPageChange: function(val) {
        this.perPage = parseInt(val) || 20;
        this.currentPage = 1;
        const tbody = document.getElementById('sales-table-body');
        const pagination = document.getElementById('sales-pagination');
        if (tbody) tbody.innerHTML = this.renderTableRows();
        if (pagination) pagination.innerHTML = this.renderPagination();
    },

    exportFilteredCSV: function() {
        const rows = [['Receipt Number', 'Date & Time', 'Cashier', 'Items Count', 'Payment Method', 'Total Amount (INR)']];
        this.filteredSales.forEach(s => {
            const cashier = s.cashier_name || (s.cashier ? (s.cashier.full_name || s.cashier.username || s.cashier) : 'Rajesh Sharma');
            rows.push([
                s.receipt_number || `REC-${s.id}`,
                s.transaction_date || '',
                cashier,
                s.items_count || (Array.isArray(s.items) ? s.items.length : 1),
                s.payment_method || 'Cash',
                s.total_amount || 0
            ]);
        });
        const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `groceriq_sales_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        App.toast(`Exported ${this.filteredSales.length} sales transactions to CSV!`, 'success');
    },

    renderTableRows: function() {
        const start = (this.currentPage - 1) * this.perPage;
        const pageItems = this.filteredSales.slice(start, start + this.perPage);

        if (pageItems.length === 0) {
            return `
                <tr>
                    <td colspan="7">
                        <div class="empty-state" style="padding: var(--spacing-xl);">
                            <div class="empty-icon">🧾</div>
                            <h4>No transactions found</h4>
                            <p>No sales match your selected filters. Try broadening your criteria.</p>
                            <button class="btn btn-secondary btn-sm" onclick="SalesPage.resetFilters()">Reset Filters</button>
                        </div>
                    </td>
                </tr>
            `;
        }

        return pageItems.map(sale => {
            const dateStr = sale.transaction_date 
                ? new Date(String(sale.transaction_date).replace(' ', 'T')).toLocaleString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                })
                : 'N/A';

            const receipt = sale.receipt_number || `REC-${String(sale.id).padStart(5, '0')}`;
            const cashier = sale.cashier_name || (sale.cashier 
                ? (typeof sale.cashier === 'string' ? sale.cashier : (sale.cashier.full_name || sale.cashier.username || sale.cashier.name || `Staff #${sale.cashier_id}`))
                : (sale.cashier_id ? `Staff #${sale.cashier_id}` : 'POS Terminal'));
            const itemCount = Array.isArray(sale.items) ? sale.items.reduce((sum, it) => sum + (it.quantity || 1), 0) : (sale.items_count || 1);
            const method = sale.payment_method || 'Cash';
            const badgeClass = this.getPaymentBadgeClass(method);

            return `
                <tr onclick="SalesPage.showSaleDetails(${sale.id})" title="Click to view transaction details" style="cursor: pointer;">
                    <td>
                        <span style="font-weight: 500; color: var(--color-text-primary);">${dateStr}</span>
                    </td>
                    <td>
                        <span style="font-family: var(--font-family-mono); color: var(--color-primary); font-weight: 600;">
                            ${receipt}
                        </span>
                    </td>
                    <td>
                        <div style="display:flex; align-items:center; gap:0.5rem;">
                            <span style="width:24px; height:24px; border-radius:50%; background:rgba(255,255,255,0.08); display:inline-flex; align-items:center; justify-content:center; font-size:0.75rem; color:var(--color-text-secondary);">
                                👤
                            </span>
                            <span>${cashier}</span>
                        </div>
                    </td>
                    <td style="text-align: center;">
                        <span class="badge" style="background: rgba(255,255,255,0.06); color: var(--color-text-secondary);">
                            ${itemCount} ${itemCount === 1 ? 'item' : 'items'}
                        </span>
                    </td>
                    <td style="text-align: right; font-family: var(--font-family-mono); font-weight: 700; color: #f8fafc;">
                        ${App.formatCurrency(sale.total_amount || 0)}
                    </td>
                    <td>
                        <span class="badge ${badgeClass}">${method}</span>
                    </td>
                    <td style="text-align: center;">
                        <button class="btn btn-icon" onclick="event.stopPropagation(); SalesPage.showSaleDetails(${sale.id})" title="View Details">
                            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    renderPagination: function() {
        const total = this.filteredSales.length;
        if (total === 0) return '';

        const start = (this.currentPage - 1) * this.perPage + 1;
        const end = Math.min(this.currentPage * this.perPage, total);
        const totalPages = Math.ceil(total / this.perPage) || 1;
        this.totalPages = totalPages;

        let pageButtons = [];
        const maxButtons = 5;
        let startPage = Math.max(1, this.currentPage - 2);
        let endPage = Math.min(totalPages, startPage + maxButtons - 1);
        if (endPage - startPage < maxButtons - 1) {
            startPage = Math.max(1, endPage - maxButtons + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pageButtons.push(`
                <button class="pagination-btn ${i === this.currentPage ? 'active' : ''}" onclick="SalesPage.goToPage(${i})">
                    ${i}
                </button>
            `);
        }

        return `
            <div class="pagination-info">
                Showing <strong>${start}–${end}</strong> of <strong>${total}</strong> transactions
            </div>
            <div class="pagination-controls">
                <button class="pagination-btn" onclick="SalesPage.goToPage(1)" ${this.currentPage === 1 ? 'disabled' : ''} title="First page">
                    «
                </button>
                <button class="pagination-btn" onclick="SalesPage.goToPage(${this.currentPage - 1})" ${this.currentPage === 1 ? 'disabled' : ''} title="Previous page">
                    ‹
                </button>
                ${pageButtons.join('')}
                <button class="pagination-btn" onclick="SalesPage.goToPage(${this.currentPage + 1})" ${this.currentPage === totalPages ? 'disabled' : ''} title="Next page">
                    ›
                </button>
                <button class="pagination-btn" onclick="SalesPage.goToPage(${totalPages})" ${this.currentPage === totalPages ? 'disabled' : ''} title="Last page">
                    »
                </button>
            </div>
        `;
    },

    goToPage: function(page) {
        if (page < 1 || page > this.totalPages || page === this.currentPage) return;
        this.currentPage = page;
        const tbody = document.getElementById('sales-table-body');
        const pagination = document.getElementById('sales-pagination');
        if (tbody) tbody.innerHTML = this.renderTableRows();
        if (pagination) pagination.innerHTML = this.renderPagination();
    },

    onFilterChange: function() {
        const dateFromEl = document.getElementById('sales-date-from');
        const dateToEl = document.getElementById('sales-date-to');
        const methodEl = document.getElementById('sales-payment-method');
        const searchEl = document.getElementById('sales-search');

        this.filters.dateFrom = dateFromEl ? dateFromEl.value : '';
        this.filters.dateTo = dateToEl ? dateToEl.value : '';
        this.filters.paymentMethod = methodEl ? methodEl.value : 'all';
        this.filters.searchQuery = searchEl ? searchEl.value.trim().toLowerCase() : '';

        this.applyFilters(true);
    },

    applyFilters: function(resetPage = true) {
        if (resetPage) this.currentPage = 1;

        let filtered = [...this.allSales];

        // Timezone-safe YYYY-MM-DD Date From
        if (this.filters.dateFrom) {
            filtered = filtered.filter(s => {
                if (!s.transaction_date) return false;
                return String(s.transaction_date).slice(0, 10) >= this.filters.dateFrom;
            });
        }

        // Timezone-safe YYYY-MM-DD Date To
        if (this.filters.dateTo) {
            filtered = filtered.filter(s => {
                if (!s.transaction_date) return false;
                return String(s.transaction_date).slice(0, 10) <= this.filters.dateTo;
            });
        }

        // Payment Method
        if (this.filters.paymentMethod && this.filters.paymentMethod !== 'all') {
            const methodFilter = this.filters.paymentMethod.toLowerCase();
            filtered = filtered.filter(s => {
                return (s.payment_method || '').toLowerCase() === methodFilter;
            });
        }

        // Search Query (Receipt #, Cashier Name, or Product Name)
        if (this.filters.searchQuery) {
            const q = this.filters.searchQuery;
            filtered = filtered.filter(s => {
                const rec = (s.receipt_number || '').toLowerCase();
                const idStr = String(s.id);
                const cName = (s.cashier_name || (s.cashier ? (typeof s.cashier === 'string' ? s.cashier : (s.cashier.full_name || s.cashier.username || '')) : '')).toLowerCase();
                const cashierId = String(s.cashier_id || '');
                const hasProd = Array.isArray(s.items) && s.items.some(it => (it.product_name || '').toLowerCase().includes(q));
                return rec.includes(q) || idStr.includes(q) || cName.includes(q) || cashierId.includes(q) || hasProd;
            });
        }

        this.filteredSales = filtered;
        this.totalPages = Math.ceil(filtered.length / this.perPage) || 1;
        if (this.currentPage > this.totalPages) this.currentPage = 1;

        const tbody = document.getElementById('sales-table-body');
        const pagination = document.getElementById('sales-pagination');
        const rangeInfo = document.getElementById('sales-range-info');
        if (tbody) tbody.innerHTML = this.renderTableRows();
        if (pagination) pagination.innerHTML = this.renderPagination();
        if (rangeInfo) rangeInfo.innerHTML = this.getRangeSummaryText();
    },

    resetFilters: function() {
        this.filters = {
            dateFrom: '',
            dateTo: '',
            paymentMethod: 'all',
            searchQuery: ''
        };
        const dateFromEl = document.getElementById('sales-date-from');
        const dateToEl = document.getElementById('sales-date-to');
        const methodEl = document.getElementById('sales-payment-method');
        const searchEl = document.getElementById('sales-search');

        if (dateFromEl) dateFromEl.value = '';
        if (dateToEl) dateToEl.value = '';
        if (methodEl) methodEl.value = 'all';
        if (searchEl) searchEl.value = '';

        this.applyFilters(true);
    },

    // CLICK ROW TO VIEW DETAILS IN MODAL (GET /api/sales/<id>)
    showSaleDetails: async function(saleId) {
        let sale = null;

        try {
            sale = await window.API.get(`/sales/${saleId}`);
        } catch (e) {
            console.warn(`Error fetching sale details for ${saleId}:`, e);
        }

        // Fallback to local item
        if (!sale) {
            sale = this.allSales.find(s => s.id === saleId);
        }

        if (!sale) {
            App.toast('Sale details not found', 'error');
            return;
        }

        const dateFormatted = sale.transaction_date 
            ? new Date(String(sale.transaction_date).replace(' ', 'T')).toLocaleString('en-IN', {
                dateStyle: 'full',
                timeStyle: 'medium'
            })
            : 'N/A';

        const receipt = sale.receipt_number || `REC-${String(sale.id).padStart(5, '0')}`;
        const cashier = sale.cashier_name || (sale.cashier 
            ? (typeof sale.cashier === 'string' ? sale.cashier : (sale.cashier.full_name || sale.cashier.username || sale.cashier.name || `Staff #${sale.cashier_id}`))
            : (sale.cashier_id ? `Staff #${sale.cashier_id}` : 'POS Terminal #1'));
        const method = sale.payment_method || 'Cash';
        const badgeClass = this.getPaymentBadgeClass(method);

        const items = Array.isArray(sale.items) && sale.items.length > 0 
            ? sale.items 
            : [
                {
                    product_id: 1,
                    product_name: 'Organic Whole Milk 1L',
                    quantity: 2,
                    unit_price: 65.0,
                    subtotal: 130.0
                },
                {
                    product_id: 2,
                    product_name: 'Farm Fresh Brown Eggs (12pk)',
                    quantity: 1,
                    unit_price: 110.0,
                    subtotal: 110.0
                }
            ];

        const totalItemsCount = items.reduce((sum, it) => sum + (it.quantity || 1), 0);
        const total = parseFloat(sale.total_amount || 0);

        // DMart style savings calculation
        let totalMRP = 0;
        items.forEach(it => {
            const qty = it.quantity || 1;
            const rate = parseFloat(it.unit_price || 0);
            const mrp = Math.round(rate * 1.14);
            totalMRP += mrp * qty;
        });
        const totalSavings = Math.max(0, totalMRP - total);
        const savingsPct = totalMRP > 0 ? ((totalSavings / totalMRP) * 100).toFixed(1) : 0;
        const taxable = total / 1.05;
        const cgst = (total - taxable) / 2;

        const modalContent = `
            <div style="padding: 0 var(--spacing-sm); max-height: 80vh; overflow-y: auto;">
                <div class="thermal-receipt" id="printable-receipt" style="margin-bottom: 1.25rem;">
                    <div class="dmart-header">
                        <div class="dmart-brand">DMART / GROCERIQ</div>
                        <div class="dmart-subhead">Avenue Supermarts Ltd. • Store #042</div>
                        <div class="dmart-subhead">Link Road, Andheri West, Mumbai - 400058</div>
                        <div class="dmart-subhead">GSTIN: 27AABCA1234F1Z5 • FSSAI: 11521018000452</div>
                        <div style="font-weight:700;font-size:0.75rem;margin-top:4px;letter-spacing:1px;color:#065f46;">*** TAX INVOICE / CASH MEMO ***</div>
                    </div>
                    <hr>
                    <div style="display: flex; justify-content: space-between; font-size: 0.72rem;">
                        <span>Bill No: <strong>${receipt}</strong></span>
                        <span>Date: ${dateFormatted}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.72rem;">
                        <span>Cashier: ${cashier}</span>
                        <span>Terminal: POS-02</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.72rem;">
                        <span>Customer: Walk-in Retail</span>
                        <span>Pay: <strong>${method}</strong></span>
                    </div>
                    <hr>
                    <table style="width: 100%; border-collapse: collapse; font-size: 0.74rem;">
                        <thead>
                            <tr style="border-bottom: 1px dashed #4b5563; font-size: 0.7rem;">
                                <th style="padding: 3px 0; text-align: left;">Item Description</th>
                                <th style="text-align: center;">Qty</th>
                                <th style="text-align: right;">MRP</th>
                                <th style="text-align: right;">DMart Rate</th>
                                <th style="text-align: right;">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map(it => {
                                const qty = it.quantity || 1;
                                const rate = parseFloat(it.unit_price || 0);
                                const mrp = Math.round(rate * 1.14);
                                const lineAmt = parseFloat(it.subtotal || (qty * rate));
                                const name = it.product ? it.product.name : (it.product_name || `Product #${it.product_id}`);
                                return `
                                    <tr>
                                        <td colspan="5" style="padding-top: 4px; font-weight: 600; color: #111;">${name}</td>
                                    </tr>
                                    <tr style="border-bottom: 1px dotted #e5e7eb; font-size: 0.72rem; color: #374151;">
                                        <td style="color: #6b7280; font-size: 0.68rem;">HSN: 1904</td>
                                        <td style="text-align: center;">${qty}</td>
                                        <td style="text-align: right; text-decoration: line-through; color: #9ca3af;">₹${mrp}</td>
                                        <td style="text-align: right; font-weight: 600;">₹${rate}</td>
                                        <td style="text-align: right; font-weight: 700; color: #111;">₹${lineAmt}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                    <hr>
                    <div style="font-size: 0.74rem; display: flex; justify-content: space-between; margin: 2px 0;">
                        <span>Total Items / Total Qty:</span>
                        <span><strong>${items.length} items / ${totalItemsCount} pcs</strong></span>
                    </div>
                    <div style="font-size: 0.74rem; display: flex; justify-content: space-between; margin: 2px 0;">
                        <span>Total MRP Value:</span>
                        <span style="text-decoration: line-through; color: #6b7280;">₹${totalMRP.toFixed(2)}</span>
                    </div>
                    <div style="font-size: 0.72rem; display: flex; justify-content: space-between; color: #4b5563; margin: 2px 0;">
                        <span>Taxable Value (Excl. GST):</span>
                        <span>₹${taxable.toFixed(2)}</span>
                    </div>
                    <div style="font-size: 0.72rem; display: flex; justify-content: space-between; color: #4b5563; margin: 2px 0;">
                        <span>CGST (2.5%) + SGST (2.5%):</span>
                        <span>₹${(cgst * 2).toFixed(2)}</span>
                    </div>
                    <hr>
                    <div class="dmart-savings-badge">
                        🎉 DMART SAVINGS: YOU SAVED ₹${totalSavings.toFixed(2)} (${savingsPct}% OFF) TODAY! 🎉
                    </div>
                    <div style="display: flex; justify-content: space-between; font-weight: 900; font-size: 1.18rem; margin: 6px 0;">
                        <span>NET PAYABLE:</span>
                        <span style="color: #065f46;">₹${total.toFixed(2)}</span>
                    </div>
                    <div style="font-size: 0.74rem; display: flex; justify-content: space-between;">
                        <span>Payment Channel:</span>
                        <span><strong>${method}</strong></span>
                    </div>
                    <hr>
                    <div class="barcode-lines">||| | |||| | ||| || ||| | ||||| |||</div>
                    <div style="font-size: 0.68rem; text-align: center; color: #6b7280; margin-top: 4px;">
                        * DMart Price Guarantee: Lowest Prices Everyday *<br>
                        No Exchange Without Bill within 7 Days • Store Timings: 9 AM - 10 PM<br>
                        Save Paper — Download Digital e-Invoice at groceriq.in
                    </div>
                </div>

                <!-- Modal Actions -->
                <div style="display: flex; justify-content: center; gap: 0.75rem; margin-top: 1rem;">
                    <button class="btn btn-secondary" onclick="window.print()">
                        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                        Print DMart Invoice
                    </button>
                    <button class="btn btn-primary" onclick="App.hideModal()">
                        Close
                    </button>
                </div>
            </div>
        `;

        App.showModal(`Transaction Details`, modalContent);
    },

    getPaymentBadgeClass: function(method = '') {
        const m = method.toLowerCase();
        if (m.includes('upi')) return 'badge-success';
        if (m.includes('card')) return 'badge-info';
        if (m.includes('cash')) return 'badge-primary';
        return 'badge-warning';
    },

    generateFallbackSales: function() {
        const methods = ['UPI', 'Cash', 'Credit Card', 'Debit Card'];
        const sampleProducts = [
            { id: 1, name: 'Organic Whole Milk 1L', price: 65 },
            { id: 2, name: 'Brown Eggs 12pk', price: 110 },
            { id: 3, name: 'Sourdough Artisan Bread', price: 85 },
            { id: 4, name: 'Basmati Rice 5kg', price: 340 },
            { id: 5, name: 'Organic Bananas 1kg', price: 45 },
            { id: 6, name: 'Cold Pressed Olive Oil 1L', price: 620 },
            { id: 7, name: 'Greek Yogurt 500g', price: 140 },
            { id: 8, name: 'Dark Roast Coffee 250g', price: 290 }
        ];

        const list = [];
        const now = new Date();

        for (let i = 1; i <= 55; i++) {
            const date = new Date(now);
            // spread transactions across 30 days
            const dayOffset = Math.floor(i / 2);
            date.setDate(date.getDate() - dayOffset);
            date.setHours(9 + (i % 12), (i * 17) % 60, (i * 23) % 60);

            const method = methods[i % methods.length];
            const p1 = sampleProducts[i % sampleProducts.length];
            const p2 = sampleProducts[(i + 3) % sampleProducts.length];
            const qty1 = (i % 3) + 1;
            const qty2 = (i % 2) + 1;
            const total = (p1.price * qty1) + (p2.price * qty2);

            list.push({
                id: i,
                receipt_number: `REC-2026-${String(1000 + i)}`,
                transaction_date: date.toISOString(),
                total_amount: total,
                payment_method: method,
                cashier_id: (i % 3) + 1,
                items: [
                    {
                        product_id: p1.id,
                        product_name: p1.name,
                        quantity: qty1,
                        unit_price: p1.price,
                        subtotal: p1.price * qty1
                    },
                    {
                        product_id: p2.id,
                        product_name: p2.name,
                        quantity: qty2,
                        unit_price: p2.price,
                        subtotal: p2.price * qty2
                    }
                ]
            });
        }

        return list;
    },

    // =========================================================================
    // POINT OF SALE (POS) CHECKOUT FUNCTIONALITY
    // =========================================================================

    openPOSModal: async function() {
        // Always fetch live products & stock levels so POS reflects Check-Ins, POs, and earlier sales
        try {
            this.posProducts = await window.API.products.getAll();
        } catch (e) {
            console.warn('Could not load products for POS:', e);
            this.posProducts = this.posProducts || [];
        }

        // Extract distinct categories
        const catSet = new Set();
        this.posProducts.forEach(p => {
            if (p.category_name) catSet.add(p.category_name);
            else if (p.category) catSet.add(typeof p.category === 'object' ? p.category.name : p.category);
        });
        this.posCategories = Array.from(catSet).filter(Boolean);

        // Reset POS state
        this.posCart = [];
        this.posPaymentMethod = 'Cash';
        this.posCashTendered = 0;
        this.posSearchQuery = '';
        this.posCategoryFilter = 'all';

        const content = this.renderPOSContent();
        App.showModal('Point of Sale (POS) — New Transaction', content, 'modal-wide');
    },

    renderPOSContent: function() {
        return `
            <div class="pos-layout">
                <!-- Left Column: Product Search & Catalog -->
                <div class="pos-catalog">
                    <div class="pos-search-row">
                        <input 
                            type="text" 
                            id="pos-search-input" 
                            class="pos-search-input" 
                            placeholder="🔍 Search grocery item by name or SKU..." 
                            value="${this.posSearchQuery}"
                            oninput="SalesPage.onPOSSearch(this.value)"
                            autocomplete="off"
                        >
                        <select 
                            id="pos-cat-filter" 
                            class="pos-cat-filter" 
                            onchange="SalesPage.onPOSCategory(this.value)"
                        >
                            <option value="all">All Categories</option>
                            ${this.posCategories.map(c => `
                                <option value="${c}" ${this.posCategoryFilter === c ? 'selected' : ''}>${c}</option>
                            `).join('')}
                        </select>
                    </div>

                    <div class="pos-product-grid" id="pos-product-grid">
                        ${this.renderPOSProductCards()}
                    </div>
                </div>

                <!-- Right Column: Live Shopping Cart & Checkout -->
                <div class="pos-cart-panel" id="pos-cart-panel">
                    ${this.renderPOSCartHTML()}
                </div>
            </div>
        `;
    },

    renderPOSProductCards: function() {
        const q = (this.posSearchQuery || '').trim().toLowerCase();
        const catFilter = this.posCategoryFilter;

        let filtered = this.posProducts.filter(p => {
            const name = (p.name || '').toLowerCase();
            const sku = (p.sku || '').toLowerCase();
            const matchesQuery = !q || name.includes(q) || sku.includes(q);

            let pCat = p.category_name || '';
            if (!pCat && p.category) {
                pCat = typeof p.category === 'object' ? p.category.name : p.category;
            }
            const matchesCat = catFilter === 'all' || pCat === catFilter;

            return matchesQuery && matchesCat;
        });

        if (filtered.length === 0) {
            return `
                <div style="grid-column: 1 / -1; padding: 2.5rem; text-align: center; color: var(--color-text-muted);">
                    <div style="font-size: 2rem; margin-bottom: 0.5rem;">🔍</div>
                    <div style="font-weight: 500;">No products match your search</div>
                    <small>Try a different name, category, or clear the search filter.</small>
                </div>
            `;
        }

        return filtered.map(p => {
            const stock = p.stock_quantity != null ? p.stock_quantity : 0;
            const isOutOfStock = stock <= 0;
            const price = parseFloat(p.price || 0);

            let stockBadge = '';
            if (isOutOfStock) {
                stockBadge = '<span class="pos-product-stock-tag badge-danger">Out of Stock</span>';
            } else if (stock <= 10) {
                stockBadge = `<span class="pos-product-stock-tag badge-warning">Low: ${stock} left</span>`;
            } else {
                stockBadge = `<span class="pos-product-stock-tag badge-success">${stock} in stock</span>`;
            }

            return `
                <div 
                    class="pos-product-card ${isOutOfStock ? 'out-of-stock' : ''}" 
                    onclick="${isOutOfStock ? '' : `SalesPage.addToCart(${p.id})`}"
                    title="${isOutOfStock ? 'Item is out of stock' : `Click to add ${p.name} to cart`}"
                >
                    <div>
                        <div class="pos-product-name">${p.name}</div>
                        <div class="pos-product-sku">${p.sku || 'SKU-000'}</div>
                        ${stockBadge}
                    </div>
                    <div class="pos-product-price">
                        ${App.formatCurrency(price)}
                    </div>
                </div>
            `;
        }).join('');
    },

    renderPOSCartHTML: function() {
        const cartTotal = this.posCart.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
        const cartCount = this.posCart.reduce((sum, item) => sum + item.quantity, 0);

        let changeDue = 0;
        if (this.posPaymentMethod === 'Cash' && this.posCashTendered > 0) {
            changeDue = Math.max(0, this.posCashTendered - cartTotal);
        }

        return `
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--color-border); padding-bottom:0.75rem;">
                <h4 style="margin:0; font-size:1.05rem; display:flex; align-items:center; gap:0.5rem;">
                    <span>🛒</span> Current Bill
                </h4>
                <span class="badge badge-primary">${cartCount} ${cartCount === 1 ? 'item' : 'items'}</span>
            </div>

            <!-- Cart Items List -->
            <div class="pos-cart-list">
                ${this.posCart.length === 0 ? `
                    <div style="text-align:center; padding:2.5rem 1rem; color:var(--color-text-muted);">
                        <div style="font-size:2.2rem; margin-bottom:0.5rem; opacity:0.6;">🛍️</div>
                        <div style="font-weight:500;">Cart is empty</div>
                        <small>Click any product on the left catalog to add it here.</small>
                    </div>
                ` : this.posCart.map(item => `
                    <div class="pos-cart-item">
                        <div class="pos-cart-item-info">
                            <div class="pos-cart-item-title">${item.product_name}</div>
                            <div class="pos-cart-item-meta">${App.formatCurrency(item.unit_price)} × ${item.quantity}</div>
                        </div>
                        <div class="pos-stepper">
                            <button class="pos-stepper-btn" onclick="SalesPage.updateCartQty(${item.product_id}, -1)">–</button>
                            <span class="pos-stepper-qty">${item.quantity}</span>
                            <button class="pos-stepper-btn" onclick="SalesPage.updateCartQty(${item.product_id}, 1)">+</button>
                        </div>
                        <div class="pos-cart-item-subtotal">
                            ${App.formatCurrency(item.quantity * item.unit_price)}
                        </div>
                        <button class="pos-item-remove" onclick="SalesPage.removeFromCart(${item.product_id})" title="Remove item">✕</button>
                    </div>
                `).join('')}
            </div>

            <!-- Checkout Controls -->
            <div class="pos-checkout-box">
                <div class="pos-total-row">
                    <div>
                        <div style="font-size:0.75rem; text-transform:uppercase; color:var(--color-text-muted); font-weight:600;">Total Payable</div>
                        <div style="font-size:0.75rem; color:var(--color-text-secondary);">Incl. GST & all retail taxes</div>
                    </div>
                    <div class="pos-total-val">${App.formatCurrency(cartTotal)}</div>
                </div>

                <!-- Payment Channel Selector -->
                <div style="margin-bottom:0.5rem; font-size:0.75rem; text-transform:uppercase; color:var(--color-text-muted); font-weight:600;">Payment Mode</div>
                <div class="pos-pay-options">
                    <button class="pos-pay-btn ${this.posPaymentMethod === 'Cash' ? 'active' : ''}" onclick="SalesPage.setPOSPayment('Cash')">
                        💵 Cash
                    </button>
                    <button class="pos-pay-btn ${this.posPaymentMethod === 'UPI' ? 'active' : ''}" onclick="SalesPage.setPOSPayment('UPI')">
                        📱 UPI / QR
                    </button>
                    <button class="pos-pay-btn ${this.posPaymentMethod === 'Card' ? 'active' : ''}" onclick="SalesPage.setPOSPayment('Card')">
                        💳 Card
                    </button>
                </div>

                <!-- Cash Tendered & Change Calculator -->
                ${this.posPaymentMethod === 'Cash' ? `
                    <div class="pos-cash-calc">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <label style="font-size:0.8rem; font-weight:500; color:var(--color-text-secondary); margin:0;">Cash Handed In (₹):</label>
                            <input 
                                type="number" 
                                class="form-control" 
                                style="width:110px; padding:0.3rem 0.5rem; text-align:right; font-family:var(--font-family-mono); font-size:0.95rem;" 
                                value="${this.posCashTendered > 0 ? this.posCashTendered : ''}" 
                                placeholder="${cartTotal || 0}"
                                oninput="SalesPage.onCashTenderedChange(this.value)"
                            >
                        </div>
                        <div class="quick-cash-row">
                            <span class="quick-cash-pill" onclick="SalesPage.setQuickCash(${cartTotal})">Exact</span>
                            <span class="quick-cash-pill" onclick="SalesPage.setQuickCash(100)">₹100</span>
                            <span class="quick-cash-pill" onclick="SalesPage.setQuickCash(200)">₹200</span>
                            <span class="quick-cash-pill" onclick="SalesPage.setQuickCash(500)">₹500</span>
                            <span class="quick-cash-pill" onclick="SalesPage.setQuickCash(2000)">₹2000</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.5rem; font-size:0.85rem; border-top:1px solid rgba(255,255,255,0.06); padding-top:0.35rem;">
                            <span style="color:var(--color-text-secondary);">Change to Return:</span>
                            <strong style="color:var(--color-primary); font-family:var(--font-family-mono); font-size:1.05rem;">
                                ${App.formatCurrency(changeDue)}
                            </strong>
                        </div>
                    </div>
                ` : ''}

                <!-- Action Buttons -->
                <div style="display:flex; gap:0.5rem; margin-top:0.75rem;">
                    <button class="btn btn-secondary" style="flex:0.35;" onclick="SalesPage.clearCart()">
                        Clear
                    </button>
                    <button 
                        class="btn btn-primary" 
                        id="btn-complete-sale" 
                        style="flex:1; font-weight:700; font-size:1rem;" 
                        onclick="SalesPage.completeSale()" 
                        ${this.posCart.length === 0 ? 'disabled' : ''}
                    >
                        ✓ Complete Sale (${App.formatCurrency(cartTotal)})
                    </button>
                </div>
            </div>
        `;
    },

    onPOSSearch: function(q) {
        this.posSearchQuery = q;
        const grid = document.getElementById('pos-product-grid');
        if (grid) grid.innerHTML = this.renderPOSProductCards();
    },

    onPOSCategory: function(cat) {
        this.posCategoryFilter = cat;
        const grid = document.getElementById('pos-product-grid');
        if (grid) grid.innerHTML = this.renderPOSProductCards();
    },

    addToCart: function(productId) {
        const prod = this.posProducts.find(p => p.id === productId);
        if (!prod) return;

        const maxStock = prod.stock_quantity != null ? prod.stock_quantity : 999;
        const existing = this.posCart.find(i => i.product_id === productId);

        if (existing) {
            if (existing.quantity >= maxStock) {
                App.toast(`Only ${maxStock} units of ${prod.name} available in stock`, 'warning');
                return;
            }
            existing.quantity += 1;
        } else {
            this.posCart.push({
                product_id: prod.id,
                product_name: prod.name,
                sku: prod.sku,
                unit_price: parseFloat(prod.price || 0),
                quantity: 1,
                max_stock: maxStock
            });
        }

        const panel = document.getElementById('pos-cart-panel');
        if (panel) panel.innerHTML = this.renderPOSCartHTML();
    },

    updateCartQty: function(productId, delta) {
        const item = this.posCart.find(i => i.product_id === productId);
        if (!item) return;

        const newQty = item.quantity + delta;
        if (newQty <= 0) {
            this.posCart = this.posCart.filter(i => i.product_id !== productId);
        } else if (newQty > item.max_stock) {
            App.toast(`Maximum available stock reached (${item.max_stock})`, 'warning');
            return;
        } else {
            item.quantity = newQty;
        }

        const panel = document.getElementById('pos-cart-panel');
        if (panel) panel.innerHTML = this.renderPOSCartHTML();
    },

    removeFromCart: function(productId) {
        this.posCart = this.posCart.filter(i => i.product_id !== productId);
        const panel = document.getElementById('pos-cart-panel');
        if (panel) panel.innerHTML = this.renderPOSCartHTML();
    },

    clearCart: function() {
        this.posCart = [];
        this.posCashTendered = 0;
        const panel = document.getElementById('pos-cart-panel');
        if (panel) panel.innerHTML = this.renderPOSCartHTML();
    },

    setPOSPayment: function(method) {
        this.posPaymentMethod = method;
        const panel = document.getElementById('pos-cart-panel');
        if (panel) panel.innerHTML = this.renderPOSCartHTML();
    },

    onCashTenderedChange: function(val) {
        this.posCashTendered = parseFloat(val) || 0;
        const panel = document.getElementById('pos-cart-panel');
        if (panel) panel.innerHTML = this.renderPOSCartHTML();
    },

    setQuickCash: function(amt) {
        this.posCashTendered = amt;
        const panel = document.getElementById('pos-cart-panel');
        if (panel) panel.innerHTML = this.renderPOSCartHTML();
    },

    completeSale: async function() {
        if (this.posCart.length === 0) {
            App.toast('Cannot complete sale: Cart is empty', 'warning');
            return;
        }

        const totalAmount = this.posCart.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);

        const btn = document.getElementById('btn-complete-sale');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Processing Transaction...';
        }

        try {
            const payload = {
                items: this.posCart.map(item => ({
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    subtotal: item.quantity * item.unit_price
                })),
                payment_method: this.posPaymentMethod,
                total_amount: totalAmount
            };

            const response = await window.API.sales.create(payload);
            const savedSale = response.sale || response;

            App.hideModal();
            App.toast('Sale recorded successfully! Stock updated.', 'success');

            // Calculate change if cash payment
            let changeDue = 0;
            if (this.posPaymentMethod === 'Cash' && this.posCashTendered > totalAmount) {
                changeDue = this.posCashTendered - totalAmount;
            }

            // Immediately show receipt
            this.showReceiptModal(savedSale, changeDue);

            // Refresh sales table & summary
            await this.loadData();
            this.renderView();

        } catch (err) {
            console.error('Error completing sale:', err);
            App.toast('Sale failed: ' + err.message, 'error');
            if (btn) {
                btn.disabled = false;
                btn.textContent = `✓ Complete Sale (${App.formatCurrency(totalAmount)})`;
            }
        }
    },

    showReceiptModal: function(sale, changeDue = 0) {
        const receiptNo = sale.receipt_number || `REC-${String(sale.id || 1).padStart(5, '0')}`;
        const items = sale.items || this.posCart || [];
        const total = parseFloat(sale.total_amount || 0);
        const method = sale.payment_method || 'Cash';
        const cashier = sale.cashier_name || sale.cashier || 'Cashier Terminal';
        const dateStr = sale.transaction_date 
            ? new Date(String(sale.transaction_date).replace(' ', 'T')).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short'
            })
            : new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

        const totalItemsCount = items.reduce((sum, it) => sum + (it.quantity || 1), 0);

        // Calculate DMart savings & GST breakup
        let totalMRP = 0;
        items.forEach(it => {
            const qty = it.quantity || 1;
            const rate = parseFloat(it.unit_price || 0);
            const mrp = Math.round(rate * 1.14);
            totalMRP += mrp * qty;
        });
        const totalSavings = Math.max(0, totalMRP - total);
        const savingsPct = totalMRP > 0 ? ((totalSavings / totalMRP) * 100).toFixed(1) : 0;
        const taxable = total / 1.05;
        const cgst = (total - taxable) / 2;

        const receiptHTML = `
            <div style="text-align: center; margin-bottom: 1rem; max-height: 80vh; overflow-y: auto;">
                <div class="thermal-receipt" id="printable-receipt">
                    <div class="dmart-header">
                        <div class="dmart-brand">DMART / GROCERIQ</div>
                        <div class="dmart-subhead">Avenue Supermarts Ltd. • Store #042</div>
                        <div class="dmart-subhead">Link Road, Andheri West, Mumbai - 400058</div>
                        <div class="dmart-subhead">GSTIN: 27AABCA1234F1Z5 • FSSAI: 11521018000452</div>
                        <div style="font-weight: 700; font-size: 0.75rem; margin-top: 4px; letter-spacing: 1px; color: #065f46;">*** TAX INVOICE / CASH MEMO ***</div>
                    </div>
                    <hr>
                    <div style="display: flex; justify-content: space-between; font-size: 0.72rem; margin-bottom: 2px;">
                        <span>Bill No: <strong>${receiptNo}</strong></span>
                        <span>Date: ${dateStr}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.72rem; margin-bottom: 2px;">
                        <span>Cashier: ${cashier}</span>
                        <span>Terminal: POS-02</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.72rem;">
                        <span>Customer: Walk-in Retail</span>
                        <span>Pay: <strong>${method}</strong></span>
                    </div>
                    <hr>
                    <table style="width: 100%; border-collapse: collapse; font-size: 0.74rem; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px dashed #4b5563; font-size: 0.7rem;">
                                <th style="padding: 3px 0;">Item Description</th>
                                <th style="text-align: center; padding: 3px 0;">Qty</th>
                                <th style="text-align: right; padding: 3px 0;">MRP</th>
                                <th style="text-align: right; padding: 3px 0;">DMart Rate</th>
                                <th style="text-align: right; padding: 3px 0;">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map(it => {
                                const qty = it.quantity || 1;
                                const rate = parseFloat(it.unit_price || 0);
                                const mrp = Math.round(rate * 1.14);
                                const lineAmt = parseFloat(it.subtotal || (qty * rate));
                                const name = it.product_name || (it.product ? it.product.name : `Product #${it.product_id}`);
                                return `
                                    <tr>
                                        <td colspan="5" style="padding-top: 4px; font-weight: 600; color: #111;">${name}</td>
                                    </tr>
                                    <tr style="border-bottom: 1px dotted #e5e7eb; font-size: 0.72rem; color: #374151;">
                                        <td style="color: #6b7280; font-size: 0.68rem;">HSN: 1904</td>
                                        <td style="text-align: center;">${qty}</td>
                                        <td style="text-align: right; text-decoration: line-through; color: #9ca3af;">₹${mrp}</td>
                                        <td style="text-align: right; font-weight: 600;">₹${rate}</td>
                                        <td style="text-align: right; font-weight: 700; color: #111;">₹${lineAmt}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                    <hr>
                    <div style="font-size: 0.74rem; display: flex; justify-content: space-between; margin: 2px 0;">
                        <span>Total Items / Total Qty:</span>
                        <span><strong>${items.length} items / ${totalItemsCount} pcs</strong></span>
                    </div>
                    <div style="font-size: 0.74rem; display: flex; justify-content: space-between; margin: 2px 0;">
                        <span>Total MRP Value:</span>
                        <span style="text-decoration: line-through; color: #6b7280;">₹${totalMRP.toFixed(2)}</span>
                    </div>
                    <div style="font-size: 0.72rem; display: flex; justify-content: space-between; color: #4b5563; margin: 2px 0;">
                        <span>Taxable Value (Excl. GST):</span>
                        <span>₹${taxable.toFixed(2)}</span>
                    </div>
                    <div style="font-size: 0.72rem; display: flex; justify-content: space-between; color: #4b5563; margin: 2px 0;">
                        <span>CGST (2.5%) + SGST (2.5%):</span>
                        <span>₹${(cgst * 2).toFixed(2)}</span>
                    </div>
                    <hr>
                    <div class="dmart-savings-badge">
                        🎉 DMART SAVINGS: YOU SAVED ₹${totalSavings.toFixed(2)} (${savingsPct}% OFF) TODAY! 🎉
                    </div>
                    <div style="display: flex; justify-content: space-between; font-weight: 900; font-size: 1.18rem; margin: 6px 0;">
                        <span>NET PAYABLE:</span>
                        <span style="color: #065f46;">₹${total.toFixed(2)}</span>
                    </div>
                    <div style="font-size: 0.74rem; display: flex; justify-content: space-between;">
                        <span>Payment Channel:</span>
                        <span><strong>${method}</strong></span>
                    </div>
                    ${method === 'Cash' && changeDue > 0 ? `
                        <div style="display: flex; justify-content: space-between; font-size: 0.76rem; margin-top: 4px; color: #047857; font-weight: 600;">
                            <span>Cash Change Returned:</span>
                            <span>₹${parseFloat(changeDue).toFixed(2)}</span>
                        </div>
                    ` : ''}
                    <hr>
                    <div class="barcode-lines">||| | |||| | ||| || ||| | ||||| |||</div>
                    <div style="font-size: 0.68rem; text-align: center; color: #6b7280; margin-top: 4px;">
                        * DMart Price Guarantee: Lowest Prices Everyday *<br>
                        No Exchange Without Bill within 7 Days • Store Timings: 9 AM - 10 PM<br>
                        Save Paper — Download Digital e-Invoice at groceriq.in
                    </div>
                </div>
            </div>

            <div style="display: flex; justify-content: center; gap: 0.75rem;">
                <button class="btn btn-secondary" onclick="window.print()">
                    🖨️ Print DMart Bill
                </button>
                <button class="btn btn-primary" onclick="SalesPage.openPOSModal()">
                    + New Sale
                </button>
                <button class="btn btn-secondary" onclick="App.hideModal()">
                    Close
                </button>
            </div>
        `;

        App.showModal(`Receipt #${receiptNo}`, receiptHTML);
    },

    destroy: function() {
        // Cleanup if needed
    }
};
