import { getInitialState } from './schema.js';
import { formatRoleLabel } from '../../utils/roleLabels.js';
import {
  calculateLaborChargesTotal,
  cloneDefaultLaborChargesItems,
  normalizeLaborChargePercent,
  normalizeLaborChargesItems,
  updateLaborChargeItems,
} from '../../utils/laborCharges.js';

/**
 * @file Contém todas as funções puras que modificam o estado da aplicação.
 * Cada função recebe o estado e um payload e retorna o estado modificado, sem efeitos colaterais.
 *//**
* @param {string} dateStr - The date in YYYY-MM-DD format.
* @returns {'DU'|'SAB'|'DOM/FER'} The prefix for the day type.
*/
function getDayTypePrefixFromDate(dateStr) {
  if (!dateStr) return 'DU';
  const parts = dateStr.split('-');
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  const dayOfWeek = date.getDay();
  if (dayOfWeek === 0) return 'DOM/FER'; // Sunday
  if (dayOfWeek === 6) return 'SAB';   // Saturday
  return 'DU'; // Weekday
}
function calcWorkers(row = {}, columns = [], shiftMode = "both") {
  const showDay = shiftMode === "day" || shiftMode === "both";
  const showNight = shiftMode === "night" || shiftMode === "both";
  let max = 0;
  for (const col of columns) {
    let sum = 0;
    if (showDay) sum += Number(row.data?.[`${col.id}_D`]) || 0;
    if (showNight) sum += Number(row.data?.[`${col.id}_N`]) || 0;
    if (sum > max) max = sum;
  }
  return max;
}

function calcDays(row = {}, columns = [], shiftMode = "both", extrasVisibility = {}) {
  const showDay = shiftMode === "day" || shiftMode === "both";
  const showNight = shiftMode === "night" || shiftMode === "both";
  let days = 0;
  for (const col of columns) {
    let hasValue = false;
    if (showDay && (Number(row.data?.[`${col.id}_D`]) || 0) > 0) hasValue = true;
    if (showNight && (Number(row.data?.[`${col.id}_N`]) || 0) > 0) hasValue = true;
    if (hasValue) days += 1;
  }

  const extras = row.extras || {};
  if (extrasVisibility.integracao !== false && (Number(extras.integracao) || 0) > 0) days += 1;
  if (extrasVisibility.mobilizacao !== false && (Number(extras.mobilizacao) || 0) > 0) days += 1;
  if (extrasVisibility.desmobilizacao !== false && (Number(extras.desmobilizacao) || 0) > 0) days += 1;

  return days;
}

function resolveRowRole(row, fallback) {
  return String(row?.role || fallback || '').trim();
}

function buildNextRowLabel(rows = {}, role) {
  const baseRole = String(role || '').trim();
  if (!baseRole) return 'Funcao';
  let count = 0;
  Object.entries(rows || {}).forEach(([key, row]) => {
    const existingRole = resolveRowRole(row, key);
    if (existingRole === baseRole) count += 1;
  });
  let index = count + 1;
  let label = formatRoleLabel(baseRole, index);
  while (rows[label]) {
    index += 1;
    label = formatRoleLabel(baseRole, index);
  }
  return label;
}

const FUNC_COL_WIDTH_MIN = 160;
const FUNC_COL_WIDTH_MAX = 800;
const FUNC_COL_WIDTH_DEFAULT = getInitialState().versions[0].grid.funcColWidth || 220;
const GRID_ZOOM_MIN = 55;
const GRID_ZOOM_MAX = 100;
const GRID_ZOOM_DEFAULT = getInitialState().versions[0].grid.zoom || 100;

function normalizeFuncColWidth(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return FUNC_COL_WIDTH_DEFAULT;
  const clamped = Math.max(FUNC_COL_WIDTH_MIN, Math.min(FUNC_COL_WIDTH_MAX, num));
  return Math.round(clamped);
}

function normalizeGridZoom(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return GRID_ZOOM_DEFAULT;
  const clamped = Math.max(GRID_ZOOM_MIN, Math.min(GRID_ZOOM_MAX, num));
  return Math.round(clamped / 5) * 5;
}

function ensureLaborChargesState(version) {
  if (!version.costs) version.costs = {};
  version.costs.laborChargesItems = normalizeLaborChargesItems(
    version.costs.laborChargesItems,
    { legacyTotalPercent: version.costs.laborChargesPct }
  );
  version.costs.laborChargesPct = calculateLaborChargesTotal(version.costs.laborChargesItems);
}

