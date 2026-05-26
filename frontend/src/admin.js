import { router } from './router.js';
import { apiService } from './services/apiService.js';
import { authService } from './services/authService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';
import { userActivityService } from './services/userActivityService.js';

router.initialize();
const ADMIN_PAGE_MODE = String(document.body?.dataset.adminPage || 'home').trim().toLowerCase();
const ADMIN_PAGE_TRACKING = {
  home: { pageKey: 'admin', pageLabel: 'Admin - Home' },
  general: { pageKey: 'admin_general', pageLabel: 'Admin - Configuracoes gerais' },
  users: { pageKey: 'admin_users', pageLabel: 'Admin - Gestao de usuarios' },
  patterns: { pageKey: 'admin_patterns', pageLabel: 'Admin - Edicao de padroes' },
};
const activeTracking = ADMIN_PAGE_TRACKING[ADMIN_PAGE_MODE] || ADMIN_PAGE_TRACKING.home;
startPageActivityTracking({
  pageKey: activeTracking.pageKey,
  pageLabel: activeTracking.pageLabel,
  counterMode: 'admin',
});

const INHERIT_VALUE = '__inherit__';
const TEAM_OPTIONS = [
  'Analistas comerciais',
  'Adm comercial',
  'Analistas Engenharia',
  'Adm Engenharia',
  'Analistas Operacoes',
  'Adm Operacoes',
  'Adm',
  'Adm master',
];
const PERMISSION_OPTIONS = [
  { value: INHERIT_VALUE, label: 'Herdar da equipe' },
  { value: 'Apenas seus negocios', label: 'Apenas seus negocios' },
  { value: 'Apenas negocios da sua equipe', label: 'Apenas negocios da sua equipe' },
  { value: 'Todos os negocios', label: 'Todos os negocios' },
];
const EDIT_PERMISSION_OPTIONS = [...PERMISSION_OPTIONS];
const CONTRACT_PERMISSION_OPTIONS = [
  { value: INHERIT_VALUE, label: 'Herdar da equipe' },
  { value: 'Apenas seus contratos', label: 'Apenas seus contratos' },
  { value: 'Apenas contratos da sua equipe', label: 'Apenas contratos da sua equipe' },
  { value: 'Todos os contratos', label: 'Todos os contratos' },
];
const CONTRACT_EDIT_PERMISSION_OPTIONS = [...CONTRACT_PERMISSION_OPTIONS];
const TEAM_POLICY_PERMISSION_OPTIONS = PERMISSION_OPTIONS.filter((option) => option.value !== INHERIT_VALUE);
const TEAM_POLICY_CONTRACT_PERMISSION_OPTIONS = CONTRACT_PERMISSION_OPTIONS.filter((option) => option.value !== INHERIT_VALUE);
const PAGE_ACCESS_OPTIONS = [
  { value: 'dashboard', label: 'Dashboard' },
  { value: 'allBusinesses', label: 'Todos os negocios' },
  { value: 'operations', label: 'Operacoes' },
  { value: 'lessonsLearned', label: 'Licoes aprendidas' },
  { value: 'onlineRepository', label: 'Repositorio online' },
];
const PAGE_ACCESS_LABEL_BY_VALUE = new Map(PAGE_ACCESS_OPTIONS.map((option) => [option.value, option.label]));
const DEFAULT_TEAM_POLICIES = Object.freeze({
  Adm: {
    permission: 'Todos os negocios',
    editPermission: 'Todos os negocios',
    contractPermission: 'Todos os contratos',
    contractEditPermission: 'Todos os contratos',
    pageAccess: ['dashboard', 'allBusinesses', 'operations', 'lessonsLearned', 'onlineRepository'],
  },
  'Adm master': {
    permission: 'Todos os negocios',
    editPermission: 'Todos os negocios',
    contractPermission: 'Todos os contratos',
    contractEditPermission: 'Todos os contratos',
    pageAccess: ['dashboard', 'allBusinesses', 'operations', 'lessonsLearned', 'onlineRepository'],
  },
  'Analistas comerciais': {
    permission: 'Apenas negocios da sua equipe',
    editPermission: 'Apenas negocios da sua equipe',
    contractPermission: 'Apenas seus contratos',
    contractEditPermission: 'Apenas seus contratos',
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned'],
  },
  'Adm comercial': {
    permission: 'Todos os negocios',
    editPermission: 'Todos os negocios',
    contractPermission: 'Apenas seus contratos',
    contractEditPermission: 'Apenas seus contratos',
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned'],
  },
  'Analistas Engenharia': {
    permission: 'Apenas negocios da sua equipe',
    editPermission: 'Apenas negocios da sua equipe',
    contractPermission: 'Apenas seus contratos',
    contractEditPermission: 'Apenas seus contratos',
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned', 'onlineRepository'],
  },
  'Adm Engenharia': {
    permission: 'Todos os negocios',
    editPermission: 'Todos os negocios',
    contractPermission: 'Apenas seus contratos',
    contractEditPermission: 'Apenas seus contratos',
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned', 'onlineRepository'],
  },
  'Analistas Operacoes': {
    permission: 'Apenas seus negocios',
    editPermission: 'Apenas seus negocios',
    contractPermission: 'Apenas contratos da sua equipe',
    contractEditPermission: 'Apenas contratos da sua equipe',
    pageAccess: ['operations'],
  },
  'Adm Operacoes': {
    permission: 'Apenas negocios da sua equipe',
    editPermission: 'Apenas negocios da sua equipe',
    contractPermission: 'Todos os contratos',
    contractEditPermission: 'Todos os contratos',
    pageAccess: ['operations'],
  },
});
const PAGE_ACTIVITY_LABELS = new Map([
  ['admin', 'Admin'],
  ['dashboard', 'Dashboard'],
  ['business', 'Pagina de negocio'],
  ['all_businesses', 'Todos os negocios'],
  ['client_business', 'Pagina de cliente'],
  ['histogram', 'Histograma'],
  ['cronogram', 'Cronograma'],
  ['tecproposal', 'Proposta tecnica'],
  ['qqpsimplificada', 'QQP simplificada'],
  ['ciclofinanceiro', 'Ciclo financeiro'],
  ['operations', 'Operacoes'],
  ['operations_project', 'Projeto de operacoes'],
  ['lessons_learned', 'Licoes aprendidas'],
  ['repository_explorer', 'Repositorio'],
]);

const elements = {
  tableBody: document.getElementById('userTableBody'),
  search: document.getElementById('userSearch'),
  count: document.getElementById('userCount'),
  countInline: document.getElementById('userCountInline'),
  greeting: document.getElementById('homeUsername'),
  content: document.getElementById('adminContent'),
  openCreateUserModalBtn: document.getElementById('openCreateUserModalBtn'),
  createUserModal: document.getElementById('createUserModal'),
  createUserModalCloseBtn: document.getElementById('createUserModalCloseBtn'),
  createUserModalCancelBtn: document.getElementById('createUserModalCancelBtn'),
  createForm: document.getElementById('createUserForm'),
  createStatus: document.getElementById('createUserStatus'),
  createButton: document.getElementById('createUserBtn'),
  newFirstName: document.getElementById('newUserFirstName'),
  newLastName: document.getElementById('newUserLastName'),
  newEmail: document.getElementById('newUserEmail'),
  newPhones: document.getElementById('newUserPhones'),
  newPassword: document.getElementById('newUserPassword'),
  newTeam: document.getElementById('newUserTeam'),
  newPermission: document.getElementById('newUserPermission'),
  newEditPermission: document.getElementById('newUserEditPermission'),
  newContractPermission: document.getElementById('newUserContractPermission'),
  newContractEditPermission: document.getElementById('newUserContractEditPermission'),
  newInheritPageAccess: document.getElementById('newUserInheritPageAccess'),
  newPageAccessChecks: Array.from(document.querySelectorAll('input[name="newUserPageAccess"]')),
  teamPolicyStatus: document.getElementById('teamPolicyStatus'),
  teamPolicyTableBody: document.getElementById('teamPolicyTableBody'),
  pageAccessModal: document.getElementById('pageAccessModal'),
  pageAccessModalTitle: document.getElementById('pageAccessModalTitle'),
  pageAccessModalInheritRow: document.getElementById('pageAccessModalInheritRow'),
  pageAccessModalInheritCheck: document.getElementById('pageAccessModalInheritCheck'),
  pageAccessModalChecks: Array.from(document.querySelectorAll('#pageAccessModalChecks input[type="checkbox"]')),
  pageAccessModalSaveBtn: document.getElementById('pageAccessModalSaveBtn'),
  pageAccessModalCancelBtn: document.getElementById('pageAccessModalCancelBtn'),
  catalogStatus: document.getElementById('catalogStatus'),
  catalogReloadBtn: document.getElementById('catalogReloadBtn'),
  catalogSaveBtn: document.getElementById('catalogSaveBtn'),
  openSalaryEditorBtn: document.getElementById('openSalaryEditorBtn'),
  openOtherCostsEditorBtn: document.getElementById('openOtherCostsEditorBtn'),
  openKitsEditorBtn: document.getElementById('openKitsEditorBtn'),
  salaryEditorModal: document.getElementById('salaryEditorModal'),
  salaryEditorCloseBtn: document.getElementById('salaryEditorCloseBtn'),
  otherCostsEditorModal: document.getElementById('otherCostsEditorModal'),
  otherCostsEditorCloseBtn: document.getElementById('otherCostsEditorCloseBtn'),
  kitsEditorModal: document.getElementById('kitsEditorModal'),
  kitsEditorCloseBtn: document.getElementById('kitsEditorCloseBtn'),
  proposalPatternStatus: document.getElementById('proposalPatternStatus'),
  proposalPatternReloadBtn: document.getElementById('proposalPatternReloadBtn'),
  proposalPatternSaveBtn: document.getElementById('proposalPatternSaveBtn'),
  openProposalPatternEditorBtn: document.getElementById('openProposalPatternEditorBtn'),
  proposalPatternEditorModal: document.getElementById('proposalPatternEditorModal'),
  proposalPatternEditorCloseBtn: document.getElementById('proposalPatternEditorCloseBtn'),
  proposalPatternSelect: document.getElementById('proposalPatternSelect'),
  proposalPatternDeleteBtn: document.getElementById('proposalPatternDeleteBtn'),
  proposalPatternNewIdInput: document.getElementById('proposalPatternNewIdInput'),
  proposalPatternNewNameInput: document.getElementById('proposalPatternNewNameInput'),
  proposalPatternAddBtn: document.getElementById('proposalPatternAddBtn'),
  proposalPatternIdInput: document.getElementById('proposalPatternIdInput'),
  proposalPatternNameInput: document.getElementById('proposalPatternNameInput'),
  proposalPatternTypeInput: document.getElementById('proposalPatternTypeInput'),
  proposalPatternDescricaoInput: document.getElementById('proposalPatternDescricaoInput'),
  proposalPatternServicoInput: document.getElementById('proposalPatternServicoInput'),
  proposalPatternObjetivoInput: document.getElementById('proposalPatternObjetivoInput'),
  proposalPatternMetodologiaIntroInput: document.getElementById('proposalPatternMetodologiaIntroInput'),
  proposalPatternEscopoInput: document.getElementById('proposalPatternEscopoInput'),
  proposalPatternForaEscopoInput: document.getElementById('proposalPatternForaEscopoInput'),
  proposalPatternMetodologiaEtapasInput: document.getElementById('proposalPatternMetodologiaEtapasInput'),
  proposalPatternEntregaveisInput: document.getElementById('proposalPatternEntregaveisInput'),
  proposalPatternPremissasInput: document.getElementById('proposalPatternPremissasInput'),
  proposalPatternSubcontratacaoInput: document.getElementById('proposalPatternSubcontratacaoInput'),
  proposalPatternEpisInput: document.getElementById('proposalPatternEpisInput'),
  proposalPatternOrganogramaInput: document.getElementById('proposalPatternOrganogramaInput'),
  proposalPatternRespIsqInput: document.getElementById('proposalPatternRespIsqInput'),
  proposalPatternRespClienteInput: document.getElementById('proposalPatternRespClienteInput'),
  proposalPatternPrazoExecucaoInput: document.getElementById('proposalPatternPrazoExecucaoInput'),
  proposalPatternDiasMobilizacaoInput: document.getElementById('proposalPatternDiasMobilizacaoInput'),
  proposalPatternPrazoContratoInput: document.getElementById('proposalPatternPrazoContratoInput'),
  proposalPatternJornadaInput: document.getElementById('proposalPatternJornadaInput'),
  proposalPatternPrazoPagamentoInput: document.getElementById('proposalPatternPrazoPagamentoInput'),
  proposalPatternValidadeInput: document.getElementById('proposalPatternValidadeInput'),
  proposalPatternPrazoAvaliacaoInput: document.getElementById('proposalPatternPrazoAvaliacaoInput'),
  proposalPatternIndiceReajusteInput: document.getElementById('proposalPatternIndiceReajusteInput'),
  proposalPatternJurosMultasInput: document.getElementById('proposalPatternJurosMultasInput'),
  proposalPatternMeasurementPlanInput: document.getElementById('proposalPatternMeasurementPlanInput'),
  proposalPatternValueRowsInput: document.getElementById('proposalPatternValueRowsInput'),
  proposalPatternColItemCheck: document.getElementById('proposalPatternColItemCheck'),
  proposalPatternColQuantityCheck: document.getElementById('proposalPatternColQuantityCheck'),
  proposalPatternColUnitPriceCheck: document.getElementById('proposalPatternColUnitPriceCheck'),
  proposalPatternColTotalCheck: document.getElementById('proposalPatternColTotalCheck'),
  proposalDocsCurriculosInput: document.getElementById('proposalDocsCurriculosInput'),
  proposalDocsCurriculosUploadBtn: document.getElementById('proposalDocsCurriculosUploadBtn'),
  proposalDocsCurriculosTableBody: document.getElementById('proposalDocsCurriculosTableBody'),
  proposalDocsAtestadosInput: document.getElementById('proposalDocsAtestadosInput'),
  proposalDocsAtestadosUploadBtn: document.getElementById('proposalDocsAtestadosUploadBtn'),
  proposalDocsAtestadosTableBody: document.getElementById('proposalDocsAtestadosTableBody'),
  proposalDocsDeclaracoesInput: document.getElementById('proposalDocsDeclaracoesInput'),
  proposalDocsDeclaracoesUploadBtn: document.getElementById('proposalDocsDeclaracoesUploadBtn'),
  proposalDocsDeclaracoesTableBody: document.getElementById('proposalDocsDeclaracoesTableBody'),
  salaryRoleInput: document.getElementById('salaryRoleInput'),
  salaryMonthInput: document.getElementById('salaryMonthInput'),
  salaryAddBtn: document.getElementById('salaryAddBtn'),
  salaryTableBody: document.getElementById('salaryTableBody'),
  otherCategorySelect: document.getElementById('otherCategorySelect'),
  otherNewCategoryInput: document.getElementById('otherNewCategoryInput'),
  otherAddCategoryBtn: document.getElementById('otherAddCategoryBtn'),
  otherDeleteCategoryBtn: document.getElementById('otherDeleteCategoryBtn'),
  otherIdInput: document.getElementById('otherIdInput'),
  otherNameInput: document.getElementById('otherNameInput'),
  otherPriceInput: document.getElementById('otherPriceInput'),
  otherContaInput: document.getElementById('otherContaInput'),
  otherAddItemBtn: document.getElementById('otherAddItemBtn'),
  otherCostTableBody: document.getElementById('otherCostTableBody'),
  kitIdInput: document.getElementById('kitIdInput'),
  kitNameInput: document.getElementById('kitNameInput'),
  kitPriceInput: document.getElementById('kitPriceInput'),
  kitAddBtn: document.getElementById('kitAddBtn'),
  kitTableBody: document.getElementById('kitTableBody'),
  kitSelectedSelect: document.getElementById('kitSelectedSelect'),
  kitItemCategorySelect: document.getElementById('kitItemCategorySelect'),
  kitItemIdSelect: document.getElementById('kitItemIdSelect'),
  kitItemQtyInput: document.getElementById('kitItemQtyInput'),
  kitItemAddBtn: document.getElementById('kitItemAddBtn'),
  kitItemTableBody: document.getElementById('kitItemTableBody'),
  activityReportStatus: document.getElementById('activityReportStatus'),
  activityReportRefreshBtn: document.getElementById('activityReportRefreshBtn'),
  activityReportUsersCount: document.getElementById('activityReportUsersCount'),
  activityReportPagesCount: document.getElementById('activityReportPagesCount'),
  activityReportTotalOpen: document.getElementById('activityReportTotalOpen'),
  activityReportTotalActive: document.getElementById('activityReportTotalActive'),
  activityReportGeneratedAt: document.getElementById('activityReportGeneratedAt'),
  activityReportTableBody: document.getElementById('activityReportTableBody'),
  openActivityLogModalBtn: document.getElementById('openActivityLogModalBtn'),
  activityLogModal: document.getElementById('activityLogModal'),
  activityLogModalCloseBtn: document.getElementById('activityLogModalCloseBtn'),
  activityLogRefreshBtn: document.getElementById('activityLogRefreshBtn'),
  activityLogStatus: document.getElementById('activityLogStatus'),
  activityLogGeneratedAt: document.getElementById('activityLogGeneratedAt'),
  activityLogTableBody: document.getElementById('activityLogTableBody'),
  openActivityChartsModalBtn: document.getElementById('openActivityChartsModalBtn'),
  activityChartsModal: document.getElementById('activityChartsModal'),
  activityChartsModalCloseBtn: document.getElementById('activityChartsModalCloseBtn'),
  activityChartsStatus: document.getElementById('activityChartsStatus'),
  activityChartViewSelect: document.getElementById('activityChartViewSelect'),
  activityChartUserSelect: document.getElementById('activityChartUserSelect'),
  activityChartsRefreshBtn: document.getElementById('activityChartsRefreshBtn'),
  activityChartsGeneratedAt: document.getElementById('activityChartsGeneratedAt'),
  activityChartPanel: document.getElementById('activityChartPanel'),
  assistantSettingsStatus: document.getElementById('assistantSettingsStatus'),
  assistantSettingsReloadBtn: document.getElementById('assistantSettingsReloadBtn'),
  assistantSettingsSaveBtn: document.getElementById('assistantSettingsSaveBtn'),
  assistantMdItemKeyInput: document.getElementById('assistantMdItemKeyInput'),
  assistantMdItemLabelInput: document.getElementById('assistantMdItemLabelInput'),
  assistantMdItemGroupInput: document.getElementById('assistantMdItemGroupInput'),
  assistantMdItemAddBtn: document.getElementById('assistantMdItemAddBtn'),
  assistantMdItemsTableBody: document.getElementById('assistantMdItemsTableBody'),
  histogramJsonExportStatus: document.getElementById('histogramJsonExportStatus'),
  histogramJsonExportBtn: document.getElementById('histogramJsonExportBtn'),
};

