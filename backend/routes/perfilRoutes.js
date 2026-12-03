/**
 * EcoChef - Rotas de Perfil e Preferências
 * GET/PUT /api/perfil
 * GET/PUT /api/preferencias-ingredientes
 * Protegido por autenticação - só acede ao próprio perfil
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// ============================================
// PERFIL (Alergias, Dietas, Dados Pessoais)
// ============================================

/**
 * GET /api/perfil
 * Devolve perfil completo do utilizador: dados + alergias + dietas
 */
router.get('/perfil', async (req, res) => {
    try {
        const userId = req.user.id;

        // Dados base do utilizador
        const user = await db.queryOne(
            `SELECT IdUtilizador, Nome, Email, FotografiaUrl, NivelAcesso, Estado, DataRegisto
             FROM dbo.Utilizador WHERE IdUtilizador = @userId`,
            { userId }
        );

        // Alergias do utilizador
        const alergias = await db.queryAll(
            `SELECT a.IdAlergia, a.Nome, a.Descricao
             FROM dbo.Alergia a
             JOIN dbo.Utilizador_Alergia ua ON ua.IdAlergia = a.IdAlergia
             WHERE ua.IdUtilizador = @userId
             ORDER BY a.Nome`,
            { userId }
        );

        // Dietas do utilizador
        const dietas = await db.queryAll(
            `SELECT d.IdDieta, d.Nome, d.Descricao
             FROM dbo.Dieta d
             JOIN dbo.Utilizador_Dieta ud ON ud.IdDieta = d.IdDieta
             WHERE ud.IdUtilizador = @userId
             ORDER BY d.Nome`,
            { userId }
        );

        res.json({
            id: user.IdUtilizador,
            nome: user.Nome,
            email: user.Email,
            foto: user.FotografiaUrl,
            nivelAcesso: user.NivelAcesso,
            estado: user.Estado,
            dataRegisto: user.DataRegisto,
            alergias,
            dietas,
        });
    } catch (err) {
        console.error('[Perfil] Erro em GET /perfil:', err);
        res.status(500).json({ error: 'Erro ao obter perfil' });
    }
});

/**
 * PUT /api/perfil
 * Atualiza perfil: nome, foto, alergias (idsAlergias), dietas (idsDietas)
 * Body: { nome?, foto?, idsAlergias?: number[], idsDietas?: number[] }
 * Substitui completamente as listas de alergias/dietas
 */