function setLaborChargesItems(version, items, fallbackPct) {
  if (!version.costs) version.costs = {};
  version.costs.laborChargesItems = normalizeLaborChargesItems(items, { legacyTotalPercent: fallbackPct });
  version.costs.laborChargesPct = calculateLaborChargesTotal(version.costs.laborChargesItems);
}

function refreshWorkersForVersion(version) {
  const columns = version.grid?.columns || [];
  const shiftMode = version.grid?.shiftMode || "both";
  const rows = version.grid?.rows || {};
  for (const funcName of Object.keys(rows)) {
    rows[funcName].workers = calcWorkers(rows[funcName], columns, shiftMode);
  }
}

function refreshDaysForVersion(version) {
  const columns = version.grid?.columns || [];
  const shiftMode = version.grid?.shiftMode || "both";
  const extrasVisibility = version.grid?.extrasVisibility || {};
  const rows = version.grid?.rows || {};
  for (const funcName of Object.keys(rows)) {
    rows[funcName].days = calcDays(rows[funcName], columns, shiftMode, extrasVisibility);
  }
}

function normalizeRowsWithId(rows, prefix) {
  const safeRows = Array.isArray(rows)
    ? rows.filter((row) => row && typeof row === 'object')
    : [];
  const seen = new Set();
  let counter = 1;
  const normalizeId = (value) => {
    const id = String(value || '').trim();
    if (!id || seen.has(id)) return null;
    seen.add(id);
    return id;
  };
  const makeId = () => {
    let id;
    do {
      id = `${prefix}_${Date.now().toString(36)}_${counter++}`;
    } while (seen.has(id));
    seen.add(id);
    return id;
  };
  return safeRows.map((row) => {
    const existingId = normalizeId(row.id);
    if (existingId) return { ...row, id: existingId };
    return { ...row, id: makeId() };
  });
}

function normalizeCostType(value) {
  return value === 'ter' ? 'ter' : 'isq';
}

function normalizeOtherCosts(rows) {
  return normalizeRowsWithId(rows, 'oc').map(row => ({
    ...row,
    costType: normalizeCostType(row.costType),
  }));
}

function normalizeRoleKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeBaseRole(value) {
  const base = String(value || '').trim();
  if (!base) return '';
  return base.replace(/\s+\d+$/, '').trim();
}

function resolveRoleNameForRow(requestedRole, rates) {
  const requested = String(requestedRole || '').trim();
  if (!requested) return '';

  const exactKey = resolveExistingRateKey(requested, rates);
  if (exactKey) return exactKey;

  const normalizedBase = normalizeBaseRole(requested);
  if (normalizedBase && normalizedBase !== requested) {
    const baseKey = resolveExistingRateKey(normalizedBase, rates);
    if (baseKey) return baseKey;
  }

  return requested;
}

function ensureUniqueRowKey(rows = {}, desiredKey = '', currentKey = '') {
  const base = String(desiredKey || '').trim();
  if (!base) return String(currentKey || '').trim();
  if (!rows[base] || base === currentKey) return base;
  let idx = 2;
  let next = `${base} ${idx}`;
  while (rows[next] && next !== currentKey) {
    idx += 1;
    next = `${base} ${idx}`;
  }
  return next;
}

function resolveExistingRateKey(baseRole, rates) {
  const target = normalizeRoleKey(baseRole);
  if (!target) return '';
  for (const key of Object.keys(rates || {})) {
    if (normalizeRoleKey(key) === target) return key;
  }
  return '';
}

function resolveExistingRate(baseRole, rates) {
  const target = normalizeRoleKey(baseRole);
  if (!target) return null;
  for (const [key, value] of Object.entries(rates || {})) {
    if (normalizeRoleKey(key) === target) return value;
  }
  return null;
}

