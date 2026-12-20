window.SuppliersPage = {
    suppliers: [],

    render: async function() {
        const container = document.getElementById('page-container');
        container.innerHTML = `<div class="loading-state">Loading suppliers...</div>`;
        
        try {
            const suppliers = await window.API.suppliers.getAll();
            this.suppliers = suppliers;

            container.innerHTML = `
                <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2>Suppliers</h2>
                    <button class="btn btn-primary" onclick="window.SuppliersPage.openAddModal()">Add Supplier</button>
                </div>
                <div class="card">
                    <table class="table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="text-align: left; border-bottom: 2px solid #ddd;">
                                <th style="padding: 10px;">ID</th>
                                <th style="padding: 10px;">Supplier Name</th>
                                <th style="padding: 10px;">Contact Person</th>
                                <th style="padding: 10px;">Email</th>
                                <th style="padding: 10px;">Phone</th>
                                <th style="padding: 10px;">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${suppliers.length > 0 ? suppliers.map(s => `
                                <tr style="border-bottom: 1px solid #eee;">
                                    <td style="padding: 10px;">${s.id}</td>
                                    <td style="padding: 10px;">${s.name || ''}</td>
                                    <td style="padding: 10px;">${s.contact_person || '—'}</td>
                                    <td style="padding: 10px;">${s.email || '—'}</td>
                                    <td style="padding: 10px;">${s.phone || '—'}</td>
                                    <td style="padding: 10px;">
                                        <button class="btn btn-secondary btn-sm" onclick="window.SuppliersPage.openEditModal(${s.id})">Edit</button>
                                        <button class="btn btn-danger btn-sm" onclick="window.SuppliersPage.deleteSupplier(${s.id})">Delete</button>
                                    </td>
                                </tr>
                            `).join('') : `<tr><td colspan="6" class="empty-state" style="padding: 20px; text-align: center;">No suppliers found.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            `;
        } catch (error) {
            container.innerHTML = `<div class="error-state">Failed to load suppliers: ${error.message}</div>`;
        }
    },

    openAddModal: function() {
        if (!window.App || !window.App.showModal) return;
        window.App.showModal('Add Supplier', `
            <form id="add-supplier-form">
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Name *</label>
                    <input type="text" id="sup-name" class="form-control" style="width: 100%;" required>
                </div>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Contact Person</label>
                    <input type="text" id="sup-contact" class="form-control" style="width: 100%;">
                </div>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Email</label>
                    <input type="email" id="sup-email" class="form-control" style="width: 100%;">
                </div>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Phone</label>
                    <input type="text" id="sup-phone" class="form-control" style="width: 100%;">
                </div>
                <div class="form-group" style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px;">Address</label>
                    <textarea id="sup-address" class="form-control" style="width: 100%;" rows="2"></textarea>
                </div>
                <button type="submit" class="btn btn-primary">Save Supplier</button>
            </form>
        `);
        document.getElementById('add-supplier-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = e.target.querySelector('button[type="submit"]');
            btn.disabled = true; btn.textContent = 'Saving...';
            try {
                await window.API.suppliers.create({
                    name: document.getElementById('sup-name').value.trim(),
                    contact_person: document.getElementById('sup-contact').value.trim() || null,
                    email: document.getElementById('sup-email').value.trim() || null,
                    phone: document.getElementById('sup-phone').value.trim() || null,
                    address: document.getElementById('sup-address').value.trim() || null
                });
                window.App.hideModal();
                window.App.toast('Supplier created successfully', 'success');
                this.render();
            } catch (err) {
                window.App.toast('Failed to create supplier: ' + err.message, 'error');
                btn.disabled = false; btn.textContent = 'Save Supplier';
            }
        });
    },

    openEditModal: async function(id) {
        if (!window.App || !window.App.showModal) return;
        try {
            const supplier = await window.API.suppliers.getOne(id);
            window.App.showModal('Edit Supplier', `
                <form id="edit-supplier-form">
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="display: block; margin-bottom: 5px;">Name *</label>
                        <input type="text" id="edit-sup-name" class="form-control" style="width: 100%;" value="${supplier.name || ''}" required>
                    </div>
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="display: block; margin-bottom: 5px;">Contact Person</label>
                        <input type="text" id="edit-sup-contact" class="form-control" style="width: 100%;" value="${supplier.contact_person || ''}">
                    </div>
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="display: block; margin-bottom: 5px;">Email</label>
                        <input type="email" id="edit-sup-email" class="form-control" style="width: 100%;" value="${supplier.email || ''}">
                    </div>
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="display: block; margin-bottom: 5px;">Phone</label>
                        <input type="text" id="edit-sup-phone" class="form-control" style="width: 100%;" value="${supplier.phone || ''}">
                    </div>
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="display: block; margin-bottom: 5px;">Address</label>
                        <textarea id="edit-sup-address" class="form-control" style="width: 100%;" rows="2">${supplier.address || ''}</textarea>
                    </div>
                    <button type="submit" class="btn btn-primary">Update Supplier</button>
                </form>
            `);
            document.getElementById('edit-supplier-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = e.target.querySelector('button[type="submit"]');
                btn.disabled = true; btn.textContent = 'Updating...';
                try {
                    await window.API.suppliers.update(id, {
                        name: document.getElementById('edit-sup-name').value.trim(),
                        contact_person: document.getElementById('edit-sup-contact').value.trim() || null,
                        email: document.getElementById('edit-sup-email').value.trim() || null,
                        phone: document.getElementById('edit-sup-phone').value.trim() || null,
                        address: document.getElementById('edit-sup-address').value.trim() || null
                    });
                    window.App.hideModal();
                    window.App.toast('Supplier updated successfully', 'success');
                    this.render();
                } catch (err) {
                    window.App.toast('Failed to update supplier: ' + err.message, 'error');
                    btn.disabled = false; btn.textContent = 'Update Supplier';
                }
            });
        } catch (err) {
            window.App.toast('Failed to load supplier: ' + err.message, 'error');
        }
    },

    deleteSupplier: async function(id) {
        if (!confirm('Are you sure you want to delete this supplier?')) return;
        try {
            await window.API.suppliers.delete(id);
            window.App.toast('Supplier deleted successfully', 'success');
            this.render();
        } catch (err) {
            window.App.toast('Failed to delete supplier: ' + err.message, 'error');
        }
    },

    destroy: function() {}
};