let allUsers = [];
let teamPolicies = [];
let catalogDraft = {
  salaries: {},
  otherCosts: {},
  kits: [],
};
let catalogUiState = {
  selectedOtherCategory: '',
  selectedKitId: '',
};
let proposalPatternDraft = {
  schemaVersion: 'proposal-form-v2026-03',
  outputTemplate: {},
  patterns: [],
};
let proposalPatternUiState = {
  selectedPatternId: '',
};
const PROPOSAL_DOCUMENT_ADMIN_CATEGORIES = Object.freeze([
  Object.freeze({ key: 'curriculos', label: 'Curriculos' }),
  Object.freeze({ key: 'atestados', label: 'Atestados de capacidade tecnica' }),
  Object.freeze({ key: 'declaracoes', label: 'Declaracoes' }),
]);
let proposalDocumentDraft = {
  categories: [],
};
let pageAccessModalState = null;
let latestActivityReport = null;
let assistantSettingsDraft = {
  schemaVersion: 'assistant-settings-v1',
  md: {
    briefingKey: 'briefing',
    responseField: 'resposta',
    statusField: 'status',
    statusValues: ['ok', 'x'],
    items: [],
  },
};

function setCounts(total) {
  if (elements.count) elements.count.textContent = total.toString();
  if (elements.countInline) elements.countInline.textContent = total.toString();
}

function formatName(user) {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.email || 'Usuario';
}

function setStatus(el, message, isError = false) {
  if (!el) return;
  el.textContent = message || '';
  el.classList.toggle('is-error', Boolean(isError));
}

function setCatalogStatus(message, isError = false) {
  setStatus(elements.catalogStatus, message, isError);
}

function setProposalPatternStatus(message, isError = false) {
  setStatus(elements.proposalPatternStatus, message, isError);
}

function getProposalDocumentCategoryConfig(categoryKey) {
  return PROPOSAL_DOCUMENT_ADMIN_CATEGORIES.find((item) => item.key === String(categoryKey || '').trim()) || null;
}

function normalizeProposalDocumentDraft(payload = {}) {
  const categoriesRaw = Array.isArray(payload?.categories) ? payload.categories : [];
  const categories = PROPOSAL_DOCUMENT_ADMIN_CATEGORIES.map((config) => {
    const source = categoriesRaw.find((item) => String(item?.key || '').trim() === config.key);
    const documents = Array.isArray(source?.documents) ? source.documents : [];
    return {
      key: config.key,
      label: config.label,
      documents: documents
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          id: String(item.id || item.filename || '').trim(),
          filename: String(item.filename || item.id || '').trim(),
          name: String(item.name || item.filename || item.id || '').trim(),
          kind: String(item.kind || '').trim() || 'file',
          source: String(item.source || 'managed').trim(),
          deletable: item.deletable !== false,
        }))
        .filter((item) => item.filename),
    };
  });
  return { categories };
}

function getProposalDocumentElements(categoryKey) {
  return {
    input: elements[`proposalDocs${categoryKey.charAt(0).toUpperCase()}${categoryKey.slice(1)}Input`],
    uploadBtn: elements[`proposalDocs${categoryKey.charAt(0).toUpperCase()}${categoryKey.slice(1)}UploadBtn`],
    tableBody: elements[`proposalDocs${categoryKey.charAt(0).toUpperCase()}${categoryKey.slice(1)}TableBody`],
  };
}

function getProposalDocumentCategoryDraft(categoryKey) {
  return proposalDocumentDraft.categories.find((item) => item.key === categoryKey) || null;
}

function formatProposalDocumentKind(kind) {
  if (kind === 'image') return 'Imagem';
  if (kind === 'pdf') return 'PDF';
  return 'Arquivo';
}

function setActivityReportStatus(message, isError = false) {
  setStatus(elements.activityReportStatus, message, isError);
}

function setActivityLogStatus(message, isError = false) {
  setStatus(elements.activityLogStatus, message, isError);
}

function setActivityChartsStatus(message, isError = false) {
  setStatus(elements.activityChartsStatus, message, isError);
}

function setAssistantSettingsStatus(message, isError = false) {
  setStatus(elements.assistantSettingsStatus, message, isError);
}

function setAssistantButtonsDisabled(disabled) {
  if (elements.assistantSettingsReloadBtn) elements.assistantSettingsReloadBtn.disabled = disabled;
  if (elements.assistantSettingsSaveBtn) elements.assistantSettingsSaveBtn.disabled = disabled;
  if (elements.assistantMdItemAddBtn) elements.assistantMdItemAddBtn.disabled = disabled;
}

function setHistogramJsonExportStatus(message, isError = false) {
  setStatus(elements.histogramJsonExportStatus, message, isError);
}

function setHistogramJsonExportDisabled(disabled) {
  if (elements.histogramJsonExportBtn) elements.histogramJsonExportBtn.disabled = disabled;
}

function formatDurationFromMs(value) {
  const totalMs = Number(value);
  const safeMs = Number.isFinite(totalMs) && totalMs > 0 ? Math.round(totalMs) : 0;
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

function formatReportDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('pt-BR');
}

function resolveActivityPageLabel(page) {
  const key = String(page?.pageKey || '').trim();
  const fallback = String(page?.pageLabel || key || 'pagina').trim();
  return PAGE_ACTIVITY_LABELS.get(key) || fallback;
}

function setCatalogButtonsDisabled(disabled) {
  if (elements.catalogReloadBtn) elements.catalogReloadBtn.disabled = disabled;
  if (elements.catalogSaveBtn) elements.catalogSaveBtn.disabled = disabled;
}

function setProposalPatternButtonsDisabled(disabled) {
  if (elements.proposalPatternReloadBtn) elements.proposalPatternReloadBtn.disabled = disabled;
  if (elements.proposalPatternSaveBtn) elements.proposalPatternSaveBtn.disabled = disabled;
  if (elements.proposalPatternAddBtn) elements.proposalPatternAddBtn.disabled = disabled;
}

function openAdminModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.add('is-open');
  modalEl.setAttribute('aria-hidden', 'false');
}

function closeAdminModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.remove('is-open');
  modalEl.setAttribute('aria-hidden', 'true');
}

function setupPatternEditorModals() {
  const modalBindings = [
    {
      openBtn: elements.openSalaryEditorBtn,
      modal: elements.salaryEditorModal,
      closeBtn: elements.salaryEditorCloseBtn,
    },
    {
      openBtn: elements.openOtherCostsEditorBtn,
      modal: elements.otherCostsEditorModal,
      closeBtn: elements.otherCostsEditorCloseBtn,
    },
    {
      openBtn: elements.openKitsEditorBtn,
      modal: elements.kitsEditorModal,
      closeBtn: elements.kitsEditorCloseBtn,
    },
    {
      openBtn: elements.openProposalPatternEditorBtn,
      modal: elements.proposalPatternEditorModal,
      closeBtn: elements.proposalPatternEditorCloseBtn,
    },
  ];

  modalBindings.forEach(({ openBtn, modal, closeBtn }) => {
    openBtn?.addEventListener('click', () => openAdminModal(modal));
    closeBtn?.addEventListener('click', () => closeAdminModal(modal));
    modal?.addEventListener('click', (event) => {
      if (event.target === modal) closeAdminModal(modal);
    });
  });
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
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

function getDownloadFilenameFromResponse(response, fallback = 'arquivo') {
  const contentDisposition = String(response?.headers?.get('content-disposition') || '').trim();
  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch (_) {
      return utf8Match[1];
    }
  }
  const asciiMatch = contentDisposition.match(/filename="?([^"]+)"?/i);
  if (asciiMatch?.[1]) return asciiMatch[1];
  return fallback;
}

function createSelect(options, value) {
  const select = document.createElement('select');
  options.forEach((option) => {
    const opt = document.createElement('option');
    if (typeof option === 'string') {
      opt.value = option;
      opt.textContent = option;
    } else {
      opt.value = option.value;
      opt.textContent = option.label;
    }
    if (opt.value === value) opt.selected = true;
    select.appendChild(opt);
  });
  return select;
}

function normalizePageAccessList(value) {
  const source = Array.isArray(value) ? value : [];
  const valid = new Set(PAGE_ACCESS_OPTIONS.map((item) => item.value));
  const unique = new Set();
  source.forEach((entry) => {
    const key = String(entry || '').trim();
    if (valid.has(key)) unique.add(key);
  });
  return Array.from(unique);
}

function normalizePhoneList(value) {
  const source = Array.isArray(value)
    ? value
    : String(value || '').split(/\r?\n|;/);
  const unique = new Set();
  source.forEach((entry) => {
    const normalized = String(entry || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 40);
    if (normalized) unique.add(normalized);
  });
  return Array.from(unique);
}

function formatPhones(value) {
  return normalizePhoneList(value).join('\n');
}

function getTeamPolicyByTeam(team) {
  const normalizedTeam = String(team || '').trim();
  const fromApi = teamPolicies.find((item) => item.team === normalizedTeam);
  const fallback = DEFAULT_TEAM_POLICIES[normalizedTeam] || DEFAULT_TEAM_POLICIES[TEAM_OPTIONS[0]];
  if (fromApi) {
    return {
      team: normalizedTeam,
      permission: fromApi.permission || fallback.permission,
      editPermission: fromApi.editPermission || fallback.editPermission,
      contractPermission: fromApi.contractPermission || fallback.contractPermission,
      contractEditPermission: fromApi.contractEditPermission || fallback.contractEditPermission,
      pageAccess: normalizePageAccessList(fromApi.pageAccess),
    };
  }
  return {
    team: normalizedTeam || TEAM_OPTIONS[0],
    permission: fallback.permission,
    editPermission: fallback.editPermission,
    contractPermission: fallback.contractPermission,
    contractEditPermission: fallback.contractEditPermission,
    pageAccess: normalizePageAccessList(fallback.pageAccess),
  };
}

function formatPageAccessSummary(pageAccessList) {
  const normalized = normalizePageAccessList(pageAccessList);
  if (!normalized.length) return 'Nenhuma pagina';
  return normalized.map((key) => PAGE_ACCESS_LABEL_BY_VALUE.get(key) || key).join(', ');
}

function closePageAccessModal() {
  if (!elements.pageAccessModal) return;
  elements.pageAccessModal.classList.remove('is-open');
  elements.pageAccessModal.setAttribute('aria-hidden', 'true');
  pageAccessModalState = null;
}

function openPageAccessModal(config) {
  if (!elements.pageAccessModal) return;
  const {
    title,
    inheritEnabled = false,
    inheritChecked = false,
    selectedAccess = [],
    onSave,
  } = config || {};

  if (elements.pageAccessModalTitle) {
    elements.pageAccessModalTitle.textContent = title || 'Acesso a paginas';
  }

  const normalizedAccess = normalizePageAccessList(selectedAccess);
  if (elements.pageAccessModalInheritRow && elements.pageAccessModalInheritCheck) {
    elements.pageAccessModalInheritRow.style.display = inheritEnabled ? 'inline-flex' : 'none';
    elements.pageAccessModalInheritCheck.checked = Boolean(inheritChecked);
  }
  const selectedSet = new Set(normalizedAccess);
  elements.pageAccessModalChecks.forEach((check) => {
    check.checked = selectedSet.has(check.value);
    check.disabled = inheritEnabled && Boolean(inheritChecked);
  });

  pageAccessModalState = {
    inheritEnabled: Boolean(inheritEnabled),
    onSave,
  };

  elements.pageAccessModal.classList.add('is-open');
  elements.pageAccessModal.setAttribute('aria-hidden', 'false');
}

function setupPageAccessModal() {
  if (!elements.pageAccessModal) return;

  elements.pageAccessModalInheritCheck?.addEventListener('change', () => {
    if (!pageAccessModalState?.inheritEnabled) return;
    const disabled = Boolean(elements.pageAccessModalInheritCheck?.checked);
    elements.pageAccessModalChecks.forEach((check) => {
      check.disabled = disabled;
    });
  });

  elements.pageAccessModalCancelBtn?.addEventListener('click', closePageAccessModal);
  elements.pageAccessModal?.addEventListener('click', (event) => {
    if (event.target === elements.pageAccessModal) {
      closePageAccessModal();
    }
  });

  elements.pageAccessModalSaveBtn?.addEventListener('click', () => {
    if (!pageAccessModalState || typeof pageAccessModalState.onSave !== 'function') {
      closePageAccessModal();
      return;
    }
    const inherit = pageAccessModalState.inheritEnabled
      ? Boolean(elements.pageAccessModalInheritCheck?.checked)
      : false;
    const selected = normalizePageAccessList(
      elements.pageAccessModalChecks
        .filter((check) => check.checked)
        .map((check) => check.value)
    );
    pageAccessModalState.onSave({ inherit, pageAccess: selected });
    closePageAccessModal();
  });
}

function renderRow(user) {
  const tr = document.createElement('tr');

  const nameTd = document.createElement('td');
  nameTd.textContent = formatName(user);

  const emailTd = document.createElement('td');
  emailTd.textContent = user.email || '-';

  const phonesTd = document.createElement('td');
  const phonesInput = document.createElement('textarea');
  phonesInput.className = 'admin-input';
  phonesInput.rows = 3;
  phonesInput.placeholder = 'Um telefone por linha';
  phonesInput.value = formatPhones(user.phones);
  phonesTd.appendChild(phonesInput);

  const teamTd = document.createElement('td');
  const teamSelect = createSelect(TEAM_OPTIONS, user.team || TEAM_OPTIONS[0]);
  teamTd.appendChild(teamSelect);

  const permissionTd = document.createElement('td');
  const permissionValue = user.permissionOverride || INHERIT_VALUE;
  const permissionSelect = createSelect(PERMISSION_OPTIONS, permissionValue);
  permissionTd.appendChild(permissionSelect);

  const editPermissionTd = document.createElement('td');
  const editPermissionValue = user.editPermissionOverride || INHERIT_VALUE;
  const editPermissionSelect = createSelect(EDIT_PERMISSION_OPTIONS, editPermissionValue);
  editPermissionTd.appendChild(editPermissionSelect);

  const contractPermissionTd = document.createElement('td');
  const contractPermissionValue = user.contractPermissionOverride || INHERIT_VALUE;
  const contractPermissionSelect = createSelect(CONTRACT_PERMISSION_OPTIONS, contractPermissionValue);
  contractPermissionTd.appendChild(contractPermissionSelect);

  const contractEditPermissionTd = document.createElement('td');
  const contractEditPermissionValue = user.contractEditPermissionOverride || INHERIT_VALUE;
  const contractEditPermissionSelect = createSelect(CONTRACT_EDIT_PERMISSION_OPTIONS, contractEditPermissionValue);
  contractEditPermissionTd.appendChild(contractEditPermissionSelect);

  const pageAccessTd = document.createElement('td');
  const pageAccessWrap = document.createElement('div');
  pageAccessWrap.className = 'access-summary';
  const pageAccessText = document.createElement('span');
  pageAccessText.className = 'access-summary__text';
  const pageAccessBtn = document.createElement('button');
  pageAccessBtn.type = 'button';
  pageAccessBtn.className = 'btn sm';
  pageAccessBtn.textContent = 'Editar paginas';
  pageAccessWrap.append(pageAccessText, pageAccessBtn);
  pageAccessTd.appendChild(pageAccessWrap);

  const passwordTd = document.createElement('td');
  const passwordInput = document.createElement('input');
  passwordInput.type = 'password';
  passwordInput.placeholder = 'Nova senha';
  passwordInput.autocomplete = 'new-password';
  passwordInput.className = 'admin-input';
  passwordTd.appendChild(passwordInput);

  const actionsTd = document.createElement('td');
  const actionStack = document.createElement('div');
  actionStack.className = 'admin-action-stack';
  const saveBtn = document.createElement('button');
  saveBtn.className = 'btn sm primary';
  saveBtn.type = 'button';
  saveBtn.textContent = 'Salvar';
  saveBtn.disabled = true;
  actionStack.appendChild(saveBtn);

  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn sm';
  resetBtn.type = 'button';
  resetBtn.textContent = 'Definir senha';
  resetBtn.disabled = true;
  actionStack.appendChild(resetBtn);

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'btn sm danger';
  deleteBtn.type = 'button';
  deleteBtn.textContent = 'Excluir';
  const isSelf = authService.getUserId() === user._id;
  if (isSelf) {
    deleteBtn.disabled = true;
    deleteBtn.title = 'Nao e possivel excluir o proprio usuario.';
  }
  actionStack.appendChild(deleteBtn);
  actionsTd.appendChild(actionStack);

  const statusTd = document.createElement('td');
  const statusEl = document.createElement('span');
  statusEl.className = 'admin-status';
  statusEl.textContent = 'Sem alteracoes';
  statusTd.appendChild(statusEl);

  let pageAccessInherit = !Array.isArray(user.pageAccessOverride);
  let pageAccessSelected = normalizePageAccessList(pageAccessInherit ? user.pageAccess : user.pageAccessOverride);

  function updatePageAccessSummaryText() {
    const effectivePageAccess = pageAccessInherit
      ? getTeamPolicyByTeam(teamSelect.value).pageAccess
      : pageAccessSelected;
    const summary = formatPageAccessSummary(effectivePageAccess);
    pageAccessText.textContent = pageAccessInherit
      ? `${summary} (herdado da equipe)`
      : summary;
  }

  updatePageAccessSummaryText();

  let dirty = false;
  const initialState = {
    phones: formatPhones(user.phones),
    team: teamSelect.value,
    permission: permissionSelect.value,
    editPermission: editPermissionSelect.value,
    contractPermission: contractPermissionSelect.value,
    contractEditPermission: contractEditPermissionSelect.value,
    inheritPageAccess: pageAccessInherit,
    pageAccess: JSON.stringify(pageAccessSelected),
  };

  function markDirty() {
    const nextState = {
      phones: formatPhones(phonesInput.value),
      team: teamSelect.value,
      permission: permissionSelect.value,
      editPermission: editPermissionSelect.value,
      contractPermission: contractPermissionSelect.value,
      contractEditPermission: contractEditPermissionSelect.value,
      inheritPageAccess: pageAccessInherit,
      pageAccess: JSON.stringify(pageAccessSelected),
    };
    dirty = nextState.phones !== initialState.phones
      || nextState.team !== initialState.team
      || nextState.permission !== initialState.permission
      || nextState.editPermission !== initialState.editPermission
      || nextState.contractPermission !== initialState.contractPermission
      || nextState.contractEditPermission !== initialState.contractEditPermission
      || nextState.inheritPageAccess !== initialState.inheritPageAccess
      || nextState.pageAccess !== initialState.pageAccess;
    saveBtn.disabled = !dirty;
    statusEl.textContent = dirty ? 'Alteracoes pendentes' : 'Sem alteracoes';
    statusEl.classList.toggle('is-error', false);
  }

  phonesInput.addEventListener('input', markDirty);
  permissionSelect.addEventListener('change', markDirty);
  editPermissionSelect.addEventListener('change', markDirty);
  contractPermissionSelect.addEventListener('change', markDirty);
  contractEditPermissionSelect.addEventListener('change', markDirty);
  pageAccessBtn.addEventListener('click', () => {
    openPageAccessModal({
      title: `Acesso a paginas - ${formatName(user)}`,
      inheritEnabled: true,
      inheritChecked: pageAccessInherit,
      selectedAccess: pageAccessInherit ? getTeamPolicyByTeam(teamSelect.value).pageAccess : pageAccessSelected,
      onSave: ({ inherit, pageAccess }) => {
        pageAccessInherit = inherit;
        pageAccessSelected = normalizePageAccessList(pageAccess);
        updatePageAccessSummaryText();
        markDirty();
        if (!saveBtn.disabled) {
          saveBtn.click();
        }
      },
    });
  });

  teamSelect.addEventListener('change', () => {
    updatePageAccessSummaryText();
    markDirty();
  });
  passwordInput.addEventListener('input', () => {
    resetBtn.disabled = !passwordInput.value.trim();
  });

  saveBtn.addEventListener('click', async () => {
    if (!dirty) return;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Salvando...';
    setStatus(statusEl, 'Salvando');
    try {
      const updated = await apiService.user(`/admin/${user._id}`, {
        method: 'PUT',
        body: {
          phones: normalizePhoneList(phonesInput.value),
          team: teamSelect.value,
          permission: permissionSelect.value,
          editPermission: editPermissionSelect.value,
          contractPermission: contractPermissionSelect.value,
          contractEditPermission: contractEditPermissionSelect.value,
          pageAccess: pageAccessInherit ? INHERIT_VALUE : pageAccessSelected,
        },
      });
      user.team = updated.team;
      user.permission = updated.permission;
      user.editPermission = updated.editPermission;
      user.contractPermission = updated.contractPermission;
      user.contractEditPermission = updated.contractEditPermission;
      user.permissionOverride = updated.permissionOverride;
      user.editPermissionOverride = updated.editPermissionOverride;
      user.contractPermissionOverride = updated.contractPermissionOverride;
      user.contractEditPermissionOverride = updated.contractEditPermissionOverride;
      user.phones = normalizePhoneList(updated.phones);
      phonesInput.value = formatPhones(user.phones);
      user.pageAccess = updated.pageAccess;
      user.pageAccessOverride = updated.pageAccessOverride;
      pageAccessInherit = !Array.isArray(updated.pageAccessOverride);
      pageAccessSelected = normalizePageAccessList(pageAccessInherit ? updated.pageAccess : updated.pageAccessOverride);
      initialState.phones = formatPhones(user.phones);
      initialState.team = teamSelect.value;
      initialState.permission = permissionSelect.value;
      initialState.editPermission = editPermissionSelect.value;
      initialState.contractPermission = contractPermissionSelect.value;
      initialState.contractEditPermission = contractEditPermissionSelect.value;
      initialState.inheritPageAccess = pageAccessInherit;
      initialState.pageAccess = JSON.stringify(pageAccessSelected);
      dirty = false;
      saveBtn.textContent = 'Salvar';
      setStatus(statusEl, 'Salvo');
      updatePageAccessSummaryText();
      if (authService.getUserId() === user._id) {
        authService.setUserMeta({
          role: updated.role,
          team: updated.team,
          permission: updated.permission,
          editPermission: updated.editPermission,
          contractPermission: updated.contractPermission,
          contractEditPermission: updated.contractEditPermission,
          pageAccess: updated.pageAccess,
        });
      }
    } catch (error) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Salvar';
      setStatus(statusEl, 'Erro ao salvar', true);
      console.error('[admin] Falha ao atualizar usuario', error);
    }
  });

  resetBtn.addEventListener('click', async () => {
    const nextPassword = passwordInput.value.trim();
    if (!nextPassword) return;
    resetBtn.disabled = true;
    resetBtn.textContent = 'Salvando...';
    setStatus(statusEl, 'Atualizando senha');
    try {
      await apiService.user(`/admin/${user._id}/password`, {
        method: 'PUT',
        body: { password: nextPassword },
      });
      passwordInput.value = '';
      resetBtn.textContent = 'Definir senha';
      setStatus(statusEl, 'Senha atualizada');
    } catch (error) {
      resetBtn.disabled = false;
      resetBtn.textContent = 'Definir senha';
      setStatus(statusEl, 'Erro ao atualizar senha', true);
      console.error('[admin] Falha ao atualizar senha', error);
    }
  });

  deleteBtn.addEventListener('click', async () => {
    if (deleteBtn.disabled) return;
    const confirmed = window.confirm(`Excluir usuario ${formatName(user)}?`);
    if (!confirmed) return;
    deleteBtn.disabled = true;
    setStatus(statusEl, 'Excluindo usuario');
    try {
      await apiService.user(`/admin/${user._id}`, { method: 'DELETE' });
      allUsers = allUsers.filter((item) => item._id !== user._id);
      applyFilters();
    } catch (error) {
      deleteBtn.disabled = false;
      setStatus(statusEl, 'Erro ao excluir usuario', true);
      console.error('[admin] Falha ao excluir usuario', error);
    }
  });

  tr.append(
    nameTd,
    emailTd,
    phonesTd,
    teamTd,
    permissionTd,
    editPermissionTd,
    contractPermissionTd,
    contractEditPermissionTd,
    pageAccessTd,
    passwordTd,
    actionsTd,
    statusTd
  );
  return tr;
}

