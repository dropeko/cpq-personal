const LABOR_CHARGE_GROUPS = Object.freeze([
  { id: 'A', display: 'A', subtotalLabel: 'Subtotal A' },
  { id: 'B', display: 'B', subtotalLabel: 'Subtotal B' },
  { id: 'C', display: 'C', subtotalLabel: 'Subtotal C' },
  { id: 'D', display: 'Incidencias cumulativas', subtotalLabel: 'Total das incidencias cumulativas' },
]);

const DEFAULT_LABOR_CHARGES_ITEMS = Object.freeze([
  { id: 'inss', group: 'A', name: 'INSS', percent: 20, accountCode: '3.01.01.02.0001' },
  { id: 'sesi_sesc', group: 'A', name: 'SESI ou SESC', percent: 1.5, accountCode: '3.01.01.02.0001' },
  { id: 'senai_senac', group: 'A', name: 'SENAI ou SENAC', percent: 1, accountCode: '3.01.01.02.0001' },
  { id: 'incra', group: 'A', name: 'INCRA', percent: 0.2, accountCode: '3.01.01.02.0001' },
  { id: 'salario_educacao', group: 'A', name: 'Salario-educacao', percent: 2.5, accountCode: '3.01.01.02.0001' },
  { id: 'sat', group: 'A', name: 'Seguro acidente do trabalho', percent: 1, accountCode: '3.01.01.02.0001' },
  { id: 'fgts', group: 'A', name: 'FGTS', percent: 8, accountCode: '3.01.01.02.0002' },
  { id: 'sebrae', group: 'A', name: 'SEBRAE', percent: 0.6, accountCode: '3.01.01.02.0001' },
  { id: 'ferias', group: 'B', name: 'Ferias', percent: 8.33, accountCode: '3.01.01.01.0009' },
  { id: 'adicional_ferias', group: 'B', name: 'Adicional de ferias', percent: 2.77, accountCode: '3.01.01.01.0009' },
  { id: 'decimo_terceiro', group: 'B', name: 'Decimo terceiro salario', percent: 8.33, accountCode: '3.01.01.01.0010' },
  { id: 'feriados', group: 'B', name: 'Feriados/dias santos', percent: 3.58, accountCode: '3.01.01.01.0014' },
  { id: 'licenca_paternidade', group: 'B', name: 'Licenca paternidade', percent: 0.08, accountCode: '3.01.01.01.0002' },
  { id: 'aviso_previo', group: 'C', name: 'Aviso previo', percent: 5.81, accountCode: '3.01.01.01.0007' },
  { id: 'rescisao', group: 'C', name: 'Deposito rescisao de contrato', percent: 2.41, accountCode: '3.01.01.01.0007' },
  { id: 'incidencias', group: 'D', name: 'Grupo A x Grupo B', percent: 4.14, accountCode: '3.01.01.01.0013' },
]);

function roundPercent(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function normalizeText(value, fallback = '') {
  const normalized = String(value ?? fallback).trim();
  return normalized || fallback;
}

export function normalizeLaborChargePercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(999.99, roundPercent(num)));
}

function normalizeLaborChargeItem(item = {}, fallback = {}) {
  return {
    id: normalizeText(item.id, fallback.id),
    group: normalizeText(item.group, fallback.group),
    name: normalizeText(item.name, fallback.name),
    percent: normalizeLaborChargePercent(item.percent ?? item.pct ?? fallback.percent),
    accountCode: normalizeText(item.accountCode ?? item.contaControle, fallback.accountCode || ''),
  };
}

export function cloneDefaultLaborChargesItems() {
  return DEFAULT_LABOR_CHARGES_ITEMS.map((item) => ({ ...item }));
}

export function getLaborChargeGroups() {
  return LABOR_CHARGE_GROUPS.map((group) => ({ ...group }));
}

export function calculateLaborChargesTotal(items = []) {
  return roundPercent((Array.isArray(items) ? items : []).reduce((sum, item) => {
    return sum + normalizeLaborChargePercent(item?.percent ?? item?.pct);
  }, 0));
}

function mergeWithDefaultLaborChargesItems(sourceItems = []) {
  const sourceList = Array.isArray(sourceItems) ? sourceItems : [];
  const byId = new Map();
  sourceList.forEach((item) => {
    const id = normalizeText(item?.id);
    if (!id) return;
    byId.set(id, item);
  });

  const merged = DEFAULT_LABOR_CHARGES_ITEMS.map((baseItem) => {
    const source = byId.get(baseItem.id);
    return normalizeLaborChargeItem(source, baseItem);
  });

  sourceList.forEach((item) => {
    const id = normalizeText(item?.id);
    if (!id || DEFAULT_LABOR_CHARGES_ITEMS.some((base) => base.id === id)) return;
    merged.push(normalizeLaborChargeItem(item, {
      id,
      group: normalizeText(item?.group, 'D'),
      name: normalizeText(item?.name, id),
      percent: 0,
      accountCode: '',
    }));
  });

  return merged;
}

function scaleItemsToTotal(items = [], targetTotalPercent) {
  const target = normalizeLaborChargePercent(targetTotalPercent);
  const normalized = mergeWithDefaultLaborChargesItems(items);
  const currentTotal = calculateLaborChargesTotal(normalized);
  if (!currentTotal || !Number.isFinite(target)) {
    return normalized;
  }

  const factor = target / currentTotal;
  const scaled = normalized.map((item) => ({
    ...item,
    percent: roundPercent(item.percent * factor),
  }));

  const diff = roundPercent(target - calculateLaborChargesTotal(scaled));
  if (scaled.length && diff !== 0) {
    const lastIndex = scaled.length - 1;
    scaled[lastIndex] = {
      ...scaled[lastIndex],
      percent: normalizeLaborChargePercent(scaled[lastIndex].percent + diff),
    };
  }

  return scaled;
}

export function normalizeLaborChargesItems(items = [], options = {}) {
  const sourceList = Array.isArray(items) ? items.filter(Boolean) : [];
  if (sourceList.length > 0) {
    return mergeWithDefaultLaborChargesItems(sourceList);
  }

  const legacyTotalPercent = Number(options?.legacyTotalPercent);
  if (Number.isFinite(legacyTotalPercent) && legacyTotalPercent > 0) {
    return scaleItemsToTotal(DEFAULT_LABOR_CHARGES_ITEMS, legacyTotalPercent);
  }

  return cloneDefaultLaborChargesItems();
}

export function updateLaborChargeItems(items = [], itemId, percent) {
  const nextItems = normalizeLaborChargesItems(items).map((item) => {
    if (item.id !== itemId) return item;
    return {
      ...item,
      percent: normalizeLaborChargePercent(percent),
    };
  });
  return nextItems;
}

export function buildLaborChargesTableModel(items = []) {
  const normalizedItems = normalizeLaborChargesItems(items);
  const rows = [];

  LABOR_CHARGE_GROUPS.forEach((group) => {
    const groupItems = normalizedItems.filter((item) => item.group === group.id);
    if (!groupItems.length) return;
    const subtotalPercent = calculateLaborChargesTotal(groupItems);
    rows.push({
      kind: 'group',
      groupId: group.id,
      groupDisplay: group.display,
      subtotalLabel: group.subtotalLabel,
      items: groupItems,
      subtotalPercent,
    });
  });

  return {
    groups: rows,
    totalPercent: calculateLaborChargesTotal(normalizedItems),
    items: normalizedItems,
  };
}
