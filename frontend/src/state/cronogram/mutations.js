import { getInitialState } from './schema.js';
import { normalizeStage, parseTaskName } from '../../utils/cronogramTasks.js';
import {
  calculateLaborChargesTotal,
  cloneDefaultLaborChargesItems,
  normalizeLaborChargePercent,
  normalizeLaborChargesItems,
  updateLaborChargeItems,
} from '../../utils/laborCharges.js';

const TASK_COL_WIDTH_MIN = 220;
const TASK_COL_WIDTH_MAX = 900;
const TASK_COL_WIDTH_DEFAULT = getInitialState().versions[0].grid.taskColWidth || 420;

function ensureVersion(state) {
  return state.versions[state.selectedVersionIndex];
}

function ensureGrid(version) {
  if (!version.grid) version.grid = {};
  const grid = version.grid;
  if (!grid.baseDate) grid.baseDate = getInitialState().versions[0].grid.baseDate;
  if (!grid.durationMode) grid.durationMode = 'max';
  if (!Number.isFinite(grid.hoursPerDay)) grid.hoursPerDay = 8;
  if (!Number.isFinite(grid.taskColWidth)) grid.taskColWidth = TASK_COL_WIDTH_DEFAULT;
  if (!Array.isArray(grid.cols)) grid.cols = [];
  if (!Array.isArray(grid.rows)) grid.rows = [];
  if (!grid.cellDays || typeof grid.cellDays !== 'object') grid.cellDays = {};
  if (!Number.isFinite(grid.nextColId)) grid.nextColId = inferNextId(grid.cols, 'c');
  if (!Number.isFinite(grid.nextRowId)) grid.nextRowId = inferNextId(grid.rows, 'r');
  return grid;
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeCostType(value) {
  return value === 'ter' ? 'ter' : 'isq';
}

function normalizeOtherCosts(rows) {
  const safeRows = Array.isArray(rows) ? rows : [];
  return safeRows.map(row => ({
    ...row,
    costType: normalizeCostType(row?.costType),
  }));
}

function normalizeTaskColWidth(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return TASK_COL_WIDTH_DEFAULT;
  const clamped = Math.max(TASK_COL_WIDTH_MIN, Math.min(TASK_COL_WIDTH_MAX, num));
  return Math.round(clamped);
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

function normalizeTaskPlace(value) {
  const normalized = normalizeText(value);
  if (!normalized) return 'campo';
  if (['campo', 'field', 'externo', 'externa'].includes(normalized)) return 'campo';
  if (['escritorio', 'office', 'interno', 'interna'].includes(normalized)) return 'escritorio';
  return 'campo';
}

function inferNextId(items, prefix) {
  const max = (items || []).reduce((acc, item) => {
    const id = String(item?.id || '');
    if (!id.startsWith(prefix)) return acc;
    const num = Number(id.slice(prefix.length));
    return Number.isFinite(num) ? Math.max(acc, num) : acc;
  }, 0);
  return max > 0 ? max + 1 : (items?.length || 0) + 1;
}

function makeColId(grid) {
  const id = `c${grid.nextColId || 1}`;
  grid.nextColId = (grid.nextColId || 1) + 1;
  return id;
}

function makeRowId(grid) {
  const id = `r${grid.nextRowId || 1}`;
  grid.nextRowId = (grid.nextRowId || 1) + 1;
  return id;
}

function isOtherCostCol(col) {
  return col?.kind === 'otherCost' || col?.type === 'otherCost';
}

function normalizeCols(rawCols = [], grid) {
  const cols = rawCols
    .filter(col => col && (col.role || col.name || col.itemId || col.itemName || col.label))
    .map(col => {
      const kind = isOtherCostCol(col) || (!col.role && (col.itemId || col.itemName || col.label))
        ? 'otherCost'
        : 'labor';
      if (kind === 'otherCost') {
        const label = String(col.label || col.itemName || col.name || col.itemId || '').trim();
        const linkToColId = String(col.linkToColId || col.linkColId || col.functionColId || '').trim();
        const rawMultiplier = Number(col.multiplier);
        const multiplier = Number.isFinite(rawMultiplier) ? rawMultiplier : 1;
        return {
          id: String(col.id || makeColId(grid)),
          kind: 'otherCost',
          label,
          category: String(col.category || '').trim(),
          itemId: String(col.itemId || col.item || '').trim(),
          unitPrice: Number(col.unitPrice) || 0,
          otherCostId: col.otherCostId,
          linkToColId: linkToColId || null,
          multiplier,
        };
      }
      return {
        id: String(col.id || makeColId(grid)),
        kind: 'labor',
        role: String(col.role || col.name || '').trim(),
        regime: col.regime === 'PJ' ? 'PJ' : 'CLT',
        linkToColId: String(col.linkToColId || '').trim() || null,
      };
    });

  const seenIds = new Set();
  return cols.filter(col => {
    if (!col?.id) return false;
    if (seenIds.has(col.id)) return false;
    seenIds.add(col.id);
    return true;
  });
}

function normalizeRows(rawRows = [], grid) {
  if (!Array.isArray(rawRows)) {
    if (rawRows && typeof rawRows === 'object') {
      return Object.keys(rawRows).map(name => {
        const parsed = parseTaskName(name);
        return {
          id: makeRowId(grid),
          name: parsed.name,
          place: normalizeTaskPlace(rawRows?.[name]?.place ?? rawRows?.[name]?.local ?? rawRows?.[name]?.location ?? rawRows?.[name]?.execucao ?? rawRows?.[name]?.executionPlace),
          stage: normalizeStage(rawRows?.[name]?.stage ?? rawRows?.[name]?.etapa ?? parsed.stage ?? 1, 1),
          predecessor: String(rawRows?.[name]?.predecessor ?? rawRows?.[name]?.predecessorId ?? '').trim() || null,
        };
      });
    }
    return [];
  }

  return rawRows
    .filter(row => row && row.name)
    .map(row => {
      const parsed = parseTaskName(row.name);
      const rawPredecessor = row.predecessor ?? row.predecessorId ?? row.prevTask ?? row.dependsOn;
      return {
        id: String(row.id || makeRowId(grid)),
        name: parsed.name,
        place: normalizeTaskPlace(row.place ?? row.local ?? row.location ?? row.execucao ?? row.executionPlace),
        stage: normalizeStage(row.stage ?? row.etapa ?? row.phase ?? parsed.stage ?? 1, 1),
        predecessor: String(rawPredecessor || '').trim() || null,
      };
    });
}

function normalizeRowPredecessors(rows = []) {
  const byId = new Map();
  const byName = new Map();
  rows.forEach((row) => {
    if (!row?.id) return;
    byId.set(row.id, row);
    const key = normalizeText(row.name || '');
    if (key && !byName.has(key)) byName.set(key, row);
  });

  rows.forEach((row) => {
    if (!row) return;
    const raw = String(row.predecessor || '').trim();
    if (!raw) {
      row.predecessor = null;
      return;
    }
    if (raw === row.id) {
      row.predecessor = null;
      return;
    }
    if (byId.has(raw)) return;
    const match = byName.get(normalizeText(raw));
    row.predecessor = match && match.id !== row.id ? match.id : null;
  });

  return rows;
}

function cleanupCellDays(cellDays, cols, rows) {
  const colIds = new Set(cols.map(col => col.id));
  const rowIds = new Set(rows.map(row => row.id));
  const next = {};
  for (const [rowId, colMap] of Object.entries(cellDays || {})) {
    if (!rowIds.has(rowId)) continue;
    const filtered = {};
    for (const [colId, value] of Object.entries(colMap || {})) {
      if (!colIds.has(colId)) continue;
      const num = Number(value) || 0;
      if (num > 0) filtered[colId] = num;
    }
    next[rowId] = filtered;
  }
  return next;
}

function extractRowData(rawRow, colIds) {
  if (!rawRow || typeof rawRow !== 'object') return null;
  const data = rawRow.data || rawRow.days || rawRow.cells || rawRow.cellDays;
  if (data && typeof data === 'object') return data;
  const keys = Object.keys(rawRow);
  return keys.some(key => colIds.has(key)) ? rawRow : null;
}

function normalizeCellDays(rawCellDays, rawRows, rows, cols) {
  const colIds = new Set(cols.map(col => col.id));
  const colByRole = new Map(cols.map(col => [col.role, col.id]));
  const rowIds = new Set(rows.map(row => row.id));
  const rowByName = new Map(rows.map(row => [row.name, row.id]));
  const next = {};

  if (rawCellDays && typeof rawCellDays === 'object') {
    for (const [rowKey, colMap] of Object.entries(rawCellDays)) {
      const rowId = rowIds.has(rowKey) ? rowKey : rowByName.get(rowKey);
      if (!rowId || !colMap || typeof colMap !== 'object') continue;
      for (const [colId, value] of Object.entries(colMap)) {
        const resolvedColId = colIds.has(colId) ? colId : colByRole.get(colId);
        if (!resolvedColId) continue;
        const num = Number(value) || 0;
        if (num > 0) {
          if (!next[rowId]) next[rowId] = {};
          next[rowId][resolvedColId] = num;
        }
      }
    }
  }

  if (Object.keys(next).length > 0) return next;

  const rawRowsArray = Array.isArray(rawRows) ? rawRows : null;
  rows.forEach((row) => {
    const rawRow = rawRowsArray
      ? (rawRowsArray.find(item => item?.id === row.id) || rawRowsArray.find(item => item?.name === row.name))
      : (rawRows && typeof rawRows === 'object' ? (rawRows[row.name] || rawRows[row.id]) : null);
    if (!rawRow) return;
    const data = extractRowData(rawRow, colIds);
    if (!data) return;
    for (const [colId, value] of Object.entries(data)) {
      const resolvedColId = colIds.has(colId) ? colId : colByRole.get(colId);
      if (!resolvedColId) continue;
      const num = Number(value) || 0;
      if (num > 0) {
        if (!next[row.id]) next[row.id] = {};
        next[row.id][resolvedColId] = num;
      }
    }
  });

  return next;
}

function normalizeRowLog(rowLog, cols) {
  if (!rowLog || typeof rowLog !== 'object') return {};
  const next = { ...rowLog };
  cols.filter(col => col.kind !== 'otherCost').forEach((col) => {
    const key = `col:${col.id}`;
    if (next[key]) return;
    if (next[col.id]) {
      next[key] = next[col.id];
      return;
    }
    if (next[col.role]) {
      next[key] = next[col.role];
    }
  });
  return next;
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

function findOtherCostRow(costs, col) {
  if (!costs?.otherCosts || !col) return null;
  if (col.otherCostId) {
    return costs.otherCosts.find(row => row.id === col.otherCostId) || null;
  }
  const match = costs.otherCosts.find(row =>
    (row.colId && row.colId === col.id) ||
    (row.source === 'cronogram' && row.itemId && col.itemId && row.itemId === col.itemId && row.category === col.category)
  );
  return match || null;
}

function recalcOtherCostTotals(grid, costs) {
  if (!grid || !costs?.otherCosts) return;
  const cols = grid.cols || [];
  const rows = grid.rows || [];
  const cellDays = grid.cellDays || {};
  const colById = new Map(cols.map(col => [col.id, col]));
  cols.filter(col => col.kind === 'otherCost').forEach((col) => {
    const linkCol = col.linkToColId ? colById.get(col.linkToColId) : null;
    const multiplier = Number.isFinite(Number(col.multiplier)) ? Number(col.multiplier) : 1;
    const sum = rows.reduce((acc, row) => {
      if (linkCol) {
        return acc + (Number(cellDays[row.id]?.[linkCol.id] || 0) * multiplier);
      }
      return acc + Number(cellDays[row.id]?.[col.id] || 0);
    }, 0);
    const row = findOtherCostRow(costs, col);
    if (row) row.qty = sum;
  });
}

function hasRowData(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.keys(value).length > 0;
  return false;
}

function normalizeGrid(gridRaw, defaultGrid) {
  const grid = {
    ...defaultGrid,
    ...gridRaw,
  };

  const rawCols = (Array.isArray(gridRaw?.cols) && gridRaw.cols.length > 0)
    ? gridRaw.cols
    : (Array.isArray(gridRaw?.columns) && gridRaw.columns.length > 0)
      ? gridRaw.columns
      : (Array.isArray(grid.cols) && grid.cols.length > 0)
        ? grid.cols
        : Array.isArray(grid.columns)
          ? grid.columns
          : [];

  const rawRows = hasRowData(gridRaw?.rows)
    ? gridRaw.rows
    : (Array.isArray(gridRaw?.tasks) && gridRaw.tasks.length > 0)
      ? gridRaw.tasks
      : hasRowData(grid.rows)
        ? grid.rows
        : Array.isArray(grid.tasks)
          ? grid.tasks
          : [];

  const rawCellDays = (gridRaw?.cellDays && typeof gridRaw.cellDays === 'object')
    ? gridRaw.cellDays
    : (grid.cellDays && typeof grid.cellDays === 'object')
      ? grid.cellDays
      : {};

  grid.nextColId = Number.isFinite(grid.nextColId)
    ? grid.nextColId
    : inferNextId(Array.isArray(rawCols) ? rawCols : [], 'c');
  grid.nextRowId = Number.isFinite(grid.nextRowId)
    ? grid.nextRowId
    : inferNextId(Array.isArray(rawRows) ? rawRows : [], 'r');

  grid.cols = normalizeCols(rawCols, grid);
  grid.rows = normalizeRows(rawRows, grid);
  grid.rows = normalizeRowPredecessors(grid.rows);
  grid.cellDays = normalizeCellDays(rawCellDays, rawRows, grid.rows, grid.cols);
  grid.cellDays = cleanupCellDays(grid.cellDays, grid.cols, grid.rows);

  if (!Number.isFinite(grid.hoursPerDay)) grid.hoursPerDay = 8;
  if (!Number.isFinite(grid.taskColWidth)) grid.taskColWidth = TASK_COL_WIDTH_DEFAULT;
  if (!grid.durationMode) grid.durationMode = 'max';
  grid.taskColWidth = normalizeTaskColWidth(grid.taskColWidth ?? gridRaw?.taskColWidth);

  delete grid.columns;
  delete grid.tasks;

  return grid;
}

export function loadCronogram(state, cronogramData) {
  if (!cronogramData) return;

  const initialState = getInitialState();
  Object.assign(state, initialState);

  state._id = cronogramData._id;
  const businessField = cronogramData.business ?? cronogramData.businessId ?? {};
  state.title = cronogramData.title;
  state.description = cronogramData.description || '';
  state.type = cronogramData.type;
  state.owner = cronogramData.owner;
  state.date = cronogramData.date;
  state.access = cronogramData.access;
  const consolidatedRaw = cronogramData.consolidated;

  state.business._id = businessField._id || '';
  state.business.client = cronogramData.business?.client || businessField.client || '';
  state.business.title = cronogramData.business?.title || businessField.title || '';
  state.business.executionPlace = cronogramData.business?.serviceExecutionPlace
    || cronogramData.business?.executionPlace
    || businessField.serviceExecutionPlace
    || businessField.executionPlace
    || '';

  const defaultVersion = initialState.versions[0];
  state.versions = (cronogramData.versions || []).map(version => {
    const gridRaw = version.grid || version.cronogram || {};
    const costs = version.costs || {};
    const pricing = version.pricing || {};
    const grid = normalizeGrid(gridRaw, defaultVersion.grid);
    const normalizedOtherCosts = normalizeOtherCosts(costs.otherCosts);
    const interactionNotes = normalizeInteractionNotes(
      version.interactionNotes
      || version.interactions
      || version.notes
      || version.others?.interactionNotes
    );

    return {
      ...version,
      pricing: {
        ...defaultVersion.pricing,
        ...pricing,
      },
      interactionNotes,
      grid,
      costs: {
        ...defaultVersion.costs,
        ...costs,
        otherCosts: normalizedOtherCosts,
        bdi: {
          ...defaultVersion.costs.bdi,
          ...(costs.bdi || {}),
        },
        rowLog: normalizeRowLog(costs.rowLog, grid.cols),
      },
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
    state.versions = initialState.versions;
  }

  const rawVersions = cronogramData.versions || [];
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
}

export function setColumns(state, roles = []) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const costs = version.costs;
  const otherCols = grid.cols.filter(col => col.kind === 'otherCost');
  const existingByRole = new Map();
  grid.cols.filter(col => col.kind !== 'otherCost').forEach((col) => {
    const role = col.role;
    if (!existingByRole.has(role)) existingByRole.set(role, []);
    existingByRole.get(role).push(col);
  });
  const nextCols = [];
  const usedColIds = new Set();

  roles.forEach(role => {
    const existingList = existingByRole.get(role);
    if (existingList && existingList.length) {
      const existing = existingList.shift();
      nextCols.push(existing);
      usedColIds.add(existing.id);
    } else {
      const nextCol = { id: makeColId(grid), kind: 'labor', role, regime: 'CLT' };
      nextCols.push(nextCol);
      usedColIds.add(nextCol.id);
    }
  });

  const removed = grid.cols
    .filter(col => col.kind !== 'otherCost' && !usedColIds.has(col.id))
    .map(col => col.id);
  if (removed.length) {
    for (const rowId of Object.keys(grid.cellDays || {})) {
      removed.forEach(colId => {
        if (grid.cellDays[rowId]) delete grid.cellDays[rowId][colId];
      });
    }
    if (costs?.rowLog) {
      removed.forEach(colId => {
        delete costs.rowLog[`col:${colId}`];
      });
    }
  }

  grid.cols = [...nextCols, ...otherCols];
  grid.cellDays = cleanupCellDays(grid.cellDays, grid.cols, grid.rows);
}

export function clearColumns(state) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  grid.cols = [];
  grid.cellDays = {};
  if (version.costs?.rowLog) {
    Object.keys(version.costs.rowLog).forEach(key => {
      if (String(key).startsWith('col:')) delete version.costs.rowLog[key];
    });
  }
  if (version.costs?.otherCosts) {
    version.costs.otherCosts = version.costs.otherCosts.filter(row => row.source !== 'cronogram');
  }
}

export function addTask(state, name, place, stage, predecessor) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const taskName = String(name || '').trim() || `Tarefa ${grid.rows.length + 1}`;
  const taskPlace = normalizeTaskPlace(place);
  const taskStage = normalizeStage(stage, 1);
  const predecessorId = String(predecessor || '').trim() || null;
  const id = makeRowId(grid);
  const safePredecessor = (predecessorId && predecessorId !== id) ? predecessorId : null;
  grid.rows.push({
    id,
    name: taskName,
    place: taskPlace,
    stage: taskStage,
    predecessor: safePredecessor,
  });
}

export function addOtherCostColumn(state, item) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const costs = version.costs;
  const category = String(item?.category || '').trim();
  const itemId = String(item?.itemId || '').trim();
  const label = String(item?.itemName || item?.label || itemId || '').trim();
  const linkToColId = String(item?.linkToColId || '').trim();
  const rawMultiplier = Number(item?.multiplier);
  const multiplier = Number.isFinite(rawMultiplier) ? rawMultiplier : 1;
  if (!label) return;

  if (!Array.isArray(costs.otherCosts)) costs.otherCosts = [];
  const nextId = (costs.otherCosts?.length || 0) + 1;
  const rowId = `oc_${nextId}`;
  const row = {
    id: rowId,
    category,
    itemId,
    itemName: label,
    qty: 0,
    unitPrice: Number(item?.unitPrice) || 0,
    costType: normalizeCostType(item?.costType),
    source: 'cronogram',
    colId: null,
    linkToColId: linkToColId || null,
    multiplier,
  };
  costs.otherCosts.push(row);

  const colId = makeColId(grid);
  row.colId = colId;
  grid.cols.push({
    id: colId,
    kind: 'otherCost',
    label,
    category,
    itemId,
    unitPrice: row.unitPrice,
    otherCostId: row.id,
    linkToColId: linkToColId || null,
    multiplier,
  });
  recalcOtherCostTotals(grid, costs);
}

export function removeColumn(state, colId) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const costs = version.costs;
  const col = grid.cols.find(item => item.id === colId);
  if (!col) return;

  grid.cols = grid.cols.filter(item => item.id !== colId);
  grid.cols.forEach(item => {
    if (item.linkToColId === colId) {
      item.linkToColId = null;
    }
  });
  for (const rowId of Object.keys(grid.cellDays || {})) {
    if (grid.cellDays[rowId]) delete grid.cellDays[rowId][colId];
  }

  if (costs?.rowLog) {
    delete costs.rowLog[`col:${colId}`];
  }

  if (col.kind === 'otherCost' && Array.isArray(costs?.otherCosts)) {
    if (col.otherCostId) {
      costs.otherCosts = costs.otherCosts.filter(row => row.id !== col.otherCostId);
    } else if (col.itemId || col.label) {
      costs.otherCosts = costs.otherCosts.filter(row => {
        if (row.source !== 'cronogram') return true;
        if (col.itemId && row.itemId && row.itemId === col.itemId && row.category === col.category) return false;
        if (!col.itemId && col.label && row.itemName === col.label) return false;
        return true;
      });
    }
  }

  grid.cellDays = cleanupCellDays(grid.cellDays, grid.cols, grid.rows);
  recalcOtherCostTotals(grid, costs);
}