function renderUsers(list) {
  if (!elements.tableBody) return;
  if (!list.length) {
    elements.tableBody.innerHTML = '<tr><td colspan="12" class="muted">Nenhum usuario encontrado.</td></tr>';
    setCounts(0);
    return;
  }
  const fragment = document.createDocumentFragment();
  list.forEach((user) => fragment.appendChild(renderRow(user)));
  elements.tableBody.innerHTML = '';
  elements.tableBody.appendChild(fragment);
  setCounts(list.length);
}

function applyFilters() {
  const term = (elements.search?.value || '').trim().toLowerCase();
  let filtered = allUsers.slice();
  if (term) {
    filtered = filtered.filter((user) => {
      const haystack = [user.firstName, user.lastName, user.email]
        .map((value) => (value ? String(value).toLowerCase() : ''));
      return haystack.some((value) => value.includes(term));
    });
  }
  renderUsers(filtered);
}

async function ensureAdminAccess() {
  const userId = authService.getUserId();
  if (!userId) return false;
  try {
    const user = await apiService.user(`/info/${userId}`, { method: 'GET' });
    authService.setUserMeta({
      role: user.role,
      team: user.team,
      permission: user.permission,
      editPermission: user.editPermission,
      contractPermission: user.contractPermission,
      contractEditPermission: user.contractEditPermission,
      pageAccess: user.pageAccess,
    });
    return authService.isAdmin();
  } catch (error) {
    console.error('[admin] Falha ao validar usuario', error);
    return false;
  }
}

async function loadUsers() {
  if (!elements.tableBody) return;
  elements.tableBody.innerHTML = '<tr><td colspan="12" class="muted">Carregando usuarios...</td></tr>';
  try {
    const users = await apiService.user('/info', { method: 'GET' });
    allUsers = Array.isArray(users) ? users : [];
    applyFilters();
  } catch (error) {
    console.error('[admin] Falha ao carregar usuarios', error);
    elements.tableBody.innerHTML = '<tr><td colspan="12" class="muted">Erro ao carregar usuarios.</td></tr>';
    setCounts(0);
  }
}

function renderActivityReport(report = {}) {
  const pages = Array.isArray(report?.pages) ? report.pages : [];
  const totals = report?.totals || {};

  if (elements.activityReportUsersCount) {
    elements.activityReportUsersCount.textContent = String(Number(totals.usersWithActivity) || 0);
  }
  if (elements.activityReportPagesCount) {
    elements.activityReportPagesCount.textContent = String(Number(totals.pagesTracked) || pages.length || 0);
  }
  if (elements.activityReportTotalOpen) {
    elements.activityReportTotalOpen.textContent = formatDurationFromMs(totals.totalPageOpenMs);
  }
  if (elements.activityReportTotalActive) {
    elements.activityReportTotalActive.textContent = formatDurationFromMs(totals.totalMouseActiveMs);
  }
  if (elements.activityReportGeneratedAt) {
    elements.activityReportGeneratedAt.textContent = formatReportDateTime(report?.generatedAt);
  }

  if (!elements.activityReportTableBody) return;
  if (!pages.length) {
    elements.activityReportTableBody.innerHTML = '<tr><td colspan="4" class="muted">Nenhuma atividade registrada ainda.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  pages.forEach((page) => {
    const tr = document.createElement('tr');

    const pageTd = document.createElement('td');
    pageTd.textContent = resolveActivityPageLabel(page);

    const usersTd = document.createElement('td');
    usersTd.textContent = String(Number(page.users) || 0);

    const openTd = document.createElement('td');
    openTd.textContent = formatDurationFromMs(page.totalPageOpenMs);

    const activeTd = document.createElement('td');
    activeTd.textContent = formatDurationFromMs(page.totalMouseActiveMs);

    tr.append(pageTd, usersTd, openTd, activeTd);
    fragment.appendChild(tr);
  });

  elements.activityReportTableBody.innerHTML = '';
  elements.activityReportTableBody.appendChild(fragment);
}

async function loadActivityReport() {
  if (elements.activityReportTableBody) {
    elements.activityReportTableBody.innerHTML = '<tr><td colspan="4" class="muted">Carregando relatorio...</td></tr>';
  }
  if (elements.activityReportRefreshBtn) {
    elements.activityReportRefreshBtn.disabled = true;
  }
  setActivityReportStatus('Carregando relatorio...');

  try {
    const report = await userActivityService.getAdminActivityReport();
    latestActivityReport = report || null;
    renderActivityReport(latestActivityReport || {});
    populateActivityChartUserSelect(latestActivityReport || {});
    if (isActivityChartsModalOpen()) {
      renderActivityCharts();
      setActivityChartsStatus('');
    }
    setActivityReportStatus('');
    return latestActivityReport;
  } catch (error) {
    latestActivityReport = null;
    console.error('[admin] Falha ao carregar relatorio de atividade', error);
    if (elements.activityReportTableBody) {
      elements.activityReportTableBody.innerHTML = '<tr><td colspan="4" class="muted">Erro ao carregar relatorio.</td></tr>';
    }
    setActivityReportStatus(error.message || 'Erro ao carregar relatorio.', true);
    if (isActivityChartsModalOpen()) {
      if (elements.activityChartPanel) {
        elements.activityChartPanel.innerHTML = '<div class="muted">Erro ao carregar dados para os graficos.</div>';
      }
      if (elements.activityChartsGeneratedAt) {
        elements.activityChartsGeneratedAt.textContent = '-';
      }
      setActivityChartsStatus(error.message || 'Erro ao carregar graficos.', true);
    }
    return null;
  } finally {
    if (elements.activityReportRefreshBtn) {
      elements.activityReportRefreshBtn.disabled = false;
    }
  }
}

function isActivityChartsModalOpen() {
  return Boolean(elements.activityChartsModal?.classList.contains('is-open'));
}

function getActivityChartUserOptions(report = {}) {
  const rows = Array.isArray(report?.userRows) ? report.userRows : [];
  const byUser = new Map();

  rows.forEach((row) => {
    const userId = String(row?.userId || '').trim();
    if (!userId) return;
    const userName = String(row?.userName || '').trim();
    const userEmail = String(row?.userEmail || '').trim();
    if (!byUser.has(userId)) {
      byUser.set(userId, {
        userId,
        userName,
        userEmail,
      });
    }
  });

  return Array.from(byUser.values()).sort((a, b) => {
    const labelA = String(a.userName || a.userEmail || a.userId);
    const labelB = String(b.userName || b.userEmail || b.userId);
    return labelA.localeCompare(labelB, 'pt-BR');
  });
}

function populateActivityChartUserSelect(report = {}) {
  if (!elements.activityChartUserSelect) return;
  const previousValue = String(elements.activityChartUserSelect.value || '').trim();
  const users = getActivityChartUserOptions(report);

  elements.activityChartUserSelect.innerHTML = '';

  const allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = 'Todos os usuarios';
  elements.activityChartUserSelect.appendChild(allOption);

  users.forEach((user) => {
    const option = document.createElement('option');
    option.value = user.userId;
    option.textContent = user.userEmail
      ? `${user.userName || user.userId} (${user.userEmail})`
      : (user.userName || user.userId);
    elements.activityChartUserSelect.appendChild(option);
  });

  const hasPrevious = users.some((user) => user.userId === previousValue);
  elements.activityChartUserSelect.value = hasPrevious ? previousValue : '';
}

function buildActivityChartRows(report = {}, userId = '') {
  const selectedUserId = String(userId || '').trim();
  const hasUserFilter = Boolean(selectedUserId);

  if (!hasUserFilter) {
    const pages = Array.isArray(report?.pages) ? report.pages : [];
    return pages
      .map((page) => ({
        pageKey: String(page?.pageKey || '').trim(),
        pageLabel: String(page?.pageLabel || '').trim(),
        openMs: Number(page?.totalPageOpenMs) || 0,
        mouseMs: Number(page?.totalMouseActiveMs) || 0,
      }))
      .filter((row) => row.pageKey && (row.openMs > 0 || row.mouseMs > 0))
      .sort((a, b) => {
        if (b.openMs !== a.openMs) return b.openMs - a.openMs;
        return b.mouseMs - a.mouseMs;
      });
  }

  const rows = Array.isArray(report?.userRows) ? report.userRows : [];
  const grouped = new Map();

  rows.forEach((row) => {
    if (String(row?.userId || '').trim() !== selectedUserId) return;
    const pageKey = String(row?.pageKey || '').trim();
    if (!pageKey) return;

    const pageLabel = String(row?.pageLabel || '').trim();
    const openMs = Number(row?.pageOpenMs) || 0;
    const mouseMs = Number(row?.mouseActiveMs) || 0;
    if (openMs <= 0 && mouseMs <= 0) return;

    if (!grouped.has(pageKey)) {
      grouped.set(pageKey, {
        pageKey,
        pageLabel,
        openMs: 0,
        mouseMs: 0,
      });
    }

    const aggregate = grouped.get(pageKey);
    aggregate.openMs += openMs;
    aggregate.mouseMs += mouseMs;
    if (!aggregate.pageLabel && pageLabel) {
      aggregate.pageLabel = pageLabel;
    }
  });

  return Array.from(grouped.values()).sort((a, b) => {
    if (b.openMs !== a.openMs) return b.openMs - a.openMs;
    return b.mouseMs - a.mouseMs;
  });
}

function buildActivityUserRankingRows(report = {}) {
  const rows = Array.isArray(report?.userRows) ? report.userRows : [];
  const grouped = new Map();

  rows.forEach((row) => {
    const userId = String(row?.userId || '').trim();
    const userName = String(row?.userName || '').trim();
    const userEmail = String(row?.userEmail || '').trim();
    const openMs = Number(row?.pageOpenMs) || 0;
    const mouseMs = Number(row?.mouseActiveMs) || 0;
    if (openMs <= 0 && mouseMs <= 0) return;

    const key = userId || userEmail || userName;
    if (!key) return;

    if (!grouped.has(key)) {
      grouped.set(key, {
        userId,
        userName,
        userEmail,
        openMs: 0,
        mouseMs: 0,
      });
    }

    const aggregate = grouped.get(key);
    aggregate.openMs += openMs;
    aggregate.mouseMs += mouseMs;
    if (!aggregate.userId && userId) aggregate.userId = userId;
    if (!aggregate.userName && userName) aggregate.userName = userName;
    if (!aggregate.userEmail && userEmail) aggregate.userEmail = userEmail;
  });

  return Array.from(grouped.values()).sort((a, b) => {
    if (b.openMs !== a.openMs) return b.openMs - a.openMs;
    if (b.mouseMs !== a.mouseMs) return b.mouseMs - a.mouseMs;
    const labelA = String(a.userName || a.userEmail || a.userId);
    const labelB = String(b.userName || b.userEmail || b.userId);
    return labelA.localeCompare(labelB, 'pt-BR');
  });
}

function resolveActivityChartUserLabel(row) {
  const userName = String(row?.userName || '').trim();
  const userEmail = String(row?.userEmail || '').trim();
  const userId = String(row?.userId || '').trim();
  if (userEmail && userName && userName.toLowerCase() !== userEmail.toLowerCase()) {
    return `${userName} (${userEmail})`;
  }
  return userName || userEmail || userId || 'Usuario';
}

function syncActivityChartViewControls() {
  const view = String(elements.activityChartViewSelect?.value || 'page_open');
  const isUserRanking = view === 'user_ranking';
  const userSelect = elements.activityChartUserSelect;
  if (!userSelect) return;

  if (isUserRanking) {
    userSelect.value = '';
  }
  userSelect.disabled = isUserRanking;

  const userLabel = userSelect.closest('label');
  if (userLabel) {
    userLabel.title = isUserRanking
      ? 'Filtro de usuario indisponivel para ranking por usuario.'
      : '';
  }
}

function createActivityChartTrack(value, maxValue, variantClass) {
  const track = document.createElement('div');
  track.className = 'activity-chart-track';

  const fill = document.createElement('div');
  fill.className = `activity-chart-fill ${variantClass}`;

  const safeValue = Math.max(0, Number(value) || 0);
  const safeMax = Math.max(1, Number(maxValue) || 0);
  if (safeValue <= 0) {
    fill.style.width = '0';
    fill.style.minWidth = '0';
  } else {
    const widthPercent = Math.min(100, (safeValue / safeMax) * 100);
    fill.style.width = `${widthPercent.toFixed(1)}%`;
  }

  track.appendChild(fill);
  return track;
}

function appendActivityChartMetric(container, label, value, maxValue, variantClass) {
  const metricHeader = document.createElement('div');
  metricHeader.className = 'activity-chart-row__header';

  const metricLabel = document.createElement('span');
  metricLabel.textContent = label;

  const metricValue = document.createElement('span');
  metricValue.textContent = formatDurationFromMs(value);

  metricHeader.append(metricLabel, metricValue);
  container.appendChild(metricHeader);
  container.appendChild(createActivityChartTrack(value, maxValue, variantClass));
}

function renderActivityCharts() {
  if (!elements.activityChartPanel) return;
  syncActivityChartViewControls();

  if (!latestActivityReport) {
    elements.activityChartPanel.innerHTML = '<div class="muted">Carregue o relatorio para visualizar os graficos.</div>';
    if (elements.activityChartsGeneratedAt) {
      elements.activityChartsGeneratedAt.textContent = '-';
    }
    return;
  }

  if (elements.activityChartsGeneratedAt) {
    elements.activityChartsGeneratedAt.textContent = formatReportDateTime(latestActivityReport.generatedAt);
  }

  const view = String(elements.activityChartViewSelect?.value || 'page_open');
  const selectedUserId = String(elements.activityChartUserSelect?.value || '').trim();
  const chartRows = view === 'user_ranking'
    ? buildActivityUserRankingRows(latestActivityReport)
    : buildActivityChartRows(latestActivityReport, selectedUserId);
  if (!chartRows.length) {
    elements.activityChartPanel.innerHTML = '<div class="muted">Nao ha dados para os filtros selecionados.</div>';
    return;
  }

  const maxOpenMs = chartRows.reduce((max, row) => Math.max(max, Number(row.openMs) || 0), 0);
  const maxMouseMs = chartRows.reduce((max, row) => Math.max(max, Number(row.mouseMs) || 0), 0);
  const compareMax = Math.max(1, maxOpenMs, maxMouseMs);
  const fragment = document.createDocumentFragment();

  chartRows.forEach((row) => {
    const card = document.createElement('div');
    card.className = 'activity-chart-row';

    const rowHeader = document.createElement('div');
    rowHeader.className = 'activity-chart-row__header';

    const title = document.createElement('strong');
    if (view === 'user_ranking') {
      title.textContent = resolveActivityChartUserLabel(row);
    } else {
      title.textContent = resolveActivityPageLabel({
        pageKey: row.pageKey,
        pageLabel: row.pageLabel,
      });
    }

    const summary = document.createElement('span');
    if (view === 'open_vs_mouse') {
      summary.textContent = `${formatDurationFromMs(row.openMs)} / ${formatDurationFromMs(row.mouseMs)}`;
    } else {
      summary.textContent = formatDurationFromMs(row.openMs);
    }

    rowHeader.append(title, summary);
    card.appendChild(rowHeader);

    if (view === 'open_vs_mouse') {
      appendActivityChartMetric(card, 'Tela aberta', row.openMs, compareMax, 'open');
      appendActivityChartMetric(card, 'Mouse ativo', row.mouseMs, compareMax, 'mouse');
    } else {
      card.appendChild(createActivityChartTrack(row.openMs, maxOpenMs, 'open'));
    }

    fragment.appendChild(card);
  });

  elements.activityChartPanel.innerHTML = '';
  elements.activityChartPanel.appendChild(fragment);
}

