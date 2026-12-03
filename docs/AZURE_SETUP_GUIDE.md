# EcoChef - Guia de Configuração e Deploy no Azure

## Visão Geral
Este guia cobre a configuração completa do backend Node/Express com Google OAuth, Azure SQL Database e deploy no Azure App Service.

> ⚠️ **SEGURANÇA**: Nunca commite secrets reais (passwords, client secrets, connection strings) no Git. Use **variáveis de ambiente** no Azure App Service e ficheiros `.env.local` (gitignored) para desenvolvimento local.

---

## 1. Variáveis de Ambiente no Azure App Service

No portal do Azure > **App Service > Configuration > Application settings**, adicione:

### Base de Dados (Azure SQL)
| Nome | Valor | Exemplo |
|------|-------|---------|
| `DB_USER` | Utilizador do SQL Server | `sqladmin` |
| `DB_PASSWORD` | Palavra-passe do SQL Server | *(defina no portal, não no código)* |
| `DB_SERVER` | FQDN do servidor SQL | `sql-ecochef.database.windows.net` |
| `DB_NAME` | Nome da base de dados | `sqldb-ecochef` |
| `DB_PORT` | Porta (opcional, default 1433) | `1433` |

### Google OAuth
| Nome | Valor |
|------|-------|
| `GOOGLE_CLIENT_ID` | *(obtenha no Google Cloud Console)* |
| `GOOGLE_CLIENT_SECRET` | *(obtenha no Google Cloud Console)* |

### Frontend URL (para CORS)
| Nome | Valor |
|------|-------|
| `FRONTEND_URL` | `https://<seu-app>.azurewebsites.net` |

### Outras
| Nome | Valor |
|------|-------|
| `NODE_ENV` | `production` |
| `PORT` | `8080` (o Azure define automaticamente via `process.env.PORT`) |

> ⚠️ **Importante**: Após adicionar as variáveis, clique em **Save** e o App Service fará restart automático.

---

## 2. Configurar Google Cloud Console