export function updateOtherCostColumn(state, colId, data) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const costs = version.costs;
  const col = grid.cols.find(item => item.id === colId);
  if (!col || col.kind !== 'otherCost') return;

  const category = String(data?.category || col.category || '').trim();
  const itemId = String(data?.itemId || col.itemId || '').trim();
  const label = String(data?.itemName || data?.label || col.label || itemId || '').trim();
  const unitPrice = Number.isFinite(Number(data?.unitPrice)) ? Number(data.unitPrice) : (Number(col.unitPrice) || 0);
  const linkToColId = String(data?.linkToColId || '').trim();
  const rawMultiplier = Number(data?.multiplier);
  const multiplier = Number.isFinite(rawMultiplier) ? rawMultiplier : (Number(col.multiplier) || 1);

  col.label = label || col.label;
  col.category = category;
  col.itemId = itemId;
  col.unitPrice = unitPrice;
  col.linkToColId = linkToColId || null;
  col.multiplier = multiplier;

  const targetRow = col.otherCostId
    ? costs.otherCosts?.find(row => row.id === col.otherCostId)
    : findOtherCostRow(costs, col);
  if (targetRow) {
    targetRow.category = category;
    targetRow.itemId = itemId;
    targetRow.itemName = label || targetRow.itemName;
    targetRow.unitPrice = unitPrice;
    targetRow.source = 'cronogram';
    targetRow.colId = col.id;
    targetRow.linkToColId = linkToColId || null;
    targetRow.multiplier = multiplier;
  }

  recalcOtherCostTotals(grid, costs);
}