async function refreshActivityChartsData() {
  if (elements.activityChartsRefreshBtn) {
    elements.activityChartsRefreshBtn.disabled = true;
  }
  setActivityChartsStatus('Carregando dados...');

  try {
    const report = await loadActivityReport();
    if (!report) return;
    renderActivityCharts();
    setActivityChartsStatus('');
  } finally {
    if (elements.activityChartsRefreshBtn) {
      elements.activityChartsRefreshBtn.disabled = false;
    }
  }
}

function renderActivityLog(payload = {}) {
  const rows = Array.isArray(payload?.groupedByUserPage) ? payload.groupedByUserPage : [];

  if (elements.activityLogGeneratedAt) {
    elements.activityLogGeneratedAt.textContent = formatReportDateTime(payload?.generatedAt);
  }

  if (!elements.activityLogTableBody) return;
  if (!rows.length) {
    elements.activityLogTableBody.innerHTML = '<tr><td colspan="8" class="muted">Nenhum log encontrado.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  rows.forEach((row) => {
    const tr = document.createElement('tr');

    const userTd = document.createElement('td');
    userTd.textContent = row.userName || 'Usuario';

    const emailTd = document.createElement('td');
    emailTd.textContent = row.userEmail || '-';

    const pageTd = document.createElement('td');
    pageTd.textContent = resolveActivityPageLabel(row);

    const businessTitleTd = document.createElement('td');
    businessTitleTd.textContent = String(row.businessTitle || '-');

    const eventsTd = document.createElement('td');
    eventsTd.textContent = String(Number(row.events) || 0);

    const openTd = document.createElement('td');
    openTd.textContent = formatDurationFromMs(row.totalPageOpenMs);

    const activeTd = document.createElement('td');
    activeTd.textContent = formatDurationFromMs(row.totalMouseActiveMs);

    const lastTd = document.createElement('td');
    lastTd.textContent = formatReportDateTime(row.lastLoggedAt);

    tr.append(userTd, emailTd, pageTd, businessTitleTd, eventsTd, openTd, activeTd, lastTd);
    fragment.appendChild(tr);
  });

  elements.activityLogTableBody.innerHTML = '';
  elements.activityLogTableBody.appendChild(fragment);
}

async function loadActivityLog() {
  if (elements.activityLogTableBody) {
    elements.activityLogTableBody.innerHTML = '<tr><td colspan="8" class="muted">Carregando logs...</td></tr>';
  }
  if (elements.activityLogRefreshBtn) {
    elements.activityLogRefreshBtn.disabled = true;
  }
  setActivityLogStatus('Carregando logs...');

  try {
    const response = await userActivityService.getAdminActivityLog(1000);
    renderActivityLog(response || {});
    const groupedRows = Number(response?.totals?.groupedRows) || 0;
    setActivityLogStatus(groupedRows ? `Logs carregados: ${groupedRows} linhas.` : 'Sem logs para exibir.');
  } catch (error) {
    console.error('[admin] Falha ao carregar log de atividade', error);
    if (elements.activityLogTableBody) {
      elements.activityLogTableBody.innerHTML = '<tr><td colspan="8" class="muted">Erro ao carregar logs.</td></tr>';
    }
    setActivityLogStatus(error.message || 'Erro ao carregar logs.', true);
  } finally {
    if (elements.activityLogRefreshBtn) {
      elements.activityLogRefreshBtn.disabled = false;
    }
  }
}

function renderTeamPolicies() {
  if (!elements.teamPolicyTableBody) return;

  const baseList = TEAM_OPTIONS.map((team) => getTeamPolicyByTeam(team));
  if (!baseList.length) {
    elements.teamPolicyTableBody.innerHTML = '<tr><td colspan="8" class="muted">Nenhuma equipe encontrada.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  baseList.forEach((policy) => {
    const tr = document.createElement('tr');

    const teamTd = document.createElement('td');
    teamTd.textContent = policy.team;

    const permissionTd = document.createElement('td');
    const permissionSelect = createSelect(TEAM_POLICY_PERMISSION_OPTIONS, policy.permission);
    permissionTd.appendChild(permissionSelect);

    const editPermissionTd = document.createElement('td');
    const editPermissionSelect = createSelect(TEAM_POLICY_PERMISSION_OPTIONS, policy.editPermission);
    editPermissionTd.appendChild(editPermissionSelect);

    const contractPermissionTd = document.createElement('td');
    const contractPermissionSelect = createSelect(TEAM_POLICY_CONTRACT_PERMISSION_OPTIONS, policy.contractPermission);
    contractPermissionTd.appendChild(contractPermissionSelect);

    const contractEditPermissionTd = document.createElement('td');
    const contractEditPermissionSelect = createSelect(TEAM_POLICY_CONTRACT_PERMISSION_OPTIONS, policy.contractEditPermission);
    contractEditPermissionTd.appendChild(contractEditPermissionSelect);

    let selectedPageAccess = normalizePageAccessList(policy.pageAccess);

    const pageAccessTd = document.createElement('td');
    const pageWrap = document.createElement('div');
    pageWrap.className = 'access-summary';
    const pageSummary = document.createElement('span');
    pageSummary.className = 'access-summary__text';
    pageSummary.textContent = formatPageAccessSummary(selectedPageAccess);
    const editPageBtn = document.createElement('button');
    editPageBtn.type = 'button';
    editPageBtn.className = 'btn sm';
    editPageBtn.textContent = 'Editar paginas';
    pageWrap.append(pageSummary, editPageBtn);
    pageAccessTd.appendChild(pageWrap);

    const actionsTd = document.createElement('td');
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn sm primary';
    saveBtn.textContent = 'Salvar';
    saveBtn.disabled = true;
    actionsTd.appendChild(saveBtn);

    const statusTd = document.createElement('td');
    const statusEl = document.createElement('span');
    statusEl.className = 'admin-status';
    statusEl.textContent = 'Sem alteracoes';
    statusTd.appendChild(statusEl);

    const initialState = {
      permission: permissionSelect.value,
      editPermission: editPermissionSelect.value,
      contractPermission: contractPermissionSelect.value,
      contractEditPermission: contractEditPermissionSelect.value,
      pageAccess: JSON.stringify(selectedPageAccess),
    };
    let dirty = false;

    function markDirty() {
      const nextState = {
        permission: permissionSelect.value,
        editPermission: editPermissionSelect.value,
        contractPermission: contractPermissionSelect.value,
        contractEditPermission: contractEditPermissionSelect.value,
        pageAccess: JSON.stringify(selectedPageAccess),
      };
      dirty = nextState.permission !== initialState.permission
        || nextState.editPermission !== initialState.editPermission
        || nextState.contractPermission !== initialState.contractPermission
        || nextState.contractEditPermission !== initialState.contractEditPermission
        || nextState.pageAccess !== initialState.pageAccess;
      saveBtn.disabled = !dirty;
      setStatus(statusEl, dirty ? 'Alteracoes pendentes' : 'Sem alteracoes');
    }

    permissionSelect.addEventListener('change', markDirty);
    editPermissionSelect.addEventListener('change', markDirty);
    contractPermissionSelect.addEventListener('change', markDirty);
    contractEditPermissionSelect.addEventListener('change', markDirty);
    editPageBtn.addEventListener('click', () => {
      openPageAccessModal({
        title: `Acesso a paginas - equipe ${policy.team}`,
        inheritEnabled: false,
        selectedAccess: selectedPageAccess,
        onSave: ({ pageAccess }) => {
          selectedPageAccess = normalizePageAccessList(pageAccess);
          pageSummary.textContent = formatPageAccessSummary(selectedPageAccess);
          markDirty();
          if (!saveBtn.disabled) {
            saveBtn.click();
          }
        },
      });
    });

    saveBtn.addEventListener('click', async () => {
      if (!dirty) return;
      saveBtn.disabled = true;
      saveBtn.textContent = 'Salvando...';
      setStatus(statusEl, 'Salvando');
      try {
        const updated = await apiService.user(`/admin/team-policies/${encodeURIComponent(policy.team)}`, {
          method: 'PUT',
          body: {
            permission: permissionSelect.value,
            editPermission: editPermissionSelect.value,
            contractPermission: contractPermissionSelect.value,
            contractEditPermission: contractEditPermissionSelect.value,
            pageAccess: selectedPageAccess,
          },
        });
        const index = teamPolicies.findIndex((item) => item.team === policy.team);
        if (index >= 0) {
          teamPolicies[index] = {
            team: policy.team,
            permission: updated.permission,
            editPermission: updated.editPermission,
            contractPermission: updated.contractPermission,
            contractEditPermission: updated.contractEditPermission,
            pageAccess: normalizePageAccessList(updated.pageAccess),
          };
        } else {
          teamPolicies.push({
            team: policy.team,
            permission: updated.permission,
            editPermission: updated.editPermission,
            contractPermission: updated.contractPermission,
            contractEditPermission: updated.contractEditPermission,
            pageAccess: normalizePageAccessList(updated.pageAccess),
          });
        }
        selectedPageAccess = normalizePageAccessList(updated.pageAccess);
        permissionSelect.value = updated.permission;
        editPermissionSelect.value = updated.editPermission;
        contractPermissionSelect.value = updated.contractPermission;
        contractEditPermissionSelect.value = updated.contractEditPermission;
        pageSummary.textContent = formatPageAccessSummary(selectedPageAccess);
        initialState.permission = permissionSelect.value;
        initialState.editPermission = editPermissionSelect.value;
        initialState.contractPermission = contractPermissionSelect.value;
        initialState.contractEditPermission = contractEditPermissionSelect.value;
        initialState.pageAccess = JSON.stringify(selectedPageAccess);
        dirty = false;
        saveBtn.textContent = 'Salvar';
        setStatus(statusEl, 'Salvo');
        setStatus(elements.teamPolicyStatus, `Permissoes da equipe ${policy.team} salvas.`);
        applyFilters();
      } catch (error) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Salvar';
        setStatus(statusEl, 'Erro ao salvar', true);
        setStatus(elements.teamPolicyStatus, error.message || 'Erro ao salvar permissao de equipe.', true);
        console.error('[admin] Falha ao salvar permissao de equipe', error);
      }
    });

    tr.append(teamTd, permissionTd, editPermissionTd, contractPermissionTd, contractEditPermissionTd, pageAccessTd, actionsTd, statusTd);
    fragment.appendChild(tr);
  });

  elements.teamPolicyTableBody.innerHTML = '';
  elements.teamPolicyTableBody.appendChild(fragment);
}

async function loadTeamPolicies() {
  if (elements.teamPolicyTableBody) {
    elements.teamPolicyTableBody.innerHTML = '<tr><td colspan="8" class="muted">Carregando permissoes de equipe...</td></tr>';
  }
  try {
    const response = await apiService.user('/admin/team-policies', { method: 'GET' });
    teamPolicies = Array.isArray(response) ? response.map((item) => ({
      team: item.team,
      permission: item.permission,
      editPermission: item.editPermission,
      contractPermission: item.contractPermission,
      contractEditPermission: item.contractEditPermission,
      pageAccess: normalizePageAccessList(item.pageAccess),
    })) : [];
    renderTeamPolicies();
    if (allUsers.length) applyFilters();
    setStatus(elements.teamPolicyStatus, '');
  } catch (error) {
    teamPolicies = [];
    renderTeamPolicies();
    setStatus(elements.teamPolicyStatus, error.message || 'Erro ao carregar permissoes de equipe.', true);
    console.error('[admin] Falha ao carregar permissoes de equipe', error);
  }
}

function setupGreeting() {
  const name = authService.getUsername();
  if (elements.greeting && name) {
    elements.greeting.textContent = name;
  }
}

function setupFilters() {
  elements.search?.addEventListener('input', applyFilters);
}

function setupActivityReport() {
  elements.activityReportRefreshBtn?.addEventListener('click', () => {
    void loadActivityReport();
  });
}

function closeActivityLogModal() {
  if (!elements.activityLogModal) return;
  elements.activityLogModal.classList.remove('is-open');
  elements.activityLogModal.setAttribute('aria-hidden', 'true');
}

function openActivityLogModal() {
  if (!elements.activityLogModal) return;
  elements.activityLogModal.classList.add('is-open');
  elements.activityLogModal.setAttribute('aria-hidden', 'false');
  void loadActivityLog();
}

function setupActivityLogModal() {
  elements.openActivityLogModalBtn?.addEventListener('click', openActivityLogModal);
  elements.activityLogModalCloseBtn?.addEventListener('click', closeActivityLogModal);
  elements.activityLogRefreshBtn?.addEventListener('click', () => {
    void loadActivityLog();
  });
  elements.activityLogModal?.addEventListener('click', (event) => {
    if (event.target === elements.activityLogModal) {
      closeActivityLogModal();
    }
  });
}

function closeActivityChartsModal() {
  if (!elements.activityChartsModal) return;
  elements.activityChartsModal.classList.remove('is-open');
  elements.activityChartsModal.setAttribute('aria-hidden', 'true');
}

function openActivityChartsModal() {
  if (!elements.activityChartsModal) return;
  elements.activityChartsModal.classList.add('is-open');
  elements.activityChartsModal.setAttribute('aria-hidden', 'false');
  setActivityChartsStatus('');

  if (!latestActivityReport) {
    if (elements.activityChartPanel) {
      elements.activityChartPanel.innerHTML = '<div class="muted">Carregando dados...</div>';
    }
    void refreshActivityChartsData();
    return;
  }

  populateActivityChartUserSelect(latestActivityReport);
  syncActivityChartViewControls();
  renderActivityCharts();
}

function setupActivityChartsModal() {
  elements.openActivityChartsModalBtn?.addEventListener('click', openActivityChartsModal);
  elements.activityChartsModalCloseBtn?.addEventListener('click', closeActivityChartsModal);
  elements.activityChartsRefreshBtn?.addEventListener('click', () => {
    void refreshActivityChartsData();
  });
  elements.activityChartViewSelect?.addEventListener('change', () => {
    syncActivityChartViewControls();
    renderActivityCharts();
  });
  elements.activityChartUserSelect?.addEventListener('change', renderActivityCharts);
  elements.activityChartsModal?.addEventListener('click', (event) => {
    if (event.target === elements.activityChartsModal) {
      closeActivityChartsModal();
    }
  });
}

function getCheckedPageAccess(inputs) {
  if (!Array.isArray(inputs)) return [];
  return normalizePageAccessList(
    inputs
      .filter((input) => input?.checked)
      .map((input) => input.value)
  );
}

function syncCreatePageAccessState() {
  const inherit = Boolean(elements.newInheritPageAccess?.checked);
  if (!Array.isArray(elements.newPageAccessChecks)) return;
  elements.newPageAccessChecks.forEach((check) => {
    check.disabled = inherit;
    if (inherit) check.checked = false;
  });
}

function closeCreateUserModal() {
  if (!elements.createUserModal) return;
  elements.createUserModal.classList.remove('is-open');
  elements.createUserModal.setAttribute('aria-hidden', 'true');
}

function openCreateUserModal() {
  if (!elements.createUserModal) return;
  resetCreateForm();
  setStatus(elements.createStatus, '');
  elements.createUserModal.classList.add('is-open');
  elements.createUserModal.setAttribute('aria-hidden', 'false');
  elements.newFirstName?.focus();
}

function setupCreateUserModal() {
  if (!elements.createUserModal) return;
  elements.openCreateUserModalBtn?.addEventListener('click', openCreateUserModal);
  elements.createUserModalCloseBtn?.addEventListener('click', closeCreateUserModal);
  elements.createUserModalCancelBtn?.addEventListener('click', closeCreateUserModal);
  elements.createUserModal.addEventListener('click', (event) => {
    if (event.target === elements.createUserModal) {
      closeCreateUserModal();
    }
  });
}

function resetCreateForm() {
  if (!elements.createForm) return;
  elements.createForm.reset();
  if (elements.newTeam) elements.newTeam.value = TEAM_OPTIONS[0];
  if (elements.newPermission) elements.newPermission.value = INHERIT_VALUE;
  if (elements.newEditPermission) elements.newEditPermission.value = INHERIT_VALUE;
  if (elements.newContractPermission) elements.newContractPermission.value = INHERIT_VALUE;
  if (elements.newContractEditPermission) elements.newContractEditPermission.value = INHERIT_VALUE;
  if (elements.newInheritPageAccess) elements.newInheritPageAccess.checked = true;
  syncCreatePageAccessState();
}

function setupCreateForm() {
  if (!elements.createForm || !elements.createButton) return;
  resetCreateForm();
  elements.newInheritPageAccess?.addEventListener('change', syncCreatePageAccessState);

  elements.createForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const inheritPageAccess = Boolean(elements.newInheritPageAccess?.checked);
    const payload = {
      firstName: elements.newFirstName?.value.trim(),
      lastName: elements.newLastName?.value.trim(),
      email: elements.newEmail?.value.trim(),
      phones: normalizePhoneList(elements.newPhones?.value),
      password: elements.newPassword?.value,
      team: elements.newTeam?.value,
      permission: elements.newPermission?.value,
      editPermission: elements.newEditPermission?.value,
      contractPermission: elements.newContractPermission?.value,
      contractEditPermission: elements.newContractEditPermission?.value,
      pageAccess: inheritPageAccess ? INHERIT_VALUE : getCheckedPageAccess(elements.newPageAccessChecks),
    };
    if (!payload.firstName || !payload.lastName || !payload.email || !payload.password) {
      setStatus(elements.createStatus, 'Preencha nome, sobrenome, e-mail e senha.', true);
      return;
    }
    elements.createButton.disabled = true;
    setStatus(elements.createStatus, 'Criando usuario...');
    try {
      const created = await apiService.user('/admin', {
        method: 'POST',
        body: payload,
      });
      allUsers = [created, ...allUsers];
      applyFilters();
      resetCreateForm();
      setStatus(elements.createStatus, 'Usuario criado com sucesso.');
      closeCreateUserModal();
    } catch (error) {
      setStatus(elements.createStatus, error.message || 'Erro ao criar usuario.', true);
      console.error('[admin] Falha ao criar usuario', error);
    } finally {
      elements.createButton.disabled = false;
    }
  });
}

