window.ProductsPage = {
    products: [],
    categories: [],

    render: async function() {
        const container = document.getElementById('page-container');
        container.innerHTML = `<div class="loading-state">Loading products...</div>`;
        
        try {
            const [products, categories] = await Promise.all([
                window.API.products.getAll(),
                window.API.products.getCategories().catch(() => [])
            ]);
            this.products = products;
            this.categories = categories;

            container.innerHTML = `
                <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2>Products</h2>
                    <button class="btn btn-primary" onclick="window.ProductsPage.openAddModal()">Add Product</button>
                </div>
                <div class="card">
                    <div class="toolbar" style="display: flex; gap: 10px; margin-bottom: 15px;">
                        <input type="text" id="product-search" class="form-control" placeholder="Search products..." oninput="window.ProductsPage.filterTable()">
                        <select id="product-category-filter" class="form-control" onchange="window.ProductsPage.filterTable()">
                            <option value="">All Categories</option>
                            ${categories.map(c => typeof c === 'object' ? `<option value="${c.name || c.id}">${c.name || c.id}</option>` : `<option value="${c}">${c}</option>`).join('')}
                        </select>
                    </div>
                    <table class="table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="text-align: left; border-bottom: 2px solid #ddd;">
                                <th style="padding: 10px;">ID</th>
                                <th style="padding: 10px;">Name</th>
                                <th style="padding: 10px;">SKU</th>
                                <th style="padding: 10px;">Price</th>
                                <th style="padding: 10px;">Stock</th>
                                <th style="padding: 10px;">Actions</th>
                            </tr>
                        </thead>
                        <tbody id="products-tbody">
                            ${this.renderRows(products)}
                        </tbody>
                    </table>
                </div>
            `;
        } catch (error) {
            container.innerHTML = `<div class="error-state">Failed to load products: ${error.message}</div>`;
        }
    },

    renderRows: function(products) {
        if (!products || products.length === 0) {
            return `<tr><td colspan="6" class="empty-state" style="padding: 20px; text-align: center;">No products found.</td></tr>`;
        }
        return products.map(p => `
            <tr style="border-bottom: 1px solid #eee;" data-name="${(p.name || '').toLowerCase()}" data-category="${(p.category_id || '')}">
                <td style="padding: 10px;">${p.id}</td>
                <td style="padding: 10px;">${p.name}</td>
                <td style="padding: 10px;">${p.sku || ''}</td>
                <td style="padding: 10px;">₹${new Intl.NumberFormat('en-IN').format(p.price || 0)}</td>
                <td style="padding: 10px;">${p.stock_quantity != null ? p.stock_quantity : '—'}</td>
                <td style="padding: 10px;">
                    <button class="btn btn-secondary btn-sm" onclick="window.ProductsPage.openEditModal(${p.id})">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="window.ProductsPage.deleteProduct(${p.id})">Delete</button>
                </td>
            </tr>
        `).join('');
    },

    filterTable: function() {
        const search = (document.getElementById('product-search')?.value || '').toLowerCase();
        const catFilter = document.getElementById('product-category-filter')?.value || '';
        const rows = document.querySelectorAll('#products-tbody tr');
        rows.forEach(row => {
            const name = row.dataset.name || '';
            const cat = row.dataset.category || '';
            const matchesSearch = !search || name.includes(search);
            const matchesCat = !catFilter || cat === catFilter;
            row.style.display = (matchesSearch && matchesCat) ? '' : 'none';
        });
    },

    openAddModal: function() {
        if (!window.App || !window.App.showModal) return;
        const nextSku = `SKU-IN-${String((this.products.length || 80) + 1).padStart(3, '0')}`;
        const randomBarcode = `890${Math.floor(1000000000 + Math.random() * 9000000000)}`;

        const catOptions = (this.categories || []).map(c => {
            const id = typeof c === 'object' ? c.id : c;
            const name = typeof c === 'object' ? c.name : c;
            return `<option value="${id}">${name}</option>`;
        }).join('');

        window.App.showModal('Add New Grocery Item (Custom Product)', `
            <form id="add-product-form" style="max-height: 75vh; overflow-y: auto; padding-right: 4px;">
                <p style="font-size: 0.85rem; color: var(--color-text-secondary); margin-bottom: 15px;">
                    Add any custom grocery product to the store catalog. It will immediately appear in the POS checkout, inventory stock logs, and predictive restock recommendations.
                </p>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: 600;">Product Brand & Name *</label>
                    <input type="text" id="prod-name" class="form-control" placeholder="e.g. Cadbury Dairy Milk Silk 150g" style="width: 100%; font-size: 1rem;" required>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Category *</label>
                        <select id="prod-cat" class="form-control" style="width: 100%;" required>
                            ${catOptions.length > 0 ? catOptions : `
                                <option value="1">Dal & Pulses</option>
                                <option value="2">Rice & Grains</option>
                                <option value="3">Atta & Flours</option>
                                <option value="4">Edible Oils & Ghee</option>
                                <option value="8">Dairy & Refrigerated</option>
                                <option value="9">Biscuits & Snacks</option>
                                <option value="7">Beverages</option>
                            `}
                        </select>
                    </div>
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Unit of Measurement</label>
                        <select id="prod-unit" class="form-control" style="width: 100%;">
                            <option value="pcs">Pcs / Item</option>
                            <option value="pack">Pack</option>
                            <option value="kg">Kilogram (kg)</option>
                            <option value="L">Litre (L)</option>
                            <option value="bottle">Bottle</option>
                        </select>
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px;">SKU Code *</label>
                        <input type="text" id="prod-sku" class="form-control" value="${nextSku}" style="width: 100%; font-family: var(--font-family-mono);" required>
                    </div>
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px;">EAN/Barcode (890...)</label>
                        <input type="text" id="prod-barcode" class="form-control" value="${randomBarcode}" style="width: 100%; font-family: var(--font-family-mono);">
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Selling Price (MRP ₹) *</label>
                        <input type="number" step="0.01" id="prod-price" class="form-control" placeholder="e.g. 175" style="width: 100%; font-size: 1.05rem; font-weight: 600;" required>
                    </div>
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Wholesale Cost (₹) *</label>
                        <input type="number" step="0.01" id="prod-cost" class="form-control" placeholder="e.g. 140" style="width: 100%;" required>
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Opening Stock Qty</label>
                        <input type="number" id="prod-stock" class="form-control" style="width: 100%;" value="50">
                    </div>
                    <div class="form-group">
                        <label style="display: block; margin-bottom: 5px; font-weight: 600;">Reorder Alert Level</label>
                        <input type="number" id="prod-reorder" class="form-control" style="width: 100%;" value="15">
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 10px;">
                    <button type="button" class="btn btn-secondary" onclick="App.hideModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary" style="font-weight: 600;">✓ Save to Supermarket Catalog</button>
                </div>
            </form>
        `);
        document.getElementById('add-product-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = e.target.querySelector('button[type="submit"]');
            btn.disabled = true; btn.textContent = 'Saving...';
            try {
                const catSelect = document.getElementById('prod-cat');
                const catName = catSelect.options[catSelect.selectedIndex]?.text || 'General';

                await window.API.products.create({
                    name: document.getElementById('prod-name').value.trim(),
                    category_id: parseInt(catSelect.value) || 1,
                    category_name: catName,
                    unit: document.getElementById('prod-unit').value,
                    sku: document.getElementById('prod-sku').value.trim(),
                    barcode: document.getElementById('prod-barcode').value.trim(),
                    price: parseFloat(document.getElementById('prod-price').value),
                    cost: parseFloat(document.getElementById('prod-cost').value),
                    stock_quantity: parseInt(document.getElementById('prod-stock').value) || 0,
                    reorder_level: parseInt(document.getElementById('prod-reorder').value) || 15
                });
                window.App.hideModal();
                window.App.toast('New grocery item added to inventory!', 'success');
                this.render();
            } catch (err) {
                window.App.toast('Failed to create product: ' + err.message, 'error');
                btn.disabled = false; btn.textContent = '✓ Save to Supermarket Catalog';
            }
        });
    },

    openEditModal: async function(id) {
        if (!window.App || !window.App.showModal) return;
        try {
            const product = await window.API.products.getOne(id);
            window.App.showModal('Edit Product', `
                <form id="edit-product-form">
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="display: block; margin-bottom: 5px;">Name *</label>
                        <input type="text" id="edit-prod-name" class="form-control" style="width: 100%;" value="${product.name || ''}" required>
                    </div>
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="display: block; margin-bottom: 5px;">SKU</label>
                        <input type="text" id="edit-prod-sku" class="form-control" style="width: 100%;" value="${product.sku || ''}" disabled>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div class="form-group">
                            <label style="display: block; margin-bottom: 5px;">Price (₹) *</label>
                            <input type="number" step="0.01" id="edit-prod-price" class="form-control" style="width: 100%;" value="${product.price || 0}" required>
                        </div>
                        <div class="form-group">
                            <label style="display: block; margin-bottom: 5px;">Cost (₹) *</label>
                            <input type="number" step="0.01" id="edit-prod-cost" class="form-control" style="width: 100%;" value="${product.cost || 0}" required>
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div class="form-group">
                            <label style="display: block; margin-bottom: 5px;">Stock Quantity</label>
                            <input type="number" id="edit-prod-stock" class="form-control" style="width: 100%;" value="${product.stock_quantity || 0}">
                        </div>
                        <div class="form-group">
                            <label style="display: block; margin-bottom: 5px;">Reorder Level</label>
                            <input type="number" id="edit-prod-reorder" class="form-control" style="width: 100%;" value="${product.reorder_level || 10}">
                        </div>
                    </div>
                    <button type="submit" class="btn btn-primary">Update Product</button>
                </form>
            `);
            document.getElementById('edit-product-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = e.target.querySelector('button[type="submit"]');
                btn.disabled = true; btn.textContent = 'Updating...';
                try {
                    await window.API.products.update(id, {
                        name: document.getElementById('edit-prod-name').value.trim(),
                        price: parseFloat(document.getElementById('edit-prod-price').value),
                        cost: parseFloat(document.getElementById('edit-prod-cost').value),
                        stock_quantity: parseInt(document.getElementById('edit-prod-stock').value) || 0,
                        reorder_level: parseInt(document.getElementById('edit-prod-reorder').value) || 10
                    });
                    window.App.hideModal();
                    window.App.toast('Product updated successfully', 'success');
                    this.render();
                } catch (err) {
                    window.App.toast('Failed to update product: ' + err.message, 'error');
                    btn.disabled = false; btn.textContent = 'Update Product';
                }
            });
        } catch (err) {
            window.App.toast('Failed to load product: ' + err.message, 'error');
        }
    },

    deleteProduct: async function(id) {
        if (!confirm('Are you sure you want to delete this product?')) return;
        try {
            await window.API.products.delete(id);
            window.App.toast('Product deleted successfully', 'success');
            this.render();
        } catch (err) {
            window.App.toast('Failed to delete product: ' + err.message, 'error');
        }
    },

    destroy: function() {}
};
