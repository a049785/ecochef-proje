-- ============================================================================
-- EcoChef — Seed de dados de teste (Azure SQL / SQL Server)
-- ============================================================================

-- 1. Alergias / intolerâncias
INSERT INTO dbo.Alergia (Nome, Descricao) VALUES
('Gluten', 'Intolerancia ou alergia ao gluten (trigo, cevada, centeio)'),
('Lactose', 'Intolerancia a lactose presente em laticinios'),
('Ovo', 'Alergia a proteina do ovo'),
('Frutos Secos', 'Alergia a frutos secos de casca rija'),
('Amendoim', 'Alergia a amendoim'),
('Marisco', 'Alergia a crustaceos e marisco'),
('Soja', 'Sensibilidade ou alergia a soja');

-- 2. Dietas
INSERT INTO dbo.Dieta (Nome, Descricao) VALUES
('Mediterranea', 'Baseada em vegetais, azeite, leguminosas, peixe e cereais'),
('Vegetariana', 'Sem carne nem peixe; aceita ovos e laticinios'),
('Vegana', 'Sem produtos de origem animal'),
('Hiperproteica', 'Foco em maior aporte proteico por refeicao'),
('Low-Carb', 'Reducao de hidratos de carbono simples e refinados');

-- 3. Catalogo de ingredientes (30 ingredientes variados)
INSERT INTO dbo.Ingrediente (Nome, Categoria, UnidadePadrao, CaloriasPor100, Ativo) VALUES
('Arroz agulha', 'Cereais', 'g', 130.00, 1),
('Aveia em flocos', 'Cereais', 'g', 389.00, 1),
('Farinha de trigo', 'Cereais', 'g', 364.00, 1),
('Massa penne', 'Cereais', 'g', 350.00, 1),
('Peito de frango', 'Carnes', 'g', 165.00, 1),
('Carne picada de bovino', 'Carnes', 'g', 250.00, 1),
('File de pescada', 'Peixe', 'g', 86.00, 1),
('Salmao', 'Peixe', 'g', 208.00, 1),
('Camarao', 'Marisco', 'g', 99.00, 1),
('Ovo', 'Ovos', 'un', 143.00, 1),
('Leite meio-gordo', 'Laticinios', 'ml', 47.00, 1),
('Queijo mozzarella', 'Laticinios', 'g', 280.00, 1),
('Iogurte natural', 'Laticinios', 'g', 61.00, 1),
('Azeite virgem extra', 'Gorduras', 'ml', 884.00, 1),
('Manteiga', 'Gorduras', 'g', 717.00, 1),
('Tomate', 'Legumes', 'g', 18.00, 1),
('Cebola', 'Legumes', 'g', 40.00, 1),
('Alho', 'Legumes', 'g', 149.00, 1),
('Cenoura', 'Legumes', 'g', 41.00, 1),
('Espinafres frescos', 'Legumes', 'g', 23.00, 1),
('Curgete', 'Legumes', 'g', 17.00, 1),
('Beringela', 'Legumes', 'g', 25.00, 1),
('Grao-de-bico cozido', 'Leguminosas', 'g', 164.00, 1),
('Feijao encarnado cozido', 'Leguminosas', 'g', 127.00, 1),
('Lentilhas cozidas', 'Leguminosas', 'g', 116.00, 1),
('Banana', 'Frutas', 'un', 89.00, 1),
('Maca', 'Frutas', 'un', 52.00, 1),
('Nozes', 'Frutos secos', 'g', 654.00, 1),
('Amendoim torrado', 'Frutos secos', 'g', 567.00, 1),
('Bebida de soja', 'Alternativas vegetais', 'ml', 33.00, 1);

-- 4. Associacao ingrediente -> alergenio
-- (usando subqueries por nome para nao depender de IDs fixos)
INSERT INTO dbo.Ingrediente_Alergenio (IdIngrediente, IdAlergia)
SELECT i.IdIngrediente, a.IdAlergia
FROM dbo.Ingrediente i
JOIN dbo.Alergia a ON
    (i.Nome IN ('Farinha de trigo', 'Massa penne', 'Aveia em flocos') AND a.Nome = 'Gluten')
 OR (i.Nome IN ('Leite meio-gordo', 'Queijo mozzarella', 'Iogurte natural', 'Manteiga') AND a.Nome = 'Lactose')
 OR (i.Nome = 'Ovo' AND a.Nome = 'Ovo')
 OR (i.Nome = 'Nozes' AND a.Nome = 'Frutos Secos')
 OR (i.Nome = 'Amendoim torrado' AND a.Nome = 'Amendoim')
 OR (i.Nome = 'Camarao' AND a.Nome = 'Marisco')
 OR (i.Nome = 'Bebida de soja' AND a.Nome = 'Soja');

