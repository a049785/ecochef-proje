/**
 * EcoChef - Autenticação Google OAuth (Frontend)
 * Usa Google Identity Services (GIS) para login client-side
 * Envia ID Token no header Authorization: Bearer <token>
 */

const Auth = (function() {
    'use strict';

    // Estado
    let currentUser = null;
    let idToken = null;
    let isInitialized = false;

    // Configuração
    const API_BASE = '/api';

    // Elementos DOM
    const elements = {
        googleSigninBtn: document.getElementById('google-signin-btn'),
        loginScreen: document.getElementById('login-screen'),
        mainNav: document.getElementById('main-nav'),
        userInfo: document.getElementById('user-info'),
        loginError: document.getElementById('login-error'),
        adminNavBtn: document.getElementById('admin-nav-btn'),
    };

    /**
     * Obtém Google Client ID do meta tag
     */
    function getGoogleClientId() {
        const meta = document.querySelector('meta[name="google-client-id"]');
        return meta ? meta.content : null;
    }

    /**
     * Inicializa o Google Sign-In
     */
    function init() {
        if (isInitialized) return;

        const GOOGLE_CLIENT_ID = getGoogleClientId();
        if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === 'YOUR_GOOGLE_CLIENT_ID') {
            console.warn('Google Client ID não configurado. Configure a meta tag "google-client-id" no HTML.');
            return;
        }

        // Aguardar Google Identity Services carregar
        if (typeof google === 'undefined' || !google.accounts) {
            setTimeout(init, 100);
            return;
        }

        // Inicializar GIS
        google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: true,
        });

        // Renderizar botão
        if (elements.googleSigninBtn) {
            google.accounts.id.renderButton(elements.googleSigninBtn, {
                theme: 'outline',
                size: 'large',
                width: '100%',
                text: 'continue_with',
                shape: 'rectangular',
                logo_alignment: 'left',
            });
        }

        // Verificar se já há token guardado (sessão anterior)
        const savedToken = localStorage.getItem('ecochef_id_token');
        if (savedToken) {
            idToken = savedToken;
            validateTokenAndRestoreSession(savedToken);
        }

        isInitialized = true;
    }

    /**
     * Callback quando o utilizador faz login com Google
     */
    async function handleCredentialResponse(response) {
        idToken = response.credential;
        localStorage.setItem('ecochef_id_token', idToken);

        try {
            // Validar token no backend e obter info do utilizador
            const userData = await verifyTokenWithBackend(idToken);
            onLoginSuccess(userData);
        } catch (err) {
            console.error('Erro ao validar token:', err);
            showLoginError('Falha na autenticação. Tente novamente.');
            logout();
        }
    }

    /**
     * Envia ID Token para o backend validar e fazer sync com BD
     */
    async function verifyTokenWithBackend(token) {
        const res = await fetch(`${API_BASE}/auth/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: token }),
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || 'Token inválido');
        }

        const data = await res.json();
        return data.user;
    }

    /**
     * Restaura sessão a partir de token guardado
     */
    async function validateTokenAndRestoreSession(token) {
        try {
            const userData = await verifyTokenWithBackend(token);
            onLoginSuccess(userData);
        } catch (err) {
            // Token expirado ou inválido - limpar
            localStorage.removeItem('ecochef_id_token');
            idToken = null;
        }
    }

    /**
     * Sucesso no login - atualizar UI
     */
    function onLoginSuccess(userData) {
        currentUser = userData;

        // Atualizar UI
        elements.loginScreen.classList.add('hidden');
        elements.mainNav.style.display = 'flex';
        elements.userInfo.style.display = 'flex';
        elements.userInfo.innerHTML = `
            <img src="${userData.foto || 'https://via.placeholder.com/32'}" alt="${userData.nome}" class="user-avatar">
            <span>${userData.nome}</span>
        `;

        // Mostrar botão Admin se for administrador
        if (userData.nivelAcesso === 'Administrador') {
            elements.adminNavBtn.style.display = 'inline-block';
        }

        // Carregar dashboard
        if (typeof loadDashboard === 'function') {
            loadDashboard();
        }
    }

    /**
     * Logout
     */
    function logout() {
        // Revogar token no Google (opcional)
        if (idToken && google.accounts) {
            google.accounts.id.disableAutoSelect();
        }

        // Limpar estado local
        currentUser = null;
        idToken = null;
        localStorage.removeItem('ecochef_id_token');

        // Reset UI
        elements.mainNav.style.display = 'none';
        elements.userInfo.style.display = 'none';
        elements.userInfo.innerHTML = '';
        elements.adminNavBtn.style.display = 'none';
        elements.loginScreen.classList.remove('hidden');
        hideLoginError();

        // Voltar ao ecrã de login
        if (typeof showScreen === 'function') {
            showScreen('login-screen');
        }
    }

    /**
     * Obter headers de autenticação para requests à API
     */
    function getAuthHeaders() {
        return idToken ? { 'Authorization': `Bearer ${idToken}` } : {};
    }

    /**
     * Wrapper para fetch com auth automático
     */
    async function apiFetch(url, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
            ...options.headers,
        };

        const res = await fetch(`${API_BASE}${url}`, { ...options, headers });

        // Se 401, token pode ter expirado - tentar renovar
        if (res.status === 401) {
            // Limpar token inválido
            logout();
            throw new Error('Sessão expirada. Faça login novamente.');
        }

        return res;
    }

    /**
     * Mostrar erro de login
     */
    function showLoginError(message) {
        if (elements.loginError) {
            elements.loginError.textContent = message;
            elements.loginError.style.display = 'block';
        }
    }

    function hideLoginError() {
        if (elements.loginError) {
            elements.loginError.style.display = 'none';
        }
    }

    // API pública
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

// Inicializar quando DOM pronto
document.addEventListener('DOMContentLoaded', () => {
    Auth.init();
});

// Exportar para uso global
window.Auth = Auth;