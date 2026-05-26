import { router } from '../../router.js';
import { SidebarView } from '../shared/SidebarView.js';
import { state } from '../../state/tecproposal/index.js';
import { businessService } from '../../services/businessService.js';
import { apiService } from '../../services/apiService.js';
import { documentService } from '../../services/documentService.js';
import { runCalculations as runHistogramCalculations } from '../../state/histogram/calculator.js';
import { runCalculations as runCronogramCalculations } from '../../state/cronogram/calculator.js';
import { normalizeVersion, hydrateHistogramVersionsForCalc } from '../../utils/misc.js';
import { getInitialState as getCronogramInitialState } from '../../state/cronogram/schema.js';
import {
  A4_MM_HEIGHT,
  A4_MM_WIDTH,
  CUSTOM_ITEM_SECTION_KEYS,
  DEFAULT_COMMERCIAL_TERMS,
  DEFAULT_EXECUTION_TERMS,
  DEFAULT_PROPOSAL_COVER,
  DEFAULT_TECHNICIAN,
  EXPORT_SCALE,
  HEADER_FIELDS,
  PROPOSAL_CONTENT_ITEMS,
  PROPOSAL_DOCUMENT_CATEGORIES,
  PROPOSAL_FORM_SECTION_KEYS,
  PROPOSAL_INDEX_SECTIONS,
  PROPOSAL_PATTERN_FIELD_MAP,
  VALUE_TABLE_COLUMNS,
  VALUE_TABLE_COLUMN_LABELS,
} from './proposalConstants.js';
import {
  buildWysiwygToolbarHtml,
  escapeHtml,
  hasRichTextContent,
  initializeWysiwygWrapper,
  looksLikeHtml,
  sanitizeHtml,
  setRichText,
  syncEditorContent,
} from './proposalRichText.js';
import {
  calculateValueTableTotal,
  createMeasurementPlanRow,
  createValueTableRow,
  formatQuantity,
  getDefaultMeasurementPlanRows,
  getMeasurementPlanTotalPercent,
  normalizeMeasurementPlanRows,
  normalizeValueTable,
  parseNumberish,
  resolveValueTableRowTotal,
  roundMoney,
} from './proposalCommercialUtils.js';
import { createProposalPreviewPagination } from './proposalPreviewPagination.js';
import {
  renderPreviewCommercialSection,
  renderPreviewContactSection,
  renderPreviewCoverAndHeaderSection,
  renderPreviewNarrativeSection,
  renderPreviewUiSections,
  syncPreviewFormState,
} from './proposalPreviewRenderers.js';
import {
  setupInputBindings as bindProposalInputs,
  setupMeasurementPlanBindings as bindMeasurementPlanEditors,
  setupTeamBindings as bindProposalTeamSelectors,
  setupValueTableBindings as bindValueTableEditors,
  setupWysiwygEditors as bindProposalWysiwygEditors,
} from './proposalBindings.js';
import { createProposalExport } from './proposalExport.js';

// const defaultsBase = {
//   proposalNumber: '2025-001',
//   clientName: 'Cliente a definir',
//   emissionDate: new Date().toISOString().slice(0, 10),
//   solicitante: 'Solicitante identificado no MD',
//   solicitantePhone: '(00) 00000-0000',
//   solicitanteEmail: 'contato@cliente.com',
//   analista: 'Analista responsavel',
//   analistaPhone: '(00) 00000-0000',
//   analistaEmail: 'analista@isqbrasil.com.br',
//   tecnico: 'Vitor Limongi',
//   tecnicoPhone: '31 986990513',
//   tecnicoEmail: 'vlaraujo@isqbrasil.com.br',
//   descricaoResumida: 'Proposta comercial elaborada a partir do template padrao, ajustada conforme o MD do cliente.',
//   servicoDesc: 'Descricao do servico conforme MD e alinhamento com a contratante.',
//   objetivo: 'Apresentar a solucao tecnica e comercial para atendimento ao MD, garantindo conformidade com o padrao ISQ e mitigacao de riscos operacionais.',
//   metodologiaIntro: 'A execução seguira abordagem estruturada, alinhando planejamento, execução assistida e validacao conjunta com a contratante.',
//   prazoExecucao: '45 dias corridos',
//   diasMobilizacao: '7 dias',
//   prazoContrato: '12 meses',
//   jornada: '8h/dia - segunda a sexta',
//   valor: '125000'
// };

// function buildDefaults() {
//   return {
//     ...defaultsBase,
//     escopo: (listaPadrao.escopo || []).join('\n'),
//     foraEscopo: (listaPadrao.foraEscopo || []).join('\n'),
//     metodologiaEtapas: (listaPadrao.metodologiaEtapas || []).join('\n'),
//     entregaveis: (listaPadrao.entregaveis || []).join('\n'),
//     premissas: (listaPadrao.premissas || []).join('\n'),
//     responsabilidadesIsq: (listaPadrao.responsabilidadesIsq || []).join('\n'),
//     responsabilidadesCliente: (listaPadrao.responsabilidadesCliente || []).join('\n'),
//   };
// }

function parseList(value) {
  if (!value) return [];
  return value
    .split(/\n|;/)
    .map(item => item.trim())
    .filter(Boolean);
}

const autofillVersionKeys = new Set();
let businessContext = null;
let allUsers = [];
let commercialUsers = [];
let analystOptions = [];
let technicianOptions = [];
const OTHER_TEAM_MEMBER_OPTION = {
  id: '__other__',
  name: 'Outro',
  email: '',
  phone: '',
  source: 'other',
};
let proposalPatterns = [];
let proposalCoverOptions = [];
let proposalResumeOptions = [];
let proposalDocumentOptions = Object.create(null);
let proposalSettingsModal = null;
let proposalSettingsList = null;
let pendingCustomItemSectionKey = '';
let customItemModal = null;
let isImportingBusinessValues = false;
const proposalPreviewPagination = createProposalPreviewPagination({
  getState: () => state.getState(),
  indexSections: PROPOSAL_INDEX_SECTIONS,
  isProposalItemEnabled,
  normalizeText,
});
const proposalExport = createProposalExport({
  exportScale: EXPORT_SCALE,
  a4Width: A4_MM_WIDTH,
  a4Height: A4_MM_HEIGHT,
  paginateProposalSections: () => proposalPreviewPagination.paginateProposalSections(),
  getProposalHtmlFilename,
  getProposalPdfFilename,
});

function setSectionVisibility(sectionKey, visible) {
  const root = document.querySelector(`.proposal-section-page[data-section-root="true"][data-section-key="${sectionKey}"]`);
  if (!(root instanceof HTMLElement)) return;

  const isVisible = Boolean(visible);
  root.hidden = !isVisible;
  if (isVisible) {
    root.removeAttribute('data-hide-page-number');
    return;
  }

  root.dataset.hidePageNumber = 'true';
  document
    .querySelectorAll(`.proposal-section-page[data-generated-section-page="true"][data-section-key="${sectionKey}"]`)
    .forEach((page) => page.remove());
}

function resolveFieldPath(key) {
  if (['descricaoResumida', 'servicoDesc', 'objetivo', 'escopo', 'foraEscopo', 'entregaveis', 'premissas'].includes(key)) {
    return ['narrative', {
      descricaoResumida: 'briefDescription',
      servicoDesc: 'serviceDescription',
      objetivo: 'objetives',
      escopo: 'scope',
      foraEscopo: 'outOfScope',
      entregaveis: 'deliverables',
      premissas: 'assumptions'
    }[key]];
  }
  if (key === 'metodologiaIntro') {
    return ['others', 'methodologyIntro'];
  }
  if (key === 'metodologiaEtapas') {
    return ['others', 'methodologySteps'];
  }
  if (key === 'subcontratacao') {
    return ['others', 'subcontracting'];
  }
  if (key === 'episConsiderados') {
    return ['others', 'consideredEpis'];
  }
  if (key === 'anexos') {
    return ['others', 'attachments'];
  }
  if (key === 'organograma') {
    return ['others', 'organogram'];
  }
  if (['responsabilidadesIsq', 'responsabilidadesCliente'].includes(key)) {
    return ['responsabilities', key === 'responsabilidadesIsq' ? 'provider' : 'client'];
  }
  if (['prazoExecucao', 'diasMobilizacao', 'prazoContrato', 'valor'].includes(key)) {
    return ['commercial', {
      prazoExecucao: 'deadline',
      diasMobilizacao: 'mobilization',
      prazoContrato: 'contract',
      valor: 'price'
    }[key]];
  }
  if (['jornada', 'diariaIntegracao'].includes(key)) {
    return ['others', {
      jornada: 'jornada',
      diariaIntegracao: 'integrationDailyRate',
    }[key]];
  }
  if (key === 'businessTitle') {
    return ['others', 'businessTitle'];
  }
  if (key === 'proposalType') {
    return ['others', 'proposalType'];
  }
  if (['prazoPagamentoDias', 'validadePropostaDias', 'prazoAvaliacaoDocumentosDias', 'jurosMultas', 'indiceReajuste', 'notasComerciais'].includes(key)) {
    return ['others', {
      prazoPagamentoDias: 'paymentTermDays',
      validadePropostaDias: 'proposalValidityDays',
      prazoAvaliacaoDocumentosDias: 'documentEvaluationDays',
      jurosMultas: 'lateFees',
      indiceReajuste: 'reajusteIndex',
      notasComerciais: 'commercialNotes',
    }[key]];
  }
  if (['solicitante', 'solicitantePhone', 'solicitanteEmail'].includes(key)) {
    return ['requester', {
      solicitante: 'name',
      solicitantePhone: 'telephone',
      solicitanteEmail: 'email'
    }[key]];
  }
  if (['analista', 'analistaPhone', 'analistaEmail'].includes(key)) {
    return ['team', 'analyst', {
      analista: 'name',
      analistaPhone: 'phone',
      analistaEmail: 'email'
    }[key]];
  }
  if (['tecnico', 'tecnicoPhone', 'tecnicoEmail'].includes(key)) {
    return ['team', 'technician', {
      tecnico: 'name',
      tecnicoPhone: 'phone',
      tecnicoEmail: 'email'
    }[key]];
  }
  return null;
}

function updateStateForField(key, value) {
  if (HEADER_FIELDS.has(key)) {
    state.updateHeaderInfo(key, value);
    return;
  }
  const path = resolveFieldPath(key);
  if (path) {
    state.updateCurrentVersionField(path, value);
  }
}

function renderList(targetId, value, fallback) {
  const target = document.getElementById(targetId);
  if (!target) return;
  target.innerHTML = '';
  const items = parseList(value);
  if (!items.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = fallback;
    target.appendChild(li);
    return;
  }
  items.forEach(item => {
    const li = document.createElement('li');
    li.textContent = item;
    target.appendChild(li);
  });
}

function getProposalDocumentCategoryConfig(categoryKey) {
  return PROPOSAL_DOCUMENT_CATEGORIES.find((item) => item.key === String(categoryKey || '').trim()) || null;
}

function normalizeProposalDocumentOption(categoryKey, option) {
  const category = getProposalDocumentCategoryConfig(categoryKey);
  const id = normalizeText(option?.id || option?.filename || option?.name || option?.url);
  const url = normalizeText(option?.url);
  if (!category || !id || !url) return null;
  return {
    id,
    filename: normalizeText(option?.filename || id),
    name: normalizeText(option?.name || option?.filename || id) || category.label,
    url,
    kind: normalizeText(option?.kind || 'file') || 'file',
    category: category.key,
  };
}

function findProposalDocumentOption(categoryKey, value) {
  const categoryOptions = proposalDocumentOptions?.[categoryKey];
  const key = normalizeText(value);
  if (!key || !Array.isArray(categoryOptions)) return null;
  return categoryOptions.find((item) => (
    normalizeText(item.id) === key
    || normalizeText(item.filename) === key
    || normalizeText(item.url) === key
    || normalizeText(item.name) === key
  )) || null;
}

function normalizeProposalDocumentSelection(value) {
  const list = Array.isArray(value)
    ? value
    : (typeof value === 'string' ? parseList(value) : []);
  const unique = [];
  const seen = new Set();
  list.forEach((item) => {
    const key = normalizeText(item);
    if (!key || seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });
  return unique;
}

function getProposalDocumentCategoryState(version = {}, categoryKey) {
  const raw = version?.others?.proposalDocuments?.[categoryKey];
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return {
      enabled: Boolean(raw.enabled),
      selected: normalizeProposalDocumentSelection(raw.selected),
    };
  }
  if (categoryKey === 'curriculos') {
    return {
      enabled: Boolean(version?.others?.includeResumes),
      selected: normalizeProposalDocumentSelection(version?.others?.selectedResumes),
    };
  }
  return { enabled: false, selected: [] };
}

function getSelectedProposalDocumentsByCategory(version = {}, categoryKey) {
  const categoryState = getProposalDocumentCategoryState(version, categoryKey);
  if (!categoryState.enabled) return [];
  const selected = [];
  categoryState.selected.forEach((item) => {
    const option = findProposalDocumentOption(categoryKey, item);
    if (!option) return;
    if (selected.some((entry) => normalizeText(entry.id) === normalizeText(option.id))) return;
    selected.push(option);
  });
  return selected;
}

function hasSelectedProposalDocuments(version = {}) {
  return PROPOSAL_DOCUMENT_CATEGORIES.some((category) => (
    getSelectedProposalDocumentsByCategory(version, category.key).length > 0
  ));
}