router.put('/perfil', async (req, res) => {
    try {
        const userId = req.user.id;
        const { nome, foto, idsAlergias, idsDietas } = req.body;

        const pool = await db.getPool();
        const transaction = new (require('mssql')).Transaction(pool);

        try {
            await transaction.begin();

            const request = transaction.request();

            // Atualizar nome/foto se fornecidos
            if (nome !== undefined || foto !== undefined) {
                const updates = [];
                if (nome !== undefined) {
                    if (!nome || nome.trim().length === 0) {
                        throw new Error('Nome não pode ser vazio');
                    }
                    updates.push('Nome = @nome');
                    request.input('nome', nome.trim());
                }
                if (foto !== undefined) {
                    updates.push('FotografiaUrl = @foto');
                    request.input('foto', foto || null);
                }
                if (updates.length > 0) {
                    request.input('userId', userId);
                    await request.query(`UPDATE dbo.Utilizador SET ${updates.join(', ')} WHERE IdUtilizador = @userId`);
                }
            }

            // Atualizar alergias (substituir lista completa)
            if (idsAlergias !== undefined) {
                // Validar se IDs existem
                if (idsAlergias.length > 0) {
                    const placeholders = idsAlergias.map((_, i) => `@al${i}`).join(',');
                    const valid = await db.queryAll(
                        `SELECT IdAlergia FROM dbo.Alergia WHERE IdAlergia IN (${placeholders})`,
                        Object.fromEntries(idsAlergias.map((id, i) => [`al${i}`, id]))
                    );
                    if (valid.length !== idsAlergias.length) {
                        throw new Error('Uma ou mais alergias não existem');
                    }
                }

                // Apagar atuais
                await transaction.request()
                    .input('userId', userId)
                    .query('DELETE FROM dbo.Utilizador_Alergia WHERE IdUtilizador = @userId');

                // Inserir novas
                for (const idAlergia of idsAlergias) {
                    await transaction.request()
                        .input('userId', userId)
                        .input('idAlergia', idAlergia)
                        .query('INSERT INTO dbo.Utilizador_Alergia (IdUtilizador, IdAlergia) VALUES (@userId, @idAlergia)');
                }
            }

            // Atualizar dietas (substituir lista completa)
            if (idsDietas !== undefined) {
                if (idsDietas.length > 0) {
                    const placeholders = idsDietas.map((_, i) => `@dt${i}`).join(',');
                    const valid = await db.queryAll(
                        `SELECT IdDieta FROM dbo.Dieta WHERE IdDieta IN (${placeholders})`,
                        Object.fromEntries(idsDietas.map((id, i) => [`dt${i}`, id]))
                    );
                    if (valid.length !== idsDietas.length) {
                        throw new Error('Uma ou mais dietas não existem');
                    }
                }

                await transaction.request()
                    .input('userId', userId)
                    .query('DELETE FROM dbo.Utilizador_Dieta WHERE IdUtilizador = @userId');

                for (const idDieta of idsDietas) {
                    await transaction.request()
                        .input('userId', userId)
                        .input('idDieta', idDieta)
                        .query('INSERT INTO dbo.Utilizador_Dieta (IdUtilizador, IdDieta) VALUES (@userId, @idDieta)');
                }
            }

            await transaction.commit();
            res.json({ message: 'Perfil atualizado com sucesso' });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        console.error('[Perfil] Erro em PUT /perfil:', err);
        res.status(400).json({ error: err.message || 'Erro ao atualizar perfil' });
    }
});

// ============================================
// PREFERÊNCIAS DE INGREDIENTES (Lista Negra / Review)
// ============================================

/**
 * GET /api/preferencias-ingredientes
 * Lista preferências do utilizador (Rejeitado, Neutro, Preferido)
 */
router.get('/preferencias-ingredientes', async (req, res) => {
    try {
        const userId = req.user.id;

        const prefs = await db.queryAll(
            `SELECT pi.IdIngrediente, i.Nome AS NomeIngrediente, i.Categoria,
                    pi.Preferencia, pi.Motivo, pi.DataAtualizacao
             FROM dbo.Preferencia_Ingrediente pi
             JOIN dbo.Ingrediente i ON i.IdIngrediente = pi.IdIngrediente
             WHERE pi.IdUtilizador = @userId
             ORDER BY
                CASE pi.Preferencia WHEN 'Rejeitado' THEN 1 WHEN 'Preferido' THEN 2 ELSE 3 END,
                i.Nome`,
            { userId }
        );

        res.json(prefs);
    } catch (err) {
        console.error('[Preferencias] Erro em GET /preferencias-ingredientes:', err);
        res.status(500).json({ error: 'Erro ao obter preferências' });
    }
});

/**
 * PUT /api/preferencias-ingredientes
 * Adiciona/atualiza preferência de um ingrediente
 * Body: { idIngrediente, preferencia: 'Rejeitado'|'Neutro'|'Preferido', motivo? }
 * Upsert: se existe atualiza, se não insere
 */
router.put('/preferencias-ingredientes', async (req, res) => {
    try {
        const userId = req.user.id;
        const { idIngrediente, preferencia, motivo } = req.body;

        if (!idIngrediente || !preferencia) {
            return res.status(400).json({ error: 'idIngrediente e preferencia são obrigatórios' });
        }

        const validPrefs = ['Rejeitado', 'Neutro', 'Preferido'];
        if (!validPrefs.includes(preferencia)) {
            return res.status(400).json({ error: 'Preferência inválida. Use: Rejeitado, Neutro ou Preferido' });
        }

        const idIng = parseInt(idIngrediente);

        // Verificar se ingrediente existe
        const ingredient = await db.queryOne(
            `SELECT IdIngrediente FROM dbo.Ingrediente WHERE IdIngrediente = @id AND Ativo = 1`,
            { id: idIng }
        );
        if (!ingredient) {
            return res.status(404).json({ error: 'Ingrediente não encontrado ou inativo' });
        }

        // Upsert
        await db.execute(
            `MERGE dbo.Preferencia_Ingrediente AS target
             USING (SELECT @userId AS IdUtilizador, @idIng AS IdIngrediente) AS source
             ON target.IdUtilizador = source.IdUtilizador AND target.IdIngrediente = source.IdIngrediente
             WHEN MATCHED THEN
                 UPDATE SET Preferencia = @preferencia, Motivo = @motivo, DataAtualizacao = GETDATE()
             WHEN NOT MATCHED THEN
                 INSERT (IdUtilizador, IdIngrediente, Preferencia, Motivo, DataAtualizacao)
                 VALUES (@userId, @idIng, @preferencia, @motivo, GETDATE());`,
            { userId, idIng, preferencia, motivo: motivo || null }
        );

        res.json({ message: 'Preferência guardada' });
    } catch (err) {
        console.error('[Preferencias] Erro em PUT /preferencias-ingredientes:', err);
        res.status(500).json({ error: 'Erro ao guardar preferência' });
    }
});

/**
 * DELETE /api/preferencias-ingredientes/:idIngrediente
 * Remove preferência (volta a Neutro implícito)
 */
router.delete('/preferencias-ingredientes/:idIngrediente', async (req, res) => {
    try {
        const userId = req.user.id;
        const idIng = parseInt(req.params.idIngrediente);

        if (isNaN(idIng)) return res.status(400).json({ error: 'ID inválido' });

        const result = await db.execute(
            `DELETE FROM dbo.Preferencia_Ingrediente WHERE IdUtilizador = @userId AND IdIngrediente = @idIng`,
            { userId, idIng }
        );

        if (result === 0) {
            return res.status(404).json({ error: 'Preferência não encontrada' });
        }

        res.json({ message: 'Preferência removida' });
    } catch (err) {
        console.error('[Preferencias] Erro em DELETE /preferencias-ingredientes:', err);
        res.status(500).json({ error: 'Erro ao remover preferência' });
    }
});

module.exports = router;