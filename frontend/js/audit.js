window.AuditPage = (function() {
    let container = null;
    let allLogs = [];
    let state = {
        logs: [],
        isLoading: false,
        error: null,
        page: 1,
        itemsPerPage: 10,
        totalItems: 0,
        filters: {
            dateFrom: '',
            dateTo: '',
            search: ''
        }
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
            allLogs = await window.API.audit.getLogs();
            applyFilters();
            state.error = null;
        } catch(e) {
            state.error = "Failed to load audit logs: " + e.message;
        } finally {
            state.isLoading = false;
            renderUI();
        }
    }

    function applyFilters() {
        let filteredLogs = [...allLogs];

        if (state.filters.dateFrom) {
            const fromDate = new Date(state.filters.dateFrom);
            filteredLogs = filteredLogs.filter(l => l.timestamp && new Date(l.timestamp) >= fromDate);
        }
        if (state.filters.dateTo) {
            let toDate = new Date(state.filters.dateTo);
            toDate.setDate(toDate.getDate() + 1);
            filteredLogs = filteredLogs.filter(l => l.timestamp && new Date(l.timestamp) < toDate);
        }
        if (state.filters.search) {
            const search = state.filters.search.toLowerCase();
            filteredLogs = filteredLogs.filter(l => 
                (l.action || '').toLowerCase().includes(search) || 
                (l.details || '').toLowerCase().includes(search)
            );
        }

        state.totalItems = filteredLogs.length;
        const start = (state.page - 1) * state.itemsPerPage;
        state.logs = filteredLogs.slice(start, start + state.itemsPerPage);
    }

    function formatDate(dateStr) {
        if (!dateStr) return '—';
        return new Date(dateStr).toLocaleString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    function renderUI() {
        if (!container) return;
        const totalPages = Math.ceil(state.totalItems / state.itemsPerPage) || 1;

        let html = `
            <div class="page-header">
                <h2>Audit Logs</h2>
            </div>
            
            <div class="filter-controls mb-20" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:20px;">
                <input type="text" id="filter-search" class="form-control" placeholder="Search actions..." value="${state.filters.search}" style="max-width:200px;">
                <label>From: </label>
                <input type="date" id="filter-date-from" class="form-control" value="${state.filters.dateFrom}">
                <label>To: </label>
                <input type="date" id="filter-date-to" class="form-control" value="${state.filters.dateTo}">
                <button class="btn btn-secondary" id="btn-apply-filters">Apply Filters</button>
                <button class="btn btn-secondary" id="btn-clear-filters">Clear</button>
            </div>
        `;

        if (state.isLoading) {
            html += `<div class="loading-spinner">Loading audit logs...</div>`;
        } else if (state.error) {
            html += `<div class="error-message">${state.error}</div>`;
        } else if (state.logs.length === 0) {
            html += `<div class="empty-state">No audit logs found.</div>`;
        } else {
            html += `
                <div class="card">
                    <table class="data-table" style="width:100%;">
                        <thead>
                            <tr>
                                <th>Log ID</th>
                                <th>Date & Time</th>
                                <th>Action</th>
                                <th>Details</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${state.logs.map(log => `
                                <tr>
                                    <td>${log.id}</td>
                                    <td>${formatDate(log.timestamp)}</td>
                                    <td>${log.action || ''}</td>
                                    <td>${log.details || '—'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="pagination" style="display:flex;justify-content:center;gap:10px;margin-top:15px;align-items:center;">
                    <button class="btn btn-small" id="btn-prev" ${state.page === 1 ? 'disabled' : ''}>Previous</button>
                    <span>Page ${state.page} of ${totalPages}</span>
                    <button class="btn btn-small" id="btn-next" ${state.page >= totalPages ? 'disabled' : ''}>Next</button>
                </div>
            `;
        }

        container.innerHTML = html;
        attachEvents();
    }

    function attachEvents() {
        const applyBtn = document.getElementById('btn-apply-filters');
        if (applyBtn) {
            applyBtn.addEventListener('click', () => {
                state.filters.search = document.getElementById('filter-search').value;
                state.filters.dateFrom = document.getElementById('filter-date-from').value;
                state.filters.dateTo = document.getElementById('filter-date-to').value;
                state.page = 1;
                applyFilters();
                renderUI();
            });
        }

        const clearBtn = document.getElementById('btn-clear-filters');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                state.filters.search = '';
                state.filters.dateFrom = '';
                state.filters.dateTo = '';
                state.page = 1;
                applyFilters();
                renderUI();
            });
        }

        const prevBtn = document.getElementById('btn-prev');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (state.page > 1) {
                    state.page--;
                    applyFilters();
                    renderUI();
                }
            });
        }

        const nextBtn = document.getElementById('btn-next');
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                const totalPages = Math.ceil(state.totalItems / state.itemsPerPage);
                if (state.page < totalPages) {
                    state.page++;
                    applyFilters();
                    renderUI();
                }
            });
        }
    }

    function destroy() {
        if (container) {
            container.innerHTML = '';
        }
        allLogs = [];
    }

    return { render, destroy };
})();
