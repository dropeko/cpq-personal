import { router } from './router.js';
import { operationProjectService } from './services/operationProjectService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'operations_report',
  pageLabel: 'Relatorio de operacoes',
  counterMode: 'admin',
});

const OPERATIONS_HOME_PATH = '/public/operations.html';
const OPERATIONS_PROJECT_PATH = '/public/operations-project.html';
const SECTION_KEYS = ['labor', 'equipments', 'activities', 'occurrences', 'comments', 'photos', 'attachments'];
const SECTION_LABELS = {
  labor: 'mao de obra',
  equipments: 'equipamentos',
  activities: 'atividades',
  occurrences: 'ocorrencias',
  comments: 'comentarios',
  photos: 'fotos',
  attachments: 'anexos',
};
const WEATHER_SHIFTS = ['morning', 'afternoon', 'night'];
const WEATHER_CONDITIONS = ['claro', 'nublado', 'chuvoso'];
const WEATHER_WORKABILITY = ['praticavel', 'impraticavel'];
const LABOR_TEMPLATE_ITEMS = [
  { name: 'Ajudante', group: 'own' },
  { name: 'Engenheiro', group: 'own' },
  { name: 'Inspetor - Operador de Drone', group: 'own' },
  { name: 'Inspetor de Diligenciamento', group: 'own' },
  { name: 'Inspetor de Equipamentos', group: 'own' },
  { name: "Inspetor de Equipamentos / END's", group: 'own' },
  { name: 'Inspetor de Fabricacao', group: 'own' },
  { name: 'Inspetor de Pintura', group: 'own' },
  { name: 'Inspetor de Soldagem', group: 'own' },
  { name: 'Supervisor de Campo', group: 'thirdParty' },
  { name: 'Tecnico de Seguranca', group: 'thirdParty' },
];
const EQUIPMENT_TEMPLATE_ITEMS = [
  'Aparelho ME',
  'Calibre de solda',
  'Drone',
  'LP VP-30',
  'Medidor de Pelicula Seca',
  'Medidor de Pelicula de Tinta',
  'Medidor de espessura de tinta',
  'Paquimetro',
  'Removedor E-59',
  'Revelador D-70',
  'Rugosimetro',
  'Trena',
];
const LABOR_GROUP_LABELS = {
  all: 'Todos os grupos',
  own: 'Mao de Obra Propria',
  custom: 'Personalizado',
  thirdParty: 'Terceiros',
};

const params = new URLSearchParams(window.location.search);
const projectId = String(params.get('projectId') || params.get('id') || '').trim();
const requestedReportId = String(params.get('reportId') || '').trim();

const els = {
  pageTitle: document.getElementById('operationReportPageTitle'),
  projectInfo: document.getElementById('operationReportProjectInfo'),
  backToProjectLink: document.getElementById('reportBackToProjectLink'),
  form: document.getElementById('operationReportForm'),
  saveBtn: document.getElementById('operationReportSaveBtn'),
  saveBtnFooter: document.getElementById('operationReportSaveBtnFooter'),
  status: document.getElementById('operationReportStatus'),
  fields: {
    reportNumber: document.getElementById('reportNumberInput'),
    date: document.getElementById('reportDateInput'),
    weekday: document.getElementById('reportWeekdayInput'),
    projectCode: document.getElementById('reportProjectCodeInput'),
    workStart: document.getElementById('reportWorkStartInput'),
    workEnd: document.getElementById('reportWorkEndInput'),
    breakStart: document.getElementById('reportBreakStartInput'),
    breakEnd: document.getElementById('reportBreakEndInput'),
    rainIndex: document.getElementById('weatherRainIndexInput'),
  },
  weather: {
    enable: {
      morning: document.getElementById('weatherEnableMorning'),
      afternoon: document.getElementById('weatherEnableAfternoon'),
      night: document.getElementById('weatherEnableNight'),
    },
  },
  sections: {
    labor: document.getElementById('reportListLabor'),
    equipments: document.getElementById('reportListEquipments'),
    activities: document.getElementById('reportListActivities'),
    occurrences: document.getElementById('reportListOccurrences'),
    comments: document.getElementById('reportListComments'),
    photos: document.getElementById('reportListPhotos'),
    attachments: document.getElementById('reportListAttachments'),
  },
  sectionCounters: new Map(
    Array.from(document.querySelectorAll('[data-section-count]'))
      .map((el) => [String(el.dataset.sectionCount || '').trim(), el])
  ),
  addSectionButtons: Array.from(document.querySelectorAll('[data-add-section]')),
  modalCloseButtons: Array.from(document.querySelectorAll('[data-modal-close]')),
  modals: {
    labor: {
      root: document.getElementById('laborTemplateModal'),
      searchInput: document.getElementById('laborTemplateSearchInput'),
      groupSelect: document.getElementById('laborTemplateGroupSelect'),
      groupLabel: document.getElementById('laborTemplateGroupLabel'),
      list: document.getElementById('laborTemplateList'),
      addCustomBtn: document.getElementById('laborTemplateAddCustomBtn'),
      saveBtn: document.getElementById('laborTemplateSaveBtn'),
    },
    equipments: {
      root: document.getElementById('equipmentTemplateModal'),
      searchInput: document.getElementById('equipmentTemplateSearchInput'),
      list: document.getElementById('equipmentTemplateList'),
      addCustomBtn: document.getElementById('equipmentTemplateAddCustomBtn'),
      saveBtn: document.getElementById('equipmentTemplateSaveBtn'),
    },
    activities: {
      root: document.getElementById('activityTemplateModal'),
      descriptionInput: document.getElementById('activityTemplateDescriptionInput'),
      showMoreInput: document.getElementById('activityTemplateMoreOptionsInput'),
      moreFields: document.getElementById('activityTemplateMoreFields'),
      percentInput: document.getElementById('activityTemplatePercentInput'),
      statusSelect: document.getElementById('activityTemplateStatusSelect'),
      saveBtn: document.getElementById('activityTemplateSaveBtn'),
    },
    occurrences: {
      root: document.getElementById('occurrenceTemplateModal'),
      descriptionInput: document.getElementById('occurrenceTemplateDescriptionInput'),
      tagSelect: document.getElementById('occurrenceTemplateTagSelect'),
      showMoreInput: document.getElementById('occurrenceTemplateMoreOptionsInput'),
      moreFields: document.getElementById('occurrenceTemplateMoreFields'),
      extraInput: document.getElementById('occurrenceTemplateExtraInput'),
      addTagBtn: document.getElementById('occurrenceTemplateAddTagBtn'),
      saveBtn: document.getElementById('occurrenceTemplateSaveBtn'),
    },
  },
};