function normalizeCatalogDraft(raw) {
  return {
    salaries: (raw?.salaries && typeof raw.salaries === 'object' && !Array.isArray(raw.salaries))
      ? deepClone(raw.salaries)
      : {},
    otherCosts: (raw?.otherCosts && typeof raw.otherCosts === 'object' && !Array.isArray(raw.otherCosts))
      ? deepClone(raw.otherCosts)
      : {},
    kits: Array.isArray(raw?.kits) ? deepClone(raw.kits) : [],
  };
}

function normalizeRoleName(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function normalizeCategoryName(value) {
  const cleaned = String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (!cleaned) return '';
  if (cleaned === 'OUTROS') return 'OUTROS';
  const match = cleaned.match(/^CA[-\s]?(\d{2})(.*)$/);
  if (!match) return cleaned;
  const suffix = String(match[2] || '')
    .replace(/^[\s-]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return suffix ? `CA-${match[1]}-${suffix}` : `CA-${match[1]}`;
}

function getCategoryCode(category) {
  const key = normalizeCategoryName(category);
  if (key === 'OUTROS') return '99';
  const match = key.match(/^CA-(\d{2})/);
  if (match) return match[1];
  return '00';
}

function getOtherCostCategories() {
  return Object.keys(catalogDraft.otherCosts || {})
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
}

function getKitIds() {
  return (catalogDraft.kits || []).map((kit) => String(kit.id || '').trim()).filter(Boolean);
}

function ensureCatalogUiSelection() {
  const categories = getOtherCostCategories();
  if (!categories.includes(catalogUiState.selectedOtherCategory)) {
    catalogUiState.selectedOtherCategory = categories[0] || '';
  }
  const kitIds = getKitIds();
  if (!kitIds.includes(catalogUiState.selectedKitId)) {
    catalogUiState.selectedKitId = kitIds[0] || '';
  }
}

function getAllOtherCostIds() {
  const ids = new Set();
  Object.values(catalogDraft.otherCosts || {}).forEach((items) => {
    if (!Array.isArray(items)) return;
    items.forEach((item) => {
      const id = String(item?.id || '').trim();
      if (id) ids.add(id);
    });
  });
  return ids;
}

function otherCostIdExists(id, ignoreRef = null) {
  const targetId = String(id || '').trim();
  if (!targetId) return false;
  const categories = getOtherCostCategories();
  for (const category of categories) {
    const items = catalogDraft.otherCosts[category] || [];
    for (let index = 0; index < items.length; index += 1) {
      if (ignoreRef && ignoreRef.category === category && ignoreRef.index === index) {
        continue;
      }
      if (String(items[index]?.id || '').trim() === targetId) {
        return true;
      }
    }
  }
  return false;
}

function generateNextOtherCostId(category) {
  const code = getCategoryCode(category);
  const used = getAllOtherCostIds();
  let maxSuffix = 0;
  used.forEach((id) => {
    const match = String(id).match(/^(\d{2})(\d{3})$/);
    if (!match) return;
    if (match[1] !== code) return;
    maxSuffix = Math.max(maxSuffix, Number(match[2]) || 0);
  });
  let next = maxSuffix + 1;
  let candidate = `${code}${String(next).padStart(3, '0')}`;
  while (used.has(candidate)) {
    next += 1;
    candidate = `${code}${String(next).padStart(3, '0')}`;
  }
  return candidate;
}

function valueToKitId(value) {
  const a = Math.floor(value / 10000);
  const b = Math.floor((value % 10000) / 100);
  const c = value % 100;
  if (a < 1 || a > 99 || b < 1 || b > 99 || c < 1 || c > 99) return '';
  return `K${String(a).padStart(2, '0')}.${String(b).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

function parseKitIdValue(id) {
  const match = String(id || '').trim().match(/^K(\d{2})\.(\d{2})\.(\d{2})$/i);
  if (!match) return 0;
  return (Number(match[1]) * 10000) + (Number(match[2]) * 100) + Number(match[3]);
}

function generateNextKitId() {
  const used = new Set(getKitIds());
  let maxValue = 0;
  used.forEach((id) => {
    maxValue = Math.max(maxValue, parseKitIdValue(id));
  });
  let value = maxValue > 0 ? maxValue + 1 : 10101;
  while (value < 1000000) {
    const nextId = valueToKitId(value);
    if (nextId && !used.has(nextId)) return nextId;
    value += 1;
  }
  return `K99.99.${String((used.size % 99) + 1).padStart(2, '0')}`;
}

function moneyInputValue(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : '';
}

function numberOrZero(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function numberOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function getSelectedOtherItems() {
  const category = catalogUiState.selectedOtherCategory;
  if (!category || !catalogDraft.otherCosts[category]) return [];
  return catalogDraft.otherCosts[category];
}

function getSelectedKit() {
  return (catalogDraft.kits || []).find((kit) => String(kit.id) === String(catalogUiState.selectedKitId)) || null;
}

function getKitComponentItemId(component) {
  return String(component?.id || component?.itemId || '').trim();
}

function resolveKitComponentCategory(component, categories) {
  if (!categories.length) return '';
  const rawCategory = String(component?.cat || component?.category || '').trim();
  if (rawCategory && categories.includes(rawCategory)) return rawCategory;

  const normalizedCategory = normalizeCategoryName(rawCategory);
  if (normalizedCategory) {
    const direct = categories.find((category) => normalizeCategoryName(category) === normalizedCategory);
    if (direct) return direct;
  }

  const itemId = getKitComponentItemId(component);
  if (itemId) {
    const byItem = categories.find((category) => {
      const list = catalogDraft.otherCosts?.[category] || [];
      return list.some((item) => String(item?.id || '').trim() === itemId);
    });
    if (byItem) return byItem;
  }

  return categories[0];
}

function renderSalaryTable() {
  if (!elements.salaryTableBody) return;
  const roles = Object.keys(catalogDraft.salaries || {})
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));

  if (!roles.length) {
    elements.salaryTableBody.innerHTML = '<tr><td colspan="3" class="muted">Nenhuma funcao cadastrada.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  roles.forEach((role) => {
    const tr = document.createElement('tr');

    const roleTd = document.createElement('td');
    const roleInput = document.createElement('input');
    roleInput.type = 'text';
    roleInput.value = role;
    roleInput.addEventListener('change', () => {
      const nextRole = normalizeRoleName(roleInput.value);
      if (!nextRole) {
        roleInput.value = role;
        setCatalogStatus('A funcao nao pode ficar vazia.', true);
        return;
      }
      if (nextRole !== role && catalogDraft.salaries[nextRole]) {
        roleInput.value = role;
        setCatalogStatus(`A funcao "${nextRole}" ja existe.`, true);
        return;
      }
      const month = numberOrZero(catalogDraft.salaries[role]?.month);
      delete catalogDraft.salaries[role];
      catalogDraft.salaries[nextRole] = { month };
      renderCatalogEditors();
    });
    roleTd.appendChild(roleInput);

    const monthTd = document.createElement('td');
    const monthInput = document.createElement('input');
    monthInput.type = 'number';
    monthInput.min = '0';
    monthInput.step = '0.01';
    monthInput.value = moneyInputValue(catalogDraft.salaries[role]?.month);
    monthInput.addEventListener('change', () => {
      const value = numberOrNull(monthInput.value);
      if (value === null || value < 0) {
        monthInput.value = moneyInputValue(catalogDraft.salaries[role]?.month);
        setCatalogStatus(`Salario invalido para "${role}".`, true);
        return;
      }
      catalogDraft.salaries[role].month = value;
      setCatalogStatus('');
    });
    monthTd.appendChild(monthInput);

    const actionTd = document.createElement('td');
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn sm danger';
    removeBtn.textContent = 'Excluir';
    removeBtn.addEventListener('click', () => {
      delete catalogDraft.salaries[role];
      renderCatalogEditors();
    });
    actionTd.appendChild(removeBtn);

    tr.append(roleTd, monthTd, actionTd);
    fragment.appendChild(tr);
  });

  elements.salaryTableBody.innerHTML = '';
  elements.salaryTableBody.appendChild(fragment);
}

function renderOtherCategorySelect() {
  if (!elements.otherCategorySelect) return;
  const categories = getOtherCostCategories();
  elements.otherCategorySelect.innerHTML = '';
  if (!categories.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Sem categorias';
    elements.otherCategorySelect.appendChild(opt);
    elements.otherCategorySelect.disabled = true;
    return;
  }

  categories.forEach((category) => {
    const opt = document.createElement('option');
    opt.value = category;
    opt.textContent = category;
    elements.otherCategorySelect.appendChild(opt);
  });
  elements.otherCategorySelect.disabled = false;
  elements.otherCategorySelect.value = catalogUiState.selectedOtherCategory;
}

function renderOtherCostIdSuggestion(force = false) {
  if (!elements.otherIdInput) return;
  const current = String(elements.otherIdInput.value || '').trim();
  if (current && !force) return;
  const category = catalogUiState.selectedOtherCategory;
  if (!category) {
    elements.otherIdInput.value = '';
    return;
  }
  elements.otherIdInput.value = generateNextOtherCostId(category);
}

function renderOtherCostTable() {
  if (!elements.otherCostTableBody) return;
  const category = catalogUiState.selectedOtherCategory;
  const items = getSelectedOtherItems();

  if (!category) {
    elements.otherCostTableBody.innerHTML = '<tr><td colspan="5" class="muted">Crie uma categoria para comecar.</td></tr>';
    return;
  }
  if (!items.length) {
    elements.otherCostTableBody.innerHTML = '<tr><td colspan="5" class="muted">Nenhum item nesta categoria.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  items.forEach((item, index) => {
    const tr = document.createElement('tr');

    const idTd = document.createElement('td');
    const idInput = document.createElement('input');
    idInput.type = 'text';
    idInput.value = item.id || '';
    idInput.addEventListener('change', () => {
      const nextId = String(idInput.value || '').trim();
      if (!nextId) {
        idInput.value = item.id || '';
        setCatalogStatus('ID do item nao pode ser vazio.', true);
        return;
      }
      if (otherCostIdExists(nextId, { category, index })) {
        idInput.value = item.id || '';
        setCatalogStatus(`ID "${nextId}" ja existe em OUTROS_CUSTOS.`, true);
        return;
      }
      item.id = nextId;
      setCatalogStatus('');
    });
    idTd.appendChild(idInput);

    const nameTd = document.createElement('td');
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = item.name || '';
    nameInput.addEventListener('change', () => {
      const nextName = String(nameInput.value || '').trim();
      if (!nextName) {
        nameInput.value = item.name || '';
        setCatalogStatus('Nome do item nao pode ser vazio.', true);
        return;
      }
      item.name = nextName;
      setCatalogStatus('');
    });
    nameTd.appendChild(nameInput);

    const priceTd = document.createElement('td');
    const priceInput = document.createElement('input');
    priceInput.type = 'number';
    priceInput.min = '0';
    priceInput.step = '0.01';
    priceInput.value = moneyInputValue(item.price);
    priceInput.addEventListener('change', () => {
      const nextPrice = numberOrNull(priceInput.value);
      if (nextPrice === null || nextPrice < 0) {
        priceInput.value = moneyInputValue(item.price);
        setCatalogStatus(`Preco invalido para o item "${item.id}".`, true);
        return;
      }
      item.price = nextPrice;
      setCatalogStatus('');
    });
    priceTd.appendChild(priceInput);

    const contaTd = document.createElement('td');
    const contaInput = document.createElement('input');
    contaInput.type = 'text';
    contaInput.value = item.contaControle || '';
    contaInput.addEventListener('change', () => {
      const value = String(contaInput.value || '').trim();
      if (!value) {
        delete item.contaControle;
      } else {
        item.contaControle = value;
      }
      setCatalogStatus('');
    });
    contaTd.appendChild(contaInput);

    const actionTd = document.createElement('td');
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn sm danger';
    removeBtn.textContent = 'Excluir';
    removeBtn.addEventListener('click', () => {
      items.splice(index, 1);
      renderCatalogEditors();
    });
    actionTd.appendChild(removeBtn);

    tr.append(idTd, nameTd, priceTd, contaTd, actionTd);
    fragment.appendChild(tr);
  });

  elements.otherCostTableBody.innerHTML = '';
  elements.otherCostTableBody.appendChild(fragment);
}

function renderKitTable() {
  if (!elements.kitTableBody) return;
  const kits = catalogDraft.kits || [];
  if (!kits.length) {
    elements.kitTableBody.innerHTML = '<tr><td colspan="5" class="muted">Nenhum kit cadastrado.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  kits.forEach((kit, index) => {
    const tr = document.createElement('tr');

    const idTd = document.createElement('td');
    const idInput = document.createElement('input');
    idInput.type = 'text';
    idInput.value = kit.id || '';
    idInput.addEventListener('change', () => {
      const nextId = String(idInput.value || '').trim();
      if (!nextId) {
        idInput.value = kit.id || '';
        setCatalogStatus('ID do kit nao pode ser vazio.', true);
        return;
      }
      const duplicate = kits.some((row, rowIndex) => rowIndex !== index && String(row.id || '').trim() === nextId);
      if (duplicate) {
        idInput.value = kit.id || '';
        setCatalogStatus(`ID de kit "${nextId}" ja existe.`, true);
        return;
      }
      const currentSelected = catalogUiState.selectedKitId === kit.id;
      kit.id = nextId;
      if (currentSelected) catalogUiState.selectedKitId = nextId;
      renderCatalogEditors();
    });
    idTd.appendChild(idInput);

    const nameTd = document.createElement('td');
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = kit.name || '';
    nameInput.addEventListener('change', () => {
      const nextName = String(nameInput.value || '').trim();
      if (!nextName) {
        nameInput.value = kit.name || '';
        setCatalogStatus('Nome do kit nao pode ser vazio.', true);
        return;
      }
      kit.name = nextName;
      setCatalogStatus('');
      renderCatalogEditors();
    });
    nameTd.appendChild(nameInput);

    const priceTd = document.createElement('td');
    const priceInput = document.createElement('input');
    priceInput.type = 'number';
    priceInput.min = '0';
    priceInput.step = '0.01';
    priceInput.value = kit.price === undefined ? '' : moneyInputValue(kit.price);
    priceInput.addEventListener('change', () => {
      const value = numberOrNull(priceInput.value);
      if (value === null) {
        delete kit.price;
      } else if (value < 0) {
        priceInput.value = kit.price === undefined ? '' : moneyInputValue(kit.price);
        setCatalogStatus(`Preco invalido para o kit "${kit.id}".`, true);
        return;
      } else {
        kit.price = value;
      }
      setCatalogStatus('');
    });
    priceTd.appendChild(priceInput);

    const countTd = document.createElement('td');
    countTd.textContent = String((kit.items || []).length);

    const actionTd = document.createElement('td');
    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'btn sm';
    selectBtn.textContent = catalogUiState.selectedKitId === kit.id ? 'Selecionado' : 'Selecionar';
    selectBtn.disabled = catalogUiState.selectedKitId === kit.id;
    selectBtn.addEventListener('click', () => {
      catalogUiState.selectedKitId = kit.id;
      renderCatalogEditors();
    });
    actionTd.appendChild(selectBtn);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn sm danger';
    removeBtn.textContent = 'Excluir';
    removeBtn.style.marginLeft = '6px';
    removeBtn.addEventListener('click', () => {
      kits.splice(index, 1);
      renderCatalogEditors();
    });
    actionTd.appendChild(removeBtn);

    tr.append(idTd, nameTd, priceTd, countTd, actionTd);
    fragment.appendChild(tr);
  });

  elements.kitTableBody.innerHTML = '';
  elements.kitTableBody.appendChild(fragment);
}

function renderKitSelectedOptions() {
  if (!elements.kitSelectedSelect) return;
  const kits = catalogDraft.kits || [];
  elements.kitSelectedSelect.innerHTML = '';
  if (!kits.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Sem kits';
    elements.kitSelectedSelect.appendChild(opt);
    elements.kitSelectedSelect.disabled = true;
    return;
  }
  kits.forEach((kit) => {
    const opt = document.createElement('option');
    opt.value = kit.id;
    opt.textContent = `${kit.id} - ${kit.name}`;
    elements.kitSelectedSelect.appendChild(opt);
  });
  elements.kitSelectedSelect.disabled = false;
  elements.kitSelectedSelect.value = catalogUiState.selectedKitId;
}

function renderKitItemCategoryOptions() {
  if (!elements.kitItemCategorySelect) return;
  const categories = getOtherCostCategories();
  const current = String(elements.kitItemCategorySelect.value || '');
  elements.kitItemCategorySelect.innerHTML = '';
  if (!categories.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Sem categorias';
    elements.kitItemCategorySelect.appendChild(opt);
    elements.kitItemCategorySelect.disabled = true;
    return;
  }
  categories.forEach((category) => {
    const opt = document.createElement('option');
    opt.value = category;
    opt.textContent = category;
    elements.kitItemCategorySelect.appendChild(opt);
  });
  elements.kitItemCategorySelect.disabled = false;
  elements.kitItemCategorySelect.value = categories.includes(current) ? current : categories[0];
}

function renderKitItemIdOptions(preferredId = '') {
  if (!elements.kitItemIdSelect || !elements.kitItemCategorySelect) return;
  const category = String(elements.kitItemCategorySelect.value || '');
  const items = catalogDraft.otherCosts?.[category] || [];
  elements.kitItemIdSelect.innerHTML = '';
  if (!items.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Sem itens';
    elements.kitItemIdSelect.appendChild(opt);
    elements.kitItemIdSelect.disabled = true;
    return;
  }
  items.forEach((item) => {
    const opt = document.createElement('option');
    opt.value = item.id;
    opt.textContent = `${item.id} - ${item.name}`;
    elements.kitItemIdSelect.appendChild(opt);
  });
  elements.kitItemIdSelect.disabled = false;
  const availableIds = items.map((item) => String(item.id));
  elements.kitItemIdSelect.value = availableIds.includes(String(preferredId || ''))
    ? String(preferredId)
    : availableIds[0];
}

function renderKitItemsTable() {
  if (!elements.kitItemTableBody) return;
  const kit = getSelectedKit();
  if (!kit) {
    elements.kitItemTableBody.innerHTML = '<tr><td colspan="4" class="muted">Selecione um kit para editar a composicao.</td></tr>';
    return;
  }
  if (!Array.isArray(kit.items)) kit.items = [];
  if (!kit.items.length) {
    elements.kitItemTableBody.innerHTML = '<tr><td colspan="4" class="muted">Nenhum item no kit selecionado.</td></tr>';
    return;
  }

  const categories = getOtherCostCategories();
  const fragment = document.createDocumentFragment();
  kit.items.forEach((component, index) => {
    const tr = document.createElement('tr');
    const componentItemId = getKitComponentItemId(component);
    const resolvedCategory = resolveKitComponentCategory(component, categories);

    const categoryTd = document.createElement('td');
    const categorySelect = document.createElement('select');
    categories.forEach((category) => {
      const opt = document.createElement('option');
      opt.value = category;
      opt.textContent = category;
      categorySelect.appendChild(opt);
    });
    categorySelect.value = resolvedCategory;
    categorySelect.addEventListener('change', () => {
      component.cat = categorySelect.value;
      const list = catalogDraft.otherCosts?.[component.cat] || [];
      component.id = list[0]?.id || '';
      renderCatalogEditors();
    });
    categoryTd.appendChild(categorySelect);

    const itemTd = document.createElement('td');
    const itemSelect = document.createElement('select');
    const list = catalogDraft.otherCosts?.[categorySelect.value] || [];
    list.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${item.id} - ${item.name}`;
      itemSelect.appendChild(opt);
    });
    if (list.length) {
      itemSelect.value = list.some((item) => String(item.id) === componentItemId)
        ? componentItemId
        : String(list[0].id);
    } else {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Sem itens';
      itemSelect.appendChild(opt);
      itemSelect.disabled = true;
    }
    itemSelect.addEventListener('change', () => {
      component.id = itemSelect.value;
      if (Object.prototype.hasOwnProperty.call(component, 'itemId')) {
        delete component.itemId;
      }
      setCatalogStatus('');
    });
    itemTd.appendChild(itemSelect);

    const qtyTd = document.createElement('td');
    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.min = '0';
    qtyInput.step = '1';
    qtyInput.value = String(numberOrZero(component.qty));
    qtyInput.addEventListener('change', () => {
      const nextQty = numberOrNull(qtyInput.value);
      if (nextQty === null || nextQty < 0) {
        qtyInput.value = String(numberOrZero(component.qty));
        setCatalogStatus('Quantidade invalida no kit.', true);
        return;
      }
      component.qty = nextQty;
      setCatalogStatus('');
    });
    qtyTd.appendChild(qtyInput);

    const actionTd = document.createElement('td');
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn sm danger';
    removeBtn.textContent = 'Excluir';
    removeBtn.addEventListener('click', () => {
      kit.items.splice(index, 1);
      renderCatalogEditors();
    });
    actionTd.appendChild(removeBtn);

    tr.append(categoryTd, itemTd, qtyTd, actionTd);
    fragment.appendChild(tr);
  });

  elements.kitItemTableBody.innerHTML = '';
  elements.kitItemTableBody.appendChild(fragment);
}

