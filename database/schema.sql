-- ============================================================================
-- EcoChef — Schema SQL Server / Azure SQL Database (19 tabelas)
-- ============================================================================

-- 1. Catálogos base
CREATE TABLE dbo.Alergia (
    IdAlergia INT IDENTITY(1,1) NOT NULL,
    Nome VARCHAR(80) NOT NULL,
    Descricao VARCHAR(255) NULL,
    CONSTRAINT PK_Alergia PRIMARY KEY (IdAlergia),
    CONSTRAINT UQ_Alergia_Nome UNIQUE (Nome)
);

CREATE TABLE dbo.Dieta (
    IdDieta INT IDENTITY(1,1) NOT NULL,
    Nome VARCHAR(80) NOT NULL,
    Descricao VARCHAR(255) NULL,
    CONSTRAINT PK_Dieta PRIMARY KEY (IdDieta),
    CONSTRAINT UQ_Dieta_Nome UNIQUE (Nome)
);

CREATE TABLE dbo.Ingrediente (
    IdIngrediente INT IDENTITY(1,1) NOT NULL,
    Nome VARCHAR(100) NOT NULL,
    Categoria VARCHAR(50) NULL,
    UnidadePadrao VARCHAR(20) NOT NULL,
    CaloriasPor100 DECIMAL(6,2) NULL,
    Ativo BIT NOT NULL CONSTRAINT DF_Ingrediente_Ativo DEFAULT (1),
    CONSTRAINT PK_Ingrediente PRIMARY KEY (IdIngrediente),
    CONSTRAINT UQ_Ingrediente_Nome UNIQUE (Nome),
    CONSTRAINT CHK_Ingrediente_Calorias CHECK (CaloriasPor100 IS NULL OR CaloriasPor100 >= 0)
);

-- 2. Utilizador e parâmetros do sistema
CREATE TABLE dbo.Utilizador (
    IdUtilizador INT IDENTITY(1,1) NOT NULL,
    Nome VARCHAR(100) NOT NULL,
    Email VARCHAR(150) NOT NULL,
    FotografiaUrl VARCHAR(300) NULL,
    ProvedorOAuth VARCHAR(20) NOT NULL,
    IdExterno VARCHAR(100) NOT NULL,
    DataRegisto DATETIME NOT NULL CONSTRAINT DF_Utilizador_DataRegisto DEFAULT (GETDATE()),
    NivelAcesso VARCHAR(20) NOT NULL,
    Estado VARCHAR(20) NOT NULL,
    CONSTRAINT PK_Utilizador PRIMARY KEY (IdUtilizador),
    CONSTRAINT UQ_Utilizador_Email UNIQUE (Email),
    CONSTRAINT UQ_Utilizador_Provedor_Externo UNIQUE (ProvedorOAuth, IdExterno),
    CONSTRAINT CHK_Utilizador_Provedor CHECK (ProvedorOAuth IN ('Microsoft', 'Google', 'GitHub')),
    CONSTRAINT CHK_Utilizador_NivelAcesso CHECK (NivelAcesso IN ('Utilizador', 'Administrador')),
    CONSTRAINT CHK_Utilizador_Estado CHECK (Estado IN ('Ativo', 'Suspenso'))
);

CREATE TABLE dbo.Parametro_Sistema (
    Chave VARCHAR(50) NOT NULL,
    Valor VARCHAR(100) NOT NULL,
    Descricao VARCHAR(255) NULL,
    DataAtualizacao DATETIME NOT NULL CONSTRAINT DF_Parametro_DataAtualizacao DEFAULT (GETDATE()),
    IdAdminAtualizacao INT NULL,
    CONSTRAINT PK_Parametro_Sistema PRIMARY KEY (Chave),
    CONSTRAINT FK_Parametro_Admin FOREIGN KEY (IdAdminAtualizacao)
        REFERENCES dbo.Utilizador (IdUtilizador)
);

-- 3. Tabelas de associação / preferências
CREATE TABLE dbo.Utilizador_Alergia (
    IdUtilizador INT NOT NULL,
    IdAlergia INT NOT NULL,
    CONSTRAINT PK_Utilizador_Alergia PRIMARY KEY (IdUtilizador, IdAlergia),
    CONSTRAINT FK_UtilizadorAlergia_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT FK_UtilizadorAlergia_Alergia FOREIGN KEY (IdAlergia)
        REFERENCES dbo.Alergia (IdAlergia)
);