const state = {
  project: null,
  reports: [],
  report: null,
  activeReportId: requestedReportId,
  sections: buildEmptySections(),
  activeModalKey: '',
  saving: false,
  templates: {
    laborCustomItems: [],
    equipmentCustomItems: [],
    occurrenceTags: ['Seguranca', 'Qualidade', 'Atraso', 'Equipamento'],
    laborSelected: new Set(),
    equipmentSelected: new Set(),
  },
};

function buildEmptySections() {
  return SECTION_KEYS.reduce((acc, key) => {
    acc[key] = [];
    return acc;
  }, {});
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeDateOnly(value) {
  const raw = normalizeText(value);
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function normalizeTime(value) {
  const raw = normalizeText(value);
  if (!raw) return '';
  const match = raw.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return '';
  return `${match[1]}:${match[2]}`;
}

function normalizeWeatherCondition(value) {
  const raw = normalizeText(value).toLowerCase();
  if (WEATHER_CONDITIONS.includes(raw)) return raw;
  return '';
}

function normalizeWeatherWorkability(value) {
  const raw = normalizeText(value).toLowerCase();
  if (WEATHER_WORKABILITY.includes(raw)) return raw;
  return '';
}

function normalizeRainIndex(value) {
  const raw = String(value ?? '').trim().replace(',', '.');
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Number(parsed.toFixed(2));
}

function normalizeEntries(rawEntries = []) {
  if (!Array.isArray(rawEntries)) return [];
  return rawEntries
    .map((entry, index) => {
      if (typeof entry === 'string') {
        const text = normalizeText(entry);
        if (!text) return null;
        return {
          id: `entry_${index + 1}`,
          text,
          createdAt: new Date().toISOString(),
        };
      }

      if (!entry || typeof entry !== 'object') return null;
      const text = normalizeText(entry.text ?? entry.description ?? entry.label ?? entry.name ?? entry.value ?? '');
      if (!text) return null;

      const parsedCreatedAt = new Date(entry.createdAt || Date.now());
      const createdAt = Number.isNaN(parsedCreatedAt.getTime())
        ? new Date().toISOString()
        : parsedCreatedAt.toISOString();

      return {
        id: normalizeText(entry.id) || `entry_${index + 1}`,
        text,
        createdAt,
      };
    })
    .filter(Boolean);
}

function normalizeSections(rawSections = {}) {
  const source = (rawSections && typeof rawSections === 'object') ? rawSections : {};
  return SECTION_KEYS.reduce((acc, sectionKey) => {
    acc[sectionKey] = normalizeEntries(source[sectionKey]);
    return acc;
  }, buildEmptySections());
}

function normalizeReportNumber(value, fallback = 1) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return fallback;
}

function buildReportId() {
  return `report_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildEntryId() {
  return `entry_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createSectionEntry(text) {
  return {
    id: buildEntryId(),
    text: normalizeText(text),
    createdAt: new Date().toISOString(),
  };
}

function appendSectionEntries(sectionKey, entries = []) {
  const key = normalizeText(sectionKey);
  if (!SECTION_KEYS.includes(key)) return;
  const safeEntries = entries
    .map((entry) => normalizeText(entry))
    .filter(Boolean)
    .map((entry) => createSectionEntry(entry));
  if (!safeEntries.length) return;

  const current = Array.isArray(state.sections[key]) ? state.sections[key].slice() : [];
  state.sections[key] = [...current, ...safeEntries];
  renderSection(key);
}

function formatWeekday(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  const label = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(date);
  const trimmed = String(label || '').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : '';
}

function buildDefaultReport(reportNumber = 1, projectCode = '') {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: buildReportId(),
    reportNumber,
    date: today,
    weekday: formatWeekday(today),
    projectCode: normalizeText(projectCode),
    workHours: {
      start: '',
      end: '',
      breakStart: '',
      breakEnd: '',
    },
    weather: {
      morning: { enabled: true, condition: 'claro', workability: 'praticavel' },
      afternoon: { enabled: true, condition: 'claro', workability: 'praticavel' },
      night: { enabled: false, condition: 'claro', workability: 'praticavel' },
      rainIndexMm: null,
    },
    sections: buildEmptySections(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function normalizeReport(rawReport, index = 0) {
  if (!rawReport || typeof rawReport !== 'object') return null;

  const date = normalizeDateOnly(rawReport.date) || new Date().toISOString().slice(0, 10);
  const weatherSource = (rawReport.weather && typeof rawReport.weather === 'object') ? rawReport.weather : {};
  const workHoursSource = (rawReport.workHours && typeof rawReport.workHours === 'object') ? rawReport.workHours : {};

  const parsedCreatedAt = new Date(rawReport.createdAt || Date.now());
  const createdAt = Number.isNaN(parsedCreatedAt.getTime())
    ? new Date().toISOString()
    : parsedCreatedAt.toISOString();
  const parsedUpdatedAt = new Date(rawReport.updatedAt || rawReport.createdAt || Date.now());
  const updatedAt = Number.isNaN(parsedUpdatedAt.getTime())
    ? new Date().toISOString()
    : parsedUpdatedAt.toISOString();

  const report = {
    id: normalizeText(rawReport.id) || `report_${index + 1}`,
    reportNumber: normalizeReportNumber(rawReport.reportNumber, index + 1),
    date,
    weekday: normalizeText(rawReport.weekday) || formatWeekday(date),
    projectCode: normalizeText(rawReport.projectCode),
    workHours: {
      start: normalizeTime(workHoursSource.start),
      end: normalizeTime(workHoursSource.end),
      breakStart: normalizeTime(workHoursSource.breakStart),
      breakEnd: normalizeTime(workHoursSource.breakEnd),
    },
    weather: {
      morning: {
        enabled: Boolean(weatherSource?.morning?.enabled),
        condition: normalizeWeatherCondition(weatherSource?.morning?.condition) || 'claro',
        workability: normalizeWeatherWorkability(weatherSource?.morning?.workability) || 'praticavel',
      },
      afternoon: {
        enabled: Boolean(weatherSource?.afternoon?.enabled),
        condition: normalizeWeatherCondition(weatherSource?.afternoon?.condition) || 'claro',
        workability: normalizeWeatherWorkability(weatherSource?.afternoon?.workability) || 'praticavel',
      },
      night: {
        enabled: Boolean(weatherSource?.night?.enabled),
        condition: normalizeWeatherCondition(weatherSource?.night?.condition) || 'claro',
        workability: normalizeWeatherWorkability(weatherSource?.night?.workability) || 'praticavel',
      },
      rainIndexMm: normalizeRainIndex(weatherSource.rainIndexMm),
    },
    sections: normalizeSections(rawReport.sections),
    createdAt,
    updatedAt,
  };

  if (!report.id) {
    report.id = buildReportId();
  }
  return report;
}

function normalizeReports(rawReports = []) {
  if (!Array.isArray(rawReports)) return [];
  return rawReports
    .map((report, index) => normalizeReport(report, index))
    .filter(Boolean)
    .sort((a, b) => {
      const dateA = new Date(a.date || a.updatedAt || 0).getTime();
      const dateB = new Date(b.date || b.updatedAt || 0).getTime();
      if (dateA !== dateB) return dateB - dateA;
      return b.reportNumber - a.reportNumber;
    });
}

function setStatus(message, type = '') {
  if (!els.status) return;
  els.status.textContent = message || '';
  els.status.classList.remove('error', 'success');
  if (type) {
    els.status.classList.add(type);
  }
}

function setSaving(isSaving) {
  state.saving = Boolean(isSaving);
  if (els.saveBtn) {
    els.saveBtn.disabled = state.saving;
    els.saveBtn.textContent = state.saving ? 'Salvando...' : 'Salvar relatorio';
  }
  if (els.saveBtnFooter) {
    els.saveBtnFooter.disabled = state.saving;
    els.saveBtnFooter.textContent = state.saving ? 'Salvando...' : 'Salvar relatorio';
  }
  els.addSectionButtons.forEach((button) => {
    button.disabled = state.saving;
  });
  Object.values(els.sections).forEach((container) => {
    container?.querySelectorAll('[data-remove-entry-id]').forEach((button) => {
      button.disabled = state.saving;
    });
  });
  Object.values(els.modals).forEach((modalConfig) => {
    if (!modalConfig || typeof modalConfig !== 'object') return;
    Object.values(modalConfig).forEach((element) => {
      if (!(element instanceof HTMLElement)) return;
      if (element.tagName === 'BUTTON' || element.tagName === 'INPUT' || element.tagName === 'SELECT' || element.tagName === 'TEXTAREA') {
        element.disabled = state.saving;
      }
    });
  });
}

function setModalOpen(modalKey, isOpen) {
  const modalConfig = els.modals[modalKey];
  const root = modalConfig?.root;
  if (!root) return;

  const open = Boolean(isOpen);
  root.hidden = !open;
  root.classList.toggle('is-open', open);
  state.activeModalKey = open ? modalKey : '';
}

function closeModal(modalKey = state.activeModalKey) {
  if (!modalKey) return;
  setModalOpen(modalKey, false);
}

function closeAllModals() {
  Object.keys(els.modals).forEach((modalKey) => {
    setModalOpen(modalKey, false);
  });
}

function setRadioValue(groupName, value, fallback = '') {
  const nextValue = normalizeText(value);
  if (nextValue) {
    const match = document.querySelector(`input[name="${groupName}"][value="${nextValue}"]`);
    if (match instanceof HTMLInputElement) {
      match.checked = true;
      return;
    }
  }
  const safeFallback = normalizeText(fallback);
  if (safeFallback) {
    const fallbackInput = document.querySelector(`input[name="${groupName}"][value="${safeFallback}"]`);
    if (fallbackInput instanceof HTMLInputElement) {
      fallbackInput.checked = true;
      return;
    }
  }
  const first = document.querySelector(`input[name="${groupName}"]`);
  if (first instanceof HTMLInputElement) {
    first.checked = true;
  }
}

function getRadioValue(groupName, fallback = '') {
  const selected = document.querySelector(`input[name="${groupName}"]:checked`);
  if (!(selected instanceof HTMLInputElement)) return fallback;
  return String(selected.value || fallback);
}

function cloneSections(source = buildEmptySections()) {
  const normalized = normalizeSections(source);
  return SECTION_KEYS.reduce((acc, sectionKey) => {
    acc[sectionKey] = normalized[sectionKey].map((entry) => ({ ...entry }));
    return acc;
  }, buildEmptySections());
}

function normalizeCompareText(value) {
  return normalizeText(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getLaborTemplateItems() {
  const customItems = state.templates.laborCustomItems.map((name) => ({
    name,
    group: 'custom',
  }));
  return [...LABOR_TEMPLATE_ITEMS, ...customItems];
}

function renderLaborTemplateList() {
  const modal = els.modals.labor;
  if (!modal?.list) return;

  const group = normalizeText(modal.groupSelect?.value || 'all') || 'all';
  const searchTerm = normalizeCompareText(modal.searchInput?.value || '');
  const items = getLaborTemplateItems()
    .filter((item) => {
      if (group !== 'all' && item.group !== group) return false;
      if (!searchTerm) return true;
      return normalizeCompareText(item.name).includes(searchTerm);
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));

  if (modal.groupLabel) {
    modal.groupLabel.textContent = LABOR_GROUP_LABELS[group] || LABOR_GROUP_LABELS.all;
  }

  modal.list.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'template-muted';
    empty.textContent = 'Nenhum item encontrado.';
    modal.list.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const label = document.createElement('label');
    label.className = 'template-list-item';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = item.name;
    checkbox.checked = state.templates.laborSelected.has(item.name);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        state.templates.laborSelected.add(item.name);
      } else {
        state.templates.laborSelected.delete(item.name);
      }
    });

    const text = document.createElement('span');
    text.textContent = item.name;

    label.appendChild(checkbox);
    label.appendChild(text);
    modal.list.appendChild(label);
  });
}

function openLaborTemplateModal() {
  state.templates.laborSelected = new Set();
  const modal = els.modals.labor;
  if (modal?.searchInput) modal.searchInput.value = '';
  if (modal?.groupSelect) modal.groupSelect.value = 'all';
  renderLaborTemplateList();
  setModalOpen('labor', true);
}

function addCustomLaborTemplate() {
  const value = window.prompt('Nome da nova mao de obra:');
  const name = normalizeText(value);
  if (!name) return;
  const alreadyExists = getLaborTemplateItems().some((item) => normalizeCompareText(item.name) === normalizeCompareText(name));
  if (!alreadyExists) {
    state.templates.laborCustomItems.push(name);
  }
  if (els.modals.labor.groupSelect) {
    els.modals.labor.groupSelect.value = 'custom';
  }
  state.templates.laborSelected.add(name);
  renderLaborTemplateList();
}

function saveLaborTemplateSelection() {
  const selected = Array.from(state.templates.laborSelected);
  if (!selected.length) {
    setStatus('Selecione ao menos uma mao de obra para adicionar.', 'error');
    return;
  }
  appendSectionEntries('labor', selected);
  closeModal('labor');
  setStatus('');
}

function getEquipmentTemplateItems() {
  return [...EQUIPMENT_TEMPLATE_ITEMS, ...state.templates.equipmentCustomItems];
}

function renderEquipmentTemplateList() {
  const modal = els.modals.equipments;
  if (!modal?.list) return;

  const searchTerm = normalizeCompareText(modal.searchInput?.value || '');
  const items = getEquipmentTemplateItems()
    .filter((name) => {
      if (!searchTerm) return true;
      return normalizeCompareText(name).includes(searchTerm);
    })
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));

  modal.list.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'template-muted';
    empty.textContent = 'Nenhum item encontrado.';
    modal.list.appendChild(empty);
    return;
  }

  items.forEach((name) => {
    const label = document.createElement('label');
    label.className = 'template-list-item';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = name;
    checkbox.checked = state.templates.equipmentSelected.has(name);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        state.templates.equipmentSelected.add(name);
      } else {
        state.templates.equipmentSelected.delete(name);
      }
    });

    const text = document.createElement('span');
    text.textContent = name;

    label.appendChild(checkbox);
    label.appendChild(text);
    modal.list.appendChild(label);
  });
}

