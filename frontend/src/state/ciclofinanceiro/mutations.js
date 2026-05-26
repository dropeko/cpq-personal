
import { createDefaultCostItem, createDefaultRevenueItem, createDefaultVersion, getInitialState } from './schema.js';

const COST_NUMERIC_FIELDS = new Set([
  'prazoMedioPagamentoDias',
  'custoPrevisto',
  'numeroRepeticoes',
]);

const REVENUE_NUMERIC_FIELDS = new Set([
  'valorBM_ROB',
  'prazoAvaliacaoAprovacaoDias',
  'prazoEmissaoDocumentoELiberacaoNF_Dias',
  'prazoMedioRecebimentoDias',
]);

const PARAM_NUMERIC_FIELDS = new Set([
  'taxaJurosMes',
  'taxaAplicacaoMes',
  'fatorROL',
]);

const PRICE_NUMERIC_FIELDS = new Set([
  'valorFinanciado',
  'prazoMeses',
  'taxaAnualCET',
]);
const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseIsoDate(value) {
  const raw = String(value || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== (month - 1) || date.getUTCDate() !== day) return null;
  return date;
}

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function addOneMonthToIsoDate(isoDate, fallbackIsoDate) {
  const sourceDate = parseIsoDate(isoDate)
    || parseIsoDate(fallbackIsoDate)
    || new Date();

  const year = sourceDate.getUTCFullYear();
  const month = sourceDate.getUTCMonth();
  const day = sourceDate.getUTCDate();

  const targetYear = month === 11 ? year + 1 : year;
  const targetMonth = (month + 1) % 12;
  const lastDayTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const targetDay = Math.min(day, lastDayTargetMonth);

  return formatIsoDate(new Date(Date.UTC(targetYear, targetMonth, targetDay)));
}

function normalizeMonth(value) {
  const month = Number(value);
  if (!Number.isFinite(month) || month < 1 || month > 12) return null;
  return Math.trunc(month);
}

function normalizeDuration(value) {
  const duration = Number(value);
  if (!Number.isFinite(duration) || duration < 1) return 0;
  return Math.min(60, Math.trunc(duration));
}

function isCostPlanningLinked(version) {
  return Boolean(version?.others?.linkCostPlanningToCycle);
}

function resolveReferenceYear(referenceDate) {
  const parsed = parseIsoDate(referenceDate);
  if (parsed) return parsed.getUTCFullYear();
  return new Date().getUTCFullYear();
}

function computeMonthTotals(matrix = {}) {
  const monthTotals = Array.from({ length: 60 }, () => 0);
  if (Array.isArray(matrix.monthTotals) && matrix.monthTotals.length) {
    for (let index = 0; index < 60; index += 1) {
      monthTotals[index] = toNumber(matrix.monthTotals[index], 0);
    }
    return monthTotals;
  }

  const valuesByCode = matrix.values || {};
  Object.values(valuesByCode).forEach((values) => {
    const list = Array.isArray(values) ? values : [];
    for (let index = 0; index < 60; index += 1) {
      monthTotals[index] += toNumber(list[index], 0);
    }
  });

  return monthTotals;
}

function buildCostsFromMatrix(matrix = {}, referenceDate = '') {
  const startMonth = normalizeMonth(matrix.startMonth);
  const duration = normalizeDuration(matrix.duration);
  if (!startMonth || !duration) return [];

  const baseYear = resolveReferenceYear(referenceDate);
  const monthTotals = computeMonthTotals(matrix);
  const costs = [];

  for (let index = 0; index < duration; index += 1) {
    const total = toNumber(monthTotals[index], 0);
    if (total <= 0) continue;
    const monthOffset = (startMonth - 1) + index;
    const month = (monthOffset % 12) + 1;
    const year = baseYear + Math.floor(monthOffset / 12);
    const monthLabel = `${MONTH_LABELS[month - 1]}/${String(year).slice(-2)}`;
    const isoDate = `${year}-${String(month).padStart(2, '0')}-01`;

    costs.push({
      descricaoConta: `Conta controle ${monthLabel}`,
      prazoMedioPagamentoDias: 30,
      custoPrevisto: Math.round((total + Number.EPSILON) * 100) / 100,
      dataFatoGerador: isoDate,
      numeroRepeticoes: 1,
    });
  }

  return costs;
}

