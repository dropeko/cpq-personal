import { documentService } from '../../services/documentService.js';
import { businessService } from '../../services/businessService.js';
import { normalizeVersion, hydrateHistogramVersionsForCalc } from '../../utils/misc.js';
import { runCalculations as runHistogramCalculations } from '../../state/histogram/calculator.js';
import { runCalculations as runCronogramCalculations } from '../../state/cronogram/calculator.js';
import { getInitialState as getCronogramInitialState } from '../../state/cronogram/schema.js';
import { state as businessState } from '../../state/business/index.js';
import {
  ACCOUNT_CATALOG,
  computeAccountTotalsForVersion,
  mergeAccountTotals,
  resolveAccountLabel,
} from '../../utils/accountControl.js';

const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MAX_MONTHS = 60;

const ACCOUNT_CODES = (() => {
  const set = new Set();
  const list = [];
  ACCOUNT_CATALOG.forEach(({ code }) => {
    if (!set.has(code)) {
      set.add(code);
      list.push(code);
    }
  });
  return list;
})();

let elements = {};
let state = {
  businessId: null,
  business: null,
  documents: [],
  totals: new Map(),
  values: {},
  startMonth: null,
  duration: null,
  manual: false,
  loading: false,
  saveTimer: null,
  documentCache: new Map(),
  onMatrixChange: null,
};

function formatCurrency(value) {
  const amount = Number(value) || 0;
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
}

function formatNumber(value) {
  const amount = Number(value) || 0;
  if (!Number.isFinite(amount) || amount === 0) return '';
  return amount.toFixed(2);
}

function computeGrandTotalByRows() {
  let total = 0;
  state.totals.forEach((value) => {
    total += Number(value) || 0;
  });
  return roundMoney(total);
}

function computeFilledGrandTotal() {
  let total = 0;
  ACCOUNT_CODES.forEach((code) => {
    const values = Array.isArray(state.values[code]) ? state.values[code] : [];
    for (let i = 0; i < MAX_MONTHS; i += 1) {
      total += Number(values[i]) || 0;
    }
  });
  return roundMoney(total);
}

function computeRowFilledTotal(code) {
  const values = Array.isArray(state.values[code]) ? state.values[code] : [];
  let total = 0;
  for (let i = 0; i < MAX_MONTHS; i += 1) {
    total += Number(values[i]) || 0;
  }
  return roundMoney(total);
}

function updateFooterTotal() {
  if (elements.footerTotal) {
    elements.footerTotal.textContent = formatCurrency(computeGrandTotalByRows());
  }
  if (elements.footerFilledTotal) {
    elements.footerFilledTotal.textContent = formatCurrency(computeFilledGrandTotal());
  }
}

function updateManualRowTotal(code, row) {
  if (!state.manual || !row) return;
  const filledEl = row.querySelector('.account-matrix-total-manual');
  if (!filledEl) return;
  const totalValue = Number(state.totals.get(code)) || 0;
  const filledTotal = computeRowFilledTotal(code);
  const diff = roundMoney(filledTotal - totalValue);
  const hasDiff = Math.abs(diff) >= 0.01;
  filledEl.classList.remove('is-match', 'is-diff');
  filledEl.classList.add(hasDiff ? 'is-diff' : 'is-match');
  filledEl.textContent = `Preenchido: ${formatCurrency(filledTotal)}`;
  filledEl.title = hasDiff ? `Diferenca: ${formatCurrency(diff)}` : '';
}