function openEquipmentTemplateModal() {
  state.templates.equipmentSelected = new Set();
  const modal = els.modals.equipments;
  if (modal?.searchInput) modal.searchInput.value = '';
  renderEquipmentTemplateList();
  setModalOpen('equipments', true);
}

function addCustomEquipmentTemplate() {
  const value = window.prompt('Nome do novo equipamento:');
  const name = normalizeText(value);
  if (!name) return;
  const alreadyExists = getEquipmentTemplateItems().some((item) => normalizeCompareText(item) === normalizeCompareText(name));
  if (!alreadyExists) {
    state.templates.equipmentCustomItems.push(name);
  }
  state.templates.equipmentSelected.add(name);
  renderEquipmentTemplateList();
}

function saveEquipmentTemplateSelection() {
  const selected = Array.from(state.templates.equipmentSelected);
  if (!selected.length) {
    setStatus('Selecione ao menos um equipamento para adicionar.', 'error');
    return;
  }
  appendSectionEntries('equipments', selected);
  closeModal('equipments');
  setStatus('');
}

function toggleActivityMoreOptions() {
  const modal = els.modals.activities;
  if (!modal?.moreFields) return;
  const visible = Boolean(modal.showMoreInput?.checked);
  modal.moreFields.classList.toggle('is-hidden', !visible);
}

