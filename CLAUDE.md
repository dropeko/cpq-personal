# CLAUDE.md — smartCPQ (CPQ-3.0)

Memória de arquitetura do projeto. Aplicação interna tipo **CRM/CPQ** (Configure–Price–Quote) usada pelo setor **Comercial** (e Engenharia/Operações) do ISQ Brasil para montar **memoriais descritivos / propostas** (histograma, cronograma, QQP, proposta técnica, ciclo financeiro) a partir de oportunidades ("negócios"), versionar documentos, consolidar e exportar.

> Convenção: caminhos e identificadores em inglês (como no código); explicações em PT-BR. Os arquivos `MANUAL_*.md`, `README.md`, `ROTEIRO_*.md` são documentação de produto e estão **defasados** vs. o código real (faltam módulos: ciclo financeiro, faturamento, operações, multi-admin, crosschecking IA). Sempre confirmar no código.

---

## 1. Stack e como roda

- **Backend**: Node (ESM, `"type": "module"`) + **Express 5** + **Mongoose 8** (MongoDB). Entrada: `backend/index.js`. Scripts: `npm run dev` (node --watch) / `npm start`.
  - Deps-chave: `jsonwebtoken` + `bcrypt` (auth app), `@azure/msal-node` (Microsoft Graph), `express-session` + `connect-mongo` (sessão Graph), `openai` (**único provedor de IA**), `unpdf` (extração de texto de PDF), `multer` (upload), `nodemailer` (e-mail), `winston` (`utils/logger.js`).