function parseNumber(value) {
  const normalized = String(value || '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function scaleTotals(totals, multiplier) {
  const factor = Number(multiplier) || 1;
  if (factor === 1) return totals;
  const scaled = new Map();
  totals.forEach((value, code) => {
    scaled.set(code, roundMoney((Number(value) || 0) * factor));
  });
  return scaled;
}

function sanitizeFilename(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

function normalizeMonth(value) {
  const month = Number(value);
  if (!Number.isFinite(month) || month < 1 || month > 12) return null;
  return month;
}

function normalizeDuration(value) {
  const duration = Number(value);
  if (!Number.isFinite(duration) || duration < 1) return null;
  return Math.min(duration, MAX_MONTHS);
}

function buildEmptyValues() {
  const values = {};
  ACCOUNT_CODES.forEach((code) => {
    values[code] = Array.from({ length: MAX_MONTHS }, () => 0);
  });
  return values;
}

function getActiveCount(duration) {
  const count = Number(duration) || 0;
  if (!count) return 0;
  return Math.min(count, MAX_MONTHS);
}

function resolveStartYear() {
  const baseDate = state.business?.date || state.business?.createdAt;
  const parsed = baseDate ? new Date(baseDate) : null;
  const year = parsed && !Number.isNaN(parsed.getTime()) ? parsed.getFullYear() : new Date().getFullYear();
  return year;
}

function buildMonthLabel(startMonth, startYear, offset) {
  if (!startMonth) return `M${offset + 1}`;
  const offsetFromStart = (startMonth - 1) + offset;
  const monthIndex = offsetFromStart % 12;
  const year = startYear + Math.floor(offsetFromStart / 12);
  const shortYear = String(year).slice(-2);
  return `${MONTH_LABELS[monthIndex]}/${shortYear}`;
}

function setLoading(isLoading) {
  state.loading = isLoading;
  if (elements.loading) elements.loading.hidden = !isLoading;
  if (elements.autoFillBtn) elements.autoFillBtn.disabled = isLoading;
}

function applyMatrixData(matrix) {
  const values = buildEmptyValues();
  const savedValues = matrix?.values || {};
  ACCOUNT_CODES.forEach((code) => {
    const saved = Array.isArray(savedValues[code]) ? savedValues[code] : [];
    values[code] = Array.from({ length: MAX_MONTHS }, (_, idx) => roundMoney(Number(saved[idx]) || 0));
  });
  state.values = values;
  state.startMonth = normalizeMonth(matrix?.startMonth ?? '');
  state.duration = normalizeDuration(matrix?.duration ?? '');
  state.manual = Boolean(matrix?.manual);
}

function syncControls() {
  if (elements.startMonth) {
    elements.startMonth.value = state.startMonth ? String(state.startMonth) : '';
  }
  if (elements.duration) {
    elements.duration.value = state.duration ? String(state.duration) : '';
  }
  if (elements.manualToggle) {
    elements.manualToggle.checked = state.manual;
  }
}

function buildPayload() {
  return {
    startMonth: state.startMonth,
    duration: state.duration,
    manual: state.manual,
    values: state.values,
  };
}

function computeMonthTotals(valuesByCode = state.values) {
  const totals = Array.from({ length: MAX_MONTHS }, () => 0);
  ACCOUNT_CODES.forEach((code) => {
    const values = Array.isArray(valuesByCode[code]) ? valuesByCode[code] : [];
    for (let index = 0; index < MAX_MONTHS; index += 1) {
      totals[index] = roundMoney(totals[index] + (Number(values[index]) || 0));
    }
  });
  return totals;
}

function buildMatrixSnapshot() {
  const values = {};
  ACCOUNT_CODES.forEach((code) => {
    const source = Array.isArray(state.values[code]) ? state.values[code] : [];
    values[code] = Array.from({ length: MAX_MONTHS }, (_, index) => roundMoney(Number(source[index]) || 0));
  });
  return {
    startMonth: state.startMonth,
    duration: state.duration,
    manual: state.manual,
    values,
    monthTotals: computeMonthTotals(values),
  };
}

function emitMatrixChange() {
  if (typeof state.onMatrixChange !== 'function') return;
  try {
    state.onMatrixChange(buildMatrixSnapshot());
  } catch (error) {
    console.error('[account-matrix] Falha ao propagar alteracao da matriz', error);
  }
}

function renderMonthTotalRow(activeCount) {
  if (!elements.monthTotalRow) return;
  const totals = computeMonthTotals();
  elements.monthTotalRow.innerHTML = '';

  const labelCell = document.createElement('th');
  labelCell.textContent = 'Total do mes';
  elements.monthTotalRow.appendChild(labelCell);

  for (let index = 0; index < MAX_MONTHS; index += 1) {
    const cell = document.createElement('td');
    if (index < activeCount) cell.classList.add('is-active');
    cell.textContent = formatCurrency(totals[index] || 0);
    elements.monthTotalRow.appendChild(cell);
  }
}

function syncForecastSettings() {
  businessState.updateForecastSettings({
    startMonth: state.startMonth,
    duration: state.duration,
    manual: state.manual,
  });
}

function persistForecastNow() {
  if (!state.businessId) return Promise.resolve();
  const payload = buildPayload();
  return businessService.updateBusiness(state.businessId, { accountControlMatrix: payload })
    .then(() => {
      if (state.business) {
        state.business.others = state.business.others || {};
        state.business.others.accountControlMatrix = payload;
      }
    })
    .catch((error) => {
      console.error('[account-matrix] Falha ao salvar matriz', error);
      throw error;
    });
}

function queueSave() {
  if (!state.businessId) return;
  if (state.saveTimer) clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    persistForecastNow().catch(() => {});
  }, 600);
}