function normalizeInteractionNotes(notes) {
  const safe = Array.isArray(notes) ? notes : [];
  const seen = new Set();
  let counter = 1;
  const makeId = () => {
    let id;
    do {
      id = `note_${Date.now().toString(36)}_${counter++}`;
    } while (seen.has(id));
    seen.add(id);
    return id;
  };
  return safe.map((note) => {
    const rawId = String(note?.id || '').trim();
    const id = rawId && !seen.has(rawId) ? rawId : makeId();
    seen.add(id);
    const author = String(note?.author || note?.user || '').trim() || 'Usuario';
    const content = String(note?.content || note?.text || note?.note || '').trim();
    const attachments = Array.isArray(note?.attachments) ? note.attachments : [];
    const hasAttachments = attachments.length > 0;
    if (!content && !hasAttachments) return null;
    const createdAt = note?.createdAt || note?.date || new Date().toISOString();
    const isLesson = Boolean(note?.isLesson || note?.lesson || note?.tag === 'lesson' || note?.type === 'lesson');
    return {
      id,
      author,
      content,
      createdAt,
      isLesson,
      attachments,
    };
  }).filter(Boolean);
}
/**
 * Carrega os dados de um histograma completo no estado, substituindo os valores existentes.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {object} histogramData - Os dados do histograma vindos do backend.
 */
export function loadHistogram(state, histogramData) {
  if (!histogramData) return;

  // Limpa o estado atual para garantir que não haja dados antigos
  const initialState = getInitialState();
  Object.assign(state, initialState);

  // Assign metadata directly
  state._id = histogramData._id;
  const businessField = histogramData.business ?? histogramData.businessId ?? {};
  state.title = histogramData.title;
  state.description = histogramData.description || '';
  state.type = histogramData.type;
  state.owner = histogramData.owner;
  state.date = histogramData.date;
  state.access = histogramData.access;
  const consolidatedRaw = histogramData.consolidated;

  state.business._id = businessField._id || '';
  state.business.client = histogramData.business?.client || businessField.client || '';
  state.business.title = histogramData.business?.title || businessField.title || '';
  state.business.executionPlace = histogramData.business?.serviceExecutionPlace
    || histogramData.business?.executionPlace
    || businessField.serviceExecutionPlace
    || businessField.executionPlace
    || '';
  const defaultVersion = getInitialState().versions[0];
  const legacyExtrasVisibility = {
    integracao: true,
    mobilizacao: true,
    desmobilizacao: true,
  };
  state.versions = (histogramData.versions || []).map(version => {
    const grid = version.grid || {};
    const costs = version.costs || {};
    const normalizedOtherCosts = normalizeOtherCosts(costs.otherCosts);
    const normalizedRateio = normalizeRowsWithId(costs.rateio, 'rt');
    const interactionNotes = normalizeInteractionNotes(
      version.interactionNotes
      || version.interactions
      || version.notes
      || version.others?.interactionNotes
    );
    const pricing = version.pricing || {};
    const mergedGrid = {
      ...defaultVersion.grid,
      ...grid,
      additional: grid.additional ?? defaultVersion.grid.additional,
      shiftMode: grid.shiftMode ?? 'both',
    };

    mergedGrid.extrasVisibility = {
      ...legacyExtrasVisibility,
      ...(grid.extrasVisibility || {}),
    };
    mergedGrid.funcColWidth = normalizeFuncColWidth(
      mergedGrid.funcColWidth ?? defaultVersion.grid.funcColWidth
    );
    mergedGrid.zoom = normalizeGridZoom(
      mergedGrid.zoom ?? defaultVersion.grid.zoom
    );

    return {
      ...version,
      pricing: {
        ...defaultVersion.pricing,
        ...pricing,
      },
      interactionNotes,
      grid: mergedGrid,
      costs: {
        ...defaultVersion.costs,
        ...costs,
        otherCosts: normalizedOtherCosts,
        rateio: normalizedRateio,
        bdi: {
          ...defaultVersion.costs.bdi,
          ...(costs.bdi || {}),
        },
      }
    };
  });
  state.versions.forEach((version) => {
    setLaborChargesItems(
      version,
      version.costs?.laborChargesItems,
      version.costs?.laborChargesPct ?? defaultVersion.costs.laborChargesPct
    );
  });
  if (state.versions.length === 0) {
    state.versions = getInitialState().versions;
  }
  state.versions.forEach((version) => {
    const rows = version.grid?.rows;
    if (!rows || Array.isArray(rows)) return;
    const rates = version.costs?.rates || {};
    Object.entries(rows).forEach(([key, row]) => {
      if (!row || typeof row !== 'object') return;
      const currentRole = String(row.role || '').trim();
      const resolvedRole = resolveRoleNameForRow(currentRole || key, rates);
      if (!currentRole) {
        row.role = resolvedRole || key;
      } else {
        const hasCurrentRate = Boolean(resolveExistingRateKey(currentRole, rates));
        if (!hasCurrentRate && resolvedRole && resolvedRole !== currentRole) {
          row.role = resolvedRole;
        }
      }
      if (!row.label) row.label = key;
    });
  });
  state.versions.forEach(refreshWorkersForVersion);
  state.versions.forEach(refreshDaysForVersion);
  const rawVersions = histogramData.versions || [];
  const lastVersionIndex = rawVersions.length - 1;
  const resolveConsolidatedId = () => {
    if (typeof consolidatedRaw === 'string') return consolidatedRaw;
    if (consolidatedRaw && typeof consolidatedRaw === 'object' && consolidatedRaw._id) return consolidatedRaw._id;
    if (consolidatedRaw === true) {
      return rawVersions[lastVersionIndex]?._id || null;
    }
    return null;
  };
  const consolidatedId = resolveConsolidatedId();
  state.consolidated = consolidatedId || false;
  const consolidatedIndex = consolidatedId
    ? state.versions.findIndex((version) => String(version._id) === String(consolidatedId))
    : -1;
  state.selectedVersionIndex = consolidatedIndex >= 0
    ? consolidatedIndex
    : (lastVersionIndex >= 0 ? lastVersionIndex : 0);
  state.derived = {};
  state.selectedFuncNames = Object.keys(state.versions[state.selectedVersionIndex]?.grid?.rows || {});
}