function syncCostsWithPlanningIfLinked(state, version, referenceDate = '') {
  if (!version || !isCostPlanningLinked(version)) return;
  const matrix = state.accountControlMatrix;
  if (!matrix || !normalizeMonth(matrix.startMonth) || !normalizeDuration(matrix.duration)) return;
  const nextCosts = buildCostsFromMatrix(matrix, referenceDate || state.business?.date || state.date);
  version.costs = nextCosts.length ? nextCosts : [];
}

function normalizeNotes(input) {
  if (Array.isArray(input)) return input;
  return [];
}

function normalizeCostItem(raw = {}, index = 0) {
  const defaults = createDefaultCostItem(index + 1);
  return {
    descricaoConta: raw.descricaoConta ?? defaults.descricaoConta,
    prazoMedioPagamentoDias: toNumber(raw.prazoMedioPagamentoDias, defaults.prazoMedioPagamentoDias),
    custoPrevisto: toNumber(raw.custoPrevisto, defaults.custoPrevisto),
    dataFatoGerador: raw.dataFatoGerador || defaults.dataFatoGerador,
    numeroRepeticoes: Math.max(1, Math.trunc(toNumber(raw.numeroRepeticoes, defaults.numeroRepeticoes))),
  };
}

function normalizeRevenueItem(raw = {}, index = 0) {
  const defaults = createDefaultRevenueItem(index + 1);
  return {
    bm: raw.bm ?? defaults.bm,
    dataApresentacaoBM: raw.dataApresentacaoBM || defaults.dataApresentacaoBM,
    valorBM_ROB: toNumber(raw.valorBM_ROB, defaults.valorBM_ROB),
    prazoAvaliacaoAprovacaoDias: toNumber(raw.prazoAvaliacaoAprovacaoDias, defaults.prazoAvaliacaoAprovacaoDias),
    prazoEmissaoDocumentoELiberacaoNF_Dias: toNumber(raw.prazoEmissaoDocumentoELiberacaoNF_Dias, defaults.prazoEmissaoDocumentoELiberacaoNF_Dias),
    prazoMedioRecebimentoDias: toNumber(raw.prazoMedioRecebimentoDias, defaults.prazoMedioRecebimentoDias),
  };
}

function normalizeVersion(raw = {}) {
  const defaults = createDefaultVersion();
  const costs = Array.isArray(raw.costs) && raw.costs.length
    ? raw.costs.map((item, index) => normalizeCostItem(item, index))
    : [normalizeCostItem({}, 0)];

  const revenues = Array.isArray(raw.revenues) && raw.revenues.length
    ? raw.revenues.map((item, index) => normalizeRevenueItem(item, index))
    : [normalizeRevenueItem({}, 0)];

  return {
    _id: raw._id ?? null,
    title: raw.title ?? defaults.title,
    description: raw.description ?? defaults.description,
    others: {
      ...(defaults.others || {}),
      ...(raw.others || {}),
    },
    parameters: {
      taxaJurosMes: toNumber(raw.parameters?.taxaJurosMes, defaults.parameters.taxaJurosMes),
      taxaAplicacaoMes: toNumber(raw.parameters?.taxaAplicacaoMes, defaults.parameters.taxaAplicacaoMes),
      fatorROL: toNumber(raw.parameters?.fatorROL, defaults.parameters.fatorROL),
    },
    costs,
    revenues,
    priceSimulation: {
      valorFinanciado: toNumber(raw.priceSimulation?.valorFinanciado, defaults.priceSimulation.valorFinanciado),
      prazoMeses: Math.max(1, Math.trunc(toNumber(raw.priceSimulation?.prazoMeses, defaults.priceSimulation.prazoMeses))),
      taxaAnualCET: toNumber(raw.priceSimulation?.taxaAnualCET, defaults.priceSimulation.taxaAnualCET),
    },
    interactionNotes: normalizeNotes(
      raw.interactionNotes
      || raw.others?.interactionNotes
      || defaults.interactionNotes
    ),
  };
}

function getCurrentVersion(state) {
  return state.versions?.[state.selectedVersionIndex] || null;
}