function handleCellInput(event) {
  const input = event.target;
  const code = input.dataset.code;
  const monthIndex = Number(input.dataset.month);
  if (!code || Number.isNaN(monthIndex)) return;
  if (!state.values[code]) state.values[code] = Array.from({ length: MAX_MONTHS }, () => 0);
  const nextValue = roundMoney(parseNumber(input.value));
  state.values[code][monthIndex] = nextValue;
  businessState.updateForecastCell({ code, monthIndex, value: nextValue });
  updateFooterTotal();
  renderMonthTotalRow(getActiveCount(state.duration));
  queueSave();
  emitMatrixChange();
}

function handleCellBlur(event) {
  const input = event.target;
  const code = input.dataset.code;
  const monthIndex = Number(input.dataset.month);
  if (!code || Number.isNaN(monthIndex)) return;
  if (!state.values[code]) state.values[code] = Array.from({ length: MAX_MONTHS }, () => 0);

  const nextValue = roundMoney(parseNumber(input.value));
  state.values[code][monthIndex] = nextValue;
  businessState.updateForecastCell({ code, monthIndex, value: nextValue });
  input.value = formatNumber(nextValue);

  updateManualRowTotal(code, input.closest('tr'));
  updateFooterTotal();
  renderMonthTotalRow(getActiveCount(state.duration));
  queueSave();
  emitMatrixChange();
}

function renderTable() {
  if (!elements.body) return;
  const activeCount = getActiveCount(state.duration);
  const startYear = resolveStartYear();
  const headerRow = elements.headerRow;
  if (headerRow) {
    headerRow.innerHTML = '';
    const baseTh = document.createElement('th');
    baseTh.textContent = 'Conta controle';
    headerRow.appendChild(baseTh);
    for (let i = 0; i < MAX_MONTHS; i += 1) {
      const th = document.createElement('th');
      th.dataset.month = String(i);
      th.textContent = buildMonthLabel(state.startMonth, startYear, i);
      if (i < activeCount) th.classList.add('is-active');
      headerRow.appendChild(th);
    }
  }

  const fragment = document.createDocumentFragment();
  ACCOUNT_CODES.forEach((code) => {
    const info = resolveAccountLabel(code);
    const totalValue = Number(state.totals.get(code)) || 0;

    const row = document.createElement('tr');
    const labelCell = document.createElement('td');
    labelCell.className = 'account-matrix-label';

    const nameWrap = document.createElement('div');
    nameWrap.className = 'account-matrix-name';
    const nameEl = document.createElement('span');
    nameEl.textContent = info.label || code;
    if (info.title && info.title !== info.label) {
      nameEl.title = info.title;
    }
    const codeEl = document.createElement('span');
    codeEl.className = 'account-matrix-code';
    codeEl.textContent = code;
    nameWrap.appendChild(nameEl);
    nameWrap.appendChild(codeEl);

    const totalEl = document.createElement('span');
    totalEl.className = 'account-matrix-total';
    totalEl.textContent = formatCurrency(totalValue);

    labelCell.appendChild(nameWrap);
    labelCell.appendChild(totalEl);

    if (state.manual) {
      const filledEl = document.createElement('span');
      filledEl.className = 'account-matrix-total-manual';
      labelCell.appendChild(filledEl);
    }

    row.appendChild(labelCell);
    if (state.manual) {
      updateManualRowTotal(code, row);
    }

    for (let i = 0; i < MAX_MONTHS; i += 1) {
      const isActive = i < activeCount;
      const td = document.createElement('td');
      if (isActive) td.classList.add('is-active');
      const input = document.createElement('input');
      input.type = 'number';
      input.step = '0.01';
      input.min = '0';
      input.inputMode = 'decimal';
      input.value = formatNumber(state.values[code]?.[i]);
      input.disabled = !(state.manual && isActive);
      input.dataset.code = code;
      input.dataset.month = String(i);
      input.addEventListener('input', handleCellInput);
      input.addEventListener('blur', handleCellBlur);
      td.appendChild(input);
      row.appendChild(td);
    }

    fragment.appendChild(row);
  });

  elements.body.innerHTML = '';
  elements.body.appendChild(fragment);
  renderMonthTotalRow(activeCount);
  updateFooterTotal();
}