export function removeTask(state, rowId) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  grid.rows = grid.rows.filter(row => row.id !== rowId);
  grid.rows.forEach((row) => {
    if (row?.predecessor === rowId) row.predecessor = null;
  });
  if (grid.cellDays) delete grid.cellDays[rowId];
  recalcOtherCostTotals(grid, version.costs);
}

export function clearTasks(state) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  grid.rows = [];
  grid.cellDays = {};
  recalcOtherCostTotals(grid, version.costs);
}

export function updateCell(state, rowId, colId, value) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const col = grid.cols.find(item => item.id === colId);
  if (col?.linkToColId) {
    recalcOtherCostTotals(grid, version.costs);
    return;
  }
  if (!grid.cellDays[rowId]) grid.cellDays[rowId] = {};
  const num = Number(value) || 0;
  if (num > 0) {
    grid.cellDays[rowId][colId] = num;
  } else {
    delete grid.cellDays[rowId][colId];
  }
  const hasLinked = grid.cols.some(item => item.kind === 'otherCost' && item.linkToColId === colId);
  if (col?.kind === 'otherCost' || hasLinked) recalcOtherCostTotals(grid, version.costs);
}

export function updateColumnRegime(state, colId, regime) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const col = grid.cols.find(item => item.id === colId);
  if (col && col.kind !== 'otherCost') col.regime = regime === 'PJ' ? 'PJ' : 'CLT';
}