function createProposalDocumentPage(option) {
  const page = document.createElement('article');
  page.className = 'proposal-sheet proposal-document-sheet';
  page.dataset.generatedProposalDocumentPage = 'true';
  page.dataset.sectionKey = 'curriculos';

  if (option.kind === 'image') {
    page.classList.add('proposal-sheet-image-full');
    const image = document.createElement('img');
    image.className = 'doc-section-image-full';
    image.src = option.url;
    image.alt = option.name ? `${option.category} - ${option.name}` : option.category;
    page.appendChild(image);
    return page;
  }

  const title = document.createElement('h3');
  title.className = 'proposal-document-sheet-title';
  title.textContent = option.name || option.filename || 'Documento';

  if (option.kind === 'pdf') {
    const frame = document.createElement('iframe');
    frame.className = 'proposal-document-sheet-frame';
    frame.src = option.url;
    frame.title = option.name || 'Documento PDF';
    page.append(title, frame);
    return page;
  }

  const text = document.createElement('p');
  text.className = 'muted';
  text.textContent = option.filename || option.name || 'Documento selecionado';
  page.append(title, text);
  return page;
}

function renderProposalDocumentPages(version = {}) {
  const preview = document.getElementById('proposalPreview');
  const documentsSection = preview?.querySelector('.proposal-section-page[data-section-root="true"][data-section-key="curriculos"]');
  const documentsBlocks = document.getElementById('bind-documentacaoRelevanteBlocks');
  if (!preview || !(documentsSection instanceof HTMLElement)) return;

  Array.from(preview.querySelectorAll('.proposal-document-sheet[data-generated-proposal-document-page="true"]'))
    .forEach((page) => page.remove());

  const grouped = PROPOSAL_DOCUMENT_CATEGORIES
    .map((category) => ({
      category,
      selected: getSelectedProposalDocumentsByCategory(version, category.key),
    }))
    .filter((entry) => entry.selected.length > 0);

  setSectionVisibility('curriculos', grouped.length > 0);

  if (documentsBlocks) {
    documentsBlocks.innerHTML = '';
    if (!grouped.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Nenhum documento selecionado.';
      documentsBlocks.appendChild(empty);
    } else {
      grouped.forEach(({ category, selected }) => {
        const block = document.createElement('div');
        block.className = 'doc-block';
        block.id = `bind-documents-${category.key}-list`;

        const title = document.createElement('h4');
        title.textContent = category.previewLabel;

        const list = document.createElement('ul');
        selected.forEach((option) => {
          const li = document.createElement('li');
          li.textContent = option.name || option.filename || option.id;
          list.appendChild(li);
        });

        block.append(title, list);
        documentsBlocks.appendChild(block);
      });
    }
  }

  if (!grouped.length) return;

  let insertionPoint = documentsSection;
  grouped.forEach(({ selected }) => {
    selected.forEach((option) => {
      const page = createProposalDocumentPage(option);
      insertionPoint.insertAdjacentElement('afterend', page);
      insertionPoint = page;
    });
  });
}

function renderResumePages(version = {}) {
  const preview = document.getElementById('proposalPreview');
  const curriculosSection = preview?.querySelector('.proposal-section-page[data-section-root="true"][data-section-key="curriculos"]');
  const curriculosList = document.getElementById('bind-curriculosList');
  if (!preview || !(curriculosSection instanceof HTMLElement)) return;

  Array.from(preview.querySelectorAll('.proposal-resume-sheet[data-generated-resume-page="true"]'))
    .forEach((page) => page.remove());

  const selected = getSelectedResumeOptions(version);
  const hasSelected = selected.length > 0;
  setSectionVisibility('curriculos', hasSelected);

  if (curriculosList) {
    curriculosList.innerHTML = '';
    if (!hasSelected) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Nenhum curriculo selecionado.';
      curriculosList.appendChild(li);
    } else {
      selected.forEach((option) => {
        const li = document.createElement('li');
        li.textContent = option.name || option.filename || option.id;
        curriculosList.appendChild(li);
      });
    }
  }

  if (!hasSelected) return;

  let insertionPoint = curriculosSection;
  selected.forEach((option) => {
    const page = document.createElement('article');
    page.className = 'proposal-sheet proposal-sheet-image-full proposal-resume-sheet';
    page.dataset.generatedResumePage = 'true';
    page.dataset.sectionKey = 'curriculos';

    const image = document.createElement('img');
    image.className = 'doc-section-image-full';
    image.src = option.url;
    image.alt = option.name ? `Curriculo - ${option.name}` : 'Curriculo';

    page.appendChild(image);
    insertionPoint.insertAdjacentElement('afterend', page);
    insertionPoint = page;
  });
}

function formatDate(value) {
  if (!value) return 'Data a definir';
  const isoMatch = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('pt-BR');
}

function formatProposalType(value) {
  const normalized = normalizeLookup(value);
  if (normalized === 'tecnica') return 'T\u00C9CNICA';
  if (normalized === 'comercial') return 'COMERCIAL';
  if (normalized === 'tecnica comercial') return 'T\u00C9CNICA COMERCIAL';
  return normalizeText(value).toUpperCase();
}

