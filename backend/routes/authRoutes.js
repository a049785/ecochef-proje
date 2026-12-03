/**
 * EcoChef - Rotas de Autenticação (Google OAuth)
 * POST /api/auth/verify - Verifica ID Token do Google e devolve dados do utilizador
 */
const express = require('express');
const router = express.Router();
const { verifyGoogleIdToken, syncUserWithDb } = require('../middleware/googleAuth');

/**
 * POST /api/auth/verify
 * Recebe ID Token do frontend (Google Identity Services)
 * Valida com Google, sincroniza com BD, devolve dados do utilizador
 */
router.post('/verify', async (req, res) => {
    try {
        const { idToken } = req.body;

        if (!idToken) {
            return res.status(400).json({ error: 'idToken é obrigatório' });
        }

        // Verificar token com Google
        const googleProfile = await verifyGoogleIdToken(idToken);

        // Sincronizar com BD (cria se não existe)
        const user = await syncUserWithDb(googleProfile);

        // Devolver dados do utilizador (sem dados sensíveis)
        res.json({
            user: {
                id: user.id,
                nome: user.nome,
                email: user.email,
                foto: user.foto,
                nivelAcesso: user.nivelAcesso,
                estado: user.estado,
            },
        });
    } catch (err) {
        console.error('[Auth] Erro em /verify:', err.message);
        res.status(401).json({ error: err.message || 'Falha na autenticação' });
    }
});

/**
 * GET /api/auth/me
 * Devolve dados do utilizador autenticado (requer token válido via middleware)
 */
router.get('/me', (req, res) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Não autenticado' });
    }
    res.json({
        user: {
            id: req.user.id,
            nome: req.user.nome,
            email: req.user.email,
            foto: req.user.foto,
            nivelAcesso: req.user.nivelAcesso,
            estado: req.user.estado,
        },
    });
});

/**
 * POST /api/auth/logout
 * Logout (principalmente limpeza client-side, mas pode registar no log)
 */
router.post('/logout', (req, res) => {
    // O token é stateless (JWT do Google), logout é client-side
    // Aqui poderíamos adicionar a uma blocklist se usássemos tokens próprios
    res.json({ message: 'Logout realizado. Remova o token no cliente.' });
});

module.exports = router;