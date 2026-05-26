import { DEFAULT_MEASUREMENT_PLAN, VALUE_TABLE_COLUMNS } from './proposalConstants.js';

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function parseNumberish(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const raw = String(value).trim();
  if (!raw) return null;

  const sanitized = raw.replace(/[^\d,.-]/g, '');
  if (!sanitized || sanitized === '-' || sanitized === ',' || sanitized === '.') return null;

  const lastComma = sanitized.lastIndexOf(',');
  const lastDot = sanitized.lastIndexOf('.');

  let normalized = sanitized;
  if (lastComma >= 0 && lastDot >= 0) {
    normalized = lastComma > lastDot
      ? sanitized.replace(/\./g, '').replace(',', '.')
      : sanitized.replace(/,/g, '');
  } else if (lastComma >= 0) {
    normalized = sanitized.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(sanitized)) {
    normalized = sanitized.replace(/\./g, '');
  } else {
    normalized = sanitized.replace(/,/g, '');
  }

  const numeric = Number(normalized);
  return Number.isFinite(numeric) ? numeric : null;
}

export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function createValueTableRow(seed = {}) {
  return {
    id: normalizeText(seed.id) || `row_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    item: normalizeText(seed.item),
    quantity: parseNumberish(seed.quantity),
    unitPrice: parseNumberish(seed.unitPrice),
    total: parseNumberish(seed.total),
    sourceType: normalizeText(seed.sourceType),
    sourceDocumentId: normalizeText(seed.sourceDocumentId),
  };
}

export function normalizeValueTableColumns(rawColumns = {}) {
  const source = rawColumns && typeof rawColumns === 'object' ? rawColumns : {};
  return VALUE_TABLE_COLUMNS.reduce((acc, columnKey) => {
    const value = source[columnKey];
    acc[columnKey] = value === undefined ? true : Boolean(value);
    return acc;
  }, {});
}

export function normalizeValueTableRows(rawRows = []) {
  const rows = Array.isArray(rawRows) ? rawRows.map((row) => createValueTableRow(row)) : [];
  const unique = [];
  const ids = new Set();

  rows.forEach((row, index) => {
    let rowId = normalizeText(row.id);
    if (!rowId) rowId = `row_${index + 1}`;
    while (ids.has(rowId)) {
      rowId = `${rowId}_${unique.length + 1}`;
    }
    ids.add(rowId);
    unique.push({ ...row, id: rowId });
  });

  return unique;
}

export function resolveValueTableRowTotal(row = {}) {
  const quantity = parseNumberish(row.quantity);
  const unitPrice = parseNumberish(row.unitPrice);
  const explicitTotal = parseNumberish(row.total);

  if (Number.isFinite(quantity) && Number.isFinite(unitPrice)) {
    return roundMoney(quantity * unitPrice);
  }
  if (Number.isFinite(explicitTotal)) return roundMoney(explicitTotal);
  if (Number.isFinite(unitPrice)) return roundMoney(unitPrice);
  return null;
}

export function calculateValueTableTotal(valueTable = {}) {
  const rows = Array.isArray(valueTable.rows) ? valueTable.rows : [];
  return roundMoney(rows.reduce((sum, row) => sum + (resolveValueTableRowTotal(row) || 0), 0));
}

export function buildDefaultValueTableRows({ version, businessDealTitle = '', businessAmount = null } = {}) {
  const normalizedDealTitle = normalizeText(businessDealTitle);
  const fallbackAmount = parseNumberish(businessAmount) ?? parseNumberish(version?.commercial?.price);

  if (Number.isFinite(fallbackAmount) && fallbackAmount > 0) {
    const itemLabel = normalizedDealTitle
      ? `Valor do negocio - ${normalizedDealTitle}`
      : 'Valor do negocio';
    const total = roundMoney(fallbackAmount);
    return [createValueTableRow({ item: itemLabel, quantity: 1, unitPrice: total, total })];
  }

  return [createValueTableRow({ item: 'Item 1', quantity: 1, unitPrice: null, total: null })];
}

export function normalizeValueTable(rawValue, context = {}) {
  const source = rawValue && typeof rawValue === 'object' ? rawValue : {};
  const columns = normalizeValueTableColumns(source.columns);
  let rows = normalizeValueTableRows(source.rows);

  if (!rows.length) {
    rows = buildDefaultValueTableRows(context);
  }

  return {
    columns,
    rows,
  };
}

export function createMeasurementPlanRow(seed = {}) {
  return {
    id: normalizeText(seed.id) || `mp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    stage: normalizeText(seed.stage),
    percent: parseNumberish(seed.percent),
  };
}

export function normalizeMeasurementPlanRows(rawRows = []) {
  const rows = Array.isArray(rawRows) ? rawRows.map((row) => createMeasurementPlanRow(row)) : [];
  const unique = [];
  const ids = new Set();

  rows.forEach((row, index) => {
    let rowId = normalizeText(row.id) || `mp_${index + 1}`;
    while (ids.has(rowId)) {
      rowId = `${rowId}_${unique.length + 1}`;
    }
    ids.add(rowId);
    unique.push({ ...row, id: rowId });
  });

  return unique;
}

export function getDefaultMeasurementPlanRows() {
  return DEFAULT_MEASUREMENT_PLAN.map((item) => createMeasurementPlanRow(item));
}

export function getMeasurementPlanTotalPercent(rows = []) {
  return roundMoney((Array.isArray(rows) ? rows : []).reduce((sum, row) => sum + (parseNumberish(row.percent) || 0), 0));
}

export function formatQuantity(value) {
  const numeric = parseNumberish(value);
  if (!Number.isFinite(numeric)) return '-';
  return Number.isInteger(numeric) ? String(numeric) : numeric.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}
