/**
 * GrocerIQ - Personal User Profile Page
 * Displays exact personal sales stats, account details, password change,
 * and recent transactions/audit activity for the signed-in user.
 */

window.ProfilePage = {
    profileData: null,

    render: async function() {
        const container = document.getElementById('page-container');
        if (!container) return;
        container.innerHTML = `<div class="loading-state">Loading user profile &amp; performance stats...</div>`;

        try {
            this.profileData = await window.API.profile.get();
            this.renderView();
        } catch (err) {
            container.innerHTML = `<div class="error-message">Failed to load profile: ${err.message}</div>`;
        }
    },

    renderView: function() {
        const container = document.getElementById('page-container');
        if (!container || !this.profileData) return;

        const { user, stats, recent_sales, recent_logs } = this.profileData;
        const fullName = user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
        const initials = fullName.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase() || 'U';
        const role = user.role_name || (user.role_id === 1 ? 'Admin' : (user.role_id === 2 ? 'Manager' : (user.role_id === 4 ? 'StockClerk' : 'Cashier')));

        const formatMoney = (val) => '₹' + new Intl.NumberFormat('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(Number(val) || 0);

        const formatDate = (dStr) => {
            if (!dStr) return '—';
            const norm = String(dStr).replace(' ', 'T');
            return new Date(norm).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
        };

        container.innerHTML = `
            <div class="page-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:12px;">
                <div>
                    <h2 style="margin:0;">My Profile &amp; Activity</h2>
                    <span style="font-size:0.85rem;color:var(--color-text-secondary);">Personal operator credentials, exact POS statistics &amp; security settings</span>
                </div>
                <button class="btn btn-secondary" onclick="window.ProfilePage.render()">↻ Refresh Stats</button>
            </div>

            <!-- Profile Identity Hero Card -->
            <div class="card" style="padding:24px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:20px;border-left:4px solid var(--color-primary);">
                <div style="display:flex;align-items:center;gap:18px;">
                    <div style="width:68px;height:68px;border-radius:16px;background:var(--gradient-primary);color:#0a0e27;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.6rem;box-shadow:0 6px 20px rgba(0,212,170,0.3);">
                        ${initials}
                    </div>
                    <div>
                        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                            <h3 style="margin:0;font-size:1.35rem;">${fullName}</h3>
                            <span class="badge badge-info">${role}</span>
                            <span class="badge badge-success">● Active</span>
                        </div>
                        <div style="font-size:0.85rem;color:var(--color-text-secondary);margin-top:4px;font-family:var(--font-family-mono);">
                            @${user.username} &bull; ${user.email || 'No email set'}${user.phone ? ' &bull; ' + user.phone : ''}
                        </div>
                        <div style="font-size:0.75rem;color:var(--color-text-muted);margin-top:4px;">
                            Account ID: #${user.id} &bull; Department: ${user.department || (role === 'Admin' ? 'Store Administration' : 'Retail Operations')} &bull; Joined: ${formatDate(user.created_at)}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Exact Personal Performance Stats -->
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:15px;margin-bottom:20px;">
                <div class="card" style="padding:16px;">
                    <div style="font-size:0.75rem;text-transform:uppercase;color:var(--color-text-secondary);font-weight:600;">Today's POS Sales</div>
                    <div style="font-size:1.45rem;font-weight:700;color:var(--color-primary);margin-top:4px;font-family:var(--font-family-mono);">${formatMoney(stats.today_revenue)}</div>
                    <div style="font-size:0.78rem;color:var(--color-text-muted);margin-top:2px;">${stats.today_transactions} bills checked out today</div>
                </div>
                <div class="card" style="padding:16px;">
                    <div style="font-size:0.75rem;text-transform:uppercase;color:var(--color-text-secondary);font-weight:600;">Total Revenue Handled</div>
                    <div style="font-size:1.45rem;font-weight:700;color:#38bdf8;margin-top:4px;font-family:var(--font-family-mono);">${formatMoney(stats.total_revenue)}</div>
                    <div style="font-size:0.78rem;color:var(--color-text-muted);margin-top:2px;">Cumulative till date</div>
                </div>
                <div class="card" style="padding:16px;">
                    <div style="font-size:0.75rem;text-transform:uppercase;color:var(--color-text-secondary);font-weight:600;">Transactions Processed</div>
                    <div style="font-size:1.45rem;font-weight:700;color:var(--color-text-primary);margin-top:4px;font-family:var(--font-family-mono);">${new Intl.NumberFormat('en-IN').format(stats.total_transactions)}</div>
                    <div style="font-size:0.78rem;color:var(--color-text-muted);margin-top:2px;">Verified receipts issued</div>
                </div>
                <div class="card" style="padding:16px;">
                    <div style="font-size:0.75rem;text-transform:uppercase;color:var(--color-text-secondary);font-weight:600;">System Audit Events</div>
                    <div style="font-size:1.45rem;font-weight:700;color:#a78bfa;margin-top:4px;font-family:var(--font-family-mono);">${stats.actions_logged}</div>
                    <div style="font-size:0.78rem;color:var(--color-text-muted);margin-top:2px;">Recorded operator actions</div>
                </div>
            </div>

            <!-- Two-Column Section: Edit Profile & Security | Recent Transactions -->
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:20px;margin-bottom:20px;">
                <!-- Profile Update Form -->
                <div class="card" style="padding:20px;">
                    <h3 style="margin:0 0 15px 0;font-size:1.05rem;">Account Details &amp; Password</h3>
                    <form id="profile-update-form">
                        <div class="form-group" style="margin-bottom:12px;">
                            <label style="display:block;margin-bottom:4px;font-size:0.82rem;">Full Name *</label>
                            <input type="text" id="prof-fullname" class="form-control" value="${fullName}" required>
                        </div>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
                            <div class="form-group" style="margin-bottom:0;">
                                <label style="display:block;margin-bottom:4px;font-size:0.82rem;">Work Email</label>
                                <input type="email" id="prof-email" class="form-control" value="${user.email || ''}">
                            </div>
                            <div class="form-group" style="margin-bottom:0;">
                                <label style="display:block;margin-bottom:4px;font-size:0.82rem;">Phone Number</label>
                                <input type="text" id="prof-phone" class="form-control" value="${user.phone || ''}" placeholder="+91 98XXXXXXXX">
                            </div>
                        </div>
                        <div class="form-group" style="margin-bottom:14px;">
                            <label style="display:block;margin-bottom:4px;font-size:0.82rem;">Department / Counter</label>
                            <input type="text" id="prof-dept" class="form-control" value="${user.department || ''}" placeholder="e.g. POS Counter 02">
                        </div>

                        <hr style="border:none;border-top:1px solid var(--color-border);margin:14px 0;">
                        <div style="font-size:0.8rem;font-weight:600;color:var(--color-primary);margin-bottom:10px;">Change Password (Optional)</div>

                        <div class="form-group" style="margin-bottom:10px;">
                            <label style="display:block;margin-bottom:4px;font-size:0.82rem;">Current Password</label>
                            <input type="password" id="prof-cur-pass" class="form-control" placeholder="Required only if changing password" autocomplete="current-password">
                        </div>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;">
                            <div class="form-group" style="margin-bottom:0;">
                                <label style="display:block;margin-bottom:4px;font-size:0.82rem;">New Password</label>
                                <input type="password" id="prof-new-pass" class="form-control" placeholder="Min 4 chars" autocomplete="new-password">
                            </div>
                            <div class="form-group" style="margin-bottom:0;">
                                <label style="display:block;margin-bottom:4px;font-size:0.82rem;">Confirm New</label>
                                <input type="password" id="prof-conf-pass" class="form-control" placeholder="Repeat new" autocomplete="new-password">
                            </div>
                        </div>

                        <button type="submit" class="btn btn-primary btn-block">Save Profile Changes</button>
                    </form>
                </div>

                <!-- Recent Operator Activity -->
                <div class="card" style="padding:20px;">
                    <h3 style="margin:0 0 15px 0;font-size:1.05rem;">Recent Bills Handled</h3>
                    ${recent_sales && recent_sales.length > 0 ? `
                        <div style="overflow-x:auto;max-height:360px;overflow-y:auto;">
                            <table class="data-table" style="font-size:0.84rem;">
                                <thead>
                                    <tr>
                                        <th>Receipt #</th>
                                        <th>Date &amp; Time</th>
                                        <th>Method</th>
                                        <th style="text-align:right;">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${recent_sales.map(s => `
                                        <tr>
                                            <td><strong style="font-family:var(--font-family-mono);color:var(--color-primary);">${s.receipt_number || '#' + s.id}</strong></td>
                                            <td style="font-size:0.78rem;color:var(--color-text-secondary);">${formatDate(s.transaction_date)}</td>
                                            <td><span class="badge badge-info">${s.payment_method || 'Cash'}</span></td>
                                            <td style="text-align:right;font-weight:600;font-family:var(--font-family-mono);">${formatMoney(s.total_amount)}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    ` : `
                        <div class="empty-state" style="padding:30px;text-align:center;">
                            No POS bills processed by this account yet.
                        </div>
                    `}
                </div>
            </div>

            <!-- Personal Audit Log -->
            <div class="card" style="padding:20px;">
                <h3 style="margin:0 0 12px 0;font-size:1.05rem;">Recent Operator Security &amp; Audit Trail</h3>
                ${recent_logs && recent_logs.length > 0 ? `
                    <table class="data-table" style="font-size:0.84rem;">
                        <thead>
                            <tr>
                                <th>Action</th>
                                <th>Details</th>
                                <th>Timestamp</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${recent_logs.map(l => `
                                <tr>
                                    <td><span class="badge badge-secondary" style="font-family:var(--font-family-mono);">${l.action}</span></td>
                                    <td>${l.details || '—'}</td>
                                    <td style="font-size:0.78rem;color:var(--color-text-secondary);">${formatDate(l.created_at)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                ` : '<div class="empty-state">No audit logs recorded for this user yet.</div>'}
            </div>
        `;

        this.attachEvents();
    },

    attachEvents: function() {
        const form = document.getElementById('profile-update-form');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fullName = document.getElementById('prof-fullname').value.trim();
            const email = document.getElementById('prof-email').value.trim();
            const phone = document.getElementById('prof-phone').value.trim();
            const dept = document.getElementById('prof-dept').value.trim();
            const curPass = document.getElementById('prof-cur-pass').value;
            const newPass = document.getElementById('prof-new-pass').value;
            const confPass = document.getElementById('prof-conf-pass').value;

            if (newPass) {
                if (newPass.length < 4) {
                    window.App.toast('New password must be at least 4 characters.', 'error');
                    return;
                }
                if (newPass !== confPass) {
                    window.App.toast('New passwords do not match.', 'error');
                    return;
                }
                if (!curPass) {
                    window.App.toast('Please enter your current password to change it.', 'error');
                    return;
                }
            }

            const btn = form.querySelector('button[type="submit"]');
            if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

            try {
                const payload = { full_name: fullName, email, phone, department: dept };
                if (newPass) {
                    payload.current_password = curPass;
                    payload.new_password = newPass;
                }

                await window.API.profile.update(payload);
                if (window.App && window.App.updateUserInfo) {
                    window.App.updateUserInfo();
                }
                window.App.toast('Profile updated successfully!', 'success');
                await this.render();
            } catch (err) {
                window.App.toast('Update failed: ' + err.message, 'error');
                if (btn) { btn.disabled = false; btn.textContent = 'Save Profile Changes'; }
            }
        });
    },

    destroy: function() {}
};