/**
 * Adiciona uma nova coluna à grade, calculando sua data com base na `baseDate`.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 */
export function addColumn(state) {
  const version = state.versions[state.selectedVersionIndex];
  const newIndex = version.grid.columns.length;
  let newDate = '';

  if (version.grid.baseDate) {
    const [year, month, day] = version.grid.baseDate.split('-').map(Number);
    const base = new Date(year, month - 1, day);
    base.setDate(base.getDate() + newIndex);

    const newYear = base.getFullYear();
    const newMonth = String(base.getMonth() + 1).padStart(2, '0');
    const newDay = String(base.getDate()).padStart(2, '0');
    newDate = `${newYear}-${newMonth}-${newDay}`;
  }

  const dayTypePrefix = getDayTypePrefixFromDate(newDate);

  const newColumn = {
    typeHours: `${dayTypePrefix}9`,
    date: newDate,
    id: version.grid.nextColId,
  };

  version.grid.columns.push(newColumn);
  version.grid.nextColId++;
}

/**
 * Remove a última coluna da grade.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 */
export function removeLastColumn(state) {
  const version = state.versions[state.selectedVersionIndex];
  if (version.grid.columns.length > 0) {
    version.grid.columns.pop();
  }
  refreshWorkersForVersion(version);
  refreshDaysForVersion(version);
}

/**
 * Remove uma coluna específica da grade.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {string|number} colId - O ID da coluna a ser removida.
 */
export function removeColumn(state, colId) {
  const version = state.versions[state.selectedVersionIndex];
  const columns = version.grid.columns || [];
  const index = columns.findIndex(col => String(col.id) === String(colId));
  if (index < 0) return;
  columns.splice(index, 1);

  const rows = version.grid.rows || {};
  Object.values(rows).forEach((row) => {
    if (!row?.data) return;
    delete row.data[`${colId}_D`];
    delete row.data[`${colId}_N`];
  });

  refreshWorkersForVersion(version);
  refreshDaysForVersion(version);
}

/**
 * Adiciona uma nova linha de função à grade, inicializando seus dados com o padrão.
  * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
  * @param {string} functionName - O nome da função a ser adicionada.
 */
export function addRow(state, functionName) {
  const version = state.versions[state.selectedVersionIndex];
  const baseRole = String(functionName || '').trim();
  if (!baseRole) return;
  version.costs.rates ??= {};
  const resolvedRole = resolveRoleNameForRow(baseRole, version.costs.rates) || baseRole;
  const rowKey = buildNextRowLabel(version.grid.rows, resolvedRole);
  version.grid.rows[rowKey] = {
    role: resolvedRole,
    label: rowKey,
    regime: 'CLT',
    workers: 0,
    days: 0,
    workplace: 'field', // 'field' | 'internal'
    notes: '',
    extras: { 'integracao': 0, 'mobilizacao': 0, 'desmobilizacao': 0 },
    data: {}
  };
  // Inicializa os dados de custos se ainda não existirem
  if (!version.costs.rates[resolvedRole]) {
    const existingRate = resolveExistingRate(resolvedRole, version.costs.rates);
    version.costs.rates[resolvedRole] = existingRate ? { ...existingRate } : { month: 0 };
  }
  version.costs.rowLog[rowKey] ??= {};
  if (!Array.isArray(state.selectedFuncNames)) {
    state.selectedFuncNames = [];
  }
  if (!state.selectedFuncNames.includes(rowKey)) {
    state.selectedFuncNames = [...state.selectedFuncNames, rowKey];
  }
}