CREATE TABLE dbo.Utilizador_Dieta (
    IdUtilizador INT NOT NULL,
    IdDieta INT NOT NULL,
    CONSTRAINT PK_Utilizador_Dieta PRIMARY KEY (IdUtilizador, IdDieta),
    CONSTRAINT FK_UtilizadorDieta_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT FK_UtilizadorDieta_Dieta FOREIGN KEY (IdDieta)
        REFERENCES dbo.Dieta (IdDieta)
);

CREATE TABLE dbo.Ingrediente_Alergenio (
    IdIngrediente INT NOT NULL,
    IdAlergia INT NOT NULL,
    CONSTRAINT PK_Ingrediente_Alergenio PRIMARY KEY (IdIngrediente, IdAlergia),
    CONSTRAINT FK_IngredienteAlergenio_Ingrediente FOREIGN KEY (IdIngrediente)
        REFERENCES dbo.Ingrediente (IdIngrediente),
    CONSTRAINT FK_IngredienteAlergenio_Alergia FOREIGN KEY (IdAlergia)
        REFERENCES dbo.Alergia (IdAlergia)
);

CREATE TABLE dbo.Preferencia_Ingrediente (
    IdUtilizador INT NOT NULL,
    IdIngrediente INT NOT NULL,
    Preferencia VARCHAR(20) NOT NULL,
    Motivo VARCHAR(200) NULL,
    DataAtualizacao DATETIME NOT NULL CONSTRAINT DF_Preferencia_DataAtualizacao DEFAULT (GETDATE()),
    CONSTRAINT PK_Preferencia_Ingrediente PRIMARY KEY (IdUtilizador, IdIngrediente),
    CONSTRAINT FK_Preferencia_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT FK_Preferencia_Ingrediente FOREIGN KEY (IdIngrediente)
        REFERENCES dbo.Ingrediente (IdIngrediente),
    CONSTRAINT CHK_Preferencia_Tipo CHECK (Preferencia IN ('Rejeitado', 'Neutro', 'Preferido'))
);

-- 4. Despensa e receitas
CREATE TABLE dbo.Despensa_Item (
    IdItem INT IDENTITY(1,1) NOT NULL,
    IdUtilizador INT NOT NULL,
    IdIngrediente INT NOT NULL,
    Quantidade DECIMAL(8,2) NOT NULL,
    Unidade VARCHAR(20) NOT NULL,
    DataValidade DATE NULL,
    DataAdicao DATETIME NOT NULL CONSTRAINT DF_Despensa_DataAdicao DEFAULT (GETDATE()),
    CONSTRAINT PK_Despensa_Item PRIMARY KEY (IdItem),
    CONSTRAINT FK_Despensa_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT FK_Despensa_Ingrediente FOREIGN KEY (IdIngrediente)
        REFERENCES dbo.Ingrediente (IdIngrediente),
    CONSTRAINT CHK_Despensa_Quantidade CHECK (Quantidade > 0)
);

