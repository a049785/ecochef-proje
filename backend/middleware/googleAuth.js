/**
 * EcoChef - Middleware de Autenticação Google OAuth (ID Token)
 * Valida o ID Token do Google e anexa o utilizador ao request
 * Sincroniza com a BD (cria utilizador se for primeiro acesso)
 */
const { OAuth2Client } = require('google-auth-library');
const db = require('../config/db');

// Cliente OAuth do Google para verificação de ID Tokens
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/**
 * Extrai o ID Token do header Authorization: Bearer <token>
 */
function extractToken(authHeader) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    return authHeader.slice(7).trim();
}

/**
 * Verifica o ID Token com o Google e obtém o payload
 * @returns {Promise<Object>} Payload do token (sub, email, name, picture, etc.)
 */
async function verifyGoogleIdToken(idToken) {
    const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();

    if (!payload) {
        throw new Error('Token inválido: payload vazio');
    }

    // Verificar se o email está verificado
    if (!payload.email_verified) {
        throw new Error('Email não verificado no Google');
    }

    return {
        sub: payload.sub,           // ID único do utilizador no Google
        email: payload.email,
        name: payload.name,
        picture: payload.picture,
        locale: payload.locale,
    };
}

/**
 * Sincroniza utilizador com a BD:
 * - Procura por (ProvedorOAuth='Google', IdExterno=sub)
 * - Se não existe, cria novo utilizador com NivelAcesso='Utilizador', Estado='Ativo'
 * - Se existe mas Estado='Suspenso', lança erro
 * - Atualiza nome/foto se mudaram
 * @returns {Promise<Object>} Dados do utilizador da BD
 */
async function syncUserWithDb(googleProfile) {
    const { sub, email, name, picture } = googleProfile;

    // Procurar utilizador existente
    let user = await db.queryOne(
        `SELECT IdUtilizador, Nome, Email, FotografiaUrl, ProvedorOAuth, IdExterno, NivelAcesso, Estado
         FROM dbo.Utilizador
         WHERE ProvedorOAuth = 'Google' AND IdExterno = @sub`,
        { sub }
    );

    if (user) {
        // Utilizador existe - verificar estado
        if (user.Estado === 'Suspenso') {
            throw new Error('Conta suspensa. Contacte o administrador.');
        }

        // Atualizar nome/foto se mudaram
        if (user.Nome !== name || user.FotografiaUrl !== picture) {
            await db.execute(
                `UPDATE dbo.Utilizador SET Nome = @name, FotografiaUrl = @picture WHERE IdUtilizador = @id`,
                { name, picture, id: user.IdUtilizador }
            );
            user.Nome = name;
            user.FotografiaUrl = picture;
        }
    } else {
        // Primeiro acesso - criar utilizador
        const result = await db.query(
            `INSERT INTO dbo.Utilizador (Nome, Email, FotografiaUrl, ProvedorOAuth, IdExterno, NivelAcesso, Estado, DataRegisto)
             OUTPUT INSERTED.IdUtilizador, INSERTED.Nome, INSERTED.Email, INSERTED.FotografiaUrl,
                    INSERTED.ProvedorOAuth, INSERTED.IdExterno, INSERTED.NivelAcesso, INSERTED.Estado
             VALUES (@name, @email, @picture, 'Google', @sub, 'Utilizador', 'Ativo', GETDATE())`,
            { name, email, picture, sub }
        );
        user = result.recordset[0];
    }

    return {
        id: user.IdUtilizador,
        nome: user.Nome,
        email: user.Email,
        foto: user.FotografiaUrl,
        provedorOAuth: user.ProvedorOAuth,
        idExterno: user.IdExterno,
        nivelAcesso: user.NivelAcesso,
        estado: user.Estado,
    };
}

/**
 * Middleware principal: valida token e anexa req.user
 */
async function googleAuthMiddleware(req, res, next) {
    // Rotas públicas que não precisam de autenticação
    const publicPaths = [
        '/api/auth/verify',  // Endpoint de verificação de token
        '/api/health',       // Health check
        '/api/ingredientes', // Catálogo público (opcional)
        '/api/alergias',
        '/api/dietas',
    ];

    // Permitir rotas públicas sem autenticação
    if (publicPaths.some(p => req.path.startsWith(p)) && req.method === 'GET') {
        return next();
    }

    const idToken = extractToken(req.headers.authorization);

    if (!idToken) {
        return res.status(401).json({ error: 'Token de autenticação em falta' });
    }

    try {
        // Verificar token com Google
        const googleProfile = await verifyGoogleIdToken(idToken);

        // Sincronizar com BD
        const user = await syncUserWithDb(googleProfile);

        // Anexar ao request
        req.user = user;
        req.idToken = idToken;

        next();
    } catch (err) {
        console.error('[Auth] Erro de autenticação:', err.message);
        return res.status(401).json({ error: err.message || 'Token inválido ou expirado' });
    }
}

/**
 * Middleware para verificar se é administrador
 */
function requireAdmin(req, res, next) {
    if (!req.user || req.user.nivelAcesso !== 'Administrador') {
        return res.status(403).json({ error: 'Acesso restrito a administradores' });
    }
    next();
}

module.exports = {
    googleAuthMiddleware,
    requireAdmin,
    verifyGoogleIdToken,
    syncUserWithDb,
};