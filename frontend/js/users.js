/**
 * GrocerIQ - Staff & User Management Page
 * Handles user directory, roles & permissions, adding new staff members, editing profiles, and account status toggles.
 */

window.UsersPage = {
    users: [],
    roles: [],
    filterRole: 'all',
    searchQuery: '',

    render: async function() {
        const container = document.getElementById('page-container');
        if (!container) return;

        // Enforce Admin-only access to the staff directory
        let isAdmin = false;
        try {
            const cur = JSON.parse(localStorage.getItem('user') || 'null');
            isAdmin = !!(cur && (cur.role_name === 'Admin' || Number(cur.role_id) === 1));
        } catch (_) {}

        if (!isAdmin) {
            container.innerHTML = `
                <div class="card" style="padding: 2.5rem; text-align: center; max-width: 520px; margin: 2rem auto;">
                    <h3 style="margin-top: 0; color: #f8fafc;">Administrator Access Required</h3>
                    <p style="color: var(--color-text-secondary); font-size: 0.9rem;">
                        Staff directory and user provisioning are restricted to Store Administrators. Other user accounts are hidden for security.
                    </p>
                </div>
            `;
            return;
        }

        container.innerHTML = `<div class="loading-state">Loading users & staff directory...</div>`;

        try {
            const [users, roles] = await Promise.all([
                window.API.users.getAll().catch(() => []),
                window.API.roles.getAll().catch(() => [])
            ]);

            this.users = Array.isArray(users) ? users : [];
            this.roles = Array.isArray(roles) ? roles : [];

            this.renderView();
        } catch (err) {
            container.innerHTML = `<div class="error-message">Failed to load users: ${err.message}</div>`;
        }
    },

    renderView: function() {
        const container = document.getElementById('page-container');
        if (!container) return;

        const totalUsers = this.users.length;
        const adminCount = this.users.filter(u => u.role_name === 'Admin' || u.role_id === 1).length;
        const managerCount = this.users.filter(u => u.role_name === 'Manager' || u.role_id === 2).length;
        const cashierCount = this.users.filter(u => u.role_name === 'Cashier' || u.role_id === 3).length;
        const clerkCount = this.users.filter(u => u.role_name === 'StockClerk' || u.role_id === 4).length;

        // Apply filters
        let filtered = [...this.users];
        if (this.filterRole && this.filterRole !== 'all') {
            filtered = filtered.filter(u => {
                const r = (u.role_name || '').toLowerCase();
                return r === this.filterRole.toLowerCase();
            });
        }
        if (this.searchQuery) {
            const q = this.searchQuery.toLowerCase();
            filtered = filtered.filter(u => 
                (u.username && u.username.toLowerCase().includes(q)) ||
                (u.full_name && u.full_name.toLowerCase().includes(q)) ||
                (u.email && u.email.toLowerCase().includes(q))
            );
        }

        const getRoleBadge = (user) => {
            const role = user.role_name || (user.role_id === 1 ? 'Admin' : (user.role_id === 2 ? 'Manager' : (user.role_id === 4 ? 'StockClerk' : 'Cashier')));
            if (role === 'Admin') return `<span class="badge" style="background:rgba(139, 92, 246, 0.2);color:#a78bfa;border:1px solid rgba(139, 92, 246, 0.4);">👑 Administrator</span>`;
            if (role === 'Manager') return `<span class="badge" style="background:rgba(59, 130, 246, 0.2);color:#60a5fa;border:1px solid rgba(59, 130, 246, 0.4);">👔 Store Manager</span>`;
            if (role === 'Cashier') return `<span class="badge" style="background:rgba(16, 185, 129, 0.2);color:#34d399;border:1px solid rgba(16, 185, 129, 0.4);">🛒 Cashier (POS)</span>`;
            if (role === 'StockClerk') return `<span class="badge" style="background:rgba(245, 158, 11, 0.2);color:#fbbf24;border:1px solid rgba(245, 158, 11, 0.4);">📦 Stock Clerk</span>`;
            return `<span class="badge badge-info">${role}</span>`;
        };

        const getInitials = (name) => {
            if (!name) return 'U';
            return name.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();
        };

        const formatDate = (dateStr) => {
            if (!dateStr) return '—';
            return new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
        };

        container.innerHTML = `
            <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <h2 style="margin: 0;">Staff & User Management</h2>
                    <span style="font-size: 0.85rem; color: var(--color-text-secondary);">Manage employee logins, role permissions, cashiers & store administrators</span>
                </div>
                <div style="display: flex; gap: 10px;">
                    <button class="btn btn-primary" onclick="window.UsersPage.openAddModal()" style="display: inline-flex; align-items: center; gap: 6px;">
                        <span>+</span> Create New User
                    </button>
                </div>
            </div>

            <!-- KPI Summary Cards -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 15px; margin-bottom: 20px;">
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Total Staff Accounts</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: var(--color-primary); margin-top: 4px;">${totalUsers} Users</div>
                </div>
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Administrators</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #a78bfa; margin-top: 4px;">${adminCount} Admins</div>
                </div>
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Store Managers</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #60a5fa; margin-top: 4px;">${managerCount} Managers</div>
                </div>
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Cashiers (POS)</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #34d399; margin-top: 4px;">${cashierCount} Cashiers</div>
                </div>
                <div class="card" style="padding: 15px;">
                    <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--color-text-secondary); font-weight: 600;">Stock Clerks</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #fbbf24; margin-top: 4px;">${clerkCount} Clerks</div>
                </div>
            </div>

            <!-- Filter & Search Toolbar -->
            <div class="card" style="margin-bottom: 20px; padding: 15px;">
                <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center; justify-content: space-between;">
                    <div style="display: flex; gap: 10px; flex: 1; min-width: 260px;">
                        <input type="text" id="user-search" class="form-control" placeholder="Search by name, username, or email..." value="${this.searchQuery}" oninput="window.UsersPage.handleSearch(this.value)">
                        <select id="user-role-filter" class="form-control" style="width: auto; min-width: 160px;" onchange="window.UsersPage.handleRoleFilter(this.value)">
                            <option value="all" ${this.filterRole === 'all' ? 'selected' : ''}>All Roles</option>
                            <option value="Admin" ${this.filterRole === 'Admin' ? 'selected' : ''}>Administrator</option>
                            <option value="Manager" ${this.filterRole === 'Manager' ? 'selected' : ''}>Store Manager</option>
                            <option value="Cashier" ${this.filterRole === 'Cashier' ? 'selected' : ''}>Cashier (POS)</option>
                            <option value="StockClerk" ${this.filterRole === 'StockClerk' ? 'selected' : ''}>Stock Clerk</option>
                        </select>
                    </div>
                    <div style="font-size: 0.85rem; color: var(--color-text-secondary);">
                        Showing <strong>${filtered.length}</strong> of <strong>${totalUsers}</strong> staff users
                    </div>
                </div>
            </div>

            <!-- Users Table -->
            <div class="card">
                <div class="table-container">
                    <table class="data-table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr>
                                <th>Staff Member</th>
                                <th>Username</th>
                                <th>Role & Access Level</th>
                                <th>Email Address</th>
                                <th style="text-align: center;">Status</th>
                                <th>Created On</th>
                                <th style="text-align: right;">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filtered.length > 0 ? filtered.map(u => {
                                const name = u.full_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username;
                                const isActive = u.is_active === 1 || u.is_active === true || u.is_active == null;
                                return `
                                    <tr>
                                        <td>
                                            <div style="display: flex; align-items: center; gap: 12px;">
                                                <div style="width: 36px; height: 36px; border-radius: 50%; background: var(--gradient-primary); color: #0a0e27; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.8rem; flex-shrink: 0;">
                                                    ${getInitials(name)}
                                                </div>
                                                <div style="min-width: 0;">
                                                    <div style="font-weight: 600; color: var(--color-text-primary); white-space: nowrap;">${name}</div>
                                                    <div style="font-size: 0.75rem; color: var(--color-text-muted);">ID: #${u.id}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td style="white-space: nowrap;">
                                            <strong style="font-family: var(--font-family-mono); color: var(--color-primary);">${u.username}</strong>
                                        </td>
                                        <td style="white-space: nowrap;">${getRoleBadge(u)}</td>
                                        <td>
                                            <span style="font-size: 0.85rem; color: var(--color-text-secondary);">${u.email || '—'}</span>
                                        </td>
                                        <td style="text-align: center; white-space: nowrap;">
                                            <span class="badge ${isActive ? 'badge-success' : 'badge-danger'}" style="cursor: pointer;" onclick="window.UsersPage.toggleStatus(${u.id})" title="Click to toggle active status">
                                                ${isActive ? '● Active' : '○ Inactive'}
                                            </span>
                                        </td>
                                        <td style="font-size: 0.85rem; color: var(--color-text-secondary); white-space: nowrap;">${formatDate(u.created_at)}</td>
                                        <td style="text-align: right; white-space: nowrap;">
                                            <div style="display: inline-flex; justify-content: flex-end; gap: 6px;">
                                                <button class="btn btn-outline btn-sm" onclick="window.UsersPage.openUserProfileModal(${u.id})">
                                                    Profile
                                                </button>
                                                <button class="btn btn-secondary btn-sm" onclick="window.UsersPage.openEditModal(${u.id})">
                                                    Edit
                                                </button>
                                                <button class="btn btn-sm ${isActive ? 'btn-secondary' : 'btn-primary'}" onclick="window.UsersPage.toggleStatus(${u.id})" title="${isActive ? 'Deactivate user' : 'Activate user'}">
                                                    ${isActive ? 'Deactivate' : 'Activate'}
                                                </button>
                                                <button class="btn btn-danger btn-sm" onclick="window.UsersPage.deleteUser(${u.id})">
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            }).join('') : `
                                <tr>
                                    <td colspan="7" class="empty-state" style="padding: 30px; text-align: center;">
                                        No staff users found matching your criteria.
                                    </td>
                                </tr>
                            `}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    handleSearch: function(val) {
        this.searchQuery = val.trim();
        this.renderView();
    },

    handleRoleFilter: function(val) {
        this.filterRole = val;
        this.renderView();
    },

    openAddModal: function() {
        if (!window.App || !window.App.showModal) return;

        window.App.showModal('Create New Staff User', `
            <form id="add-user-modal-form" style="max-width: 480px; margin: 0 auto;">
                <div class="form-group" style="margin-bottom: 12px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: 500;">Full Name *</label>
                    <input type="text" id="modal-user-fullname" class="form-control" placeholder="e.g. Rahul Sharma" required>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">Username *</label>
                        <input type="text" id="modal-user-username" class="form-control" placeholder="e.g. rahul123" required autocomplete="username">
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">Role / Access Level *</label>
                        <select id="modal-user-role" class="form-control" required>
                            <option value="Cashier">Cashier (POS Checkout)</option>
                            <option value="StockClerk">Stock Clerk (Inward Stock)</option>
                            <option value="Manager">Store Manager (Inventory/PO)</option>
                            <option value="Admin">Administrator (Full Access)</option>
                        </select>
                    </div>
                </div>
                <div class="form-group" style="margin-bottom: 12px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: 500;">Email Address</label>
                    <input type="email" id="modal-user-email" class="form-control" placeholder="e.g. rahul@groceriq.in">
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 15px;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">Password *</label>
                        <input type="password" id="modal-user-password" class="form-control" placeholder="Min 4 characters" required autocomplete="new-password">
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">Initial Status</label>
                        <select id="modal-user-active" class="form-control">
                            <option value="1">Active</option>
                            <option value="0">Inactive</option>
                        </select>
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;">
                    <button type="button" class="btn btn-secondary" onclick="window.App.hideModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">✓ Create Staff User</button>
                </div>
            </form>
        `);

        const form = document.getElementById('add-user-modal-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = form.querySelector('button[type="submit"]');
                btn.disabled = true; btn.textContent = 'Saving...';

                try {
                    const fullName = document.getElementById('modal-user-fullname').value.trim();
                    const username = document.getElementById('modal-user-username').value.trim();
                    const roleName = document.getElementById('modal-user-role').value;
                    const email = document.getElementById('modal-user-email').value.trim() || `${username.toLowerCase()}@groceriq.in`;
                    const password = document.getElementById('modal-user-password').value;
                    const isActive = parseInt(document.getElementById('modal-user-active').value);

                    await window.API.users.create({
                        full_name: fullName,
                        username: username,
                        role_name: roleName,
                        email: email,
                        password: password,
                        is_active: isActive
                    });

                    window.App.hideModal();
                    window.App.toast(`New user "${username}" created successfully!`, 'success');
                    await this.render();
                } catch (err) {
                    window.App.toast('Failed to create user: ' + err.message, 'error');
                    btn.disabled = false; btn.textContent = '✓ Create Staff User';
                }
            });
        }
    },

    openEditModal: function(userId) {
        const user = this.users.find(u => Number(u.id) === Number(userId));
        if (!user || !window.App || !window.App.showModal) return;

        const role = user.role_name || (user.role_id === 1 ? 'Admin' : (user.role_id === 2 ? 'Manager' : (user.role_id === 4 ? 'StockClerk' : 'Cashier')));

        window.App.showModal(`Edit User: ${user.username}`, `
            <form id="edit-user-modal-form" style="max-width: 480px; margin: 0 auto;">
                <div class="form-group" style="margin-bottom: 12px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: 500;">Full Name *</label>
                    <input type="text" id="edit-user-fullname" class="form-control" value="${user.full_name || ''}" required>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">Username</label>
                        <input type="text" id="edit-user-username" class="form-control" value="${user.username}" readonly style="opacity: 0.7;">
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">Role / Access Level</label>
                        <select id="edit-user-role" class="form-control">
                            <option value="Cashier" ${role === 'Cashier' ? 'selected' : ''}>Cashier (POS Checkout)</option>
                            <option value="StockClerk" ${role === 'StockClerk' ? 'selected' : ''}>Stock Clerk (Inward Stock)</option>
                            <option value="Manager" ${role === 'Manager' ? 'selected' : ''}>Store Manager (Inventory/PO)</option>
                            <option value="Admin" ${role === 'Admin' ? 'selected' : ''}>Administrator (Full Access)</option>
                        </select>
                    </div>
                </div>
                <div class="form-group" style="margin-bottom: 12px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: 500;">Email Address</label>
                    <input type="email" id="edit-user-email" class="form-control" value="${user.email || ''}">
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 15px;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">New Password (Optional)</label>
                        <input type="password" id="edit-user-password" class="form-control" placeholder="Leave blank to keep current">
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">Account Status</label>
                        <select id="edit-user-active" class="form-control">
                            <option value="1" ${(user.is_active === 1 || user.is_active === true) ? 'selected' : ''}>Active</option>
                            <option value="0" ${(user.is_active === 0 || user.is_active === false) ? 'selected' : ''}>Inactive</option>
                        </select>
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;">
                    <button type="button" class="btn btn-secondary" onclick="window.App.hideModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">✓ Update Profile</button>
                </div>
            </form>
        `);

        const form = document.getElementById('edit-user-modal-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = form.querySelector('button[type="submit"]');
                btn.disabled = true; btn.textContent = 'Updating...';

                try {
                    const fullName = document.getElementById('edit-user-fullname').value.trim();
                    const roleName = document.getElementById('edit-user-role').value;
                    const email = document.getElementById('edit-user-email').value.trim();
                    const newPassword = document.getElementById('edit-user-password').value;
                    const isActive = parseInt(document.getElementById('edit-user-active').value);

                    const payload = {
                        full_name: fullName,
                        role_name: roleName,
                        email: email,
                        is_active: isActive
                    };
                    if (newPassword) payload.password = newPassword;

                    await window.API.users.update(userId, payload);

                    window.App.hideModal();
                    window.App.toast(`User "${user.username}" updated successfully!`, 'success');
                    await this.render();
                } catch (err) {
                    window.App.toast('Failed to update user: ' + err.message, 'error');
                    btn.disabled = false; btn.textContent = '✓ Update Profile';
                }
            });
        }
    },

    toggleStatus: async function(userId) {
        const user = this.users.find(u => Number(u.id) === Number(userId));
        if (!user) return;

        const currentActive = user.is_active === 1 || user.is_active === true || user.is_active == null;
        const newStatus = currentActive ? 0 : 1;

        try {
            await window.API.users.update(userId, { is_active: newStatus });
            window.App.toast(`User "${user.username}" is now ${newStatus === 1 ? 'Active' : 'Inactive'}.`, 'success');
            await this.render();
        } catch (err) {
            window.App.toast('Failed to update user status: ' + err.message, 'error');
        }
    },

    deleteUser: async function(userId) {
        const user = this.users.find(u => Number(u.id) === Number(userId));
        if (!user) return;

        // Check if user is deleting their currently logged in session
        try {
            const currentStr = localStorage.getItem('user');
            if (currentStr) {
                const currentUser = JSON.parse(currentStr);
                if (Number(currentUser.id) === Number(userId)) {
                    window.App.toast('You cannot delete your own logged-in user account!', 'error');
                    return;
                }
            }
        } catch (_) {}

        if (!confirm(`Are you sure you want to permanently delete user "${user.username}" (${user.full_name || ''})?`)) {
            return;
        }

        try {
            await window.API.users.delete(userId);
            window.App.toast(`User "${user.username}" deleted successfully.`, 'success');
            await this.render();
        } catch (err) {
            window.App.toast('Failed to delete user: ' + err.message, 'error');
        }
    },

    openUserProfileModal: function(userId) {
        const user = this.users.find(u => Number(u.id) === Number(userId));
        if (!user || !window.App || !window.App.showModal) return;

        const name = user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
        const initials = name.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase() || 'U';
        const role = user.role_name || (user.role_id === 1 ? 'Admin' : (user.role_id === 2 ? 'Manager' : (user.role_id === 4 ? 'StockClerk' : 'Cashier')));

        const allSales = window.GrocerIQ_DB ? (window.GrocerIQ_DB.getTable('sales_transactions') || []) : [];
        const userSales = allSales.filter(s => Number(s.cashier_id) === Number(user.id));
        const totalRev = userSales.reduce((acc, s) => acc + (parseFloat(s.total_amount) || 0), 0);
        const fmtMoney = (v) => '₹' + new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);

        const html = `
            <div style="padding: 4px;">
                <div style="display:flex;align-items:center;gap:14px;padding:14px;background:rgba(0,0,0,0.22);border:1px solid var(--color-border);border-radius:8px;margin-bottom:16px;">
                    <div style="width:52px;height:52px;border-radius:12px;background:var(--gradient-primary);color:#0a0e27;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.2rem;">
                        ${initials}
                    </div>
                    <div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <strong style="font-size:1.1rem;">${name}</strong>
                            <span class="badge badge-info">${role}</span>
                        </div>
                        <div style="font-size:0.82rem;color:var(--color-text-secondary);font-family:var(--font-family-mono);">@${user.username} &bull; ${user.email || 'No email'}</div>
                        ${user.phone || user.department ? `<div style="font-size:0.76rem;color:var(--color-text-muted);margin-top:2px;">${user.department || ''} ${user.phone ? '• ' + user.phone : ''}</div>` : ''}
                    </div>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
                    <div style="background:rgba(0,212,170,0.08);border:1px solid rgba(0,212,170,0.25);border-radius:8px;padding:12px;">
                        <div style="font-size:0.72rem;text-transform:uppercase;color:var(--color-text-secondary);">Bills Processed</div>
                        <div style="font-size:1.3rem;font-weight:700;color:var(--color-primary);font-family:var(--font-family-mono);">${new Intl.NumberFormat('en-IN').format(userSales.length)}</div>
                    </div>
                    <div style="background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.25);border-radius:8px;padding:12px;">
                        <div style="font-size:0.72rem;text-transform:uppercase;color:var(--color-text-secondary);">Total Revenue Handled</div>
                        <div style="font-size:1.3rem;font-weight:700;color:#38bdf8;font-family:var(--font-family-mono);">${fmtMoney(totalRev)}</div>
                    </div>
                </div>

                <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button class="btn btn-secondary" onclick="App.hideModal()">Close</button>
                </div>
            </div>
        `;
        window.App.showModal(`Staff Profile — ${name}`, html);
    },

    destroy: function() {
        // Cleanup if needed
    }
};