- **Frontend**: **Vanilla JS, ES modules, SEM build/framework**. Páginas estáticas `frontend/public/*.html` importam módulos de `frontend/src/`. Dev server: `frontend/dev-server.js` (`npm start`). Testes: **Jest** (`frontend/src/**/*.test.js`).
- **shared/**: lógica de cálculo compartilhada front/back — `shared/histogram/calculator.js`, `shared/laborCharges.js` (encargos trabalhistas). É a fonte de verdade dos cálculos de mão de obra; o front tem cópia em `frontend/src/utils/laborCharges.js`.
- **Infra**: `docker-compose.yml` sobe `mongo:7`, `backend` (porta 3000), `frontend` (nginx porta 80→8080). Em produção o backend também serve o frontend estático (ver §3). Deploy AWS EC2 documentado no README. App em prod: `http://cpq.isqbrasil.com.br:8080`.

### Servir o frontend (importante)
`backend/index.js` serve estáticos de `frontend/src` em `/src` e `frontend/public` em `/public` e na raiz, com **SPA fallback** que devolve `dashboard.html` para qualquer rota não-API sem extensão. Ou seja: as páginas são acessadas como `/public/<pagina>.html` e os módulos JS como `/src/...`.

---

## 2. Modelo de domínio (núcleo — entender bem antes de implementar)

Hierarquia central: **User → Business → Document → Version(polimórfica)**.

- **User** (`models/userModel.js`, coll. `users`)
  - `firstName/lastName/email(unique)`, `private.{password(bcrypt), confirmationCode, isConfirmed, resetPasswordToken/Expires}` (campo `private` é removido no `toJSON`).
  - `role: 'user'|'admin'`, `team` (enum, ver §6), `permission`/`editPermission` (negócios), `contractPermission`/`contractEditPermission` (contratos), `pageAccess: [String]`.
  - Permissões individuais são **overrides**; se ausentes, herdam da política do time (ver §6). `admin` ignora tudo.

- **Business** (`models/businessModel.js`, coll. `businesses`) = oportunidade/"negócio"/deal.
  - `owner(User, req)`, `client`, campos `ploomes*` (espelho do CRM: clientId/Name/Document, dealId/Title/Amount/Contact), `title`, `description`, `serviceExecutionPlace`, `team` (default `'Comercial'`), `interactionNotes: [Mixed]` (registros embutidos), `date`, `others: Mixed`.
  - **Não** tem flag de consolidação (isso vive no Document).

- **Document** (`models/documentModel.js`, coll. `documents`) = uma proposta/documento dentro do negócio.
  - `type: 'histogram'|'cronogram'|'tecproposal'|'qqpsimplificada'|'ciclofinanceiro'` (req).
  - `owner(User)`, `business(Business, req)`, `title`, `description`, `access: [User]` (compartilhamento além do owner).
  - `consolidated: Mixed` (default `false`) — marca versão oficial.
  - `includeInTotal: Boolean` (default `true`) — **"Contabiliza preço no total do negócio"**; controla se o doc soma no total consolidado do negócio.
  - `versions: [ObjectId refPath 'versionModel']` + `versionModel: enum('HistogramVersion'|'CronogramVersion'|'TecProposalVersion'|'QqpSimplificadaVersion'|'FinancialCycleVersion')` → **referência polimórfica** para a coleção de versão correta.
  - timestamps.

- **Version models** (1 por tipo de doc; é onde mora o conteúdo real):
  - `histogramVersionModel.js`: grade dia-a-dia. `pricing{mode:'fixed'|'daily', dailyCount}`, `grid{baseDate, shiftMode:'day'|'night'|'both', additional:'none'|'hazard_pay'|'offshore_work', extrasVisibility, columns[{id,date,typeHours ex.DU8/NO6}], rows: Map<roleKey,{role,label,regime CLT/PJ,workplace field/office,workers,days,extras{integracao,mobilizacao,desmobilizacao},data: Map<"colId_dayType",Number>}>}`, `costs` (costsSchema).
  - `cronogramVersionModel.js`: tarefas/Gantt. `grid{baseDate,hoursPerDay,durationMode:'sum'|'max', cols[{id,kind:'labor'|'otherCost',role,regime,unitPrice,linkToColId,multiplier...}], rows[{id,name,place,stage,predecessor}], cellDays: Map<"rowId_colId",dias>}`, `costs`.
  - `qqpSimplificadaVersionModel.js`: cotação rápida por linha. `rows[{code,description, labor{baseSalary,chargesPct=69}, logistics{lodging,vehicleRental,fuel,transfer,food}, supplies{consumables,lifeInsurance,epi=15,aso=3.56,healthPlan=19}, bdi{isqPct=59,thirdPct=40}}]`.
  - `tecProposalVersionModel.js`: narrativa. `num`, `requester{}`, `team{analyst,technician}`, `narrative{briefDescription,serviceDescription,objetives,scope,outOfScope,methodology,deliverables,assumptions}`, `responsabilities{provider,client}`, `commercial{deadline,mobilization,contract,workHours,price}`.
  - `financialCycleVersionModel.js`: fluxo de caixa. `parameters{taxaJurosMes,taxaAplicacaoMes,fatorROL}`, `costs[{descricaoConta,prazoMedioPagamentoDias=30,custoPrevisto,dataFatoGerador,numeroRepeticoes}]`, `revenues[{bm,dataApresentacaoBM,valorBM_ROB,prazo...Dias}]`, `priceSimulation{valorFinanciado,prazoMeses=12,taxaAnualCET=12}`.
  - **costsSchema** (`models/costsSchema.js`, embutido em histogram/cronogram): `rates: Map`, `otherCosts[]`, `rateio[]`, `bdi{isq[],ter[]}`, `laborChargesItems[]`, `pis_tax`, `portal_tax`, `rowLog: Map`, `generalLog{items[]}`.

- **Outros models**: `operationProjectModel.js` (projetos de execução, `billingTickets[]` de medição, `requiredActions{}`, assinatura de reunião de abertura, `linkedBusinessId`), `lessonModel.js` (lições aprendidas + `classification{categoria,sub_categoria,justificativa}` da IA), `teamAccessPolicyModel.js` (política por time, ver §6), `repositoryModel.js`/`fileMetadataModel.js`/`repoSyncStateModel.js` (SharePoint), `dataModel.js` (**versionamento temporal** de catálogos: SalaryVersion/OtherCostVersion/KitVersion com `effectiveDate`), `interactionNoteImageModel.js`, `secondBrainModel.js`.

### Ciclo de vida documento/versão
1. `POST /documents` cria Document (sem versão ou com versões iniciais). 2. `POST /documents/:id` adiciona nova versão (persiste no *VersionModel certo, faz push em `versions`). 3. `PUT /documents/version/:versionId` edita conteúdo da versão. 4. `PUT /documents/:id` edita metadados (title, `consolidated`, `includeInTotal`). 5. `DELETE` documento (cascateia versões) ou versão isolada. O total do negócio soma docs com `includeInTotal=true`.

---

## 3. Backend — rotas e camadas

Camadas: **routes → controllers → services → models** (+ `middleware/`, `utils/`). Montagem em `backend/index.js`:

| Prefixo | Arquivo | Auth | Notas |
|---|---|---|---|
| `/users` | userRoutes | público (signup/login/confirm/forgot/reset) + `requireAuth` (info/profile/activity) + `requireAuth+requireAdmin` (`/admin/*`) | login emite JWT; admin gere usuários, **team-policies**, relatórios de atividade |
| `/businesses` | businessRoutes | `requireAuth` | CRUD + cartão **SharePoint** (`/:id/sharepoint/*`) + **crosschecking IA** (`POST /:id/crosschecking/md/upload`, com `mdUploadMiddleware`) |
| `/operation-projects` | operationProjectRoutes | `requireAuth` + `requirePageAccess('operations')` | projetos, billing tickets, assinaturas, SharePoint |
| `/documents` | documentRoutes | `requireAuth` | ciclo documento/versão (§2) |
| `/data` | dataRoutes | `requireAuth` (leitura catálogos) + `requireAdmin` (`/admin/*`) | salaries/other-costs/kits, proposal-patterns, proposal-documents (upload PDF/Word), assistant-settings, export histograma |
| `/crm` | ploomesRoutes | `requireAuth` | `GET /Contacts`, `GET /Deals` (proxy Ploomes) |
| `/ai` | aiRoutes | `requireAuth` | **só** `GET /hotels` (SerpApi) hoje |
| `/lessons` | lessonRoutes | `requireAuth` + `requirePageAccess('lessonsLearned')` | CRUD lições |
| `/api/graph/auth` | graphAuthRoutes | sessão MSAL + `basicRateLimit` | login/callback/logout/me OAuth Microsoft |
| `/api/repos` | repositoryRoutes | `requireAuth` + `requirePageAccess('onlineRepository')` (+ Graph) | explorador SharePoint |
| `/api/webhooks` | graphWebhookRoutes, ploomesWebhookRoutes | token/validação própria | `POST/GET /graph`, `POST /ploomes` |

- **`/uploads/interaction-notes`** → `uploadRoutes` (imagens de notas em disco local, dir via `INTERACTION_NOTES_IMAGES_DIR`). `/uploads/mds` estáticos (PDFs de MD em `backend/mds/<businessId>/`).
- **secondBrainRoutes está COMENTADO** em `index.js` (linha ~180): feature Second Brain **dormiente/não montada**.

### Middleware (`backend/middleware/`)
- `requireAuth.js`: lê `Authorization: Bearer <jwt>`, `jwt.verify(token, JWT_SECRET)`, carrega `User` por `decoded.id`, popula `req.user`; 403 se inválido.
- `requireAdmin.js`: `req.user.role === 'admin'`.
- `requirePageAccess.js`: usa `hasPageAccess(user, pageKey)` (admin sempre passa).
- `graphRequireAuth.js`: valida **sessão** Microsoft (não JWT), injeta `req.graphAccessToken`.
- `basicRateLimit.js`: rate limit em memória por IP/path (window/max via env).

### Services principais (`backend/services/`)
- **IA (OpenAI)**: `crosscheckingMdService.js` (analisa PDF de Memorial Descritivo → extrai mão de obra, técnicas, logística, prazos; usa `pdfTextExtractorService` + `mdServiceCatalogService` + `assistantInstructionService` + `assistantSettingsService`; trunca em ~80k chars), `lessonClassificationService.js` (classifica lição em categoria/subcategoria), `secondBrainService.js` (Assistants API, dormiente).
- **Microsoft Graph/SharePoint**: `msGraphAuthService.js` (MSAL: tokens delegated/application, cache em sessão), `graphApiService.js` (client REST Graph v1.0: sites/drives/items/upload/preview/move), `repositoryService.js` (bootstrap repo padrão via env), `graphDeltaSyncService.js` (polling delta em background + webhook).
- **Ploomes**: `ploomesWebhookService.js` (valida secret, cria Business a partir de deal novo).
- **Catálogos/cálculo**: `catalogService.js` (salaries/otherCosts/kits versionados), `histogramAiExportService.js` (normaliza versão p/ cálculo usando `shared/histogram/calculator.js`), `proposalPatternService.js` (templates de proposta).

### Seed (`backend/data/importData.js`)
No boot (após conectar Mongo) faz upsert versionado de `SALARIOS.json`, `OUTROS_CUSTOS.json`, `KITS_TECNICAS.json` (cria nova *Version só quando muda). Catálogo de serviços IA em `md-service-catalog.json`; config do assistente em `assistant-settings.json`; templates em `data/proposal-patterns/*.json` + `manifest.json`.

---

## 4. Frontend — arquitetura

### Padrão por página
Cada `public/<pag>.html` carrega um único entry `src/<pag>.js` (ex.: `histogram.js`, `business.js`, `cronogram.js`, `qqpsimplificada.js`, `tecproposal.js`, `ciclofinanceiro.js`, `operations.js`, `admin*.js`). O entry: chama `router.initialize()` (gate de auth/permissão) → lê `?id=` → busca dados via service → carrega no **state slice** → instancia **Views** → `state.subscribe(render)` → `state.initialize()`.

### Roteamento/gate (`src/router.js`)
- Sem auth e fora de `PUBLIC_GUEST_PAGES` → redireciona p/ `/public/login.html`. Autenticado em página de auth → vai p/ primeira app path acessível.
- `APP_PATH_PRIORITY`: dashboard, all-clients, all-business, operations, faturamento, licoes-aprendidas, repository-explorer. `authService.canAccessPath()` decide; `refreshUserMeta()` revalida permissões na API; bloqueio → fallback ou logout.

### Gerência de estado (CORAÇÃO do app) — `src/state/<modulo>/`
Cada slice (`histogram`, `cronogram`, `qqpsimplificada`, `tecproposal`, `ciclofinanceiro`, `business`) tem 5 arquivos:
- **`schema.js`** → `getInitialState()` (forma do estado).
- **`mutations.js`** → funções **puras** `mutationName(state, ...args)` (mutam direto, sem async/side-effects). Usam `deepMerge` p/ preservar chaves de schemas antigos.
- **`calculator.js`** → `runCalculations(state)` retorna valores derivados; resultado é mesclado em `state.derived` (recalculado, **não persistido**).
- **`subscriptions.js`** → pub/sub: `subscribe(cb)` registra, `notify(state)` faz broadcast de `structuredClone(state)`.
- **`index.js`** → store singleton: `_state` privado; expõe `getState()` (clone seguro), `subscribe`, e cada mutação **embrulhada** por `withNotify` (muta+notifica) ou `withRecalculateAndNotify` (muta + `recomputeDerivedState()` + notifica). Expõe `window._appState`/`window.state` p/ debug.

Fluxo: View chama `state.updateCell(...)` → mutação pura muta `_state` → recalcula `_state.derived` → `notify` → todas as Views inscritas re-renderizam. **Padrão obrigatório ao adicionar features**: nova ação = mutação pura em `mutations.js` + (se altera números) entrada em `calculator.js` + método embrulhado em `index.js`; Views só leem `getState()` e reagem no `subscribe`.

### Views (`src/views/`)
Organizadas por módulo: `histogram/` (HistogramView grade + Controls + LaborSummary/Logistics/OtherCosts/FinalTotals/SaleCost/Margin/BDI/RowSettings/FunctionSearch/GeneralLogistics modais), `cronogram/`, `qqpsimplificada/`, `proposal/` (ProposalView + proposalExport/Bindings/PreviewPagination/Renderers/RichText/CommercialUtils/Constants), `ciclofinanceiro/`, `business/` (AccountControlMatrixView, BusinessNotesView, **CrosscheckingView/CrosscheckingPipelineView**), `login/`, `shared/` (SidebarView, HeaderView, ActionsView=barra de ações, BusinessWizardView/NewBusinessModalView, + modais NewVersion/SaveAs/DuplicateQuote/Rates/Access/InteractionNotes/LogisticsWebhook).
- Render via **template strings + DOM** (`utils/dom.js`: `$`, `$$`, `insertContent(id, 'shared/x.html')` que faz fetch do partial em `public/shared/*.html`, injeta e aplica i18n).

### Services (`src/services/`)
- `apiService.js`: wrapper `fetch`. Resolve base URL (localhost:3000 / `/api` / `window.__CPQ_API_BASE_URL`), injeta `Authorization: Bearer`, **retry em 502/503/504**, em 401/403 chama `authService.logout()`. Helpers `.get/.post/.put/.delete/.raw` e namespaces `.user/.business/.document/.data/.crm/.lessons/.operationProject/.uploads`.
- `authService.js`: token em `localStorage` (`smartCPQ_auth_token`) + metadados (role/team/permissões/pageAccess). `canAccessPath()` com `PATH_ACCESS_MAP`; `refreshUserMeta()`.
- Demais: `businessService`, `documentService`, `dataService` (salaries/other-costs), `businessSharePointService` (tabs `comercial-entradas|comercial-saidas|operacoes-entradas|operacoes-saidas`), `ploomesService`, `logisticsWebhookService`, `serpApiService`, `repositoryExplorerService`, `lessonService`, `operationProject*`, e trackers de atividade (`pageActivityService`, `userActivityService`, `documentActivityTracker`).

### Utils/export e libs
`utils/`: exporters `xlsxExporter` (SheetJS), `csvExporter`, `jsonExporter`/`jsonImporter` (backup do estado), `htmlExporter` + `histogramPngExporter` (html2canvas). Libs em `public/vendor/`: `xlsx.full.min.js`, `jspdf.umd.min.js`, `html2pdf.min.js`, `html2canvas.min.js`, `docxtemplater.js`+`pizzip.min.js` (DOCX da proposta técnica). Cálculo: `utils/laborCharges.js`, `utils/accountControl.js`, `utils/cronogramTasks.js`. Infra: `deepMerge`, `storage`, `dom`, `misc`, `roleLabels`, `businessScope`.

### i18n (`src/i18n/`)
`index.js` + `locales/{pt-BR,en-US,es-ES}.js`. Locale em `localStorage` (`smartcpq.locale`), override `?lang=`. HTML usa `data-i18n[-html|-placeholder|-title|-aria-label|-alt|-value]` e `data-i18n-params`; `applyTranslations()` roda no `insertContent` e via MutationObserver. Extração: `npm run i18n:extract` (gera `public/locales/*.auto.json`).

---

## 5. Integrações externas

- **Auth do app (JWT)**: login `POST /users/login` → JWT (`JWT_SECRET`, `JWT_EXPIRES_IN`=8h) → front guarda em localStorage → `apiService` manda Bearer → `requireAuth` valida. Signup exige confirmação de e-mail (`nodemailer`); forgot/reset por token.
- **Microsoft Graph/SharePoint (separado do JWT)**: OAuth MSAL com **cookie de sessão** (`express-session` + `connect-mongo`, cookie `path:/api`, httpOnly). Fluxo `/api/graph/auth/login → callback`. Explorador `/api/repos/*`; cartão por negócio `/businesses/:id/sharepoint/*` (estrutura `NegociosCPQ/<businessId>/{Comercial,Operacoes}/{Entradas,Saidas}`). Sync delta em background + webhook `/api/webhooks/graph`. Env: `TENANT_ID/CLIENT_ID/CLIENT_SECRET/REDIRECT_URI`, `SHAREPOINT_*`, `DRIVE_ID`, `BUSINESS_FILES_ROOT_FOLDER_NAME`.
- **Ploomes (CRM)**: proxy `/crm/Contacts|Deals` (`PLOOMES_USER_KEY`). **Webhook** `POST /api/webhooks/ploomes` (valida `PLOOMES_WEBHOOK_SECRET`, filtra `PLOOMES_TARGET_PIPELINE_IDS`, resolve owner via `PLOOMES_WEBHOOK_OWNER_ID/EMAIL`) → cria Business automaticamente quando deal nasce no Ploomes. Wizard de negócio usa Contacts/Deals para autocompletar.
- **OpenAI (única IA)**: `OPENAI_API_KEY` (+ `SECONDBRAIN_ASSISTANT_ID` p/ feature dormiente). Usado em: crosschecking de MD (chat completions, instruções em `assistant-instructions/crosschecking-md-labor.md` e `crosschecking-pricing-comparison.md` + catálogo `md-service-catalog.json`), classificação de lições.
- **SerpApi**: `GET /ai/hotels` (`serpApiController`) — busca hotéis (google_hotels) p/ custo de hospedagem em logística.

---

## 6. Permissões e times (utils/access.js + utils/teamOptions.js)

- **Times** (canônicos, com variantes de armazenamento normalizadas): `Analistas comerciais`, `Adm comercial`, `Analistas Engenharia`, `Adm Engenharia`, `Analistas Operacoes`, `Adm Operacoes`, `Adm`, `Adm master`, `Geral`. Business team default `'Comercial'`.
- **Permissões de negócios/contratos** (3 níveis): `Apenas seus negocios` / `Apenas negocios da sua equipe` / `Todos os negocios` (e equivalentes "contratos"). Separadas em leitura (`permission`/`contractPermission`) e edição (`editPermission`/`contractEditPermission`).
- **pageAccess**: `['dashboard','allBusinesses','operations','lessonsLearned','onlineRepository']` (com aliases PT, ex. `operacoes→operations`).
- **Resolução**: `admin` → tudo. Senão: override individual do User; se ausente, **TeamAccessPolicy** (coleção, cache 30s; defaults em `TEAM_ACCESS_POLICIES`). Filtros de query construídos por `buildBusinessScopeFilter`/`buildBusinessEditScopeFilter`/`buildContract*` (retornam `{}` p/ "todos", `{owner:_id}` p/ "seus", ou `$or` por time/owner legado).
- **Admin de times**: `GET/PUT /users/admin/team-policies[/:team]`. Telas admin: `admin-users.html`, `admin-general.html`, `admin-patterns.html`.

---

## 7. Convenções e armadilhas ao implementar

- **Front sem build**: editar `src/*.js` reflete direto; nada de transpile. Manter ESM e imports relativos com extensão `.js`.
- **Sempre seguir o padrão de estado** (§4): mutação pura → calculator (se números) → método embrulhado no `index.js` → View reage no `subscribe`. Nunca mutar estado dentro da View nem fazer fetch em mutação.
- **Cálculo de mão de obra/encargos** vive em `shared/` — alterar lá (e replicar em `frontend/src/utils/laborCharges.js` se necessário) para manter front/back coerentes; há testes Jest (`*.test.js`) em histogram/ciclofinanceiro — rodar `cd frontend && npm test`.
- **Documento polimórfico**: ao criar tipo novo ou campo de versão, atualizar enum `type`+`versionModel` no `documentModel.js`, criar/editar o *VersionModel e o controller de versão.
- **Dois sistemas de auth distintos**: JWT (app) ≠ sessão MSAL (Graph). Não misturar; rotas Graph usam cookie de sessão.
- **Catálogos são versionados por data** (`effectiveDate`): editar via endpoints admin `/data/admin/catalogs` (não escrever direto no Mongo); `importData.js` só cria versão nova quando o JSON muda.
- **`includeInTotal`** controla o "Contabiliza preço"; **`consolidated`** marca versão oficial — ambos no Document, não no Business.
- **Second Brain está desligado** (rota comentada); IA ativa de fato = crosschecking de MD e classificação de lições.
- **Docs `MANUAL_*`/`README` estão defasados** — código é a fonte de verdade.
- **Git**: desenvolver na branch `claude/practical-hopper-Dhany`; não criar PR sem pedido explícito.