export function updateTaskPlace(state, rowId, place) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const row = grid.rows.find(item => item.id === rowId);
  if (row) row.place = normalizeTaskPlace(place);
}

export function updateTaskStage(state, rowId, stage) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const row = grid.rows.find(item => item.id === rowId);
  if (row) row.stage = normalizeStage(stage, row.stage || 1);
}

export function updateTaskPredecessor(state, rowId, predecessorId) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const row = grid.rows.find(item => item.id === rowId);
  if (!row) return;
  const trimmed = String(predecessorId || '').trim();
  if (!trimmed || trimmed === rowId) {
    row.predecessor = null;
    return;
  }
  const exists = grid.rows.some(item => item.id === trimmed);
  row.predecessor = exists ? trimmed : null;
}

export function updateTaskName(state, rowId, name) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const row = grid.rows.find(item => item.id === rowId);
  if (!row) return;
  const trimmed = String(name || '').trim();
  if (!trimmed) return;
  row.name = trimmed;
}

export function moveTask(state, rowId, direction) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  const idx = grid.rows.findIndex(row => row.id === rowId);
  if (idx < 0) return;
  let nextIndex = idx;
  if (typeof direction === 'number') {
    nextIndex = direction;
  } else if (direction === 'up') {
    nextIndex = idx - 1;
  } else if (direction === 'down') {
    nextIndex = idx + 1;
  } else {
    return;
  }
  nextIndex = Math.max(0, Math.min(grid.rows.length - 1, nextIndex));
  if (nextIndex === idx) return;
  const [row] = grid.rows.splice(idx, 1);
  grid.rows.splice(nextIndex, 0, row);
}