export function loadCicloFinanceiro(state, data) {
  if (!data) return;

  const initialState = getInitialState();
  Object.assign(state, initialState);

  state._id = data._id;
  state.type = data.type || 'ciclofinanceiro';
  state.title = data.title || '';
  state.description = data.description || '';
  state.owner = data.owner;
  state.date = data.date || initialState.date;
  state.access = data.access || [];
  state.consolidated = data.consolidated ?? null;

  const businessField = data.business ?? data.businessId ?? {};
  state.business._id = data.business?._id || businessField._id || data.businessId || '';
  state.business.client = data.business?.client || businessField.client || '';
  state.business.title = data.business?.title || businessField.title || '';
  state.business.date = data.business?.date || businessField.date || '';

  const rawVersions = Array.isArray(data.versions) ? data.versions : [];
  state.versions = rawVersions.length
    ? rawVersions.map((version) => normalizeVersion(version))
    : [normalizeVersion()];

  state.selectedVersionIndex = Math.max(state.versions.length - 1, 0);
  state.derived = {};
}

export function setCostPlanningLink(state, enabled) {
  const version = getCurrentVersion(state);
  if (!version) return;
  if (!version.others || typeof version.others !== 'object') version.others = {};
  version.others.linkCostPlanningToCycle = Boolean(enabled);
  if (version.others.linkCostPlanningToCycle) {
    syncCostsWithPlanningIfLinked(state, version, state.business?.date || state.date);
  }
}

export function setAccountControlMatrix(state, payload = {}) {
  const matrix = payload?.matrix || payload;
  state.accountControlMatrix = matrix && typeof matrix === 'object' ? matrix : null;
  if (payload?.referenceDate) {
    state.business = state.business || {};
    state.business.date = String(payload.referenceDate || '').trim();
  }
  const version = getCurrentVersion(state);
  syncCostsWithPlanningIfLinked(state, version, payload?.referenceDate || state.business?.date || state.date);
}

export function updateHeaderInfo(state, key, value) {
  if (state[key] !== value) {
    state[key] = value;
  }
}

export function updateConsolidated(state, value) {
  state.consolidated = value;
}

export function updateVersion(state, index) {
  const nextIndex = Number(index);
  if (!Number.isInteger(nextIndex)) return;
  if (nextIndex < 0 || nextIndex >= state.versions.length) return;
  state.selectedVersionIndex = nextIndex;
}

export function updateGlobalParam(state, { key, value }) {
  const version = getCurrentVersion(state);
  if (!version || !key || !PARAM_NUMERIC_FIELDS.has(key)) return;
  version.parameters[key] = toNumber(value, version.parameters[key]);
}

export function updatePriceSimulationField(state, { key, value }) {
  const version = getCurrentVersion(state);
  if (!version || !key || !PRICE_NUMERIC_FIELDS.has(key)) return;

  if (key === 'prazoMeses') {
    version.priceSimulation[key] = Math.max(1, Math.trunc(toNumber(value, version.priceSimulation[key])));
    return;
  }

  version.priceSimulation[key] = toNumber(value, version.priceSimulation[key]);
}

export function addCostItem(state) {
  const version = getCurrentVersion(state);
  if (!version) return;
  if (isCostPlanningLinked(version)) return;
  if (!Array.isArray(version.costs)) version.costs = [];
  version.costs.push(createDefaultCostItem(version.costs.length + 1));
}

export function removeCostItem(state, index) {
  const version = getCurrentVersion(state);
  if (!version || !Array.isArray(version.costs)) return;
  if (isCostPlanningLinked(version)) return;
  if (version.costs.length <= 1) return;
  const safeIndex = Number(index);
  if (!Number.isInteger(safeIndex) || safeIndex < 0 || safeIndex >= version.costs.length) return;
  version.costs.splice(safeIndex, 1);
}