function resolveConsolidatedId(consolidated, versions) {
  if (typeof consolidated === 'string') return consolidated;
  if (consolidated && typeof consolidated === 'object' && consolidated._id) return consolidated._id;
  if (consolidated === true && versions.length) return versions[versions.length - 1]._id;
  return null;
}

function resolveSelectedVersionIndex(consolidated, versions) {
  const consolidatedId = resolveConsolidatedId(consolidated, versions);
  if (consolidatedId) {
    const idx = versions.findIndex(version => String(version._id) === String(consolidatedId));
    if (idx >= 0) return idx;
  }
  return Math.max(versions.length - 1, 0);
}

function buildSafeVersions(type, versions, hasCalcData) {
  const list = Array.isArray(versions) ? versions : [];
  if (type === 'histogram') {
    if (list.length) return hasCalcData ? list : list.map(normalizeVersion);
    return [normalizeVersion()];
  }
  if (type === 'cronogram') {
    if (list.length) return list;
    return [getCronogramInitialState().versions[0]];
  }
  return list;
}

function computeDerivedTotals(type, versions, selectedVersionIndex) {
  if (!Array.isArray(versions) || versions.length === 0) return null;
  const payload = { versions, selectedVersionIndex };
  if (type === 'histogram') return runHistogramCalculations(payload);
  if (type === 'cronogram') return runCronogramCalculations(payload);
  return null;
}

async function ensureDocumentData(doc) {
  if (!doc?._id) return doc;
  if (state.documentCache.has(doc._id)) return state.documentCache.get(doc._id);

  const versions = Array.isArray(doc.versions) ? doc.versions : [];
  const hasCalcData = versions.some(version => Boolean(version?.grid || version?.costs || version?.pricing));
  if (hasCalcData) {
    state.documentCache.set(doc._id, doc);
    return doc;
  }

  try {
    const detailed = await documentService.getById(doc._id);
    const resolved = detailed || doc;
    state.documentCache.set(doc._id, resolved);
    return resolved;
  } catch (error) {
    console.error('[account-matrix] Falha ao buscar documento', doc._id, error);
    state.documentCache.set(doc._id, doc);
    return doc;
  }
}

async function loadTotals() {
  if (state.loading) return;
  setLoading(true);
  try {
    const docs = Array.isArray(state.documents) ? state.documents : [];
    const resolvedDocs = await Promise.all(docs.map(ensureDocumentData));
    let totals = new Map();

    for (const doc of resolvedDocs) {
      if (!doc || (doc.type !== 'histogram' && doc.type !== 'cronogram')) continue;
      const versions = Array.isArray(doc.versions) ? doc.versions : [];
      const hasCalcData = versions.some(version => Boolean(version?.grid || version?.costs || version?.pricing));
      const safeVersions = buildSafeVersions(doc.type, versions, hasCalcData);
      if (!safeVersions.length) continue;
      const rawIndex = resolveSelectedVersionIndex(doc.consolidated, versions);
      const selectedIndex = Math.min(Math.max(rawIndex, 0), safeVersions.length - 1);
      const preparedVersions = doc.type === 'histogram'
        ? hydrateHistogramVersionsForCalc(safeVersions)
        : safeVersions;
      const derived = computeDerivedTotals(doc.type, preparedVersions, selectedIndex);
      if (!derived) continue;
      const totalsForDoc = computeAccountTotalsForVersion({
        type: doc.type,
        version: preparedVersions[selectedIndex],
        derived,
      });
      const pricingMode = derived?.pricingMode || 'fixed';
      const pricingDays = Number(derived?.pricingDays) || 1;
      const multiplier = pricingMode === 'daily' ? pricingDays : 1;
      const scaledTotals = scaleTotals(totalsForDoc, multiplier);
      totals = mergeAccountTotals(totals, scaledTotals);
    }

    state.totals = totals;
  } catch (error) {
    console.error('[account-matrix] Falha ao agregar contas controle', error);
  } finally {
    setLoading(false);
    renderTable();
  }
}

