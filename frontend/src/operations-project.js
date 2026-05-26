import { router } from './router.js';
import { businessService } from './services/businessService.js';
import { apiService } from './services/apiService.js';
import { operationProjectService } from './services/operationProjectService.js';
import { operationProjectSharePointService } from './services/operationProjectSharePointService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';
import { runCalculations as runFinancialCycleCalculations } from './state/ciclofinanceiro/calculator.js';
import {
  getUserDisplayName,
  normalizeApprovalParticipants,
  toggleApprovalParticipant,
} from './operation-approval-flow.js';
import {
  CROSSCHECKING_SECTIONS,
  buildCrosscheckingExportHtml,
  normalizeCrosscheckingData,
} from './views/business/CrosscheckingView.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'operations_project',
  pageLabel: 'Projeto de operacoes',
  counterMode: 'admin',
});

const OPERATIONS_HOME_PATH = '/public/operations.html';
const OPERATION_REPORT_PATH = '/public/operation-report.html';
const params = new URLSearchParams(window.location.search);
const projectId = params.get('id');

const els = {
  hero: document.querySelector('.project-header'),
  detailsCard: document.getElementById('projectDetailsCard'),
  nameHeading: document.getElementById('projectNameHeading'),
  scopeHeading: document.getElementById('projectScopeHeading'),
  stageBadge: document.getElementById('projectStageBadge'),
  stageQuick: {
    corner: document.getElementById('projectStageCorner'),
    menu: document.getElementById('projectStageQuickMenu'),
    options: Array.from(document.querySelectorAll('#projectStageQuickMenu [data-stage-value]')),
  },
  stageTracker: {
    steps: Array.from(document.querySelectorAll('[data-project-stage-step]')),
    lines: Array.from(document.querySelectorAll('.project-stage-line')),
  },
  pageTabs: {
    buttons: Array.from(document.querySelectorAll('[data-project-page-tab]')),
    panels: Array.from(document.querySelectorAll('[data-project-page-panel]')),
  },
  breadcrumb: {
    nav: document.getElementById('projectBreadcrumb'),
    year: document.getElementById('projectCrumbYear'),
    client: document.getElementById('projectCrumbClient'),
    project: document.getElementById('projectCrumbProject'),
  },
  updatedBadge: document.getElementById('projectUpdatedBadge'),
  originBusinessLink: document.getElementById('projectOriginBusinessLink'),
  customerQnaValue: document.getElementById('projectCustomerQnaValue'),
  actions: {
    openBtn: document.getElementById('projectActionsMapBtn'),
    pendingMapChart: document.getElementById('projectPendingMapChart'),
    pendingMapValue: document.getElementById('projectPendingMapValue'),
    pendingMapStatus: document.getElementById('projectPendingMapStatus'),
    pendingMapDetail: document.getElementById('projectPendingMapDetail'),
    cards: Array.from(document.querySelectorAll('[data-project-action-key]')),
    modal: document.getElementById('projectActionModal'),
    modalTitle: document.getElementById('projectActionModalTitle'),
    modalDescription: document.getElementById('projectActionModalDescription'),
    modalStatus: document.getElementById('projectActionModalStatus'),
    modalToggleBtn: document.getElementById('projectActionModalToggleBtn'),
    modalCloseBtn: document.getElementById('projectActionModalCloseBtn'),
    modalCancelBtn: document.getElementById('projectActionModalCancelBtn'),
    genericPanel: document.getElementById('projectGenericActionPanel'),
    genericText: document.getElementById('projectGenericActionText'),
    riskMatrix: {
      panel: document.getElementById('projectRiskMatrixPanel'),
      fields: Array.from(document.querySelectorAll('[data-risk-matrix-group][data-risk-matrix-factor]')),
      resultScore: document.getElementById('projectRiskMatrixResultScore'),
      resultClass: document.getElementById('projectRiskMatrixResultClass'),
      saveStatus: document.getElementById('projectRiskMatrixSaveStatus'),
      saveBtn: document.getElementById('projectRiskMatrixSaveBtn'),
    },
    openingMeeting: {
      panel: document.getElementById('projectOpeningMeetingPanel'),
      form: document.getElementById('projectOpeningMeetingForm'),
      status: document.getElementById('projectOpeningMeetingStatus'),
      saveBtn: document.getElementById('projectOpeningMeetingSaveBtn'),
      finalizeBtn: document.getElementById('projectOpeningMeetingFinalizeBtn'),
    },
    artRequest: {
      panel: document.getElementById('projectArtRequestPanel'),
      field: document.getElementById('projectArtRequestField'),
      status: document.getElementById('projectArtRequestStatus'),
      saveBtn: document.getElementById('projectArtRequestSaveBtn'),
    },
  },
  crosschecking: {
    card: document.getElementById('projectCrosscheckingActionCard'),
    dot: document.getElementById('projectCrosscheckingActionDot'),
    status: document.getElementById('projectCrosscheckingActionStatus'),
    modal: document.getElementById('operationProjectCrosscheckingModal'),
    closeBtn: document.getElementById('operationProjectCrosscheckingCloseBtn'),
    closeFooterBtn: document.getElementById('operationProjectCrosscheckingCloseFooterBtn'),
    subtitle: document.getElementById('operationProjectCrosscheckingSubtitle'),
    form: document.getElementById('operationProjectCrosscheckingForm'),
    saveStatus: document.getElementById('operationProjectCrosscheckingSaveStatus'),
    exportBtn: document.getElementById('operationProjectExportCrosscheckingBtn'),
  },
  serviceCrosscheckingColumns: {
    labor: document.getElementById('projectServiceCrosscheckingLaborGrid'),
    logistics: document.getElementById('projectServiceCrosscheckingLogisticsGrid'),
    otherCosts: document.getElementById('projectServiceCrosscheckingOtherCostsGrid'),
  },
  formStatus: document.getElementById('projectFormStatus'),
  editBtn: document.getElementById('editProjectBtn'),
  saveBtn: document.getElementById('saveProjectBtn'),
  saveTopBtn: document.getElementById('saveProjectTopBtn'),
  cancelEditBtn: document.getElementById('cancelEditProjectBtn'),
  cancelEditTopBtn: document.getElementById('cancelEditProjectTopBtn'),
  deleteBtn: document.getElementById('deleteProjectBtn'),
  reports: {
    list: document.getElementById('projectReportList'),
    count: document.getElementById('projectReportCount'),
    createBtn: document.getElementById('projectReportCreateBtn'),
  },
  interactions: {
    feed: document.getElementById('projectInteractionFeed'),
    input: document.getElementById('projectInteractionInput'),
    addBtn: document.getElementById('projectInteractionAddBtn'),
    count: document.getElementById('projectInteractionCount'),
    status: document.getElementById('projectInteractionStatus'),
  },
  billing: {
    summaryCard: document.getElementById('projectBillingSummaryCard'),
    summaryCount: document.getElementById('projectBillingSummaryCount'),
    summaryValue: document.getElementById('projectBillingSummaryValue'),
    modal: document.getElementById('projectBillingModal'),
    modalCloseBtn: document.getElementById('projectBillingModalCloseBtn'),
    modalCloseFooterBtn: document.getElementById('projectBillingModalCloseFooterBtn'),
    form: document.getElementById('projectBillingForm'),
    count: document.getElementById('projectBillingCount'),
    status: document.getElementById('projectBillingStatus'),
    submitBtn: document.getElementById('projectBillingSubmitBtn'),
    tableBody: document.getElementById('projectBillingTableBody'),
    fields: {
      measurementDate: document.getElementById('billingMeasurementDate'),
      costCenter: document.getElementById('billingCostCenter'),
      bmContact: document.getElementById('billingBmContact'),
      value: document.getElementById('billingValue'),
      comments: document.getElementById('billingComments'),
    },
  },
  finance: {
    lineChartSvg: document.getElementById('projectFinanceLineChartSvg'),
    lineChartEmpty: document.getElementById('projectFinanceLineChartEmpty'),
    progressChart: document.getElementById('projectFinanceProgressChart'),
    progressChartValue: document.getElementById('projectFinanceProgressChartValue'),
    expectedValue: document.getElementById('projectFinanceExpectedValue'),
    executedValue: document.getElementById('projectFinanceExecutedValue'),
    remainingValue: document.getElementById('projectFinanceRemainingValue'),
    progressValue: document.getElementById('projectFinanceProgressValue'),
    sourceValue: document.getElementById('projectFinanceSourceValue'),
    sourceLink: document.getElementById('projectFinanceSourceLink'),
  },
  fields: {
    name: document.getElementById('projectName'),
    client: document.getElementById('projectClient'),
    totalValue: document.getElementById('projectTotalValue'),
    scope: document.getElementById('projectScope'),
    projectStage: document.getElementById('projectStage'),
    linkedBusinessId: document.getElementById('linkedBusinessId'),
    operationsResponsible: document.getElementById('operationsResponsible'),
    commercialResponsible: document.getElementById('commercialResponsible'),
    costCenterNumber: document.getElementById('costCenterNumber'),
    companyCnpj: document.getElementById('companyCnpj'),
    supplyContacts: document.getElementById('supplyContacts'),
    purchaseOrder: document.getElementById('purchaseOrder'),
    badgeReleaseDeadline: document.getElementById('badgeReleaseDeadline'),
  },
};

const sharePointEl = {
  card: document.getElementById('operationProjectSharePointCard'),
  areaTabs: Array.from(document.querySelectorAll('#operationProjectSharePointAreaTabs [data-area]')),
  tabs: Array.from(document.querySelectorAll('#operationProjectSharePointTabs [data-tab]')),
  fileList: document.getElementById('operationProjectSharePointFiles'),
  dropZone: document.getElementById('operationProjectSharePointDrop'),
  fileInput: document.getElementById('operationProjectSharePointFileInput'),
  openFolderLinkBtn: document.getElementById('operationProjectSharePointOpenFolderLinkBtn'),
  newFolderBtn: document.getElementById('operationProjectSharePointNewFolderBtn'),
  deleteBtn: document.getElementById('operationProjectSharePointDeleteBtn'),
  folderPath: document.getElementById('operationProjectSharePointFolderPath'),
};

const sharePointState = {
  activeArea: 'comercial',
  activeTab: 'comercial-entradas',
  files: [],
  folderId: '',
  parentFolderId: '',
  breadcrumbs: [],
  tabStats: {},
  selectedItemIds: [],
  folderWebUrl: '',
  loading: false,
  initialized: false,
  hasLoadedActiveTab: false,
  error: '',
};

const interactionState = {
  notes: [],
  saving: false,
};

const reportsState = {
  items: [],
};
const openingMeetingUiState = {
  activeTab: 'participants',
};

const billingState = {
  tickets: [],
  saving: false,
  modalOpen: false,
};
const financeState = {
  expectedValue: null,
  dailyFlow: [],
  source: 'Contrato',
  document: null,
  loadingForProjectId: '',
};

const linkedBusinessOptionsState = {
  items: [],
  loadingPromise: null,
};
const responsibleUsersState = {
  items: [],
  loadingPromise: null,
};
const CROSSCHECKING_ACTION_KEY = 'crosscheckingForm';
const OPENING_MEETING_ACTION_KEY = 'openingMeeting';
const RISK_MATRIX_ACTION_KEY = 'riskMatrixValidation';
const ART_REQUEST_ACTION_KEY = 'artRequest';
const SATISFACTION_SURVEY_PROGRESS_ACTION_KEY = 'satisfactionSurveyProgress';
const CLOSING_MEETING_ACTION_KEY = 'projectClosing';
const SATISFACTION_SURVEY_CLOSING_ACTION_KEY = 'satisfactionSurveyClosing';