function openActivityTemplateModal() {
  const modal = els.modals.activities;
  if (modal?.descriptionInput) modal.descriptionInput.value = '';
  if (modal?.showMoreInput) modal.showMoreInput.checked = false;
  if (modal?.percentInput) modal.percentInput.value = '';
  if (modal?.statusSelect) modal.statusSelect.value = 'Em andamento';
  toggleActivityMoreOptions();
  setModalOpen('activities', true);
}

function saveActivityTemplate() {
  const modal = els.modals.activities;
  const description = normalizeText(modal?.descriptionInput?.value);
  if (!description) {
    setStatus('Descricao da atividade e obrigatoria.', 'error');
    modal?.descriptionInput?.focus();
    return;
  }

  let text = description;
  if (modal?.showMoreInput?.checked) {
    const status = normalizeText(modal?.statusSelect?.value) || 'Em andamento';
    const percentValue = normalizeText(modal?.percentInput?.value);
    const percent = percentValue ? Number(percentValue) : Number.NaN;
    const percentLabel = Number.isFinite(percent) ? ` | ${percent.toFixed(2).replace('.', ',')}%` : '';
    text = `${description} | ${status}${percentLabel}`;
  }

  appendSectionEntries('activities', [text]);
  closeModal('activities');
  setStatus('');
}