1. Acesse [Google Cloud Console](https://console.cloud.google.com/)
2. Selecione o seu projeto (ou crie um novo)
3. **APIs & Services > Credentials > OAuth 2.0 Client IDs**
4. Se não existir, clique em **Create Credentials > OAuth client ID** > Web application
5. Em **Authorized JavaScript origins**, adicione:
   - `https://<seu-app>.azurewebsites.net`
   - `http://localhost:8080` (para desenvolvimento local)
6. Em **Authorized redirect URIs**, adicione:
   - `https://<seu-app>.azurewebsites.net`
7. **Save**
8. Copie o **Client ID** e **Client Secret** para as variáveis de ambiente no Azure (passo 1)

---

## 3. Preparar Frontend (index.html)

O `auth.js` procura a meta tag `google-client-id`. O `index.html` já incluído no projeto tem:

```html
<meta name="google-client-id" content="SEU_GOOGLE_CLIENT_ID_AQUI">
```

**Para produção**: Substitua `SEU_GOOGLE_CLIENT_ID_AQUI` pelo seu Client ID real, OU (recomendado) injete via variável de ambiente no build/deploy.

> O Client ID **não é segredo** (é público no HTML), mas evite commitar o real no Git. Use placeholder no repo.

---

## 4. Criar Base de Dados no Azure SQL

### Opção A: Via Azure Portal (Recomendado)
1. Portal Azure > **SQL databases** > **Create**
2. Resource Group: `rg-ecochef` (ou existente)
3. Database name: `sqldb-ecochef`
4. Server: `sql-ecochef` (criar novo ou usar existente)
   - Server admin: `sqladmin`
   - Password: *(defina uma forte, guarde com segurança)*
   - Location: mesma região do App Service
5. **Compute + storage**: Basic (ou Free tier se disponível)
6. **Networking**: 
   - Public endpoint: **Allow Azure services and resources to access this server** ✓
   - Add current client IP ✓
7. **Create**

### Opção B: Via Azure CLI
```bash
# Substitua YOUR_PASSWORD por uma password forte
az group create --name rg-ecochef --location westeurope
az sql server create --name sql-ecochef --resource-group rg-ecochef --location westeurope --admin-user sqladmin --admin-password "YOUR_PASSWORD"
az sql db create --resource-group rg-ecochef --server sql-ecochef --name sqldb-ecochef --service-objective Basic
az sql server firewall-rule create --resource-group rg-ecochef --server sql-ecochef --name AllowAzure --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0
```

---

## 5. Executar Schema e Seed na Base de Dados

### Opção A: Azure Data Studio / SSMS (Recomendado)
1. Ligar ao `sql-ecochef.database.windows.net` com `sqladmin` + password
2. Abrir `database/schema.sql` > Executar
3. Abrir `database/seed.sql` > Executar

### Opção B: Scripts npm (se tiver acesso local à BD)
```bash
cd backend
npm run db:schema
npm run db:seed
```

---

## 6. Scripts para Executar Schema/Seed (`backend/scripts/`)

Os ficheiros `runSchema.js` e `runSeed.js` já estão incluídos em `backend/scripts/`. Eles leem os ficheiros `.sql` da pasta `database/` e executam via `mssql`.

---

## 7. Deploy no Azure App Service

### Opção A: GitHub Actions (Recomendado - evita problema do ZIP)
1. Fazer push deste repositório para GitHub
2. No Azure App Service > **Deployment Center** > **GitHub** > Autorizar > Selecionar repo/branch `main`
3. Build provider: **GitHub Actions**
4. O workflow (`.github/workflows/deploy.yml`) copia o frontend para `backend/public` e faz deploy

### Opção B: VS Code Azure Extension
1. Instalar extensão "Azure App Service"
2. Right-click na pasta `backend` > **Deploy to Web App**

---

## 8. Configurações Pós-Deploy

### Always On
- Portal > App Service > **Configuration > General settings** > **Always On: On** (evita cold start)
- Só disponível no tier Basic ou superior

### HTTPS Only
- Portal > App Service > **Configuration > General settings** > **HTTPS Only: On**

### Startup Command
- Portal > App Service > **Configuration > General settings** > **Startup Command**:
  ```
  node server.js
  ```

---

## 9. Testar Localmente (Antes do Deploy)

```bash
cd backend

# Copiar exemplo e editar com suas credenciais REAIS (nunca commit este ficheiro)
cp .env.example .env.local 2>/dev/null || cat > .env.local << 'EOF'
DB_USER=sqladmin
DB_PASSWORD=SUA_PASSWORD_AQUI
DB_SERVER=sql-ecochef.database.windows.net
DB_NAME=sqldb-ecochef
GOOGLE_CLIENT_ID=SEU_CLIENT_ID_AQUI
GOOGLE_CLIENT_SECRET=SEU_CLIENT_SECRET_AQUI
FRONTEND_URL=http://localhost:8080
PORT=8080
NODE_ENV=development
EOF

npm install
npm run dev
# Aceder a http://localhost:8080
```

> Crie um ficheiro `.env.example` no `backend/` com placeholders para documentar as variáveis necessárias.

---

## 10. Checklist para Apresentação (Fase 3)

- [ ] Azure SQL Database criada e acessível
- [ ] Schema executado (19 tabelas)
- [ ] Seed executado (dados de teste: 3 users, ingredientes, alergias, dietas, receitas, etc.)
- [ ] App Service com variáveis de ambiente configuradas
- [ ] Google OAuth configurado com redirect URIs corretas
- [ ] Frontend com meta tag `google-client-id` (placeholder ou injetado no deploy)
- [ ] Deploy funcionando (GitHub Actions recomendado)
- [ ] Always On ativado
- [ ] Testar fluxo completo: Login Google → Dashboard → Despensa → Perfil → Admin
- [ ] Preparar queries de demonstração (ver secção 11)
- [ ] Testar proteção Admin (403 para utilizador normal)

---

## 11. Queries de Demonstração Preparadas

Execute estas no Azure Data Studio durante a apresentação:

```sql
-- 1. Receitas rápidas públicas aprovadas
SELECT Titulo, TempoPreparacao, Categoria
FROM Receita
WHERE Origem = 'Publica' AND EstadoModeracao = 'Aprovada' AND TempoPreparacao <= 20;

-- 2. Despensa do utilizador 2 ordenada por validade
SELECT i.Nome, d.Quantidade, d.Unidade, d.DataValidade
FROM Despensa_Item d
JOIN Ingrediente i ON i.IdIngrediente = d.IdIngrediente
WHERE d.IdUtilizador = 2
ORDER BY d.DataValidade;

-- 3. Receitas SEM alergénios nem ingredientes rejeitados do utilizador 2
SELECT r.IdReceita, r.Titulo
FROM Receita r
WHERE NOT EXISTS (
    SELECT 1
    FROM Receita_Ingrediente ri
    LEFT JOIN Ingrediente_Alergenio ia ON ia.IdIngrediente = ri.IdIngrediente
    LEFT JOIN Utilizador_Alergia ua ON ua.IdAlergia = ia.IdAlergia AND ua.IdUtilizador = 2
    LEFT JOIN Preferencia_Ingrediente p ON p.IdIngrediente = ri.IdIngrediente
         AND p.IdUtilizador = 2 AND p.Preferencia = 'Rejeitado'
    WHERE ri.IdReceita = r.IdReceita
      AND (ua.IdUtilizador IS NOT NULL OR p.IdUtilizador IS NOT NULL)
);

-- 4. Média de rating por receita
SELECT r.Titulo, AVG(CAST(a.Rating AS DECIMAL(3,2))) AS Media, COUNT(*) AS NAvaliacoes
FROM Avaliacao_Receita a
JOIN Receita r ON r.IdReceita = a.IdReceita
GROUP BY r.Titulo
ORDER BY Media DESC;

-- 5. Consumo de IA por dia (admin)
SELECT CAST(DataPedido AS DATE) AS Dia, COUNT(*) AS Pedidos,
       SUM(TokensEntrada + TokensSaida) AS Tokens,
       SUM(CASE WHEN Estado = 'Erro' THEN 1 ELSE 0 END) AS Erros
FROM Historico_IA
GROUP BY CAST(DataPedido AS DATE)
ORDER BY Dia DESC;

-- 6. Alertas de validade (próximos 3 dias)
SELECT u.Nome, i.Nome AS Ingrediente, d.DataValidade
FROM Despensa_Item d
JOIN Utilizador u ON u.IdUtilizador = d.IdUtilizador
JOIN Ingrediente i ON i.IdIngrediente = d.IdIngrediente
WHERE d.DataValidade BETWEEN CAST(GETDATE() AS DATE) AND DATEADD(day, 3, CAST(GETDATE() AS DATE));
```

---

## 12. Resolução de Problemas Comuns

| Problema | Solução |
|----------|---------|
| `ERROR: Failed to connect to database` | Verificar firewall do Azure SQL (IP do App Service + seu IP), credenciais nas variáveis de ambiente |
| `Google OAuth: redirect_uri_mismatch` | Adicionar URL do App Service no Google Cloud Console |
| `CORS error` | Verificar `FRONTEND_URL` no App Service settings |
| `Token inválido ou expirado` | Limpar localStorage no browser, fazer login novamente |
| `Admin button não aparece` | Verificar se `nivelAcesso = 'Administrador'` na BD para o user |
| `App Service dorme` | Ativar **Always On** (requer tier Basic+) |

---

## 13. Próximos Passos (Fase 4 - IA)

Quando a autenticação e BD estiverem a funcionar:
1. Criar recurso **Azure OpenAI** / **Azure AI Foundry**
2. Deploy modelo (GPT-4o ou disponível)
3. Adicionar variáveis: `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`
4. Implementar `POST /api/receitas/gerar` com validação de alergénios/lista negra
5. Registar em `Historico_IA` com tokens consumidos

---

## Contacto / Dúvidas
- Revisar `Planeamento_Apresentacao_Progresso_EcoChef.md` para prioridades
- SRS e Caderno de Encargos para regras de negócio
- Logs do App Service: **Log stream** no portal Azure