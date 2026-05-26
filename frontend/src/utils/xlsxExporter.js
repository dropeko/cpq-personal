import { buildRoleLabelMap } from './roleLabels.js';
import { buildStageIndex, formatTaskLabel } from './cronogramTasks.js';

function sanitizeFilename(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_ ]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 80);
}

function getExtra(row, key) {
  const extras = row?.extras || {};
  const direct = extras[key];
  if (direct !== undefined && direct !== null) return Number(direct) || 0;
  const altKey = key.charAt(0).toUpperCase() + key.slice(1);
  return Number(extras[altKey]) || 0;
}

function computeLogisticsSubtotal(logData, workers, days) {
  if (!logData) return 0;
  const workerCount = Number(workers) || 0;
  const dayCount = Number(days) || 0;

  const vehRent = (logData.veh?.days || 0) * (logData.veh?.daily || 0);
  const vehFuel = (() => {
    const km = (logData.veh?.kmPerDay || 0) * (logData.veh?.days || 0);
    const cons = logData.veh?.consumption || 0;
    const fp = logData.veh?.fuelPrice || 0;
    return km > 0 && cons > 0 && fp > 0 ? (km / cons) * fp : 0;
  })();
  const vSub = vehRent + vehFuel;

  const tPlane = logData.trans?.plane?.enabled ? (logData.trans.plane.go || 0) + (logData.trans.plane.back || 0) : 0;
  const tBus = logData.trans?.bus?.enabled ? (logData.trans.bus.go || 0) + (logData.trans.bus.back || 0) : 0;
  const tUber = logData.trans?.uber?.enabled ? (logData.trans.uber.go || 0) + (logData.trans.uber.back || 0) : 0;
  const tCar = logData.trans?.car?.enabled ? (() => {
    const dist = (logData.trans.car.kmGo || 0) + (logData.trans.car.kmBack || 0);
    const rent = (logData.trans.car.days || 0) * (logData.trans.car.daily || 0);
    const cons = logData.trans.car.consumption || 0;
    const fp = logData.trans.car.fuelPrice || 0;
    const fuel = dist > 0 && cons > 0 && fp > 0 ? (dist / cons) * fp : 0;
    return rent + fuel;
  })() : 0;
  const transSub = (tPlane + tBus + tCar + tUber) * workerCount;

  const lSub = ((logData.lod?.days || 0) * (logData.lod?.daily || 0)) * workerCount;
  const fSub = ((logData.food?.days || 0) * (logData.food?.daily || 0)) * workerCount;
  const indivBase =
    (logData.indiv?.epiValue || 0) +
    (logData.indiv?.life || 0) +
    (logData.indiv?.health || 0) +
    (logData.indiv?.laundry || 0);
  const indivSub = indivBase * workerCount * dayCount;

  return vSub + transSub + lSub + fSub + indivSub;
}

function buildHeaders(columns, shiftMode, extrasVisibility) {
  const headers = ['FUNCAO', 'REGIME'];
  const extras = extrasVisibility || {};
  if (extras.integracao !== false) headers.push('INTEGRACAO');
  if (extras.mobilizacao !== false) headers.push('MOBILIZACAO');

  columns.forEach((col, index) => {
    const headerDate = col.date ? ` ${col.date}` : '';
    if (shiftMode === 'both') {
      headers.push(`Dia ${index + 1} D (${col.typeHours}${headerDate})`);
      headers.push(`Dia ${index + 1} N (${col.typeHours}${headerDate})`);
    } else if (shiftMode === 'night') {
      headers.push(`Noite ${index + 1} (${col.typeHours}${headerDate})`);
    } else {
      headers.push(`Dia ${index + 1} (${col.typeHours}${headerDate})`);
    }
  });

  headers.push('LOGISTICA (R$)');
  if (extras.desmobilizacao !== false) headers.push('DESMOBILIZACAO');

  return headers;
}

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function toIsoDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseBaseDate(rawDate) {
  const text = String(rawDate || '').trim();
  if (!text) return new Date();
  const parsed = new Date(`${text}T00:00:00`);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  const fallback = new Date(text);
  return Number.isNaN(fallback.getTime()) ? new Date() : fallback;
}

function getCronogramColumnLabel(col, labelById) {
  if (!col) return '';
  if (col.kind === 'otherCost') {
    return col.label || col.itemName || col.role || 'Outro custo';
  }
  return labelById.get(col.id) || col.role || 'Funcao';
}

