-- ============================================================================
-- EcoChef — Queries de Demonstração para Apresentação
-- Executar no Azure Data Studio / SSMS ligado à BD de produção
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. RECEITAS RÁPIDAS PÚBLICAS APROVADAS (Simples + Filtro)
-- UC12 - Consultar Conteúdo Público
-- ----------------------------------------------------------------------------
SELECT
    Titulo,
    TempoPreparacao,
    Categoria,
    Calorias,
    Proteinas,
    Hidratos,
    Gorduras
FROM dbo.Receita
WHERE Origem = 'Publica'
  AND EstadoModeracao = 'Aprovada'
  AND TempoPreparacao <= 20
ORDER BY TempoPreparacao;

-- ----------------------------------------------------------------------------
-- 2. DESPENSA DO UTILIZADOR ORDENADA POR VALIDADE (JOIN)
-- UC04 - Gerir Despensa Virtual
-- ----------------------------------------------------------------------------
SELECT
    i.Nome AS Ingrediente,
    i.Categoria,
    d.Quantidade,
    d.Unidade,
    d.DataValidade,
    CASE
        WHEN d.DataValidade IS NULL THEN 'Sem validade'
        WHEN d.DataValidade <= CAST(GETDATE() AS DATE) THEN '⚠️ EXPIRADO'
        WHEN d.DataValidade <= DATEADD(day, 3, CAST(GETDATE()) AS DATE) THEN '⏰ Próximo (≤3 dias)'
        ELSE 'OK'
    END AS EstadoValidade,
    DATEDIFF(day, CAST(GETDATE() AS DATE), d.DataValidade) AS DiasParaValidade
FROM dbo.Despensa_Item d
JOIN dbo.Ingrediente i ON i.IdIngrediente = d.IdIngrediente
WHERE d.IdUtilizador = 2  -- Rodrigo Silva
ORDER BY
    CASE WHEN d.DataValidade IS NULL THEN 1 ELSE 0 END,
    d.DataValidade ASC;

-- ----------------------------------------------------------------------------
-- 3. RECEITAS SEM ALERGÉNIOS NEM INGREDIENTES REJEITADOS DO UTILIZADOR (Regra-chave RN03)
-- UC05/UC09 - Geração e Pesquisa de Receitas com Filtro de Segurança
-- ----------------------------------------------------------------------------
SELECT
    r.IdReceita,
    r.Titulo,
    r.TempoPreparacao,
    r.Categoria,
    r.Origem,
    r.EstadoModeracao
FROM dbo.Receita r
WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.Receita_Ingrediente ri
    LEFT JOIN dbo.Ingrediente_Alergenio ia ON ia.IdIngrediente = ri.IdIngrediente
    LEFT JOIN dbo.Utilizador_Alergia ua
        ON ua.IdAlergia = ia.IdAlergia
        AND ua.IdUtilizador = 2  -- Rodrigo: alergia Lactose
    LEFT JOIN dbo.Preferencia_Ingrediente p
        ON p.IdIngrediente = ri.IdIngrediente
        AND p.IdUtilizador = 2
        AND p.Preferencia = 'Rejeitado'  -- Rodrigo rejeita Camarão
    WHERE ri.IdReceita = r.IdReceita
      AND (ua.IdUtilizador IS NOT NULL OR p.IdUtilizador IS NOT NULL)
)
AND (
    r.Origem = 'IA'  -- Receitas próprias do utilizador
    OR (r.Origem = 'Publica' AND r.EstadoModeracao = 'Aprovada')  -- Públicas aprovadas
)
ORDER BY r.Titulo;

-- ----------------------------------------------------------------------------
-- 4. MÉDIA DE RATING POR RECEITA (Agregação)
-- UC10 - Avaliar e Comentar Receita
-- ----------------------------------------------------------------------------
SELECT
    r.Titulo,
    r.Origem,
    COUNT(a.IdAvaliacao) AS TotalAvaliacoes,
    CAST(AVG(a.Rating * 1.0) AS DECIMAL(3,2)) AS MediaRating,
    MIN(a.Rating) AS MinRating,
    MAX(a.Rating) AS MaxRating
FROM dbo.Avaliacao_Receita a
JOIN dbo.Receita r ON r.IdReceita = a.IdReceita
GROUP BY r.Titulo, r.Origem
ORDER BY MediaRating DESC, TotalAvaliacoes DESC;

-- ----------------------------------------------------------------------------
-- 5. CONSUMO DE IA POR DIA — MÉTRICAS ADMIN (UC15)
-- Agregação com contagem de erros
-- ----------------------------------------------------------------------------
SELECT
    CAST(DataPedido AS DATE) AS Dia,
    COUNT(*) AS TotalPedidos,
    SUM(CASE WHEN TipoPedido = 'Receita' THEN 1 ELSE 0 END) AS PedidosReceita,
    SUM(CASE WHEN TipoPedido = 'Plano' THEN 1 ELSE 0 END) AS PedidosPlano,
    SUM(TokensEntrada + TokensSaida) AS TotalTokens,
    AVG(CAST(TokensEntrada + TokensSaida AS FLOAT)) AS MediaTokensPorPedido,
    SUM(CASE WHEN Estado = 'Erro' THEN 1 ELSE 0 END) AS TotalErros,
    CAST(
        100.0 * SUM(CASE WHEN Estado = 'Erro' THEN 1 ELSE 0 END) / COUNT(*)
    AS DECIMAL(5,2)) AS TaxaErroPct