function formatMoney(value, fallback = 'Definir valor') {
  if (value === null || value === undefined || value === '') return fallback;
  const numeric = typeof value === 'number' ? value : parseNumberish(value);
  if (!Number.isFinite(numeric)) return fallback;
  return numeric.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeLookup(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function formatUserName(user) {
  if (!user) return '';
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return full || normalizeText(user.name || user.email);
}

function getUserPhone(user) {
  return getUserPhones(user).join(' / ');
}

function getUserPhones(user) {
  const direct = Array.isArray(user?.phones) ? user.phones : [];
  const nested = Array.isArray(user?.others?.phones) ? user.others.phones : [];
  const fallbacks = [
    user?.phone,
    user?.telephone,
    user?.others?.phone,
    user?.others?.telephone,
  ];
  const unique = new Set();
  [...direct, ...nested, ...fallbacks].forEach((entry) => {
    const normalized = normalizeText(entry).replace(/\s+/g, ' ').slice(0, 40);
    if (normalized) unique.add(normalized);
  });
  return Array.from(unique);
}

function isCommercialUser(user) {
  return normalizeLookup(user?.team || user?.others?.team) === 'comercial';
}

function isTechnicianUser(user) {
  const team = normalizeLookup(user?.team || user?.others?.team);
  return team === 'engenharia' || team === 'operacoes';
}

function getProposalVisibilityMap(version = {}) {
  const raw = version?.others?.proposalVisibility;
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

function isProposalItemEnabled(version, key) {
  const visibility = getProposalVisibilityMap(version);
  return visibility[key] !== false;
}

function setProposalItemVisibility(key, enabled) {
  const currentState = state.getState();
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const next = {
    ...getProposalVisibilityMap(version),
    [key]: Boolean(enabled),
  };
  state.updateCurrentVersionField(['others', 'proposalVisibility'], next);
}

function getCollapsedFormSections(version = {}) {
  const raw = version?.others?.collapsedFormSections;
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

function isFormSectionCollapsed(version, sectionKey) {
  return Boolean(getCollapsedFormSections(version)[sectionKey]);
}

function setFormSectionCollapsed(sectionKey, collapsed) {
  const currentState = state.getState();
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const next = {
    ...getCollapsedFormSections(version),
    [sectionKey]: Boolean(collapsed),
  };
  state.updateCurrentVersionField(['others', 'collapsedFormSections'], next);
}

function getCustomSectionItems(version = {}, sectionKey) {
  const raw = version?.others?.customSectionItems;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const list = Array.isArray(raw[sectionKey]) ? raw[sectionKey] : [];
  return list
    .map((item, index) => ({
      id: normalizeText(item?.id) || `custom_${sectionKey}_${index + 1}`,
      title: normalizeText(item?.title) || 'Novo item',
      content: String(item?.content || ''),
    }))
    .filter((item) => item.title || item.content);
}

function setCustomSectionItems(sectionKey, items = []) {
  const currentState = state.getState();
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const raw = version?.others?.customSectionItems;
  const next = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
  const normalizedItems = items.map((item, index) => ({
    id: normalizeText(item?.id) || `custom_${sectionKey}_${index + 1}`,
    title: normalizeText(item?.title) || `Item ${index + 1}`,
    content: String(item?.content || ''),
  }));
  if (normalizedItems.length) {
    next[sectionKey] = normalizedItems;
  } else {
    delete next[sectionKey];
  }
  state.updateCurrentVersionField(['others', 'customSectionItems'], next);
}

function removeCustomItem(sectionKey, itemId) {
  const currentState = state.getState();
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const current = getCustomSectionItems(version, sectionKey);
  const next = current.filter((entry) => entry.id !== itemId);
  setCustomSectionItems(sectionKey, next);

  const visibilityKey = buildCustomItemVisibilityKey(sectionKey, itemId);
  const rawVisibility = getProposalVisibilityMap(version);
  if (Object.prototype.hasOwnProperty.call(rawVisibility, visibilityKey)) {
    const nextVisibility = { ...rawVisibility };
    delete nextVisibility[visibilityKey];
    state.updateCurrentVersionField(['others', 'proposalVisibility'], nextVisibility);
  }
}

function buildCustomItemVisibilityKey(sectionKey, itemId) {
  return `custom:${sectionKey}:${itemId}`;
}

function createCustomItemId(sectionKey) {
  return `custom_${sectionKey}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function getProposalContentItems(version = {}) {
  const items = [...PROPOSAL_CONTENT_ITEMS];
  CUSTOM_ITEM_SECTION_KEYS.forEach((sectionKey) => {
    getCustomSectionItems(version, sectionKey).forEach((item) => {
      items.push(Object.freeze({
        key: buildCustomItemVisibilityKey(sectionKey, item.id),
        label: item.title,
        sectionKey,
      }));
    });
  });
  return items;
}

function normalizeOrganogramLevels(rawLevels) {
  if (!Array.isArray(rawLevels)) return [];
  return rawLevels
    .map((level, index) => {
      const boxes = Array.isArray(level?.boxes)
        ? level.boxes
          .map((box) => normalizeText(box?.title))
          .filter(Boolean)
        : [];
      return boxes.length ? { level: index + 1, boxes } : null;
    })
    .filter(Boolean);
}

function buildOrganogramHtml(levels = []) {
  if (!levels.length) return '';
  return levels.map((level) => {
    const items = level.boxes.map((box) => `<li>${escapeHtml(box)}</li>`).join('');
    return `<p><strong>Nível ${level.level}</strong></p><ul>${items}</ul>`;
  }).join('');
}

function getBusinessOrganogramLevels(business) {
  const selectedId = normalizeText(business?.others?.organograms?.selectedId);
  const items = Array.isArray(business?.others?.organograms?.items) ? business.others.organograms.items : [];
  const selected = items.find((item) => normalizeText(item?.id) === selectedId) || items[0];
  if (selected?.levels) return normalizeOrganogramLevels(selected.levels);
  return normalizeOrganogramLevels(business?.others?.organogram?.levels);
}

function findCommercialUserByIdentity({ id, name, email } = {}) {
  const safeId = normalizeText(id);
  const safeName = normalizeLookup(name);
  const safeEmail = normalizeLookup(email);
  return commercialUsers.find((user) => {
    if (safeId && String(user._id || '') === safeId) return true;
    if (safeEmail && normalizeLookup(user.email) === safeEmail) return true;
    if (safeName && normalizeLookup(formatUserName(user)) === safeName) return true;
    return false;
  }) || null;
}

function getValueTableFromVersion(version, context = {}) {
  return normalizeValueTable(version?.others?.valueTable, { version, ...context });
}

function getValueTableContext(version = {}) {
  return {
    version,
    businessDealTitle: normalizeText(version?.others?.businessTitle || businessContext?.ploomesDealTitle || businessContext?.title),
    businessAmount: resolveDisplayedAmount(version, businessContext),
  };
}

function getCurrentValueTableState() {
  const currentState = state.getState();
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  return getValueTableFromVersion(version, getValueTableContext(version));
}

function getCurrentMeasurementPlanState() {
  const currentState = state.getState();
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  return getMeasurementPlanFromVersion(version);
}

function getMeasurementPlanFromVersion(version = {}) {
  const rows = normalizeMeasurementPlanRows(version?.others?.measurementPlan);
  return rows.length ? rows : getDefaultMeasurementPlanRows();
}

function commitMeasurementPlan(rows = []) {
  const normalizedRows = normalizeMeasurementPlanRows(rows);
  const safeRows = normalizedRows.length ? normalizedRows : getDefaultMeasurementPlanRows();
  state.updateCurrentVersionField(['others', 'measurementPlan'], safeRows);
}

function renderMeasurementPlanPreview(rows = []) {
  const target = document.getElementById('bind-measurementPlan');
  if (!target) return;
  target.innerHTML = '';

  const safeRows = Array.isArray(rows) ? rows : [];
  if (!safeRows.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'Plano de medi\u00E7\u00E3o n\u00E3o definido.';
    target.appendChild(li);
    return;
  }

  safeRows.forEach((row) => {
    const li = document.createElement('li');
    const percent = parseNumberish(row.percent);
    const stage = normalizeText(row.stage);
    if (Number.isFinite(percent) && stage) {
      li.textContent = `${percent}% ${stage}`;
    } else if (stage) {
      li.textContent = stage;
    } else if (Number.isFinite(percent)) {
      li.textContent = `${percent}%`;
    } else {
      li.textContent = '-';
    }
    target.appendChild(li);
  });
}

function renderMeasurementPlanEditor(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  const rows = getMeasurementPlanFromVersion(version);
  const tableBody = document.getElementById('measurementPlanTableBody');
  if (!tableBody) return;

  tableBody.innerHTML = '';

  rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.dataset.measurementRowId = row.id;

    const stageTd = document.createElement('td');
    const stageInput = document.createElement('input');
    stageInput.type = 'text';
    stageInput.value = row.stage || '';
    stageInput.dataset.measurementRowId = row.id;
    stageInput.dataset.measurementCol = 'stage';
    stageTd.appendChild(stageInput);
    tr.appendChild(stageTd);

    const percentTd = document.createElement('td');
    percentTd.className = 'num';
    const percentInput = document.createElement('input');
    percentInput.type = 'number';
    percentInput.step = '0.01';
    percentInput.min = '0';
    percentInput.value = Number.isFinite(parseNumberish(row.percent)) ? String(parseNumberish(row.percent)) : '';
    percentInput.dataset.measurementRowId = row.id;
    percentInput.dataset.measurementCol = 'percent';
    percentTd.appendChild(percentInput);
    tr.appendChild(percentTd);

    const actionTd = document.createElement('td');
    actionTd.className = 'measurement-editor-actions-col';
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'measurement-editor-row-remove';
    removeButton.dataset.removeMeasurementRow = row.id;
    removeButton.textContent = 'Remover';
    actionTd.appendChild(removeButton);
    tr.appendChild(actionTd);

    tableBody.appendChild(tr);
  });

  updateMeasurementPlanHint(rows);
}

function updateMeasurementPlanHint(rows = []) {
  const hint = document.getElementById('measurementPlanHint');
  if (!hint) return;
  const totalPercent = getMeasurementPlanTotalPercent(rows);
  hint.textContent = `Total do plano: ${totalPercent}%`;
}

function buildCalcVersionsForDocument(type, versions, hasCalcData = true) {
  const list = Array.isArray(versions) ? versions : [];

  if (type === 'histogram') {
    if (!list.length) return [];
    const source = hasCalcData ? list : list.map(version => normalizeVersion(version));
    return hydrateHistogramVersionsForCalc(source);
  }

  if (type === 'cronogram') {
    if (list.length) return list;
    const fallback = getCronogramInitialState()?.versions?.[0];
    return fallback ? [fallback] : [];
  }

  return list;
}

function resolveSelectedVersionIndex(documentData, versions) {
  if (!Array.isArray(versions) || !versions.length) return 0;

  const consolidatedRaw = documentData?.consolidated;
  const consolidatedId = typeof consolidatedRaw === 'string'
    ? consolidatedRaw
    : consolidatedRaw?._id;

  if (!consolidatedId) return versions.length - 1;
  const index = versions.findIndex(version => String(version?._id || '') === String(consolidatedId));
  return index >= 0 ? index : versions.length - 1;
}

function resolveImportedDocumentPricing(derived = {}) {
  const rawQuantity = parseNumberish(derived?.pricingDays);
  const quantity = Number.isFinite(rawQuantity) && rawQuantity > 0
    ? roundMoney(rawQuantity)
    : 1;

  // Prefer daily value when available.
  const preferredUnitPrice = parseNumberish(derived?.saleTotal);
  const fallbackTotal = parseNumberish(derived?.pricingTotal ?? derived?.saleTotal);

  let unitPrice = Number.isFinite(preferredUnitPrice) && preferredUnitPrice > 0
    ? roundMoney(preferredUnitPrice)
    : null;

  if (!Number.isFinite(unitPrice) && Number.isFinite(fallbackTotal) && fallbackTotal > 0 && quantity > 0) {
    unitPrice = roundMoney(fallbackTotal / quantity);
  }

  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    if (!Number.isFinite(fallbackTotal) || fallbackTotal <= 0) return null;
    return {
      quantity,
      unitPrice: roundMoney(fallbackTotal),
    };
  }

  return {
    quantity,
    unitPrice,
  };
}

async function resolveBusinessDocumentPricing(documentMeta) {
  const docId = String(documentMeta?._id || '').trim();
  const docType = String(documentMeta?.type || '').trim().toLowerCase();
  if (!docId || !['histogram', 'cronogram'].includes(docType)) return null;

  let sourceDocument = documentMeta;
  let versions = Array.isArray(sourceDocument?.versions) ? sourceDocument.versions : [];
  let hasCalcData = versions.some(version => Boolean(version?.grid || version?.costs || version?.pricing));

  if (!versions.length || !hasCalcData) {
    try {
      const detailed = await documentService.getById(docId);
      if (detailed) {
        sourceDocument = detailed;
        versions = Array.isArray(detailed.versions) ? detailed.versions : [];
        hasCalcData = versions.some(version => Boolean(version?.grid || version?.costs || version?.pricing));
      }
    } catch (error) {
      console.warn('[ProposalView] Failed to load detailed document for value import', { docId, error });
    }
  }

  if (!versions.length) return null;
  const selectedVersionIndex = resolveSelectedVersionIndex(sourceDocument, versions);
  const safeVersions = buildCalcVersionsForDocument(docType, versions, hasCalcData);
  if (!safeVersions.length) return null;

  try {
    const derived = docType === 'histogram'
      ? runHistogramCalculations({ versions: safeVersions, selectedVersionIndex })
      : runCronogramCalculations({ versions: safeVersions, selectedVersionIndex });
    return resolveImportedDocumentPricing(derived);
  } catch (error) {
    console.warn('[ProposalView] Failed to calculate document value for import', { docId, docType, error });
    return null;
  }
}

async function buildBusinessDocumentValueRows() {
  const documents = Array.isArray(businessContext?.documents) ? businessContext.documents : [];
  const candidates = documents.filter((doc) => ['histogram', 'cronogram'].includes(String(doc?.type || '').toLowerCase()));
  if (!candidates.length) return [];

  const rows = await Promise.all(candidates.map(async (doc, index) => {
    const pricing = await resolveBusinessDocumentPricing(doc);
    if (!pricing) return null;

    const type = String(doc?.type || '').toLowerCase();
    const typeLabel = type === 'histogram' ? 'Histograma' : 'Cronograma';
    const item = normalizeText(doc?.title) || `${typeLabel} ${index + 1}`;

    return createValueTableRow({
      item,
      quantity: pricing.quantity,
      unitPrice: pricing.unitPrice,
      total: null,
      sourceType: type,
      sourceDocumentId: String(doc?._id || ''),
    });
  }));

  return rows.filter(Boolean);
}

function commitValueTable(valueTable) {
  const normalized = normalizeValueTable(valueTable);
  const grandTotal = calculateValueTableTotal(normalized);

  state.updateCurrentVersionField(['others', 'valueTable'], normalized);
  state.updateCurrentVersionField(['commercial', 'price'], grandTotal > 0 ? grandTotal : null);
}

function renderValueTablePreview(valueTable) {
  const tableHead = document.getElementById('bind-valueTableHead');
  const tableBody = document.getElementById('bind-valueTableBody');
  const tableFoot = document.getElementById('bind-valueTableFoot');
  if (!tableHead || !tableBody || !tableFoot) return;

  const visibleColumns = VALUE_TABLE_COLUMNS.filter(columnKey => valueTable.columns[columnKey] !== false);
  const columns = visibleColumns.length ? visibleColumns : ['item'];
  const totalValue = calculateValueTableTotal(valueTable);

  tableHead.innerHTML = '';
  tableBody.innerHTML = '';
  tableFoot.innerHTML = '';

  columns.forEach((columnKey) => {
    const th = document.createElement('th');
    th.textContent = VALUE_TABLE_COLUMN_LABELS[columnKey] || columnKey;
    if (columnKey !== 'item') th.classList.add('num');
    tableHead.appendChild(th);
  });

  valueTable.rows.forEach((row) => {
    const tr = document.createElement('tr');
    const rowTotal = resolveValueTableRowTotal(row);

    columns.forEach((columnKey) => {
      const td = document.createElement('td');
      if (columnKey === 'item') {
        td.textContent = normalizeText(row.item) || '-';
      } else if (columnKey === 'quantity') {
        td.textContent = formatQuantity(row.quantity);
        td.className = 'num';
      } else if (columnKey === 'unitPrice') {
        td.textContent = formatMoney(row.unitPrice, '-');
        td.className = 'num';
      } else if (columnKey === 'total') {
        td.textContent = formatMoney(rowTotal, '-');
        td.className = 'num doc-value-total';
      }
      tr.appendChild(td);
    });

    tableBody.appendChild(tr);
  });

  const footRow = document.createElement('tr');
  const labelCell = document.createElement('td');
  labelCell.textContent = 'Total geral';
  labelCell.colSpan = Math.max(columns.length - 1, 1);

  const valueCell = document.createElement('td');
  valueCell.className = 'num doc-value-total';
  valueCell.textContent = formatMoney(totalValue, '-');

  if (columns.length === 1) {
    valueCell.colSpan = 1;
    labelCell.textContent = `Total geral: ${formatMoney(totalValue, '-')}`;
    footRow.appendChild(labelCell);
  } else {
    footRow.appendChild(labelCell);
    footRow.appendChild(valueCell);
  }

  tableFoot.appendChild(footRow);
}

function updateValueEditorColumnVisibility(valueTable) {
  VALUE_TABLE_COLUMNS.forEach((columnKey) => {
    const visible = valueTable.columns[columnKey] !== false;
    document.querySelectorAll(`[data-value-col-head="${columnKey}"], [data-value-col-cell="${columnKey}"]`)
      .forEach((element) => element.classList.toggle('is-col-hidden', !visible));
  });
}

function renderValueTableEditor(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  const valueTable = getValueTableFromVersion(version, getValueTableContext(version));
  const tableBody = document.getElementById('valueEditorTableBody');

  document.querySelectorAll('[data-value-col-toggle]').forEach((checkbox) => {
    const col = checkbox.dataset.valueColToggle;
    checkbox.checked = valueTable.columns[col] !== false;
  });

  if (!tableBody) return;
  tableBody.innerHTML = '';

  valueTable.rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.dataset.valueRowId = row.id;

    VALUE_TABLE_COLUMNS.forEach((columnKey) => {
      const td = document.createElement('td');
      td.dataset.valueColCell = columnKey;

      const input = document.createElement('input');
      input.dataset.valueRowId = row.id;
      input.dataset.valueCol = columnKey;
      if (columnKey === 'item') {
        input.type = 'text';
        input.value = row.item || '';
      } else {
        input.type = 'number';
        input.step = '0.01';
        if (columnKey === 'quantity') input.min = '0';
        const numericValue = columnKey === 'total'
          ? resolveValueTableRowTotal(row)
          : parseNumberish(row[columnKey]);
        input.value = Number.isFinite(numericValue) ? String(numericValue) : '';
        td.classList.add('num');
      }
      td.appendChild(input);
      tr.appendChild(td);
    });

    const actionCell = document.createElement('td');
    actionCell.className = 'value-editor-actions-col';
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'value-editor-row-remove';
    removeButton.dataset.removeValueRow = row.id;
    removeButton.textContent = 'Remover';
    actionCell.appendChild(removeButton);
    tr.appendChild(actionCell);

    tableBody.appendChild(tr);
  });

  updateValueEditorColumnVisibility(valueTable);
}

function getBusinessExecutionPlace(business) {
  return normalizeText(
    business?.serviceExecutionPlace
    || business?.others?.serviceExecutionPlace
    || ''
  );
}

function getBusinessAmount(business) {
  return parseNumberish(
    business?.ploomesDealAmount
    ?? business?.others?.ploomesDealAmount
    ?? business?.others?.businessAmount
    ?? null
  );
}

function resolveDisplayedAmount(version, business) {
  const versionAmount = parseNumberish(version?.commercial?.price);
  if (versionAmount && versionAmount > 0) return versionAmount;
  const businessAmount = getBusinessAmount(business);
  if (businessAmount && businessAmount > 0) return businessAmount;
  return null;
}

async function loadBusinessContext() {
  const currentState = state.getState();
  const businessId = currentState.business?._id;
  if (!businessId) return;
  try {
    businessContext = await businessService.getById(businessId);
    if (businessContext) {
      const tabs = ['comercial-entradas', 'comercial-saidas', 'operacoes-entradas', 'operacoes-saidas'];
      const sharePointByTab = {};
      await Promise.all(tabs.map(async (tab) => {
        const payload = await businessService.getSharePointFiles(businessId, { tab });
        if (payload) sharePointByTab[tab] = payload;
      }));
      businessContext.sharePointByTab = sharePointByTab;
    }
  } catch (error) {
    console.warn('[ProposalView] Failed to load business context', error);
    businessContext = null;
  }
}

async function loadCommercialUsers() {
  try {
    const users = await apiService.user('/info', { method: 'GET' });
    allUsers = Array.isArray(users) ? users : [];
    commercialUsers = allUsers.filter(isCommercialUser);
    technicianOptions = allUsers.filter(isTechnicianUser);
    if (!technicianOptions.length) {
      technicianOptions = allUsers.slice();
    }
  } catch (error) {
    console.warn('[ProposalView] Failed to load commercial users', error);
    allUsers = [];
    commercialUsers = [];
    technicianOptions = [];
  }
}

function getFormSectionElements() {
  return Array.from(document.querySelectorAll('.form-panel .form-section'));
}

function getFormSectionElement(sectionKey) {
  return document.querySelector(`.form-panel .form-section[data-form-section-key="${sectionKey}"]`);
}

function getPreviewSectionFlow(sectionKey) {
  return document.querySelector(`.proposal-section-page[data-section-key="${sectionKey}"] [data-section-flow]`);
}

function assignFormSectionKeys() {
  const sections = getFormSectionElements();
  sections.forEach((section, index) => {
    if (!section.dataset.formSectionKey && PROPOSAL_FORM_SECTION_KEYS[index]) {
      section.dataset.formSectionKey = PROPOSAL_FORM_SECTION_KEYS[index];
    }
  });
}

function removeBriefDescriptionElements() {
  document.querySelector('.wysiwyg-editor[data-field="descricaoResumida"]')?.closest('label.field')?.remove();
  document.getElementById('bind-descricaoResumida')?.closest('.doc-block')?.remove();
}

function ensureOrganogramField() {
  const section = getFormSectionElement('proposta');
  if (!section || section.querySelector('[data-field="organograma"]')) return;
  const grid = Array.from(section.querySelectorAll('.field-grid')).pop();
  if (!grid) return;
  const label = document.createElement('label');
  label.className = 'field field-full';
  label.innerHTML = `
    <span>Organograma</span>
    <div class="wysiwyg" data-wysiwyg="organograma">
      <div class="wysiwyg-toolbar" role="toolbar" aria-label="Organograma">
        <button class="wysiwyg-btn" type="button" data-cmd="bold" title="Negrito"><strong>B</strong></button>
        <button class="wysiwyg-btn" type="button" data-cmd="italic" title="Itálico"><em>I</em></button>
        <button class="wysiwyg-btn" type="button" data-cmd="underline" title="Sublinhado"><span class="wysiwyg-underline">U</span></button>
        <button class="wysiwyg-btn" type="button" data-cmd="insertUnorderedList" title="Lista">UL</button>
        <button class="wysiwyg-btn" type="button" data-cmd="insertOrderedList" title="Lista numerada">OL</button>
        <button class="wysiwyg-btn" type="button" data-action="link" title="Inserir link">Link</button>
        <button class="wysiwyg-btn" type="button" data-action="unlink" title="Remover link">Unlink</button>
        <button class="wysiwyg-btn" type="button" data-action="image" title="Inserir imagem">Imagem</button>
        <button class="wysiwyg-btn" type="button" data-action="clear" title="Limpar formatação">Limpar</button>
        <input class="wysiwyg-file" type="file" accept="image/*" data-image-input />
      </div>
      <div class="wysiwyg-editor" contenteditable="true" data-field="organograma" data-placeholder="Cole um print com Ctrl+V ou descreva a estrutura organizacional" aria-label="Organograma"></div>
    </div>
  `;
  grid.appendChild(label);
}

function ensureOrganogramPreviewBlock() {
  const flow = getPreviewSectionFlow('proposta');
  if (!flow || document.getElementById('bind-organograma')) return;
  const block = document.createElement('div');
  block.className = 'doc-block';
  block.dataset.proposalItemKey = 'organograma';
  block.innerHTML = '<h4>Organograma</h4><div class="doc-rich" id="bind-organograma">Organograma não informado.</div>';
  flow.appendChild(block);
}

function ensureCustomPreviewContainers() {
  CUSTOM_ITEM_SECTION_KEYS.forEach((sectionKey) => {
    const flow = getPreviewSectionFlow(sectionKey);
    if (!flow || flow.querySelector(`[data-custom-preview-section="${sectionKey}"]`)) return;
    const container = document.createElement('div');
    container.className = 'proposal-custom-preview';
    container.dataset.customPreviewSection = sectionKey;
    flow.appendChild(container);
  });
}

function markProposalPreviewItems() {
  const mappings = [
    ['servicoDesc', '#bind-servicoDesc'],
    ['objetivo', '#bind-objetivo'],
    ['metodologia', '#bind-metodologiaIntro'],
    ['escopo', '#bind-escopo'],
    ['foraEscopo', '#bind-foraEscopo'],
    ['entregaveis', '#bind-entregaveis'],
    ['premissas', '#bind-premissas'],
    ['subcontratacao', '#bind-subcontratacao'],
    ['episConsiderados', '#bind-episConsiderados'],
    ['responsabilidadesIsq', '#bind-responsabilidadesIsq'],
    ['responsabilidadesCliente', '#bind-responsabilidadesCliente'],
    ['organograma', '#bind-organograma'],
    ['prazosValor', '#bind-valueTable'],
    ['condicoesComerciais', '#bind-prazoPagamentoDias'],
    ['planoMedicao', '#bind-measurementPlan'],
    ['jurosMultas', '#bind-jurosMultas'],
    ['notasComerciais', '#bind-notasComerciais'],
    ['anexos', '#bind-anexos'],
    ['curriculos', '#bind-documentacaoRelevanteBlocks'],
  ];
  mappings.forEach(([key, selector]) => {
    const target = document.querySelector(selector);
    const block = target?.closest('.doc-block');
    if (block) block.dataset.proposalItemKey = key;
  });
}

function createCollapseButton(sectionKey) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'proposal-section-toggle';
  button.dataset.sectionToggle = sectionKey;
  button.textContent = 'Recolher';
  button.addEventListener('click', () => {
    const nextState = !button.classList.contains('is-collapsed');
    setFormSectionCollapsed(sectionKey, nextState);
  });
  return button;
}

function ensureFormSectionControls() {
  getFormSectionElements().forEach((section) => {
    const sectionKey = section.dataset.formSectionKey;
    const header = section.querySelector('.section-header');
    if (!sectionKey || !header) return;
    if (!header.querySelector(`[data-section-toggle="${sectionKey}"]`)) {
      header.appendChild(createCollapseButton(sectionKey));
    }
    if (!CUSTOM_ITEM_SECTION_KEYS.has(sectionKey)) return;
    if (section.querySelector(`[data-add-custom-item="${sectionKey}"]`)) return;
    const list = document.createElement('div');
    list.className = 'proposal-custom-items';
    list.dataset.customItemsSection = sectionKey;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'proposal-add-custom-item';
    button.dataset.addCustomItem = sectionKey;
    button.textContent = '+ Adicionar item';
    button.addEventListener('click', () => openCustomItemModal(sectionKey));
    section.append(list, button);
  });
}

function ensureProposalSettingsUi() {
  const actionStack = document.querySelector('.proposal-head .action-stack');
  if (actionStack && !document.getElementById('proposalSettingsBtn')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.id = 'proposalSettingsBtn';
    button.title = 'Opções da proposta';
    button.innerHTML = '&#9881;';
    button.addEventListener('click', () => {
      proposalSettingsModal?.removeAttribute('hidden');
      renderProposalSettingsModal(state.getState());
    });
    actionStack.prepend(button);
  }

  if (proposalSettingsModal) return;
  proposalSettingsModal = document.createElement('div');
  proposalSettingsModal.className = 'proposal-inline-modal';
  proposalSettingsModal.id = 'proposalSettingsModal';
  proposalSettingsModal.hidden = true;
  proposalSettingsModal.innerHTML = `
    <div class="proposal-inline-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="proposalSettingsTitle">
      <div class="proposal-inline-modal__header">
        <h3 id="proposalSettingsTitle">Opções da proposta</h3>
        <button class="btn" type="button" id="closeProposalSettingsBtn">Fechar</button>
      </div>
      <p class="muted">Selecione quais itens devem aparecer na proposta exportada.</p>
      <div class="proposal-settings-list" id="proposalSettingsList"></div>
    </div>
  `;
  document.body.appendChild(proposalSettingsModal);
  proposalSettingsList = proposalSettingsModal.querySelector('#proposalSettingsList');
  proposalSettingsModal.addEventListener('click', (event) => {
    if (event.target === proposalSettingsModal) proposalSettingsModal.hidden = true;
  });
  proposalSettingsModal.querySelector('#closeProposalSettingsBtn')?.addEventListener('click', () => {
    proposalSettingsModal.hidden = true;
  });
}

function ensureCustomItemModal() {
  if (customItemModal) return;
  customItemModal = document.createElement('div');
  customItemModal.className = 'proposal-inline-modal';
  customItemModal.id = 'proposalCustomItemModal';
  customItemModal.hidden = true;
  customItemModal.innerHTML = `
    <div class="proposal-inline-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="proposalCustomItemTitle">
      <div class="proposal-inline-modal__header">
        <h3 id="proposalCustomItemTitle">Novo item</h3>
        <button class="btn" type="button" id="closeProposalCustomItemBtn">Fechar</button>
      </div>
      <label class="field">
        <span>Título</span>
        <input type="text" id="proposalCustomItemName" placeholder="Título do item" />
      </label>
      <label class="field">
        <span>Conteúdo</span>
        <div class="wysiwyg proposal-custom-item-modal-wysiwyg" id="proposalCustomItemContentWrap">
          ${buildWysiwygToolbarHtml('Conteúdo do item')}
          <div class="wysiwyg-editor" id="proposalCustomItemContentEditor" contenteditable="true" data-placeholder="Descreva o conteúdo do item" aria-label="Conteúdo do item"></div>
        </div>
      </label>
      <div class="proposal-inline-modal__footer">
        <button class="btn" type="button" id="cancelProposalCustomItemBtn">Cancelar</button>
        <button class="btn primary" type="button" id="saveProposalCustomItemBtn">Adicionar</button>
      </div>
    </div>
  `;
  document.body.appendChild(customItemModal);
  initializeWysiwygWrapper(customItemModal.querySelector('#proposalCustomItemContentWrap'));
  const close = () => {
    pendingCustomItemSectionKey = '';
    customItemModal.hidden = true;
    customItemModal.querySelector('#proposalCustomItemName').value = '';
    const editor = customItemModal.querySelector('#proposalCustomItemContentEditor');
    if (editor) editor.innerHTML = '';
  };
  customItemModal.addEventListener('click', (event) => {
    if (event.target === customItemModal) close();
  });
  customItemModal.querySelector('#closeProposalCustomItemBtn')?.addEventListener('click', close);
  customItemModal.querySelector('#cancelProposalCustomItemBtn')?.addEventListener('click', close);
  customItemModal.querySelector('#saveProposalCustomItemBtn')?.addEventListener('click', () => {
    const title = normalizeText(customItemModal.querySelector('#proposalCustomItemName')?.value);
    const content = sanitizeHtml(customItemModal.querySelector('#proposalCustomItemContentEditor')?.innerHTML || '');
    if (!pendingCustomItemSectionKey || !title) {
      alert('Informe o título do item.');
      return;
    }
    const version = state.getState().versions?.[state.getState().selectedVersionIndex] || {};
    const current = getCustomSectionItems(version, pendingCustomItemSectionKey);
    current.push({
      id: createCustomItemId(pendingCustomItemSectionKey),
      title,
      content,
    });
    setCustomSectionItems(pendingCustomItemSectionKey, current);
    close();
  });
}

function openCustomItemModal(sectionKey) {
  ensureCustomItemModal();
  pendingCustomItemSectionKey = sectionKey;
  customItemModal.hidden = false;
  customItemModal.querySelector('#proposalCustomItemName')?.focus();
}

function ensureProposalEditorStructure() {
  assignFormSectionKeys();
  removeBriefDescriptionElements();
  ensureOrganogramField();
  ensureOrganogramPreviewBlock();
  ensureCustomPreviewContainers();
  markProposalPreviewItems();
  ensureFormSectionControls();
  ensureProposalSettingsUi();
  ensureCustomItemModal();
}

function normalizePatternListValue(value) {
  if (Array.isArray(value)) return value.map(item => normalizeText(item)).filter(Boolean);
  if (typeof value === 'string') return parseList(value);
  return [];
}

function findPatternById(patternId) {
  const safeId = normalizeText(patternId);
  if (!safeId) return null;
  return proposalPatterns.find(pattern => normalizeText(pattern.id) === safeId) || null;
}

async function loadProposalPatterns() {
  try {
    const payload = await apiService.data('/proposal-patterns', { method: 'GET' });
    const patterns = Array.isArray(payload?.patterns) ? payload.patterns : [];
    proposalPatterns = patterns
      .map((pattern) => {
        const id = normalizeText(pattern?.id);
        const nome = normalizeText(pattern?.nome);
        if (!id || !nome) return null;
        return {
          ...pattern,
          id,
          nome,
        };
      })
      .filter(Boolean);
  } catch (error) {
    console.warn('[ProposalView] Failed to load proposal patterns', error);
    proposalPatterns = [];
  }
}

function normalizeCoverLabel(value) {
  const raw = normalizeText(value).replace(/\.[^.]+$/, '');
  if (!raw) return 'Capa';
  return raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeCoverOption(option) {
  const id = normalizeText(option?.id || option?.filename || option?.name || option?.url);
  const url = normalizeText(option?.url);
  if (!id || !url) return null;
  return {
    id,
    filename: normalizeText(option?.filename || id),
    name: normalizeCoverLabel(option?.name || option?.filename || id),
    url,
  };
}

function normalizeResumeLabel(value) {
  const raw = normalizeText(value).replace(/\.[^.]+$/, '');
  if (!raw) return 'Curriculo';
  return raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeResumeOption(option) {
  const id = normalizeText(option?.id || option?.filename || option?.name || option?.url);
  const url = normalizeText(option?.url);
  if (!id || !url) return null;
  return {
    id,
    filename: normalizeText(option?.filename || id),
    name: normalizeResumeLabel(option?.name || option?.filename || id),
    url,
  };
}

function findResumeOptionById(value) {
  const key = normalizeText(value);
  if (!key) return null;
  return proposalResumeOptions.find((item) => (
    normalizeText(item.id) === key
    || normalizeText(item.filename) === key
    || normalizeText(item.url) === key
    || normalizeText(item.name) === key
  )) || null;
}

function normalizeResumeSelection(value) {
  const list = Array.isArray(value)
    ? value
    : (typeof value === 'string' ? parseList(value) : []);
  const unique = [];
  const seen = new Set();
  list.forEach((item) => {
    const key = normalizeText(item);
    if (!key || seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });
  return unique;
}

function getSelectedResumeOptions(version = {}) {
  const includeResumes = Boolean(version?.others?.includeResumes);
  if (!includeResumes) return [];
  const selectedRaw = normalizeResumeSelection(version?.others?.selectedResumes);
  if (!selectedRaw.length) return [];

  const selected = [];
  selectedRaw.forEach((item) => {
    const option = findResumeOptionById(item);
    if (!option) return;
    if (selected.some((entry) => normalizeText(entry.id) === normalizeText(option.id))) return;
    selected.push(option);
  });
  return selected;
}

function findCoverOptionById(value) {
  const key = normalizeText(value);
  if (!key) return null;
  return proposalCoverOptions.find((item) => (
    normalizeText(item.id) === key
    || normalizeText(item.filename) === key
    || normalizeText(item.url) === key
  )) || null;
}

function getEffectiveCoverOption(version) {
  const selected = findCoverOptionById(version?.others?.coverAsset);
  if (selected) return selected;
  if (proposalCoverOptions.length) return proposalCoverOptions[0];
  return DEFAULT_PROPOSAL_COVER;
}

function toCssUrl(url) {
  const safe = String(url || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `url('${safe}')`;
}

function applyCoverToPreview(version) {
  const coverSheet = document.getElementById('proposalCoverSheet');
  if (!coverSheet) return;

  const option = getEffectiveCoverOption(version);
  if (!option?.url) {
    coverSheet.style.removeProperty('background-image');
    return;
  }

  coverSheet.style.backgroundImage = toCssUrl(option.url);
}

async function loadProposalCovers() {
  try {
    const payload = await apiService.get('/data/proposal-covers');
    proposalCoverOptions = (Array.isArray(payload) ? payload : [])
      .map(normalizeCoverOption)
      .filter(Boolean);
  } catch (error) {
    console.warn('[ProposalView] Failed to load proposal covers', error);
    proposalCoverOptions = [];
  }

  if (!proposalCoverOptions.length) {
    proposalCoverOptions = await loadProposalCoversFromPublicDir();
  }

  if (!proposalCoverOptions.length) {
    proposalCoverOptions = [{ ...DEFAULT_PROPOSAL_COVER }];
  }
}

async function loadProposalDocuments() {
  proposalDocumentOptions = Object.fromEntries(PROPOSAL_DOCUMENT_CATEGORIES.map((category) => [category.key, []]));
  try {
    const payload = await apiService.data('/proposal-documents', { method: 'GET' });
    const categories = Array.isArray(payload?.categories) ? payload.categories : [];
    categories.forEach((categoryPayload) => {
      const categoryKey = normalizeText(categoryPayload?.key);
      if (!getProposalDocumentCategoryConfig(categoryKey)) return;
      proposalDocumentOptions[categoryKey] = (Array.isArray(categoryPayload?.documents) ? categoryPayload.documents : [])
        .map((item) => normalizeProposalDocumentOption(categoryKey, item))
        .filter(Boolean);
    });
    proposalResumeOptions = [...(proposalDocumentOptions.curriculos || [])].filter((item) => item.kind === 'image');
  } catch (error) {
    console.warn('[ProposalView] Failed to load proposal documents', error);
  }
}

function parseCoverDirectoryListing(html, baseUrl) {
  if (!html) return [];
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const anchors = Array.from(doc.querySelectorAll('a[href]'));
  const allowedExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
  const covers = [];

  anchors.forEach((anchor) => {
    const rawHref = String(anchor.getAttribute('href') || '').trim();
    if (!rawHref || rawHref === '../') return;
    let url;
    try {
      url = new URL(rawHref, baseUrl);
    } catch {
      return;
    }
    const pathname = decodeURIComponent(url.pathname);
    const filename = pathname.split('/').pop() || '';
    const ext = filename.includes('.') ? filename.slice(filename.lastIndexOf('.')).toLowerCase() : '';
    if (!allowedExtensions.has(ext)) return;
    covers.push({
      id: filename,
      filename,
      name: normalizeCoverLabel(filename),
      url: url.pathname,
    });
  });

  const unique = [];
  const seen = new Set();
  covers.forEach((item) => {
    const key = normalizeText(item.filename).toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });

  return unique.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

async function loadProposalCoversFromPublicDir() {
  const baseCandidates = [
    '/public/assets/capas/',
    '/assets/capas/',
  ];

  for (const baseUrl of baseCandidates) {
    try {
      const response = await fetch(baseUrl, { cache: 'no-store' });
      if (!response.ok) continue;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) continue;
      const html = await response.text();
      const parsed = parseCoverDirectoryListing(html, new URL(baseUrl, window.location.href).href);
      if (parsed.length) return parsed;
    } catch {
      // Try next base.
    }
  }

  return [];
}

function setCoverPickerMenuOpen(isOpen) {
  const trigger = document.getElementById('coverPickerTrigger');
  const menu = document.getElementById('coverPickerMenu');
  if (!trigger || !menu) return;
  const nextOpen = Boolean(isOpen);
  menu.hidden = !nextOpen;
  trigger.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
  trigger.classList.toggle('is-open', nextOpen);
}

function renderCoverPicker(stateData = state.getState()) {
  const triggerLabel = document.getElementById('coverPickerTriggerLabel');
  const triggerPreview = document.getElementById('coverPickerTriggerPreview');
  const menu = document.getElementById('coverPickerMenu');
  if (!triggerLabel || !triggerPreview || !menu) return;

  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  const selectedOption = getEffectiveCoverOption(version);
  const selectedId = normalizeText(selectedOption?.id);

  triggerLabel.textContent = selectedOption?.name || 'Selecionar capa';
  triggerPreview.src = selectedOption?.url || DEFAULT_PROPOSAL_COVER.url;
  triggerPreview.alt = selectedOption?.name
    ? `Preview da capa ${selectedOption.name}`
    : 'Preview da capa selecionada';

  menu.innerHTML = '';
  proposalCoverOptions.forEach((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cover-picker-option';
    button.dataset.coverId = option.id;
    button.setAttribute('role', 'option');
    const isSelected = normalizeText(option.id) === selectedId;
    button.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    if (isSelected) button.classList.add('is-selected');

    const preview = document.createElement('img');
    preview.src = option.url;
    preview.alt = option.name ? `Preview da capa ${option.name}` : 'Preview da capa';

    const label = document.createElement('span');
    label.className = 'cover-picker-option-label';
    label.textContent = option.name || option.filename || option.id;

    button.appendChild(preview);
    button.appendChild(label);
    menu.appendChild(button);
  });
}

function setupCoverPicker() {
  const picker = document.getElementById('coverPicker');
  const trigger = document.getElementById('coverPickerTrigger');
  const menu = document.getElementById('coverPickerMenu');
  if (!picker || !trigger || !menu) return;

  trigger.addEventListener('click', () => {
    setCoverPickerMenuOpen(menu.hidden);
  });

  menu.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const optionButton = event.target.closest('.cover-picker-option');
    if (!(optionButton instanceof HTMLButtonElement)) return;
    const selected = findCoverOptionById(optionButton.dataset.coverId);
    if (!selected) return;
    state.updateCurrentVersionField(['others', 'coverAsset'], selected.id);
    setCoverPickerMenuOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Node)) return;
    if (!picker.contains(event.target)) {
      setCoverPickerMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setCoverPickerMenuOpen(false);
    }
  });
}

function renderProposalDocumentSelectors(stateData = state.getState()) {
  const container = document.getElementById('proposalDocumentGroups');
  if (!container) return;

  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  container.innerHTML = '';

  PROPOSAL_DOCUMENT_CATEGORIES.forEach((category) => {
    const categoryState = getProposalDocumentCategoryState(version, category.key);
    const selectedSet = new Set(categoryState.selected.map((item) => normalizeText(item)));
    const options = Array.isArray(proposalDocumentOptions?.[category.key]) ? proposalDocumentOptions[category.key] : [];

    const group = document.createElement('section');
    group.className = 'proposal-document-group';
    group.dataset.proposalDocumentCategory = category.key;

    const toggle = document.createElement('label');
    toggle.className = 'field resume-toggle-row';
    const includeCheckbox = document.createElement('input');
    includeCheckbox.type = 'checkbox';
    includeCheckbox.checked = categoryState.enabled;
    includeCheckbox.dataset.proposalDocumentInclude = category.key;
    const toggleText = document.createElement('span');
    toggleText.textContent = `Incluir ${category.label.toLowerCase()}?`;
    toggle.append(includeCheckbox, toggleText);

    const listWrap = document.createElement('div');
    listWrap.className = 'resume-checklist-wrap';
    listWrap.hidden = !categoryState.enabled;

    const list = document.createElement('div');
    list.className = 'resume-checklist';
    list.dataset.proposalDocumentList = category.key;
    listWrap.appendChild(list);

    if (!options.length) {
      const empty = document.createElement('p');
      empty.className = 'resume-checklist-empty';
      empty.textContent = category.emptyLabel;
      list.appendChild(empty);
    } else {
      options.forEach((option) => {
        const optionLabel = document.createElement('label');
        optionLabel.className = 'resume-check-item';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = option.id;
        checkbox.dataset.proposalDocumentOption = category.key;
        checkbox.checked = selectedSet.has(normalizeText(option.id))
          || selectedSet.has(normalizeText(option.filename))
          || selectedSet.has(normalizeText(option.name))
          || selectedSet.has(normalizeText(option.url));

        const text = document.createElement('span');
        text.textContent = option.name || option.filename || option.id;

        optionLabel.append(checkbox, text);
        list.appendChild(optionLabel);
      });
    }

    group.append(toggle, listWrap);
    container.appendChild(group);
  });
}

function setupProposalDocumentBindings() {
  const container = document.getElementById('proposalDocumentGroups');
  if (!container || container.dataset.bound === '1') return;

  container.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    const includeCategory = target.dataset.proposalDocumentInclude;
    if (includeCategory) {
      const listWrap = container.querySelector(`[data-proposal-document-category="${includeCategory}"] .resume-checklist-wrap`);
      if (listWrap instanceof HTMLElement) listWrap.hidden = !target.checked;
      state.updateCurrentVersionField(['others', 'proposalDocuments', includeCategory, 'enabled'], target.checked);
      if (includeCategory === 'curriculos') {
        state.updateCurrentVersionField(['others', 'includeResumes'], target.checked);
      }
      return;
    }

    const optionCategory = target.dataset.proposalDocumentOption;
    if (!optionCategory) return;

    const list = container.querySelector(`[data-proposal-document-list="${optionCategory}"]`);
    if (!(list instanceof HTMLElement)) return;
    const selected = Array.from(list.querySelectorAll(`input[type="checkbox"][data-proposal-document-option="${optionCategory}"]:checked`))
      .map((input) => normalizeText(input.value))
      .filter(Boolean);

    state.updateCurrentVersionField(['others', 'proposalDocuments', optionCategory, 'selected'], selected);
    if (optionCategory === 'curriculos') {
      state.updateCurrentVersionField(['others', 'selectedResumes'], selected);
    }
  });

  container.dataset.bound = '1';
}

function renderProposalPatternSelector(stateData = state.getState()) {
  const select = document.getElementById('proposalPatternSelect');
  const applyBtn = document.getElementById('applyDefaults');
  if (!select) return;

  const previousValue = select.value;
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = proposalPatterns.length ? 'Selecione o padr\u00E3o da proposta' : 'Sem padr\u00F5es dispon\u00EDveis';
  select.appendChild(placeholder);

  proposalPatterns.forEach((pattern) => {
    const option = document.createElement('option');
    option.value = pattern.id;
    option.textContent = pattern.nome;
    select.appendChild(option);
  });

  const currentVersion = stateData.versions?.[stateData.selectedVersionIndex] || {};
  const selectedPatternId = normalizeText(currentVersion.others?.proposalPatternId);
  const hasSelectedPattern = selectedPatternId && proposalPatterns.some(pattern => pattern.id === selectedPatternId);
  const nextValue = hasSelectedPattern ? selectedPatternId : (proposalPatterns.some(pattern => pattern.id === previousValue) ? previousValue : '');
  select.value = nextValue;
  select.disabled = !proposalPatterns.length;

  if (applyBtn) {
    applyBtn.disabled = !proposalPatterns.length || !nextValue;
    applyBtn.title = proposalPatterns.length ? '' : 'Nenhum padr\u00E3o de proposta encontrado no backend.';
  }
}

function applyProposalPattern(patternId) {
  const pattern = findPatternById(patternId);
  if (!pattern) return;

  PROPOSAL_PATTERN_FIELD_MAP.forEach(({ key, path }) => {
    const values = normalizePatternListValue(pattern[key]);
    if (!values.length) return;
    state.updateCurrentVersionField(path, values.join('\n'));
  });

  state.updateCurrentVersionField(['others', 'proposalPatternId'], pattern.id);
  state.updateCurrentVersionField(['others', 'proposalPatternName'], pattern.nome);
}

function resolveBusinessOwnerCandidate() {
  const owner = businessContext?.owner || state.getState()?.owner;
  if (!owner) return null;

  const ownerId = typeof owner === 'object'
    ? String(owner._id || owner.id || '').trim()
    : String(owner || '').trim();
  const ownerName = typeof owner === 'object'
    ? formatUserName(owner)
    : '';
  const ownerEmail = typeof owner === 'object' ? normalizeText(owner.email) : '';

  const commercialMatch = findCommercialUserByIdentity({
    id: ownerId,
    name: ownerName,
    email: ownerEmail,
  });
  if (commercialMatch) {
    return {
      id: String(commercialMatch._id || ''),
      name: formatUserName(commercialMatch),
      email: normalizeText(commercialMatch.email),
      phone: getUserPhone(commercialMatch),
    };
  }

  if (!ownerName && !ownerEmail) return null;
  return {
    id: ownerId || `owner:${ownerName || ownerEmail}`,
    name: ownerName || ownerEmail,
    email: ownerEmail,
    phone: '',
  };
}

function mapUserToAnalystOption(user) {
  if (!user) return null;
  const name = formatUserName(user);
  if (!name) return null;
  return {
    id: String(user._id || ''),
    name,
    email: normalizeText(user.email),
    phone: getUserPhone(user),
  };
}

function mapUserToTechnicianOption(user) {
  return mapUserToAnalystOption(user);
}

function resolveInitialAnalystCandidate() {
  const ownerCandidate = resolveBusinessOwnerCandidate();
  if (ownerCandidate?.name) return ownerCandidate;
  return mapUserToAnalystOption(commercialUsers[0]);
}

function resolveInitialTechnicianCandidate(version) {
  const currentName = normalizeText(version?.team?.technician?.name);
  const currentEmail = normalizeText(version?.team?.technician?.email);
  const currentPhone = normalizeText(version?.team?.technician?.phone);
  if (currentName || currentEmail || currentPhone) {
    return {
      id: `manual:${currentEmail || currentName || 'technician'}`,
      name: currentName || DEFAULT_TECHNICIAN.name,
      email: currentEmail,
      phone: currentPhone,
    };
  }
  return mapUserToTechnicianOption(technicianOptions[0]) || DEFAULT_TECHNICIAN;
}

function applyBusinessAutofill(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex];
  if (!version) return;

  const versionKey = `${stateData._id || 'doc'}:${version._id || stateData.selectedVersionIndex}`;
  if (autofillVersionKeys.has(versionKey)) return;
  autofillVersionKeys.add(versionKey);

  const initialAnalyst = resolveInitialAnalystCandidate();
  const initialTechnician = resolveInitialTechnicianCandidate(version);
  const pendingUpdates = [];

  if (initialAnalyst?.name && normalizeText(version.team?.analyst?.name) !== initialAnalyst.name) {
    pendingUpdates.push({ path: ['team', 'analyst', 'name'], value: initialAnalyst.name });
  }
  if (!normalizeText(version.others?.proposalType)) {
    pendingUpdates.push({ path: ['others', 'proposalType'], value: 'tecnica comercial' });
  }
  if (!normalizeText(version.others?.coverAsset) && proposalCoverOptions.length) {
    pendingUpdates.push({ path: ['others', 'coverAsset'], value: proposalCoverOptions[0].id });
  }
  if (initialAnalyst && normalizeText(version.team?.analyst?.email) !== normalizeText(initialAnalyst.email)) {
    pendingUpdates.push({ path: ['team', 'analyst', 'email'], value: initialAnalyst.email || '' });
  }
  if (initialAnalyst && normalizeText(version.team?.analyst?.phone) !== normalizeText(initialAnalyst.phone)) {
    pendingUpdates.push({ path: ['team', 'analyst', 'phone'], value: initialAnalyst.phone || '' });
  }
  if (!normalizeText(version.team?.technician?.name) && initialTechnician?.name) {
    pendingUpdates.push({ path: ['team', 'technician', 'name'], value: initialTechnician.name });
  }
  if (!normalizeText(version.team?.technician?.phone) && normalizeText(initialTechnician?.phone)) {
    pendingUpdates.push({ path: ['team', 'technician', 'phone'], value: initialTechnician.phone });
  }
  if (!normalizeText(version.team?.technician?.email) && normalizeText(initialTechnician?.email)) {
    pendingUpdates.push({ path: ['team', 'technician', 'email'], value: initialTechnician.email });
  }
  if (!normalizeText(version.others?.paymentTermDays)) {
    pendingUpdates.push({ path: ['others', 'paymentTermDays'], value: DEFAULT_COMMERCIAL_TERMS.paymentTermDays });
  }
  if (!normalizeText(version.commercial?.mobilization)) {
    pendingUpdates.push({ path: ['commercial', 'mobilization'], value: DEFAULT_EXECUTION_TERMS.mobilization });
  }
  if (!normalizeText(version.others?.jornada)) {
    pendingUpdates.push({ path: ['others', 'jornada'], value: DEFAULT_EXECUTION_TERMS.workJourney });
  }
  if (!normalizeText(version.others?.proposalValidityDays)) {
    pendingUpdates.push({ path: ['others', 'proposalValidityDays'], value: DEFAULT_COMMERCIAL_TERMS.proposalValidityDays });
  }
  if (!normalizeText(version.others?.documentEvaluationDays)) {
    pendingUpdates.push({ path: ['others', 'documentEvaluationDays'], value: DEFAULT_COMMERCIAL_TERMS.documentEvaluationDays });
  }
  if (!normalizeText(version.others?.lateFees)) {
    pendingUpdates.push({ path: ['others', 'lateFees'], value: DEFAULT_COMMERCIAL_TERMS.lateFees });
  }
  if (!normalizeText(version.others?.reajusteIndex)) {
    pendingUpdates.push({ path: ['others', 'reajusteIndex'], value: DEFAULT_COMMERCIAL_TERMS.reajusteIndex });
  }
  if (!Array.isArray(version.others?.measurementPlan) || !version.others.measurementPlan.length) {
    pendingUpdates.push({ path: ['others', 'measurementPlan'], value: getDefaultMeasurementPlanRows() });
  }

  const normalizedValueTableBase = normalizeValueTable(version.others?.valueTable, {
    version,
    businessDealTitle: normalizeText(version.others?.businessTitle || businessContext?.ploomesDealTitle || businessContext?.title),
    businessAmount: resolveDisplayedAmount(version, businessContext),
  });
  const hasPersistedValueTableBase = Array.isArray(version.others?.valueTable?.rows) && version.others.valueTable.rows.length > 0;
  if (!hasPersistedValueTableBase) {
    pendingUpdates.push({ path: ['others', 'valueTable'], value: normalizedValueTableBase });
  }
  const tableTotalBase = calculateValueTableTotal(normalizedValueTableBase);
  if (!(parseNumberish(version.commercial?.price) > 0) && tableTotalBase > 0) {
    pendingUpdates.push({ path: ['commercial', 'price'], value: tableTotalBase });
  }
  const legacyPloomesContract = normalizeText(version.commercial?.contract);
  if (/^Negocio Ploomes #\d+$/i.test(legacyPloomesContract)) {
    pendingUpdates.push({ path: ['commercial', 'contract'], value: '' });
  }

  if (businessContext) {
    const businessDescription = normalizeText(businessContext.description);
    const businessPlace = getBusinessExecutionPlace(businessContext);
    const businessDealTitle = normalizeText(businessContext.ploomesDealTitle || businessContext.title);
    const businessContactName = normalizeText(businessContext.ploomesDealContact);
    const businessAmount = getBusinessAmount(businessContext);
    const businessDealId = parseNumberish(businessContext.ploomesDealId);
    const businessDocuments = Array.isArray(businessContext.documents)
      ? businessContext.documents
        .map(doc => normalizeText(doc?.title || doc?.description || doc?.type))
        .filter(Boolean)
      : [];
    const businessFolderFiles = Object.values(businessContext.sharePointByTab || {})
      .flatMap(tabData => Array.isArray(tabData?.items) ? tabData.items : [])
      .filter(item => item && !item.folder)
      .map(item => normalizeText(item.name))
      .filter(Boolean);
    const organogramLevels = getBusinessOrganogramLevels(businessContext);

    if (!normalizeText(version.others?.businessTitle) && businessDealTitle) {
      pendingUpdates.push({ path: ['others', 'businessTitle'], value: businessDealTitle });
    }
    if (!normalizeText(version.requester?.name) && businessContactName) {
      pendingUpdates.push({ path: ['requester', 'name'], value: businessContactName });
    }
    if (!normalizeText(version.narrative?.briefDescription) && businessDescription) {
      pendingUpdates.push({ path: ['narrative', 'briefDescription'], value: businessDescription });
    }
    if (!normalizeText(version.narrative?.serviceDescription) && businessDescription) {
      pendingUpdates.push({ path: ['narrative', 'serviceDescription'], value: businessDescription });
    }
    if (!normalizeText(version.narrative?.objetives) && businessDealTitle) {
      pendingUpdates.push({ path: ['narrative', 'objetives'], value: `Atender ao neg\u00F3cio ${businessDealTitle} conforme diretrizes t\u00E9cnicas e comerciais.` });
    }
    if (!normalizeText(version.narrative?.scope) && businessPlace) {
      pendingUpdates.push({ path: ['narrative', 'scope'], value: `Execucao prevista em ${businessPlace}.` });
    }
    if (!normalizeText(version.narrative?.methodology) && businessDescription) {
      pendingUpdates.push({ path: ['narrative', 'methodology'], value: `A metodologia considera as informa\u00E7\u00F5es do neg\u00F3cio e os requisitos descritos: ${businessDescription}` });
    }
    if (!normalizeText(version.narrative?.deliverables) && businessFolderFiles.length) {
      pendingUpdates.push({ path: ['narrative', 'deliverables'], value: businessFolderFiles.join('\n') });
    } else if (!normalizeText(version.narrative?.deliverables) && businessDocuments.length) {
      pendingUpdates.push({ path: ['narrative', 'deliverables'], value: businessDocuments.join('\n') });
    }
    if (!normalizeText(version.narrative?.assumptions) && businessPlace) {
      pendingUpdates.push({ path: ['narrative', 'assumptions'], value: `Acesso ao local de execu\u00E7\u00E3o em ${businessPlace} durante o per\u00EDodo contratado.` });
    }
    if (!normalizeText(version.responsabilities?.provider) && businessDealTitle) {
      pendingUpdates.push({ path: ['responsabilities', 'provider'], value: `Executar os servi\u00E7os previstos para o neg\u00F3cio ${businessDealTitle}.` });
    }
    if (!normalizeText(version.responsabilities?.client) && businessPlace) {
      pendingUpdates.push({ path: ['responsabilities', 'client'], value: `Disponibilizar acesso e infraestrutura necess\u00E1ria em ${businessPlace}.` });
    }
    if (!normalizeText(version.others?.organogram) && organogramLevels.length) {
      pendingUpdates.push({ path: ['others', 'organogram'], value: buildOrganogramHtml(organogramLevels) });
    }
    if (!(parseNumberish(version.commercial?.price) > 0) && businessAmount && businessAmount > 0) {
      pendingUpdates.push({ path: ['commercial', 'price'], value: businessAmount });
    }
    if (!(parseNumberish(version.num) > 0) && businessDealId) {
      pendingUpdates.push({ path: ['num'], value: Math.trunc(businessDealId) });
    }
  }

  pendingUpdates.forEach((entry) => {
    state.updateCurrentVersionField(entry.path, entry.value);
  });
}

function getFieldValueFromState(key, meta, version) {
  // Map flat keys to the correct place in the state
  // Add more mappings as needed
  switch (key) {
    case 'proposalNumber': return version.num;
    case 'businessTitle': return version.others?.businessTitle || meta.business?.title || businessContext?.title || businessContext?.ploomesDealTitle || '';
    case 'proposalType': return version.others?.proposalType || 'tecnica comercial';
    case 'clientName': return meta.business?.client;
    case 'emissionDate': return meta.date?.substring(0, 10);
    case 'solicitante': return version.requester?.name;
    case 'solicitantePhone': return version.requester?.telephone;
    case 'solicitanteEmail': return version.requester?.email;
    case 'analista': return version.team?.analyst?.name;
    case 'analistaPhone': return version.team?.analyst?.phone;
    case 'analistaEmail': return version.team?.analyst?.email;
    case 'tecnico': return version.team?.technician?.name;
    case 'tecnicoPhone': return version.team?.technician?.phone;
    case 'tecnicoEmail': return version.team?.technician?.email;
    case 'descricaoResumida': return version.narrative?.briefDescription;
    case 'servicoDesc': return version.narrative?.serviceDescription;
    case 'objetivo': return version.narrative?.objetives;
    case 'escopo': return version.narrative?.scope;
    case 'foraEscopo': return version.narrative?.outOfScope;
    case 'metodologiaIntro': return version.others?.methodologyIntro || version.narrative?.methodology;
    case 'metodologiaEtapas': return version.others?.methodologySteps || version.narrative?.methodology;
    case 'subcontratacao': return version.others?.subcontracting;
    case 'episConsiderados': return version.others?.consideredEpis;
    case 'anexos': return version.others?.attachments;
    case 'organograma': return version.others?.organogram;
    case 'entregaveis': return version.narrative?.deliverables;
    case 'premissas': return version.narrative?.assumptions;
    case 'responsabilidadesIsq': return version.responsabilities?.provider;
    case 'responsabilidadesCliente': return version.responsabilities?.client;
    case 'prazoExecucao': return version.commercial?.deadline;
    case 'diasMobilizacao': return version.commercial?.mobilization;
    case 'prazoContrato': return version.commercial?.contract;
    case 'jornada': return version.others?.jornada;
    case 'diariaIntegracao': return version.others?.integrationDailyRate;
    case 'prazoPagamentoDias': return version.others?.paymentTermDays || DEFAULT_COMMERCIAL_TERMS.paymentTermDays;
    case 'validadePropostaDias': return version.others?.proposalValidityDays || DEFAULT_COMMERCIAL_TERMS.proposalValidityDays;
    case 'prazoAvaliacaoDocumentosDias': return version.others?.documentEvaluationDays || DEFAULT_COMMERCIAL_TERMS.documentEvaluationDays;
    case 'jurosMultas': return version.others?.lateFees || DEFAULT_COMMERCIAL_TERMS.lateFees;
    case 'notasComerciais': return version.others?.commercialNotes || '';
    case 'indiceReajuste': return version.others?.reajusteIndex || DEFAULT_COMMERCIAL_TERMS.reajusteIndex;
    case 'valor': return resolveDisplayedAmount(version, businessContext) ?? version.commercial?.price;
    default: return '';
  }
}

function renderProposalSettingsModal(stateData) {
  if (!proposalSettingsList) return;
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  const items = getProposalContentItems(version);
  proposalSettingsList.innerHTML = '';
  items.forEach((item) => {
    const row = document.createElement('label');
    row.className = 'proposal-settings-item';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = isProposalItemEnabled(version, item.key);
    input.addEventListener('change', () => {
      setProposalItemVisibility(item.key, input.checked);
    });
    const text = document.createElement('span');
    text.textContent = item.label;
    row.append(input, text);
    proposalSettingsList.appendChild(row);
  });
}

function renderCollapsedFormSections(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  getFormSectionElements().forEach((section) => {
    const sectionKey = section.dataset.formSectionKey;
    if (!sectionKey) return;
    const collapsed = isFormSectionCollapsed(version, sectionKey);
    section.classList.toggle('is-collapsed', collapsed);
    Array.from(section.children).forEach((child) => {
      if (child.classList.contains('section-header')) return;
      child.hidden = collapsed;
    });
    const button = section.querySelector(`[data-section-toggle="${sectionKey}"]`);
    if (button) {
      button.classList.toggle('is-collapsed', collapsed);
      button.textContent = collapsed ? 'Expandir' : 'Recolher';
    }
  });
}

function renderCustomSectionEditors(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  CUSTOM_ITEM_SECTION_KEYS.forEach((sectionKey) => {
    const container = document.querySelector(`[data-custom-items-section="${sectionKey}"]`);
    if (!container) return;
    container.innerHTML = '';
    const items = getCustomSectionItems(version, sectionKey);
    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'proposal-custom-item-editor';
      card.dataset.customEditorItem = item.id;

      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.className = 'proposal-custom-item-title';
      titleInput.value = item.title;
      titleInput.placeholder = 'Título';

      const contentWrap = document.createElement('div');
      contentWrap.className = 'wysiwyg proposal-custom-item-content';
      contentWrap.innerHTML = `
        ${buildWysiwygToolbarHtml(`Conteúdo do item ${item.title || 'avulso'}`)}
        <div class="wysiwyg-editor" contenteditable="true" data-placeholder="Conteúdo"></div>
      `;
      const contentEditor = contentWrap.querySelector('.wysiwyg-editor');
      if (contentEditor) syncEditorContent(contentEditor, item.content);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn sm danger';
      removeBtn.textContent = 'Remover';

      const commit = () => {
        const current = getCustomSectionItems(state.getState().versions?.[state.getState().selectedVersionIndex] || {}, sectionKey);
        const next = current.map((entry) => (entry.id === item.id
          ? { ...entry, title: normalizeText(titleInput.value) || 'Novo item', content: sanitizeHtml(contentEditor?.innerHTML || '') }
          : entry));
        setCustomSectionItems(sectionKey, next);
      };

      titleInput.addEventListener('input', commit);
      initializeWysiwygWrapper(contentWrap, { onCommit: commit });
      removeBtn.addEventListener('click', () => {
        removeCustomItem(sectionKey, item.id);
      });

      card.append(titleInput, contentWrap, removeBtn);
      container.appendChild(card);
    });
  });
}

function renderCustomSectionPreview(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  CUSTOM_ITEM_SECTION_KEYS.forEach((sectionKey) => {
    const container = document.querySelector(`[data-custom-preview-section="${sectionKey}"]`);
    if (!container) return;
    container.innerHTML = '';
    const items = getCustomSectionItems(version, sectionKey);
    items.forEach((item) => {
      const block = document.createElement('div');
      block.className = 'doc-block';
      block.dataset.proposalItemKey = buildCustomItemVisibilityKey(sectionKey, item.id);

      const title = document.createElement('h4');
      title.textContent = item.title;
      const content = document.createElement('div');
      content.className = 'doc-rich';
      if (looksLikeHtml(item.content)) {
        content.innerHTML = sanitizeHtml(item.content);
      } else {
        content.textContent = item.content || 'Sem conteúdo informado.';
      }
      block.append(title, content);
      container.appendChild(block);
    });
  });
}

function renderRequiredCommercialFieldValidation(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  const requiredFields = [
    ['prazoExecucao', normalizeText(version.commercial?.deadline)],
    ['prazoContrato', normalizeText(version.commercial?.contract)],
  ];
  requiredFields.forEach(([fieldKey, value]) => {
    const input = document.querySelector(`input[data-field="${fieldKey}"]`);
    if (!(input instanceof HTMLInputElement)) return;
    input.classList.toggle('proposal-required-empty', !value);
  });
}

function applyProposalContentVisibility(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  document.querySelectorAll('[data-proposal-item-key]').forEach((element) => {
    const key = element.dataset.proposalItemKey;
    element.hidden = !isProposalItemEnabled(version, key);
  });

  ['projeto', 'proposta', 'condicoes', 'anexos', 'curriculos'].forEach((sectionKey) => {
    const root = document.querySelector(`.proposal-section-page[data-section-key="${sectionKey}"]`);
    const visibleBlocks = Array.from(root?.querySelectorAll('[data-proposal-item-key]') || [])
      .some((item) => !item.hidden);
    if (sectionKey === 'anexos') {
      setSectionVisibility(sectionKey, visibleBlocks && hasRichTextContent(version.others?.attachments));
      return;
    }
    if (sectionKey === 'curriculos') {
      setSectionVisibility(sectionKey, visibleBlocks && hasSelectedProposalDocuments(version));
      return;
    }
    setSectionVisibility(sectionKey, visibleBlocks);
  });
}

function updatePreview(stateData) {
  const meta = stateData;
  const version = meta.versions?.[meta.selectedVersionIndex] || {};

  renderPreviewCoverAndHeaderSection({
    meta,
    version,
    businessContext,
    normalizeText,
    getBusinessExecutionPlace,
    formatProposalType,
    formatDate,
    setRichText,
    renderProposalDocumentPages,
  });
  renderPreviewCommercialSection({
    stateData,
    version,
    defaultExecutionTerms: DEFAULT_EXECUTION_TERMS,
    defaultCommercialTerms: DEFAULT_COMMERCIAL_TERMS,
    formatMoney,
    getValueTableFromVersion,
    getValueTableContext,
    renderValueTablePreview,
    renderValueTableEditor,
    updateValueEditorColumnVisibility,
    getMeasurementPlanFromVersion,
    renderMeasurementPlanPreview,
    renderMeasurementPlanEditor,
    updateMeasurementPlanHint,
  });

  renderPreviewContactSection(version);

  renderPreviewNarrativeSection({
    stateData,
    version,
    renderList,
    renderCustomSectionPreview,
  });

  renderPreviewUiSections({
    stateData,
    version,
    applyCoverToPreview,
    renderTeamSelectors,
    renderProposalPatternSelector,
    renderCoverPicker,
    renderProposalDocumentSelectors,
    renderProposalSettingsModal,
    renderCollapsedFormSections,
    renderRequiredCommercialFieldValidation,
    renderCustomSectionEditors,
    applyProposalContentVisibility,
  });

  syncPreviewFormState({
    meta,
    version,
    getFieldValueFromState,
    syncEditorContent,
  });

  proposalPreviewPagination.scheduleSectionPagination();
}

function setupInputBindings() {
  bindProposalInputs({ updateStateForField });
}

function getAnalystOptionsForVersion(version) {
  const ownerCandidate = resolveBusinessOwnerCandidate();
  const list = commercialUsers.map((user) => ({
    id: String(user._id || ''),
    name: formatUserName(user),
    email: normalizeText(user.email),
    phone: getUserPhone(user),
    source: 'commercial',
  }));

  if (ownerCandidate && !list.some(item => item.id === ownerCandidate.id || (item.email && item.email === ownerCandidate.email))) {
    list.unshift({ ...ownerCandidate, source: 'owner' });
  }

  const unique = [];
  const seen = new Set();
  list.forEach((item) => {
    const key = item.id || item.email || item.name;
    if (!key || seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });

  // Keep the currently selected analyst visible even if it is not in the commercial list.
  const currentAnalystName = normalizeText(version?.team?.analyst?.name);
  const currentAnalystEmail = normalizeText(version?.team?.analyst?.email);
  if (currentAnalystName && !unique.some((item) => item.name === currentAnalystName || (currentAnalystEmail && item.email === currentAnalystEmail))) {
    unique.unshift({
      id: `manual:${currentAnalystEmail || currentAnalystName}`,
      name: currentAnalystName,
      email: currentAnalystEmail,
      phone: normalizeText(version?.team?.analyst?.phone),
      source: 'manual',
    });
  }

  unique.push({ ...OTHER_TEAM_MEMBER_OPTION });
  return unique;
}

function getTechnicianOptionsForVersion(version) {
  const baseList = technicianOptions.map((user) => ({
    id: String(user._id || ''),
    name: formatUserName(user),
    email: normalizeText(user.email),
    phone: getUserPhone(user),
    source: 'directory',
  }));

  const unique = [];
  const seen = new Set();
  baseList.forEach((item) => {
    const key = item.id || item.email || item.name;
    if (!key || seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });

  const currentName = normalizeText(version?.team?.technician?.name);
  const currentEmail = normalizeText(version?.team?.technician?.email);
  if (currentName && !unique.some((item) => item.name === currentName || (currentEmail && item.email === currentEmail))) {
    unique.unshift({
      id: `manual:${currentEmail || currentName}`,
      name: currentName,
      email: currentEmail,
      phone: normalizeText(version?.team?.technician?.phone),
      source: 'manual',
    });
  }

  if (!unique.length && DEFAULT_TECHNICIAN.name) {
    unique.push({
      id: `default:${DEFAULT_TECHNICIAN.email || DEFAULT_TECHNICIAN.name}`,
      name: DEFAULT_TECHNICIAN.name,
      email: DEFAULT_TECHNICIAN.email,
      phone: DEFAULT_TECHNICIAN.phone,
      source: 'default',
    });
  }

  unique.push({ ...OTHER_TEAM_MEMBER_OPTION });
  return unique;
}

function renderTeamSelectors(stateData) {
  const version = stateData.versions?.[stateData.selectedVersionIndex] || {};
  const analystSelect = document.getElementById('analystSelect');
  const technicianSelect = document.getElementById('technicianSelect');

  if (analystSelect) {
    analystOptions = getAnalystOptionsForVersion(version);
    analystSelect.innerHTML = '';
    if (!analystOptions.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Sem usu\u00E1rios comerciais';
      analystSelect.appendChild(option);
    } else {
      analystOptions.forEach((item) => {
        const option = document.createElement('option');
        option.value = item.id || item.email || item.name;
        if (item.source === 'other') {
          option.textContent = 'Outro';
          analystSelect.appendChild(option);
          return;
        }
        const baseLabel = item.email ? `${item.name} (${item.email})` : item.name;
        option.textContent = item.source === 'owner' ? `${baseLabel} - Respons\u00E1vel do neg\u00F3cio` : baseLabel;
        analystSelect.appendChild(option);
      });

      const analystName = normalizeText(version?.team?.analyst?.name);
      const analystEmail = normalizeText(version?.team?.analyst?.email);
      const matchingAnalyst = analystOptions.find((item) => {
        if (analystEmail && item.email && item.email === analystEmail) return true;
        return analystName && item.name === analystName;
      });
      const hasManualAnalyst = Boolean(
        (analystName || analystEmail)
        && !analystOptions.some((item) => item.source !== 'other' && (
          item.name === analystName || (analystEmail && item.email === analystEmail)
        ))
      );
      const fallbackAnalyst = hasManualAnalyst
        ? analystOptions.find((item) => item.source === 'other')
        : analystOptions[0];
      const selected = matchingAnalyst || fallbackAnalyst;
      analystSelect.value = selected?.id || selected?.email || selected?.name || '';
    }
  }

  if (technicianSelect) {
    technicianOptions = getTechnicianOptionsForVersion(version);
    technicianSelect.innerHTML = '';
    if (!technicianOptions.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Sem técnicos disponíveis';
      technicianSelect.appendChild(option);
    } else {
      technicianOptions.forEach((item) => {
        const option = document.createElement('option');
        option.value = item.id || item.email || item.name;
        option.textContent = item.source === 'other'
          ? 'Outro'
          : (item.email ? `${item.name} (${item.email})` : item.name);
        technicianSelect.appendChild(option);
      });
      const technicianName = normalizeText(version?.team?.technician?.name);
      const technicianEmail = normalizeText(version?.team?.technician?.email);
      const matchingTechnician = technicianOptions.find((item) => {
        if (technicianEmail && item.email && item.email === technicianEmail) return true;
        return technicianName && item.name === technicianName;
      });
      const hasManualTechnician = Boolean(
        (technicianName || technicianEmail)
        && !technicianOptions.some((item) => item.source !== 'other' && (
          item.name === technicianName || (technicianEmail && item.email === technicianEmail)
        ))
      );
      const fallbackTechnician = hasManualTechnician
        ? technicianOptions.find((item) => item.source === 'other')
        : technicianOptions[0];
      const selected = matchingTechnician || fallbackTechnician;
      technicianSelect.value = selected?.id || selected?.email || selected?.name || '';
    }
    technicianSelect.disabled = false;
  }
}

function setupTeamBindings() {
  bindProposalTeamSelectors({
    getAnalystOptions: () => analystOptions,
    getTechnicianOptions: () => technicianOptions,
    updateCurrentVersionField: (...args) => state.updateCurrentVersionField(...args),
  });
}

function setupWysiwygEditors() {
  bindProposalWysiwygEditors({
    initializeWysiwygWrapper,
    updateStateForField,
  });
}

function setupValueTableBindings() {
  bindValueTableEditors({
    valueTableColumns: VALUE_TABLE_COLUMNS,
    getCurrentValueTableState,
    commitValueTable,
    renderValueTablePreview,
    updateValueEditorColumnVisibility,
    renderValueTableEditor,
    parseNumberish,
    roundMoney,
    createValueTableRow,
    getState: () => state.getState(),
    getIsImportingBusinessValues: () => isImportingBusinessValues,
    setIsImportingBusinessValues: (value) => {
      isImportingBusinessValues = Boolean(value);
    },
    buildBusinessDocumentValueRows,
  });
}

function setupMeasurementPlanBindings() {
  bindMeasurementPlanEditors({
    getCurrentMeasurementPlanState,
    commitMeasurementPlan,
    renderMeasurementPlanPreview,
    updateMeasurementPlanHint,
    renderMeasurementPlanEditor,
    parseNumberish,
    getDefaultMeasurementPlanRows,
    createMeasurementPlanRow,
    getState: () => state.getState(),
  });
}

function getExportFilenameBase() {
  const currentState = state.getState();
  const currentVersion = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const raw = String(currentVersion.num || currentState.business?.client || 'sem-numero');
  const normalized = raw.trim().replace(/\s+/g, '-').toLowerCase();
  return normalized || 'sem-numero';
}

function getProposalPdfFilename() {
  return `proposta-${getExportFilenameBase()}.pdf`;
}

function getProposalHtmlFilename() {
  return `proposta-${getExportFilenameBase()}.html`;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function absolutizeResourceAttributes(root) {
  const elementsWithSrc = root.querySelectorAll('[src]');
  elementsWithSrc.forEach((el) => {
    const raw = el.getAttribute('src');
    if (!raw || raw.startsWith('data:')) return;
    try {
      el.setAttribute('src', new URL(raw, window.location.href).href);
    } catch {
      // Keep original URL when it cannot be resolved.
    }
  });

  const links = root.querySelectorAll('a[href]');
  links.forEach((el) => {
    const raw = el.getAttribute('href');
    if (!raw || raw.startsWith('#') || /^mailto:|^tel:/i.test(raw)) return;
    try {
      el.setAttribute('href', new URL(raw, window.location.href).href);
    } catch {
      // Keep original URL when it cannot be resolved.
    }
  });
}

function inlineComputedStyles(sourceRoot, targetRoot) {
  const sourceNodes = [sourceRoot, ...Array.from(sourceRoot.querySelectorAll('*'))];
  const targetNodes = [targetRoot, ...Array.from(targetRoot.querySelectorAll('*'))];
  const nodeCount = Math.min(sourceNodes.length, targetNodes.length);

  for (let index = 0; index < nodeCount; index += 1) {
    const sourceNode = sourceNodes[index];
    const targetNode = targetNodes[index];
    if (!(targetNode instanceof HTMLElement) && !(targetNode instanceof SVGElement)) continue;
    const computed = getComputedStyle(sourceNode);
    const styleText = Array.from(computed)
      .map((prop) => `${prop}:${computed.getPropertyValue(prop)};`)
      .join('');
    targetNode.setAttribute('style', styleText);
  }
}

function buildStandalonePreviewHtml(snapshot) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Proposta técnica</title>
  <style>
    html, body { margin: 0; padding: 0; background: #f1f5f9; }
    body { display: flex; justify-content: center; padding: 24px; }
  </style>
</head>
<body>
${snapshot.outerHTML}
</body>
</html>`;
}

async function triggerHtmlExport() {
  return proposalExport.exportProposalHtml();
}

function extractCssUrls(value) {
  if (!value || value === 'none') return [];
  const urls = [];
  const pattern = /url\((['"]?)(.*?)\1\)/gi;
  let match = pattern.exec(value);
  while (match) {
    const raw = String(match[2] || '').trim();
    if (raw) urls.push(raw);
    match = pattern.exec(value);
  }
  return urls;
}

function resolveAssetUrl(value) {
  const raw = String(value || '').trim();
  if (!raw || raw === 'none') return null;
  if (raw.startsWith('data:')) return raw;
  try {
    return new URL(raw, window.location.href).href;
  } catch {
    return null;
  }
}

function collectPreviewAssetUrls(preview) {
  const urls = new Set();
  const collectFromValue = (cssValue) => {
    extractCssUrls(cssValue).forEach((url) => {
      const resolved = resolveAssetUrl(url);
      if (resolved) urls.add(resolved);
    });
  };

  const allNodes = [preview, ...Array.from(preview.querySelectorAll('*'))];
  allNodes.forEach((node) => {
    const src = node instanceof HTMLImageElement ? (node.currentSrc || node.src) : '';
    const resolvedSrc = resolveAssetUrl(src);
    if (resolvedSrc) urls.add(resolvedSrc);

    ['', '::before', '::after'].forEach((pseudo) => {
      let style = null;
      try {
        style = pseudo ? getComputedStyle(node, pseudo) : getComputedStyle(node);
      } catch {
        style = null;
      }
      if (!style) return;
      collectFromValue(style.backgroundImage);
      collectFromValue(style.maskImage);
    });
  });

  return Array.from(urls);
}

function waitForImageElement(image, timeoutMs = 15000) {
  if (!(image instanceof HTMLImageElement)) return Promise.resolve();
  if (image.complete && image.naturalWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    let completed = false;
    const finalize = () => {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      image.removeEventListener('load', finalize);
      image.removeEventListener('error', finalize);
      resolve();
    };
    const timer = setTimeout(finalize, timeoutMs);
    image.addEventListener('load', finalize, { once: true });
    image.addEventListener('error', finalize, { once: true });
  });
}

function preloadImageUrl(url, timeoutMs = 15000) {
  if (!url) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    let completed = false;
    const finalize = () => {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finalize, timeoutMs);
    img.onload = finalize;
    img.onerror = finalize;
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.src = url;
    if (img.complete) finalize();
  });
}

async function ensurePreviewAssetsReady(preview) {
  if (!preview) return;
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font loading errors and proceed with export.
    }
  }

  const domImages = Array.from(preview.querySelectorAll('img'));
  await Promise.all(domImages.map((img) => waitForImageElement(img)));

  const urls = collectPreviewAssetUrls(preview);
  await Promise.all(urls.map((url) => preloadImageUrl(url)));
}

async function captureProposalCanvases(preview, { scale = EXPORT_SCALE } = {}) {
  if (!preview) throw new Error('preview element missing');
  if (typeof window.html2canvas !== 'function') {
    throw new Error('html2canvas indisponível');
  }

  proposalPreviewPagination.paginateProposalSections();
  await waitForLayoutStabilization();
  await ensurePreviewAssetsReady(preview);
  await waitForLayoutStabilization();

  const sheets = Array.from(preview.querySelectorAll('.proposal-sheet'));
  if (!sheets.length) throw new Error('nenhuma página da proposta encontrada');

  const canvases = [];
  for (const sheet of sheets) {
    const canvas = await window.html2canvas(sheet, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      imageTimeout: 20000,
      logging: false,
      scrollX: 0,
      scrollY: -window.scrollY,
      windowWidth: sheet.scrollWidth,
      windowHeight: sheet.scrollHeight,
    });
    canvases.push(canvas);
  }
  return canvases;
}

function renderPdfFromCanvases(canvases, filename) {
  if (!canvases.length) throw new Error('nenhuma página para exportar');
  const jsPdfCtor = window.jspdf?.jsPDF;
  if (typeof jsPdfCtor !== 'function') {
    throw new Error('jsPDF indisponível');
  }

  const pdf = new jsPdfCtor({
    unit: 'mm',
    format: 'a4',
    orientation: 'portrait',
    compress: true,
  });

  canvases.forEach((canvas, index) => {
    if (index > 0) pdf.addPage('a4', 'portrait');
    const imageData = canvas.toDataURL('image/jpeg', 0.98);
    pdf.addImage(imageData, 'JPEG', 0, 0, A4_MM_WIDTH, A4_MM_HEIGHT, undefined, 'FAST');
  });

  pdf.save(filename);
}

async function exportPdfWithHtml2Pdf(preview, filename) {
  const html2pdfFn = window.html2pdf;
  if (typeof html2pdfFn !== 'function') return false;
  await html2pdfFn().set({
    margin: 0,
    filename,
    pagebreak: { mode: ['css', 'legacy'] },
    html2canvas: { scale: EXPORT_SCALE, useCORS: true, scrollY: 0 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).from(preview).save();
  return true;
}

async function triggerPdf() {
  return proposalExport.exportProposalPdf();
  const preview = document.getElementById('proposalPreview');
  if (!preview) return;

  const filename = getProposalPdfFilename();
  const hasAdvancedPdfStack = typeof window.html2canvas === 'function'
    && typeof window.jspdf?.jsPDF === 'function';
  if (!hasAdvancedPdfStack) {
    const exported = await exportPdfWithHtml2Pdf(preview, filename);
    if (!exported) {
      alert('Não foi possível exportar o PDF da proposta.');
    }
    return;
  }

  try {
    const canvases = await captureProposalCanvases(preview);
    renderPdfFromCanvases(canvases, filename);
  } catch (error) {
    console.error('[ProposalView] PDF export failed', error);
    const exported = await exportPdfWithHtml2Pdf(preview, filename);
    if (!exported) {
      alert('Não foi possível exportar o PDF da proposta.');
    }
  }
}

async function runButtonAction(button, busyLabel, action) {
  return proposalExport.runButtonAction(button, busyLabel, action);
  if (button?.dataset.busy === '1') return;
  const targetButton = button || null;
  const originalLabel = targetButton?.textContent || '';
  if (targetButton) {
    targetButton.dataset.busy = '1';
    targetButton.disabled = true;
    targetButton.textContent = busyLabel;
  }
  try {
    await action();
  } catch (error) {
    console.error('[ProposalView] Action failed', error);
  } finally {
    if (targetButton) {
      targetButton.disabled = false;
      targetButton.dataset.busy = '0';
      targetButton.textContent = originalLabel;
    }
  }
}

function setupActions() {
  const defaultsBtn = document.getElementById('applyDefaults');
  const patternSelect = document.getElementById('proposalPatternSelect');

  if (patternSelect) {
    patternSelect.addEventListener('change', () => {
      const selectedPattern = findPatternById(patternSelect.value);
      const nextPatternId = selectedPattern?.id || '';
      const nextPatternName = selectedPattern?.nome || '';
      state.updateCurrentVersionField(['others', 'proposalPatternId'], nextPatternId);
      state.updateCurrentVersionField(['others', 'proposalPatternName'], nextPatternName);
      if (defaultsBtn) {
        defaultsBtn.disabled = !nextPatternId;
      }
    });
  }

  if (defaultsBtn) {
    defaultsBtn.addEventListener('click', () => {
      const selectedPatternId = normalizeText(patternSelect?.value);
      if (!selectedPatternId) {
        alert('Selecione um padr\u00E3o da proposta para aplicar.');
        return;
      }
      applyProposalPattern(selectedPatternId);
    });
  }

  const downloadBtn = document.getElementById('downloadPdf');
  downloadBtn?.addEventListener('click', () => {
    proposalExport.runButtonAction(downloadBtn, 'Exportando PDF...', () => proposalExport.exportProposalPdf());
  });
}

export const ProposalView = {
  async initialize() {
    router.initialize();
    SidebarView.initialize();

    ensureProposalEditorStructure();
    setupInputBindings();
    setupTeamBindings();
    setupWysiwygEditors();
    setupValueTableBindings();
    setupMeasurementPlanBindings();
    setupCoverPicker();
    setupProposalDocumentBindings();
    setupActions();
    proposalPreviewPagination.setupPreviewPaginationListeners();

    await Promise.all([loadBusinessContext(), loadCommercialUsers(), loadProposalPatterns(), loadProposalCovers(), loadProposalDocuments()]);
    const initialState = state.getState();
    applyBusinessAutofill(initialState);
    updatePreview(state.getState());
    state.subscribe((nextState) => {
      applyBusinessAutofill(nextState);
      updatePreview(nextState);
    });
  },
};

