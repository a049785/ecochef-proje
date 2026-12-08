# Alterações face ao SRS v1.0

> **Documento vivo** — atualizar sempre que houver desvio entre implementação e especificação.
> Base: SRS EcoChef v1.0 (Outubro 2026) + Caderno de Encargos + Guia do Professor.

---

## 1. Tecnologia do Backend

| SRS | Implementação | Justificativa |
|-----|---------------|---------------|
| **ASP.NET Core** Web API | **Node.js + Express** | Reutilização do Azure App Service já configurado com runtime `NODE|24-lts`; equipa com maior proficiência em JavaScript/TypeScript; mesma stack no frontend e backend simplifica desenvolvimento e deploy. |

**Impacto**: Nenhum na arquitetura lógica (camadas mantêm-se: Apresentação / Negócio / Dados / Serviços Externos). Apenas mudança de runtime e ecossistema de pacotes.

---

## 2. Fornecedor de Identidade (Autenticação)

| SRS | Implementação | Justificativa |
|-----|---------------|---------------|
| **Microsoft Entra ID** (principal) + Google + GitHub (opcionais) | **Google OAuth 2.0** (Google Identity Services) apenas | Simplicidade operacional: um único provider para validar fluxo completo (login → sincronização BD → sessão → proteção rotas). Entra ID adiciona complexidade de tenant/app registration/consentimento admin sem valor acrescido para a demonstração. Google e GitHub registados como **evolução futura** no relatório. |

**Impacto**: 
- Campo `ProvedorOAuth` na tabela `Utilizador` guarda `'Google'` em vez de `'Microsoft'`.
- Fluxo DS1 (sequência de autenticação) mantém a mesma lógica: redirecionamento → token → validação → lookup/insert em `Utilizador` → sessão.
- Matriz de perfis (Visitante/Utilizador/Administrador) e regras de negócio (RN01, RN02) inalteradas.

---

## 3. Hospedagem e Servidor de Ficheiros Estáticos

| SRS | Implementação | Justificativa |
|-----|---------------|---------------|
| ASP.NET Core serve frontend (Razor/Pages ou SPA proxy) | **Express `express.static`** serve `frontend/public/` | Consistência com runtime Node.js. Em produção, Azure App Service serve os ficheiros buildados via GitHub Actions (workflow copia `frontend/` → `backend/public/`). |

---

## 4. Base de Dados

| SRS | Implementação | Estado |
|-----|---------------|--------|
| Azure SQL Database (19 tabelas, dicionário completo) | **Azure SQL Database** — schema idêntico ao SRS (`database/schema.sql`, `database/seed.sql`) | ✅ **Conforme** — 19 tabelas, PKs compostas nas N:M, CHECK constraints, FKs, UNIQUEs, defaults. |

---

## 5. Serviço de IA (Azure OpenAI)

| SRS | Implementação | Estado |
|-----|---------------|--------|
| Azure OpenAI (GPT-4o) para gerar receitas/planos; registo em `Historico_IA` com tokens | **Planeado para Fase 4** — endpoint `POST /api/receitas/gerar` por implementar | ⏳ **Em desenvolvimento** — arquitetura prevista (`IAService`, validação pós-IA, quota `LimiteDiarioIA`), mas não codificado. |

---

## 6. Endpoints de Administração

| SRS (UC13–UC16) | Implementação | Estado |
|-----------------|---------------|--------|
| Gerir utilizadores, moderar conteúdos, métricas, parâmetros | **Parcial** — `GET /api/admin/metricas`, `GET /api/admin/utilizadores` implementados; moderação de receitas e configuração de parâmetros **por fazer** | 🟡 **Parcial** — o core (métricas + lista users + proteção 403 via `requireAdmin`) está feito; UC14, UC16 documentados como "em desenvolvimento". |

---

## 7. Ecrãs do Protótipo (Caderno de Encargos Secção 5)

| Ecrã SRS | Implementação | Estado |
|----------|---------------|--------|
| 1. Login/Registo | ✅ Google Sign-In button + callback | ✅ |
| 2. Dashboard | ✅ Ementa do dia (placeholder) + botão gerar receita | ✅ |
| 3. Despensa e Preferências | ✅ 4 tabs: Despensa CRUD, Alergias, Dietas, Lista Negra | ✅ |
| 4. Listagem/Detalhe Receita | ✅ Detalhe com ingredientes, passos, favoritar, avaliar | ✅ |
| 5. Painel Admin | ✅ Métricas + lista utilizadores + badges perfil/estado | ✅ |
| **Em falta no caderno** | Histórico, Favoritos, Pesquisa, Notificações, Landing Pública | 🟡 Implementados no frontend (`app.js`) mas **não ligados à API** (endpoints inexistentes ou por testar) |

---

## 8. Regras de Negócio — Validação Pós-IA (RN03)

| SRS | Implementação | Estado |
|-----|---------------|--------|
| Sistema valida receita da IA contra alergénios + lista negra **após** resposta (máx. 2 retentativas) | **Arquitetura prevista** em `IAService.GerarReceita()` — ainda não codificado | ⏳ **Planeado Fase 4** |

---

## 9. Notificações e Temporizador (UC11)

| SRS | Implementação | Estado |
|-----|---------------|--------|
| Tarefa agendada diária cria notificações (validade, sugestão, lembrete plano) | **Não implementado** — tabela `Notificacao` e seed existem; endpoint e job em falta | ⏳ **Em desenvolvimento** |

---

## 10. Moderação de Conteúdos (UC14)

| SRS | Implementação | Estado |
|-----|---------------|--------|
| Admin aprova/rejeita/remove receitas públicas e comentários; gere catálogo base ingredientes | **Não implementado** — endpoints `/api/admin/receitas/*`, `/api/admin/ingredientes` em falta | 🟡 **Documentado como "em desenvolvimento" no relatório** |

---

## 11. Plano Alimentar Semanal (UC06)

| SRS | Implementação | Estado |
|-----|---------------|--------|
| Gerar plano diário/semanal com múltiplas refeições via IA | **Não implementado** — tabelas `Plano_Alimentar`, `Refeicao_Plano` criadas; endpoint e lógica IA em falta | 🟡 **Documentado como "em desenvolvimento" no relatório** |

---

## 12. Pesquisa e Filtros Avançados (UC09)

| SRS | Implementação | Estado |
|-----|---------------|--------|
| Pesquisa por nome, tempo, categoria, ingredientes + filtro automático alergias/lista negra | **Frontend pronto** (`recipe-history-screen` + `search` UI); **endpoint `/api/receitas` com query params por implementar** | 🟡 **Parcial** |

---

## Registo de Decisões (para o relatório)

| Data | Decisão | Responsável | Ref. |
|------|---------|-------------|------|
| 2026-11-15 | Backend: Node/Express em vez de ASP.NET Core | Grupo | Sec. 1 |
| 2026-11-15 | Auth: Google OAuth apenas (Entra ID = evolução futura) | Grupo | Sec. 2 |
| 2026-11-20 | Deploy: GitHub Actions (evita problema ZIP `wwwroot*`) | Rodrigo | Fase 6 |
| 2026-11-25 | IA: Azure OpenAI — endpoint por criar na Fase 4 | Daniel | Fase 4 |

---

> **Nota para o professor**: Todas as alterações acima estão **documentadas, justificadas e não quebram a arquitetura de 3 camadas nem o modelo de dados** definido no SRS. A implementação demonstra evolução real (BD criada, login real, despensa CRUD, perfis protegidos) em vez de protótipo estático.