function renderCatalogEditors() {
  ensureCatalogUiSelection();
  renderSalaryTable();
  renderOtherCategorySelect();
  renderOtherCostTable();
  renderKitTable();
  renderKitSelectedOptions();
  renderKitItemCategoryOptions();
  renderKitItemIdOptions();
  renderKitItemsTable();
  renderOtherCostIdSuggestion();
  if (elements.kitIdInput && !String(elements.kitIdInput.value || '').trim()) {
    elements.kitIdInput.value = generateNextKitId();
  }
}

function addSalaryRole() {
  const role = normalizeRoleName(elements.salaryRoleInput?.value);
  const month = numberOrNull(elements.salaryMonthInput?.value);
  if (!role) {
    setCatalogStatus('Informe a funcao para adicionar salario.', true);
    return;
  }
  if (month === null || month < 0) {
    setCatalogStatus('Informe um salario valido para a funcao.', true);
    return;
  }
  if (catalogDraft.salaries[role]) {
    setCatalogStatus(`A funcao "${role}" ja existe.`, true);
    return;
  }
  catalogDraft.salaries[role] = { month };
  if (elements.salaryRoleInput) elements.salaryRoleInput.value = '';
  if (elements.salaryMonthInput) elements.salaryMonthInput.value = '';
  setCatalogStatus('');
  renderCatalogEditors();
}

function addOtherCategory() {
  const category = normalizeCategoryName(elements.otherNewCategoryInput?.value);
  if (!category) {
    setCatalogStatus('Informe o nome da categoria para adicionar.', true);
    return;
  }
  if (catalogDraft.otherCosts[category]) {
    setCatalogStatus(`A categoria "${category}" ja existe.`, true);
    return;
  }
  catalogDraft.otherCosts[category] = [];
  catalogUiState.selectedOtherCategory = category;
  if (elements.otherNewCategoryInput) elements.otherNewCategoryInput.value = '';
  setCatalogStatus('');
  renderCatalogEditors();
  renderOtherCostIdSuggestion(true);
}

function deleteOtherCategory() {
  const category = catalogUiState.selectedOtherCategory;
  if (!category) return;
  const confirmed = window.confirm(`Excluir categoria "${category}" e todos os itens dela?`);
  if (!confirmed) return;
  delete catalogDraft.otherCosts[category];
  setCatalogStatus('');
  renderCatalogEditors();
}

function addOtherCostItem() {
  const category = catalogUiState.selectedOtherCategory;
  if (!category) {
    setCatalogStatus('Selecione uma categoria antes de adicionar item.', true);
    return;
  }
  const id = String(elements.otherIdInput?.value || '').trim() || generateNextOtherCostId(category);
  const name = String(elements.otherNameInput?.value || '').trim();
  const price = numberOrNull(elements.otherPriceInput?.value);
  const contaControle = String(elements.otherContaInput?.value || '').trim();

  if (!name) {
    setCatalogStatus('Informe o nome do item.', true);
    return;
  }
  if (price === null || price < 0) {
    setCatalogStatus('Informe um preco valido para o item.', true);
    return;
  }
  if (otherCostIdExists(id)) {
    setCatalogStatus(`ID "${id}" ja existe em OUTROS_CUSTOS.`, true);
    return;
  }

  const item = { id, name, price };
  if (contaControle) item.contaControle = contaControle;
  if (!Array.isArray(catalogDraft.otherCosts[category])) catalogDraft.otherCosts[category] = [];
  catalogDraft.otherCosts[category].push(item);
  if (elements.otherNameInput) elements.otherNameInput.value = '';
  if (elements.otherPriceInput) elements.otherPriceInput.value = '';
  if (elements.otherContaInput) elements.otherContaInput.value = '';
  if (elements.otherIdInput) elements.otherIdInput.value = '';
  setCatalogStatus('');
  renderCatalogEditors();
}

function addKit() {
  const id = String(elements.kitIdInput?.value || '').trim() || generateNextKitId();
  const name = String(elements.kitNameInput?.value || '').trim();
  const price = numberOrNull(elements.kitPriceInput?.value);
  if (!name) {
    setCatalogStatus('Informe o nome do kit.', true);
    return;
  }
  const duplicate = (catalogDraft.kits || []).some((kit) => String(kit.id || '').trim() === id);
  if (duplicate) {
    setCatalogStatus(`ID de kit "${id}" ja existe.`, true);
    return;
  }
  const kit = {
    id,
    name,
    items: [],
  };
  if (price !== null) {
    if (price < 0) {
      setCatalogStatus('Preco do kit invalido.', true);
      return;
    }
    kit.price = price;
  }
  catalogDraft.kits.push(kit);
  catalogUiState.selectedKitId = id;
  if (elements.kitIdInput) elements.kitIdInput.value = '';
  if (elements.kitNameInput) elements.kitNameInput.value = '';
  if (elements.kitPriceInput) elements.kitPriceInput.value = '';
  setCatalogStatus('');
  renderCatalogEditors();
}

function addKitComponent() {
  const kit = getSelectedKit();
  if (!kit) {
    setCatalogStatus('Selecione um kit para adicionar item.', true);
    return;
  }
  const category = String(elements.kitItemCategorySelect?.value || '').trim();
  const itemId = String(elements.kitItemIdSelect?.value || '').trim();
  const qty = numberOrNull(elements.kitItemQtyInput?.value);
  if (!category || !itemId) {
    setCatalogStatus('Selecione categoria e item para adicionar ao kit.', true);
    return;
  }
  if (qty === null || qty < 0) {
    setCatalogStatus('Informe uma quantidade valida para o item do kit.', true);
    return;
  }
  if (!Array.isArray(kit.items)) kit.items = [];
  kit.items.push({ cat: category, id: itemId, qty });
  if (elements.kitItemQtyInput) elements.kitItemQtyInput.value = '1';
  setCatalogStatus('');
  renderCatalogEditors();
}

function validateCatalogBeforeSave() {
  if (Object.keys(catalogDraft.salaries || {}).length === 0) {
    return 'SALARIOS nao pode ficar vazio.';
  }
  if (Object.keys(catalogDraft.otherCosts || {}).length === 0) {
    return 'OUTROS_CUSTOS deve ter ao menos uma categoria.';
  }
  if (!Array.isArray(catalogDraft.kits) || catalogDraft.kits.length === 0) {
    return 'KITS_TECNICAS nao pode ficar vazio.';
  }
  return '';
}

async function loadCatalogEditors() {
  setCatalogButtonsDisabled(true);
  setCatalogStatus('Carregando catalogos...');
  try {
    const catalogs = await apiService.data('/admin/catalogs', { method: 'GET' });
    catalogDraft = normalizeCatalogDraft(catalogs);
    catalogUiState = { selectedOtherCategory: '', selectedKitId: '' };
    renderCatalogEditors();
    setCatalogStatus('Catalogos carregados.');
  } catch (error) {
    setCatalogStatus(error.message || 'Erro ao carregar catalogos.', true);
    console.error('[admin] Falha ao carregar catalogos', error);
  } finally {
    setCatalogButtonsDisabled(false);
  }
}

async function saveCatalogEditors() {
  const validationError = validateCatalogBeforeSave();
  if (validationError) {
    setCatalogStatus(validationError, true);
    return;
  }
  setCatalogButtonsDisabled(true);
  setCatalogStatus('Salvando catalogos...');
  try {
    const response = await apiService.data('/admin/catalogs', {
      method: 'PUT',
      body: deepClone(catalogDraft),
    });
    if (response?.catalogs) {
      catalogDraft = normalizeCatalogDraft(response.catalogs);
      renderCatalogEditors();
    }
    const persisted = response?.persisted || {};
    setCatalogStatus(
      `Salvo. Novas versoes: salarios ${persisted.salaries || 0}, outros custos ${persisted.otherCosts || 0}, kits ${persisted.kits || 0}.`
    );
  } catch (error) {
    setCatalogStatus(error.message || 'Erro ao salvar catalogos.', true);
    console.error('[admin] Falha ao salvar catalogos', error);
  } finally {
    setCatalogButtonsDisabled(false);
  }
}

function setupCatalogEditors() {
  elements.catalogReloadBtn?.addEventListener('click', loadCatalogEditors);
  elements.catalogSaveBtn?.addEventListener('click', saveCatalogEditors);

  elements.salaryAddBtn?.addEventListener('click', addSalaryRole);
  elements.salaryRoleInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addSalaryRole();
  });
  elements.salaryMonthInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addSalaryRole();
  });

  elements.otherCategorySelect?.addEventListener('change', () => {
    catalogUiState.selectedOtherCategory = elements.otherCategorySelect?.value || '';
    renderCatalogEditors();
    renderOtherCostIdSuggestion(true);
  });
  elements.otherAddCategoryBtn?.addEventListener('click', addOtherCategory);
  elements.otherDeleteCategoryBtn?.addEventListener('click', deleteOtherCategory);
  elements.otherAddItemBtn?.addEventListener('click', addOtherCostItem);

  elements.kitAddBtn?.addEventListener('click', addKit);
  elements.kitSelectedSelect?.addEventListener('change', () => {
    catalogUiState.selectedKitId = elements.kitSelectedSelect?.value || '';
    renderCatalogEditors();
  });
  elements.kitItemCategorySelect?.addEventListener('change', () => {
    renderKitItemIdOptions();
  });
  elements.kitItemAddBtn?.addEventListener('click', addKitComponent);
}