function populateOccurrenceTagOptions() {
  const modal = els.modals.occurrences;
  const select = modal?.tagSelect;
  if (!select) return;

  const currentValue = normalizeText(select.value);
  const fragment = document.createDocumentFragment();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecione as tags';
  fragment.appendChild(placeholder);

  state.templates.occurrenceTags
    .slice()
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }))
    .forEach((tag) => {
      const option = document.createElement('option');
      option.value = tag;
      option.textContent = tag;
      fragment.appendChild(option);
    });

  select.innerHTML = '';
  select.appendChild(fragment);
  if (currentValue && state.templates.occurrenceTags.includes(currentValue)) {
    select.value = currentValue;
  }
}

function toggleOccurrenceMoreOptions() {
  const modal = els.modals.occurrences;
  if (!modal?.moreFields) return;
  const visible = Boolean(modal.showMoreInput?.checked);
  modal.moreFields.classList.toggle('is-hidden', !visible);
}

function openOccurrenceTemplateModal() {
  const modal = els.modals.occurrences;
  if (modal?.descriptionInput) modal.descriptionInput.value = '';
  if (modal?.showMoreInput) modal.showMoreInput.checked = false;
  if (modal?.extraInput) modal.extraInput.value = '';
  populateOccurrenceTagOptions();
  if (modal?.tagSelect) modal.tagSelect.value = '';
  toggleOccurrenceMoreOptions();
  setModalOpen('occurrences', true);
}