export function updateRates(state, newRates) {
  const version = ensureVersion(state);
  version.costs.rates = newRates || {};
}

export function updateOtherCosts(state, rows) {
  const version = ensureVersion(state);
  const normalized = normalizeOtherCosts(rows);
  let nextId = version.costs.otherCosts.length + 1;
  normalized.forEach(row => {
    row.id = row.id || `oc_${nextId++}`;
  });
  version.costs.otherCosts = normalized;
}

export function updateRateio(state, rows) {
  const version = ensureVersion(state);
  let nextId = (version.costs.rateio || []).length + 1;
  const normalized = (rows || []).map(row => ({
    id: row.id || `rt_${nextId++}`,
    description: row.description || '',
    value: Number(row.value) || 0,
  }));
  version.costs.rateio = normalized;
}

export function updateBdi(state, bdiType, items) {
  const version = ensureVersion(state);
  version.costs.bdi[bdiType] = items;
}

export function updateRowLog(state, key, logData) {
  const version = ensureVersion(state);
  if (!version.costs.rowLog) version.costs.rowLog = {};
  version.costs.rowLog[key] = logData;
}

export function updateGeneralLog(state, items) {
  const version = ensureVersion(state);
  if (!version.costs) version.costs = {};
  if (!version.costs.generalLog || typeof version.costs.generalLog !== 'object') {
    version.costs.generalLog = { items: [] };
  }
  version.costs.generalLog.items = Array.isArray(items) ? items : [];
}

