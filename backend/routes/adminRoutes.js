/**
 * EcoChef - Rotas de Administração
 * GET /api/admin/metricas, GET /api/admin/utilizadores
 * Protegido por requireAdmin (apenas Administrador)
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAdmin } = require('../middleware/googleAuth');

// Todas as rotas admin requerem autenticação + perfil Administrador
router.use(requireAdmin);

/**
 * GET /api/admin/metricas
 * Métricas globais para o painel de admin
 */
router.get('/metricas', async (req, res) => {
    try {
        const [
            totalUsers,
            activeUsers,
            totalRecipes,
            approvedRecipes,
            pendingRecipes,
            totalPantryItems,
            totalIARequests,
            iaErrors,
            totalTokens
        ] = await Promise.all([
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Utilizador WHERE Estado = 'Ativo'`),
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Utilizador WHERE Estado = 'Ativo' AND NivelAcesso = 'Utilizador'`),
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Receita`),
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Receita WHERE EstadoModeracao = 'Aprovada'`),
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Receita WHERE EstadoModeracao = 'Pendente'`),
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Despensa_Item`),
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Historico_IA`),
            db.queryOne(`SELECT COUNT(*) AS total FROM dbo.Historico_IA WHERE Estado = 'Erro'`),
            db.queryOne(`SELECT SUM(TokensEntrada + TokensSaida) AS total FROM dbo.Historico_IA`),
        ]);

        // Últimos 7 dias de atividade IA
        const iaLast7Days = await db.queryAll(`
            SELECT CAST(DataPedido AS DATE) AS Dia,
                   COUNT(*) AS Pedidos,
                   SUM(TokensEntrada + TokensSaida) AS Tokens,
                   SUM(CASE WHEN Estado = 'Erro' THEN 1 ELSE 0 END) AS Erros
            FROM dbo.Historico_IA
            WHERE DataPedido >= DATEADD(day, -7, GETDATE())
            GROUP BY CAST(DataPedido AS DATE)
            ORDER BY Dia DESC
        `);

        // Alertas de validade (próximos 3 dias)
        const validityAlerts = await db.queryAll(`
            SELECT u.Nome AS Utilizador, i.Nome AS Ingrediente, d.DataValidade,
                   DATEDIFF(day, CAST(GETDATE() AS DATE), d.DataValidade) AS DiasRestantes
            FROM dbo.Despensa_Item d
            JOIN dbo.Utilizador u ON u.IdUtilizador = d.IdUtilizador
            JOIN dbo.Ingrediente i ON i.IdIngrediente = d.IdIngrediente
            WHERE d.DataValidade BETWEEN CAST(GETDATE()) AS DATE) AND DATEADD(day, 3, CAST(GETDATE() AS DATE))
            ORDER BY d.DataValidade
        `);

        res.json({
            utilizadores: {
                total: totalUsers?.total || 0,
                ativos: activeUsers?.total || 0,
                administradores: (totalUsers?.total || 0) - (activeUsers?.total || 0)
            },
            receitas: {
                total: totalRecipes?.total || 0,
                aprovadas: approvedRecipes?.total || 0,
                pendentes: pendingRecipes?.total || 0
            },
            despensa: {
                totalItens: totalPantryItems?.total || 0
            },
            ia: {
                totalPedidos: totalIARequests?.total || 0,
                erros: iaErrors?.total || 0,
                tokensTotais: totalTokens?.total || 0,
                ultimos7Dias: iaLast7Days
            },
            alertas: {
                validadeProxima: validityAlerts
            }
        });
    } catch (err) {
        console.error('[Admin] Erro em GET /metricas:', err);
        res.status(500).json({ error: 'Erro ao obter métricas' });
    }
});

/**
 * GET /api/admin/utilizadores
 * Lista todos os utilizadores com info básica
 */
router.get('/utilizadores', async (req, res) => {
    try {
        const users = await db.queryAll(`
            SELECT u.IdUtilizador, u.Nome, u.Email, u.FotografiaUrl,
                   u.ProvedorOAuth, u.IdExterno, u.NivelAcesso, u.Estado, u.DataRegisto,
                   (SELECT COUNT(*) FROM dbo.Despensa_Item di WHERE di.IdUtilizador = u.IdUtilizador) AS ItensDespensa,
                   (SELECT COUNT(*) FROM dbo.Receita r WHERE r.IdCriador = u.IdUtilizador) AS ReceitasCriadas,
                   (SELECT COUNT(*) FROM dbo.Historico_IA h WHERE h.IdUtilizador = u.IdUtilizador) AS PedidosIA
            FROM dbo.Utilizador u
            ORDER BY u.DataRegisto DESC
        `);
        res.json(users);
    } catch (err) {
        console.error('[Admin] Erro em GET /utilizadores:', err);
        res.status(500).json({ error: 'Erro ao obter utilizadores' });
    }
});

/**
 * PUT /api/admin/utilizadores/:id/estado
 * Altera estado do utilizador (Ativo <-> Suspenso)
 * Body: { estado: 'Ativo' | 'Suspenso' }
 */
router.put('/utilizadores/:id/estado', async (req, res) => {
    try {
        const idUtilizador = parseInt(req.params.id);
        const { estado } = req.body;

        if (isNaN(idUtilizador)) return res.status(400).json({ error: 'ID inválido' });
        if (!['Ativo', 'Suspenso'].includes(estado)) {
            return res.status(400).json({ error: 'Estado inválido. Use: Ativo ou Suspenso' });
        }

        // Não permitir suspender a si próprio
        if (idUtilizador === req.user.id) {
            return res.status(400).json({ error: 'Não pode alterar o seu próprio estado' });
        }

        const user = await db.queryOne(
            `SELECT IdUtilizador FROM dbo.Utilizador WHERE IdUtilizador = @id`,
            { id: idUtilizador }
        );
        if (!user) return res.status(404).json({ error: 'Utilizador não encontrado' });

        await db.execute(
            `UPDATE dbo.Utilizador SET Estado = @estado WHERE IdUtilizador = @id`,
            { estado, id: idUtilizador }
        );

        res.json({ message: `Estado alterado para ${estado}` });
    } catch (err) {
        console.error('[Admin] Erro em PUT /utilizadores/:id/estado:', err);
        res.status(500).json({ error: 'Erro ao alterar estado' });
    }
});

module.exports = router;