function addOccurrenceTagOption() {
  const value = window.prompt('Nome da nova tag de ocorrencia:');
  const tag = normalizeText(value);
  if (!tag) return;
  const exists = state.templates.occurrenceTags
    .some((currentTag) => normalizeCompareText(currentTag) === normalizeCompareText(tag));
  if (!exists) {
    state.templates.occurrenceTags.push(tag);
  }
  populateOccurrenceTagOptions();
  if (els.modals.occurrences.tagSelect) {
    els.modals.occurrences.tagSelect.value = tag;
  }
}

function saveOccurrenceTemplate() {
  const modal = els.modals.occurrences;
  const description = normalizeText(modal?.descriptionInput?.value);
  if (!description) {
    setStatus('Descricao da ocorrencia e obrigatoria.', 'error');
    modal?.descriptionInput?.focus();
    return;
  }

  const tag = normalizeText(modal?.tagSelect?.value);
  const extra = modal?.showMoreInput?.checked
    ? normalizeText(modal?.extraInput?.value)
    : '';
  const tagsLabel = tag ? ` [${tag}]` : '';
  const extraLabel = extra ? ` | ${extra}` : '';
  appendSectionEntries('occurrences', [`${description}${tagsLabel}${extraLabel}`]);
  closeModal('occurrences');
  setStatus('');
}

function openSectionTemplate(sectionKey) {
  const key = normalizeText(sectionKey);
  if (key === 'labor') {
    openLaborTemplateModal();
    return;
  }
  if (key === 'equipments') {
    openEquipmentTemplateModal();
    return;
  }
  if (key === 'activities') {
    openActivityTemplateModal();
    return;
  }
  if (key === 'occurrences') {
    openOccurrenceTemplateModal();
    return;
  }

  const label = SECTION_LABELS[key] || 'item';
  const value = window.prompt(`Descreva o item para ${label}:`);
  const text = normalizeText(value);
  if (!text) return;
  appendSectionEntries(key, [text]);
}

function renderSection(sectionKey) {
  const container = els.sections[sectionKey];
  if (!container) return;

  const items = Array.isArray(state.sections[sectionKey]) ? state.sections[sectionKey] : [];
  container.innerHTML = '';

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'list-item-empty';
    empty.textContent = 'Nenhum item registrado.';
    container.appendChild(empty);
  } else {
    items.forEach((item) => {
      const row = document.createElement('article');
      row.className = 'list-item-row';

      const text = document.createElement('p');
      text.className = 'list-item-text';
      text.textContent = item.text;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn ghost';
      removeBtn.textContent = 'Remover';
      removeBtn.dataset.removeSection = sectionKey;
      removeBtn.dataset.removeEntryId = item.id;
      removeBtn.disabled = state.saving;

      row.appendChild(text);
      row.appendChild(removeBtn);
      container.appendChild(row);
    });
  }

  const counter = els.sectionCounters.get(sectionKey);
  if (counter) {
    counter.textContent = String(items.length);
  }
}

function renderAllSections() {
  SECTION_KEYS.forEach((sectionKey) => {
    renderSection(sectionKey);
  });
}

function updateWeekdayField() {
  if (!els.fields.date || !els.fields.weekday) return;
  const date = normalizeDateOnly(els.fields.date.value);
  els.fields.weekday.value = date ? formatWeekday(date) : '';
}

function renderPageHeader() {
  if (!state.project) return;

  const reportNumber = state.report?.reportNumber || '-';
  if (els.pageTitle) {
    els.pageTitle.textContent = `Relatorio diario de obra (RDO #${reportNumber})`;
  }

  if (els.projectInfo) {
    const projectName = normalizeText(state.project?.name) || 'Projeto sem nome';
    const clientName = normalizeText(state.project?.client) || 'Cliente nao informado';
    els.projectInfo.textContent = `Projeto: ${projectName} | Cliente: ${clientName}`;
  }

  if (els.backToProjectLink) {
    els.backToProjectLink.href = state.project?._id
      ? `${OPERATIONS_PROJECT_PATH}?id=${encodeURIComponent(state.project._id)}`
      : OPERATIONS_HOME_PATH;
  }
}