export function addInteractionNote(state, payload = {}) {
  const version = ensureVersion(state);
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

export function updateBaseDate(state, date) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  grid.baseDate = date;
}

export function updateHoursPerDay(state, value) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  grid.hoursPerDay = Number(value) || 8;
}

export function updateTaskColWidth(state, value) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  grid.taskColWidth = normalizeTaskColWidth(value);
}

export function updateDurationMode(state, mode) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);
  grid.durationMode = mode === 'sum' ? 'sum' : 'max';
}

export function updatePricingMode(state, mode) {
  const version = ensureVersion(state);
  if (!version.pricing) version.pricing = { mode: 'fixed', dailyCount: 1 };
  version.pricing.mode = mode === 'daily' ? 'daily' : 'fixed';
  if (!version.pricing.dailyCount || version.pricing.dailyCount <= 0) {
    version.pricing.dailyCount = 1;
  }
}

export function updatePricingDays(state, days) {
  const version = ensureVersion(state);
  if (!version.pricing) version.pricing = { mode: 'fixed', dailyCount: 1 };
  const parsed = Number(days);
  version.pricing.dailyCount = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function updatePortalTax(state, portalTax) {
  const version = ensureVersion(state);
  version.costs.portal_tax = portalTax;
}

export function updateLaborChargesPct(state, value) {
  const version = ensureVersion(state);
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
  const version = ensureVersion(state);
  if (!version) return;
  ensureLaborChargesState(version);
  setLaborChargesItems(
    version,
    updateLaborChargeItems(version.costs.laborChargesItems, itemId, value),
    version.costs.laborChargesPct
  );
}

export function resetLaborChargesItems(state) {
  const version = ensureVersion(state);
  if (!version) return;
  setLaborChargesItems(version, cloneDefaultLaborChargesItems());
}

export function updateHeaderInfo(state, key, value) {
  if (state[key] !== value) {
    state[key] = value;
  }
}

export function updateConsolidated(state, value) {
  state.consolidated = value ?? false;
}

export function updateVersion(state, newIndex) {
  if (newIndex >= 0 && newIndex < state.versions.length) {
    state.selectedVersionIndex = newIndex;
  }
}

export function createNewVersion(state) {
  const initialState = getInitialState();
  const newVersion = initialState.versions[0];
  state.versions.push(newVersion);
  state.selectedVersionIndex = state.versions.length - 1;
}

export function updateAccessList(state, newAccessList) {
  state.access = newAccessList;
}

export function loadSalaries(state, salaries) {
  const version = ensureVersion(state);
  if (salaries && typeof salaries === 'object') {
    version.costs.rates = { ...salaries, ...version.costs.rates };
  }
}

export function loadBdiItems(state, bdiItems) {
  const version = ensureVersion(state);
  if (bdiItems && Array.isArray(bdiItems)) {
    if (version.costs.bdi.isq.length === 0) version.costs.bdi.isq = bdiItems;
    if (version.costs.bdi.ter.length === 0) version.costs.bdi.ter = bdiItems;
  }
}

export function addRow(state, name, place, stage, predecessor) {
  addTask(state, name, place, stage, predecessor);
}

export function removeRow(state, rowId) {
  removeTask(state, rowId);
}

export function updateRowSettings(state, target, settings) {
  const version = ensureVersion(state);
  const grid = ensureGrid(version);

  let payload = null;
  let roleName = null;
  let colId = null;

  if (target && typeof target === 'object') {
    payload = target.settings || target;
    colId = target.colId || target.id || null;
    roleName = target.role || target.funcName || null;
  } else {
    payload = settings;
    roleName = target;
  }

  if (!payload) return;

  const col = colId
    ? grid.cols.find(item => item.id === colId)
    : grid.cols.find(item => item.role === roleName);
  if (!col || col.kind === 'otherCost') return;

  if (payload.regime) {
    col.regime = payload.regime === 'PJ' ? 'PJ' : 'CLT';
  }

  if (payload.linkToColId !== undefined) {
    const rawLink = String(payload.linkToColId || '').trim();
    const valid = rawLink && grid.cols.some(item => item.id === rawLink && item.kind !== 'otherCost' && item.id !== col.id);
    col.linkToColId = valid ? rawLink : null;
  }

  if (payload.notes !== undefined) col.notes = payload.notes;
  if (payload.workplace) col.workplace = payload.workplace;

  const salary = Number(payload.salary);
  if (Number.isFinite(salary)) {
    version.costs.rates ??= {};
    const roleKey = col.role || roleName;
    if (roleKey) {
      version.costs.rates[roleKey] ??= { month: 0 };
      version.costs.rates[roleKey].month = salary;
    }
  }
}