const REQUIRED_ACTIONS = [
  {
    key: OPENING_MEETING_ACTION_KEY,
    title: 'Reunião de abertura',
    description: 'Preencha e finalize o formulário da reunião de abertura do projeto.',
    icon: 'assets/icons/calendar.svg',
  },
  {
    key: RISK_MATRIX_ACTION_KEY,
    title: 'Validação da matriz de risco',
    description: 'Revise a severidade, probabilidade e classificação final da matriz de risco.',
    icon: 'assets/icons/clipboard-check.svg',
  },
  {
    key: ART_REQUEST_ACTION_KEY,
    title: 'Solicitação de ART',
    description: 'Registre as informações necessárias para emissão da ART.',
    icon: 'assets/icons/assignment.svg',
  },
  {
    key: SATISFACTION_SURVEY_PROGRESS_ACTION_KEY,
    title: 'Pesquisa de satisfação',
    description: 'Registre a pesquisa de satisfação durante a execução do contrato.',
    icon: 'assets/icons/percent.svg',
  },
  {
    key: CLOSING_MEETING_ACTION_KEY,
    title: 'Reunião de encerramento',
    description: 'Registre a reunião de encerramento do projeto.',
    icon: 'assets/icons/people.svg',
  },
  {
    key: SATISFACTION_SURVEY_CLOSING_ACTION_KEY,
    title: 'Pesquisa de satisfação',
    description: 'Registre a pesquisa de satisfação no encerramento do contrato.',
    icon: 'assets/icons/percent.svg',
  },
];
const REQUIRED_ACTION_KEYS = REQUIRED_ACTIONS.map((action) => action.key);
const requiredActionByKey = new Map(REQUIRED_ACTIONS.map((action) => [action.key, action]));
const RISK_MATRIX_FACTORS = ['domain', 'effort', 'experience', 'impact', 'duration', 'value'];
const RISK_MATRIX_CLASSNAMES = ['risk-level-low', 'risk-level-medium', 'risk-level-high'];
const OPENING_MEETING_YES_NO_OPTIONS = [
  { value: '', label: 'Selecione' },
  { value: 'sim', label: 'Sim' },
  { value: 'nao', label: 'Nao' },
];
const OPENING_MEETING_YES_NO_NA_OPTIONS = [
  { value: '', label: 'Selecione' },
  { value: 'sim', label: 'Sim' },
  { value: 'nao', label: 'Nao' },
  { value: 'na', label: 'NA' },
];
const OPENING_MEETING_YES_NO_UNINFORMED_OPTIONS = [
  { value: '', label: 'Selecione' },
  { value: 'sim', label: 'Sim' },
  { value: 'nao', label: 'Nao' },
  { value: 'nao_informado', label: 'Nao Informado' },
];
const OPENING_MEETING_SENT_PENDING_OPTIONS = [
  { value: '', label: 'Selecione' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'pendente', label: 'Pendente' },
];
const OPENING_MEETING_SECTIONS = [
  {
    id: 'project',
    title: 'Projeto e AZC',
    fields: [
      { key: 'projectTitleAzc', label: '1. Projeto', help: 'Titulo conforme AZC', type: 'text' },
      { key: 'costCenter', label: '2. Centro de custo', help: 'Informar o centro de custo da atividade', type: 'text' },
      { key: 'cnpj', label: '3. CNPJ', type: 'text' },
      { key: 'commercialResponsible', label: '4. Responsavel Comercial', type: 'text' },
      { key: 'projectManager', label: '5. Gestor do Projeto', type: 'text' },
      { key: 'azcDataFilled', label: '6. Preencher aba "dados" do projeto no AZC.', help: 'Preencher TODOS os campos da aba dados para ser gerado a TAP', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'riskMatrixValidated', label: '7. Validar Matriz de Risco criada pelo comercial.', help: 'Abra a matriz de risco para revisar e salvar a validacao.', type: 'riskMatrixButton' },
    ],
  },
  {
    id: 'commercial-documents',
    title: 'Documentos fornecidos pelo comercial',
    fields: [
      { key: 'technicalContactsRecord', label: '8. Registro dos contatos da Area Tecnica', type: 'select', options: OPENING_MEETING_SENT_PENDING_OPTIONS },
      { key: 'suppliesContactsRecord', label: '9. Registro dos contatos do Suprimentos', type: 'select', options: OPENING_MEETING_SENT_PENDING_OPTIONS },
      { key: 'technicalCommercialProposal', label: '10. Proposta Tecnica/Comercial?', help: 'Verificar no AZC aba "Documentos Anexados".', type: 'select', options: OPENING_MEETING_SENT_PENDING_OPTIONS },
      {
        key: 'contractPoOrStartForm',
        label: '11. Contrato, PC ou Formulario de Inicio sem PC?',
        help: 'Verificar no AZC aba "Documentos Anexados".',
        type: 'select',
        options: [
          { value: '', label: 'Selecione' },
          { value: 'contrato', label: 'Contrato' },
          { value: 'pc', label: 'PC' },
          { value: 'formulario_inicio_sem_pc', label: 'Formulario de Inicio sem PC' },
          { value: 'nao_fornecido', label: 'Nao Fornecido' },
        ],
      },
      { key: 'priceFormationSheet', label: '12. Planilha de Formacao de Preco?', help: 'Verificar no AZC aba "Documentos Anexados".', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'pfpUpdatedModel', label: '13. A PFP foi preenchida no modelo atualizado?', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'pfpQuotationPrints', label: '14. A PFP esta com os prints das cotacoes de referencia de hotel, aereo, passagens rodoviarias e locacao de veiculo?', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS, wide: true },
    ],
  },
  {
    id: 'technical-sms',
    title: 'Tecnico, SMS e requisitos do cliente',
    fields: [
      { key: 'artRequest', label: '15. Solicitar emissao de ART. (Informar local de emissao e responsavel tecnico)', type: 'textarea', wide: true, actionOnly: true },
      { key: 'isqInspectionProcedures', label: '16. Qual ou quais os Procedimentos de Inspecao ISQ que serao utilizado nessa atividade?', type: 'textarea', wide: true },
      { key: 'clientSgiProcedureAuditSchedule', label: '17. Existe algum item do SGI, procedimento e cronograma de auditorias do cliente?', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'technicalSpecification', label: '18. Especificacao Tecnica / Plano de Trabalho / Memorial Descritivo', help: 'Verificar no AZC aba "Documentos Anexados".', type: 'select', options: OPENING_MEETING_SENT_PENDING_OPTIONS },
      { key: 'technicalExecutionData', label: '19. Dados Tecnicos para Execucao dos Trabalhos?', help: 'Verificar no AZC aba "Documentos Anexados".', type: 'select', options: OPENING_MEETING_SENT_PENDING_OPTIONS },
      {
        key: 'plannedEquipment',
        label: '20. Equipamentos Previsto para Obra',
        type: 'multi',
        wide: true,
        options: ['ME', 'ME sob camada de tinta', 'YOKE (PM)', 'C-SCAN', 'IRIS - XR', 'IRIS- ECTANE EDDYFI', 'IRIS/CP- ECTANE 1 - EDDYFI', 'CP - ECTANE - EDDYFI', 'CP - OLYMPUS', 'ACFM', 'MFL FLOORMAP', 'EMAT', 'GW G3', 'GW G4', 'PEC / PECA', 'Sem equipamento especial previsto', 'Outra'],
      },
      { key: 'dangerPayConsidered', label: '21. Foi considerado periculosidade?', help: 'Verificar na PFP', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      {
        key: 'smsRequirement',
        label: '22. Requisito SMS?',
        help: 'Verificar no AZC aba "Documentos Anexados".',
        type: 'select',
        options: [
          { value: '', label: 'Selecione' },
          { value: 'enviado', label: 'Enviado' },
          { value: 'pendente', label: 'Pendente' },
          { value: 'declarado_pt_pc', label: 'Declarado em PT/PC' },
        ],
      },
      { key: 'specificPpraPgrPcmso', label: '23. Necessidade de criacao de PPRA/PGR, PCMSO especifico?', type: 'select', options: OPENING_MEETING_YES_NO_UNINFORMED_OPTIONS },
      { key: 'riskInventoryProvided', label: '24. Fornecido inventario de riscos?', help: 'Verificar no AZC aba "Documentos Anexados".', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'requiredPpe', label: '25. Quais EPIs necessarios de acordo com o cliente?', type: 'textarea', wide: true },
      { key: 'healthProtocol', label: '26. Protocolo especifico de saude?', type: 'multi', wide: true, options: ['Vacina COVID', 'Vacina Antitetanica', 'Vacina Febre Amarela', 'Nao Informado', 'Nao Possui', 'Outra'] },
      { key: 'lessonsLearnedRequired', label: '27. E necessario realizar Licoes Aprendidas para este projeto?', help: 'Verificar criterios de licoes aprendidas', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
    ],
  },
  {
    id: 'registrations',
    title: 'Cadastros e acessos internos',
    fields: [
      { key: 'sharepointCostCenterRegistered', label: '28. Centro de custo ja foi cadastrado no Sharepoint', help: 'Fazer insercao no sharepoint', type: 'select', options: OPENING_MEETING_YES_NO_NA_OPTIONS },
      { key: 'vexpensesCostCenterRequested', label: '29. Solicitado cadastro do Centro de Custo no VExpenses', help: 'Solicitar a Operacoes, informar fluxo de aprovacao e colaboradores que vao utilizar.', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'vexpensesApprovalFlow', label: '30. Informar fluxo de aprovacao VExpenses', help: 'Solicitar a Operacoes, informar fluxo de aprovacao e colaboradores que vao utilizar.', type: 'textarea', wide: true },
      { key: 'coiClientCostCenterRequested', label: '31. Solicitado cadastro do Cliente e Centro de Custo no COI?', help: 'Solicitar Operacoes - Planejamento ou Gestao & Metodos', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'logisticsPortalRequested', label: '32. Solicitado cadastro do Portais Logisticos? (UBER, Lemontech, etc)', help: 'Solicitar Operacoes - Logistica', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'totvsCygnusCostCenterRequested', label: '33. Solicitado cadastro do Centro de Custo no TOTVS / Cygnus', help: 'Solicitar Departamento Pessoal', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'ddsUnitRegistrationRequested', label: '34. Solicitado cadastro da Unidade no formulario de DDS ISQ?', help: 'Solicitar SMS', type: 'select', options: OPENING_MEETING_YES_NO_OPTIONS },
      { key: 'workload', label: '35. Informar a carga horaria de trabalho', help: 'Informar carga de trabalho em horas e diarias previstas', type: 'textarea', wide: true },
      { key: 'documentationPortalExists', label: '36. Existe portal para inserir documentacao dos programas e documentacao para acesso?', help: 'Se sim, informar o portal.', type: 'select', options: OPENING_MEETING_YES_NO_UNINFORMED_OPTIONS },
      { key: 'portalNameAccess', label: '37. Nome do Portal / Acesso do Portal', type: 'textarea', wide: true },
    ],
  },
  {
    id: 'contract-commercial',
    title: 'Condicoes contratuais e comerciais',
    fields: [
      { key: 'subcontractingAllowed', label: '38. E permitido subcontratacao?', type: 'select', options: OPENING_MEETING_YES_NO_UNINFORMED_OPTIONS },
      { key: 'subcontractingDocuments', label: '39. Em caso de subcontratacao, quais os documentos necessarios?', type: 'textarea', wide: true },
      { key: 'partialMeasurementAllowed', label: '40. O cliente permite medicao parcial?', type: 'select', options: OPENING_MEETING_YES_NO_UNINFORMED_OPTIONS },
      { key: 'measurementPlan', label: '41. Plano de Medicao', type: 'textarea', wide: true },
      { key: 'paymentDeadlineDays', label: '42. Qual o prazo para pagamento?', help: 'Resposta em dias.', type: 'text' },
      { key: 'adjustmentIndexDeclared', label: '43. Declarado Indice de Reajuste? (Duracao > 12 meses)', type: 'select', options: OPENING_MEETING_YES_NO_NA_OPTIONS },
      { key: 'adjustmentIndex', label: '44. Qual o indice de reajuste?', type: 'text' },
    ],
  },
  {
    id: 'budget',
    title: 'Orcamento previsto',
    fields: [
      { key: 'lodgingOrHousingBudget', label: '45. Qual o valor previsto no orcamento para hospedagem ou moradia?', help: 'Informar valores individuais.', type: 'textarea', wide: true },
      { key: 'mobilizationDemobilizationBudget', label: '46. Qual o valor previsto para mobilizacao de desmobilizacao das equipes', help: 'Informar valores individuais.', type: 'textarea', wide: true },
      { key: 'breakfastBudget', label: '47. Valor previsto para alimentacao - Cafe da manha?', type: 'select', options: [{ value: '', label: 'Selecione' }, { value: 'na', label: 'NA' }, { value: 'informar_valor', label: 'Informar valor' }, { value: 'incluso_hotel', label: 'Incluso no Hotel' }, { value: 'responsabilidade_cliente', label: 'Responsabilidade Cliente' }] },
      { key: 'lunchBudget', label: '48. Valor previsto para alimentacao - Almoco?', type: 'select', options: [{ value: '', label: 'Selecione' }, { value: 'na', label: 'NA' }, { value: 'informar_valor', label: 'Informar valor' }, { value: 'responsabilidade_cliente', label: 'Responsabilidade Cliente' }] },
      { key: 'dinnerBudget', label: '49. Valor previsto para alimentacao - Jantar?', type: 'select', options: [{ value: '', label: 'Selecione' }, { value: 'na', label: 'NA' }, { value: 'informar_valor', label: 'Informar valor para o jantar' }, { value: 'responsabilidade_cliente', label: 'Responsabilidade Cliente' }] },
      { key: 'snackBudget', label: '50. Valor previsto para alimentacao - lanche?', type: 'select', options: [{ value: '', label: 'Selecione' }, { value: 'na', label: 'NA' }, { value: 'informar_valor', label: 'Informar o valor previsto para lanche.' }, { value: 'responsabilidade_cliente', label: 'Responsabilidade Cliente' }] },
    ],
  },
];
const OPENING_MEETING_FIELDS = OPENING_MEETING_SECTIONS.flatMap((section) => section.fields);
const ACTION_VISUAL_STATES = {
  pending: {
    key: 'pending',
    label: 'Pendente',
    dot: '!',
    className: 'is-pending',
  },
  irregular: {
    key: 'irregular',
    label: 'Irregular',
    dot: 'X',
    className: 'is-irregular',
  },
  completed: {
    key: 'completed',
    label: 'Executada',
    dot: '\u2713',
    className: 'is-completed',
  },
};
const ACTION_VISUAL_CLASSNAMES = Object.values(ACTION_VISUAL_STATES).map((state) => state.className);
const REQUIRED_ACTION_KEYS_BY_STAGE = {
  Abertura: [OPENING_MEETING_ACTION_KEY, RISK_MATRIX_ACTION_KEY, ART_REQUEST_ACTION_KEY],
  'Contrato em andamento': [
    OPENING_MEETING_ACTION_KEY,
    RISK_MATRIX_ACTION_KEY,
    ART_REQUEST_ACTION_KEY,
    SATISFACTION_SURVEY_PROGRESS_ACTION_KEY,
  ],
  'Contrato encerrado': [
    OPENING_MEETING_ACTION_KEY,
    RISK_MATRIX_ACTION_KEY,
    ART_REQUEST_ACTION_KEY,
    SATISFACTION_SURVEY_PROGRESS_ACTION_KEY,
    CLOSING_MEETING_ACTION_KEY,
    SATISFACTION_SURVEY_CLOSING_ACTION_KEY,
  ],
};

const STAGE_ORDER = ['Abertura', 'Contrato em andamento', 'Contrato encerrado'];
const readOnlyValueByKey = new Map();

let currentProject = null;
let isEditMode = false;
let isBusy = false;
let activeRequiredActionKey = '';
let isStageQuickMenuOpen = false;

const requiredActionsState = REQUIRED_ACTION_KEYS.reduce((acc, key) => {
  acc[key] = false;
  return acc;
}, {});
const crosscheckingFieldByKey = new Map(
  CROSSCHECKING_SECTIONS.flatMap(section => section.fields.map(field => [field.key, field]))
);
function buildOperationProjectCrosscheckingSubsection(id, title, fieldKeys = []) {
  return {
    id,
    title,
    fields: fieldKeys
      .map((key) => crosscheckingFieldByKey.get(key))
      .filter(Boolean),
  };
}

const OPERATION_PROJECT_CROSSCHECKING_GROUPS = [
  {
    id: 'intro',
    title: 'Resumo da oportunidade e dinamica do contrato',
    column: 'labor',
    sections: [
      buildOperationProjectCrosscheckingSubsection('intro-opportunity-contract', 'Resumo inicial', [
        'opportunitySummary',
        'contractDynamics',
      ]),
    ],
  },
  {
    id: 'labor',
    title: '1 - Mao de obra',
    column: 'labor',
    sections: [
      buildOperationProjectCrosscheckingSubsection('labor-staff', '1.1 Requisitos de pessoal', [
        'staffHistogram',
        'requiredCertifications',
        'minimumQualifications',
        'pjHiringAllowed',
        'pjPremisesRegistered',
        'needsSafetyTechnician',
        'needsCoordinatorOrSupervisor',
        'reportSupportConsidered',
        'specialResponsibilities',
      ]),
      buildOperationProjectCrosscheckingSubsection('labor-additionals', '1.2 Adicionais', [
        'plannedAdditionals',
        'additionalEvidence',
        'noDangerPremisesRegistered',
      ]),
      buildOperationProjectCrosscheckingSubsection('labor-integration', '1.3 Integracao', [
        'integrationRequired',
        'integrationRequirements',
        'integrationDuration',
        'integrationMode',
      ]),
      buildOperationProjectCrosscheckingSubsection('labor-legal-security', '1.4 Aspectos legais e seguranca', [
        'legalProgramScope',
        'needsProgramPerUnit',
        'requestedPpeList',
      ]),
      buildOperationProjectCrosscheckingSubsection('labor-salary-revenue', '1.5 Salario (CLT) ou faturamento (PJ) esta definido?', [
        'salaryOrRevenueDefined',
      ]),
    ],
  },
  {
    id: 'logistics',
    title: '2 - Logistica',
    column: 'logistics',
    sections: [
      buildOperationProjectCrosscheckingSubsection('logistics-site', '2.1 Canteiro', [
        'siteStructure',
        'siteTypeQuantity',
        'siteFurniture',
        'siteInfrastructure',
        'siteOfficeFurniture',
        'siteAirConditioning',
        'siteCleaning',
        'siteContainerMoveOwner',
      ]),
      buildOperationProjectCrosscheckingSubsection('logistics-mobilization', '2.2 Mobilizacao', [
        'mobilizationDeadline',
      ]),
      buildOperationProjectCrosscheckingSubsection('logistics-plan', '2.3 Logistica', [
        'logisticsStrategy',
        'lodgingType',
        'transportationDefined',
        'materialShipment',
      ]),
    ],
  },
  {
    id: 'other-costs',
    title: '3 - Outros custos e execucao',
    column: 'otherCosts',
    sections: [
      buildOperationProjectCrosscheckingSubsection('other-risks', '3.1 Riscos', [
        'identifiedRisks',
        'contractReceived',
      ]),
      buildOperationProjectCrosscheckingSubsection('other-documents', '3.2 Documentos e evidencias', [
        'providedEvidence',
      ]),
      buildOperationProjectCrosscheckingSubsection('other-reports', '3.3 Relatorios', [
        'requiredReports',
        'reportValues',
        'reportDeliveryDeadline',
      ]),
      buildOperationProjectCrosscheckingSubsection('other-equipment', '3.4 Equipamentos e investimentos', [
        'equipmentNeed',
        'investmentCostsEvaluated',
        'equipmentDepreciationConsidered',
        'newEquipmentQuotationDone',
      ]),
      buildOperationProjectCrosscheckingSubsection('other-supplies', '3.5 Insumos e custos', [
        'requiredSupplies',
        'materialsAndAccessoriesNeeded',
        'indirectCostsIncluded',
        'allocationValidated',
      ]),
      buildOperationProjectCrosscheckingSubsection('other-payment-fines', '3.6 Pagamento e multas', [
        'paymentTerm',
        'portalUsage',
        'portalFeeConsidered',
        'contractFineClause',
      ]),
      buildOperationProjectCrosscheckingSubsection('other-technical', '3.7 Pontos tecnicos a validar', [
        'checkIntrinsicSafetyEquipments',
        'checkScaffolding',
        'checkHydrojet',
        'checkInspectionOpening',
        'checkConfinedSpace',
        'checkRepair',
        'checkGasketReplacement',
      ]),
    ],
  },
];

const OPERATION_PROJECT_CROSSCHECKING_SECTIONS = OPERATION_PROJECT_CROSSCHECKING_GROUPS
  .map((group) => ({
    ...group,
    sections: group.sections.filter((section) => Array.isArray(section.fields) && section.fields.length > 0),
  }))
  .filter((group) => group.sections.length > 0);

const crosscheckingState = {
  data: normalizeCrosscheckingData(null),
  fieldContainers: new Map(),
  saveTimer: null,
  saveInFlight: null,
  queuedSave: false,
  rendered: false,
};
const riskMatrixState = {
  data: normalizeRiskMatrixData(null),
  saveInFlight: null,
};
const openingMeetingState = {
  data: normalizeOpeningMeetingData(null),
};
const serviceCrosscheckingExpandedSections = new Set();

function safeValue(value, fallback = '-') {
  const text = String(value || '').trim();
  return text || fallback;
}

function extractYear(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return String(parsed.getFullYear());
  const match = String(value).match(/^(\d{4})/);
  return match ? match[1] : '';
}

function normalizeStage(stage) {
  const safe = String(stage || '').trim();
  const normalized = safe
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (normalized === 'abertura') return 'Abertura';
  if (normalized === 'operacao' || normalized === 'contrato em andamento') return 'Contrato em andamento';
  if (normalized === 'fechamento' || normalized === 'contrato encerrado') return 'Contrato encerrado';
  if (STAGE_ORDER.includes(safe)) return safe;
  return 'Abertura';
}

function normalizeRiskMatrixNumericValue(value) {
  const parsed = Number(value);
  if ([1, 2, 3].includes(parsed)) return parsed;
  return 0;
}

function getRiskLevelLabel(score) {
  if (!Number.isFinite(score)) return 'Nao calculado';
  if (score <= 14) return 'Baixo';
  if (score <= 26) return 'Medio';
  return 'Alto';
}

function getRiskLevelClassname(label) {
  const normalized = normalizeText(label);
  if (normalized === 'baixo') return 'risk-level-low';
  if (normalized === 'medio') return 'risk-level-medium';
  if (normalized === 'alto') return 'risk-level-high';
  return '';
}

function normalizeRiskMatrixData(rawRiskMatrix = null) {
  const source = (rawRiskMatrix && typeof rawRiskMatrix === 'object') ? rawRiskMatrix : {};
  const severitySource = (source.severity && typeof source.severity === 'object') ? source.severity : {};
  const probabilitySource = (source.probability && typeof source.probability === 'object') ? source.probability : {};

  const severity = {};
  const probability = {};
  RISK_MATRIX_FACTORS.forEach((factor) => {
    severity[factor] = normalizeRiskMatrixNumericValue(severitySource[factor]);
    probability[factor] = normalizeRiskMatrixNumericValue(probabilitySource[factor]);
  });

  return {
    severity,
    probability,
  };
}

function calculateRiskMatrixResult(data = riskMatrixState.data) {
  const normalized = normalizeRiskMatrixData(data);
  const complete = RISK_MATRIX_FACTORS.every((factor) => (
    normalized.severity[factor] > 0 && normalized.probability[factor] > 0
  ));

  const score = RISK_MATRIX_FACTORS.reduce((sum, factor) => (
    sum + (normalized.severity[factor] * normalized.probability[factor])
  ), 0);
  const classification = complete ? getRiskLevelLabel(score) : 'Nao calculado';

  return {
    complete,
    score,
    classification,
  };
}

function normalizeOpeningMeetingData(rawOpeningMeeting = null) {
  const source = (rawOpeningMeeting && typeof rawOpeningMeeting === 'object') ? rawOpeningMeeting : {};
  const responseSource = (source.responses && typeof source.responses === 'object' && !Array.isArray(source.responses))
    ? source.responses
    : source;
  const responses = {};

  OPENING_MEETING_FIELDS.forEach((field) => {
    const rawValue = responseSource[field.key];
    if (field.type === 'multi') {
      const values = Array.isArray(rawValue) ? rawValue : [];
      const allowed = new Set((field.options || []).map((option) => String(option)));
      responses[field.key] = values
        .map((value) => String(value || '').trim())
        .filter((value, index, list) => value && allowed.has(value) && list.indexOf(value) === index);
      return;
    }
    responses[field.key] = rawValue == null ? '' : String(rawValue);
  });

  const completed = Boolean(source.completed) && isOpeningMeetingResponsesComplete(responses);

  return {
    participants: normalizeApprovalParticipants(source.participants),
    responses,
    completed,
    finalizedAt: completed ? (source.finalizedAt || null) : null,
    updatedAt: source.updatedAt || null,
  };
}

function isOpeningMeetingFieldFilled(field, responses = {}) {
  if (field.type === 'riskMatrixButton') {
    return getActionCompletionState(RISK_MATRIX_ACTION_KEY);
  }
  const value = responses[field.key];
  if (field.type === 'multi') return Array.isArray(value) && value.length > 0;
  return String(value || '').trim().length > 0;
}

function getOpeningMeetingMissingFields(data = openingMeetingState.data) {
  const normalized = normalizeOpeningMeetingData(data);
  return OPENING_MEETING_FIELDS
    .filter((field) => !field.actionOnly)
    .filter((field) => !isOpeningMeetingFieldFilled(field, normalized.responses))
    .map((field) => field.label);
}

function isOpeningMeetingResponsesComplete(responses = {}) {
  return OPENING_MEETING_FIELDS
    .filter((field) => !field.actionOnly)
    .every((field) => isOpeningMeetingFieldFilled(field, responses));
}

function isOpeningMeetingReadyForFinalization(data = openingMeetingState.data) {
  const normalized = normalizeOpeningMeetingData(data);
  return isOpeningMeetingResponsesComplete(normalized.responses);
}

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatCurrency(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return '-';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parsed);
}

function sanitizeFilename(value, fallback = 'projeto_operacao') {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '');
  return normalized || fallback;
}

function resolveOwnerName(owner) {
  if (!owner) return '-';
  if (owner.firstName || owner.lastName) {
    return [owner.firstName, owner.lastName].filter(Boolean).join(' ');
  }
  if (owner.name) return owner.name;
  return '-';
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function formatUserLabel(user) {
  if (!user) return '';
  const fullName = [user.firstName, user.lastName]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' ');
  return fullName || String(user.name || user.email || '').trim();
}

function isCommercialTeamUser(user) {
  const team = normalizeText(user?.team);
  return team === 'comercial';
}

function isOperationsTeamUser(user) {
  const team = normalizeText(user?.team);
  return team === 'operacoes' || team === 'operacao' || team === 'operations';
}

function setStatus(message, type = '') {
  if (!els.formStatus) return;
  els.formStatus.textContent = message || '';
  els.formStatus.classList.remove('error', 'success');
  if (type) {
    els.formStatus.classList.add(type);
  }
}

function setInteractionStatus(message, type = '') {
  if (!els.interactions.status) return;
  els.interactions.status.textContent = message || '';
  els.interactions.status.classList.remove('error', 'success');
  if (type) {
    els.interactions.status.classList.add(type);
  }
}

function formatDateOnly(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function normalizeDateOnly(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function normalizeReportNumber(value, fallback = 1) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return fallback;
}

function countReportSectionEntries(sections = {}) {
  if (!sections || typeof sections !== 'object') return 0;
  return Object.values(sections).reduce((total, list) => {
    if (!Array.isArray(list)) return total;
    return total + list.length;
  }, 0);
}

function normalizeOperationReports(rawReports = []) {
  if (!Array.isArray(rawReports)) return [];

  return rawReports
    .map((report, index) => {
      if (!report || typeof report !== 'object') return null;
      const id = String(report.id || report._id || '').trim() || `report_${index + 1}`;
      const date = normalizeDateOnly(report.date);
      const updatedAt = report.updatedAt || report.createdAt || null;
      return {
        id,
        reportNumber: normalizeReportNumber(report.reportNumber, index + 1),
        date,
        weekday: String(report.weekday || '').trim(),
        projectCode: String(report.projectCode || '').trim(),
        totalEntries: countReportSectionEntries(report.sections),
        updatedAt,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const dateA = new Date(a.date || a.updatedAt || 0).getTime();
      const dateB = new Date(b.date || b.updatedAt || 0).getTime();
      if (dateA !== dateB) return dateB - dateA;
      return b.reportNumber - a.reportNumber;
    });
}

function buildOperationReportUrl(reportId = '') {
  const query = new URLSearchParams();
  if (projectId) {
    query.set('projectId', projectId);
  }
  if (reportId) {
    query.set('reportId', reportId);
  }
  const queryString = query.toString();
  return `${OPERATION_REPORT_PATH}${queryString ? `?${queryString}` : ''}`;
}

function openOperationReport(reportId = '') {
  const href = buildOperationReportUrl(reportId);
  window.location.href = href;
}

function renderOperationReports() {
  if (!els.reports.list) return;

  const reports = Array.isArray(reportsState.items) ? reportsState.items : [];
  els.reports.list.innerHTML = '';

  if (!reports.length) {
    const empty = document.createElement('div');
    empty.className = 'project-report-empty';
    empty.textContent = 'Nenhum relatorio criado para este projeto.';
    els.reports.list.appendChild(empty);
  } else {
    reports.forEach((report) => {
      const item = document.createElement('article');
      item.className = 'project-report-item';

      const meta = document.createElement('div');
      meta.className = 'project-report-item-meta';

      const title = document.createElement('p');
      title.className = 'project-report-item-title';
      title.textContent = `RDO #${report.reportNumber}`;

      const subtitle = document.createElement('p');
      subtitle.className = 'project-report-item-subtitle';
      const dateLabel = report.date ? formatDateOnly(report.date) : '-';
      const entryLabel = `${report.totalEntries} ${report.totalEntries === 1 ? 'registro' : 'registros'}`;
      subtitle.textContent = `${dateLabel} | ${entryLabel}`;

      meta.appendChild(title);
      meta.appendChild(subtitle);

      const openBtn = document.createElement('button');
      openBtn.className = 'btn ghost';
      openBtn.type = 'button';
      openBtn.textContent = 'Abrir';
      openBtn.dataset.openReportId = report.id;

      item.appendChild(meta);
      item.appendChild(openBtn);
      els.reports.list.appendChild(item);
    });
  }

  if (els.reports.count) {
    const total = reports.length;
    els.reports.count.textContent = `${total} ${total === 1 ? 'relatorio' : 'relatorios'}`;
  }
}

function normalizeBillingStatus(status) {
  const normalized = String(status || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (normalized === 'concluido' || normalized === 'concluida') return 'concluido';
  return 'pendente';
}

function setBillingStatus(message, type = '') {
  if (!els.billing.status) return;
  els.billing.status.textContent = message || '';
  els.billing.status.classList.remove('error', 'success');
  if (type) {
    els.billing.status.classList.add(type);
  }
}

function setBillingModalOpen(isOpen) {
  const modal = els.billing.modal;
  if (!modal) return;

  billingState.modalOpen = Boolean(isOpen);
  modal.hidden = !billingState.modalOpen;
  modal.classList.toggle('is-open', billingState.modalOpen);
  refreshControls();
}

function openBillingModal() {
  if (isBusy) return;
  setBillingModalOpen(true);
}

function closeBillingModal() {
  setBillingModalOpen(false);
}

function updateBillingSummary() {
  const tickets = Array.isArray(billingState.tickets) ? billingState.tickets : [];
  const totalCount = tickets.length;
  const totalValue = tickets.reduce((acc, ticket) => {
    const value = Number(ticket?.value);
    return acc + (Number.isFinite(value) ? value : 0);
  }, 0);

  if (els.billing.summaryCount) {
    els.billing.summaryCount.textContent = `${totalCount} ${totalCount === 1 ? 'medição' : 'medições'}`;
  }
  if (els.billing.summaryValue) {
    els.billing.summaryValue.textContent = formatCurrency(totalValue);
  }
  updateFinancePanel();
}

function sumBillingTicketsByStatus(status = '') {
  const normalizedStatus = normalizeBillingStatus(status);
  return (Array.isArray(billingState.tickets) ? billingState.tickets : []).reduce((acc, ticket) => {
    if (status && normalizeBillingStatus(ticket?.status) !== normalizedStatus) return acc;
    const value = Number(ticket?.value);
    return acc + (Number.isFinite(value) ? value : 0);
  }, 0);
}

function formatChartDate(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) return `${match[3]}/${match[2]}`;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(parsed);
}

function parseChartDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

function formatChartIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function buildExecutedFinanceSeries() {
  const map = new Map();
  (Array.isArray(billingState.tickets) ? billingState.tickets : []).forEach((ticket) => {
    if (normalizeBillingStatus(ticket?.status) !== 'concluido') return;
    const date = parseChartDate(ticket?.measurementDate || ticket?.finalizedAt || ticket?.requestedAt);
    if (!date) return;
    const key = formatChartIsoDate(date);
    const value = Number(ticket?.value);
    map.set(key, (map.get(key) || 0) + (Number.isFinite(value) ? value : 0));
  });

  let accumulated = 0;
  return [...map.entries()]
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, value]) => {
      accumulated += value;
      return { date, value: accumulated };
    });
}