function normalizeProposalPatternId(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[\\/:*?"<>|]+/g, '-');
}

function normalizeMultilineText(value) {
  return String(value || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function toMultilineText(value) {
  return Array.isArray(value) ? value.map((item) => String(item || '').trim()).filter(Boolean).join('\n') : '';
}

function parseMeasurementPlanText(value) {
  const rows = normalizeMultilineText(value);
  return rows.map((line) => {
    const [stageRaw, percentRaw = '0'] = line.split('|');
    const stage = String(stageRaw || '').trim();
    const percentValue = Number(String(percentRaw || '').replace(',', '.'));
    return {
      stage,
      percent: Number.isFinite(percentValue) ? percentValue : 0,
    };
  }).filter((row) => row.stage);
}

function formatMeasurementPlanText(rows) {
  if (!Array.isArray(rows)) return '';
  return rows
    .map((row) => `${String(row?.stage || '').trim()}|${Number(row?.percent) || 0}`)
    .filter((line) => !line.startsWith('|'))
    .join('\n');
}

function parseValueTableRowsText(value) {
  const rows = normalizeMultilineText(value);
  return rows.map((line) => {
    const [itemRaw, quantityRaw = '1', unitPriceRaw = '0', totalRaw = '0'] = line.split('|');
    const item = String(itemRaw || '').trim();
    const quantity = Number(String(quantityRaw || '').replace(',', '.'));
    const unitPrice = Number(String(unitPriceRaw || '').replace(',', '.'));
    const total = Number(String(totalRaw || '').replace(',', '.'));
    return {
      item,
      quantity: Number.isFinite(quantity) ? quantity : 1,
      unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
      total: Number.isFinite(total) ? total : 0,
    };
  }).filter((row) => row.item);
}

function formatValueTableRowsText(rows) {
  if (!Array.isArray(rows)) return '';
  return rows
    .map((row) => `${String(row?.item || '').trim()}|${Number(row?.quantity) || 1}|${Number(row?.unitPrice) || 0}|${Number(row?.total) || 0}`)
    .filter((line) => !line.startsWith('|'))
    .join('\n');
}

function ensureProposalPatternShape(patternRaw = {}) {
  const pattern = patternRaw;
  pattern.proposalType = String(pattern.proposalType || '').trim();
  pattern.descricaoResumida = String(pattern.descricaoResumida || '').trim();
  pattern.servicoDesc = String(pattern.servicoDesc || '').trim();
  pattern.objetivo = String(pattern.objetivo || '').trim();
  pattern.metodologiaIntro = String(pattern.metodologiaIntro || '').trim();
  pattern.organograma = String(pattern.organograma || '').trim();
  pattern.prazoExecucao = String(pattern.prazoExecucao || '').trim();
  pattern.diasMobilizacao = String(pattern.diasMobilizacao || '').trim();
  pattern.prazoContrato = String(pattern.prazoContrato || '').trim();
  pattern.jornada = String(pattern.jornada || '').trim();
  pattern.prazoPagamentoDias = String(pattern.prazoPagamentoDias || '30').trim();
  pattern.validadePropostaDias = String(pattern.validadePropostaDias || '30').trim();
  pattern.prazoAvaliacaoDocumentosDias = String(pattern.prazoAvaliacaoDocumentosDias || '5').trim();
  pattern.indiceReajuste = String(pattern.indiceReajuste || 'IPCA a cada 12 meses').trim();
  pattern.jurosMultas = String(pattern.jurosMultas || '').trim();

  pattern.escopo = Array.isArray(pattern.escopo) ? pattern.escopo : [];
  pattern.foraEscopo = Array.isArray(pattern.foraEscopo) ? pattern.foraEscopo : [];
  pattern.metodologiaEtapas = Array.isArray(pattern.metodologiaEtapas) ? pattern.metodologiaEtapas : [];
  pattern.entregaveis = Array.isArray(pattern.entregaveis) ? pattern.entregaveis : [];
  pattern.premissas = Array.isArray(pattern.premissas) ? pattern.premissas : [];
  pattern.subcontratacao = Array.isArray(pattern.subcontratacao) ? pattern.subcontratacao : [];
  pattern.episConsiderados = Array.isArray(pattern.episConsiderados) ? pattern.episConsiderados : [];
  pattern.responsabilidadesIsq = Array.isArray(pattern.responsabilidadesIsq) ? pattern.responsabilidadesIsq : [];
  pattern.responsabilidadesCliente = Array.isArray(pattern.responsabilidadesCliente) ? pattern.responsabilidadesCliente : [];

  if (!pattern.valueTable || typeof pattern.valueTable !== 'object' || Array.isArray(pattern.valueTable)) {
    pattern.valueTable = {};
  }
  if (!pattern.valueTable.columns || typeof pattern.valueTable.columns !== 'object' || Array.isArray(pattern.valueTable.columns)) {
    pattern.valueTable.columns = {};
  }
  pattern.valueTable.columns = {
    item: pattern.valueTable.columns.item !== false,
    quantity: pattern.valueTable.columns.quantity !== false,
    unitPrice: pattern.valueTable.columns.unitPrice !== false,
    total: pattern.valueTable.columns.total !== false,
  };
  pattern.valueTable.rows = Array.isArray(pattern.valueTable.rows) ? pattern.valueTable.rows : [];

  pattern.measurementPlan = Array.isArray(pattern.measurementPlan) ? pattern.measurementPlan : [];
  return pattern;
}

function normalizeProposalPatternDraft(raw) {
  const schemaVersion = String(raw?.schemaVersion || '').trim() || 'proposal-form-v2026-03';
  const outputTemplate = (raw?.outputTemplate && typeof raw.outputTemplate === 'object' && !Array.isArray(raw.outputTemplate))
    ? deepClone(raw.outputTemplate)
    : {};
  const normalizedPatterns = [];
  const seenIds = new Set();

  (Array.isArray(raw?.patterns) ? raw.patterns : []).forEach((patternRaw) => {
    if (!patternRaw || typeof patternRaw !== 'object' || Array.isArray(patternRaw)) return;
    const id = normalizeProposalPatternId(patternRaw.id);
    const nome = String(patternRaw.nome || '').trim();
    if (!id || !nome) return;
    const key = id.toLowerCase();
    if (seenIds.has(key)) return;
    seenIds.add(key);
    const pattern = deepClone(patternRaw);
    pattern.id = id;
    pattern.nome = nome;
    ensureProposalPatternShape(pattern);
    normalizedPatterns.push(pattern);
  });

  return {
    schemaVersion,
    outputTemplate,
    patterns: normalizedPatterns,
  };
}

function buildEmptyProposalPattern(id, nome) {
  const pattern = {
    id,
    nome,
    proposalType: 'tecnica comercial',
    descricaoResumida: '',
    servicoDesc: '',
    objetivo: '',
    escopo: [],
    foraEscopo: [],
    metodologiaIntro: '',
    organograma: '',
    metodologiaEtapas: [],
    entregaveis: [],
    premissas: [],
    subcontratacao: [],
    episConsiderados: [],
    responsabilidadesIsq: [],
    responsabilidadesCliente: [],
    prazoExecucao: '',
    diasMobilizacao: '',
    prazoContrato: '',
    jornada: '',
    prazoPagamentoDias: '30',
    validadePropostaDias: '30',
    prazoAvaliacaoDocumentosDias: '5',
    indiceReajuste: 'IPCA a cada 12 meses',
    jurosMultas: 'No caso de atraso:\nJuros: 0,2% ao dia\nMulta: 5% do valor da proposta',
    valueTable: {
      columns: {
        item: true,
        quantity: true,
        unitPrice: true,
        total: true,
      },
      rows: [],
    },
    measurementPlan: [],
  };
  return ensureProposalPatternShape(pattern);
}

function ensureProposalPatternSelection() {
  const ids = (proposalPatternDraft.patterns || []).map((item) => String(item.id || '').trim()).filter(Boolean);
  if (!ids.includes(proposalPatternUiState.selectedPatternId)) {
    proposalPatternUiState.selectedPatternId = ids[0] || '';
  }
}

function getSelectedProposalPattern() {
  ensureProposalPatternSelection();
  return (proposalPatternDraft.patterns || [])
    .find((pattern) => String(pattern.id || '').trim() === proposalPatternUiState.selectedPatternId) || null;
}

function proposalPatternIdExists(id, ignoreId = '') {
  const target = normalizeProposalPatternId(id);
  const ignore = normalizeProposalPatternId(ignoreId);
  if (!target) return false;
  return (proposalPatternDraft.patterns || []).some((pattern) => {
    const current = normalizeProposalPatternId(pattern.id);
    if (!current) return false;
    if (ignore && current === ignore) return false;
    return current === target;
  });
}

function renderProposalPatternSelect() {
  if (!elements.proposalPatternSelect) return;
  ensureProposalPatternSelection();
  const patterns = Array.isArray(proposalPatternDraft.patterns) ? proposalPatternDraft.patterns : [];
  const sorted = [...patterns].sort((a, b) => (
    String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR', { sensitivity: 'base' })
  ));

  elements.proposalPatternSelect.innerHTML = '';
  if (!sorted.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Sem padrões';
    elements.proposalPatternSelect.appendChild(option);
    elements.proposalPatternSelect.disabled = true;
  } else {
    sorted.forEach((pattern) => {
      const option = document.createElement('option');
      option.value = pattern.id;
      option.textContent = `${pattern.id} - ${pattern.nome}`;
      elements.proposalPatternSelect.appendChild(option);
    });
    elements.proposalPatternSelect.disabled = false;
    elements.proposalPatternSelect.value = proposalPatternUiState.selectedPatternId;
  }
}

function renderProposalPatternEditor() {
  const pattern = getSelectedProposalPattern();
  const hasPattern = Boolean(pattern);
  if (elements.proposalPatternDeleteBtn) elements.proposalPatternDeleteBtn.disabled = !hasPattern;

  if (elements.proposalPatternIdInput) {
    elements.proposalPatternIdInput.disabled = !hasPattern;
    elements.proposalPatternIdInput.value = hasPattern ? String(pattern.id || '') : '';
  }
  if (elements.proposalPatternNameInput) {
    elements.proposalPatternNameInput.disabled = !hasPattern;
    elements.proposalPatternNameInput.value = hasPattern ? String(pattern.nome || '') : '';
  }
  const textFields = [
    elements.proposalPatternTypeInput,
    elements.proposalPatternDescricaoInput,
    elements.proposalPatternServicoInput,
    elements.proposalPatternObjetivoInput,
    elements.proposalPatternMetodologiaIntroInput,
    elements.proposalPatternEscopoInput,
    elements.proposalPatternForaEscopoInput,
    elements.proposalPatternMetodologiaEtapasInput,
    elements.proposalPatternEntregaveisInput,
    elements.proposalPatternPremissasInput,
    elements.proposalPatternSubcontratacaoInput,
    elements.proposalPatternEpisInput,
    elements.proposalPatternOrganogramaInput,
    elements.proposalPatternRespIsqInput,
    elements.proposalPatternRespClienteInput,
    elements.proposalPatternPrazoExecucaoInput,
    elements.proposalPatternDiasMobilizacaoInput,
    elements.proposalPatternPrazoContratoInput,
    elements.proposalPatternJornadaInput,
    elements.proposalPatternPrazoPagamentoInput,
    elements.proposalPatternValidadeInput,
    elements.proposalPatternPrazoAvaliacaoInput,
    elements.proposalPatternIndiceReajusteInput,
    elements.proposalPatternJurosMultasInput,
    elements.proposalPatternMeasurementPlanInput,
    elements.proposalPatternValueRowsInput,
    elements.proposalPatternColItemCheck,
    elements.proposalPatternColQuantityCheck,
    elements.proposalPatternColUnitPriceCheck,
    elements.proposalPatternColTotalCheck,
  ];
  textFields.forEach((field) => {
    if (!field) return;
    field.disabled = !hasPattern;
  });
  if (!hasPattern) {
    if (elements.proposalPatternTypeInput) elements.proposalPatternTypeInput.value = '';
    if (elements.proposalPatternDescricaoInput) elements.proposalPatternDescricaoInput.value = '';
    if (elements.proposalPatternServicoInput) elements.proposalPatternServicoInput.value = '';
    if (elements.proposalPatternObjetivoInput) elements.proposalPatternObjetivoInput.value = '';
    if (elements.proposalPatternMetodologiaIntroInput) elements.proposalPatternMetodologiaIntroInput.value = '';
    if (elements.proposalPatternEscopoInput) elements.proposalPatternEscopoInput.value = '';
    if (elements.proposalPatternForaEscopoInput) elements.proposalPatternForaEscopoInput.value = '';
    if (elements.proposalPatternMetodologiaEtapasInput) elements.proposalPatternMetodologiaEtapasInput.value = '';
    if (elements.proposalPatternEntregaveisInput) elements.proposalPatternEntregaveisInput.value = '';
    if (elements.proposalPatternPremissasInput) elements.proposalPatternPremissasInput.value = '';
    if (elements.proposalPatternSubcontratacaoInput) elements.proposalPatternSubcontratacaoInput.value = '';
    if (elements.proposalPatternEpisInput) elements.proposalPatternEpisInput.value = '';
    if (elements.proposalPatternOrganogramaInput) elements.proposalPatternOrganogramaInput.value = '';
    if (elements.proposalPatternRespIsqInput) elements.proposalPatternRespIsqInput.value = '';
    if (elements.proposalPatternRespClienteInput) elements.proposalPatternRespClienteInput.value = '';
    if (elements.proposalPatternPrazoExecucaoInput) elements.proposalPatternPrazoExecucaoInput.value = '';
    if (elements.proposalPatternDiasMobilizacaoInput) elements.proposalPatternDiasMobilizacaoInput.value = '';
    if (elements.proposalPatternPrazoContratoInput) elements.proposalPatternPrazoContratoInput.value = '';
    if (elements.proposalPatternJornadaInput) elements.proposalPatternJornadaInput.value = '';
    if (elements.proposalPatternPrazoPagamentoInput) elements.proposalPatternPrazoPagamentoInput.value = '';
    if (elements.proposalPatternValidadeInput) elements.proposalPatternValidadeInput.value = '';
    if (elements.proposalPatternPrazoAvaliacaoInput) elements.proposalPatternPrazoAvaliacaoInput.value = '';
    if (elements.proposalPatternIndiceReajusteInput) elements.proposalPatternIndiceReajusteInput.value = '';
    if (elements.proposalPatternJurosMultasInput) elements.proposalPatternJurosMultasInput.value = '';
    if (elements.proposalPatternMeasurementPlanInput) elements.proposalPatternMeasurementPlanInput.value = '';
    if (elements.proposalPatternValueRowsInput) elements.proposalPatternValueRowsInput.value = '';
    if (elements.proposalPatternColItemCheck) elements.proposalPatternColItemCheck.checked = true;
    if (elements.proposalPatternColQuantityCheck) elements.proposalPatternColQuantityCheck.checked = true;
    if (elements.proposalPatternColUnitPriceCheck) elements.proposalPatternColUnitPriceCheck.checked = true;
    if (elements.proposalPatternColTotalCheck) elements.proposalPatternColTotalCheck.checked = true;
    return;
  }

  ensureProposalPatternShape(pattern);
  if (elements.proposalPatternTypeInput) elements.proposalPatternTypeInput.value = pattern.proposalType || '';
  if (elements.proposalPatternDescricaoInput) elements.proposalPatternDescricaoInput.value = pattern.descricaoResumida || '';
  if (elements.proposalPatternServicoInput) elements.proposalPatternServicoInput.value = pattern.servicoDesc || '';
  if (elements.proposalPatternObjetivoInput) elements.proposalPatternObjetivoInput.value = pattern.objetivo || '';
  if (elements.proposalPatternMetodologiaIntroInput) elements.proposalPatternMetodologiaIntroInput.value = pattern.metodologiaIntro || '';
  if (elements.proposalPatternEscopoInput) elements.proposalPatternEscopoInput.value = toMultilineText(pattern.escopo);
  if (elements.proposalPatternForaEscopoInput) elements.proposalPatternForaEscopoInput.value = toMultilineText(pattern.foraEscopo);
  if (elements.proposalPatternMetodologiaEtapasInput) elements.proposalPatternMetodologiaEtapasInput.value = toMultilineText(pattern.metodologiaEtapas);
  if (elements.proposalPatternEntregaveisInput) elements.proposalPatternEntregaveisInput.value = toMultilineText(pattern.entregaveis);
  if (elements.proposalPatternPremissasInput) elements.proposalPatternPremissasInput.value = toMultilineText(pattern.premissas);
  if (elements.proposalPatternSubcontratacaoInput) elements.proposalPatternSubcontratacaoInput.value = toMultilineText(pattern.subcontratacao);
  if (elements.proposalPatternEpisInput) elements.proposalPatternEpisInput.value = toMultilineText(pattern.episConsiderados);
  if (elements.proposalPatternOrganogramaInput) elements.proposalPatternOrganogramaInput.value = pattern.organograma || '';
  if (elements.proposalPatternRespIsqInput) elements.proposalPatternRespIsqInput.value = toMultilineText(pattern.responsabilidadesIsq);
  if (elements.proposalPatternRespClienteInput) elements.proposalPatternRespClienteInput.value = toMultilineText(pattern.responsabilidadesCliente);
  if (elements.proposalPatternPrazoExecucaoInput) elements.proposalPatternPrazoExecucaoInput.value = pattern.prazoExecucao || '';
  if (elements.proposalPatternDiasMobilizacaoInput) elements.proposalPatternDiasMobilizacaoInput.value = pattern.diasMobilizacao || '';
  if (elements.proposalPatternPrazoContratoInput) elements.proposalPatternPrazoContratoInput.value = pattern.prazoContrato || '';
  if (elements.proposalPatternJornadaInput) elements.proposalPatternJornadaInput.value = pattern.jornada || '';
  if (elements.proposalPatternPrazoPagamentoInput) elements.proposalPatternPrazoPagamentoInput.value = pattern.prazoPagamentoDias || '';
  if (elements.proposalPatternValidadeInput) elements.proposalPatternValidadeInput.value = pattern.validadePropostaDias || '';
  if (elements.proposalPatternPrazoAvaliacaoInput) elements.proposalPatternPrazoAvaliacaoInput.value = pattern.prazoAvaliacaoDocumentosDias || '';
  if (elements.proposalPatternIndiceReajusteInput) elements.proposalPatternIndiceReajusteInput.value = pattern.indiceReajuste || '';
  if (elements.proposalPatternJurosMultasInput) elements.proposalPatternJurosMultasInput.value = pattern.jurosMultas || '';
  if (elements.proposalPatternMeasurementPlanInput) {
    elements.proposalPatternMeasurementPlanInput.value = formatMeasurementPlanText(pattern.measurementPlan);
  }
  if (elements.proposalPatternValueRowsInput) {
    elements.proposalPatternValueRowsInput.value = formatValueTableRowsText(pattern.valueTable?.rows);
  }
  if (elements.proposalPatternColItemCheck) elements.proposalPatternColItemCheck.checked = pattern.valueTable?.columns?.item !== false;
  if (elements.proposalPatternColQuantityCheck) elements.proposalPatternColQuantityCheck.checked = pattern.valueTable?.columns?.quantity !== false;
  if (elements.proposalPatternColUnitPriceCheck) elements.proposalPatternColUnitPriceCheck.checked = pattern.valueTable?.columns?.unitPrice !== false;
  if (elements.proposalPatternColTotalCheck) elements.proposalPatternColTotalCheck.checked = pattern.valueTable?.columns?.total !== false;
}

function renderProposalPatternEditors() {
  renderProposalPatternSelect();
  renderProposalPatternEditor();
}

function addProposalPattern() {
  const id = normalizeProposalPatternId(elements.proposalPatternNewIdInput?.value);
  const nome = String(elements.proposalPatternNewNameInput?.value || '').trim();
  if (!id) {
    setProposalPatternStatus('Informe o ID do novo padrão.', true);
    return;
  }
  if (!nome) {
    setProposalPatternStatus('Informe o nome do novo padrão.', true);
    return;
  }
  if (proposalPatternIdExists(id)) {
    setProposalPatternStatus(`Já existe um padrão com ID "${id}".`, true);
    return;
  }

  proposalPatternDraft.patterns.push(buildEmptyProposalPattern(id, nome));
  proposalPatternUiState.selectedPatternId = id;

  if (elements.proposalPatternNewIdInput) elements.proposalPatternNewIdInput.value = '';
  if (elements.proposalPatternNewNameInput) elements.proposalPatternNewNameInput.value = '';
  setProposalPatternStatus('');
  renderProposalPatternEditors();
}

function deleteSelectedProposalPattern() {
  const pattern = getSelectedProposalPattern();
  if (!pattern) return;
  const confirmed = window.confirm(`Excluir o padrão "${pattern.id} - ${pattern.nome}"?`);
  if (!confirmed) return;

  proposalPatternDraft.patterns = (proposalPatternDraft.patterns || [])
    .filter((item) => String(item.id || '') !== String(pattern.id || ''));
  ensureProposalPatternSelection();
  renderProposalPatternEditors();
  setProposalPatternStatus('');
}

function renameSelectedProposalPatternId() {
  const pattern = getSelectedProposalPattern();
  if (!pattern || !elements.proposalPatternIdInput) return;
  const nextId = normalizeProposalPatternId(elements.proposalPatternIdInput.value);
  if (!nextId) {
    elements.proposalPatternIdInput.value = pattern.id || '';
    setProposalPatternStatus('ID do padrão não pode ser vazio.', true);
    return;
  }
  if (proposalPatternIdExists(nextId, pattern.id)) {
    elements.proposalPatternIdInput.value = pattern.id || '';
    setProposalPatternStatus(`Já existe um padrão com ID "${nextId}".`, true);
    return;
  }
  pattern.id = nextId;
  proposalPatternUiState.selectedPatternId = nextId;
  renderProposalPatternEditors();
  setProposalPatternStatus('');
}

function renameSelectedProposalPatternName() {
  const pattern = getSelectedProposalPattern();
  if (!pattern || !elements.proposalPatternNameInput) return;
  const nextName = String(elements.proposalPatternNameInput.value || '').trim();
  if (!nextName) {
    elements.proposalPatternNameInput.value = pattern.nome || '';
    setProposalPatternStatus('Nome do padrão não pode ser vazio.', true);
    return;
  }
  pattern.nome = nextName;
  renderProposalPatternEditors();
  setProposalPatternStatus('');
}

function syncSelectedProposalPatternFromForm() {
  const pattern = getSelectedProposalPattern();
  if (!pattern) return;
  ensureProposalPatternShape(pattern);

  pattern.proposalType = String(elements.proposalPatternTypeInput?.value || '').trim();
  pattern.descricaoResumida = String(elements.proposalPatternDescricaoInput?.value || '').trim();
  pattern.servicoDesc = String(elements.proposalPatternServicoInput?.value || '').trim();
  pattern.objetivo = String(elements.proposalPatternObjetivoInput?.value || '').trim();
  pattern.metodologiaIntro = String(elements.proposalPatternMetodologiaIntroInput?.value || '').trim();
  pattern.organograma = String(elements.proposalPatternOrganogramaInput?.value || '').trim();
  pattern.escopo = normalizeMultilineText(elements.proposalPatternEscopoInput?.value);
  pattern.foraEscopo = normalizeMultilineText(elements.proposalPatternForaEscopoInput?.value);
  pattern.metodologiaEtapas = normalizeMultilineText(elements.proposalPatternMetodologiaEtapasInput?.value);
  pattern.entregaveis = normalizeMultilineText(elements.proposalPatternEntregaveisInput?.value);
  pattern.premissas = normalizeMultilineText(elements.proposalPatternPremissasInput?.value);
  pattern.subcontratacao = normalizeMultilineText(elements.proposalPatternSubcontratacaoInput?.value);
  pattern.episConsiderados = normalizeMultilineText(elements.proposalPatternEpisInput?.value);
  pattern.responsabilidadesIsq = normalizeMultilineText(elements.proposalPatternRespIsqInput?.value);
  pattern.responsabilidadesCliente = normalizeMultilineText(elements.proposalPatternRespClienteInput?.value);
  pattern.prazoExecucao = String(elements.proposalPatternPrazoExecucaoInput?.value || '').trim();
  pattern.diasMobilizacao = String(elements.proposalPatternDiasMobilizacaoInput?.value || '').trim();
  pattern.prazoContrato = String(elements.proposalPatternPrazoContratoInput?.value || '').trim();
  pattern.jornada = String(elements.proposalPatternJornadaInput?.value || '').trim();
  pattern.prazoPagamentoDias = String(elements.proposalPatternPrazoPagamentoInput?.value || '').trim();
  pattern.validadePropostaDias = String(elements.proposalPatternValidadeInput?.value || '').trim();
  pattern.prazoAvaliacaoDocumentosDias = String(elements.proposalPatternPrazoAvaliacaoInput?.value || '').trim();
  pattern.indiceReajuste = String(elements.proposalPatternIndiceReajusteInput?.value || '').trim();
  pattern.jurosMultas = String(elements.proposalPatternJurosMultasInput?.value || '').trim();

  pattern.measurementPlan = parseMeasurementPlanText(elements.proposalPatternMeasurementPlanInput?.value);

  if (!pattern.valueTable || typeof pattern.valueTable !== 'object' || Array.isArray(pattern.valueTable)) {
    pattern.valueTable = { columns: {}, rows: [] };
  }
  pattern.valueTable.columns = {
    item: Boolean(elements.proposalPatternColItemCheck?.checked),
    quantity: Boolean(elements.proposalPatternColQuantityCheck?.checked),
    unitPrice: Boolean(elements.proposalPatternColUnitPriceCheck?.checked),
    total: Boolean(elements.proposalPatternColTotalCheck?.checked),
  };
  const enabledColumns = Object.values(pattern.valueTable.columns).filter(Boolean).length;
  if (!enabledColumns) pattern.valueTable.columns.item = true;
  pattern.valueTable.rows = parseValueTableRowsText(elements.proposalPatternValueRowsInput?.value);
  setProposalPatternStatus('');
}

function validateProposalPatternsBeforeSave() {
  const schemaVersion = String(proposalPatternDraft.schemaVersion || '').trim();
  if (!schemaVersion) {
    return 'schemaVersion não pode ficar vazio.';
  }
  if (!Array.isArray(proposalPatternDraft.patterns) || proposalPatternDraft.patterns.length === 0) {
    return 'Adicione ao menos um padrão de proposta.';
  }
  const seen = new Set();
  for (const pattern of proposalPatternDraft.patterns) {
    const id = normalizeProposalPatternId(pattern?.id);
    const nome = String(pattern?.nome || '').trim();
    if (!id) return 'Todos os padrões precisam de ID.';
    if (!nome) return `O padrão "${id}" precisa de nome.`;
    const key = id.toLowerCase();
    if (seen.has(key)) return `ID duplicado: "${id}".`;
    seen.add(key);
  }
  return '';
}

async function loadProposalPatternEditors() {
  setProposalPatternButtonsDisabled(true);
  setProposalPatternStatus('Carregando padrões de proposta...');
  try {
    const payload = await apiService.data('/admin/proposal-patterns', { method: 'GET' });
    proposalPatternDraft = normalizeProposalPatternDraft(payload);
    proposalPatternUiState = { selectedPatternId: '' };
    renderProposalPatternEditors();
    setProposalPatternStatus('Padrões carregados.');
  } catch (error) {
    setProposalPatternStatus(error.message || 'Erro ao carregar padrões de proposta.', true);
    console.error('[admin] Falha ao carregar padrões de proposta', error);
  } finally {
    setProposalPatternButtonsDisabled(false);
  }
}

async function saveProposalPatternEditors() {
  const validationError = validateProposalPatternsBeforeSave();
  if (validationError) {
    setProposalPatternStatus(validationError, true);
    return;
  }
  setProposalPatternButtonsDisabled(true);
  setProposalPatternStatus('Salvando padrões de proposta...');
  try {
    const response = await apiService.data('/admin/proposal-patterns', {
      method: 'PUT',
      body: deepClone(proposalPatternDraft),
    });
    if (response?.proposalPatterns) {
      proposalPatternDraft = normalizeProposalPatternDraft(response.proposalPatterns);
      ensureProposalPatternSelection();
      renderProposalPatternEditors();
    }
    setProposalPatternStatus(`Padrões salvos. Total: ${proposalPatternDraft.patterns.length}.`);
  } catch (error) {
    setProposalPatternStatus(error.message || 'Erro ao salvar padrões de proposta.', true);
    console.error('[admin] Falha ao salvar padrões de proposta', error);
  } finally {
    setProposalPatternButtonsDisabled(false);
  }
}

function setupProposalPatternEditors() {
  elements.proposalPatternReloadBtn?.addEventListener('click', loadProposalPatternEditors);
  elements.proposalPatternSaveBtn?.addEventListener('click', saveProposalPatternEditors);
  elements.proposalPatternAddBtn?.addEventListener('click', addProposalPattern);
  elements.proposalPatternDeleteBtn?.addEventListener('click', deleteSelectedProposalPattern);

  elements.proposalPatternSelect?.addEventListener('change', () => {
    proposalPatternUiState.selectedPatternId = String(elements.proposalPatternSelect?.value || '');
    renderProposalPatternEditors();
  });

  elements.proposalPatternIdInput?.addEventListener('change', renameSelectedProposalPatternId);
  elements.proposalPatternNameInput?.addEventListener('change', renameSelectedProposalPatternName);

  elements.proposalPatternNewIdInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addProposalPattern();
  });
  elements.proposalPatternNewNameInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addProposalPattern();
  });

  [
    elements.proposalPatternTypeInput,
    elements.proposalPatternDescricaoInput,
    elements.proposalPatternServicoInput,
    elements.proposalPatternObjetivoInput,
    elements.proposalPatternMetodologiaIntroInput,
    elements.proposalPatternEscopoInput,
    elements.proposalPatternForaEscopoInput,
    elements.proposalPatternMetodologiaEtapasInput,
    elements.proposalPatternEntregaveisInput,
    elements.proposalPatternPremissasInput,
    elements.proposalPatternSubcontratacaoInput,
    elements.proposalPatternEpisInput,
    elements.proposalPatternOrganogramaInput,
    elements.proposalPatternRespIsqInput,
    elements.proposalPatternRespClienteInput,
    elements.proposalPatternPrazoExecucaoInput,
    elements.proposalPatternDiasMobilizacaoInput,
    elements.proposalPatternPrazoContratoInput,
    elements.proposalPatternJornadaInput,
    elements.proposalPatternPrazoPagamentoInput,
    elements.proposalPatternValidadeInput,
    elements.proposalPatternPrazoAvaliacaoInput,
    elements.proposalPatternIndiceReajusteInput,
    elements.proposalPatternJurosMultasInput,
    elements.proposalPatternMeasurementPlanInput,
    elements.proposalPatternValueRowsInput,
    elements.proposalPatternColItemCheck,
    elements.proposalPatternColQuantityCheck,
    elements.proposalPatternColUnitPriceCheck,
    elements.proposalPatternColTotalCheck,
  ].forEach((el) => el?.addEventListener('change', syncSelectedProposalPatternFromForm));
}