function resolveCronogramCellValue(rowId, col, cellDays, colById, visiting = new Set()) {
  if (!rowId || !col) return 0;
  if (visiting.has(col.id)) {
    return Number(cellDays?.[rowId]?.[col.id] || 0);
  }
  if (col.linkToColId && colById.has(col.linkToColId)) {
    visiting.add(col.id);
    const linked = colById.get(col.linkToColId);
    if (linked && linked.id !== col.id) {
      const baseValue = resolveCronogramCellValue(rowId, linked, cellDays, colById, visiting);
      const multiplier = Number.isFinite(Number(col.multiplier)) ? Number(col.multiplier) : 1;
      return col.kind === 'otherCost' ? (baseValue * multiplier) : baseValue;
    }
  }
  return Number(cellDays?.[rowId]?.[col.id] || 0);
}

function calcCronogramTaskDays(rowId, cols, cellDays, colById, mode) {
  const values = cols.map((col) => resolveCronogramCellValue(rowId, col, cellDays, colById));
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, value) => acc + value, 0);
  const maxValue = Math.max(...values);
  return mode === 'sum' ? sum : maxValue;
}

function buildFallbackCronogramPlan(rows, laborCols, cellDays, colById, mode) {
  const planById = new Map();
  let cursor = 0;
  rows.forEach((row) => {
    const days = calcCronogramTaskDays(row.id, laborCols, cellDays, colById, mode);
    const start = cursor;
    const end = Math.max(start + days - 1, start);
    cursor = end + 1;
    planById.set(String(row.id), { days, start, end });
  });
  return planById;
}