CREATE TABLE dbo.Receita (
    IdReceita INT IDENTITY(1,1) NOT NULL,
    Titulo VARCHAR(150) NOT NULL,
    Descricao VARCHAR(500) NULL,
    TempoPreparacao INT NOT NULL,
    Porcoes INT NOT NULL,
    Calorias DECIMAL(7,2) NULL,
    Proteinas DECIMAL(6,2) NULL,
    Hidratos DECIMAL(6,2) NULL,
    Gorduras DECIMAL(6,2) NULL,
    Categoria VARCHAR(50) NULL,
    Origem VARCHAR(10) NOT NULL,
    EstadoModeracao VARCHAR(20) NOT NULL,
    IdCriador INT NULL,
    DataCriacao DATETIME NOT NULL CONSTRAINT DF_Receita_DataCriacao DEFAULT (GETDATE()),
    CONSTRAINT PK_Receita PRIMARY KEY (IdReceita),
    CONSTRAINT FK_Receita_Criador FOREIGN KEY (IdCriador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE SET NULL,
    CONSTRAINT CHK_Receita_Tempo CHECK (TempoPreparacao > 0),
    CONSTRAINT CHK_Receita_Porcoes CHECK (Porcoes > 0),
    CONSTRAINT CHK_Receita_Origem CHECK (Origem IN ('IA', 'Publica')),
    CONSTRAINT CHK_Receita_EstadoModeracao CHECK (EstadoModeracao IN ('Pendente', 'Aprovada', 'Rejeitada'))
);

CREATE TABLE dbo.Receita_Ingrediente (
    IdReceita INT NOT NULL,
    IdIngrediente INT NOT NULL,
    Quantidade DECIMAL(8,2) NOT NULL,
    Unidade VARCHAR(20) NOT NULL,
    CONSTRAINT PK_Receita_Ingrediente PRIMARY KEY (IdReceita, IdIngrediente),
    CONSTRAINT FK_ReceitaIngrediente_Receita FOREIGN KEY (IdReceita)
        REFERENCES dbo.Receita (IdReceita) ON DELETE CASCADE,
    CONSTRAINT FK_ReceitaIngrediente_Ingrediente FOREIGN KEY (IdIngrediente)
        REFERENCES dbo.Ingrediente (IdIngrediente),
    CONSTRAINT CHK_ReceitaIngrediente_Quantidade CHECK (Quantidade > 0)
);

CREATE TABLE dbo.Receita_Passo (
    IdPasso INT IDENTITY(1,1) NOT NULL,
    IdReceita INT NOT NULL,
    Ordem INT NOT NULL,
    Instrucao VARCHAR(1000) NOT NULL,
    CONSTRAINT PK_Receita_Passo PRIMARY KEY (IdPasso),
    CONSTRAINT FK_ReceitaPasso_Receita FOREIGN KEY (IdReceita)
        REFERENCES dbo.Receita (IdReceita) ON DELETE CASCADE,
    CONSTRAINT UQ_ReceitaPasso_Ordem UNIQUE (IdReceita, Ordem),
    CONSTRAINT CHK_ReceitaPasso_Ordem CHECK (Ordem > 0)
);

-- 5. Interação, planos, histórico IA e notificações
CREATE TABLE dbo.Favorito (
    IdUtilizador INT NOT NULL,
    IdReceita INT NOT NULL,
    DataGuardado DATETIME NOT NULL CONSTRAINT DF_Favorito_DataGuardado DEFAULT (GETDATE()),
    CONSTRAINT PK_Favorito PRIMARY KEY (IdUtilizador, IdReceita),
    CONSTRAINT FK_Favorito_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT FK_Favorito_Receita FOREIGN KEY (IdReceita)
        REFERENCES dbo.Receita (IdReceita) ON DELETE CASCADE
);

CREATE TABLE dbo.Avaliacao_Receita (
    IdAvaliacao INT IDENTITY(1,1) NOT NULL,
    IdUtilizador INT NOT NULL,
    IdReceita INT NOT NULL,
    Rating INT NOT NULL,
    Comentario VARCHAR(500) NULL,
    DataAvaliacao DATETIME NOT NULL CONSTRAINT DF_Avaliacao_DataAvaliacao DEFAULT (GETDATE()),
    CONSTRAINT PK_Avaliacao_Receita PRIMARY KEY (IdAvaliacao),
    CONSTRAINT FK_Avaliacao_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT FK_Avaliacao_Receita FOREIGN KEY (IdReceita)
        REFERENCES dbo.Receita (IdReceita) ON DELETE CASCADE,
    CONSTRAINT UQ_Avaliacao_Utilizador_Receita UNIQUE (IdUtilizador, IdReceita),
    CONSTRAINT CHK_Avaliacao_Rating CHECK (Rating BETWEEN 1 AND 5)
);

CREATE TABLE dbo.Plano_Alimentar (
    IdPlano INT IDENTITY(1,1) NOT NULL,
    IdUtilizador INT NOT NULL,
    Periodo VARCHAR(10) NOT NULL,
    DataInicio DATE NOT NULL,
    DataFim DATE NOT NULL,
    Estado VARCHAR(20) NOT NULL,
    CONSTRAINT PK_Plano_Alimentar PRIMARY KEY (IdPlano),
    CONSTRAINT FK_Plano_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT CHK_Plano_Periodo CHECK (Periodo IN ('Diario', 'Semanal')),
    CONSTRAINT CHK_Plano_Estado CHECK (Estado IN ('Ativo', 'Concluido', 'Cancelado')),
    CONSTRAINT CHK_Plano_Datas CHECK (DataFim >= DataInicio)
);

CREATE TABLE dbo.Refeicao_Plano (
    IdRefeicao INT IDENTITY(1,1) NOT NULL,
    IdPlano INT NOT NULL,
    IdReceita INT NOT NULL,
    DataRefeicao DATE NOT NULL,
    TipoRefeicao VARCHAR(20) NOT NULL,
    Estado VARCHAR(20) NOT NULL,
    CONSTRAINT PK_Refeicao_Plano PRIMARY KEY (IdRefeicao),
    CONSTRAINT FK_Refeicao_Plano FOREIGN KEY (IdPlano)
        REFERENCES dbo.Plano_Alimentar (IdPlano) ON DELETE CASCADE,
    CONSTRAINT FK_Refeicao_Receita FOREIGN KEY (IdReceita)
        REFERENCES dbo.Receita (IdReceita),
    CONSTRAINT CHK_Refeicao_Tipo CHECK (TipoRefeicao IN ('Pequeno-almoço', 'Almoço', 'Lanche', 'Jantar')),
    CONSTRAINT CHK_Refeicao_Estado CHECK (Estado IN ('Planeada', 'Concluida', 'Ignorada'))
);

CREATE TABLE dbo.Historico_IA (
    IdHistorico INT IDENTITY(1,1) NOT NULL,
    IdUtilizador INT NOT NULL,
    IdReceita INT NULL,
    IdPlano INT NULL,
    TipoPedido VARCHAR(20) NOT NULL,
    ModeloIA VARCHAR(50) NOT NULL,
    TokensEntrada INT NOT NULL CONSTRAINT DF_HistoricoIA_TokensEntrada DEFAULT (0),
    TokensSaida INT NOT NULL CONSTRAINT DF_HistoricoIA_TokensSaida DEFAULT (0),
    Estado VARCHAR(20) NOT NULL,
    DataPedido DATETIME NOT NULL CONSTRAINT DF_HistoricoIA_DataPedido DEFAULT (GETDATE()),
    CONSTRAINT PK_Historico_IA PRIMARY KEY (IdHistorico),
    CONSTRAINT FK_HistoricoIA_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT FK_HistoricoIA_Receita FOREIGN KEY (IdReceita)
        REFERENCES dbo.Receita (IdReceita),
    CONSTRAINT FK_HistoricoIA_Plano FOREIGN KEY (IdPlano)
        REFERENCES dbo.Plano_Alimentar (IdPlano),
    CONSTRAINT CHK_HistoricoIA_TipoPedido CHECK (TipoPedido IN ('Receita', 'Plano')),
    CONSTRAINT CHK_HistoricoIA_TokensEntrada CHECK (TokensEntrada >= 0),
    CONSTRAINT CHK_HistoricoIA_TokensSaida CHECK (TokensSaida >= 0),
    CONSTRAINT CHK_HistoricoIA_Estado CHECK (Estado IN ('Sucesso', 'Erro'))
);

CREATE TABLE dbo.Notificacao (
    IdNotificacao INT IDENTITY(1,1) NOT NULL,
    IdUtilizador INT NOT NULL,
    Tipo VARCHAR(30) NOT NULL,
    Mensagem VARCHAR(300) NOT NULL,
    DataEnvio DATETIME NOT NULL CONSTRAINT DF_Notificacao_DataEnvio DEFAULT (GETDATE()),
    Lida BIT NOT NULL CONSTRAINT DF_Notificacao_Lida DEFAULT (0),
    CONSTRAINT PK_Notificacao PRIMARY KEY (IdNotificacao),
    CONSTRAINT FK_Notificacao_Utilizador FOREIGN KEY (IdUtilizador)
        REFERENCES dbo.Utilizador (IdUtilizador) ON DELETE CASCADE,
    CONSTRAINT CHK_Notificacao_Tipo CHECK (Tipo IN ('SugestaoRefeicao', 'LembretePlano', 'AlertaValidade'))
);