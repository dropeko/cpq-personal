# Relatório de Commits e Alterações Principais - Últimos 15 Dias

Período analisado: 22/04/2026 a 07/05/2026  
Branch analisada: `dev`  
Base do levantamento: `git log --since='15 days ago'`  
Total: 12 commits, 64 arquivos alterados, 9.669 inserções e 2.312 remoções

## Resumo executivo

Nos últimos 15 dias, o desenvolvimento concentrou-se em cinco frentes principais:

1. Evolução do módulo de propostas, com pré-visualização paginada, renderização de documentos, exportação para PDF e separação de responsabilidades em novos arquivos utilitários.
2. Criação e integração do catálogo de serviços MD, incluindo JSON estruturado, serviço dedicado e uso no fluxo de crosschecking.
3. Reforço do pipeline de crosschecking MD e pricing, com novas instruções para o assistente, validações, mensagens de erro e melhorias de interface.
4. Refatoração dos cálculos de histograma e encargos trabalhistas, movendo lógica compartilhada para `shared/` e ajustando testes.
5. Melhorias de infraestrutura e estabilidade, incluindo nova tentativa automática para erros de gateway, resolução de URL de frontend, ajustes de Docker e compatibilidade de polyfill.

## Linha do tempo dos commits

| Data | Commit | Autor | Resumo |
| --- | --- | --- | --- |
| 06/05/2026 | `98e5d24` | Peterson | Melhorias na tabela de negócios, com ordenação, filtros e tratamento de dados. |
| 06/05/2026 | `c7c2a30` | Peterson | Evolução do crosschecking MD, logística, validações, mensagens de erro e interface do pipeline. |
| 05/05/2026 | `0736df5` | Peterson | Novo fluxo de instruções do assistente e reforço da análise de pricing. |
| 05/05/2026 | `a8ae03a` | Peterson | Melhorias no `CrosscheckingPipelineView`, formatações, modais e suporte no backend. |
| 04/05/2026 | `05440ab` | Peterson | Refatoração de encargos trabalhistas e introdução de cálculos compartilhados de histograma. |
| 04/05/2026 | `34d7069` | Peterson Neves | Normalização de versões e tratamento de erro na exportação de cálculos do histograma por IA. |
| 28/04/2026 | `1954fff` | Peterson Neves | Simplificação da resolução da URL base da API em hosts loopback. |
| 28/04/2026 | `e3c2f1d` | Peterson Neves | Uso de `resolveFrontendAppUrl` para gerar URL de reset de senha. |
| 28/04/2026 | `f8ecc96` | Peterson Neves | Nova tentativa automática para erros de gateway nas requisições de API. |
| 28/04/2026 | `3adbda1` | Peterson Neves | Atualização dos cálculos de custo de mão de obra e das asserções dos testes do calculador. |
| 28/04/2026 | `1c1700f` | Peterson Neves | Implementação de pré-visualização paginada e renderização de propostas. |
| 27/04/2026 | `8803eb5` | Peterson Neves | Adição do catálogo de serviços JSON e do serviço de catálogo. |

## Alterações principais por área

### Propostas e pré-visualização de documentos

- Adicionado suporte a documentos de proposta em `backend/data/proposal-documents/`.
- Criadas rotas e endpoints no backend para dados relacionados a propostas.
- Implementada a pré-visualização paginada de propostas no frontend.
- Separadas funções de proposta em módulos específicos:
  - `proposalBindings.js`
  - `proposalCommercialUtils.js`
  - `proposalConstants.js`
  - `proposalExport.js`
  - `proposalPreviewPagination.js`
  - `proposalPreviewRenderers.js`
  - `proposalRichText.js`
- Incluídas bibliotecas públicas para exportação e renderização: `html2canvas`, `html2pdf` e `jspdf`.
- Grande reorganização de `ProposalView.js`, reduzindo a concentração de responsabilidades na view principal.

### Crosschecking MD, pricing e pipeline

- Criadas e atualizadas instruções do assistente:
  - `backend/assistant-instructions/crosschecking-md-labor.md`
  - `backend/assistant-instructions/crosschecking-pricing-comparison.md`
