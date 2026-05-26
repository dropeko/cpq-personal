# Arquitetura - smartCPQ

Este diretório contém a nova arquitetura reativa da aplicação smartCPQ. O objetivo desta refatoração é centralizar o estado da aplicação, desacoplar a lógica de negócio da interface do usuário (UI) e criar componentes de UI (Views) reutilizáveis e reativos.

## Princípios da Arquitetura

1.  **Estado Centralizado (`state/`):** Há uma única fonte da verdade para todos os dados da aplicação. Nenhum componente modifica o DOM diretamente com base em seus próprios cálculos; em vez disso, ele modifica o estado.
2.  **Fluxo de Dados Unidirecional e Lógica Pura:**
    *   Ações do usuário em uma **View** (ex: preencher um input) chamam uma função no `state/histogram/mutations.js` para atualizar os dados.
    *   O estado é atualizado, os valores derivados são recalculados (usando o `calculator.js`) e notifica todos os componentes inscritos.
    *   As **Views** recebem o novo estado e se re-renderizam para refletir as mudanças.
3.  **Componentes (Views):** Cada parte da UI é um componente (View) com uma responsabilidade clara. Eles são inicializados no `main.js` e se inscrevem para receber atualizações do estado.

## Estrutura de Arquivos

A arquitetura foi projetada para ser altamente testável, isolando a lógica de negócio em funções puras. Para mais detalhes sobre a nossa filosofia de testes, consulte o arquivo `TESTING.md`.

A seguir, uma descrição da função de cada arquivo e diretório principal:
```
src/
├── core/                       <- Lógica de negócio pura, sem acoplamento com UI
│   ├── calculator.js           <- Módulo central com todas as regras de cálculo financeiro, recebe estado e retorna derivados
│   ├── csvExporter.js          <- Gera arquivo CSV a partir do estado atual
│   ├── histogramExporter.js    <- Gera arquivo de histograma (.jsonc) do estado completo
│   └── histogramImporter.js    <- Lê e valida arquivo de histograma para carregar no estado
|
├── services/                   <- Módulos que orquestram funcionalidades e interações externas
│   ├── apiService.js           <- Responsável pelas requisições para o backend
│   ├── authService.js          <- Gerencia a autenticação do usuário
│   ├── dataService.js          <- Responsavel por buscar valores (salarios, outros custos, etc.)
│   ├── businessService.js      <- Gerencia os negócios do usuário
│   └── documentService.js      <- Gerencia os documentos do usuário
|
├── state/                      <- Serviço de estado centralizado (coração da arquitetura)
│   ├── index.js                <- Ponto de entrada do módulo de estado
│   ├── mutations.js            <- Funções que modificam o estado
│   ├── mutations.test.js       <- Testes para as mutações
│   ├── schema.js               <- Define a estrutura do estado
│   ├── subscriptions.js        <- Gerencia inscrições das Views para atualizações
│   └── utils.js                <- Funções auxiliares para a pagina do histograma
|
├── views/                      <- Componentes de UI (cada View gerencia uma parte da interface)
│   ├── histogram/              <- Tudo relacionado à página histograma
│   │   ├── ActionsView.js      <- Botões de ação globais (Gerar preço, Exportar, etc.)
│   │   ├── AccessModalView.js  <- Responsável pelo modal de compartilhamento de propostas
│   │   ├── BdiModalView.js     <- Modal para edição dos itens do BDI
│   │   ├── FinalTotalsView.js  <- Card "Resumo final do projeto" com totais e custos
│   │   ├── HeaderView.js       <- Cabeçalho da página
│   │   ├── HistogramControlsView.js <- Controles da grade principal (funções, pesquisa, colunas)
│   │   ├── HistogramView.js    <- Tabela principal (histograma) e entrada de dados
│   │   ├── LaborSummaryView.js <- Card "Resumo de mão de obra"
│   │   ├── LogisticsModalView.js <- Modal para custos de logística por função
│   │   ├── GeneralLogisticsView.js <- Card para custos gerais de logística
│   │   ├── LogisticsSummaryView.js <- Card de resumo "Custos logísticos"
│   │   ├── MarginView.js       <- Card "Margem de lucro" (adicionado baseado na descrição)
│   │   ├── OtherCostsView.js   <- Card "Outros custos do projeto" com catálogo
│   │   ├── RatesModalView.js   <- Modal para edição de salários por função
│   │   └── SaleCostView.js     <- Card "Cálculo do custo de venda"
│   ├── login/                  <- Tudo relacionado à página de login
│   │   ├── loginView.js        <- Gerencia a página de login
│   │   ├── confirmEmailView.js <- Gerencia a página de confirmação de email
│   │   ├── resetPasswordView.js <- Gerencia a página de resetar senha
│   │   ├── forgotPasswordView.js <- Gerencia a página de esqueci senha
│   │   └── signup.js           <- Gerencia a página de cadastro de usuário
│   ├── proposal/
│   │   └── ProposalView.js                   
│   └── shared/                 <- Componentes compartilhados entre views
│       └── SideBarView.js      <- Sidebar dinâmica baseada nas propostas do usuário (contem toda lógica interna)
|
├── home.js                     <- Gerencia lógica da pagina inicial da aplicação
├── router.js                   <- Gerencia lógica de roteamento e proteção de rotas
├── histogram.js                <- Gerencia a logica do histograma
└── README.md                   <- Documentação principal
```

## Módulo de Testes

A aplicação utiliza o [Jest](https://jestjs.io/) para testes unitários. Os testes estão localizados no mesmo diretório que o arquivo que está sendo testado, com o sufixo `.test.js`.

Para rodar os testes, utilize o comando:

```bash
npm test
```