# EcoChef - Plataforma Inteligente de Gestão Alimentar

## Descrição
EcoChef é uma aplicação web que utiliza Inteligência Artificial para gerar receitas e planos alimentares personalizados baseados na despensa virtual do utilizador, respetando alergias, dietas e preferências alimentares.

## Arquitetura
- **Frontend**: HTML/CSS/JS puro (servido como ficheiros estáticos pelo Express)
- **Backend**: Node.js + Express
- **Base de Dados**: Azure SQL Database
- **Autenticação**: Google OAuth 2.0 (Google Identity Services)
- **IA**: Azure OpenAI (planeado para Fase 4)
- **Hosting**: Azure App Service (Linux, Node 24 LTS)

## Estrutura do Projeto
```
ecochef-project/
├── frontend/                 # Frontend estático
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── auth.js
├── backend/                  # API Node/Express
│   ├── server.js
│   ├── package.json
│   ├── config/
│   │   └── db.js
│   ├── middleware/
│   │   └── googleAuth.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── catalogoRoutes.js
│   │   ├── despensaRoutes.js
│   │   └── perfilRoutes.js
│   └── scripts/
│       ├── runSchema.js
│       └── runSeed.js
├── database/                 # Scripts SQL
│   ├── schema.sql
│   └── seed.sql
├── docs/                     # Documentação
│   └── AZURE_SETUP_GUIDE.md
└── .github/workflows/        # CI/CD
    └── deploy.yml
```

## Funcionalidades Implementadas (Fase 3)
- ✅ Autenticação Google OAuth (client-side com GIS + validação server-side)
- ✅ Sincronização automática de utilizadores na BD (cria no primeiro login)
- ✅ Perfis: Visitante, Utilizador, Administrador
- ✅ Gestão de Despensa Virtual (CRUD completo)
- ✅ Gestão de Alergias e Dietas
- ✅ Lista Negra / Preferências de Ingredientes (Rejeitado/Neutro/Preferido)
- ✅ Catálogos públicos: Ingredientes, Alergias, Dietas
- ✅ Proteção de rotas por middleware de autenticação
- ✅ Middleware de autorização Admin (403 para não-admins)
- ✅ Base de dados com 19 tabelas, constraints e dados de teste

## APIs Disponíveis

### Autenticação
| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/api/auth/verify` | Verifica ID Token Google e sincroniza utilizador |
| GET | `/api/auth/me` | Devolve utilizador autenticado |
| POST | `/api/auth/logout` | Logout (client-side) |

### Catálogos (Público - GET)
| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/ingredientes` | Lista ingredientes ativos |
| GET | `/api/ingredientes/:id` | Detalhe de ingrediente |
| GET | `/api/alergias` | Lista alergias |
| GET | `/api/dietas` | Lista dietas |

### Despensa (Protegido)
| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/despensa` | Lista itens do utilizador |
| POST | `/api/despensa` | Adiciona item |
| PUT | `/api/despensa/:id` | Atualiza item |
| DELETE | `/api/despensa/:id` | Remove item |

### Perfil (Protegido)
| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/perfil` | Perfil completo (dados, alergias, dietas) |
| PUT | `/api/perfil` | Atualiza nome, foto, alergias, dietas |
| GET | `/api/preferencias-ingredientes` | Lista preferências |
| PUT | `/api/preferencias-ingredientes` | Adiciona/atualiza preferência |
| DELETE | `/api/preferencias-ingredientes/:id` | Remove preferência |

### Admin (Protegido - Requer Admin)
| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/admin/metricas` | Métricas globais |
| GET | `/api/admin/utilizadores` | Lista utilizadores |

## Configuração Local

### Pré-requisitos
- Node.js 20+
- Azure SQL Database acessível
- Google Cloud Project com OAuth 2.0 Client ID

### Variáveis de Ambiente (.env.local no backend/)
```env
DB_USER=sqladmin
DB_PASSWORD=SUA_PASSWORD_AQUI
DB_SERVER=sql-ecochef.database.windows.net
DB_NAME=sqldb-ecochef
GOOGLE_CLIENT_ID=SEU_CLIENT_ID_AQUI
GOOGLE_CLIENT_SECRET=SEU_CLIENT_SECRET_AQUI
FRONTEND_URL=http://localhost:8080
PORT=8080
NODE_ENV=development
```

### Executar
```bash
cd backend
npm install
npm run dev
# Aceder a http://localhost:8080
```

### Base de Dados
```bash
# Executar schema e seed (requer acesso à BD)
npm run db:schema
npm run db:seed
```

## Deploy no Azure

### 1. Preparar Repositório GitHub
```bash
cd ecochef-project
git init
git add .
git commit -m "Initial commit: EcoChef backend + frontend"
git remote add origin https://github.com/SEU_USUARIO/ecochef-project.git
git push -u origin main
```

### 2. Configurar Azure App Service
1. Criar App Service (Linux, Node 24 LTS)
2. Em **Deployment Center** > GitHub > Selecionar repo/branch `main`
3. Build provider: **GitHub Actions** (cria workflow automaticamente)

### 3. Configurar Variáveis no Azure
Portal > App Service > **Configuration > Application settings**:
- `DB_USER`, `DB_PASSWORD`, `DB_SERVER`, `DB_NAME`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `FRONTEND_URL` = `https://<seu-app>.azurewebsites.net`
- `NODE_ENV` = `production`

### 4. Configurar Google OAuth
Google Cloud Console > Credentials > OAuth 2.0 Client:
- Authorized JavaScript origins: `https://<seu-app>.azurewebsites.net`
- Authorized redirect URIs: `https://<seu-app>.azurewebsites.net`

### 5. Base de Dados
Executar `database/schema.sql` e `database/seed.sql` no Azure SQL (via Azure Data Studio/SSMS)

### 6. Always On (Recomendado)
Configuration > General settings > **Always On: On** (evita cold start)

## Documentação
Ver `docs/AZURE_SETUP_GUIDE.md` para guia completo de configuração e troubleshooting.

## Equipa
- Daniel Costa (A049785)
- Rodrigo Silva (A049559)

## Licença
Projeto académico - PTSI/IS 2026/2027