FROM dbo.Historico_IA
GROUP BY CAST(DataPedido AS DATE)
ORDER BY Dia DESC;

-- ----------------------------------------------------------------------------
-- 6. ALERTAS DE VALIDADE — PRÓXIMOS 3 DIAS (UC11)
-- Join 3 tabelas + filtro de datas
-- ----------------------------------------------------------------------------
SELECT
    u.Nome AS Utilizador,
    u.Email,
    i.Nome AS Ingrediente,
    i.Categoria,
    d.Quantidade,
    d.Unidade,
    d.DataValidade,
    DATEDIFF(day, CAST(GETDATE()) AS DATE, d.DataValidade) AS DiasRestantes,
    CASE
        WHEN d.DataValidade < CAST(GETDATE()) AS DATE THEN 'EXPIRADO'
        WHEN d.DataValidade = CAST(GETDATE()) AS DATE THEN 'HOJE'
        ELSE CONCAT('Em ', DATEDIFF(day, CAST(GETDATE()) AS DATE, d.DataValidade), ' dia(s)')
    END AS Alerta
FROM dbo.Despensa_Item d
JOIN dbo.Utilizador u ON u.IdUtilizador = d.IdUtilizador
JOIN dbo.Ingrediente i ON i.IdIngrediente = d.IdIngrediente
WHERE d.DataValidade IS NOT NULL
  AND d.DataValidade BETWEEN CAST(GETDATE()) AS DATE AND DATEADD(day, 3, CAST(GETDATE()) AS DATE)
ORDER BY d.DataValidade, u.Nome;

-- ----------------------------------------------------------------------------
-- 7. BONUS: UTILIZADORES E PERFIS (Admin - UC13)
-- ----------------------------------------------------------------------------
SELECT
    IdUtilizador,
    Nome,
    Email,
    ProvedorOAuth,
    NivelAcesso,
    Estado,
    DataRegisto,
    (SELECT COUNT(*) FROM dbo.Despensa_Item di WHERE di.IdUtilizador = u.IdUtilizador) AS ItensDespensa,
    (SELECT COUNT(*) FROM dbo.Receita r WHERE r.IdCriador = u.IdUtilizador) AS ReceitasCriadas,
    (SELECT COUNT(*) FROM dbo.Favorito f WHERE f.IdUtilizador = u.IdUtilizador) AS Favoritos
FROM dbo.Utilizador u
ORDER BY
    CASE NivelAcesso WHEN 'Administrador' THEN 1 ELSE 2 END,
    DataRegisto;

-- ----------------------------------------------------------------------------
-- 8. BONUS: HISTÓRICO IA DO UTILIZADOR (UC08)
-- ----------------------------------------------------------------------------
SELECT
    h.IdHistorico,
    h.TipoPedido,
    h.ModeloIA,
    h.TokensEntrada,
    h.TokensSaida,
    h.TokensEntrada + h.TokensSaida AS TotalTokens,
    h.Estado,
    h.DataPedido,
    r.Titulo AS ReceitaGerada,
    p.Periodo AS PlanoGerado
FROM dbo.Historico_IA h
LEFT JOIN dbo.Receita r ON r.IdReceita = h.IdReceita
LEFT JOIN dbo.Plano_Alimentar p ON p.IdPlano = h.IdPlano
WHERE h.IdUtilizador = 2  -- Daniel Costa
ORDER BY h.DataPedido DESC;

-- ----------------------------------------------------------------------------
-- 9. BONUS: INGREDIENTES COM ALERGÉNIOS (Catálogo Admin - UC14)
-- ----------------------------------------------------------------------------
SELECT
    i.Nome AS Ingrediente,
    i.Categoria,
    STRING_AGG(a.Nome, ', ') AS Alergeneos
FROM dbo.Ingrediente i
LEFT JOIN dbo.Ingrediente_Alergenio ia ON ia.IdIngrediente = i.IdIngrediente
LEFT JOIN dbo.Alergia a ON a.IdAlergia = ia.IdAlergia
WHERE i.Ativo = 1
GROUP BY i.Nome, i.Categoria
ORDER BY i.Categoria, i.Nome;

-- ----------------------------------------------------------------------------
-- 10. BONUS: PARÂMETROS DO SISTEMA (UC16)
-- ----------------------------------------------------------------------------
SELECT
    Chave,
    Valor,
    Descricao,
    DataAtualizacao,
    u.Nome AS AdminAtualizador
FROM dbo.Parametro_Sistema ps
LEFT JOIN dbo.Utilizador u ON u.IdUtilizador = ps.IdAdminAtualizacao
ORDER BY Chave;