- Adicionado fluxo de carregamento de instruções por `assistantInstructionService`.
- Expandido `crosscheckingMdService` para trabalhar com catálogo MD, validações e tratamento de cenários de serviço.
- Atualizado `businessController` com novas operações ligadas ao pipeline de análise.
- Evoluído `CrosscheckingPipelineView.js` com novas formatações, opções de modal, mensagens e estados visuais.
- Melhorias amplas de CSS para suportar os novos componentes e telas.

### Catálogo de serviços MD

- Adicionado `backend/data/md-service-catalog.json` com catálogo estruturado.
- Criado `backend/services/mdServiceCatalogService.js`.
- Integração do catálogo com o fluxo de negócios/crosschecking.
- Ajustes em schema e calculadoras para refletir dados e mutações relacionadas a cronograma/histograma.

### Histograma, encargos e cálculos compartilhados

- Refatorada a lógica de encargos trabalhistas.
- Criados módulos compartilhados:
  - `shared/histogram/calculator.js`
  - `shared/laborCharges.js`
  - `shared/package.json`
- Atualizados pontos do frontend para consumir a lógica compartilhada.
- Ajustado `histogramAiExportService` para normalizar versões e melhorar mensagens de erro.
- Atualizados testes em `frontend/src/state/histogram/calculator.test.js`.
- Melhorias na tela `LaborSummaryView.js`.

### Infraestrutura, estabilidade e configuração

- Ajustes em `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` e `frontend/dev-server.js`.
- Melhor resolução de URL da API em ambientes loopback.
- Nova tentativa automática para falhas temporárias de gateway no `apiService`.
- Geração mais consistente de URL de reset de senha via helper compartilhado.
- Adicionado `promiseTryPolyfill` para compatibilidade.
- Atualizados logs de captura de start do backend.

### Listagem e gestão de negócios

- Melhorias em `frontend/public/all-business.html` e `frontend/src/all-business.js`.
- Adicionadas capacidades de ordenação, filtragem e melhor tratamento de dados na tabela de negócios.
- Ajustes complementares em `business.html`, `business.js` e estilos globais.

## Arquivos mais impactados

Os arquivos e módulos com maior volume ou relevância de alteração foram:

- `frontend/src/views/proposal/ProposalView.js`
- `frontend/public/css/styles.css`
- `frontend/src/views/business/CrosscheckingPipelineView.js`
- `shared/histogram/calculator.js`
- `shared/laborCharges.js`
- `frontend/src/views/proposal/proposalExport.js`
- `frontend/src/views/proposal/proposalRichText.js`
- `backend/services/crosscheckingMdService.js`
- `backend/controllers/dataController.js`
- `backend/data/md-service-catalog.json`

## Alterações locais ainda não commitadas

No momento da geração deste relatório, existem alterações locais ainda não commitadas nos seguintes arquivos:

- `backend/assistant-instructions/crosschecking-md-labor.md`
- `backend/assistant-instructions/crosschecking-pricing-comparison.md`
- `backend/controllers/businessController.js`
- `backend/services/crosscheckingMdService.js`
- `frontend/public/css/styles.css`
- `frontend/src/views/business/CrosscheckingPipelineView.js`

Resumo das alterações locais: 6 arquivos alterados, 278 inserções e 10 remoções.  
Essas alterações parecem continuar a frente de crosschecking/pipeline, mas não foram consideradas como commits fechados neste relatório.

## Leitura geral

O ciclo dos últimos 15 dias foi majoritariamente de expansão funcional. A maior entrega visível está no módulo de propostas, que ganhou pré-visualização/exportação e uma arquitetura frontend mais modular. Em paralelo, o fluxo de crosschecking MD amadureceu bastante, com catálogo de serviços, instruções especializadas para o assistente, validações e melhorias de UX. Também houve um trabalho importante de consolidação técnica nos cálculos de histograma e encargos, movendo regras para uma camada compartilhada e preparando melhor reúso entre frontend e backend.
