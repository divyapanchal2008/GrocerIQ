const Auth = {
    checkAuth() {
        const token = localStorage.getItem('token');
        const loginContainer = document.getElementById('login-container');
        const appContainer = document.getElementById('app-container');
        
        if (token) {
            if(loginContainer) loginContainer.style.display = 'none';
            if(appContainer) {
                appContainer.classList.remove('hidden');
                appContainer.style.display = '';
            }
            return true;
        } else {
            if(loginContainer) loginContainer.style.display = '';
            if(appContainer) {
                appContainer.classList.add('hidden');
                appContainer.style.display = 'none';
            }
            return false;
        }
    },

    switchTab(tab) {
        const loginPane = document.getElementById('login-pane');
        const regPane = document.getElementById('register-pane');
        const tabLogin = document.getElementById('tab-login');
        const tabReg = document.getElementById('tab-register');
        const loginErr = document.getElementById('login-error');
        const regErr = document.getElementById('register-error');
        const regSuccess = document.getElementById('register-success');
        if (loginErr) loginErr.classList.add('hidden');
        if (regErr) regErr.classList.add('hidden');
        if (regSuccess) regSuccess.classList.add('hidden');

        if (tab === 'register') {
            if (loginPane) loginPane.classList.add('hidden');
            if (regPane) regPane.classList.remove('hidden');
            if (tabLogin) tabLogin.classList.remove('active');
            if (tabReg) tabReg.classList.add('active');
        } else {
            if (loginPane) loginPane.classList.remove('hidden');
            if (regPane) regPane.classList.add('hidden');
            if (tabLogin) tabLogin.classList.add('active');
            if (tabReg) tabReg.classList.remove('active');
        }
    },

    togglePassword(inputId, btn) {
        const input = document.getElementById(inputId);
        if (!input) return;
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        if (btn) {
            btn.style.color = isPass ? 'var(--color-primary)' : '#64748b';
        }
    },

    async handleLogin(e) {
        if(e) e.preventDefault();
        const identifierInput = document.getElementById('username');
        const passwordInput = document.getElementById('password');
        const errorDiv = document.getElementById('login-error');
        const btn = document.querySelector('#login-form button[type="submit"]');
        
        const identifier = identifierInput ? identifierInput.value.trim() : '';
        const password = passwordInput ? passwordInput.value : '';

        if (!identifier || !password) {
            if(errorDiv) {
                errorDiv.textContent = 'Please enter username and password';
                errorDiv.classList.remove('hidden');
            }
            return;
        }

        try {
            if(errorDiv) errorDiv.classList.add('hidden');
            if(btn) { btn.disabled = true; const t = btn.querySelector('.btn-text'); if(t) t.textContent = 'Signing in...'; }
            
            const response = await window.API.auth.login(identifier, password);
            const token = response.access_token || response.token;
            if (token) {
                localStorage.setItem('token', token);
                if (response.refresh_token) localStorage.setItem('refresh_token', response.refresh_token);
                if (response.user) localStorage.setItem('user', JSON.stringify(response.user));
            }
            
            if(identifierInput) identifierInput.value = '';
            if(passwordInput) passwordInput.value = '';
            
            this.checkAuth();
            if (window.App && window.App.init) {
                window.App.init();
            }
        } catch (error) {
            if(errorDiv) {
                errorDiv.textContent = error.message || 'Login failed. Please try again.';
                errorDiv.classList.remove('hidden');
            }
        } finally {
            if(btn) { btn.disabled = false; const t = btn.querySelector('.btn-text'); if(t) t.textContent = 'Sign In'; }
        }
    },

    async handleRegister(e) {
        if(e) e.preventDefault();
        const fullNameInput = document.getElementById('reg-fullname');
        const usernameInput = document.getElementById('reg-username');
        const emailInput = document.getElementById('reg-email');
        const roleSelect = document.getElementById('reg-role');
        const passwordInput = document.getElementById('reg-password');
        const confirmInput = document.getElementById('reg-confirm-password');
        const errorDiv = document.getElementById('register-error');
        const successDiv = document.getElementById('register-success');
        const btn = document.querySelector('#register-form button[type="submit"]');

        const fullName = fullNameInput ? fullNameInput.value.trim() : '';
        const username = usernameInput ? usernameInput.value.trim() : '';
        const email = emailInput ? emailInput.value.trim() : '';
        const roleName = roleSelect ? roleSelect.value : 'Cashier';
        const password = passwordInput ? passwordInput.value : '';
        const confirmPassword = confirmInput ? confirmInput.value : '';

        if (!fullName || !username || !password) {
            if (errorDiv) {
                errorDiv.textContent = 'Please fill all required fields (*).';
                errorDiv.classList.remove('hidden');
            }
            return;
        }

        if (password.length < 4) {
            if (errorDiv) {
                errorDiv.textContent = 'Password must be at least 4 characters long.';
                errorDiv.classList.remove('hidden');
            }
            return;
        }

        if (password !== confirmPassword) {
            if (errorDiv) {
                errorDiv.textContent = 'Passwords do not match.';
                errorDiv.classList.remove('hidden');
            }
            return;
        }

        try {
            if (errorDiv) errorDiv.classList.add('hidden');
            if (btn) { btn.disabled = true; const t = btn.querySelector('.btn-text'); if (t) t.textContent = 'Creating user...'; }

            const res = await window.API.auth.register({
                full_name: fullName,
                username: username,
                email: email || `${username.toLowerCase()}@groceriq.in`,
                role_name: roleName,
                password: password
            });

            if (successDiv) {
                successDiv.textContent = `User ${username} created! Logging you in...`;
                successDiv.classList.remove('hidden');
            }

            const token = res.token || res.access_token;
            if (token) {
                localStorage.setItem('token', token);
                if (res.user) localStorage.setItem('user', JSON.stringify(res.user));
            }

            const regForm = document.getElementById('register-form');
            if (regForm) regForm.reset();

            setTimeout(() => {
                this.switchTab('login');
                this.checkAuth();
                if (window.App && window.App.init) {
                    window.App.init();
                }
            }, 400);

        } catch (err) {
            if (errorDiv) {
                errorDiv.textContent = err.message || 'Failed to create user.';
                errorDiv.classList.remove('hidden');
            }
        } finally {
            if (btn) { btn.disabled = false; const t = btn.querySelector('.btn-text'); if (t) t.textContent = 'Create User & Sign In'; }
        }
    },

    handleLogout() {
        localStorage.removeItem('token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        this.checkAuth();
    }
};

window.Auth = Auth;

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => Auth.handleLogin(e));
        }
        const regForm = document.getElementById('register-form');
        if (regForm) {
            regForm.addEventListener('submit', (e) => Auth.handleRegister(e));
        }
    });
}