export function exportHistogramXlsx(currentState, type) {
  if (type && type !== 'histogram') {
    alert('Exportacao de histograma disponivel apenas para cotacao.');
    return;
  }
  if (!window.XLSX) {
    alert('Biblioteca XLSX nao carregada.');
    return;
  }

  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const grid = version.grid || {};
  const costs = version.costs || {};
  const columns = Array.isArray(grid.columns) ? grid.columns : [];
  const rows = grid.rows || {};
  const shiftMode = grid.shiftMode || 'both';
  const extrasVisibility = grid.extrasVisibility || {};

  const headers = buildHeaders(columns, shiftMode, extrasVisibility);
  const sheetRows = [headers];

  const functionNames = Object.keys(rows);
  functionNames.forEach((funcName) => {
    const row = rows[funcName] || {};
    const rowData = [];
    const workers = Number(row.workers) || 0;
    rowData.push(funcName);
    rowData.push(row.regime || 'CLT');
    if (extrasVisibility.integracao !== false) rowData.push(getExtra(row, 'integracao'));
    if (extrasVisibility.mobilizacao !== false) rowData.push(getExtra(row, 'mobilizacao'));

    columns.forEach((col) => {
      if (shiftMode === 'both') {
        rowData.push(Number(row.data?.[`${col.id}_D`]) || 0);
        rowData.push(Number(row.data?.[`${col.id}_N`]) || 0);
      } else if (shiftMode === 'night') {
        rowData.push(Number(row.data?.[`${col.id}_N`]) || 0);
      } else {
        rowData.push(Number(row.data?.[`${col.id}_D`]) || 0);
      }
    });

    const logValue = computeLogisticsSubtotal(costs.rowLog?.[funcName], workers, row.days);
    rowData.push(logValue);
    if (extrasVisibility.desmobilizacao !== false) rowData.push(getExtra(row, 'desmobilizacao'));

    sheetRows.push(rowData);
  });

  const worksheet = XLSX.utils.aoa_to_sheet(sheetRows);
  const logColIndex = headers.indexOf('LOGISTICA (R$)');
  if (logColIndex >= 0) {
    const range = XLSX.utils.decode_range(worksheet['!ref']);
    for (let r = 1; r <= range.e.r; r += 1) {
      const cellRef = XLSX.utils.encode_cell({ r, c: logColIndex });
      const cell = worksheet[cellRef];
      if (cell && typeof cell.v === 'number') {
        cell.z = '"R$" #,##0.00';
      }
    }
  }

  worksheet['!cols'] = headers.map((header, index) => {
    if (index === 0) return { wch: 28 };
    if (index === 1) return { wch: 10 };
    if (header.includes('LOGISTICA')) return { wch: 16 };
    return { wch: 14 };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Histograma');
  const baseName = sanitizeFilename(currentState.business?.title || currentState.title || 'histograma') || 'histograma';
  XLSX.writeFile(workbook, `${baseName}_histograma.xlsx`);
}

export function exportCronogramXlsx(currentState, type) {
  if (type && type !== 'cronogram') {
    alert('Exportacao de cronograma disponivel apenas para cronograma.');
    return;
  }
  if (!window.XLSX) {
    alert('Biblioteca XLSX nao carregada.');
    return;
  }

  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const grid = version.grid || {};
  const cols = Array.isArray(grid.cols) ? grid.cols : [];
  const laborCols = cols.filter((col) => col?.kind !== 'otherCost');
  const rows = Array.isArray(grid.rows) ? grid.rows : [];
  const cellDays = grid.cellDays || {};
  const colById = new Map(cols.map((col) => [col.id, col]));
  const labelById = buildRoleLabelMap(laborCols);
  const stageIndex = buildStageIndex(rows);
  const rowById = new Map(rows.map((row) => [String(row.id), row]));
  const durationMode = grid.durationMode || 'max';
  const baseDate = parseBaseDate(grid.baseDate || currentState.date);

  const derivedTasks = Array.isArray(currentState.derived?.plan?.tasks)
    ? currentState.derived.plan.tasks.filter(Boolean)
    : [];
  const planById = derivedTasks.length > 0
    ? new Map(derivedTasks.map((task) => [String(task.id), task]))
    : buildFallbackCronogramPlan(rows, laborCols, cellDays, colById, durationMode);

  const matrixHeaders = [
    'ETAPA',
    'TAREFA',
    'LOCAL',
    ...cols.map((col) => getCronogramColumnLabel(col, labelById)),
    'DURACAO (dias)',
    'INICIO',
    'FIM',
    'PREDECESSOR',
  ];
  const matrixRows = [matrixHeaders];

  const planHeaders = [
    'ETAPA',
    'TAREFA',
    'PREDECESSOR',
    'DURACAO (dias)',
    'INICIO',
    'FIM',
    'DIA_INICIO',
    'DIA_FIM',
  ];
  const planRows = [planHeaders];

  rows.forEach((row) => {
    const stageMeta = stageIndex.get(row.id);
    const stage = stageMeta?.stage ?? 1;
    const name = String(row?.name || 'Tarefa').trim() || 'Tarefa';
    const place = String(row?.place || '').toLowerCase() === 'escritorio' ? 'Escritorio' : 'Campo';
    const predecessorRaw = String(row?.predecessor || '').trim();
    const predecessorRow = rowById.get(predecessorRaw);
    const predecessor = predecessorRow ? formatTaskLabel(predecessorRow, stageIndex) : '';

    const valuesByCol = cols.map((col) => resolveCronogramCellValue(row.id, col, cellDays, colById));
    const planTask = planById.get(String(row.id));
    const duration = Number.isFinite(Number(planTask?.days))
      ? Number(planTask.days)
      : calcCronogramTaskDays(row.id, laborCols, cellDays, colById, durationMode);
    const startOffset = Number.isFinite(Number(planTask?.start)) ? Number(planTask.start) : 0;
    const endOffset = Number.isFinite(Number(planTask?.end))
      ? Number(planTask.end)
      : Math.max(startOffset + duration - 1, startOffset);
    const startDate = toIsoDate(addDays(baseDate, startOffset));
    const endDate = toIsoDate(addDays(baseDate, endOffset));

    matrixRows.push([
      stage,
      name,
      place,
      ...valuesByCol,
      duration,
      startDate,
      endDate,
      predecessor,
    ]);

    planRows.push([
      stage,
      formatTaskLabel(row, stageIndex),
      predecessor,
      duration,
      startDate,
      endDate,
      startOffset + 1,
      endOffset + 1,
    ]);
  });

  const matrixSheet = XLSX.utils.aoa_to_sheet(matrixRows);
  const planSheet = XLSX.utils.aoa_to_sheet(planRows);

  matrixSheet['!cols'] = [
    { wch: 8 },
    { wch: 40 },
    { wch: 12 },
    ...cols.map((col) => (col.kind === 'otherCost' ? { wch: 18 } : { wch: 14 })),
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 28 },
  ];

  planSheet['!cols'] = [
    { wch: 8 },
    { wch: 42 },
    { wch: 32 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, matrixSheet, 'Cronograma');
  XLSX.utils.book_append_sheet(workbook, planSheet, 'Planejamento');
  const baseName = sanitizeFilename(currentState.business?.title || currentState.title || 'cronograma') || 'cronograma';
  XLSX.writeFile(workbook, `${baseName}_cronograma.xlsx`);
}