function setProposalDocumentUploadButtonsDisabled(disabled) {
  PROPOSAL_DOCUMENT_ADMIN_CATEGORIES.forEach((category) => {
    const refs = getProposalDocumentElements(category.key);
    if (refs.uploadBtn) refs.uploadBtn.disabled = disabled;
  });
}

function renderProposalDocumentAdminTables() {
  PROPOSAL_DOCUMENT_ADMIN_CATEGORIES.forEach((category) => {
    const refs = getProposalDocumentElements(category.key);
    const tableBody = refs.tableBody;
    if (!tableBody) return;

    const current = getProposalDocumentCategoryDraft(category.key);
    const documents = Array.isArray(current?.documents) ? current.documents : [];
    tableBody.innerHTML = '';

    if (!documents.length) {
      const row = document.createElement('tr');
      row.innerHTML = '<td colspan="3" class="muted">Nenhum arquivo cadastrado.</td>';
      tableBody.appendChild(row);
      return;
    }

    documents.forEach((documentItem) => {
      const row = document.createElement('tr');

      const nameCell = document.createElement('td');
      nameCell.textContent = documentItem.name || documentItem.filename;

      const kindCell = document.createElement('td');
      kindCell.textContent = `${formatProposalDocumentKind(documentItem.kind)}${documentItem.source === 'legacy' ? ' (legado)' : ''}`;

      const actionsCell = document.createElement('td');
      if (documentItem.deletable !== false) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn danger';
        removeBtn.dataset.removeProposalDoc = category.key;
        removeBtn.dataset.filename = documentItem.filename;
        removeBtn.textContent = 'Excluir';
        actionsCell.appendChild(removeBtn);
      } else {
        actionsCell.textContent = 'Somente leitura';
      }

      row.append(nameCell, kindCell, actionsCell);
      tableBody.appendChild(row);
    });
  });
}

async function loadProposalDocumentEditors() {
  try {
    const payload = await apiService.data('/admin/proposal-documents', { method: 'GET' });
    proposalDocumentDraft = normalizeProposalDocumentDraft(payload);
    renderProposalDocumentAdminTables();
  } catch (error) {
    setProposalPatternStatus(error.message || 'Erro ao carregar documentos da proposta.', true);
    console.error('[admin] Falha ao carregar documentos da proposta', error);
  }
}

async function uploadProposalDocuments(categoryKey) {
  const refs = getProposalDocumentElements(categoryKey);
  const category = getProposalDocumentCategoryConfig(categoryKey);
  const files = Array.from(refs.input?.files || []);
  if (!category || !files.length) {
    setProposalPatternStatus('Selecione ao menos um arquivo para envio.', true);
    return;
  }

  setProposalDocumentUploadButtonsDisabled(true);
  setProposalPatternStatus(`Enviando arquivos de ${category.label}...`);
  try {
    for (const file of files) {
      const formData = new FormData();
      formData.append('file', file);
      await apiService.data(`/admin/proposal-documents/${category.key}`, {
        method: 'POST',
        body: formData,
      });
    }
    if (refs.input) refs.input.value = '';
    await loadProposalDocumentEditors();
    setProposalPatternStatus(`Arquivos de ${category.label} enviados.`);
  } catch (error) {
    setProposalPatternStatus(error.message || 'Erro ao enviar documento.', true);
    console.error('[admin] Falha ao enviar documento da proposta', error);
  } finally {
    setProposalDocumentUploadButtonsDisabled(false);
  }
}

async function deleteProposalDocument(categoryKey, filename) {
  const category = getProposalDocumentCategoryConfig(categoryKey);
  if (!category || !filename) return;
  const confirmed = window.confirm(`Excluir o arquivo "${filename}" de ${category.label}?`);
  if (!confirmed) return;

  setProposalDocumentUploadButtonsDisabled(true);
  setProposalPatternStatus(`Removendo arquivo de ${category.label}...`);
  try {
    await apiService.data(`/admin/proposal-documents/${category.key}/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
    });
    await loadProposalDocumentEditors();
    setProposalPatternStatus(`Arquivo removido de ${category.label}.`);
  } catch (error) {
    setProposalPatternStatus(error.message || 'Erro ao remover documento.', true);
    console.error('[admin] Falha ao remover documento da proposta', error);
  } finally {
    setProposalDocumentUploadButtonsDisabled(false);
  }
}

function setupProposalDocumentEditors() {
  PROPOSAL_DOCUMENT_ADMIN_CATEGORIES.forEach((category) => {
    const refs = getProposalDocumentElements(category.key);
    refs.uploadBtn?.addEventListener('click', () => {
      uploadProposalDocuments(category.key);
    });
    refs.tableBody?.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest('[data-remove-proposal-doc]') : null;
      if (!(button instanceof HTMLButtonElement)) return;
      deleteProposalDocument(button.dataset.removeProposalDoc, button.dataset.filename);
    });
  });
}

function toAssistantSafeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function escapeAssistantAttribute(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeAssistantSettingsDraft(payload = {}) {
  const source = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  const mdRaw = source.md && typeof source.md === 'object' && !Array.isArray(source.md) ? source.md : {};
  const rawItems = Array.isArray(mdRaw.items) ? mdRaw.items : [];
  const seen = new Set();
  const items = rawItems
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const key = toAssistantSafeKey(item.key);
      if (!key || seen.has(key)) return null;
      seen.add(key);
      const label = String(item.label || '').trim() || key;
      const group = toAssistantSafeKey(item.group);
      return { key, label, group: group || '' };
    })
    .filter(Boolean);

  return {
    schemaVersion: String(source.schemaVersion || 'assistant-settings-v1').trim() || 'assistant-settings-v1',
    md: {
      briefingKey: toAssistantSafeKey(mdRaw.briefingKey) || 'briefing',
      responseField: toAssistantSafeKey(mdRaw.responseField) || 'resposta',
      statusField: toAssistantSafeKey(mdRaw.statusField) || 'status',
      statusValues: ['ok', 'x'],
      items,
    },
  };
}

function getAssistantMdItems() {
  const md = assistantSettingsDraft?.md;
  if (!md || typeof md !== 'object') return [];
  return Array.isArray(md.items) ? md.items : [];
}

function renderAssistantMdItemsEditor() {
  const tbody = elements.assistantMdItemsTableBody;
  if (!tbody) return;
  const items = getAssistantMdItems();
  if (!items.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="muted">Nenhum item configurado.</td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = items.map((item, index) => `
    <tr data-assistant-md-row-index="${index}">
      <td><input type="text" data-assistant-md-field="key" value="${escapeAssistantAttribute(item.key)}"></td>
      <td><input type="text" data-assistant-md-field="label" value="${escapeAssistantAttribute(item.label)}"></td>
      <td><input type="text" data-assistant-md-field="group" value="${escapeAssistantAttribute(item.group || '')}"></td>
      <td><button type="button" class="btn danger sm" data-assistant-md-remove="${index}">Excluir</button></td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-assistant-md-field]').forEach((inputEl) => {
    inputEl.addEventListener('change', (event) => {
      const rowEl = event.currentTarget.closest('[data-assistant-md-row-index]');
      if (!rowEl) return;
      const rowIndex = Number(rowEl.getAttribute('data-assistant-md-row-index'));
      if (!Number.isInteger(rowIndex) || rowIndex < 0) return;
      const field = String(event.currentTarget.getAttribute('data-assistant-md-field') || '').trim();
      const current = getAssistantMdItems()[rowIndex];
      if (!current) return;

      if (field === 'key') current.key = toAssistantSafeKey(event.currentTarget.value) || current.key;
      if (field === 'group') current.group = toAssistantSafeKey(event.currentTarget.value);
      if (field === 'label') current.label = String(event.currentTarget.value || '').trim() || current.key;

      renderAssistantMdItemsEditor();
    });
  });

  tbody.querySelectorAll('[data-assistant-md-remove]').forEach((buttonEl) => {
    buttonEl.addEventListener('click', () => {
      const rowIndex = Number(buttonEl.getAttribute('data-assistant-md-remove'));
      if (!Number.isInteger(rowIndex) || rowIndex < 0) return;
      const itemsRef = getAssistantMdItems();
      itemsRef.splice(rowIndex, 1);
      renderAssistantMdItemsEditor();
    });
  });
}

function addAssistantMdItem() {
  const keyInput = elements.assistantMdItemKeyInput;
  const labelInput = elements.assistantMdItemLabelInput;
  const groupInput = elements.assistantMdItemGroupInput;
  const key = toAssistantSafeKey(keyInput?.value);
  const label = String(labelInput?.value || '').trim();
  const group = toAssistantSafeKey(groupInput?.value);
  if (!key) {
    setAssistantSettingsStatus('Informe uma chave valida para o item.', true);
    return;
  }
  const items = getAssistantMdItems();
  if (items.some((item) => String(item.key || '') === key)) {
    setAssistantSettingsStatus(`Ja existe item com chave "${key}".`, true);
    return;
  }
  items.push({
    key,
    label: label || key,
    group: group || '',
  });
  if (keyInput) keyInput.value = '';
  if (labelInput) labelInput.value = '';
  if (groupInput) groupInput.value = '';
  setAssistantSettingsStatus('');
  renderAssistantMdItemsEditor();
}

function validateAssistantSettingsBeforeSave() {
  const items = getAssistantMdItems();
  if (!items.length) return 'Adicione ao menos um item para avaliacao do MD.';
  const seen = new Set();
  for (const item of items) {
    const key = toAssistantSafeKey(item?.key);
    if (!key) return 'Todos os itens precisam de chave valida.';
    if (seen.has(key)) return `Chave duplicada: "${key}".`;
    seen.add(key);
    item.key = key;
    item.group = toAssistantSafeKey(item?.group);
    item.label = String(item?.label || '').trim() || key;
  }
  return '';
}

async function loadAssistantSettingsEditor() {
  setAssistantButtonsDisabled(true);
  setAssistantSettingsStatus('Carregando configuracoes do assistente...');
  try {
    const payload = await apiService.data('/admin/assistant-settings', { method: 'GET' });
    assistantSettingsDraft = normalizeAssistantSettingsDraft(payload);
    renderAssistantMdItemsEditor();
    setAssistantSettingsStatus(`Configuracoes carregadas. Itens do MD: ${getAssistantMdItems().length}.`);
  } catch (error) {
    setAssistantSettingsStatus(error.message || 'Erro ao carregar configuracoes do assistente.', true);
    console.error('[admin] Falha ao carregar configuracoes do assistente', error);
  } finally {
    setAssistantButtonsDisabled(false);
  }
}

async function saveAssistantSettingsEditor() {
  const validationError = validateAssistantSettingsBeforeSave();
  if (validationError) {
    setAssistantSettingsStatus(validationError, true);
    return;
  }
  setAssistantButtonsDisabled(true);
  setAssistantSettingsStatus('Salvando configuracoes do assistente...');
  try {
    const response = await apiService.data('/admin/assistant-settings', {
      method: 'PUT',
      body: deepClone(assistantSettingsDraft),
    });
    assistantSettingsDraft = normalizeAssistantSettingsDraft(response?.assistantSettings || assistantSettingsDraft);
    renderAssistantMdItemsEditor();
    setAssistantSettingsStatus(`Configuracoes salvas. Itens do MD: ${getAssistantMdItems().length}.`);
  } catch (error) {
    setAssistantSettingsStatus(error.message || 'Erro ao salvar configuracoes do assistente.', true);
    console.error('[admin] Falha ao salvar configuracoes do assistente', error);
  } finally {
    setAssistantButtonsDisabled(false);
  }
}

function setupAssistantSettingsEditor() {
  elements.assistantSettingsReloadBtn?.addEventListener('click', loadAssistantSettingsEditor);
  elements.assistantSettingsSaveBtn?.addEventListener('click', saveAssistantSettingsEditor);
  elements.assistantMdItemAddBtn?.addEventListener('click', addAssistantMdItem);
  elements.assistantMdItemKeyInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addAssistantMdItem();
  });
  elements.assistantMdItemLabelInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addAssistantMdItem();
  });
  elements.assistantMdItemGroupInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addAssistantMdItem();
  });
}

async function exportHistogramJsons() {
  setHistogramJsonExportDisabled(true);
  setHistogramJsonExportStatus('Gerando exportacao IA das formacoes de preco...');
  try {
    const response = await apiService.raw('/data/admin/histogram-jsons-export', { method: 'GET' });
    const blob = await response.blob();
    const exportCount = Number(response.headers.get('x-export-count'));
    const fallbackDate = new Date().toISOString().slice(0, 10);
    const fileName = getDownloadFilenameFromResponse(response, `formacoes-preco-histogramas-ia-${fallbackDate}.json`);
    triggerBrowserDownload(blob, fileName);

    if (Number.isFinite(exportCount)) {
      setHistogramJsonExportStatus(`${exportCount} histograma${exportCount === 1 ? '' : 's'} exportado${exportCount === 1 ? '' : 's'} em formato IA.`);
    } else {
      setHistogramJsonExportStatus('Exportacao concluida com sucesso.');
    }
  } catch (error) {
    setHistogramJsonExportStatus(error.message || 'Erro ao exportar o JSON IA dos histogramas.', true);
    console.error('[admin] Falha ao exportar JSONs dos histogramas', error);
  } finally {
    setHistogramJsonExportDisabled(false);
  }
}

function setupHistogramJsonExport() {
  elements.histogramJsonExportBtn?.addEventListener('click', exportHistogramJsons);
  setHistogramJsonExportStatus('Exporte um arquivo resumido para IA com todos os histogramas salvos.');
}

fetch('shared/sidebar.html')
  .then((res) => res.text())
  .then(async (html) => {
    document.getElementById('sidebar-container').innerHTML = html;
    SidebarView.initialize();

    setupGreeting();
    setupPageAccessModal();

    if (ADMIN_PAGE_MODE === 'users') {
      setupFilters();
      setupCreateUserModal();
      setupCreateForm();
      setupActivityReport();
      setupActivityLogModal();
      setupActivityChartsModal();
    }
    if (ADMIN_PAGE_MODE === 'patterns') {
      setupPatternEditorModals();
      setupCatalogEditors();
      setupProposalPatternEditors();
      setupProposalDocumentEditors();
    }
    if (ADMIN_PAGE_MODE === 'general') {
      setupAssistantSettingsEditor();
      setupHistogramJsonExport();
    }

    const allowed = await ensureAdminAccess();
    if (!allowed) {
      window.location.href = '/public/dashboard.html';
      return;
    }

    elements.content?.removeAttribute('hidden');
    const jobs = [];
    if (ADMIN_PAGE_MODE === 'users') {
      jobs.push(loadTeamPolicies(), loadUsers(), loadActivityReport());
    }
    if (ADMIN_PAGE_MODE === 'patterns') {
      jobs.push(loadCatalogEditors(), loadProposalPatternEditors(), loadProposalDocumentEditors());
    }
    if (ADMIN_PAGE_MODE === 'general') {
      jobs.push(loadAssistantSettingsEditor());
    }
    await Promise.all(jobs);
  })
  .catch((error) => {
    console.error('[admin] Falha ao carregar sidebar', error);
  });
