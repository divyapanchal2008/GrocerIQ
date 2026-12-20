window.InventoryPage = {
    inventory: [],
    logs: [],

    render: async function() {
        const container = document.getElementById('page-container');
        container.innerHTML = `<div class="loading-state">Loading inventory...</div>`;
        
        try {
            const [inventory, rawLogs] = await Promise.all([
                window.API.inventory.getAll(),
                window.API.inventory.getLogs().catch(() => [])
            ]);
            const logs = Array.isArray(rawLogs) ? rawLogs : (rawLogs && rawLogs.items ? rawLogs.items : []);
            this.inventory = inventory;
            this.logs = logs;

            const getBadgeClass = (item) => {
                if (item.stock_quantity <= 0) return 'badge badge-danger';
                if (item.stock_quantity <= item.reorder_level) return 'badge badge-warning';
                return 'badge badge-success';
            };

            const getStatus = (item) => {
                if (item.stock_quantity <= 0) return 'Out of Stock';
                if (item.stock_quantity <= item.reorder_level) return 'Low Stock';
                return 'In Stock';
            };

            container.innerHTML = `
                <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 10px;">
                    <div>
                        <h2 style="margin: 0;">Inventory Management</h2>
                        <span style="font-size: 0.85rem; color: var(--color-text-secondary);">Live stock levels, inward receiving & warehouse audit trail</span>
                    </div>
                    <div style="display: flex; gap: 10px;">
                        <button class="btn btn-primary" onclick="window.InventoryPage.openCheckInModal()" style="display: inline-flex; align-items: center; gap: 6px;">
                            <span>📥</span> Check-In Stock (Inward)
                        </button>
                        <button class="btn btn-secondary" onclick="window.InventoryPage.adjustStock()">
                            Adjust Stock
                        </button>
                    </div>
                </div>
                <div class="card" style="margin-bottom: 20px;">
                    <div class="toolbar" style="display: flex; gap: 10px; margin-bottom: 15px;">
                        <input type="text" id="inv-search" class="form-control" placeholder="Search SKU or Product..." oninput="window.InventoryPage.filterTable()">
                    </div>
                    ${inventory.length > 0 ? `
                    <table class="table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="text-align: left; border-bottom: 2px solid #ddd;">
                                <th style="padding: 10px;">Product</th>
                                <th style="padding: 10px;">SKU</th>
                                <th style="padding: 10px;">Current Stock</th>
                                <th style="padding: 10px;">Reorder Level</th>
                                <th style="padding: 10px;">Status</th>
                            </tr>
                        </thead>
                        <tbody id="inv-tbody">
                            ${inventory.map(item => `
                                <tr style="border-bottom: 1px solid #eee;" data-name="${(item.name || '').toLowerCase()}" data-sku="${(item.sku || '').toLowerCase()}">
                                    <td style="padding: 10px;">${item.name || ''}</td>
                                    <td style="padding: 10px;">${item.sku || ''}</td>
                                    <td style="padding: 10px;">${new Intl.NumberFormat('en-IN').format(item.stock_quantity || 0)}</td>
                                    <td style="padding: 10px;">${new Intl.NumberFormat('en-IN').format(item.reorder_level || 0)}</td>
                                    <td style="padding: 10px;"><span class="${getBadgeClass(item)}">${getStatus(item)}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>` : `<div class="empty-state">No inventory items found.</div>`}
                </div>
                
                <div class="card">
                    <h3>Inventory Logs</h3>
                    <table class="table" style="width: 100%; border-collapse: collapse; margin-top: 15px;">
                        <thead>
                            <tr style="text-align: left; border-bottom: 2px solid #ddd;">
                                <th style="padding: 10px;">Date</th>
                                <th style="padding: 10px;">Type</th>
                                <th style="padding: 10px;">Change</th>
                                <th style="padding: 10px;">New Qty</th>
                                <th style="padding: 10px;">Notes</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${logs.length > 0 ? logs.slice(0, 20).map(log => `
                                <tr style="border-bottom: 1px solid #eee;">
                                    <td style="padding: 10px;">${log.created_at ? new Date(log.created_at).toLocaleDateString('en-IN') : ''}</td>
                                    <td style="padding: 10px;">${log.transaction_type || ''}</td>
                                    <td style="padding: 10px; color: ${(log.quantity_changed || 0) >= 0 ? 'green' : 'red'};">
                                        ${(log.quantity_changed || 0) >= 0 ? '+' : ''}${log.quantity_changed || 0}
                                    </td>
                                    <td style="padding: 10px;">${log.new_quantity != null ? log.new_quantity : '—'}</td>
                                    <td style="padding: 10px;">${log.notes || ''}</td>
                                </tr>
                            `).join('') : `<tr><td colspan="5" style="padding: 20px; text-align: center;">No inventory logs found.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            `;
        } catch (error) {
            container.innerHTML = `<div class="error-state">Error loading inventory: ${error.message}</div>`;
        }
    },

    filterTable: function() {
        const search = (document.getElementById('inv-search')?.value || '').toLowerCase();
        const rows = document.querySelectorAll('#inv-tbody tr');
        rows.forEach(row => {
            const name = row.dataset.name || '';
            const sku = row.dataset.sku || '';
            row.style.display = (!search || name.includes(search) || sku.includes(search)) ? '' : 'none';
        });
    },

    openCheckInModal: function() {
        if (!window.App || !window.App.showModal) return;
        const products = this.inventory || [];
        window.App.showModal('Check-In Items (Goods Inward)', `
            <form id="checkin-stock-form" style="max-height: 75vh; overflow-y: auto; padding-right: 4px;">
                <p style="font-size: 0.85rem; color: var(--color-text-secondary); margin-bottom: 15px;">
                    Record incoming stock from a supplier shipment or warehouse delivery note. This immediately increments shelf inventory and logs an official receiving audit record.
                </p>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: 600;">Select Product *</label>
                    <select id="checkin-product" class="form-control" style="width: 100%;" required>
                        <option value="">-- Choose Grocery Product --</option>
                        ${products.map(p => `
                            <option value="${p.id}">
                                ${p.name} (Current Stock: ${p.stock_quantity || 0} | SKU: ${p.sku || 'N/A'})
                            </option>
                        `).join('')}
                    </select>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Quantity Inward (+) *</label>
                        <input type="number" id="checkin-qty" class="form-control" min="1" placeholder="e.g. 50" style="width: 100%; font-size: 1.1rem; font-weight: 600;" required>
                    </div>
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Inward Type</label>
                        <select id="checkin-type" class="form-control" style="width: 100%;">
                            <option value="RESTOCK">Supplier Delivery (PO / Restock)</option>
                            <option value="WAREHOUSE_TRANSFER">Internal Warehouse Transfer</option>
                            <option value="CUSTOMER_RETURN">Customer Return Inward</option>
                        </select>
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px;">Delivery Note / Invoice #</label>
                        <input type="text" id="checkin-ref" class="form-control" placeholder="e.g. GRN-2026-88" style="width: 100%;">
                    </div>
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px;">Received By</label>
                        <input type="text" id="checkin-by" class="form-control" value="Store Staff" style="width: 100%;">
                    </div>
                </div>
                <div class="form-group" style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 5px;">Receiving Notes</label>
                    <input type="text" id="checkin-notes" class="form-control" placeholder="Packaging condition, batch details..." style="width: 100%;">
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 10px;">
                    <button type="button" class="btn btn-secondary" onclick="App.hideModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary" style="font-weight: 600;">✓ Check In Stock</button>
                </div>
            </form>
        `);
        document.getElementById('checkin-stock-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = e.target.querySelector('button[type="submit"]');
            btn.disabled = true; btn.textContent = 'Checking in...';
            try {
                const productId = parseInt(document.getElementById('checkin-product').value);
                const qty = parseInt(document.getElementById('checkin-qty').value);
                const type = document.getElementById('checkin-type').value;
                const ref = document.getElementById('checkin-ref').value.trim() || `GRN-${Date.now().toString().slice(-4)}`;
                const notes = document.getElementById('checkin-notes').value.trim() || 'Goods check-in inward';

                if (!productId || isNaN(qty) || qty <= 0) {
                    throw new Error('Please select a valid product and enter a positive quantity.');
                }

                await window.API.inventory.adjust({
                    product_id: productId,
                    quantity_change: qty,
                    adjustment_type: type,
                    reference_id: ref,
                    reason: `${notes} (Ref: ${ref})`
                });

                window.App.hideModal();
                window.App.toast(`Checked in +${qty} units successfully!`, 'success');
                this.render();
            } catch (err) {
                window.App.toast('Check-in failed: ' + err.message, 'error');
                btn.disabled = false; btn.textContent = '✓ Check In Stock';
            }
        });
    },

    adjustStock: function() {
        if (!window.App || !window.App.showModal) {
            alert('Adjust stock functionality not available');
            return;
        }

        const productOptions = this.inventory.map(p => 
            `<option value="${p.id}">${p.name} (${p.sku}) — Stock: ${p.stock_quantity}</option>`
        ).join('');

        window.App.showModal('Adjust Stock', `
            <form id="adjust-stock-form">
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Product *</label>
                    <select id="adj-product" class="form-control" style="width: 100%;" required>
                        <option value="">Select a product</option>
                        ${productOptions}
                    </select>
                </div>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Quantity Change *</label>
                    <input type="number" id="adj-qty" class="form-control" placeholder="e.g. 10 or -5" style="width: 100%;" required>
                </div>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Reason</label>
                    <input type="text" id="adj-reason" class="form-control" placeholder="Reason for adjustment" style="width: 100%;">
                </div>
                <button type="submit" class="btn btn-primary">Save Adjustment</button>
            </form>
        `);
        document.getElementById('adjust-stock-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = e.target.querySelector('button[type="submit"]');
            btn.disabled = true; btn.textContent = 'Saving...';
            try {
                const productId = parseInt(document.getElementById('adj-product').value);
                const quantityChange = parseInt(document.getElementById('adj-qty').value);
                const reason = document.getElementById('adj-reason').value.trim() || 'Manual adjustment';

                if (!productId || isNaN(quantityChange)) {
                    throw new Error('Please select a product and enter a quantity.');
                }

                await window.API.inventory.adjust({
                    product_id: productId,
                    quantity_change: quantityChange,
                    reason: reason
                });
                window.App.hideModal();
                window.App.toast('Stock adjusted successfully', 'success');
                this.render();
            } catch (err) {
                window.App.toast('Failed to adjust stock: ' + err.message, 'error');
                btn.disabled = false; btn.textContent = 'Save Adjustment';
            }
        });
    },

    destroy: function() {}
};
