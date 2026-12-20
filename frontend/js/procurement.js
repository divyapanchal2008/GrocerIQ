window.ProcurementPage = (function() {
    let container = null;
    let state = {
        pos: [],
        suppliers: [],
        products: [],
        isLoading: false,
        error: null,
        isCreating: false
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
            const [pos, suppliers, products] = await Promise.all([
                window.API.procurement.getAll(),
                window.API.suppliers.getAll().catch(() => []),
                window.API.products.getAll().catch(() => [])
            ]);
            state.pos = Array.isArray(pos) ? pos : (pos && pos.items ? pos.items : []);
            state.suppliers = suppliers;
            state.products = products;
            state.error = null;
        } catch (e) {
            state.error = "Failed to load purchase orders: " + e.message;
        } finally {
            state.isLoading = false;
            renderUI();
        }
    }

    function formatDate(dateStr) {
        if (!dateStr) return '—';
        return new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    }

    function formatCurrency(amount) {
        return '₹' + new Intl.NumberFormat('en-IN').format(amount || 0);
    }

    function getSupplierName(supplierId) {
        const supplier = state.suppliers.find(s => s.id === supplierId);
        return supplier ? supplier.name : `Supplier #${supplierId}`;
    }

    function renderUI() {
        if (!container) return;

        const totalSpend = state.pos.reduce((sum, p) => sum + (parseFloat(p.total_cost) || 0), 0);
        const receivedCount = state.pos.filter(p => p.status === 'RECEIVED').length;
        const pendingCount = state.pos.filter(p => p.status !== 'RECEIVED').length;

        let html = `
            <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <h2 style="margin: 0;">Purchase Register & Goods Inward (GRN)</h2>
                    <span style="font-size: 0.85rem; color: var(--color-text-secondary);">Supermarket supplier orders, inward delivery logs & stock replenishment</span>
                </div>
                <div style="display: flex; gap: 10px;">
                    <button class="btn btn-primary" id="btn-create-po" style="display: inline-flex; align-items: center; gap: 6px;">
                        <span>+</span> New Purchase Order
                    </button>
                </div>
            </div>

            <!-- KPI Summary Cards -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 20px;">
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Total Purchase Spend</div>
                    <div style="font-size: 1.4rem; font-weight: 700; color: var(--color-primary); margin-top: 4px;">${formatCurrency(totalSpend)}</div>
                </div>
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Total Purchase Orders</div>
                    <div style="font-size: 1.4rem; font-weight: 700; color: var(--color-text-primary); margin-top: 4px;">${state.pos.length} Orders</div>
                </div>
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Inward Received</div>
                    <div style="font-size: 1.4rem; font-weight: 700; color: #10b981; margin-top: 4px;">${receivedCount} Completed</div>
                </div>
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Pending Inward</div>
                    <div style="font-size: 1.4rem; font-weight: 700; color: #f59e0b; margin-top: 4px;">${pendingCount} Pending</div>
                </div>
            </div>
        `;

        if (state.isLoading) {
            html += `<div class="loading-spinner">Loading purchase register...</div>`;
        } else if (state.error) {
            html += `<div class="error-message">${state.error}</div>`;
        } else if (state.pos.length === 0) {
            html += `<div class="empty-state">No purchase orders found in register.</div>`;
        } else {
            html += `
                <div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>GRN / PO #</th>
                                <th>Supplier Name</th>
                                <th>Order Date</th>
                                <th>Delivery Date</th>
                                <th>Total Inward Cost</th>
                                <th>Status</th>
                                <th style="text-align: right;">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${state.pos.slice(0, 50).map(po => `
                                <tr>
                                    <td><strong style="font-family: var(--font-family-mono); color: var(--color-primary);">#PO-${String(po.id).padStart(4, '0')}</strong></td>
                                    <td><strong>${po.supplier_name || getSupplierName(po.supplier_id)}</strong></td>
                                    <td>${formatDate(po.order_date)}</td>
                                    <td>${formatDate(po.actual_delivery_date || po.expected_delivery_date)}</td>
                                    <td style="font-family: var(--font-family-mono); font-weight: 600;">${formatCurrency(po.total_cost)}</td>
                                    <td>
                                        <span class="badge ${po.status === 'RECEIVED' ? 'badge-success' : (po.status === 'APPROVED' ? 'badge-info' : 'badge-warning')}">
                                            ${po.status || 'PENDING'}
                                        </span>
                                    </td>
                                    <td style="text-align: right;">
                                        <button class="btn btn-sm btn-secondary btn-view-po" data-id="${po.id}">View Inward Bill</button>
                                        ${po.status !== 'RECEIVED' ? `
                                            <button class="btn btn-sm btn-primary btn-receive" data-id="${po.id}">📥 Check In</button>
                                        ` : `
                                            <button class="btn btn-sm btn-secondary btn-status" data-id="${po.id}" data-status="${po.status}">Update</button>
                                        `}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                    ${state.pos.length > 50 ? `<div style="text-align: center; padding: 10px; font-size: 0.85rem; color: var(--color-text-secondary);">Showing recent 50 of ${state.pos.length} purchase orders</div>` : ''}
                </div>
            `;
        }

        if (state.isCreating) {
            const supplierOptions = state.suppliers.map(s => 
                `<option value="${s.id}">${s.name}</option>`
            ).join('');
            const productOptions = state.products.map(p => 
                `<option value="${p.id}" data-cost="${p.cost || 0}">${p.name} (${p.sku})</option>`
            ).join('');

            html += `
                <div class="modal" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:1000;">
                    <div class="modal-content card" style="max-width:500px;width:90%;max-height:80vh;overflow-y:auto;padding:24px;">
                        <h3>Create Purchase Order</h3>
                        <form id="create-po-form">
                            <div class="form-group" style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;">Supplier *</label>
                                <select id="po-supplier" class="form-control" style="width:100%;" required>
                                    <option value="">Select supplier</option>
                                    ${supplierOptions}
                                </select>
                            </div>
                            <div class="form-group" style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;">Product *</label>
                                <select id="po-product" class="form-control" style="width:100%;" required>
                                    <option value="">Select product</option>
                                    ${productOptions}
                                </select>
                            </div>
                            <div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-bottom:15px;">
                                <div class="form-group">
                                    <label style="display:block;margin-bottom:5px;">Quantity *</label>
                                    <input type="number" id="po-quantity" class="form-control" style="width:100%;" min="1" required>
                                </div>
                                <div class="form-group">
                                    <label style="display:block;margin-bottom:5px;">Unit Cost (₹) *</label>
                                    <input type="number" step="0.01" id="po-unit-cost" class="form-control" style="width:100%;" required>
                                </div>
                            </div>
                            <div class="form-actions" style="display:flex;gap:10px;">
                                <button type="submit" class="btn btn-primary">Save</button>
                                <button type="button" class="btn btn-secondary" id="btn-cancel-po">Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            `;
        }

        container.innerHTML = html;
        attachEvents();
    }

    function attachEvents() {
        const createBtn = document.getElementById('btn-create-po');
        if (createBtn) {
            createBtn.addEventListener('click', () => {
                state.isCreating = true;
                renderUI();
            });
        }

        const cancelBtn = document.getElementById('btn-cancel-po');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                state.isCreating = false;
                renderUI();
            });
        }

        // Auto-fill unit cost when product is selected
        const productSelect = document.getElementById('po-product');
        if (productSelect) {
            productSelect.addEventListener('change', () => {
                const selected = productSelect.options[productSelect.selectedIndex];
                const cost = selected?.dataset?.cost;
                if (cost) {
                    document.getElementById('po-unit-cost').value = cost;
                }
            });
        }

        const form = document.getElementById('create-po-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = form.querySelector('button[type="submit"]');
                btn.disabled = true; btn.textContent = 'Saving...';
                try {
                    const supplierId = parseInt(document.getElementById('po-supplier').value);
                    const productId = parseInt(document.getElementById('po-product').value);
                    const quantity = parseInt(document.getElementById('po-quantity').value);
                    const unitCost = parseFloat(document.getElementById('po-unit-cost').value);

                    if (!supplierId || !productId || !quantity || !unitCost) {
                        throw new Error('Please fill all required fields.');
                    }

                    await window.API.procurement.create({
                        supplier_id: supplierId,
                        total_cost: quantity * unitCost,
                        items: [{
                            product_id: productId,
                            quantity: quantity,
                            unit_cost: unitCost
                        }]
                    });
                    state.isCreating = false;
                    window.App.toast('Purchase order created', 'success');
                    fetchData();
                } catch (err) {
                    window.App.toast('Failed to create PO: ' + err.message, 'error');
                    btn.disabled = false; btn.textContent = 'Save';
                }
            });
        }

        const viewBtns = document.querySelectorAll('.btn-view-po');
        viewBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.getAttribute('data-id'));
                const po = state.pos.find(p => p.id === id);
                if (!po) return;

                const sup = state.suppliers.find(s => s.id === po.supplier_id);
                const supName = po.supplier_name || (sup ? sup.name : `Supplier #${po.supplier_id}`);
                const items = Array.isArray(po.items) ? po.items : [];

                const poHTML = `
                    <div style="padding: 10px; max-height: 80vh; overflow-y: auto;">
                        <div style="border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; background: rgba(0,0,0,0.2); margin-bottom: 16px;">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                                <div>
                                    <span style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">GOODS RECEIPT NOTE / PURCHASE INVOICE</span>
                                    <div style="font-size: 1.25rem; font-weight: 700; color: var(--color-primary); font-family: var(--font-family-mono);">#PO-${String(po.id).padStart(4, '0')}</div>
                                </div>
                                <span class="badge ${po.status === 'RECEIVED' ? 'badge-success' : 'badge-warning'}">${po.status || 'PENDING'}</span>
                            </div>
                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.85rem; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;">
                                <div>
                                    <span style="color: var(--color-text-secondary); display: block;">Supplier / Vendor:</span>
                                    <strong>${supName}</strong>
                                    ${sup ? `<div style="font-size: 0.75rem; color: var(--color-text-muted);">${sup.contact_person} • ${sup.phone}</div>` : ''}
                                </div>
                                <div>
                                    <span style="color: var(--color-text-secondary); display: block;">Order & Delivery Date:</span>
                                    <div>Order: ${formatDate(po.order_date)}</div>
                                    <div>Received: ${formatDate(po.actual_delivery_date || po.expected_delivery_date)}</div>
                                </div>
                            </div>
                        </div>

                        <h4 style="font-size: 0.9rem; text-transform: uppercase; margin-bottom: 8px; color: var(--color-text-secondary);">Inward Items List</h4>
                        <table class="data-table" style="font-size: 0.85rem; margin-bottom: 16px;">
                            <thead>
                                <tr>
                                    <th>Item Name</th>
                                    <th style="text-align: center;">Inward Qty</th>
                                    <th style="text-align: right;">Unit Cost</th>
                                    <th style="text-align: right;">Subtotal</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${items.length > 0 ? items.map(it => `
                                    <tr>
                                        <td><strong>${it.product_name || `Product #${it.product_id}`}</strong></td>
                                        <td style="text-align: center;">${it.quantity} units</td>
                                        <td style="text-align: right;">₹${it.unit_cost || 0}</td>
                                        <td style="text-align: right; font-weight: 600;">₹${it.subtotal || (it.quantity * it.unit_cost)}</td>
                                    </tr>
                                `).join('') : `
                                    <tr>
                                        <td><strong>Supermarket Stock Restock Line</strong></td>
                                        <td style="text-align: center;">Standard Batch</td>
                                        <td style="text-align: right;">—</td>
                                        <td style="text-align: right; font-weight: 600;">${formatCurrency(po.total_cost)}</td>
                                    </tr>
                                `}
                            </tbody>
                        </table>

                        <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0, 212, 170, 0.08); border: 1px solid rgba(0, 212, 170, 0.25); border-radius: 6px; padding: 12px; margin-bottom: 16px;">
                            <span style="font-weight: 600;">TOTAL INWARD VALUE:</span>
                            <span style="font-size: 1.3rem; font-weight: 700; color: var(--color-primary);">${formatCurrency(po.total_cost)}</span>
                        </div>

                        <div style="display: flex; justify-content: flex-end; gap: 8px;">
                            <button class="btn btn-secondary" onclick="window.print()">🖨️ Print Inward Slip</button>
                            <button class="btn btn-primary" onclick="App.hideModal()">Close</button>
                        </div>
                    </div>
                `;
                App.showModal(`Purchase Order #PO-${po.id}`, poHTML);
            });
        });

        const statusBtns = document.querySelectorAll('.btn-status');
        statusBtns.forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = parseInt(e.target.getAttribute('data-id'));
                const currentStatus = e.target.getAttribute('data-status');
                const nextStatus = currentStatus === 'PENDING' ? 'APPROVED' : 
                                   currentStatus === 'APPROVED' ? 'CANCELLED' : 'PENDING';
                try {
                    await window.API.procurement.updateStatus(id, nextStatus);
                    window.App.toast(`PO #${id} status updated to ${nextStatus}`, 'success');
                    fetchData();
                } catch (err) {
                    window.App.toast('Failed to update status: ' + err.message, 'error');
                }
            });
        });

        const receiveBtns = document.querySelectorAll('.btn-receive');
        receiveBtns.forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = parseInt(e.target.getAttribute('data-id'));
                if (!confirm(`Mark PO #${id} as received? This will update stock levels.`)) return;
                try {
                    await window.API.procurement.receive(id);
                    window.App.toast(`PO #${id} received — stock updated`, 'success');
                    fetchData();
                } catch (err) {
                    window.App.toast('Failed to receive PO: ' + err.message, 'error');
                }
            });
        });
    }

    function destroy() {
        if (container) {
            container.innerHTML = '';
        }
        state = { pos: [], suppliers: [], products: [], isLoading: false, error: null, isCreating: false };
    }

    return { render, destroy };
})();