/**
 * Remove uma linha de função da grade.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {string} funcName - O nome da função a ser removida.
 */
export function removeRow(state, funcName) {
  const version = state.versions[state.selectedVersionIndex];
  if (version.grid.rows[funcName]) {
    delete version.grid.rows[funcName];
  }
  if (Array.isArray(state.selectedFuncNames)) {
    state.selectedFuncNames = state.selectedFuncNames.filter(name => name !== funcName);
  }
}

/**
 * Remove todas as linhas de função da grade e os dados de logística associados.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 */
export function clearRows(state) {
  const version = state.versions[state.selectedVersionIndex];
  version.grid.rows = {};
  version.costs.rowLog = {};
  state.selectedFuncNames = [];
}

/**
 * Atualiza o valor de uma única célula na grade de dados.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {{funcName: string, colId: string, value: number}} payload - O payload para a atualização da célula.
 */
export function updateCell(state, funcName, colId, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (version.grid.rows[funcName]) {
    version.grid.rows[funcName].data[colId] = value;
    version.grid.rows[funcName].workers = calcWorkers(
      version.grid.rows[funcName],
      version.grid.columns,
      version.grid.shiftMode
    );
    version.grid.rows[funcName].days = calcDays(
      version.grid.rows[funcName],
      version.grid.columns,
      version.grid.shiftMode,
      version.grid.extrasVisibility
    );
  }
}

/** * Atualiza o salário mensal de uma função específica.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {string} funcName - O nome da função.
 * @param {number} salary - O novo salário mensal.
 */
export function updateSingleRate(state, funcName, salary) {
  const version = state.versions[state.selectedVersionIndex];
  version.costs.rates ??= {};
  if (!version.costs.rates[funcName]) {
    version.costs.rates[funcName] = { month: 0 };
  }
  version.costs.rates[funcName].month = salary;
}


/**
 * Atualiza as configurações gerais de uma linha de função.
 * @param {import('./schema.js').AppState} state
 * @param {{funcName: string, settings: object}} payload
 */
export function updateRowSettings(state, funcName, settings) {
  const version = state.versions[state.selectedVersionIndex];
  const rows = version.grid.rows || {};
  const row = rows[funcName];
  if (row) {
    const prevRoleName = row.role || funcName;
    const prevSalary = version.costs?.rates?.[prevRoleName]?.month;
    const nextSettings = { ...settings };
    const desiredLabel = String(nextSettings.label || '').trim();
    delete nextSettings.label;

    let nextRoleName = prevRoleName;
    let nextSalary = nextSettings.salary;

    let nextKey = funcName;
    if (desiredLabel) {
      const normalizedBase = normalizeBaseRole(desiredLabel);
      const matchedKey = resolveExistingRateKey(desiredLabel, version.costs?.rates)
        || (normalizedBase !== desiredLabel ? resolveExistingRateKey(normalizedBase, version.costs?.rates) : '');
      if (matchedKey) {
        nextRoleName = matchedKey;
        const nextSalaryNum = Number(nextSalary);
        const prevSalaryNum = Number(prevSalary);
        if (Number.isNaN(prevSalaryNum) || Number.isNaN(nextSalaryNum) || nextSalaryNum === prevSalaryNum) {
          const matchedSalary = version.costs?.rates?.[matchedKey]?.month;
          if (Number.isFinite(Number(matchedSalary))) {
            nextSalary = matchedSalary;
          }
        }
      } else if (normalizedBase) {
        nextRoleName = normalizedBase;
      } else {
        nextRoleName = desiredLabel;
      }

      nextKey = ensureUniqueRowKey(rows, desiredLabel, funcName);
      row.label = nextKey;
      if (nextKey !== funcName) {
        rows[nextKey] = row;
        delete rows[funcName];
        if (version.costs?.rowLog?.[funcName]) {
          version.costs.rowLog[nextKey] = version.costs.rowLog[funcName];
          delete version.costs.rowLog[funcName];
        }
        if (Array.isArray(state.selectedFuncNames)) {
          state.selectedFuncNames = state.selectedFuncNames.map(name => (name === funcName ? nextKey : name));
        }
      }
    }

    row.role = nextRoleName;
    nextSettings.salary = nextSalary;
    updateSingleRate(state, nextRoleName, nextSalary);

    Object.assign(row, nextSettings);
    row.workers = calcWorkers(row, version.grid.columns, version.grid.shiftMode);
    row.days = calcDays(row, version.grid.columns, version.grid.shiftMode, version.grid.extrasVisibility);
  }
}

