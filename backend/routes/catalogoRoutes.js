/**
 * EcoChef - Rotas de Catálogos (Ingredientes, Alergias, Dietas)
 * GET /api/ingredientes, /api/alergias, /api/dietas
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// ============================================
// INGREDIENTES
// ============================================

/**
 * GET /api/ingredientes
 * Lista ingredientes ativos (para selects no frontend)
 * Query params: ?search=&categoria=&ativo=true
 */
router.get('/ingredientes', async (req, res) => {
    try {
        const { search, categoria, ativo } = req.query;

        let whereClause = 'WHERE 1=1';
        const params = {};

        if (ativo !== undefined) {
            whereClause += ' AND Ativo = @ativo';
            params.ativo = ativo === 'true' ? 1 : 0;
        } else {
            whereClause += ' AND Ativo = 1'; // Por omissão só ativos
        }

        if (search) {
            whereClause += ' AND Nome LIKE @search';
            params.search = `%${search}%`;
        }

        if (categoria) {
            whereClause += ' AND Categoria = @categoria';
            params.categoria = categoria;
        }

        const ingredients = await db.queryAll(
            `SELECT IdIngrediente, Nome, Categoria, UnidadePadrao, CaloriasPor100
             FROM dbo.Ingrediente
             ${whereClause}
             ORDER BY Categoria, Nome`,
            params
        );

        res.json(ingredients);
    } catch (err) {
        console.error('[Catalogo] Erro em /ingredientes:', err);
        res.status(500).json({ error: 'Erro ao obter ingredientes' });
    }
});

/**
 * GET /api/ingredientes/:id
 * Detalhe de um ingrediente
 */
router.get('/ingredientes/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });

        const ingredient = await db.queryOne(
            `SELECT IdIngrediente, Nome, Categoria, UnidadePadrao, CaloriasPor100, Ativo
             FROM dbo.Ingrediente WHERE IdIngrediente = @id`,
            { id }
        );

        if (!ingredient) return res.status(404).json({ error: 'Ingrediente não encontrado' });

        // Buscar alergénios associados
        const alergenios = await db.queryAll(
            `SELECT a.IdAlergia, a.Nome, a.Descricao
             FROM dbo.Alergia a
             JOIN dbo.Ingrediente_Alergenio ia ON ia.IdAlergia = a.IdAlergia
             WHERE ia.IdIngrediente = @id`,
            { id }
        );

        res.json({ ...ingredient, alergenios });
    } catch (err) {
        console.error('[Catalogo] Erro em /ingredientes/:id:', err);
        res.status(500).json({ error: 'Erro ao obter ingrediente' });
    }
});

// ============================================
// ALERGIAS
// ============================================

/**
 * GET /api/alergias
 * Lista todas as alergias/intolerâncias
 */
router.get('/alergias', async (req, res) => {
    try {
        const allergies = await db.queryAll(
            `SELECT IdAlergia, Nome, Descricao FROM dbo.Alergia ORDER BY Nome`
        );
        res.json(allergies);
    } catch (err) {
        console.error('[Catalogo] Erro em /alergias:', err);
        res.status(500).json({ error: 'Erro ao obter alergias' });
    }
});

// ============================================
// DIETAS
// ============================================

/**
 * GET /api/dietas
 * Lista todos os tipos de dieta
 */
router.get('/dietas', async (req, res) => {
    try {
        const diets = await db.queryAll(
            `SELECT IdDieta, Nome, Descricao FROM dbo.Dieta ORDER BY Nome`
        );
        res.json(diets);
    } catch (err) {
        console.error('[Catalogo] Erro em /dietas:', err);
        res.status(500).json({ error: 'Erro ao obter dietas' });
    }
});

module.exports = router;