-- 5. Utilizadores (1 Admin + 2 Utilizadores normais)
INSERT INTO dbo.Utilizador (Nome, Email, FotografiaUrl, ProvedorOAuth, IdExterno, NivelAcesso, Estado) VALUES
('Admin EcoChef', 'admin@ecochef.pt', NULL, 'Microsoft', 'entra-admin-001', 'Administrador', 'Ativo'),
('Daniel Costa', 'daniel.costa@ecochef.pt', NULL, 'Microsoft', 'entra-user-002', 'Utilizador', 'Ativo'),
('Rodrigo Silva', 'rodrigo.silva@ecochef.pt', NULL, 'Microsoft', 'entra-user-003', 'Utilizador', 'Ativo');

-- 6. Parametros do sistema
INSERT INTO dbo.Parametro_Sistema (Chave, Valor, Descricao, IdAdminAtualizacao)
SELECT 'LimiteDiarioIA', '10', 'Maximo de pedidos de IA por utilizador por dia', IdUtilizador
FROM dbo.Utilizador WHERE Email = 'admin@ecochef.pt'
UNION ALL
SELECT 'DiasAlertaValidade', '3', 'Dias de antecedencia para alerta de validade na despensa', IdUtilizador
FROM dbo.Utilizador WHERE Email = 'admin@ecochef.pt'
UNION ALL
SELECT 'LimiarConsumoIA', '50000', 'Limiar diario de tokens totais para alerta no painel admin', IdUtilizador
FROM dbo.Utilizador WHERE Email = 'admin@ecochef.pt';

-- 7. Alergias e dietas por utilizador
-- Daniel: alergia ao Gluten, dieta Mediterranea
INSERT INTO dbo.Utilizador_Alergia (IdUtilizador, IdAlergia)
SELECT u.IdUtilizador, a.IdAlergia
FROM dbo.Utilizador u, dbo.Alergia a
WHERE u.Email = 'daniel.costa@ecochef.pt' AND a.Nome = 'Gluten';

INSERT INTO dbo.Utilizador_Dieta (IdUtilizador, IdDieta)
SELECT u.IdUtilizador, d.IdDieta
FROM dbo.Utilizador u, dbo.Dieta d
WHERE u.Email = 'daniel.costa@ecochef.pt' AND d.Nome = 'Mediterranea';

-- Rodrigo: alergia a Lactose, dieta Hiperproteica
INSERT INTO dbo.Utilizador_Alergia (IdUtilizador, IdAlergia)
SELECT u.IdUtilizador, a.IdAlergia
FROM dbo.Utilizador u, dbo.Alergia a
WHERE u.Email = 'rodrigo.silva@ecochef.pt' AND a.Nome = 'Lactose';

INSERT INTO dbo.Utilizador_Dieta (IdUtilizador, IdDieta)
SELECT u.IdUtilizador, d.IdDieta
FROM dbo.Utilizador u, dbo.Dieta d
WHERE u.Email = 'rodrigo.silva@ecochef.pt' AND d.Nome = 'Hiperproteica';

-- 8. Preferencias / lista negra de ingredientes
INSERT INTO dbo.Preferencia_Ingrediente (IdUtilizador, IdIngrediente, Preferencia, Motivo)
SELECT u.IdUtilizador, i.IdIngrediente, 'Rejeitado', 'Nao aprecio o sabor'
FROM dbo.Utilizador u, dbo.Ingrediente i
WHERE u.Email = 'daniel.costa@ecochef.pt' AND i.Nome = 'Beringela'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 'Preferido', 'Base rapida para refeicoes'
FROM dbo.Utilizador u, dbo.Ingrediente i
WHERE u.Email = 'daniel.costa@ecochef.pt' AND i.Nome = 'Arroz agulha'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 'Rejeitado', 'Evitar em refeicoes diarias'
FROM dbo.Utilizador u, dbo.Ingrediente i
WHERE u.Email = 'rodrigo.silva@ecochef.pt' AND i.Nome = 'Camarao';