function fillForm(report) {
  state.report = report;
  state.sections = cloneSections(report?.sections);

  if (els.fields.reportNumber) {
    els.fields.reportNumber.value = String(report?.reportNumber || 1);
  }
  if (els.fields.date) {
    els.fields.date.value = normalizeDateOnly(report?.date) || new Date().toISOString().slice(0, 10);
  }
  if (els.fields.weekday) {
    els.fields.weekday.value = normalizeText(report?.weekday) || formatWeekday(els.fields.date?.value || '');
  }
  if (els.fields.projectCode) {
    els.fields.projectCode.value = normalizeText(report?.projectCode);
  }
  if (els.fields.workStart) {
    els.fields.workStart.value = normalizeTime(report?.workHours?.start);
  }
  if (els.fields.workEnd) {
    els.fields.workEnd.value = normalizeTime(report?.workHours?.end);
  }
  if (els.fields.breakStart) {
    els.fields.breakStart.value = normalizeTime(report?.workHours?.breakStart);
  }
  if (els.fields.breakEnd) {
    els.fields.breakEnd.value = normalizeTime(report?.workHours?.breakEnd);
  }
  if (els.fields.rainIndex) {
    const rainIndex = normalizeRainIndex(report?.weather?.rainIndexMm);
    els.fields.rainIndex.value = rainIndex === null ? '' : String(rainIndex);
  }

  WEATHER_SHIFTS.forEach((shiftKey) => {
    const shiftData = report?.weather?.[shiftKey] || {};
    const enableInput = els.weather.enable[shiftKey];
    if (enableInput) {
      enableInput.checked = Boolean(shiftData.enabled);
    }

    const suffix = shiftKey.charAt(0).toUpperCase() + shiftKey.slice(1);
    setRadioValue(`weatherCondition${suffix}`, normalizeWeatherCondition(shiftData.condition), 'claro');
    setRadioValue(`weatherWorkability${suffix}`, normalizeWeatherWorkability(shiftData.workability), 'praticavel');
  });

  renderAllSections();
  renderPageHeader();
}

function nextReportNumber(reports = []) {
  const maxNumber = reports.reduce((max, report) => {
    const number = normalizeReportNumber(report?.reportNumber, 0);
    return Math.max(max, number);
  }, 0);
  return maxNumber + 1;
}

function collectReportPayload() {
  const baseId = normalizeText(state.report?.id) || buildReportId();
  const baseCreatedAt = state.report?.createdAt || new Date().toISOString();
  const date = normalizeDateOnly(els.fields.date?.value) || new Date().toISOString().slice(0, 10);
  const reportNumber = normalizeReportNumber(els.fields.reportNumber?.value, 1);

  const weather = {};
  WEATHER_SHIFTS.forEach((shiftKey) => {
    const suffix = shiftKey.charAt(0).toUpperCase() + shiftKey.slice(1);
    weather[shiftKey] = {
      enabled: Boolean(els.weather.enable[shiftKey]?.checked),
      condition: normalizeWeatherCondition(getRadioValue(`weatherCondition${suffix}`, 'claro')) || 'claro',
      workability: normalizeWeatherWorkability(getRadioValue(`weatherWorkability${suffix}`, 'praticavel')) || 'praticavel',
    };
  });
  weather.rainIndexMm = normalizeRainIndex(els.fields.rainIndex?.value);

  return {
    id: baseId,
    reportNumber,
    date,
    weekday: formatWeekday(date),
    projectCode: normalizeText(els.fields.projectCode?.value),
    workHours: {
      start: normalizeTime(els.fields.workStart?.value),
      end: normalizeTime(els.fields.workEnd?.value),
      breakStart: normalizeTime(els.fields.breakStart?.value),
      breakEnd: normalizeTime(els.fields.breakEnd?.value),
    },
    weather,
    sections: cloneSections(state.sections),
    createdAt: baseCreatedAt,
    updatedAt: new Date().toISOString(),
  };
}