/**
 * Atualiza o regime de contratação (CLT/PJ) para uma linha de função específica.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {{funcName: string, regime: 'CLT'|'PJ'}} payload - The payload for updating the regime.
 */
export function updateRowRegime(state, funcName, regime) {
  const version = state.versions[state.selectedVersionIndex];
  if (version.grid.rows[funcName]) {
    version.grid.rows[funcName].regime = regime;
  }
}

/**
 * Atualiza um valor de "horas extras" (como Integração, Mobilização) para uma linha de função específica.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {{funcName: string, extraKey: 'integracao'|'mobilizacao'|'desmobilizacao', value: number}} payload - O payload para a atualização.
 */
export function updateRowExtra(state, funcName, extraKey, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (version.grid.rows[funcName]?.extras) {
    version.grid.rows[funcName].extras[extraKey] = value;
    version.grid.rows[funcName].days = calcDays(
      version.grid.rows[funcName],
      version.grid.columns,
      version.grid.shiftMode,
      version.grid.extrasVisibility
    );
  }
}

/**
 * Substitui toda a tabela de salários por uma nova.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {Object<string, import('./schema.js').RateData>} newRates - O novo objeto de salários.
 */
export function updateRates(state, newRates) {
  const version = state.versions[state.selectedVersionIndex];
  version.costs.rates = newRates;
}

/**
 * Substitui a lista de "Outros Custos" por uma nova.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {Array<import('./schema.js').OtherCostItem>} rows - O novo array de itens de outros custos.
 */
export function updateOtherCosts(state, rows) {
  const version = state.versions[state.selectedVersionIndex];
  const normalized = normalizeOtherCosts(rows);
  version.costs.otherCosts = normalized;
}

/**
 * Substitui a lista de itens de rateio.
 * @param {import('./schema.js').AppState} state
 * @param {Array<{id?: string, description?: string, value?: number}>} rows
 */
export function updateRateio(state, rows) {
  const version = state.versions[state.selectedVersionIndex];
  const normalized = normalizeRowsWithId(rows, 'rt').map(row => ({
    id: row.id,
    description: row.description || '',
    value: Number(row.value) || 0,
  }));
  version.costs.rateio = normalized;
}

/**
 * Atualiza os itens de um tipo específico de BDI (isq ou ter).
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {{bdiType: 'isq'|'ter', items: Array<import('./schema.js').BdiItem>}} payload - O payload para a atualização do BDI.
 */
export function updateBdi(state, bdiType, items) {
  const version = state.versions[state.selectedVersionIndex];
  version.costs.bdi[bdiType] = items;
}

/**
 * Atualiza os dados de logística para uma linha de função específica.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {{funcName: string, logData: import('./schema.js').LogisticsData}} payload - O payload para a atualização da logística.
 */
export function updateRowLog(state, funcName, logData) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version.costs.rowLog) version.costs.rowLog = {};
  version.costs.rowLog[funcName] = logData;
}

/**
 * Substitui a lista de "Logística Geral" por uma nova.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {Array<import('./schema.js').GeneralLogItem>} items - O novo array de itens de logística geral.
 */
export function updateGeneralLog(state, items) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version.costs) version.costs = {};
  if (!version.costs.generalLog || typeof version.costs.generalLog !== 'object') {
    version.costs.generalLog = { items: [] };
  }
  version.costs.generalLog.items = Array.isArray(items) ? items : [];
}

/**
 * Atualiza o modo de turno (dia, noite ou ambos) e limpa os dados da grade para evitar inconsistências.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {'day'|'night'|'both'} mode - O novo modo de turno.
 */
export function updateShiftMode(state, mode) {
  const version = state.versions[state.selectedVersionIndex];
  version.grid.shiftMode = mode;
  for (const funcName in version.grid.rows) {
    version.grid.rows[funcName].data = {};
    version.grid.rows[funcName].workers = 0;
    version.grid.rows[funcName].days = calcDays(
      version.grid.rows[funcName],
      version.grid.columns,
      version.grid.shiftMode,
      version.grid.extrasVisibility
    );
  }
}