-- 9. Despensa dos utilizadores (incluindo validades proximas)
INSERT INTO dbo.Despensa_Item (IdUtilizador, IdIngrediente, Quantidade, Unidade, DataValidade)
SELECT u.IdUtilizador, i.IdIngrediente, 500.00, 'g', DATEADD(day, 15, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'daniel.costa@ecochef.pt' AND i.Nome = 'Arroz agulha'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 300.00, 'g', DATEADD(day, 2, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'daniel.costa@ecochef.pt' AND i.Nome = 'Peito de frango'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 250.00, 'g', DATEADD(day, 1, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'daniel.costa@ecochef.pt' AND i.Nome = 'Espinafres frescos'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 400.00, 'g', DATEADD(day, 30, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'daniel.costa@ecochef.pt' AND i.Nome = 'Grao-de-bico cozido'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 100.00, 'ml', DATEADD(day, 60, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'daniel.costa@ecochef.pt' AND i.Nome = 'Azeite virgem extra'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 400.00, 'g', DATEADD(day, 3, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'rodrigo.silva@ecochef.pt' AND i.Nome = 'Salmao'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 6.00, 'un', DATEADD(day, 7, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'rodrigo.silva@ecochef.pt' AND i.Nome = 'Ovo'
UNION ALL
SELECT u.IdUtilizador, i.IdIngrediente, 200.00, 'g', DATEADD(day, 4, CAST(GETDATE() AS DATE))
FROM dbo.Utilizador u, dbo.Ingrediente i WHERE u.Email = 'rodrigo.silva@ecochef.pt' AND i.Nome = 'Cenoura';

-- 10. Receitas (publicas aprovadas, pendente e geradas por IA)
INSERT INTO dbo.Receita (Titulo, Descricao, TempoPreparacao, Porcoes, Calorias, Proteinas, Hidratos, Gorduras, Categoria, Origem, EstadoModeracao, IdCriador)
SELECT 'Arroz de Frango e Espinafres', 'Prato rapido e equilibrado sem gluten.', 20, 2, 420.00, 32.50, 46.00, 11.00, 'Prato principal', 'Publica', 'Aprovada', u.IdUtilizador
FROM dbo.Utilizador u WHERE u.Email = 'admin@ecochef.pt'
UNION ALL
SELECT 'Salmao Assado com Cenoura e Ervas', 'Refeicao rica em proteina e sem lactose.', 25, 2, 465.00, 35.00, 18.00, 26.00, 'Prato principal', 'Publica', 'Aprovada', u.IdUtilizador
FROM dbo.Utilizador u WHERE u.Email = 'admin@ecochef.pt'
UNION ALL
SELECT 'Salada Morna de Grao com Tomate', 'Opcao leve e rapida para almoco ou jantar.', 15, 2, 310.00, 14.00, 38.00, 10.50, 'Salada', 'Publica', 'Pendente', u.IdUtilizador
FROM dbo.Utilizador u WHERE u.Email = 'daniel.costa@ecochef.pt'
UNION ALL
SELECT 'Taca de Aveia com Maca e Canela', 'Pequeno-almoco rapido (contem gluten).', 10, 1, 290.00, 8.50, 48.00, 6.50, 'Pequeno-almoco', 'IA', 'Aprovada', u.IdUtilizador
FROM dbo.Utilizador u WHERE u.Email = 'daniel.costa@ecochef.pt';

-- 11. Ingredientes das receitas
INSERT INTO dbo.Receita_Ingrediente (IdReceita, IdIngrediente, Quantidade, Unidade)
SELECT r.IdReceita, i.IdIngrediente, 200.00, 'g'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Arroz de Frango e Espinafres' AND i.Nome = 'Arroz agulha'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 250.00, 'g'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Arroz de Frango e Espinafres' AND i.Nome = 'Peito de frango'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 120.00, 'g'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Arroz de Frango e Espinafres' AND i.Nome = 'Espinafres frescos'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 15.00, 'ml'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Arroz de Frango e Espinafres' AND i.Nome = 'Azeite virgem extra'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 300.00, 'g'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Salmao Assado com Cenoura e Ervas' AND i.Nome = 'Salmao'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 180.00, 'g'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Salmao Assado com Cenoura e Ervas' AND i.Nome = 'Cenoura'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 10.00, 'ml'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Salmao Assado com Cenoura e Ervas' AND i.Nome = 'Azeite virgem extra'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 80.00, 'g'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Taca de Aveia com Maca e Canela' AND i.Nome = 'Aveia em flocos'
UNION ALL
SELECT r.IdReceita, i.IdIngrediente, 1.00, 'un'
FROM dbo.Receita r, dbo.Ingrediente i WHERE r.Titulo = 'Taca de Aveia com Maca e Canela' AND i.Nome = 'Maca';

-- 12. Passos das receitas
INSERT INTO dbo.Receita_Passo (IdReceita, Ordem, Instrucao)
SELECT r.IdReceita, 1, 'Cortar o peito de frango em cubos e refogar em lume medio com o azeite.'
FROM dbo.Receita r WHERE r.Titulo = 'Arroz de Frango e Espinafres'
UNION ALL
SELECT r.IdReceita, 2, 'Adicionar o arroz e agua na proporcao adequada e cozinhar cerca de 12 minutos.'
FROM dbo.Receita r WHERE r.Titulo = 'Arroz de Frango e Espinafres'
UNION ALL
SELECT r.IdReceita, 3, 'Envolver os espinafres frescos nos ultimos 2 minutos ate murcharem e servir.'
FROM dbo.Receita r WHERE r.Titulo = 'Arroz de Frango e Espinafres'
UNION ALL
SELECT r.IdReceita, 1, 'Temperar os lombos de salmao e as cenouras cortadas com azeite e levar ao forno.'
FROM dbo.Receita r WHERE r.Titulo = 'Salmao Assado com Cenoura e Ervas'
UNION ALL
SELECT r.IdReceita, 2, 'Assar a 190 C durante cerca de 20 minutos e servir de imediato.'
FROM dbo.Receita r WHERE r.Titulo = 'Salmao Assado com Cenoura e Ervas';

-- 13. Favoritos e avaliacoes
INSERT INTO dbo.Favorito (IdUtilizador, IdReceita)
SELECT u.IdUtilizador, r.IdReceita
FROM dbo.Utilizador u, dbo.Receita r
WHERE u.Email = 'daniel.costa@ecochef.pt' AND r.Titulo = 'Arroz de Frango e Espinafres';

INSERT INTO dbo.Avaliacao_Receita (IdUtilizador, IdReceita, Rating, Comentario)
SELECT u.IdUtilizador, r.IdReceita, 5, 'Muito rapido e saboroso.'
FROM dbo.Utilizador u, dbo.Receita r
WHERE u.Email = 'daniel.costa@ecochef.pt' AND r.Titulo = 'Arroz de Frango e Espinafres'
UNION ALL
SELECT u.IdUtilizador, r.IdReceita, 4, 'Boa combinacao com cenoura.'
FROM dbo.Utilizador u, dbo.Receita r
WHERE u.Email = 'rodrigo.silva@ecochef.pt' AND r.Titulo = 'Salmao Assado com Cenoura e Ervas';

-- 14. Plano alimentar e refeicao
INSERT INTO dbo.Plano_Alimentar (IdUtilizador, Periodo, DataInicio, DataFim, Estado)
SELECT u.IdUtilizador, 'Diario', CAST(GETDATE() AS DATE), CAST(GETDATE() AS DATE), 'Ativo'
FROM dbo.Utilizador u WHERE u.Email = 'daniel.costa@ecochef.pt';

INSERT INTO dbo.Refeicao_Plano (IdPlano, IdReceita, DataRefeicao, TipoRefeicao, Estado)
SELECT p.IdPlano, r.IdReceita, CAST(GETDATE() AS DATE), 'Jantar', 'Planeada'
FROM dbo.Plano_Alimentar p
JOIN dbo.Utilizador u ON u.IdUtilizador = p.IdUtilizador
CROSS JOIN dbo.Receita r
WHERE u.Email = 'daniel.costa@ecochef.pt' AND r.Titulo = 'Arroz de Frango e Espinafres';

-- 15. Historico IA (sucesso e erro)
INSERT INTO dbo.Historico_IA (IdUtilizador, IdReceita, IdPlano, TipoPedido, ModeloIA, TokensEntrada, TokensSaida, Estado, DataPedido)
SELECT u.IdUtilizador, r.IdReceita, NULL, 'Receita', 'gpt-4o', 620, 410, 'Sucesso', GETDATE()
FROM dbo.Utilizador u, dbo.Receita r
WHERE u.Email = 'daniel.costa@ecochef.pt' AND r.Titulo = 'Taca de Aveia com Maca e Canela'
UNION ALL
SELECT u.IdUtilizador, NULL, NULL, 'Receita', 'gpt-4o', 540, 0, 'Erro', DATEADD(hour, -3, GETDATE())
FROM dbo.Utilizador u
WHERE u.Email = 'rodrigo.silva@ecochef.pt';

-- 16. Notificacoes
INSERT INTO dbo.Notificacao (IdUtilizador, Tipo, Mensagem, Lida)
SELECT u.IdUtilizador, 'AlertaValidade', 'Espinafres frescos expiram em breve. Aproveite na proxima receita.', 0
FROM dbo.Utilizador u WHERE u.Email = 'daniel.costa@ecochef.pt'
UNION ALL
SELECT u.IdUtilizador, 'SugestaoRefeicao', 'Tem salmao e cenoura disponiveis para uma refeicao hoje.', 0
FROM dbo.Utilizador u WHERE u.Email = 'rodrigo.silva@ecochef.pt';