function handleAutoFill() {
  const activeCount = getActiveCount(state.duration);
  if (!activeCount) {
    alert('Defina a duracao do contrato.');
    return;
  }

  ACCOUNT_CODES.forEach((code) => {
    const totalValue = Number(state.totals.get(code)) || 0;
    const perMonth = totalValue / activeCount;
    let remaining = roundMoney(totalValue);
    const rowValues = state.values[code]
      ? [...state.values[code]]
      : Array.from({ length: MAX_MONTHS }, () => 0);

    for (let i = 0; i < MAX_MONTHS; i += 1) {
      if (i >= activeCount) rowValues[i] = 0;
    }

    for (let i = 0; i < activeCount; i += 1) {
      const isLast = i === activeCount - 1;
      const value = isLast ? remaining : roundMoney(perMonth);
      rowValues[i] = value;
      if (!isLast) remaining = roundMoney(remaining - value);
    }

    state.values[code] = rowValues;
  });

  businessState.updateForecastValues(state.values);
  queueSave();
  renderTable();
  emitMatrixChange();
}

function exportToExcel() {
  if (!window.XLSX) {
    alert('Biblioteca XLSX nao carregada.');
    return;
  }

  const startYear = resolveStartYear();
  const header = ['Conta controle', 'Codigo', 'Total'];
  for (let i = 0; i < MAX_MONTHS; i += 1) {
    header.push(buildMonthLabel(state.startMonth, startYear, i));
  }

  const rows = [header];
  ACCOUNT_CODES.forEach((code) => {
    const info = resolveAccountLabel(code);
    const totalValue = Number(state.totals.get(code)) || 0;
    const values = state.values[code] || [];
    const row = [info.label || code, code, totalValue];
    for (let i = 0; i < MAX_MONTHS; i += 1) {
      row.push(Number(values[i]) || 0);
    }
    rows.push(row);
  });

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const range = XLSX.utils.decode_range(worksheet['!ref']);
  for (let r = 1; r <= range.e.r; r += 1) {
    for (let c = 2; c <= range.e.c; c += 1) {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      const cell = worksheet[cellRef];
      if (cell && typeof cell.v === 'number') {
        cell.z = '"R$" #,##0.00';
      }
    }
  }

  worksheet['!cols'] = [
    { wch: 46 },
    { wch: 20 },
    { wch: 18 },
    ...Array.from({ length: MAX_MONTHS }, () => ({ wch: 14 })),
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Contas controle');
  const baseName = sanitizeFilename(state.business?.title || 'negocio') || 'negocio';
  XLSX.writeFile(workbook, `contas_controle_${baseName}.xlsx`);
}

function exportToPdf() {
  const startYear = resolveStartYear();
  const headerCells = ['Conta controle', 'Codigo', 'Total'];
  for (let i = 0; i < MAX_MONTHS; i += 1) {
    headerCells.push(buildMonthLabel(state.startMonth, startYear, i));
  }

  const rowsHtml = ACCOUNT_CODES.map((code) => {
    const info = resolveAccountLabel(code);
    const totalValue = Number(state.totals.get(code)) || 0;
    const values = state.values[code] || [];
    const cells = [
      info.label || code,
      code,
      formatCurrency(totalValue),
      ...Array.from({ length: MAX_MONTHS }, (_, idx) => formatCurrency(values[idx] || 0)),
    ];
    return `<tr>${cells.map(cell => `<td>${cell}</td>`).join('')}</tr>`;
  }).join('');

  const html = `<!doctype html>
<html lang="pt-br">
  <head>
    <meta charset="utf-8" />
    <title>Contas controle</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 16px; }
      h1 { font-size: 18px; margin: 0 0 12px; }
      table { border-collapse: collapse; width: 100%; font-size: 10px; }
      th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: right; }
      th:first-child, td:first-child { text-align: left; }
      th { background: #f8fafc; }
    </style>
  </head>
  <body>
    <h1>Previsao de custos por conta controle</h1>
    <table>
      <thead>
        <tr>${headerCells.map(cell => `<th>${cell}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  </body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) {
    alert('Nao foi possivel abrir a janela de impressao.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

function handleSaveState() {
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
    state.saveTimer = null;
  }
  persistForecastNow()
    .then(() => {
      alert('State salvo com sucesso.');
    })
    .catch(() => {
      alert('Erro ao salvar state.');
    });
}

function openModal() {
  if (!elements.modal) return;
  elements.modal.hidden = false;
  elements.openBtn?.setAttribute('aria-expanded', 'true');
  renderTable();
  loadTotals();
}

function closeModal() {
  if (!elements.modal) return;
  elements.modal.hidden = true;
  elements.openBtn?.setAttribute('aria-expanded', 'false');
}

export const AccountControlMatrixView = {
  initialize({ businessId, business, documents, onMatrixChange }) {
    elements = {
      openBtn: document.getElementById('openAccountMatrixBtn'),
      modal: document.getElementById('accountMatrixModal'),
      closeBtn: document.getElementById('accountMatrixClose'),
      closeFooterBtn: document.getElementById('accountMatrixCloseFooter'),
      startMonth: document.getElementById('accountMatrixStartMonth'),
      duration: document.getElementById('accountMatrixDuration'),
      manualToggle: document.getElementById('accountMatrixManualToggle'),
      autoFillBtn: document.getElementById('accountMatrixAutoFill'),
      exportBtn: document.getElementById('accountMatrixExport'),
      exportPdfBtn: document.getElementById('accountMatrixExportPdf'),
      saveStateBtn: document.getElementById('accountMatrixSaveState'),
      loading: document.getElementById('accountMatrixLoading'),
      headerRow: document.getElementById('accountMatrixHeaderRow'),
      body: document.getElementById('accountMatrixBody'),
      monthTotalRow: document.getElementById('accountMatrixMonthTotalRow'),
      footerTotal: document.getElementById('accountMatrixGrandTotal'),
      footerFilledTotal: document.getElementById('accountMatrixFilledTotal'),
    };

    if (!elements.modal || !elements.openBtn) return;

    state.businessId = businessId;
    state.business = business || null;
    state.documents = Array.isArray(documents) ? documents : [];
    state.onMatrixChange = typeof onMatrixChange === 'function' ? onMatrixChange : null;
    state.values = buildEmptyValues();
    applyMatrixData(business?.others?.accountControlMatrix);
    businessState.loadBusinessForecast({
      businessId,
      title: business?.title || '',
      client: business?.client || '',
      date: business?.date || '',
      forecast: buildPayload(),
    });
    syncControls();
    renderTable();
    emitMatrixChange();

    elements.openBtn.addEventListener('click', openModal);
    elements.closeBtn?.addEventListener('click', closeModal);
    elements.closeFooterBtn?.addEventListener('click', closeModal);
    elements.modal.addEventListener('click', (event) => {
      if (event.target === elements.modal) closeModal();
    });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !elements.modal.hidden) closeModal();
    });

    elements.startMonth?.addEventListener('change', () => {
      state.startMonth = normalizeMonth(elements.startMonth.value);
      syncForecastSettings();
      renderTable();
      queueSave();
      emitMatrixChange();
    });

    elements.duration?.addEventListener('input', () => {
      const normalized = normalizeDuration(elements.duration.value);
      state.duration = normalized;
      if (normalized && Number(elements.duration.value) !== normalized) {
        elements.duration.value = String(normalized);
      }
      syncForecastSettings();
      renderTable();
      queueSave();
      emitMatrixChange();
    });

    elements.manualToggle?.addEventListener('change', () => {
      state.manual = Boolean(elements.manualToggle.checked);
      syncForecastSettings();
      renderTable();
      queueSave();
      emitMatrixChange();
    });

    elements.autoFillBtn?.addEventListener('click', handleAutoFill);
    elements.exportBtn?.addEventListener('click', exportToExcel);
    elements.exportPdfBtn?.addEventListener('click', exportToPdf);
    elements.saveStateBtn?.addEventListener('click', handleSaveState);
  },
};