async function saveReport(event) {
  event.preventDefault();
  if (!projectId) return;

  try {
    setSaving(true);
    setStatus('Salvando relatorio...');

    const reportPayload = collectReportPayload();
    const reportsPayload = Array.isArray(state.reports) ? state.reports.map((report) => ({ ...report })) : [];
    const index = reportsPayload.findIndex((report) => String(report?.id || '') === reportPayload.id);
    if (index >= 0) {
      reportsPayload[index] = reportPayload;
    } else {
      reportsPayload.push(reportPayload);
    }

    const updatedProject = await operationProjectService.updateProject(projectId, {
      reports: reportsPayload,
    });
    if (!updatedProject) {
      throw new Error('Projeto nao retornado na atualizacao.');
    }

    state.project = updatedProject;
    state.reports = normalizeReports(updatedProject?.others?.reports);

    let saved = state.reports.find((report) => report.id === reportPayload.id);
    if (!saved) {
      saved = state.reports.find((report) => (
        report.reportNumber === reportPayload.reportNumber
        && report.date === reportPayload.date
      ));
    }
    state.report = saved || normalizeReport(reportPayload, 0);
    state.activeReportId = state.report?.id || '';

    if (state.activeReportId) {
      const nextParams = new URLSearchParams(window.location.search);
      nextParams.set('projectId', projectId);
      nextParams.set('reportId', state.activeReportId);
      const nextQuery = nextParams.toString();
      window.history.replaceState({}, '', `${window.location.pathname}?${nextQuery}`);
    }

    fillForm(state.report);
    setStatus('Relatorio salvo com sucesso.', 'success');
  } catch (error) {
    console.error('[operation-report] Falha ao salvar relatorio', error);
    setStatus('Falha ao salvar relatorio.', 'error');
  } finally {
    setSaving(false);
  }
}

function removeSectionEntry(sectionKey, entryId) {
  const key = normalizeText(sectionKey);
  if (!SECTION_KEYS.includes(key)) return;
  const safeEntryId = normalizeText(entryId);
  if (!safeEntryId) return;

  const current = Array.isArray(state.sections[key]) ? state.sections[key] : [];
  state.sections[key] = current.filter((entry) => String(entry?.id || '') !== safeEntryId);
  renderSection(key);
}

function setupEvents() {
  els.form?.addEventListener('submit', saveReport);
  els.fields.date?.addEventListener('change', updateWeekdayField);

  els.addSectionButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const sectionKey = String(button.dataset.addSection || '').trim();
      openSectionTemplate(sectionKey);
    });
  });

  Object.values(els.sections).forEach((container) => {
    container?.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const button = target.closest('[data-remove-section][data-remove-entry-id]');
      if (!(button instanceof HTMLElement)) return;
      removeSectionEntry(button.dataset.removeSection, button.dataset.removeEntryId);
    });
  });

  els.modalCloseButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const modalKey = String(button.dataset.modalClose || '').trim();
      closeModal(modalKey);
    });
  });

  Object.entries(els.modals).forEach(([modalKey, modalConfig]) => {
    modalConfig?.root?.addEventListener('click', (event) => {
      if (event.target === modalConfig.root) {
        closeModal(modalKey);
      }
    });
  });

  els.modals.labor.searchInput?.addEventListener('input', renderLaborTemplateList);
  els.modals.labor.groupSelect?.addEventListener('change', renderLaborTemplateList);
  els.modals.labor.addCustomBtn?.addEventListener('click', addCustomLaborTemplate);
  els.modals.labor.saveBtn?.addEventListener('click', saveLaborTemplateSelection);

  els.modals.equipments.searchInput?.addEventListener('input', renderEquipmentTemplateList);
  els.modals.equipments.addCustomBtn?.addEventListener('click', addCustomEquipmentTemplate);
  els.modals.equipments.saveBtn?.addEventListener('click', saveEquipmentTemplateSelection);

  els.modals.activities.showMoreInput?.addEventListener('change', toggleActivityMoreOptions);
  els.modals.activities.saveBtn?.addEventListener('click', saveActivityTemplate);

  els.modals.occurrences.showMoreInput?.addEventListener('change', toggleOccurrenceMoreOptions);
  els.modals.occurrences.addTagBtn?.addEventListener('click', addOccurrenceTagOption);
  els.modals.occurrences.saveBtn?.addEventListener('click', saveOccurrenceTemplate);

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.activeModalKey) {
      closeAllModals();
    }
  });
}

function initializeFromProject(project) {
  state.project = project;
  state.reports = normalizeReports(project?.others?.reports);

  let report = null;
  if (state.activeReportId) {
    report = state.reports.find((item) => item.id === state.activeReportId) || null;
  }

  if (!report) {
    const defaultProjectCode = normalizeText(project?.costCenterNumber || project?.name || '');
    report = buildDefaultReport(nextReportNumber(state.reports), defaultProjectCode);
  }

  fillForm(report);
  setStatus('');
}

async function loadProject() {
  if (!projectId) {
    window.location.href = OPERATIONS_HOME_PATH;
    return;
  }

  setStatus('Carregando projeto...');
  const project = await operationProjectService.getById(projectId);
  if (!project) {
    alert('Projeto nao encontrado.');
    window.location.href = OPERATIONS_HOME_PATH;
    return;
  }

  initializeFromProject(project);
}

fetch('shared/sidebar.html')
  .then((res) => res.text())
  .then(async (html) => {
    document.getElementById('sidebar-container').innerHTML = html;
    await SidebarView.initialize();
    setupEvents();
    await loadProject();
  })
  .catch((error) => {
    console.error('[operation-report] Falha ao carregar pagina', error);
    setStatus('Falha ao carregar componentes da pagina.', 'error');
  });