export function updateCostField(state, { index, field, value }) {
  const version = getCurrentVersion(state);
  if (!version || !Array.isArray(version.costs)) return;
  if (isCostPlanningLinked(version)) return;
  const safeIndex = Number(index);
  if (!Number.isInteger(safeIndex) || safeIndex < 0 || safeIndex >= version.costs.length) return;
  if (!field) return;

  if (COST_NUMERIC_FIELDS.has(field)) {
    if (field === 'numeroRepeticoes') {
      version.costs[safeIndex][field] = Math.max(1, Math.trunc(toNumber(value, 1)));
      return;
    }
    version.costs[safeIndex][field] = toNumber(value, 0);
    return;
  }

  version.costs[safeIndex][field] = value;
}

export function addRevenueItem(state) {
  const version = getCurrentVersion(state);
  if (!version) return;
  if (!Array.isArray(version.revenues)) version.revenues = [];
  const nextIndex = version.revenues.length + 1;
  const nextRevenue = createDefaultRevenueItem(nextIndex);
  const previousRevenue = version.revenues[version.revenues.length - 1];

  if (previousRevenue) {
    nextRevenue.valorBM_ROB = toNumber(previousRevenue.valorBM_ROB, nextRevenue.valorBM_ROB);
    nextRevenue.prazoAvaliacaoAprovacaoDias = toNumber(
      previousRevenue.prazoAvaliacaoAprovacaoDias,
      nextRevenue.prazoAvaliacaoAprovacaoDias
    );
    nextRevenue.prazoEmissaoDocumentoELiberacaoNF_Dias = toNumber(
      previousRevenue.prazoEmissaoDocumentoELiberacaoNF_Dias,
      nextRevenue.prazoEmissaoDocumentoELiberacaoNF_Dias
    );
    nextRevenue.prazoMedioRecebimentoDias = toNumber(
      previousRevenue.prazoMedioRecebimentoDias,
      nextRevenue.prazoMedioRecebimentoDias
    );
    nextRevenue.dataApresentacaoBM = addOneMonthToIsoDate(
      previousRevenue.dataApresentacaoBM,
      nextRevenue.dataApresentacaoBM
    );
  }

  version.revenues.push(nextRevenue);
}

export function removeRevenueItem(state, index) {
  const version = getCurrentVersion(state);
  if (!version || !Array.isArray(version.revenues)) return;
  if (version.revenues.length <= 1) return;
  const safeIndex = Number(index);
  if (!Number.isInteger(safeIndex) || safeIndex < 0 || safeIndex >= version.revenues.length) return;
  version.revenues.splice(safeIndex, 1);
}

export function updateRevenueField(state, { index, field, value }) {
  const version = getCurrentVersion(state);
  if (!version || !Array.isArray(version.revenues)) return;
  const safeIndex = Number(index);
  if (!Number.isInteger(safeIndex) || safeIndex < 0 || safeIndex >= version.revenues.length) return;
  if (!field) return;

  if (REVENUE_NUMERIC_FIELDS.has(field)) {
    version.revenues[safeIndex][field] = toNumber(value, 0);
    return;
  }

  version.revenues[safeIndex][field] = value;
}

export function addInteractionNote(state, payload) {
  const version = getCurrentVersion(state);
  if (!version) return;
  if (!Array.isArray(version.interactionNotes)) version.interactionNotes = [];

  const id = String(payload?.id || '').trim() || `note_${Date.now().toString(36)}_${version.interactionNotes.length + 1}`;
  const note = {
    id,
    author: payload?.author || 'Usuario',
    content: payload?.content || '',
    createdAt: payload?.createdAt || new Date().toISOString(),
  };

  version.interactionNotes.push(note);
  if (!version.others) version.others = {};
  if (!Array.isArray(version.others.interactionNotes)) {
    version.others.interactionNotes = [];
  }
  version.others.interactionNotes.push(note);
}

export function setInteractionNotes(state, nextNotes = []) {
  const version = getCurrentVersion(state);
  if (!version) return;
  const normalized = normalizeNotes(nextNotes);
  version.interactionNotes = normalized;
  if (!version.others) version.others = {};
  version.others.interactionNotes = normalized;
}

export function createNewVersion(state, payload) {
  const current = getCurrentVersion(state);
  if (!current) return;
  const cloned = normalizeVersion(JSON.parse(JSON.stringify(current)));
  cloned._id = null;
  cloned.title = payload?.title || '';
  state.versions.push(cloned);
  state.selectedVersionIndex = state.versions.length - 1;
}
