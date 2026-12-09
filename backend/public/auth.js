/**
 * EcoChef - Autenticação Google OAuth (Frontend)
 * Usa Google Identity Services (GIS) para login client-side
 * Envia ID Token no header Authorization: Bearer <token>
 */

const Auth = (function () {
    'use strict';

    let currentUser = null;
    let idToken = null;
    let isInitialized = false;
    let resolvedClientId = null;

    const API_BASE = '/api';

    function getElements() {
        return {
            googleSigninBtn: document.getElementById('google-signin-btn'),
            loginScreen: document.getElementById('login-screen'),
            mainNav: document.getElementById('main-nav'),
            userInfo: document.getElementById('user-info'),
            loginError: document.getElementById('login-error'),
            adminNavBtn: document.getElementById('admin-nav-btn'),
        };
    }

    async function getGoogleClientId() {
        if (resolvedClientId) return resolvedClientId;

        try {
            const res = await fetch(`${API_BASE}/config`);
            if (res.ok) {
                const data = await res.json();
                if (data.googleClientId) {
                    resolvedClientId = data.googleClientId.trim();
                    const meta = document.querySelector('meta[name="google-client-id"]');
                    if (meta) meta.content = resolvedClientId;
                    return resolvedClientId;
                }
            }
        } catch (err) {
            console.warn('Não foi possível obter /api/config, a usar meta tag:', err);
        }

        const meta = document.querySelector('meta[name="google-client-id"]');
        const fallback = meta ? meta.content.trim() : '';
        if (!fallback || fallback === 'SEU_GOOGLE_CLIENT_ID_AQUI' || fallback === 'YOUR_GOOGLE_CLIENT_ID') {
            return null;
        }
        resolvedClientId = fallback;
        return resolvedClientId;
    }

    async function init() {
        if (isInitialized) return;

        const GOOGLE_CLIENT_ID = await getGoogleClientId();
        if (!GOOGLE_CLIENT_ID) {
            showLoginError('Google Client ID não configurado no servidor ou no HTML.');
            return;
        }

        if (typeof google === 'undefined' || !google.accounts || !google.accounts.id) {
            setTimeout(init, 100);
            return;
        }

        const elements = getElements();

        google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: true,
        });

        if (elements.googleSigninBtn) {
            elements.googleSigninBtn.innerHTML = '';
            google.accounts.id.renderButton(elements.googleSigninBtn, {
                theme: 'outline',
                size: 'large',
                width: '100%',
                text: 'continue_with',
                shape: 'rectangular',
                logo_alignment: 'left',
            });
        }

        const savedToken = localStorage.getItem('ecochef_id_token');
        if (savedToken) {
            idToken = savedToken;
            validateTokenAndRestoreSession(savedToken);
        }

        isInitialized = true;
    }

    async function handleCredentialResponse(response) {
        idToken = response.credential;
        localStorage.setItem('ecochef_id_token', idToken);

        try {
            const userData = await verifyTokenWithBackend(idToken);
            onLoginSuccess(userData);
        } catch (err) {
            console.error('Erro ao validar token:', err);
            showLoginError('Falha na autenticação. Tente novamente.');
            logout();
        }
    }

    async function verifyTokenWithBackend(token) {
        const res = await fetch(`${API_BASE}/auth/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: token }),
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || 'Token inválido');
        }

        const data = await res.json();
        return data.user;
    }

    async function validateTokenAndRestoreSession(token) {
        try {
            const userData = await verifyTokenWithBackend(token);
            onLoginSuccess(userData);
        } catch (err) {
            localStorage.removeItem('ecochef_id_token');
            idToken = null;
        }
    }

    function onLoginSuccess(userData) {
        currentUser = userData;
        const elements = getElements();

        if (elements.loginScreen) {
            elements.loginScreen.classList.add('hidden');
            elements.loginScreen.classList.remove('active-screen');
        }
        if (elements.mainNav) elements.mainNav.style.display = 'flex';
        if (elements.userInfo) {
            elements.userInfo.style.display = 'flex';
            elements.userInfo.innerHTML = `
                <img src="${userData.foto || 'https://via.placeholder.com/32'}" alt="${userData.nome}" class="user-avatar">
                <span>${userData.nome}</span>
            `;
        }

        if (elements.adminNavBtn && userData.nivelAcesso === 'Administrador') {
            elements.adminNavBtn.style.display = 'inline-block';
        }

        if (typeof showScreen === 'function') {
            showScreen('dashboard-screen');
        } else if (typeof loadDashboard === 'function') {
            loadDashboard();
        }
    }

    function logout() {
        if (idToken && typeof google !== 'undefined' && google.accounts?.id) {
            google.accounts.id.disableAutoSelect();
        }

        currentUser = null;
        idToken = null;
        localStorage.removeItem('ecochef_id_token');

        const elements = getElements();
        if (elements.mainNav) elements.mainNav.style.display = 'none';
        if (elements.userInfo) {
            elements.userInfo.style.display = 'none';
            elements.userInfo.innerHTML = '';
        }
        if (elements.adminNavBtn) elements.adminNavBtn.style.display = 'none';
        if (elements.loginScreen) {
            elements.loginScreen.classList.remove('hidden');
            elements.loginScreen.classList.add('active-screen');
        }
        hideLoginError();

        if (typeof showScreen === 'function') {
            showScreen('login-screen');
        }
    }

    function getAuthHeaders() {
        return idToken ? { Authorization: `Bearer ${idToken}` } : {};
    }

    async function apiFetch(url, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
            ...options.headers,
        };

        const res = await fetch(`${API_BASE}${url}`, { ...options, headers });

        if (res.status === 401) {
            logout();
            throw new Error('Sessão expirada. Faça login novamente.');
        }

        return res;
    }

    function showLoginError(message) {
        const { loginError } = getElements();
        if (loginError) {
            loginError.textContent = message;
            loginError.style.display = 'block';
        }
    }

    function hideLoginError() {
        const { loginError } = getElements();
        if (loginError) {
            loginError.style.display = 'none';
        }
    }

    return {
        init,
        logout,
        getAuthHeaders,
        apiFetch,
        getCurrentUser: () => currentUser,
        isAuthenticated: () => !!currentUser,
        isAdmin: () => currentUser?.nivelAcesso === 'Administrador',
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    Auth.init();
});

window.Auth = Auth;