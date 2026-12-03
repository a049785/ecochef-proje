/**
 * EcoChef - Rotas da Despensa Virtual
 * GET/POST/PUT/DELETE /api/despensa
 * Protegido por autenticação - só acede à própria despensa
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

/**
 * GET /api/despensa
 * Lista itens da despensa do utilizador autenticado
 * Ordenado por data de validade (mais próximos primeiro)
 */
router.get('/despensa', async (req, res) => {
    try {
        const userId = req.user.id;

        const items = await db.queryAll(
            `SELECT di.IdItem, di.IdIngrediente, i.Nome AS NomeIngrediente, i.Categoria,
                    di.Quantidade, di.Unidade, di.DataValidade, di.DataAdicao
             FROM dbo.Despensa_Item di
             JOIN dbo.Ingrediente i ON i.IdIngrediente = di.IdIngrediente
             WHERE di.IdUtilizador = @userId
             ORDER BY
                CASE WHEN di.DataValidade IS NULL THEN 1 ELSE 0 END,
                di.DataValidade ASC`,
            { userId }
        );

        res.json(items);
    } catch (err) {
        console.error('[Despensa] Erro em GET /despensa:', err);
        res.status(500).json({ error: 'Erro ao obter despensa' });
    }
});

/**
 * POST /api/despensa
 * Adiciona item à despensa
 * Body: { idIngrediente, quantidade, unidade, dataValidade? }
 * Regras: quantidade > 0; se ingrediente já existe, soma quantidade
 */
router.post('/despensa', async (req, res) => {
    try {
        const userId = req.user.id;
        const { idIngrediente, quantidade, unidade, dataValidade } = req.body;

        // Validações
        if (!idIngrediente || !quantidade || !unidade) {
            return res.status(400).json({ error: 'idIngrediente, quantidade e unidade são obrigatórios' });
        }
        if (quantidade <= 0) {
            return res.status(400).json({ error: 'Quantidade deve ser superior a zero' });
        }

        const idIng = parseInt(idIngrediente);
        const qtd = parseFloat(quantidade);

        // Verificar se ingrediente existe e está ativo
        const ingredient = await db.queryOne(
            `SELECT IdIngrediente, Nome, UnidadePadrao FROM dbo.Ingrediente WHERE IdIngrediente = @id AND Ativo = 1`,
            { id: idIng }
        );
        if (!ingredient) {
            return res.status(404).json({ error: 'Ingrediente não encontrado ou inativo' });
        }

        // Verificar se já existe na despensa
        const existing = await db.queryOne(
            `SELECT IdItem, Quantidade FROM dbo.Despensa_Item
             WHERE IdUtilizador = @userId AND IdIngrediente = @idIng`,
            { userId, idIng }
        );

        if (existing) {
            // Somar quantidade ao item existente
            const newQty = parseFloat(existing.Quantidade) + qtd;
            await db.execute(
                `UPDATE dbo.Despensa_Item SET Quantidade = @qty, DataAdicao = GETDATE()
                 WHERE IdItem = @idItem`,
                { qty: newQty, idItem: existing.IdItem }
            );
            return res.json({ message: 'Quantidade atualizada', idItem: existing.IdItem, quantidade: newQty });
        }

        // Inserir novo item
        const result = await db.query(
            `INSERT INTO dbo.Despensa_Item (IdUtilizador, IdIngrediente, Quantidade, Unidade, DataValidade, DataAdicao)
             OUTPUT INSERTED.IdItem
             VALUES (@userId, @idIng, @qtd, @unidade, @dataValidade, GETDATE())`,
            { userId, idIng, qtd, unidade, dataValidade: dataValidade || null }
        );

        res.status(201).json({
            message: 'Item adicionado à despensa',
            idItem: result.recordset[0].IdItem,
        });
    } catch (err) {
        console.error('[Despensa] Erro em POST /despensa:', err);
        res.status(500).json({ error: 'Erro ao adicionar item' });
    }
});

/**
 * PUT /api/despensa/:id
 * Atualiza item da despensa (quantidade, unidade, validade)
 */
router.put('/despensa/:id', async (req, res) => {
    try {
        const userId = req.user.id;
        const idItem = parseInt(req.params.id);
        const { quantidade, unidade, dataValidade } = req.body;

        if (isNaN(idItem)) return res.status(400).json({ error: 'ID inválido' });

        // Verificar se item pertence ao utilizador
        const item = await db.queryOne(
            `SELECT IdItem FROM dbo.Despensa_Item WHERE IdItem = @idItem AND IdUtilizador = @userId`,
            { idItem, userId }
        );
        if (!item) return res.status(404).json({ error: 'Item não encontrado' });

        // Validações
        if (quantidade !== undefined && quantidade <= 0) {
            return res.status(400).json({ error: 'Quantidade deve ser superior a zero' });
        }

        // Construir update dinâmico
        const updates = [];
        const params = { idItem };

        if (quantidade !== undefined) {
            updates.push('Quantidade = @quantidade');
            params.quantidade = parseFloat(quantidade);
        }
        if (unidade !== undefined) {
            updates.push('Unidade = @unidade');
            params.unidade = unidade;
        }
        if (dataValidade !== undefined) {
            updates.push('DataValidade = @dataValidade');
            params.dataValidade = dataValidade || null;
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'Nenhum campo para atualizar' });
        }

        await db.execute(
            `UPDATE dbo.Despensa_Item SET ${updates.join(', ')} WHERE IdItem = @idItem`,
            params
        );

        res.json({ message: 'Item atualizado' });
    } catch (err) {
        console.error('[Despensa] Erro em PUT /despensa/:id:', err);
        res.status(500).json({ error: 'Erro ao atualizar item' });
    }
});

/**
 * DELETE /api/despensa/:id
 * Remove item da despensa
 */
router.delete('/despensa/:id', async (req, res) => {
    try {
        const userId = req.user.id;
        const idItem = parseInt(req.params.id);

        if (isNaN(idItem)) return res.status(400).json({ error: 'ID inválido' });

        const result = await db.execute(
            `DELETE FROM dbo.Despensa_Item WHERE IdItem = @idItem AND IdUtilizador = @userId`,
            { idItem, userId }
        );

        if (result === 0) {
            return res.status(404).json({ error: 'Item não encontrado' });
        }

        res.json({ message: 'Item removido' });
    } catch (err) {
        console.error('[Despensa] Erro em DELETE /despensa/:id:', err);
        res.status(500).json({ error: 'Erro ao remover item' });
    }
});

module.exports = router;