/**
 * Atualiza a data base para o início do histograma.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {string} date - A nova data base no formato 'YYYY-MM-DD'.
 */
export function updateBaseDate(state, date) {
  const version = state.versions[state.selectedVersionIndex];
  version.grid.baseDate = date;
}

export function updateFuncColWidth(state, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version.grid) version.grid = {};
  version.grid.funcColWidth = normalizeFuncColWidth(value);
}

export function updateGridZoom(state, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version.grid) version.grid = {};
  version.grid.zoom = normalizeGridZoom(value);
}

/**
 * Preenche as datas das colunas a partir da baseDate e atualiza o tipo de dia.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {string} [baseDateOverride] - Data base opcional (YYYY-MM-DD).
 */
export function fillDatesFromBase(state, baseDateOverride) {
  const version = state.versions[state.selectedVersionIndex];
  const baseDateRaw = baseDateOverride ?? version.grid.baseDate ?? '';
  const baseDate = String(baseDateRaw || '').trim();
  if (baseDateOverride !== undefined) {
    version.grid.baseDate = baseDate;
  }
  if (!baseDate) return;

  const parts = baseDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return;

  const base = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(base.getTime())) return;

  const columns = version.grid.columns || [];
  columns.forEach((col, index) => {
    const date = new Date(base);
    date.setDate(base.getDate() + index);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const newDate = `${year}-${month}-${day}`;
    col.date = newDate;

    const hoursMatch = String(col.typeHours || '').match(/\d+$/);
    const hours = hoursMatch ? hoursMatch[0] : '9';
    const prefix = getDayTypePrefixFromDate(newDate);
    col.typeHours = `${prefix}${hours}`;
  });
}

export function updateAdditional(state, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (version?.grid) {
    version.grid.additional = value;
  }
}

export function updateExtrasVisibility(state, key, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version?.grid) return;
  if (!version.grid.extrasVisibility) {
    version.grid.extrasVisibility = {
      integracao: true,
      mobilizacao: true,
      desmobilizacao: true,
    };
  }
  version.grid.extrasVisibility[key] = Boolean(value);
  refreshDaysForVersion(version);
}

export function updatePricingMode(state, mode) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version.pricing) version.pricing = { mode: 'fixed', dailyCount: 1 };
  version.pricing.mode = mode === 'daily' ? 'daily' : 'fixed';
  if (!version.pricing.dailyCount || version.pricing.dailyCount <= 0) {
    version.pricing.dailyCount = 1;
  }
}

export function updatePricingDays(state, days) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version.pricing) version.pricing = { mode: 'fixed', dailyCount: 1 };
  const parsed = Number(days);
  version.pricing.dailyCount = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

/**
 * Atualiza uma única propriedade no cabeçalho da proposta.
 * @param {import('./schema.js').AppState} state - O estado da aplicação.
 * @param {{key: string, value: string}} payload - A chave e o valor a serem atualizados.
 */
export function updateHeaderInfo(state, key, value) {
  if (state[key] !== value) {
    state[key] = value;
  }
}

export function updateConsolidated(state, value) {
  state.consolidated = value ?? false;
}

export function updateSelectedFunction(state, funcName) {
  if (!funcName) {
    state.selectedFuncNames = [];
    return;
  }
  if (!Array.isArray(state.selectedFuncNames)) {
    state.selectedFuncNames = [];
  }
  if (!state.selectedFuncNames.includes(funcName)) {
    state.selectedFuncNames = [...state.selectedFuncNames, funcName];
  }
}

/**
 * Atualiza as horas de uma coluna, mantendo o tipo de dia.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {string} colId - O ID da coluna a ser atualizada.
 * @param {string} newHours - As novas horas para a coluna.
 */
export function updateColumnHours(state, colId, newHours) {
  const version = state.versions[state.selectedVersionIndex];
  const column = version.grid.columns.find(col => col.id === colId);
  if (!column) return;
  // Extrai o prefixo do tipo de dia (DU, SAB, DOM/FER) usando uma expressão regular.
  const dayTypeMatch = column.typeHours.match(/^(DU|SAB|DOM\/FER)/i);
  if (dayTypeMatch) {
    column.typeHours = dayTypeMatch[0] + newHours;
  }
}