function normalizeFinanceChartRows() {
  const flowRows = Array.isArray(financeState.dailyFlow) ? financeState.dailyFlow : [];
  const executedRows = buildExecutedFinanceSeries();
  const dateSet = new Set();

  flowRows.forEach((row) => {
    if (row?.data) dateSet.add(String(row.data));
  });
  executedRows.forEach((row) => {
    if (row?.date) dateSet.add(String(row.date));
  });

  const dates = [...dateSet].sort();
  if (!dates.length) return [];

  const flowByDate = new Map(flowRows.map((row) => [String(row?.data || ''), row]));
  const executedByDate = new Map(executedRows.map((row) => [String(row?.date || ''), Number(row?.value) || 0]));
  let lastCost = 0;
  let lastRevenue = 0;
  let lastExecuted = 0;

  return dates.map((date) => {
    const flow = flowByDate.get(date);
    if (flow) {
      lastCost = Math.max(0, Number(flow?.custoAcumulado) || 0);
      lastRevenue = Math.max(0, Number(flow?.faturamentoAcumulado) || 0);
    }
    if (executedByDate.has(date)) {
      lastExecuted = Math.max(0, Number(executedByDate.get(date)) || 0);
    }
    return {
      date,
      cost: lastCost,
      revenue: lastRevenue,
      executed: lastExecuted,
    };
  });
}

