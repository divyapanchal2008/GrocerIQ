const App = {
    currentPage: null,

    init() {
        if (!window.Auth.checkAuth()) return;
        this.updateUserInfo();
        this.setupEventListeners();
        this.handleRoute();
    },

    updateUserInfo() {
        try {
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const user = JSON.parse(userStr);
                const nameEl = document.getElementById('current-user-name');
                if (nameEl) {
                    const roleBadge = user.role_name ? ` (${user.role_name})` : (user.role ? ` (${user.role})` : '');
                    nameEl.textContent = `${user.full_name || user.username}${roleBadge}`;
                }
                const avatarEl = document.querySelector('.user-avatar');
                if (avatarEl) {
                    const name = user.full_name || user.username || 'AD';
                    const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
                    avatarEl.textContent = initials || 'AD';
                }

                // Role-based sidebar visibility: hide Users & Staff management from non-Admins
                const isAdmin = user.role_name === 'Admin' || Number(user.role_id) === 1;
                const usersNavLink = document.querySelector('.nav-link[data-page="users"]');
                if (usersNavLink) {
                    usersNavLink.style.display = isAdmin ? '' : 'none';
                }
                if (!isAdmin && window.location.hash === '#users') {
                    window.location.hash = '#dashboard';
                }
            }
        } catch (_) {}
    },

    setupEventListeners() {
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                window.Auth.handleLogout();
            });
        }

        const resetBtn = document.getElementById('reset-db-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (confirm('Reset store data back to original 2-year production database? Any newly added sales, products, or changes will be cleared.')) {
                    if (window.GrocerIQ_DB) {
                        window.GrocerIQ_DB.resetToDefault();
                        App.toast('Database reset to original 2-year dataset!', 'success');
                        setTimeout(() => window.location.reload(), 400);
                    }
                }
            });
        }

        window.addEventListener('hashchange', () => this.handleRoute());

        document.querySelectorAll('.sidebar .nav-link').forEach(link => {
            link.addEventListener('click', () => {
                if(window.innerWidth < 768) {
                    const sidebar = document.querySelector('.sidebar');
                    if(sidebar) sidebar.classList.remove('open');
                }
            });
        });
    },

    handleRoute() {
        let hash = window.location.hash.substring(1) || 'dashboard';
        const page = hash.split('/')[0];
        
        document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
        const activeLink = document.querySelector(`.nav-link[href="#${page}"]`);
        if (activeLink) activeLink.classList.add('active');

        const breadcrumb = document.getElementById('breadcrumb');
        if (breadcrumb) {
            breadcrumb.textContent = page.charAt(0).toUpperCase() + page.slice(1);
        }

        this.loadPage(page);
    },

    async loadPage(page) {
        const container = document.getElementById('page-container');
        if (!container) return;

        if (this.currentPage && window[this.currentPage] && window[this.currentPage].destroy) {
            window[this.currentPage].destroy();
        }

        container.innerHTML = '<div class="loading-spinner">Loading...</div>';

        const pageName = page.charAt(0).toUpperCase() + page.slice(1) + 'Page';
        
        try {
            if (window[pageName] && window[pageName].render) {
                this.currentPage = pageName;
                await window[pageName].render();
            } else {
                container.innerHTML = '<div class="empty-state">Page not found or under construction.</div>';
            }
        } catch (error) {
            console.error('Error loading page:', error);
            container.innerHTML = '<div class="empty-state">Error loading page content.</div>';
            this.toast('Error loading page', 'error');
        }
    },

    toast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    showModal(title, content, extraClass = '') {
        const modalContainer = document.getElementById('modal-container');
        if (!modalContainer) return;
        
        // Support single-arg call: showModal(htmlContent)
        if (content === undefined) {
            content = title;
            title = '';
        }
        
        modalContainer.innerHTML = `
            <div class="modal-overlay" onclick="App.hideModal()"></div>
            <div class="modal-content card ${extraClass}">
                ${title ? `<div class="modal-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
                    <h3 style="margin:0;">${title}</h3>
                    <button class="btn btn-icon" onclick="App.hideModal()" style="background:none;border:none;font-size:1.4rem;cursor:pointer;color:var(--text-secondary,#aaa);">&times;</button>
                </div>` : ''}
                ${content}
            </div>
        `;
        modalContainer.classList.remove('hidden');
        modalContainer.style.display = 'flex';
    },

    hideModal() {
        const modalContainer = document.getElementById('modal-container');
        if (modalContainer) {
            modalContainer.classList.add('hidden');
            modalContainer.style.display = 'none';
            modalContainer.innerHTML = '';
        }
    },
    
    formatNumber(num) {
        return new Intl.NumberFormat('en-IN').format(num);
    },
    
    formatCurrency(num) {
        return '₹' + this.formatNumber(num);
    },
    
    formatDate(dateStr) {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    }
};

window.App = App;

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