/** * Atualiza a alíquota de recuperação do PIS.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {number} pisTax - A nova alíquota de recuperação do PIS (ex: 9.5 para 9,5%).
 */
export function updatePortalTax(state, portalTax) {
  const version = state.versions[state.selectedVersionIndex];
  version.costs.portal_tax = portalTax;
}

export function updateLaborChargesPct(state, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version?.costs) return;
  const currentItems = normalizeLaborChargesItems(
    version.costs.laborChargesItems,
    { legacyTotalPercent: version.costs.laborChargesPct }
  );
  const currentTotal = calculateLaborChargesTotal(currentItems);
  const targetTotal = normalizeLaborChargePercent(value);
  if (!currentItems.length || !currentTotal) {
    setLaborChargesItems(version, cloneDefaultLaborChargesItems(), targetTotal);
    return;
  }
  const factor = targetTotal / currentTotal;
  const scaledItems = currentItems.map((item) => ({
    ...item,
    percent: normalizeLaborChargePercent(item.percent * factor),
  }));
  setLaborChargesItems(version, scaledItems, targetTotal);
}

export function updateLaborChargeItem(state, itemId, value) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  ensureLaborChargesState(version);
  setLaborChargesItems(
    version,
    updateLaborChargeItems(version.costs.laborChargesItems, itemId, value),
    version.costs.laborChargesPct
  );
}

export function resetLaborChargesItems(state) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  setLaborChargesItems(version, cloneDefaultLaborChargesItems());
}

/**
 * Mescla os salários recebidos no estado de custos.
 * A mesclagem garante que salários já existentes no estado (possivelmente de uma cotação carregada)
 * não sejam sobrescritos pelos salários padrão, mas novos salários sejam adicionados.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {Object<string, import('./schema.js').RateData>} salaries - O objeto de salários a ser mesclado.
 */
export function loadSalaries(state, salaries) {
  const version = state.versions[state.selectedVersionIndex];
  if (salaries && typeof salaries === 'object') {
    version.costs.rates = { ...salaries, ...version.costs.rates };
  }
}

/**
 * Carrega os itens padrão do BDI no estado, apenas se eles ainda não tiverem sido preenchidos.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicação.
 * @param {Array<import('./schema.js').BdiItem>} bdiItems - A lista de itens de BDI padrão.
 */
export function loadBdiItems(state, bdiItems) {
  const version = state.versions[state.selectedVersionIndex];
  if (bdiItems && Array.isArray(bdiItems)) {
    if (version.costs.bdi.isq.length === 0) version.costs.bdi.isq = bdiItems;
    if (version.costs.bdi.ter.length === 0) version.costs.bdi.ter = bdiItems;
  }
}

export function updateVersion(state, newIndex) {
  if (newIndex >= 0 && newIndex < state.versions.length) {
    state.selectedVersionIndex = newIndex;
    state.selectedFuncNames = Object.keys(state.versions[newIndex]?.grid?.rows || {});
  }
}

export function createNewVersion(state) {
  const initialState = getInitialState();
  const newVersion = initialState.versions[0];
  state.versions.push(newVersion);
  state.selectedVersionIndex = state.versions.length - 1;
  state.selectedFuncNames = Object.keys(newVersion?.grid?.rows || {});
}

export function updateAccessList(state, newAccessList) {
  state.access = newAccessList;
}

export function updateConsolidatedVersion(state, versionId) {
  state.consolidated = versionId || false;
}

export function addInteractionNote(state, payload = {}) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  if (!Array.isArray(version.interactionNotes)) version.interactionNotes = [];
  const content = String(payload?.content || payload?.text || '').trim();
  if (!content) return;
  const author = String(payload?.author || payload?.user || '').trim() || 'Usuario';
  const createdAt = payload?.createdAt || new Date().toISOString();
  const id = String(payload?.id || '').trim() || `note_${Date.now().toString(36)}_${version.interactionNotes.length + 1}`;
  const note = { id, author, content, createdAt };
  version.interactionNotes.push(note);
  if (!version.others || typeof version.others !== 'object') version.others = {};
  if (!Array.isArray(version.others.interactionNotes)) {
    version.others.interactionNotes = [];
  }
  version.others.interactionNotes.push(note);
}

export function setInteractionNotes(state, nextNotes = []) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  const normalized = normalizeInteractionNotes(nextNotes);
  version.interactionNotes = normalized;
  if (!version.others || typeof version.others !== 'object') version.others = {};
  version.others.interactionNotes = normalized;
}