function renderFinanceLineChart(rows = []) {
  const svg = els.finance.lineChartSvg || document.getElementById('projectFinanceLineChartSvg');
  const empty = els.finance.lineChartEmpty;
  if (!svg) return;
  svg.innerHTML = '';

  const hasForecast = rows.some((row) => row.cost > 0 || row.revenue > 0);
  const hasExecuted = rows.some((row) => row.executed > 0);
  if (!rows.length || (!hasForecast && !hasExecuted)) {
    if (empty) empty.hidden = false;
    return;
  }

  const bounds = svg.getBoundingClientRect();
  const W = Math.max(640, Math.round(bounds.width || 640));
  const H = 220;
  const ml = 60;
  const mr = 12;
  const mt = 16;
  const mb = 34;
  const legH = 20;
  const cW = W - ml - mr;
  const cH = H - mt - mb - legH;

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', '100%');

  const el = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);
  const attr = (node, map) => {
    Object.entries(map).forEach(([key, value]) => node.setAttribute(key, value));
  };
  const fmtK = (value) => {
    const number = Number(value) || 0;
    if (number === 0) return '0';
    if (number >= 1000) {
      return `${(number / 1000).toFixed(number % 1000 === 0 ? 0 : 1)}k`;
    }
    return Math.round(number).toString();
  };
  const bestTicks = (length, maxTicks) => {
    if (length <= maxTicks) return [...Array(length).keys()];
    const step = Math.ceil(length / (maxTicks - 1));
    const indexes = [];
    for (let index = 0; index < length; index += step) indexes.push(index);
    if (indexes[indexes.length - 1] !== length - 1) indexes.push(length - 1);
    return indexes;
  };

  const defs = el('defs');
  defs.innerHTML = `
    <linearGradient id="pf-grad-exec" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1D9E75" stop-opacity="0.13"/>
      <stop offset="100%" stop-color="#1D9E75" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="pf-grad-cost" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E24B4A" stop-opacity="0.09"/>
      <stop offset="100%" stop-color="#E24B4A" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="pf-clip">
      <rect x="${ml}" y="${mt}" width="${cW}" height="${cH}"/>
    </clipPath>`;
  svg.appendChild(defs);

  const values = rows.flatMap((row) => [row.cost, row.revenue, row.executed].filter((value) => value != null));
  const minV = 0;
  const maxV = Math.max(...values, 1) * 1.08;
  const range = Math.max(1, maxV - minV);
  const xScale = (index) => ml + ((rows.length <= 1 ? 0 : index / (rows.length - 1)) * cW);
  const yScale = (value) => mt + cH - (((Number(value) || 0) - minV) / range) * cH;

  const bg = el('rect');
  attr(bg, { x: ml, y: mt, width: cW, height: cH, rx: 4 });
  bg.setAttribute('class', 'project-finance-chart-bg');
  svg.appendChild(bg);

  const gridSteps = 4;
  for (let index = 0; index <= gridSteps; index += 1) {
    const value = minV + ((maxV - minV) * (index / gridSteps));
    const y = yScale(value);
    const line = el('line');
    attr(line, { x1: ml, y1: y, x2: ml + cW, y2: y });
    line.setAttribute('class', index === 0 ? 'project-finance-axis-line' : 'project-finance-axis-grid');
    svg.appendChild(line);

    const label = el('text');
    attr(label, { x: ml - 6, y, 'text-anchor': 'end', 'dominant-baseline': 'central' });
    label.setAttribute('class', 'project-finance-axis-label');
    label.textContent = fmtK(value);
    svg.appendChild(label);
  }

  bestTicks(rows.length, 6).forEach((index) => {
    const x = xScale(index);
    const tick = el('line');
    attr(tick, { x1: x, y1: mt + cH, x2: x, y2: mt + cH + 4 });
    tick.setAttribute('class', 'project-finance-axis-grid');
    svg.appendChild(tick);

    const label = el('text');
    attr(label, { x, y: mt + cH + 11, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    label.setAttribute('class', 'project-finance-axis-label');
    label.textContent = formatChartDate(rows[index]?.date);
    svg.appendChild(label);
  });

  const makeArea = (key, gradId) => {
    const points = rows
      .map((row, index) => row[key] != null ? [xScale(index), yScale(row[key])] : null)
      .filter(Boolean);
    if (points.length < 2) return;

    const base = mt + cH;
    const d = `M${points[0][0]},${base} ${points.map((point) => `L${point[0]},${point[1]}`).join(' ')} L${points[points.length - 1][0]},${base} Z`;
    const path = el('path');
    attr(path, { d, 'clip-path': 'url(#pf-clip)' });
    path.setAttribute('class', `project-finance-series-shadow project-finance-series-shadow-${key}`);
    path.style.fill = `url(#${gradId})`;
    svg.appendChild(path);
  };

  const drawLine = (key, className) => {
    const points = rows
      .map((row, index) => row[key] != null ? `${xScale(index)},${yScale(row[key])}` : null)
      .filter(Boolean);
    if (points.length < 2) return;

    const line = el('polyline');
    line.setAttribute('points', points.join(' '));
    line.setAttribute('class', className);
    line.setAttribute('clip-path', 'url(#pf-clip)');
    svg.appendChild(line);
  };

  const drawEndPoint = (key, className, radius) => {
    const last = [...rows].reverse().find((row) => row[key] != null);
    if (!last) return;

    const index = rows.lastIndexOf(last);
    const circle = el('circle');
    attr(circle, { cx: xScale(index), cy: yScale(last[key]), r: radius });
    circle.setAttribute('class', `project-finance-end-point ${className}`);
    svg.appendChild(circle);
  };

  makeArea('cost', 'pf-grad-cost');
  makeArea('executed', 'pf-grad-exec');
  drawLine('cost', 'project-finance-series project-finance-series-cost');
  drawLine('revenue', 'project-finance-series project-finance-series-revenue');
  drawLine('executed', 'project-finance-series project-finance-series-executed');
  drawEndPoint('cost', 'project-finance-end-point-cost', 3.5);
  drawEndPoint('revenue', 'project-finance-end-point-revenue', 3.5);
  drawEndPoint('executed', 'project-finance-end-point-executed', 4);

  const legendItems = [
    { label: 'Previsão de custos', color: '#E24B4A', dash: false, x: 20 },
    { label: 'Previsão de recebimento', color: '#5DCAA5', dash: true, x: 180 },
    { label: 'Executado', color: '#1D9E75', dash: false, x: 388 },
  ];
  const legendY = H - 10;
  legendItems.forEach(({ label, color, dash, x }) => {
    const line = el('line');
    attr(line, {
      x1: x,
      y1: legendY,
      x2: x + 18,
      y2: legendY,
      stroke: color,
      'stroke-width': dash ? 1.5 : 1.8,
      'stroke-linecap': 'round',
    });
    if (dash) line.setAttribute('stroke-dasharray', '4 3');
    svg.appendChild(line);

    if (!dash) {
      const dot = el('circle');
      attr(dot, { cx: x + 9, cy: legendY, r: 2.5, fill: color });
      svg.appendChild(dot);
    }

    const text = el('text');
    attr(text, { x: x + 22, y: legendY, 'dominant-baseline': 'central' });
    text.setAttribute('class', 'project-finance-legend');
    text.textContent = label;
    svg.appendChild(text);
  });

  if (empty) empty.hidden = true;
}

function updateFinancePanel() {
  const expectedSourceValue = Number(financeState.expectedValue);
  const expected = Math.max(0, Number.isFinite(expectedSourceValue) && expectedSourceValue > 0
    ? expectedSourceValue
    : (Number(currentProject?.totalValue) || 0));
  const executed = Math.max(0, sumBillingTicketsByStatus('concluido'));
  const remaining = Math.max(0, expected - executed);
  const progress = expected > 0 ? Math.min(100, (executed / expected) * 100) : 0;
  const progressDegrees = Math.max(0, Math.min(100, progress)) * 3.6;

  if (els.finance.expectedValue) els.finance.expectedValue.textContent = formatCurrency(expected);
  if (els.finance.executedValue) els.finance.executedValue.textContent = formatCurrency(executed);
  if (els.finance.remainingValue) els.finance.remainingValue.textContent = formatCurrency(remaining);
  if (els.finance.progressValue) els.finance.progressValue.textContent = `${Math.round(progress)}%`;
  if (els.finance.progressChartValue) els.finance.progressChartValue.textContent = `${Math.round(progress)}%`;
  if (els.finance.progressChart) {
    els.finance.progressChart.style.background = `conic-gradient(#22c55e 0deg ${progressDegrees}deg, #fee2e2 ${progressDegrees}deg 360deg)`;
    els.finance.progressChart.setAttribute('aria-label', `${Math.round(progress)}% do contrato faturado`);
  }
  const financeDocumentId = String(financeState.document?._id || '').trim();
  if (els.finance.sourceValue) {
    els.finance.sourceValue.textContent = financeState.source || 'Contrato';
    els.finance.sourceValue.hidden = Boolean(financeDocumentId);
  }
  if (els.finance.sourceLink) {
    els.finance.sourceLink.hidden = !financeDocumentId;
    if (financeDocumentId) {
      els.finance.sourceLink.href = `/public/ciclofinanceiro.html?id=${encodeURIComponent(financeDocumentId)}`;
      els.finance.sourceLink.textContent = String(financeState.document?.title || '').trim() || 'Ciclo financeiro';
    } else {
      els.finance.sourceLink.removeAttribute('href');
      els.finance.sourceLink.textContent = 'Ciclo financeiro';
    }
  }

  renderFinanceLineChart(normalizeFinanceChartRows());
}

function extractFinancialCycleSummary(documents = []) {
  const cycleDocuments = (Array.isArray(documents) ? documents : [])
    .filter((document) => String(document?.type || '') === 'ciclofinanceiro');
  if (!cycleDocuments.length) return { expected: null, dailyFlow: [], document: null };

  const latestDocument = cycleDocuments
    .slice()
    .sort((a, b) => new Date(b?.updatedAt || b?.createdAt || 0).getTime() - new Date(a?.updatedAt || a?.createdAt || 0).getTime())[0];
  const versions = Array.isArray(latestDocument?.versions) ? latestDocument.versions : [];
  const latestVersion = versions[versions.length - 1];
  const revenues = Array.isArray(latestVersion?.revenues) ? latestVersion.revenues : [];
  const expected = revenues.reduce((acc, revenue) => {
    const value = Number(revenue?.valorBM_ROB);
    return acc + (Number.isFinite(value) ? value : 0);
  }, 0);
  const derived = runFinancialCycleCalculations({
    ...latestDocument,
    selectedVersionIndex: 0,
    versions: latestVersion ? [latestVersion] : [],
  });

  return {
    expected: expected > 0 ? expected : null,
    dailyFlow: Array.isArray(derived?.dailyFlow) ? derived.dailyFlow : [],
    document: latestDocument,
  };
}

async function loadFinanceCycleSummary(project) {
  const linkedBusinessId = String(project?.linkedBusinessId || '').trim();
  financeState.loadingForProjectId = String(project?._id || '');
  financeState.expectedValue = null;
  financeState.dailyFlow = [];
  financeState.source = 'Contrato';
  financeState.document = null;
  updateFinancePanel();

  if (!linkedBusinessId) return;

  try {
    const business = await businessService.getById(linkedBusinessId);
    if (financeState.loadingForProjectId !== String(project?._id || '')) return;
    const { expected, dailyFlow, document } = extractFinancialCycleSummary(business?.documents);
    financeState.document = document || null;
    financeState.dailyFlow = Array.isArray(dailyFlow) ? dailyFlow : [];
    if (Number.isFinite(expected) && expected > 0) {
      financeState.expectedValue = expected;
      financeState.source = 'Ciclo financeiro';
    }
  } catch (error) {
    console.warn('[operations-project] Falha ao carregar ciclo financeiro vinculado', error);
  } finally {
    if (financeState.loadingForProjectId === String(project?._id || '')) {
      updateFinancePanel();
    }
  }
}

function normalizeBillingTickets(rawTickets = []) {
  if (!Array.isArray(rawTickets)) return [];

  return rawTickets
    .map((ticket) => {
      if (!ticket || typeof ticket !== 'object') return null;
      const id = String(ticket.id || ticket.ticketId || ticket._id || '').trim();
      if (!id) return null;

      const rawValue = Number(ticket.value);
      return {
        id,
        measurementDate: String(ticket.measurementDate || '').trim(),
        costCenter: String(ticket.costCenter || '').trim(),
        bmContact: String(ticket.bmContact || '').trim(),
        value: Number.isFinite(rawValue) ? rawValue : 0,
        comments: String(ticket.comments || '').trim(),
        invoiceNumber: String(ticket.invoiceNumber || '').trim(),
        status: normalizeBillingStatus(ticket.status),
        requestedAt: ticket.requestedAt || null,
        finalizedAt: ticket.finalizedAt || null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const statusWeightA = a.status === 'pendente' ? 0 : 1;
      const statusWeightB = b.status === 'pendente' ? 0 : 1;
      if (statusWeightA !== statusWeightB) return statusWeightA - statusWeightB;
      const dateA = new Date(a.requestedAt || a.measurementDate || 0).getTime();
      const dateB = new Date(b.requestedAt || b.measurementDate || 0).getTime();
      return dateB - dateA;
    });
}

function renderBillingTickets() {
  if (!els.billing.tableBody) return;

  const tickets = Array.isArray(billingState.tickets) ? billingState.tickets : [];
  els.billing.tableBody.innerHTML = '';

  if (!tickets.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 7;
    cell.className = 'billing-table-empty';
    cell.textContent = 'Nenhum boletim registrado para este projeto.';
    row.appendChild(cell);
    els.billing.tableBody.appendChild(row);
  } else {
    tickets.forEach((ticket) => {
      const row = document.createElement('tr');
      const statusLabel = ticket.status === 'concluido' ? 'Concluido' : 'Pendente';
      const statusClass = ticket.status === 'concluido' ? 'completed' : 'pending';

      const dateCell = document.createElement('td');
      dateCell.textContent = formatDateOnly(ticket.measurementDate);
      row.appendChild(dateCell);

      const costCenterCell = document.createElement('td');
      costCenterCell.textContent = safeValue(ticket.costCenter, '-');
      row.appendChild(costCenterCell);

      const contactCell = document.createElement('td');
      contactCell.textContent = safeValue(ticket.bmContact, '-');
      row.appendChild(contactCell);

      const valueCell = document.createElement('td');
      valueCell.textContent = formatCurrency(ticket.value);
      row.appendChild(valueCell);

      const commentsCell = document.createElement('td');
      commentsCell.textContent = safeValue(ticket.comments, '-');
      row.appendChild(commentsCell);

      const invoiceCell = document.createElement('td');
      invoiceCell.textContent = safeValue(ticket.invoiceNumber, '-');
      row.appendChild(invoiceCell);

      const statusCell = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `billing-status-badge ${statusClass}`;
      badge.textContent = statusLabel;
      statusCell.appendChild(badge);
      row.appendChild(statusCell);

      els.billing.tableBody.appendChild(row);
    });
  }

  if (els.billing.count) {
    const total = tickets.length;
    els.billing.count.textContent = `${total} ${total === 1 ? 'boletim' : 'boletins'}`;
  }
  updateBillingSummary();
}

function resetBillingForm({ keepCostCenter = true } = {}) {
  if (!els.billing.form) return;
  els.billing.form.reset();
  if (keepCostCenter && els.billing.fields.costCenter) {
    const fallbackCostCenter = String(currentProject?.costCenterNumber || '').trim();
    if (fallbackCostCenter) {
      els.billing.fields.costCenter.value = fallbackCostCenter;
    }
  }
}

function collectBillingPayload() {
  return {
    measurementDate: String(els.billing.fields.measurementDate?.value || '').trim(),
    costCenter: String(els.billing.fields.costCenter?.value || '').trim(),
    bmContact: String(els.billing.fields.bmContact?.value || '').trim(),
    comments: String(els.billing.fields.comments?.value || '').trim(),
    value: Number(els.billing.fields.value?.value || 0),
  };
}

async function submitBillingTicket(event) {
  event?.preventDefault();
  if (!projectId || billingState.saving || isBusy || isEditMode) return;

  const payload = collectBillingPayload();
  if (!payload.measurementDate) {
    setBillingStatus('Informe a data da medicao.', 'error');
    els.billing.fields.measurementDate?.focus();
    return;
  }
  if (!payload.costCenter) {
    setBillingStatus('Informe o centro de custo.', 'error');
    els.billing.fields.costCenter?.focus();
    return;
  }
  if (!payload.bmContact) {
    setBillingStatus('Informe o contato para envio do BM.', 'error');
    els.billing.fields.bmContact?.focus();
    return;
  }
  if (!Number.isFinite(payload.value) || payload.value <= 0) {
    setBillingStatus('Informe um valor numerico positivo.', 'error');
    els.billing.fields.value?.focus();
    return;
  }

  try {
    billingState.saving = true;
    refreshControls();
    setBillingStatus('Registrando BM como pendente...');

    const response = await operationProjectService.createBillingTicket(projectId, payload);
    const source = Array.isArray(response?.billingTickets)
      ? response.billingTickets
      : [...billingState.tickets, response?.ticket].filter(Boolean);
    billingState.tickets = normalizeBillingTickets(source);
    renderBillingTickets();

    if (currentProject) {
      currentProject = {
        ...currentProject,
        billingTickets: billingState.tickets,
      };
      if (response?.ticket?.updatedAt) {
        currentProject.updatedAt = response.ticket.updatedAt;
        if (els.updatedBadge) {
          els.updatedBadge.textContent = `Atualizado: ${formatDateTime(currentProject.updatedAt)}`;
        }
      }
    }

    resetBillingForm({ keepCostCenter: true });
    setBillingStatus('BM adicionado com status pendente.', 'success');
  } catch (error) {
    console.error('[operations-project] Falha ao criar BM', error);
    setBillingStatus('Falha ao registrar BM.', 'error');
  } finally {
    billingState.saving = false;
    refreshControls();
  }
}

function setupBillingEvents() {
  els.billing.summaryCard?.addEventListener('click', () => {
    if (isBusy) return;
    openBillingModal();
  });

  els.billing.summaryCard?.addEventListener('keydown', (event) => {
    if (isBusy) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openBillingModal();
    }
  });

  els.billing.modalCloseBtn?.addEventListener('click', closeBillingModal);
  els.billing.modalCloseFooterBtn?.addEventListener('click', closeBillingModal);
  els.billing.modal?.addEventListener('click', (event) => {
    if (event.target === els.billing.modal && !isBusy) {
      closeBillingModal();
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !isBusy && billingState.modalOpen) {
      closeBillingModal();
    }
  });
}

function formatFieldDisplayValue(key, value) {
  if (key === 'totalValue') {
    return formatCurrency(value);
  }
  if (key === 'projectStage') {
    return normalizeStage(value);
  }
  const text = String(value || '').trim();
  return text || 'Nao informado';
}

function updateProjectBreadcrumb(project) {
  const breadcrumb = els.breadcrumb;
  if (!breadcrumb?.nav) return;

  const year = extractYear(project?.createdAt || project?.date || project?.updatedAt);
  const client = safeValue(project?.client, 'Cliente');
  const projectName = safeValue(project?.name, 'Projeto');

  if (breadcrumb.year) breadcrumb.year.textContent = year || 'Ano';
  if (breadcrumb.client) breadcrumb.client.textContent = client;
  if (breadcrumb.project) breadcrumb.project.textContent = projectName;

  breadcrumb.nav.hidden = false;
}

function updateStageQuickMenuSelection(stage) {
  const normalizedCurrent = normalizeStage(stage);
  els.stageQuick.options.forEach((option) => {
    const value = normalizeStage(option.dataset.stageValue);
    option.classList.toggle('is-current', value === normalizedCurrent);
  });
  updateStageTracker(normalizedCurrent);
}

function updateStageTracker(stage) {
  const normalizedStage = normalizeStage(stage);
  const activeIndex = Math.max(0, STAGE_ORDER.indexOf(normalizedStage));
  els.stageTracker.steps.forEach((step, index) => {
    step.classList.toggle('is-active', index === activeIndex);
    step.classList.toggle('is-complete', index < activeIndex);
  });
  els.stageTracker.lines.forEach((line, index) => {
    line.classList.toggle('is-complete', index < activeIndex);
  });
}

function setActiveProjectPageTab(tab) {
  const nextTab = tab === 'files' ? 'files' : 'info';
  els.pageTabs.buttons.forEach((button) => {
    const isActive = button.dataset.projectPageTab === nextTab;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
  els.pageTabs.panels.forEach((panel) => {
    const isActive = panel.dataset.projectPagePanel === nextTab;
    panel.hidden = !isActive;
    panel.classList.toggle('is-active', isActive);
  });

  if (nextTab === 'files') {
    ensureSharePointFilesLoaded();
  }
}

function setStageQuickMenuOpen(nextOpen) {
  const shouldOpen = Boolean(nextOpen);
  if (!els.stageQuick.menu || !els.stageBadge) return;
  isStageQuickMenuOpen = shouldOpen;
  els.stageQuick.menu.hidden = !shouldOpen;
  els.stageBadge.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  if (shouldOpen) {
    updateStageQuickMenuSelection(els.stageBadge.textContent || currentProject?.projectStage);
  }
}

async function applyStageChange(nextStageRaw) {
  if (!projectId || !currentProject || isBusy) return;
  const nextStage = normalizeStage(nextStageRaw);
  const currentStage = normalizeStage(
    isEditMode ? (els.fields.projectStage?.value || currentProject?.projectStage) : currentProject?.projectStage
  );
  if (!nextStage || nextStage === currentStage) return;

  if (isEditMode) {
    if (els.fields.projectStage) {
      els.fields.projectStage.value = nextStage;
    }
    if (els.stageBadge) {
      els.stageBadge.textContent = nextStage;
    }
    updateStageQuickMenuSelection(nextStage);
    if (els.hero) {
      els.hero.dataset.stage = nextStage;
    }
    updateReadOnlyValueFields();
    renderRequiredActionCards();
    updateCrosscheckingActionCard();
    syncActionModal();
    setStatus('Etapa atualizada. Clique em Salvar para confirmar.', 'success');
    return;
  }

  try {
    setBusy(true);
    setStatus('Atualizando etapa do projeto...');
    const updated = await operationProjectService.updateProject(projectId, {
      projectStage: nextStage,
    });
    applyProject(updated);
    setStatus('Etapa atualizada com sucesso.', 'success');
  } catch (error) {
    console.error('[operations-project] Falha ao atualizar etapa do projeto', error);
    setStatus('Falha ao atualizar etapa do projeto.', 'error');
  } finally {
    setBusy(false);
  }
}

function normalizeRequiredActions(rawActions) {
  const source = (rawActions && typeof rawActions === 'object') ? rawActions : {};
  const normalized = {};
  REQUIRED_ACTION_KEYS.forEach((key) => {
    normalized[key] = Boolean(source[key]);
  });
  return normalized;
}

function getRequiredActionState(actionKey) {
  if (!REQUIRED_ACTION_KEYS.includes(actionKey)) return false;
  return Boolean(requiredActionsState[actionKey]);
}

function getArtRequestText(data = openingMeetingState.data) {
  const normalized = normalizeOpeningMeetingData(data);
  return String(normalized.responses?.artRequest || '').trim();
}

function getPersistedArtRequestText() {
  return getArtRequestText(currentProject?.others?.openingMeeting);
}

function getActionCompletionState(actionKey) {
  if (actionKey === ART_REQUEST_ACTION_KEY) {
    return getRequiredActionState(actionKey) || Boolean(getPersistedArtRequestText());
  }
  return getRequiredActionState(actionKey);
}

function getCurrentStageForActionRules() {
  const stageFromEdit = isEditMode ? String(els.fields.projectStage?.value || '').trim() : '';
  if (stageFromEdit) return normalizeStage(stageFromEdit);

  const stageFromProject = String(currentProject?.projectStage || '').trim();
  if (stageFromProject) return normalizeStage(stageFromProject);

  return normalizeStage(els.stageBadge?.textContent || 'Abertura');
}

function getRequiredActionKeySetForStage(stageValue = getCurrentStageForActionRules()) {
  const normalizedStage = normalizeStage(stageValue);
  const requiredKeys = REQUIRED_ACTION_KEYS_BY_STAGE[normalizedStage] || REQUIRED_ACTION_KEYS_BY_STAGE.Abertura;
  return new Set(requiredKeys);
}

function resolveActionVisualState({ completed, required }) {
  if (completed) return ACTION_VISUAL_STATES.completed;
  if (required) return ACTION_VISUAL_STATES.irregular;
  return ACTION_VISUAL_STATES.pending;
}

function applyActionVisualState({ card, dot, status }, visualState) {
  if (!visualState) return;

  if (card) {
    card.classList.remove(...ACTION_VISUAL_CLASSNAMES);
    card.classList.add(visualState.className);
  }

  if (dot) {
    dot.textContent = visualState.dot;
  }

  if (status) {
    status.textContent = visualState.label;
    status.classList.remove(...ACTION_VISUAL_CLASSNAMES);
    status.classList.add(visualState.className);
  }
}

function renderRequiredActionCards() {
  const requiredKeySet = getRequiredActionKeySetForStage();
  els.actions.cards.forEach((card) => {
    const key = String(card?.dataset?.projectActionKey || '').trim();
    if (!REQUIRED_ACTION_KEYS.includes(key)) return;

    const visualState = resolveActionVisualState({
      completed: getActionCompletionState(key),
      required: requiredKeySet.has(key),
    });
    card.classList.toggle('is-active', key === activeRequiredActionKey);
    applyActionVisualState(
      {
        card,
        dot: card.querySelector('[data-project-action-dot]'),
        status: card.querySelector('[data-project-action-status]'),
      },
      visualState
    );
  });
  renderPendingMap();
}

function renderPendingMap() {
  const total = REQUIRED_ACTION_KEYS.length;
  const completed = REQUIRED_ACTION_KEYS.filter((key) => getActionCompletionState(key)).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  const degrees = Math.round((percent / 100) * 360);
  const pendingLabels = REQUIRED_ACTIONS
    .filter((action) => !getActionCompletionState(action.key))
    .map((action) => action.title);

  if (els.actions.pendingMapChart) {
    els.actions.pendingMapChart.style.background = `conic-gradient(var(--repo-brand) 0deg ${degrees}deg, #e2e8f0 ${degrees}deg 360deg)`;
    els.actions.pendingMapChart.setAttribute('aria-label', `${percent}% de informações preenchidas`);
  }
  if (els.actions.pendingMapValue) {
    els.actions.pendingMapValue.textContent = `${percent}%`;
  }
  if (els.actions.pendingMapStatus) {
    els.actions.pendingMapStatus.textContent = `${completed} de ${total} ações concluídas.`;
  }
  if (els.actions.pendingMapDetail) {
    els.actions.pendingMapDetail.textContent = pendingLabels.length
      ? `${pendingLabels.join(' e ')} ${pendingLabels.length === 1 ? 'pendente.' : 'pendentes.'}`
      : 'Todas as ações foram concluídas.';
  }
}
function setActionModalOpen(isOpen) {
  const modal = els.actions.modal;
  if (!modal) return;
  modal.hidden = !isOpen;
  modal.classList.toggle('is-open', isOpen);
  refreshControls();
}

function setRiskMatrixSaveStatus(message, type = '') {
  const saveStatus = els.actions.riskMatrix?.saveStatus;
  if (!saveStatus) return;
  saveStatus.textContent = message || '';
  saveStatus.classList.toggle('is-error', type === 'error');
  saveStatus.classList.toggle('is-success', type === 'success');
}

function renderRiskMatrixPanel() {
  const panel = els.actions.riskMatrix?.panel;
  if (!panel) return;

  const data = normalizeRiskMatrixData(riskMatrixState.data);
  riskMatrixState.data = data;
  els.actions.riskMatrix.fields.forEach((field) => {
    const group = field?.dataset?.riskMatrixGroup;
    const factor = field?.dataset?.riskMatrixFactor;
    if (!group || !factor) return;
    const value = data?.[group]?.[factor];
    field.value = value ? String(value) : '';
  });

  const result = calculateRiskMatrixResult(data);
  if (els.actions.riskMatrix.resultScore) {
    els.actions.riskMatrix.resultScore.textContent = result.complete ? String(result.score) : '-';
  }
  if (els.actions.riskMatrix.resultClass) {
    const resultClass = els.actions.riskMatrix.resultClass;
    resultClass.textContent = result.complete ? result.classification : 'Nao calculado';
    resultClass.classList.remove(...RISK_MATRIX_CLASSNAMES);
    const className = getRiskLevelClassname(result.classification);
    if (className) resultClass.classList.add(className);
  }
}

function hydrateRiskMatrixFromProject(project) {
  riskMatrixState.data = normalizeRiskMatrixData(project?.others?.riskMatrix);
  renderRiskMatrixPanel();
  setRiskMatrixSaveStatus('');
}

function updateRiskMatrixField(field, nextValue) {
  const group = field?.dataset?.riskMatrixGroup;
  const factor = field?.dataset?.riskMatrixFactor;
  if (!group || !factor) return;
  if (!riskMatrixState.data || typeof riskMatrixState.data !== 'object') {
    riskMatrixState.data = normalizeRiskMatrixData(null);
  }
  if (!riskMatrixState.data[group] || typeof riskMatrixState.data[group] !== 'object') {
    riskMatrixState.data[group] = {};
  }
  riskMatrixState.data[group][factor] = normalizeRiskMatrixNumericValue(nextValue);
  renderRiskMatrixPanel();
  setRiskMatrixSaveStatus('Alteracoes pendentes. Clique em "Salvar matriz de risco".');
}

async function persistRiskMatrixValidation() {
  if (!projectId || !currentProject) return null;
  if (riskMatrixState.saveInFlight) {
    return riskMatrixState.saveInFlight;
  }

  const result = calculateRiskMatrixResult(riskMatrixState.data);
  const nextRequiredActions = {
    ...normalizeRequiredActions(currentProject?.requiredActions),
    riskMatrixValidation: result.complete,
  };

  const payload = {
    riskMatrix: riskMatrixState.data,
    requiredActions: nextRequiredActions,
  };

  setRiskMatrixSaveStatus('Salvando matriz de risco...');
  riskMatrixState.saveInFlight = operationProjectService.updateProject(projectId, payload)
    .then((updated) => {
      applyProject(updated);
      setRiskMatrixSaveStatus('Matriz de risco salva com sucesso.', 'success');
      return updated;
    })
    .catch((error) => {
      console.error('[operations-project] Falha ao salvar matriz de risco', error);
      setRiskMatrixSaveStatus('Falha ao salvar matriz de risco.', 'error');
      setStatus('Falha ao salvar matriz de risco.', 'error');
      return null;
    })
    .finally(() => {
      riskMatrixState.saveInFlight = null;
    });

  return riskMatrixState.saveInFlight;
}

function setOpeningMeetingSaveStatus(message, type = '') {
  const statusEl = els.actions.openingMeeting?.status;
  if (!statusEl) return;
  statusEl.textContent = message || '';
  statusEl.classList.toggle('is-error', type === 'error');
  statusEl.classList.toggle('is-success', type === 'success');
}

function renderOpeningMeetingField(field, responses) {
  const wrapper = document.createElement('div');
  wrapper.className = `opening-meeting-field ${field.wide ? 'is-wide' : ''}`.trim();

  const fieldId = `projectOpeningMeeting-${field.key}`;

  if (field.type === 'multi') {
    const label = document.createElement('p');
    label.className = 'opening-meeting-field-label';
    label.textContent = field.label;
    wrapper.appendChild(label);
    if (field.help) {
      const help = document.createElement('p');
      help.className = 'opening-meeting-field-help';
      help.textContent = field.help;
      wrapper.appendChild(help);
    }

    const optionGrid = document.createElement('div');
    optionGrid.className = 'opening-meeting-option-grid';
    const selectedValues = Array.isArray(responses[field.key]) ? responses[field.key] : [];
    (field.options || []).forEach((option) => {
      const optionLabel = document.createElement('label');
      optionLabel.className = 'opening-meeting-option';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = option;
      input.checked = selectedValues.includes(option);
      input.dataset.openingMeetingField = field.key;
      input.addEventListener('change', () => updateOpeningMeetingResponse(field.key, option, input.checked));
      const text = document.createElement('span');
      text.textContent = option;
      optionLabel.appendChild(input);
      optionLabel.appendChild(text);
      optionGrid.appendChild(optionLabel);
    });
    wrapper.appendChild(optionGrid);
    return wrapper;
  }

  if (field.type === 'riskMatrixButton') {
    const label = document.createElement('p');
    label.className = 'opening-meeting-field-label';
    label.textContent = field.label;
    wrapper.appendChild(label);
    if (field.help) {
      const help = document.createElement('p');
      help.className = 'opening-meeting-field-help';
      help.textContent = field.help;
      wrapper.appendChild(help);
    }

    const actionRow = document.createElement('div');
    actionRow.className = 'opening-meeting-action-row';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn primary sm opening-meeting-action-button';
    button.dataset.openingMeetingField = field.key;
    button.textContent = getActionCompletionState(RISK_MATRIX_ACTION_KEY)
      ? 'Matriz de risco validada'
      : 'Validar matriz de risco';
    button.addEventListener('click', () => openRequiredActionModal(RISK_MATRIX_ACTION_KEY));
    actionRow.appendChild(button);

    const status = document.createElement('span');
    status.className = 'opening-meeting-action-status';
    status.textContent = getActionCompletionState(RISK_MATRIX_ACTION_KEY)
      ? 'Concluida'
      : 'Pendente';
    actionRow.appendChild(status);
    wrapper.appendChild(actionRow);
    return wrapper;
  }

  const label = document.createElement('label');
  label.setAttribute('for', fieldId);
  label.textContent = field.label;
  wrapper.appendChild(label);
  if (field.help) {
    const help = document.createElement('p');
    help.className = 'opening-meeting-field-help';
    help.textContent = field.help;
    wrapper.appendChild(help);
  }

  let control;
  if (field.type === 'select') {
    control = document.createElement('select');
    (field.options || []).forEach((option) => {
      const optionEl = document.createElement('option');
      optionEl.value = option.value;
      optionEl.textContent = option.label;
      control.appendChild(optionEl);
    });
    control.value = String(responses[field.key] || '');
    control.addEventListener('change', () => updateOpeningMeetingResponse(field.key, control.value));
  } else if (field.type === 'textarea') {
    control = document.createElement('textarea');
    control.rows = field.wide ? 3 : 2;
    control.value = String(responses[field.key] || '');
    control.addEventListener('input', () => updateOpeningMeetingResponse(field.key, control.value));
  } else {
    control = document.createElement('input');
    control.type = 'text';
    control.value = String(responses[field.key] || '');
    control.addEventListener('input', () => updateOpeningMeetingResponse(field.key, control.value));
  }
  control.id = fieldId;
  control.dataset.openingMeetingField = field.key;
  wrapper.appendChild(control);
  return wrapper;
}

function renderOpeningMeetingParticipantsPanel(normalized = normalizeOpeningMeetingData(openingMeetingState.data)) {
  const sectionEl = document.createElement('section');
  sectionEl.className = 'opening-meeting-form-section opening-meeting-participants-section';

  const title = document.createElement('h4');
  title.textContent = 'Participantes';
  sectionEl.appendChild(title);

  const helper = document.createElement('p');
  helper.className = 'opening-meeting-field-help';
  helper.textContent = 'Selecione usuários do sistema. Cada participante selecionado recebe uma pendência de assinatura na página do usuário.';
  sectionEl.appendChild(helper);

  const selectWrap = document.createElement('div');
  selectWrap.className = 'opening-meeting-participant-picker';

  const select = document.createElement('select');
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Adicionar participante';
  select.appendChild(placeholder);

  const selectedIds = new Set((normalized.participants || []).map((participant) => participant.userId).filter(Boolean));
  const users = Array.isArray(responsibleUsersState.items) ? responsibleUsersState.items : [];
  users
    .slice()
    .sort((a, b) => getUserDisplayName(a).localeCompare(getUserDisplayName(b), 'pt-BR'))
    .forEach((user) => {
      const userId = String(user?._id || user?.id || '').trim();
      if (!userId || selectedIds.has(userId)) return;
      const option = document.createElement('option');
      option.value = userId;
      option.textContent = `${getUserDisplayName(user)}${user.email ? ` - ${user.email}` : ''}`;
      select.appendChild(option);
    });
  select.addEventListener('change', () => {
    const userId = String(select.value || '').trim();
    const user = users.find((item) => String(item?._id || item?.id || '') === userId);
    if (!user) return;
    updateOpeningMeetingParticipants(toggleApprovalParticipant(openingMeetingState.data.participants, user, true));
  });
  selectWrap.appendChild(select);
  sectionEl.appendChild(selectWrap);

  const list = document.createElement('div');
  list.className = 'opening-meeting-participant-list';
  if (!normalized.participants.length) {
    const empty = document.createElement('p');
    empty.className = 'opening-meeting-participant-empty';
    empty.textContent = 'Nenhum participante selecionado.';
    list.appendChild(empty);
  } else {
    normalized.participants.forEach((participant) => {
      const item = document.createElement('article');
      item.className = 'opening-meeting-participant-item';

      const avatar = document.createElement('span');
      avatar.className = 'opening-meeting-participant-avatar';
      avatar.textContent = String(participant.name || '?').trim().slice(0, 1).toUpperCase() || '?';
      item.appendChild(avatar);

      const body = document.createElement('div');
      body.className = 'opening-meeting-participant-body';
      const name = document.createElement('p');
      name.className = 'opening-meeting-participant-name';
      name.textContent = participant.name;
      const meta = document.createElement('p');
      meta.className = 'opening-meeting-participant-meta';
      meta.textContent = participant.signedAt
        ? `Assinado em ${formatDateTime(participant.signedAt)}`
        : 'Assinatura pendente';
      body.appendChild(name);
      body.appendChild(meta);
      item.appendChild(body);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'btn ghost sm';
      removeBtn.type = 'button';
      removeBtn.textContent = 'Remover';
      removeBtn.addEventListener('click', () => {
        updateOpeningMeetingParticipants(
          (openingMeetingState.data.participants || []).filter((entry) => entry.userId !== participant.userId)
        );
      });
      item.appendChild(removeBtn);
      list.appendChild(item);
    });
  }
  sectionEl.appendChild(list);

  return sectionEl;
}

function renderOpeningMeetingForm() {
  const formEl = els.actions.openingMeeting?.form;
  if (!formEl) return;

  const normalized = normalizeOpeningMeetingData(openingMeetingState.data);
  openingMeetingState.data = normalized;
  formEl.innerHTML = '';

  const tabs = [
    { id: 'participants', title: 'Participantes' },
    ...OPENING_MEETING_SECTIONS.map((section) => ({ id: section.id, title: section.title, section })),
  ];
  const activeTab = tabs.some((tab) => tab.id === openingMeetingUiState.activeTab)
    ? openingMeetingUiState.activeTab
    : 'participants';
  openingMeetingUiState.activeTab = activeTab;

  const tabsEl = document.createElement('div');
  tabsEl.className = 'opening-meeting-tabs';
  tabs.forEach((tab) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `opening-meeting-tab ${tab.id === activeTab ? 'is-active' : ''}`.trim();
    button.textContent = tab.title;
    button.addEventListener('click', () => {
      openingMeetingUiState.activeTab = tab.id;
      renderOpeningMeetingPanel();
      refreshControls();
    });
    tabsEl.appendChild(button);
  });
  formEl.appendChild(tabsEl);

  const active = tabs.find((tab) => tab.id === activeTab);
  if (active?.id === 'participants') {
    formEl.appendChild(renderOpeningMeetingParticipantsPanel(normalized));
    return;
  }

  const section = active?.section;
  if (!section) return;

  const sectionEl = document.createElement('section');
  sectionEl.className = 'opening-meeting-form-section';

  const title = document.createElement('h4');
  title.textContent = section.title;
  sectionEl.appendChild(title);

  const fieldsEl = document.createElement('div');
  fieldsEl.className = 'opening-meeting-fields';
  section.fields
    .filter((field) => !field.actionOnly)
    .forEach((field) => {
      fieldsEl.appendChild(renderOpeningMeetingField(field, normalized.responses));
    });
  sectionEl.appendChild(fieldsEl);
  formEl.appendChild(sectionEl);
}

function renderOpeningMeetingPanel() {
  const panel = els.actions.openingMeeting?.panel;
  if (!panel) return;

  const normalized = normalizeOpeningMeetingData(openingMeetingState.data);
  openingMeetingState.data = normalized;
  renderOpeningMeetingForm();

  const finalized = getRequiredActionState(OPENING_MEETING_ACTION_KEY);
  if (finalized) {
    const finalizedAt = normalized.finalizedAt ? formatDateTime(normalized.finalizedAt) : '-';
    setOpeningMeetingSaveStatus(`Reuniao finalizada em ${finalizedAt}.`, 'success');
  } else if (isOpeningMeetingReadyForFinalization(normalized)) {
    setOpeningMeetingSaveStatus('Checklist completo. Clique em "Finalizar reuniao de abertura".', 'success');
  } else {
    const missingCount = getOpeningMeetingMissingFields(normalized).length;
    setOpeningMeetingSaveStatus(`${missingCount} campos pendentes para finalizar a reuniao de abertura.`);
  }
}

function hydrateOpeningMeetingFromProject(project) {
  openingMeetingState.data = normalizeOpeningMeetingData(project?.others?.openingMeeting);
  const responses = openingMeetingState.data.responses || {};
  const defaults = {
    projectTitleAzc: project?.name,
    costCenter: project?.costCenterNumber,
    cnpj: project?.companyCnpj,
    commercialResponsible: project?.commercialResponsible,
    projectManager: project?.operationsResponsible,
  };
  Object.entries(defaults).forEach(([key, value]) => {
    if (String(responses[key] || '').trim()) return;
    responses[key] = String(value || '').trim();
  });
  openingMeetingState.data = normalizeOpeningMeetingData({
    ...openingMeetingState.data,
    responses,
  });
  renderOpeningMeetingPanel();
}

function setArtRequestStatus(message, type = '') {
  const statusEl = els.actions.artRequest?.status;
  if (!statusEl) return;
  statusEl.textContent = message || '';
  statusEl.classList.toggle('is-error', type === 'error');
  statusEl.classList.toggle('is-success', type === 'success');
}

function renderArtRequestPanel() {
  const field = els.actions.artRequest?.field;
  if (!field) return;
  field.value = getArtRequestText();
  if (getActionCompletionState(ART_REQUEST_ACTION_KEY)) {
    setArtRequestStatus('Solicitação de ART registrada.', 'success');
  } else {
    setArtRequestStatus('Informe os dados para solicitar a ART.');
  }
}

function updateArtRequestDraft(value) {
  const normalized = normalizeOpeningMeetingData(openingMeetingState.data);
  normalized.responses.artRequest = value == null ? '' : String(value);
  openingMeetingState.data = normalizeOpeningMeetingData(normalized);
  setArtRequestStatus('Alterações pendentes. Clique em "Salvar solicitação de ART".');
  renderPendingMap();
  renderRequiredActionCards();
  refreshControls();
}

async function saveArtRequest() {
  if (!projectId || !currentProject) return;
  const normalizedData = normalizeOpeningMeetingData(openingMeetingState.data);
  const artRequest = getArtRequestText(normalizedData);

  if (!artRequest) {
    setArtRequestStatus('Preencha os dados da solicitação de ART antes de salvar.', 'error');
    return;
  }

  const nextRequiredActions = {
    ...normalizeRequiredActions(currentProject?.requiredActions),
    [ART_REQUEST_ACTION_KEY]: true,
  };

  try {
    setBusy(true);
    setArtRequestStatus('Salvando solicitação de ART...');
    const updated = await operationProjectService.updateProject(projectId, {
      openingMeeting: {
        ...normalizedData,
        completed: normalizedData.completed,
        finalizedAt: normalizedData.finalizedAt,
      },
      requiredActions: nextRequiredActions,
    });
    applyProject(updated);
    openRequiredActionModal(ART_REQUEST_ACTION_KEY);
    setArtRequestStatus('Solicitação de ART salva.', 'success');
  } catch (error) {
    console.error('[operations-project] Falha ao salvar solicitacao de ART', error);
    setArtRequestStatus('Falha ao salvar solicitação de ART.', 'error');
    setStatus('Falha ao salvar solicitação de ART.', 'error');
  } finally {
    setBusy(false);
  }
}

function updateOpeningMeetingResponse(key, value, checked = null) {
  const field = OPENING_MEETING_FIELDS.find((item) => item.key === key);
  if (!field) return;

  const normalized = normalizeOpeningMeetingData(openingMeetingState.data);
  if (field.type === 'multi') {
    const currentValues = Array.isArray(normalized.responses[key]) ? normalized.responses[key] : [];
    if (checked) {
      normalized.responses[key] = currentValues.includes(value) ? currentValues : [...currentValues, value];
    } else {
      normalized.responses[key] = currentValues.filter((item) => item !== value);
    }
  } else {
    normalized.responses[key] = value == null ? '' : String(value);
  }
  normalized.completed = false;
  normalized.finalizedAt = null;
  openingMeetingState.data = normalizeOpeningMeetingData(normalized);

  const missingCount = getOpeningMeetingMissingFields(openingMeetingState.data).length;
  if (missingCount === 0) {
    setOpeningMeetingSaveStatus('Checklist completo. Clique em "Finalizar reuniao de abertura".', 'success');
  } else {
    setOpeningMeetingSaveStatus(`${missingCount} campos pendentes para finalizar a reuniao de abertura.`);
  }
  refreshControls();
}

function updateOpeningMeetingParticipants(participants = []) {
  const normalized = normalizeOpeningMeetingData(openingMeetingState.data);
  normalized.participants = normalizeApprovalParticipants(participants, responsibleUsersState.items);
  normalized.completed = false;
  normalized.finalizedAt = null;
  openingMeetingState.data = normalizeOpeningMeetingData(normalized);
  setOpeningMeetingSaveStatus('Participantes atualizados. Clique em "Salvar reunião de abertura".');
  renderOpeningMeetingPanel();
  refreshControls();
}

async function finalizeOpeningMeeting() {
  if (!projectId || !currentProject) return;

  const normalizedData = normalizeOpeningMeetingData(openingMeetingState.data);
  openingMeetingState.data = normalizedData;
  if (!isOpeningMeetingReadyForFinalization(normalizedData)) {
    const missingCount = getOpeningMeetingMissingFields(normalizedData).length;
    setOpeningMeetingSaveStatus(
      `Preencha todos os itens para finalizar a reuniao. Pendentes: ${missingCount}.`,
      'error'
    );
    return;
  }

  const nextRequiredActions = {
    ...normalizeRequiredActions(currentProject?.requiredActions),
    openingMeeting: true,
  };

  const payload = {
    openingMeeting: {
      ...normalizedData,
      completed: true,
      finalizedAt: new Date().toISOString(),
    },
    requiredActions: nextRequiredActions,
  };
  const shouldMoveToOperationStage = normalizeStage(currentProject?.projectStage) === 'Abertura';
  if (shouldMoveToOperationStage) {
    payload.projectStage = 'Contrato em andamento';
  }

  try {
    setBusy(true);
    setOpeningMeetingSaveStatus('Finalizando reuniao de abertura...');
    const updated = await operationProjectService.updateProject(projectId, payload);
    applyProject(updated);
    closeRequiredActionModal();
    if (shouldMoveToOperationStage) {
      setStatus('Reuniao de abertura finalizada. Projeto movido para "Contrato em andamento".', 'success');
    } else {
      setStatus('Reuniao de abertura finalizada com sucesso.', 'success');
    }
  } catch (error) {
    console.error('[operations-project] Falha ao finalizar reuniao de abertura', error);
    setOpeningMeetingSaveStatus('Falha ao finalizar reuniao de abertura.', 'error');
    setStatus('Falha ao finalizar reuniao de abertura.', 'error');
  } finally {
    setBusy(false);
  }
}

async function saveOpeningMeetingDraft() {
  if (!projectId || !currentProject) return;

  const normalizedData = normalizeOpeningMeetingData(openingMeetingState.data);
  openingMeetingState.data = normalizedData;

  try {
    setBusy(true);
    setOpeningMeetingSaveStatus('Salvando reuniao de abertura...');
    const updated = await operationProjectService.updateProject(projectId, {
      openingMeeting: {
        ...normalizedData,
        completed: false,
        finalizedAt: null,
      },
    });
    applyProject(updated);
    openRequiredActionModal(OPENING_MEETING_ACTION_KEY);
    setOpeningMeetingSaveStatus('Reuniao de abertura salva.', 'success');
  } catch (error) {
    console.error('[operations-project] Falha ao salvar reuniao de abertura', error);
    setOpeningMeetingSaveStatus('Falha ao salvar reuniao de abertura.', 'error');
    setStatus('Falha ao salvar reuniao de abertura.', 'error');
  } finally {
    setBusy(false);
  }
}

function syncActionModal() {
  const key = activeRequiredActionKey;
  const modal = els.actions.modal;
  if (!modal) return;

  if (!key) {
    modal.dataset.mode = 'launcher';
    if (els.actions.modalTitle) {
      els.actions.modalTitle.textContent = 'Ações obrigatórias';
    }
    if (els.actions.modalDescription) {
      els.actions.modalDescription.textContent = '';
      els.actions.modalDescription.hidden = true;
    }
    if (els.actions.modalStatus) {
      els.actions.modalStatus.textContent = 'Pendente';
      els.actions.modalStatus.classList.remove(...ACTION_VISUAL_CLASSNAMES);
    }
    if (els.actions.riskMatrix.panel) els.actions.riskMatrix.panel.hidden = true;
    if (els.actions.openingMeeting.panel) els.actions.openingMeeting.panel.hidden = true;
    if (els.actions.artRequest.panel) els.actions.artRequest.panel.hidden = true;
    if (els.actions.genericPanel) els.actions.genericPanel.hidden = true;
    if (els.actions.modalToggleBtn) els.actions.modalToggleBtn.hidden = true;
    if (els.actions.riskMatrix.saveBtn) els.actions.riskMatrix.saveBtn.hidden = true;
    if (els.actions.openingMeeting.saveBtn) els.actions.openingMeeting.saveBtn.hidden = true;
    if (els.actions.openingMeeting.finalizeBtn) els.actions.openingMeeting.finalizeBtn.hidden = true;
    if (els.actions.artRequest.saveBtn) els.actions.artRequest.saveBtn.hidden = true;
    if (els.actions.modalCancelBtn) els.actions.modalCancelBtn.hidden = true;
    renderRequiredActionCards();
    return;
  }

  const action = requiredActionByKey.get(key);
  if (!action) return;
  modal.dataset.mode = 'action';
  const isRiskMatrixAction = key === RISK_MATRIX_ACTION_KEY;
  const isOpeningMeetingAction = key === OPENING_MEETING_ACTION_KEY;
  const isArtRequestAction = key === ART_REQUEST_ACTION_KEY;
  const isGenericAction = !isRiskMatrixAction && !isOpeningMeetingAction && !isArtRequestAction;

  const completed = getActionCompletionState(key);
  const isRequired = getRequiredActionKeySetForStage().has(key);
  const visualState = resolveActionVisualState({
    completed,
    required: isRequired,
  });

  if (els.actions.modalTitle) {
    els.actions.modalTitle.textContent = action.title;
  }
  if (els.actions.modalDescription) {
    const stageHint = isRequired
      ? 'Obrigatoria na etapa atual.'
      : 'Ainda nao obrigatoria na etapa atual.';
    els.actions.modalDescription.hidden = false;
    els.actions.modalDescription.textContent = `${action.description} ${stageHint}`;
  }
  if (els.actions.modalStatus) {
    els.actions.modalStatus.textContent = visualState.label;
    els.actions.modalStatus.classList.remove(...ACTION_VISUAL_CLASSNAMES);
    els.actions.modalStatus.classList.add(visualState.className);
  }
  if (els.actions.modalToggleBtn) {
    els.actions.modalToggleBtn.hidden = isRiskMatrixAction || isOpeningMeetingAction || isArtRequestAction;
    els.actions.modalToggleBtn.textContent = completed ? 'Marcar como nao executada' : 'Marcar como executada';
  }
  if (els.actions.modalCancelBtn) {
    els.actions.modalCancelBtn.hidden = false;
  }
  if (els.actions.riskMatrix.panel) {
    els.actions.riskMatrix.panel.hidden = !isRiskMatrixAction;
  }
  if (els.actions.riskMatrix.saveBtn) {
    els.actions.riskMatrix.saveBtn.hidden = !isRiskMatrixAction;
  }
  if (els.actions.openingMeeting.panel) {
    els.actions.openingMeeting.panel.hidden = !isOpeningMeetingAction;
  }
  if (els.actions.openingMeeting.saveBtn) {
    els.actions.openingMeeting.saveBtn.hidden = !isOpeningMeetingAction || completed;
  }
  if (els.actions.openingMeeting.finalizeBtn) {
    els.actions.openingMeeting.finalizeBtn.hidden = !isOpeningMeetingAction;
    els.actions.openingMeeting.finalizeBtn.textContent = completed
      ? 'Reuniao de abertura finalizada'
      : 'Finalizar reuniao de abertura';
  }
  if (els.actions.artRequest.panel) {
    els.actions.artRequest.panel.hidden = !isArtRequestAction;
  }
  if (els.actions.artRequest.saveBtn) {
    els.actions.artRequest.saveBtn.hidden = !isArtRequestAction;
  }
  if (els.actions.genericPanel) {
    els.actions.genericPanel.hidden = !isGenericAction;
  }
  if (els.actions.genericText && isGenericAction) {
    els.actions.genericText.textContent = `${action.title}: use o botão abaixo para marcar a ação como executada quando a evidência estiver registrada.`;
  }
  if (isRiskMatrixAction) {
    renderRiskMatrixPanel();
    setOpeningMeetingSaveStatus('');
    setArtRequestStatus('');
  } else if (isOpeningMeetingAction) {
    renderOpeningMeetingPanel();
    setRiskMatrixSaveStatus('');
    setArtRequestStatus('');
  } else if (isArtRequestAction) {
    renderArtRequestPanel();
    setRiskMatrixSaveStatus('');
    setOpeningMeetingSaveStatus('');
  } else {
    setRiskMatrixSaveStatus('');
    setOpeningMeetingSaveStatus('');
    setArtRequestStatus('');
  }
  renderRequiredActionCards();
}
function openRequiredActionModal(actionKey) {
  if (isBusy || isEditMode) return;
  if (!REQUIRED_ACTION_KEYS.includes(actionKey)) return;

  activeRequiredActionKey = actionKey;
  if (actionKey === RISK_MATRIX_ACTION_KEY) {
    riskMatrixState.data = normalizeRiskMatrixData(currentProject?.others?.riskMatrix);
  }
  if (actionKey === OPENING_MEETING_ACTION_KEY) {
    openingMeetingState.data = normalizeOpeningMeetingData(currentProject?.others?.openingMeeting);
    ensureResponsibleUsersLoaded()
      .then(() => {
        if (activeRequiredActionKey === OPENING_MEETING_ACTION_KEY) renderOpeningMeetingPanel();
      })
      .catch((error) => {
        console.error('[operations-project] Falha ao carregar usuarios para participantes', error);
        setOpeningMeetingSaveStatus('Falha ao carregar usuários para participantes.', 'error');
      });
  }
  if (actionKey === ART_REQUEST_ACTION_KEY) {
    openingMeetingState.data = normalizeOpeningMeetingData(currentProject?.others?.openingMeeting);
  }
  syncActionModal();
  setActionModalOpen(true);
}

function closeRequiredActionModal() {
  activeRequiredActionKey = '';
  setActionModalOpen(false);
  renderRequiredActionCards();
}

function returnToRequiredActionsLauncher() {
  activeRequiredActionKey = '';
  syncActionModal();
}

async function persistRequiredActionStatus(actionKey, nextStatus) {
  if (!projectId || !currentProject) return;
  if (!REQUIRED_ACTION_KEYS.includes(actionKey)) return;
  if (isBusy) return;

  const nextRequiredActions = {
    ...normalizeRequiredActions(currentProject?.requiredActions),
    [actionKey]: Boolean(nextStatus),
  };

  try {
    setBusy(true);
    setStatus('Salvando status da acao obrigatoria...');

    const updated = await operationProjectService.updateProject(projectId, {
      requiredActions: nextRequiredActions,
    });

    applyProject(updated);
    closeRequiredActionModal();
    setStatus('Status da acao obrigatoria atualizado.', 'success');
  } catch (error) {
    console.error('[operations-project] Falha ao salvar status da acao obrigatoria', error);
    setStatus('Falha ao salvar status da acao obrigatoria.', 'error');
  } finally {
    setBusy(false);
  }
}

function isCrosscheckingFieldVisible(field, data) {
  if (typeof field.visibleWhen === 'function') {
    return Boolean(field.visibleWhen(data));
  }
  return true;
}

function getCrosscheckingSelectLabel(field, value) {
  const options = Array.isArray(field?.options) ? field.options : [];
  const selected = options.find((option) => String(option?.value || '') === String(value || ''));
  return String(selected?.label || '').trim();
}

function formatCrosscheckingSummaryValue(field, data) {
  if (!field) return 'Nao informado';

  const rawValue = data?.[field.key];
  if (field.type === 'checkbox') {
    return rawValue ? 'Sim' : 'Nao';
  }
  if (field.type === 'select') {
    const label = getCrosscheckingSelectLabel(field, rawValue);
    return label || 'Nao informado';
  }

  const text = String(rawValue || '').trim();
  return text || 'Nao informado';
}

function hasWrittenCrosscheckingValue(field, data) {
  if (!field) return false;
  const rawValue = data?.[field.key];
  if (field.type === 'checkbox') {
    return Boolean(rawValue);
  }
  return String(rawValue || '').trim().length > 0;
}

function isCrosscheckingFieldFilledForCompletion(field, value) {
  if (field.type === 'checkbox') return true;
  return String(value || '').trim().length > 0;
}

function getOperationProjectCrosscheckingCompletionStatus(payload = crosscheckingState.data) {
  const normalized = normalizeCrosscheckingData(payload);
  const missingFields = [];

  OPERATION_PROJECT_CROSSCHECKING_SECTIONS.forEach((group) => {
    group.sections.forEach((section) => {
      section.fields.forEach((field) => {
        if (!isCrosscheckingFieldVisible(field, normalized)) return;
        if (isCrosscheckingFieldFilledForCompletion(field, normalized[field.key])) return;
        missingFields.push({
          key: field.key,
          label: field.label,
          section: section.title,
        });
      });
    });
  });

  return {
    complete: missingFields.length === 0,
    missingFields,
    missingCount: missingFields.length,
  };
}

function renderServiceCrosscheckingSummary() {
  const columnEls = els.serviceCrosscheckingColumns || {};
  const columnKeys = Object.keys(columnEls);
  if (!columnKeys.length) return;

  columnKeys.forEach((columnKey) => {
    const columnEl = columnEls[columnKey];
    if (!columnEl) return;
    columnEl.innerHTML = '';
  });

  if (els.customerQnaValue) {
    const customerQna = String(crosscheckingState.data?.customerQna || '').trim();
    els.customerQnaValue.textContent = customerQna || 'Nao informado';
  }

  const visibleCountByColumn = {
    labor: 0,
    logistics: 0,
    otherCosts: 0,
  };

  OPERATION_PROJECT_CROSSCHECKING_SECTIONS.forEach((group) => {
    const columnEl = columnEls[group.column];
    if (!columnEl) return;

    group.sections.forEach((section) => {
      const visibleFields = section.fields.filter((field) => isCrosscheckingFieldVisible(field, crosscheckingState.data));
      if (!visibleFields.length) return;
      visibleCountByColumn[group.column] += 1;
      const hasWrittenData = visibleFields.some((field) => hasWrittenCrosscheckingValue(field, crosscheckingState.data));

      const sectionEl = document.createElement('section');
      sectionEl.className = 'project-service-crosschecking-section';
      sectionEl.classList.toggle('is-empty', !hasWrittenData);

      const headerEl = document.createElement('div');
      headerEl.className = 'project-service-crosschecking-header';

      const sectionTitle = document.createElement('h5');
      sectionTitle.className = 'project-service-crosschecking-title';
      sectionTitle.textContent = section.title;
      headerEl.appendChild(sectionTitle);

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'project-service-crosschecking-toggle';

      const isExpanded = serviceCrosscheckingExpandedSections.has(section.id);
      toggleBtn.classList.toggle('is-expanded', isExpanded);
      toggleBtn.title = isExpanded ? 'Recolher secao' : 'Expandir secao';
      toggleBtn.setAttribute('aria-label', isExpanded ? 'Recolher secao' : 'Expandir secao');
      toggleBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');

      const arrowEl = document.createElement('span');
      arrowEl.className = 'arrow';
      arrowEl.setAttribute('aria-hidden', 'true');
      arrowEl.textContent = '>';
      toggleBtn.appendChild(arrowEl);

      toggleBtn.addEventListener('click', () => {
        if (serviceCrosscheckingExpandedSections.has(section.id)) {
          serviceCrosscheckingExpandedSections.delete(section.id);
        } else {
          serviceCrosscheckingExpandedSections.add(section.id);
        }
        renderServiceCrosscheckingSummary();
      });
      headerEl.appendChild(toggleBtn);
      sectionEl.appendChild(headerEl);

      const fieldsGrid = document.createElement('div');
      fieldsGrid.className = 'project-service-crosschecking-fields';
      fieldsGrid.id = `projectServiceCrosscheckingFields-${section.id}`;
      fieldsGrid.hidden = !isExpanded;
      toggleBtn.setAttribute('aria-controls', fieldsGrid.id);

      visibleFields.forEach((field) => {
        const fieldEl = document.createElement('article');
        fieldEl.className = 'project-service-crosschecking-field';

        const labelEl = document.createElement('p');
        labelEl.className = 'label';
        labelEl.textContent = field.label;

        const valueEl = document.createElement('p');
        valueEl.className = 'value';
        valueEl.textContent = formatCrosscheckingSummaryValue(field, crosscheckingState.data);

        fieldEl.appendChild(labelEl);
        fieldEl.appendChild(valueEl);
        fieldsGrid.appendChild(fieldEl);
      });

      sectionEl.appendChild(fieldsGrid);
      columnEl.appendChild(sectionEl);
    });
  });

  columnKeys.forEach((columnKey) => {
    const columnEl = columnEls[columnKey];
    if (!columnEl) return;
    if (visibleCountByColumn[columnKey] > 0) return;
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Preencha o formulario de crosschecking para visualizar os campos aqui.';
    columnEl.appendChild(empty);
  });
}

function setCrosscheckingSaveStatus(message, type = '') {
  if (!els.crosschecking.saveStatus) return;
  els.crosschecking.saveStatus.textContent = message || '';
  els.crosschecking.saveStatus.classList.toggle('is-error', type === 'error');
}

function updateCrosscheckingActionCard() {
  const completion = getOperationProjectCrosscheckingCompletionStatus(crosscheckingState.data);
  const visualState = resolveActionVisualState({
    completed: completion.complete,
    required: getRequiredActionKeySetForStage().has(CROSSCHECKING_ACTION_KEY),
  });

  applyActionVisualState(
    {
      card: els.crosschecking.card,
      dot: els.crosschecking.dot,
      status: els.crosschecking.status,
    },
    visualState
  );
}
function closeCrosscheckingModal() {
  if (!els.crosschecking.modal) return;
  els.crosschecking.modal.hidden = true;
}

function openCrosscheckingModal() {
  if (!els.crosschecking.modal) return;
  els.crosschecking.modal.hidden = false;
  requestAnimationFrame(() => {
    const firstInput = els.crosschecking.form?.querySelector('textarea, select, input');
    firstInput?.focus();
  });
}

function updateCrosscheckingConditionalVisibility() {
  crosscheckingState.fieldContainers.forEach((container, key) => {
    const field = crosscheckingFieldByKey.get(key);
    if (!field || !container) return;
    container.hidden = !isCrosscheckingFieldVisible(field, crosscheckingState.data);
  });
}

function handleCrosscheckingFieldChange(field, control) {
  if (!field || !control) return;
  crosscheckingState.data[field.key] = field.type === 'checkbox' ? control.checked : control.value;
  updateCrosscheckingConditionalVisibility();
  updateCrosscheckingActionCard();
  renderServiceCrosscheckingSummary();
  scheduleCrosscheckingSave();
}

function renderCrosscheckingField(field) {
  const wrapper = document.createElement('div');
  wrapper.className = `crosschecking-field ${field.size === 'medium' ? 'is-medium' : ''}`.trim();
  wrapper.dataset.fieldKey = field.key;

  if (field.type === 'checkbox') {
    wrapper.classList.add('is-checkbox');
    const checkboxLabel = document.createElement('label');
    checkboxLabel.className = 'crosschecking-checkbox';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(crosscheckingState.data[field.key]);
    input.addEventListener('change', () => handleCrosscheckingFieldChange(field, input));

    const text = document.createElement('span');
    text.textContent = field.label;

    checkboxLabel.appendChild(input);
    checkboxLabel.appendChild(text);
    wrapper.appendChild(checkboxLabel);
  } else {
    const inputId = `operation-crosschecking-${field.key}`;
    const label = document.createElement('label');
    label.setAttribute('for', inputId);
    label.textContent = field.label;
    wrapper.appendChild(label);

    if (field.type === 'select') {
      const select = document.createElement('select');
      select.id = inputId;
      (field.options || []).forEach((option) => {
        const optionEl = document.createElement('option');
        optionEl.value = option.value;
        optionEl.textContent = option.label;
        select.appendChild(optionEl);
      });
      select.value = String(crosscheckingState.data[field.key] || '');
      select.addEventListener('change', () => handleCrosscheckingFieldChange(field, select));
      wrapper.appendChild(select);
    } else {
      const textarea = document.createElement('textarea');
      textarea.id = inputId;
      textarea.rows = field.size === 'medium' ? 4 : 2;
      textarea.className = field.size === 'medium' ? 'crosschecking-textarea-medium' : 'crosschecking-textarea-small';
      textarea.value = String(crosscheckingState.data[field.key] || '');
      textarea.addEventListener('input', () => handleCrosscheckingFieldChange(field, textarea));
      wrapper.appendChild(textarea);
    }
  }

  crosscheckingState.fieldContainers.set(field.key, wrapper);
  return wrapper;
}

function renderOperationCrosscheckingForm() {
  if (!els.crosschecking.form) return;
  els.crosschecking.form.innerHTML = '';
  crosscheckingState.fieldContainers.clear();

  OPERATION_PROJECT_CROSSCHECKING_SECTIONS.forEach((group) => {
    const sectionEl = document.createElement('section');
    sectionEl.className = 'crosschecking-section';

    const title = document.createElement('h4');
    title.textContent = group.title;
    sectionEl.appendChild(title);

    group.sections.forEach((section) => {
      const subsectionEl = document.createElement('div');
      subsectionEl.className = 'crosschecking-subsection';

      const subsectionTitle = document.createElement('h5');
      subsectionTitle.textContent = section.title;
      subsectionEl.appendChild(subsectionTitle);

      const fieldsGrid = document.createElement('div');
      fieldsGrid.className = 'crosschecking-fields';
      section.fields.forEach((field) => {
        fieldsGrid.appendChild(renderCrosscheckingField(field));
      });

      subsectionEl.appendChild(fieldsGrid);
      sectionEl.appendChild(subsectionEl);
    });
    els.crosschecking.form.appendChild(sectionEl);
  });

  updateCrosscheckingConditionalVisibility();
  crosscheckingState.rendered = true;
}

function hydrateCrosscheckingFromProject(project) {
  crosscheckingState.data = normalizeCrosscheckingData(project?.others?.crosschecking);
  renderOperationCrosscheckingForm();

  if (els.crosschecking.subtitle) {
    const projectName = String(project?.name || '').trim();
    els.crosschecking.subtitle.textContent = projectName
      ? `Valide os pontos tecnicos e comerciais de ${projectName}.`
      : 'Valide os pontos tecnicos e comerciais do contrato em andamento.';
  }

  updateCrosscheckingActionCard();
  renderServiceCrosscheckingSummary();
  setCrosscheckingSaveStatus('Preencha os campos para salvar automaticamente.');
}

function scheduleCrosscheckingSave() {
  if (!projectId) return;
  if (crosscheckingState.saveTimer) {
    clearTimeout(crosscheckingState.saveTimer);
  }
  setCrosscheckingSaveStatus('Alteracoes pendentes...');
  crosscheckingState.saveTimer = window.setTimeout(() => {
    crosscheckingState.saveTimer = null;
    void persistCrosschecking();
  }, 700);
}

async function persistCrosschecking() {
  if (!projectId) return null;
  if (crosscheckingState.saveInFlight) {
    crosscheckingState.queuedSave = true;
    return crosscheckingState.saveInFlight;
  }

  setCrosscheckingSaveStatus('Salvando...');
  crosscheckingState.saveInFlight = operationProjectService.updateProject(projectId, {
    crosschecking: crosscheckingState.data,
  })
    .then((updatedProject) => {
      if (updatedProject && typeof updatedProject === 'object') {
        const normalizedData = normalizeCrosscheckingData(updatedProject?.others?.crosschecking || crosscheckingState.data);
        crosscheckingState.data = normalizedData;
        currentProject = {
          ...(currentProject || {}),
          ...updatedProject,
          others: {
            ...((currentProject && typeof currentProject.others === 'object') ? currentProject.others : {}),
            ...((updatedProject && typeof updatedProject.others === 'object') ? updatedProject.others : {}),
            crosschecking: normalizedData,
          },
        };
        if (els.updatedBadge) {
          els.updatedBadge.textContent = `Atualizado: ${formatDateTime(currentProject?.updatedAt)}`;
        }
      }
      updateCrosscheckingActionCard();
      renderServiceCrosscheckingSummary();
      const hour = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setCrosscheckingSaveStatus(`Salvo automaticamente as ${hour}.`);
      return updatedProject;
    })
    .catch((error) => {
      console.error('[operations-project] Falha ao salvar crosschecking', error);
      setCrosscheckingSaveStatus('Falha ao salvar crosschecking.', 'error');
      return null;
    })
    .finally(() => {
      crosscheckingState.saveInFlight = null;
      if (crosscheckingState.queuedSave) {
        crosscheckingState.queuedSave = false;
        void persistCrosschecking();
      }
    });

  return crosscheckingState.saveInFlight;
}

async function flushPendingCrosscheckingSave() {
  if (crosscheckingState.saveTimer) {
    clearTimeout(crosscheckingState.saveTimer);
    crosscheckingState.saveTimer = null;
    await persistCrosschecking();
    return;
  }
  if (crosscheckingState.saveInFlight) {
    await crosscheckingState.saveInFlight;
  }
}

async function exportOperationCrosschecking() {
  await flushPendingCrosscheckingSave();
  const html = buildCrosscheckingExportHtml(crosscheckingState.data, {
    title: currentProject?.name || 'Projeto de operacoes',
    client: currentProject?.client || '',
  });

  const baseName = sanitizeFilename(currentProject?.name || 'projeto_operacao', 'projeto_operacao');
  const fileName = `${baseName}_crosschecking.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  setCrosscheckingSaveStatus(`Arquivo exportado: ${fileName}`);
}

function setupCrosscheckingEvents() {
  if (!els.crosschecking.card || !els.crosschecking.modal) return;
  if (els.crosschecking.card.dataset.boundCrosschecking === '1') return;

  if (!crosscheckingState.rendered) {
    renderOperationCrosscheckingForm();
  }

  els.crosschecking.card.addEventListener('click', () => {
    if (isBusy || isEditMode) return;
    openCrosscheckingModal();
  });
  els.crosschecking.closeBtn?.addEventListener('click', closeCrosscheckingModal);
  els.crosschecking.closeFooterBtn?.addEventListener('click', closeCrosscheckingModal);
  els.crosschecking.exportBtn?.addEventListener('click', () => {
    exportOperationCrosschecking().catch((error) => {
      console.error('[operations-project] Falha ao exportar crosschecking', error);
      setCrosscheckingSaveStatus('Falha ao exportar crosschecking.', 'error');
    });
  });
  els.crosschecking.modal.addEventListener('click', (event) => {
    if (event.target === els.crosschecking.modal && !isBusy) {
      closeCrosscheckingModal();
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !isBusy && els.crosschecking.modal && !els.crosschecking.modal.hidden) {
      closeCrosscheckingModal();
    }
  });

  els.crosschecking.card.dataset.boundCrosschecking = '1';
}

function initializeReadOnlyValueFields() {
  Object.entries(els.fields).forEach(([key, field]) => {
    if (!field) return;
    const container = field.closest('.project-field');
    if (!container) return;

    let valueEl = container.querySelector('.project-read-value');
    if (!valueEl) {
      valueEl = document.createElement('div');
      valueEl.className = 'project-read-value';
      container.insertBefore(valueEl, field);
    }

    readOnlyValueByKey.set(key, valueEl);
  });

  updateReadOnlyValueFields();
}

function updateReadOnlyValueFields() {
  Object.entries(els.fields).forEach(([key, field]) => {
    if (!field) return;
    const valueEl = readOnlyValueByKey.get(key);
    if (!valueEl) return;
    valueEl.textContent = formatFieldDisplayValue(key, field.value);
  });
}

function setEditMode(enabled) {
  isEditMode = Boolean(enabled);
  if (isEditMode) {
    closeRequiredActionModal();
    closeCrosscheckingModal();
    closeBillingModal();
  }
  setStageQuickMenuOpen(false);
  if (els.detailsCard) {
    els.detailsCard.classList.toggle('is-editing', isEditMode);
  }
  document.body.classList.toggle('project-editing', isEditMode);
  refreshControls();
}

function setBusy(nextBusy) {
  isBusy = Boolean(nextBusy);
  if (isBusy) {
    setStageQuickMenuOpen(false);
  }
  refreshControls();
}

function refreshControls() {
  const canEditFields = isEditMode && !isBusy;

  Object.entries(els.fields).forEach(([key, field]) => {
    if (!field) return;
    field.disabled = !canEditFields;
  });

  if (els.stageBadge) {
    els.stageBadge.disabled = isBusy;
  }

  if (els.editBtn) {
    els.editBtn.hidden = isEditMode;
    els.editBtn.disabled = isBusy;
  }

  if (els.saveBtn) {
    els.saveBtn.hidden = !isEditMode;
    els.saveBtn.disabled = isBusy;
  }

  if (els.saveTopBtn) {
    els.saveTopBtn.hidden = !isEditMode;
    els.saveTopBtn.disabled = isBusy;
  }

  if (els.cancelEditBtn) {
    els.cancelEditBtn.hidden = !isEditMode;
    els.cancelEditBtn.disabled = isBusy;
  }

  if (els.cancelEditTopBtn) {
    els.cancelEditTopBtn.hidden = !isEditMode;
    els.cancelEditTopBtn.disabled = isBusy;
  }

  if (els.deleteBtn) {
    els.deleteBtn.disabled = isBusy;
  }
  if (els.reports.createBtn) {
    els.reports.createBtn.disabled = isBusy || isEditMode || !currentProject?._id;
  }

  const interactionDisabled = isBusy || interactionState.saving || isEditMode;
  if (els.interactions.input) {
    els.interactions.input.disabled = interactionDisabled;
  }
  if (els.interactions.addBtn) {
    els.interactions.addBtn.disabled = interactionDisabled;
  }

  const billingDisabled = isBusy || billingState.saving || isEditMode;
  Object.values(els.billing.fields || {}).forEach((field) => {
    if (!field) return;
    field.disabled = billingDisabled;
  });
  if (els.billing.submitBtn) {
    els.billing.submitBtn.disabled = billingDisabled;
    els.billing.submitBtn.textContent = billingState.saving ? 'Registrando...' : 'Confirmar BM';
  }
  if (els.billing.summaryCard) {
    const billingSummaryDisabled = isBusy;
    els.billing.summaryCard.classList.toggle('is-disabled', billingSummaryDisabled);
    els.billing.summaryCard.setAttribute('aria-disabled', billingSummaryDisabled ? 'true' : 'false');
  }
  if (els.billing.modalCloseBtn) {
    els.billing.modalCloseBtn.disabled = isBusy;
  }
  if (els.billing.modalCloseFooterBtn) {
    els.billing.modalCloseFooterBtn.disabled = isBusy;
  }

  const actionsDisabled = isBusy || isEditMode;
  if (els.actions.openBtn) {
    els.actions.openBtn.disabled = actionsDisabled;
  }
  els.actions.cards.forEach((card) => {
    card.disabled = actionsDisabled;
  });
  if (els.crosschecking.card) {
    els.crosschecking.card.disabled = actionsDisabled;
  }
  if (els.actions.modalToggleBtn) {
    els.actions.modalToggleBtn.disabled = isBusy || !activeRequiredActionKey;
  }
  const riskMatrixActionActive = activeRequiredActionKey === RISK_MATRIX_ACTION_KEY;
  const riskMatrixControlsDisabled = isBusy || !riskMatrixActionActive;
  els.actions.riskMatrix.fields.forEach((field) => {
    field.disabled = riskMatrixControlsDisabled;
  });
  if (els.actions.riskMatrix.saveBtn) {
    els.actions.riskMatrix.saveBtn.disabled = riskMatrixControlsDisabled;
  }
  const openingMeetingActionActive = activeRequiredActionKey === OPENING_MEETING_ACTION_KEY;
  const openingMeetingLocked = getRequiredActionState(OPENING_MEETING_ACTION_KEY);
  const openingMeetingControlsDisabled = isBusy || !openingMeetingActionActive || openingMeetingLocked;
  if (els.actions.openingMeeting.form) {
    els.actions.openingMeeting.form
      .querySelectorAll('input, select, textarea, button')
      .forEach((control) => {
        if (control.classList?.contains('opening-meeting-tab')) return;
        control.disabled = openingMeetingControlsDisabled;
      });
  }
  if (els.actions.openingMeeting.saveBtn) {
    els.actions.openingMeeting.saveBtn.disabled = openingMeetingControlsDisabled;
  }
  if (els.actions.openingMeeting.finalizeBtn) {
    els.actions.openingMeeting.finalizeBtn.disabled = openingMeetingControlsDisabled
      || !isOpeningMeetingReadyForFinalization();
  }
  const artRequestActionActive = activeRequiredActionKey === ART_REQUEST_ACTION_KEY;
  const artRequestControlsDisabled = isBusy || !artRequestActionActive;
  if (els.actions.artRequest.field) {
    els.actions.artRequest.field.disabled = artRequestControlsDisabled;
  }
  if (els.actions.artRequest.saveBtn) {
    els.actions.artRequest.saveBtn.disabled = artRequestControlsDisabled || !getArtRequestText();
  }
  if (els.actions.modalCloseBtn) {
    els.actions.modalCloseBtn.disabled = isBusy;
  }
  if (els.actions.modalCancelBtn) {
    els.actions.modalCancelBtn.disabled = isBusy;
  }
  if (els.crosschecking.closeBtn) {
    els.crosschecking.closeBtn.disabled = isBusy;
  }
  if (els.crosschecking.closeFooterBtn) {
    els.crosschecking.closeFooterBtn.disabled = isBusy;
  }
  if (els.crosschecking.exportBtn) {
    els.crosschecking.exportBtn.disabled = isBusy;
  }

  if (sharePointEl.fileInput) {
    sharePointEl.fileInput.disabled = isBusy || sharePointState.loading;
  }
  if (sharePointEl.openFolderLinkBtn) {
    sharePointEl.openFolderLinkBtn.disabled = isBusy || sharePointState.loading;
  }
  if (sharePointEl.newFolderBtn) {
    sharePointEl.newFolderBtn.disabled = isBusy || sharePointState.loading;
  }
  if (sharePointEl.deleteBtn) {
    sharePointEl.deleteBtn.disabled = isBusy || sharePointState.loading || getSelectedSharePointItems().length === 0;
  }
  sharePointEl.tabs.forEach((button) => {
    button.disabled = isBusy || sharePointState.loading;
  });
}

function normalizeInteractionNotes(rawList) {
  if (!Array.isArray(rawList)) return [];

  return rawList
    .map((note, index) => {
      if (typeof note === 'string') {
        const content = note.trim();
        if (!content) return null;
        return {
          id: `interaction_${index + 1}`,
          author: 'Usuario',
          content,
          createdAt: null,
        };
      }

      if (!note || typeof note !== 'object') return null;

      const content = String(note.content ?? note.text ?? note.message ?? '').trim();
      if (!content) return null;

      const id = String(note.id || `interaction_${index + 1}`);
      const author = String(note.author || note.user || 'Usuario').trim() || 'Usuario';
      const createdAt = note.createdAt || note.date || null;

      return {
        id,
        author,
        content,
        createdAt,
      };
    })
    .filter(Boolean);
}

function renderInteractionNotes() {
  if (!els.interactions.feed) return;

  const notes = Array.isArray(interactionState.notes) ? interactionState.notes : [];
  els.interactions.feed.innerHTML = '';

  if (!notes.length) {
    const empty = document.createElement('div');
    empty.className = 'muted interaction-notes-empty project-interaction-empty';
    empty.textContent = 'Nenhum registro de interacao.';
    els.interactions.feed.appendChild(empty);
  } else {
    notes.forEach((note) => {
      const card = document.createElement('article');
      card.className = 'interaction-note-card';

      const meta = document.createElement('div');
      meta.className = 'interaction-note-meta';

      const author = document.createElement('span');
      author.className = 'interaction-note-author';
      author.textContent = note.author || 'Usuario';

      const date = document.createElement('span');
      date.className = 'interaction-note-date muted';
      date.textContent = formatDateTime(note.createdAt);

      const body = document.createElement('div');
      body.className = 'interaction-note-body';
      body.textContent = note.content;

      meta.appendChild(author);
      meta.appendChild(date);
      card.appendChild(meta);
      card.appendChild(body);

      els.interactions.feed.appendChild(card);
    });
  }

  if (els.interactions.count) {
    const total = notes.length;
    els.interactions.count.textContent = `${total} ${total === 1 ? 'registro' : 'registros'}`;
  }
}

function buildBusinessOptionLabel(business) {
  const title = String(business?.title || '').trim() || 'Negocio sem titulo';
  const client = String(business?.client || '').trim();
  if (!client) return title;
  return `${title} - ${client}`;
}

function renderLinkedBusinessOptions(selectedId = '', selectedTitle = '') {
  const selectEl = els.fields.linkedBusinessId;
  if (!selectEl) return;

  const normalizedSelectedId = String(selectedId || '').trim();
  const normalizedSelectedTitle = String(selectedTitle || '').trim();
  const items = Array.isArray(linkedBusinessOptionsState.items)
    ? linkedBusinessOptionsState.items
    : [];

  const fragment = document.createDocumentFragment();

  const emptyOption = document.createElement('option');
  emptyOption.value = '';
  emptyOption.textContent = 'Sem negocio de origem';
  fragment.appendChild(emptyOption);

  items.forEach((business) => {
    const option = document.createElement('option');
    option.value = String(business?._id || '').trim();
    option.textContent = buildBusinessOptionLabel(business);
    fragment.appendChild(option);
  });

  if (normalizedSelectedId && !items.some((business) => String(business?._id || '').trim() === normalizedSelectedId)) {
    const legacyOption = document.createElement('option');
    legacyOption.value = normalizedSelectedId;
    legacyOption.textContent = normalizedSelectedTitle || normalizedSelectedId;
    fragment.appendChild(legacyOption);
  }

  selectEl.innerHTML = '';
  selectEl.appendChild(fragment);
  selectEl.value = normalizedSelectedId;
}

async function ensureLinkedBusinessOptionsLoaded() {
  if (Array.isArray(linkedBusinessOptionsState.items) && linkedBusinessOptionsState.items.length) {
    return linkedBusinessOptionsState.items;
  }

  if (linkedBusinessOptionsState.loadingPromise) {
    return linkedBusinessOptionsState.loadingPromise;
  }

  linkedBusinessOptionsState.loadingPromise = (async () => {
    const businesses = await businessService.getAll();
    const normalized = (Array.isArray(businesses) ? businesses : [])
      .filter((business) => String(business?._id || '').trim())
      .sort((a, b) => {
        const titleA = String(a?.title || '').trim();
        const titleB = String(b?.title || '').trim();
        return titleA.localeCompare(titleB, 'pt-BR', { sensitivity: 'base' });
      });

    linkedBusinessOptionsState.items = normalized;
    return normalized;
  })().finally(() => {
    linkedBusinessOptionsState.loadingPromise = null;
  });

  return linkedBusinessOptionsState.loadingPromise;
}

async function loadLinkedBusinessOptionsForEdit() {
  const selectedId = String(currentProject?.linkedBusinessId || '').trim();
  const selectedTitle = String(currentProject?.linkedBusinessTitle || '').trim();

  renderLinkedBusinessOptions(selectedId, selectedTitle);
  setStatus('Carregando lista de negocios...');

  try {
    await ensureLinkedBusinessOptionsLoaded();
    renderLinkedBusinessOptions(selectedId, selectedTitle);
    setStatus('');
  } catch (error) {
    console.error('[operations-project] Falha ao carregar lista de negocios', error);
    setStatus('Falha ao carregar lista de negocios.', 'error');
  }
}

function getUniqueSortedUserNames(users = []) {
  const names = Array.from(new Set(
    users
      .map((user) => formatUserLabel(user))
      .map((name) => String(name || '').trim())
      .filter(Boolean)
  ));
  names.sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  return names;
}

function renderResponsibleSelect(selectEl, names = [], selectedValue = '', emptyLabel = 'Selecione') {
  if (!selectEl) return;
  const normalizedSelected = String(selectedValue || '').trim();
  const fragment = document.createDocumentFragment();

  const emptyOption = document.createElement('option');
  emptyOption.value = '';
  emptyOption.textContent = emptyLabel;
  fragment.appendChild(emptyOption);

  names.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    fragment.appendChild(option);
  });

  if (normalizedSelected && !names.includes(normalizedSelected)) {
    const fallback = document.createElement('option');
    fallback.value = normalizedSelected;
    fallback.textContent = normalizedSelected;
    fragment.appendChild(fallback);
  }

  selectEl.innerHTML = '';
  selectEl.appendChild(fragment);
  selectEl.value = normalizedSelected;
}

function renderResponsibleOptions({
  operationsValue = '',
  commercialValue = '',
} = {}) {
  const allUsers = Array.isArray(responsibleUsersState.items) ? responsibleUsersState.items : [];
  const operationsNames = getUniqueSortedUserNames(allUsers.filter((user) => isOperationsTeamUser(user)));
  const commercialNames = getUniqueSortedUserNames(allUsers.filter((user) => isCommercialTeamUser(user)));

  renderResponsibleSelect(
    els.fields.operationsResponsible,
    operationsNames,
    operationsValue,
    'Selecione um contato de operacoes'
  );
  renderResponsibleSelect(
    els.fields.commercialResponsible,
    commercialNames,
    commercialValue,
    'Selecione um responsavel comercial'
  );
}

async function ensureResponsibleUsersLoaded() {
  if (Array.isArray(responsibleUsersState.items) && responsibleUsersState.items.length) {
    return responsibleUsersState.items;
  }
  if (responsibleUsersState.loadingPromise) {
    return responsibleUsersState.loadingPromise;
  }

  responsibleUsersState.loadingPromise = (async () => {
    const users = await apiService.user('/info', { method: 'GET' });
    responsibleUsersState.items = Array.isArray(users) ? users : [];
    return responsibleUsersState.items;
  })().finally(() => {
    responsibleUsersState.loadingPromise = null;
  });

  return responsibleUsersState.loadingPromise;
}

async function loadResponsibleOptionsForEdit() {
  const operationsValue = String(els.fields.operationsResponsible?.value || currentProject?.operationsResponsible || '').trim();
  const commercialValue = String(els.fields.commercialResponsible?.value || currentProject?.commercialResponsible || '').trim();

  try {
    await ensureResponsibleUsersLoaded();
    renderResponsibleOptions({ operationsValue, commercialValue });
  } catch (error) {
    console.error('[operations-project] Falha ao carregar usuarios para responsaveis', error);
    renderResponsibleOptions({ operationsValue, commercialValue });
    setStatus('Falha ao carregar usuarios para responsaveis.', 'error');
  }
}

function applyProject(project) {
  currentProject = project;

  const name = project?.name || 'Projeto sem nome';
  const scope = project?.scope || 'Escopo nao informado';
  const stage = normalizeStage(project?.projectStage);

  if (els.nameHeading) els.nameHeading.textContent = name;
  if (els.scopeHeading) els.scopeHeading.textContent = scope;
  if (els.stageBadge) els.stageBadge.textContent = stage;
  updateStageQuickMenuSelection(stage);
  if (els.updatedBadge) els.updatedBadge.textContent = `Atualizado: ${formatDateTime(project?.updatedAt)}`;

  if (els.originBusinessLink) {
    const linkedBusinessId = String(project?.linkedBusinessId || '').trim();
    const linkedBusinessTitle = safeValue(project?.linkedBusinessTitle, 'Negocio sem titulo');
    const hasLinkedBusiness = Boolean(linkedBusinessId);

    els.originBusinessLink.textContent = hasLinkedBusiness ? linkedBusinessTitle : 'Nao vinculado';
    els.originBusinessLink.classList.toggle('is-disabled', !hasLinkedBusiness);
    els.originBusinessLink.setAttribute('aria-disabled', hasLinkedBusiness ? 'false' : 'true');
    if (hasLinkedBusiness) {
      els.originBusinessLink.href = `/public/business.html?id=${encodeURIComponent(linkedBusinessId)}`;
      els.originBusinessLink.removeAttribute('tabindex');
    } else {
      els.originBusinessLink.removeAttribute('href');
      els.originBusinessLink.setAttribute('tabindex', '-1');
    }
  }

  if (els.hero) {
    els.hero.dataset.stage = stage;
  }

  updateProjectBreadcrumb(project);

  Object.entries(els.fields).forEach(([key, field]) => {
    if (!field) return;
    if (key === 'operationsResponsible' || key === 'commercialResponsible') return;
    if (key === 'totalValue') {
      field.value = Number.isFinite(Number(project?.[key])) ? Number(project[key]) : 0;
      return;
    }
    field.value = String(project?.[key] || '');
  });

  renderResponsibleOptions({
    operationsValue: String(project?.operationsResponsible || ''),
    commercialValue: String(project?.commercialResponsible || ''),
  });

  renderLinkedBusinessOptions(project?.linkedBusinessId, project?.linkedBusinessTitle);

  interactionState.notes = normalizeInteractionNotes(
    project?.interactionNotes || project?.others?.interactionNotes
  );
  reportsState.items = normalizeOperationReports(project?.others?.reports);
  billingState.tickets = normalizeBillingTickets(project?.billingTickets);
  void loadFinanceCycleSummary(project);
  const normalizedRequiredActions = normalizeRequiredActions(project?.requiredActions);
  REQUIRED_ACTION_KEYS.forEach((key) => {
    requiredActionsState[key] = normalizedRequiredActions[key];
  });
  hydrateCrosscheckingFromProject(project);
  hydrateRiskMatrixFromProject(project);
  hydrateOpeningMeetingFromProject(project);

  updateReadOnlyValueFields();
  renderBillingTickets();
  resetBillingForm({ keepCostCenter: true });
  setBillingStatus('');
  renderOperationReports();
  renderInteractionNotes();
  renderRequiredActionCards();
  updateCrosscheckingActionCard();
  syncActionModal();
  setEditMode(false);
  document.title = `${name} - Operacoes - smartCPQ`;
}

function collectPayload() {
  const payload = {};
  Object.entries(els.fields).forEach(([key, field]) => {
    if (!field) return;
    if (key === 'totalValue') {
      const parsed = Number(field.value);
      payload.totalValue = Number.isFinite(parsed) ? parsed : 0;
      return;
    }
    if (key === 'linkedBusinessId') {
      payload.linkedBusinessId = String(field.value || '').trim();
      return;
    }
    payload[key] = String(field.value || '').trim();
  });
  return payload;
}

async function hydrateFieldsFromLinkedBusiness() {
  if (!isEditMode || isBusy) return;
  const linkedBusinessId = String(els.fields.linkedBusinessId?.value || '').trim();

  if (!linkedBusinessId) {
    if (els.fields.commercialResponsible) {
      els.fields.commercialResponsible.value = '';
    }
    renderResponsibleOptions({
      operationsValue: String(els.fields.operationsResponsible?.value || currentProject?.operationsResponsible || ''),
      commercialValue: '',
    });
    if (els.originBusinessLink) {
      els.originBusinessLink.textContent = 'Nao vinculado';
      els.originBusinessLink.classList.add('is-disabled');
      els.originBusinessLink.setAttribute('aria-disabled', 'true');
      els.originBusinessLink.removeAttribute('href');
      els.originBusinessLink.setAttribute('tabindex', '-1');
    }
    updateProjectBreadcrumb({
      ...currentProject,
      name: String(els.fields.name?.value || currentProject?.name || '').trim(),
      client: String(els.fields.client?.value || currentProject?.client || '').trim(),
      linkedBusinessId: '',
      linkedBusinessTitle: '',
    });
    setStatus('');
    updateReadOnlyValueFields();
    return;
  }

  setStatus('Buscando dados do negocio de origem...');
  const business = await businessService.getById(linkedBusinessId);
  if (!business) {
    setStatus('Negocio de origem nao encontrado ou sem acesso.', 'error');
    return;
  }

  if (els.fields.name) {
    els.fields.name.value = String(business?.title || '').trim();
  }
  if (els.fields.client) {
    els.fields.client.value = String(business?.client || '').trim();
  }
  if (els.fields.scope) {
    els.fields.scope.value = String(business?.description || '').trim();
  }
  if (els.fields.commercialResponsible) {
    const ownerName = resolveOwnerName(business?.owner);
    els.fields.commercialResponsible.value = ownerName === '-' ? '' : ownerName;
  }
  renderResponsibleOptions({
    operationsValue: String(els.fields.operationsResponsible?.value || ''),
    commercialValue: String(els.fields.commercialResponsible?.value || ''),
  });

  if (els.originBusinessLink) {
    const title = String(business?.title || 'Negocio sem titulo').trim();
    els.originBusinessLink.textContent = title;
    els.originBusinessLink.classList.remove('is-disabled');
    els.originBusinessLink.setAttribute('aria-disabled', 'false');
    els.originBusinessLink.href = `/public/business.html?id=${encodeURIComponent(linkedBusinessId)}`;
    els.originBusinessLink.removeAttribute('tabindex');
  }

  updateProjectBreadcrumb({
    ...currentProject,
    name: String(els.fields.name?.value || currentProject?.name || '').trim(),
    client: String(els.fields.client?.value || currentProject?.client || '').trim(),
    linkedBusinessId,
    linkedBusinessTitle: String(business?.title || '').trim(),
  });

  updateReadOnlyValueFields();
  setStatus('Dados do negocio de origem carregados.', 'success');
}

function formatFileSize(bytes) {
  const value = Number(bytes || 0);
  if (!Number.isFinite(value) || value <= 0) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = value;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function setSharePointPlaceholder(message) {
  if (!sharePointEl.fileList) return;
  sharePointEl.fileList.innerHTML = `<li class="sharepoint-file-empty">${message}</li>`;
}

function initializeSharePointTabBadges() {
  sharePointEl.tabs.forEach((button) => {
    const label = String(button.dataset.label || button.textContent || '').trim();
    button.dataset.label = label || 'Aba';
    button.innerHTML = '';

    const labelEl = document.createElement('span');
    labelEl.className = 'sharepoint-tab-label';
    labelEl.textContent = button.dataset.label;

    const badgeEl = document.createElement('span');
    badgeEl.className = 'sharepoint-tab-badge';
    badgeEl.textContent = '0';

    button.appendChild(labelEl);
    button.appendChild(badgeEl);
  });
}

function updateSharePointTabBadges() {
  sharePointEl.tabs.forEach((button) => {
    const tab = button.dataset.tab || '';
    const count = Number(sharePointState?.tabStats?.[tab]?.files || 0);
    const badge = button.querySelector('.sharepoint-tab-badge');
    if (badge) {
      badge.textContent = String(Number.isFinite(count) ? count : 0);
    }
  });
}

function getSharePointAreaFromTab(tab) {
  return String(tab || '').startsWith('operacoes-') ? 'operacoes' : 'comercial';
}

function getSelectedSharePointItems() {
  const selectedIds = Array.isArray(sharePointState.selectedItemIds)
    ? sharePointState.selectedItemIds
    : [];
  if (!selectedIds.length) return [];
  const selectedSet = new Set(selectedIds);
  return (Array.isArray(sharePointState.files) ? sharePointState.files : [])
    .filter((item) => selectedSet.has(String(item?.id || '')));
}

function renderSharePointFolderPath() {
  if (!sharePointEl.folderPath) return;

  const breadcrumbs = Array.isArray(sharePointState.breadcrumbs)
    ? sharePointState.breadcrumbs
    : [];
  sharePointEl.folderPath.innerHTML = '';

  if (!breadcrumbs.length) {
    const empty = document.createElement('span');
    empty.className = 'sharepoint-file-empty';
    empty.textContent = '/';
    sharePointEl.folderPath.appendChild(empty);
  } else {
    breadcrumbs.forEach((crumb, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sharepoint-crumb';
      button.textContent = String(crumb?.name || 'Pasta');

      const isCurrent = String(crumb?.id || '') === String(sharePointState.folderId || '');
      button.classList.toggle('current', isCurrent);
      button.disabled = isCurrent || sharePointState.loading;

      button.addEventListener('click', () => {
        const folderId = String(crumb?.id || '').trim();
        if (!folderId || folderId === String(sharePointState.folderId || '')) return;
        sharePointState.folderId = folderId;
        sharePointState.selectedItemIds = [];
        loadSharePointFilesForActiveTab();
      });

      sharePointEl.folderPath.appendChild(button);

      if (index < breadcrumbs.length - 1) {
        const sep = document.createElement('span');
        sep.className = 'sharepoint-crumb-sep';
        sep.textContent = '/';
        sharePointEl.folderPath.appendChild(sep);
      }
    });
  }

}

function setSharePointLoading(isLoading, message = '') {
  sharePointState.loading = isLoading;
  if (sharePointEl.dropZone) {
    sharePointEl.dropZone.textContent = isLoading
      ? (message || 'Carregando...')
      : 'Arraste arquivos aqui';
  }
  renderSharePointFolderPath();
  refreshControls();
}

function openSharePointPreviewInNewTab(preview) {
  const previewUrl = preview?.previewUrl;
  if (!previewUrl) return false;

  if (preview.postParameters && typeof preview.postParameters === 'object') {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = previewUrl;
    form.target = '_blank';
    form.style.display = 'none';
    Object.entries(preview.postParameters).forEach(([key, value]) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
    form.remove();
    return true;
  }

  window.open(previewUrl, '_blank', 'noopener,noreferrer');
  return true;
}

function openSharePointCurrentFolderInNewTab() {
  const webUrl = String(sharePointState.folderWebUrl || '').trim();
  if (!webUrl) return false;
  window.open(webUrl, '_blank', 'noopener,noreferrer');
  return true;
}

function triggerBrowserDownload(blob, fileName) {
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = String(fileName || 'arquivo');
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(downloadUrl);
}

async function downloadSharePointFile(file) {
  const fileId = String(file?.id || '').trim();
  if (!fileId || !projectId) return;

  try {
    const response = await operationProjectSharePointService.downloadFile(projectId, fileId);
    const blob = await response.blob();
    triggerBrowserDownload(blob, file?.name || 'arquivo');
  } catch (error) {
    console.error('[operations-project] Falha ao baixar arquivo SharePoint', error);
    const opened = String(file?.webUrl || '').trim()
      ? Boolean(window.open(file.webUrl, '_blank', 'noopener,noreferrer'))
      : false;
    if (!opened) {
      alert('Nao foi possivel baixar o arquivo.');
    }
  }
}

function renderSharePointFiles() {
  if (!sharePointEl.fileList) return;
  updateSharePointTabBadges();
  renderSharePointFolderPath();

  if (sharePointState.loading) {
    setSharePointPlaceholder('Carregando arquivos...');
    return;
  }

  if (sharePointState.error) {
    setSharePointPlaceholder(sharePointState.error);
    return;
  }

  if (!Array.isArray(sharePointState.files) || !sharePointState.files.length) {
    setSharePointPlaceholder('Nenhum arquivo nesta aba.');
    return;
  }

  const sortByName = (a, b) => {
    return String(a?.name || '').localeCompare(String(b?.name || ''), 'pt-BR', { sensitivity: 'base' });
  };
  const items = Array.isArray(sharePointState.files) ? [...sharePointState.files] : [];
  const orderedItems = [
    ...items.filter((item) => Boolean(item?.folder)).sort(sortByName),
    ...items.filter((item) => !item?.folder).sort(sortByName),
  ];

  sharePointEl.fileList.innerHTML = '';
  orderedItems.forEach((file) => {
    const isFolder = Boolean(file?.folder);
    const fileId = String(file?.id || '').trim();
    const item = document.createElement('li');
    item.className = 'sharepoint-file-item';
    item.dataset.itemId = fileId;
    item.classList.toggle('is-folder', isFolder);
    item.classList.toggle('is-selected', fileId && sharePointState.selectedItemIds.includes(fileId));
    item.title = String(file.name || (isFolder ? 'Pasta' : 'Arquivo'));
    item.addEventListener('click', (event) => {
      if (!fileId) return;
      const allowMulti = event.ctrlKey || event.metaKey;
      if (!allowMulti) {
        sharePointState.selectedItemIds = [fileId];
        sharePointEl.fileList?.querySelectorAll('.sharepoint-file-item').forEach((node) => {
          const isCurrent = node.dataset.itemId === fileId;
          node.classList.toggle('is-selected', isCurrent);
        });
      } else {
        if (!Array.isArray(sharePointState.selectedItemIds)) {
          sharePointState.selectedItemIds = [];
        }
        const index = sharePointState.selectedItemIds.indexOf(fileId);
        if (index >= 0) {
          sharePointState.selectedItemIds.splice(index, 1);
          item.classList.remove('is-selected');
        } else {
          sharePointState.selectedItemIds.push(fileId);
          item.classList.add('is-selected');
        }
      }
      refreshControls();
    });
    item.addEventListener('dblclick', async () => {
      if (!fileId) return;
      sharePointState.selectedItemIds = [fileId];
      sharePointEl.fileList?.querySelectorAll('.sharepoint-file-item').forEach((node) => {
        const isCurrent = node.dataset.itemId === fileId;
        node.classList.toggle('is-selected', isCurrent);
      });
      refreshControls();
      if (isFolder) {
        sharePointState.folderId = fileId;
        sharePointState.selectedItemIds = [];
        await loadSharePointFilesForActiveTab();
        return;
      }
      try {
        const preview = await operationProjectSharePointService.previewFile(projectId, fileId);
        const opened = openSharePointPreviewInNewTab(preview);
        if (!opened && file.webUrl) {
          window.open(file.webUrl, '_blank', 'noopener,noreferrer');
        }
      } catch (error) {
        console.error('[operations-project] Falha ao abrir preview SharePoint', error);
        alert('Nao foi possivel abrir o preview do arquivo.');
      }
    });

    const title = document.createElement('div');
    title.className = 'sharepoint-file-title';

    const primary = document.createElement('span');
    primary.className = 'sharepoint-file-primary';
    primary.classList.toggle('folder-only', isFolder);

    if (isFolder) {
      const icon = document.createElement('img');
      icon.className = 'sharepoint-file-icon';
      icon.src = '/public/assets/folder-2x3.svg';
      icon.alt = '';
      icon.setAttribute('aria-hidden', 'true');
      primary.appendChild(icon);
    }

    if (!isFolder) {
      const name = document.createElement('span');
      name.className = 'sharepoint-file-name';
      name.textContent = file.name || 'Arquivo';
      primary.appendChild(name);
    }
    title.appendChild(primary);

    if (isFolder) {
      const folderName = document.createElement('span');
      folderName.className = 'sharepoint-folder-name';
      folderName.textContent = file.name || 'Pasta';
      title.appendChild(folderName);
    }

    if (isFolder) {
      item.appendChild(title);
      sharePointEl.fileList.appendChild(item);
      return;
    }

    const meta = document.createElement('div');
    meta.className = 'sharepoint-file-meta';

    const size = document.createElement('span');
    size.className = 'sharepoint-file-size';
    if (isFolder) {
      const totalItems = Number(file?.folderChildCount || 0);
      size.textContent = `${Number.isFinite(totalItems) ? totalItems : 0} item(ns)`;
    } else {
      size.textContent = formatFileSize(file.size);
    }
    const actions = document.createElement('div');
    actions.className = 'sharepoint-file-actions';
    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'sharepoint-file-btn';
    downloadBtn.textContent = 'Download';
    downloadBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      void downloadSharePointFile(file);
    });
    actions.appendChild(downloadBtn);

    meta.appendChild(size);
    meta.appendChild(actions);

    item.appendChild(title);
    item.appendChild(meta);
    sharePointEl.fileList.appendChild(item);
  });
  refreshControls();
}

async function putFileChunks(uploadUrl, file, chunkSize) {
  let start = 0;
  while (start < file.size) {
    const end = Math.min(start + chunkSize, file.size) - 1;
    const chunk = file.slice(start, end + 1);
    let success = false;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Length': String(chunk.size),
          'Content-Range': `bytes ${start}-${end}/${file.size}`,
        },
        body: chunk,
      });

      if (response.status === 202) {
        const payload = await response.json();
        const nextRange = payload?.nextExpectedRanges?.[0];
        if (nextRange) {
          const [nextStart] = nextRange.split('-');
          const parsedStart = Number(nextStart);
          start = Number.isFinite(parsedStart) ? parsedStart : end + 1;
        } else {
          start = end + 1;
        }
        success = true;
        break;
      }

      if (response.ok) {
        const body = await response.json();
        return body;
      }

      if (attempt === 3) {
        const failBody = await response.text();
        throw new Error(failBody || `Upload falhou com status ${response.status}`);
      }

      await new Promise((resolve) => setTimeout(resolve, attempt * 350));
    }

    if (!success) {
      throw new Error('Falha ao enviar bloco do arquivo.');
    }
  }

  return null;
}

async function uploadFilesToActiveSharePointTab(files = []) {
  if (!files.length || !projectId) return;
  try {
    setSharePointLoading(true, 'Enviando arquivos...');
    renderSharePointFiles();

    for (const file of files) {
      const session = await operationProjectSharePointService.createUploadSession(projectId, {
        tab: sharePointState.activeTab,
        parentFolderId: sharePointState.folderId || undefined,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
      });

      if (!session?.uploadUrl) {
        throw new Error('Upload URL nao recebida do backend.');
      }

      const uploadResult = await putFileChunks(
        session.uploadUrl,
        file,
        Number(session.chunkSizeBytes) || (5 * 1024 * 1024)
      );

      if (uploadResult?.id) {
        await operationProjectSharePointService.finalizeUpload(projectId, {
          driveItemId: uploadResult.id,
        });
      }
    }
  } catch (error) {
    console.error('[operations-project] Falha no upload SharePoint', error);
    alert('Falha ao enviar arquivo para o SharePoint.');
  } finally {
    setSharePointLoading(false);
    await loadSharePointFilesForActiveTab();
  }
}

async function loadSharePointFilesForActiveTab() {
  if (!projectId || !sharePointEl.card) return;
  sharePointState.hasLoadedActiveTab = true;

  try {
    sharePointState.error = '';
    setSharePointLoading(true, 'Carregando arquivos...');
    renderSharePointFiles();

    const response = await operationProjectSharePointService.listFiles(projectId, sharePointState.activeTab, {
      folderId: sharePointState.folderId || undefined,
    });
    sharePointState.files = Array.isArray(response?.items) ? response.items : [];
    const validIds = new Set(sharePointState.files.map((item) => String(item?.id || '')));
    sharePointState.selectedItemIds = (Array.isArray(sharePointState.selectedItemIds) ? sharePointState.selectedItemIds : [])
      .filter((itemId) => validIds.has(String(itemId || '')));
    sharePointState.folderId = String(response?.folderId || '');
    sharePointState.folderWebUrl = String(response?.currentFolderWebUrl || '');
    sharePointState.parentFolderId = String(response?.parentFolderId || '');
    sharePointState.breadcrumbs = Array.isArray(response?.breadcrumbs) ? response.breadcrumbs : [];
    sharePointState.tabStats = response?.tabStats && typeof response.tabStats === 'object'
      ? response.tabStats
      : {};
  } catch (error) {
    console.error('[operations-project] Falha ao carregar arquivos SharePoint', error);
    sharePointState.files = [];
    sharePointState.selectedItemIds = [];
    sharePointState.folderWebUrl = '';
    sharePointState.parentFolderId = '';
    sharePointState.breadcrumbs = [];
    sharePointState.error = error?.message || 'Falha ao carregar arquivos.';
  } finally {
    setSharePointLoading(false);
    renderSharePointFiles();
  }
}

async function createFolderInActiveSharePointTab() {
  const folderName = window.prompt('Nome da nova pasta:');
  if (!folderName || !folderName.trim()) return;

  try {
    setSharePointLoading(true, 'Criando pasta...');
    renderSharePointFiles();
    await operationProjectSharePointService.createFolder(projectId, {
      tab: sharePointState.activeTab,
      parentFolderId: sharePointState.folderId || undefined,
      name: folderName.trim(),
    });
  } catch (error) {
    console.error('[operations-project] Falha ao criar pasta SharePoint', error);
    alert('Nao foi possivel criar a pasta.');
  } finally {
    setSharePointLoading(false);
    await loadSharePointFilesForActiveTab();
  }
}

async function deleteSelectedFilesInActiveSharePointTab() {
  if (!projectId) return;
  const itemsToDelete = getSelectedSharePointItems();
  if (!itemsToDelete.length) {
    alert('Selecione ao menos um item para excluir.');
    return;
  }

  const confirmMessage = itemsToDelete.length === 1
    ? `Excluir ${itemsToDelete[0].folder ? 'a pasta' : 'o arquivo'} "${itemsToDelete[0].name}"?${itemsToDelete[0].folder ? ' Todo o conteudo da pasta tambem sera removido.' : ''}`
    : `Excluir ${itemsToDelete.length} itens selecionados? Pastas tambem terao todo o conteudo removido.`;
  const confirmed = window.confirm(confirmMessage);
  if (!confirmed) return;

  try {
    setSharePointLoading(true, 'Excluindo itens...');
    renderSharePointFiles();
    for (const item of itemsToDelete) {
      await operationProjectSharePointService.deleteFile(projectId, item.id);
    }
    sharePointState.selectedItemIds = [];
  } catch (error) {
    console.error('[operations-project] Falha ao excluir itens SharePoint', error);
    alert('Nao foi possivel excluir os itens selecionados.');
  } finally {
    setSharePointLoading(false);
    await loadSharePointFilesForActiveTab();
  }
}

function setActiveSharePointTab(tab) {
  sharePointState.activeArea = getSharePointAreaFromTab(tab);
  sharePointState.activeTab = tab;
  sharePointState.hasLoadedActiveTab = false;
  sharePointState.folderId = '';
  sharePointState.folderWebUrl = '';
  sharePointState.parentFolderId = '';
  sharePointState.breadcrumbs = [];
  sharePointState.selectedItemIds = [];
  sharePointEl.areaTabs.forEach((button) => {
    const isActive = button.dataset.area === sharePointState.activeArea;
    button.classList.toggle('is-active', isActive);
  });
  sharePointEl.tabs.forEach((button) => {
    const isActive = button.dataset.tab === tab;
    button.hidden = button.dataset.area !== sharePointState.activeArea;
    button.classList.toggle('is-active', isActive);
  });
  loadSharePointFilesForActiveTab();
}

function setActiveSharePointArea(area) {
  const nextArea = area === 'operacoes' ? 'operacoes' : 'comercial';
  setActiveSharePointTab(`${nextArea}-entradas`);
}

function ensureSharePointFilesLoaded() {
  initializeSharePointCard();
  if (!sharePointState.hasLoadedActiveTab && !sharePointState.loading) {
    loadSharePointFilesForActiveTab();
  }
}

function initializeSharePointCard({ loadInitialFiles = false } = {}) {
  if (!sharePointEl.card || sharePointState.initialized) return;
  initializeSharePointTabBadges();
  renderSharePointFolderPath();
  setSharePointPlaceholder('Selecione a aba Arquivos para carregar a pasta.');

  sharePointEl.areaTabs.forEach((button) => {
    button.addEventListener('click', () => {
      setActiveSharePointArea(button.dataset.area);
    });
  });

  sharePointEl.tabs.forEach((button) => {
    button.addEventListener('click', () => {
      const tab = button.dataset.tab;
      if (!tab || tab === sharePointState.activeTab) return;
      setActiveSharePointTab(tab);
    });
  });

  sharePointEl.fileInput?.addEventListener('change', async (event) => {
    const files = Array.from(event.target?.files || []);
    if (!files.length) return;
    await uploadFilesToActiveSharePointTab(files);
    event.target.value = '';
  });

  sharePointEl.newFolderBtn?.addEventListener('click', createFolderInActiveSharePointTab);
  sharePointEl.deleteBtn?.addEventListener('click', deleteSelectedFilesInActiveSharePointTab);
  sharePointEl.openFolderLinkBtn?.addEventListener('click', () => {
    const opened = openSharePointCurrentFolderInNewTab();
    if (!opened) {
      alert('Link da pasta indisponivel no momento.');
    }
  });

  if (sharePointEl.dropZone) {
    const activateDrop = () => sharePointEl.dropZone.classList.add('is-dragover');
    const deactivateDrop = () => sharePointEl.dropZone.classList.remove('is-dragover');

    sharePointEl.dropZone.addEventListener('dragenter', (event) => {
      event.preventDefault();
      activateDrop();
    });
    sharePointEl.dropZone.addEventListener('dragover', (event) => {
      event.preventDefault();
      activateDrop();
    });
    sharePointEl.dropZone.addEventListener('dragleave', (event) => {
      if (event.target === sharePointEl.dropZone) {
        deactivateDrop();
      }
    });
    sharePointEl.dropZone.addEventListener('drop', async (event) => {
      event.preventDefault();
      deactivateDrop();
      const files = Array.from(event.dataTransfer?.files || []);
      if (!files.length) return;
      await uploadFilesToActiveSharePointTab(files);
    });
  }

  sharePointState.initialized = true;
  if (loadInitialFiles) {
    loadSharePointFilesForActiveTab();
  }
}

async function addInteractionNote() {
  if (!projectId || interactionState.saving) return;

  if (isEditMode) {
    setInteractionStatus('Salve ou cancele a edicao antes de registrar interacoes.', 'error');
    return;
  }

  const content = String(els.interactions.input?.value || '').trim();
  if (!content) {
    setInteractionStatus('Digite um texto para registrar.', 'error');
    els.interactions.input?.focus();
    return;
  }

  const nextNotes = [
    ...interactionState.notes,
    {
      id: `interaction_${Date.now().toString(36)}`,
      author: 'Usuario',
      content,
      createdAt: new Date().toISOString(),
    },
  ];

  try {
    interactionState.saving = true;
    refreshControls();
    setInteractionStatus('Salvando registro...');

    const updated = await operationProjectService.updateProject(projectId, {
      interactionNotes: nextNotes,
    });

    interactionState.notes = normalizeInteractionNotes(updated?.interactionNotes || nextNotes);

    if (currentProject) {
      currentProject = {
        ...currentProject,
        interactionNotes: interactionState.notes,
        updatedAt: updated?.updatedAt || currentProject.updatedAt,
      };
    }

    if (els.updatedBadge) {
      els.updatedBadge.textContent = `Atualizado: ${formatDateTime(currentProject?.updatedAt)}`;
    }

    renderInteractionNotes();
    if (els.interactions.input) {
      els.interactions.input.value = '';
    }
    setInteractionStatus('Registro adicionado.', 'success');
  } catch (error) {
    console.error('[operations-project] Falha ao salvar registro de interacao', error);
    setInteractionStatus('Falha ao salvar o registro.', 'error');
  } finally {
    interactionState.saving = false;
    refreshControls();
  }
}

async function loadProject() {
  if (!projectId) {
    window.location.href = OPERATIONS_HOME_PATH;
    return;
  }

  setStatus('Carregando projeto...');
  setBusy(true);

  try {
    const project = await operationProjectService.getById(projectId);
    if (!project) {
      alert('Projeto de operações nao encontrado.');
      window.location.href = OPERATIONS_HOME_PATH;
      return;
    }

    applyProject(project);
    setStatus('');
  } catch (error) {
    console.error('[operations-project] Falha ao carregar projeto', error);
    setStatus('Falha ao carregar projeto.', 'error');
  } finally {
    setBusy(false);
  }
}

async function toggleActiveRequiredActionStatus() {
  const key = activeRequiredActionKey;
  if (!key) return;
  const nextStatus = !getRequiredActionState(key);
  await persistRequiredActionStatus(key, nextStatus);
}

function openPendingActionsModal() {
  if (isBusy || isEditMode) return;
  activeRequiredActionKey = '';
  syncActionModal();
  setActionModalOpen(true);
}

function setupRequiredActionEvents() {
  els.actions.openBtn?.addEventListener('click', openPendingActionsModal);

  els.actions.cards.forEach((card) => {
    card.addEventListener('click', () => {
      const key = String(card?.dataset?.projectActionKey || '').trim();
      openRequiredActionModal(key);
    });
  });

  els.actions.modalToggleBtn?.addEventListener('click', () => {
    toggleActiveRequiredActionStatus().catch((error) => {
      console.error('[operations-project] Falha ao alternar status de acao obrigatoria', error);
      setStatus('Falha ao atualizar acao obrigatoria.', 'error');
    });
  });
  els.actions.riskMatrix.fields.forEach((field) => {
    field.addEventListener('change', () => {
      updateRiskMatrixField(field, field.value);
    });
  });
  els.actions.riskMatrix.saveBtn?.addEventListener('click', () => {
    persistRiskMatrixValidation().catch((error) => {
      console.error('[operations-project] Falha ao persistir matriz de risco', error);
      setRiskMatrixSaveStatus('Falha ao salvar matriz de risco.', 'error');
      setStatus('Falha ao salvar matriz de risco.', 'error');
    });
  });
  els.actions.openingMeeting.saveBtn?.addEventListener('click', () => {
    saveOpeningMeetingDraft().catch((error) => {
      console.error('[operations-project] Falha ao salvar reuniao de abertura', error);
      setOpeningMeetingSaveStatus('Falha ao salvar reuniao de abertura.', 'error');
      setStatus('Falha ao salvar reuniao de abertura.', 'error');
    });
  });
  els.actions.openingMeeting.finalizeBtn?.addEventListener('click', () => {
    finalizeOpeningMeeting().catch((error) => {
      console.error('[operations-project] Falha ao concluir reuniao de abertura', error);
      setOpeningMeetingSaveStatus('Falha ao finalizar reuniao de abertura.', 'error');
      setStatus('Falha ao finalizar reuniao de abertura.', 'error');
    });
  });
  els.actions.artRequest.field?.addEventListener('input', () => {
    updateArtRequestDraft(els.actions.artRequest.field.value);
  });
  els.actions.artRequest.saveBtn?.addEventListener('click', () => {
    saveArtRequest().catch((error) => {
      console.error('[operations-project] Falha ao salvar solicitacao de ART', error);
      setArtRequestStatus('Falha ao salvar solicitação de ART.', 'error');
      setStatus('Falha ao salvar solicitação de ART.', 'error');
    });
  });

  els.actions.modalCloseBtn?.addEventListener('click', closeRequiredActionModal);
  els.actions.modalCancelBtn?.addEventListener('click', returnToRequiredActionsLauncher);
  els.actions.modal?.addEventListener('click', (event) => {
    if (event.target === els.actions.modal && !isBusy) {
      closeRequiredActionModal();
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !isBusy) {
      closeRequiredActionModal();
    }
  });
}

function setupStageQuickEditEvents() {
  if (!els.stageBadge || !els.stageQuick.menu) return;
  if (els.stageBadge.dataset.boundStageQuick === '1') return;

  els.stageBadge.addEventListener('click', (event) => {
    event.preventDefault();
    if (isBusy) return;
    setStageQuickMenuOpen(!isStageQuickMenuOpen);
  });

  els.stageQuick.options.forEach((option) => {
    option.addEventListener('click', () => {
      const stageValue = String(option.dataset.stageValue || '').trim();
      setStageQuickMenuOpen(false);
      applyStageChange(stageValue).catch((error) => {
        console.error('[operations-project] Falha ao alterar etapa', error);
        setStatus('Falha ao alterar etapa do projeto.', 'error');
      });
    });
  });

  document.addEventListener('click', (event) => {
    if (!isStageQuickMenuOpen) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('#projectStageCorner')) return;
    setStageQuickMenuOpen(false);
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isStageQuickMenuOpen) {
      setStageQuickMenuOpen(false);
    }
  });

  els.stageBadge.dataset.boundStageQuick = '1';
}

function setupProjectPageTabs() {
  els.pageTabs.buttons.forEach((button) => {
    button.addEventListener('click', () => {
      setActiveProjectPageTab(button.dataset.projectPageTab);
    });
  });
  setActiveProjectPageTab('info');
}

function startEditProject() {
  if (!currentProject) return;
  setStatus('');
  setEditMode(true);
  setInteractionStatus('');
  loadLinkedBusinessOptionsForEdit();
  loadResponsibleOptionsForEdit();
}

function cancelEditProject() {
  if (!currentProject) return;
  applyProject(currentProject);
  setStatus('Edicao cancelada.');
}

async function saveProject() {
  const payload = collectPayload();
  if (!payload.name) {
    setStatus('Nome do projeto e obrigatorio.', 'error');
    els.fields.name?.focus();
    return;
  }

  try {
    setBusy(true);
    setStatus('Salvando projeto...');

    const updated = await operationProjectService.updateProject(projectId, payload);
    applyProject(updated);
    setStatus('Projeto salvo com sucesso.', 'success');
  } catch (error) {
    console.error('[operations-project] Falha ao salvar projeto', error);
    setStatus('Falha ao salvar projeto.', 'error');
  } finally {
    setBusy(false);
  }
}

async function deleteProject() {
  if (!currentProject?._id) return;

  const confirmed = window.confirm('Deseja excluir este projeto de operações?');
  if (!confirmed) return;

  try {
    setBusy(true);
    setStatus('Excluindo projeto...');

    const deleted = await operationProjectService.deleteProject(currentProject._id);
    if (!deleted) {
      setStatus('Nao foi possivel excluir o projeto.', 'error');
      setBusy(false);
      return;
    }

    window.location.href = OPERATIONS_HOME_PATH;
  } catch (error) {
    console.error('[operations-project] Falha ao excluir projeto', error);
    setStatus('Falha ao excluir projeto.', 'error');
    setBusy(false);
  }
}

function setupEvents() {
  setupRequiredActionEvents();
  setupStageQuickEditEvents();
  setupProjectPageTabs();
  setupCrosscheckingEvents();
  setupBillingEvents();
  els.editBtn?.addEventListener('click', startEditProject);
  els.saveBtn?.addEventListener('click', saveProject);
  els.saveTopBtn?.addEventListener('click', saveProject);
  els.cancelEditBtn?.addEventListener('click', cancelEditProject);
  els.cancelEditTopBtn?.addEventListener('click', cancelEditProject);
  els.deleteBtn?.addEventListener('click', deleteProject);
  els.reports.createBtn?.addEventListener('click', () => {
    openOperationReport('');
  });
  els.reports.list?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest('[data-open-report-id]');
    if (!(button instanceof HTMLElement)) return;
    const reportId = String(button.dataset.openReportId || '').trim();
    if (!reportId) return;
    openOperationReport(reportId);
  });

  els.interactions.addBtn?.addEventListener('click', addInteractionNote);
  els.interactions.input?.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      addInteractionNote();
    }
  });
  els.billing.form?.addEventListener('submit', submitBillingTicket);
  window.addEventListener('resize', () => {
    renderFinanceLineChart(normalizeFinanceChartRows());
  });

  els.fields.projectStage?.addEventListener('change', () => {
    if (!isEditMode) return;
    const nextStage = normalizeStage(els.fields.projectStage.value);
    els.fields.projectStage.value = nextStage;
    if (els.stageBadge) {
      els.stageBadge.textContent = nextStage;
    }
    updateStageQuickMenuSelection(nextStage);
    if (els.hero) {
      els.hero.dataset.stage = nextStage;
    }
    updateReadOnlyValueFields();
    renderRequiredActionCards();
    updateCrosscheckingActionCard();
    syncActionModal();
  });

  els.fields.linkedBusinessId?.addEventListener('change', () => {
    hydrateFieldsFromLinkedBusiness().catch((error) => {
      console.error('[operations-project] Falha ao carregar dados do negocio de origem', error);
      setStatus('Falha ao buscar dados do negocio de origem.', 'error');
    });
  });
}

async function loadSidebar() {
  const response = await fetch('shared/sidebar.html');
  const html = await response.text();
  document.getElementById('sidebar-container').innerHTML = html;
  await SidebarView.initialize();
}

async function initializePage() {
  const sidebarPromise = loadSidebar();
  const projectPromise = loadProject();

  initializeReadOnlyValueFields();
  setupEvents();
  refreshControls();
  initializeSharePointCard();

  try {
    await sidebarPromise;
  } catch (error) {
    console.error('[operations-project] Falha ao carregar sidebar', error);
    setStatus('Falha ao carregar menu lateral.', 'error');
  }

  await projectPromise;
}

initializePage().catch((error) => {
  console.error('[operations-project] Falha ao inicializar pagina', error);
  setStatus('Falha ao carregar componentes da pagina.', 'error');
});
