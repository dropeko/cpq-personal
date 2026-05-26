import { $ } from '../../utils/dom.js';

let elements = {};
let stateRef = null;
let lastRowCount = 0;

function formatCurrency(value) {
  if (!Number.isFinite(value)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return '0,00%';
  return new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function parseNumber(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return 0;
  const hasComma = value.includes(',');
  const hasDot = value.includes('.');
  let normalized = value;
  if (hasComma && hasDot) {
    normalized = value.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    normalized = value.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : 0;
}

function setInputValue(input, value, decimals = null) {
  if (!input || document.activeElement === input) return;
  if (typeof value === 'string') {
    input.value = value;
    return;
  }
  if (!Number.isFinite(value)) {
    input.value = value === 0 ? '0' : '';
    return;
  }
  if (decimals === null) {
    input.value = String(value);
    return;
  }
  input.value = Number(value).toFixed(decimals);
}

function createInputCell(fieldPath, step = '0.01', className = '') {
  const td = document.createElement('td');
  if (className) td.className = className;
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '0';
  input.step = step;
  input.dataset.field = fieldPath;
  td.appendChild(input);
  return td;
}

function createTextCell(fieldPath, className = '') {
  const td = document.createElement('td');
  const input = document.createElement('input');
  input.type = 'text';
  input.dataset.field = fieldPath;
  input.dataset.type = 'text';
  if (className) input.className = className;
  td.appendChild(input);
  return td;
}

function createComputedCell(fieldKey, className = '') {
  const td = document.createElement('td');
  td.className = ['qqp-cell', className].filter(Boolean).join(' ');
  td.dataset.computed = fieldKey;
  td.textContent = 'R$ 0,00';
  return td;
}

function createDividerCell(className = '') {
  const td = document.createElement('td');
  td.className = ['qqp-col-divider', className].filter(Boolean).join(' ');
  return td;
}

function createRowActionsCell() {
  const td = document.createElement('td');
  td.className = 'qqp-col-actions';
  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'btn xs ghost danger-hover qqp-row-remove';
  removeBtn.textContent = 'X';
  removeBtn.title = 'Excluir linha';
  removeBtn.setAttribute('aria-label', 'Excluir linha');

  td.appendChild(removeBtn);
  return td;
}

function buildRow() {
  const tr = document.createElement('tr');
  tr.appendChild(createRowActionsCell());
  tr.appendChild(createTextCell('description', 'qqp-input-desc'));
  tr.appendChild(createInputCell('labor.baseSalary', '0.01', 'qqp-col-labor'));
  tr.appendChild(createComputedCell('labor.hourly', 'qqp-col-labor'));
  tr.appendChild(createComputedCell('labor.daily', 'qqp-col-labor'));
  tr.appendChild(createInputCell('labor.chargesPct', '0.01', 'qqp-col-labor'));
  tr.appendChild(createComputedCell('labor.chargesValue', 'qqp-col-labor'));
  tr.appendChild(createDividerCell('qqp-divider-labor'));
  tr.appendChild(createComputedCell('labor.total', 'qqp-col-labor qqp-col-total'));
  tr.appendChild(createInputCell('logistics.lodging', '0.01', 'qqp-col-logistics'));
  tr.appendChild(createInputCell('logistics.vehicleRental', '0.01', 'qqp-col-logistics'));
  tr.appendChild(createInputCell('logistics.fuel', '0.01', 'qqp-col-logistics'));
  tr.appendChild(createInputCell('logistics.transfer', '0.01', 'qqp-col-logistics'));
  tr.appendChild(createInputCell('logistics.food', '0.01', 'qqp-col-logistics'));
  tr.appendChild(createDividerCell('qqp-divider-logistics'));
  tr.appendChild(createComputedCell('logistics.total', 'qqp-col-logistics qqp-col-total'));
  tr.appendChild(createInputCell('supplies.consumables', '0.01', 'qqp-col-other'));
  tr.appendChild(createInputCell('supplies.lifeInsurance', '0.01', 'qqp-col-other'));
  tr.appendChild(createInputCell('supplies.epi', '0.01', 'qqp-col-other'));
  tr.appendChild(createInputCell('supplies.aso', '0.01', 'qqp-col-other'));
  tr.appendChild(createInputCell('supplies.healthPlan', '0.01', 'qqp-col-other'));
  tr.appendChild(createDividerCell('qqp-divider-other'));
  tr.appendChild(createComputedCell('supplies.total', 'qqp-col-other qqp-col-total'));
  tr.appendChild(createComputedCell('costs.directIsq', 'qqp-col-final'));
  tr.appendChild(createComputedCell('costs.directThird', 'qqp-col-final'));
  tr.appendChild(createInputCell('bdi.isqPct', '0.01', 'qqp-col-final'));
  tr.appendChild(createInputCell('bdi.thirdPct', '0.01', 'qqp-col-final'));
  tr.appendChild(createComputedCell('costs.bdiIsqCost', 'qqp-col-final'));
  tr.appendChild(createComputedCell('costs.bdiThirdCost', 'qqp-col-final'));
  tr.appendChild(createDividerCell('qqp-divider-final'));
  tr.appendChild(createComputedCell('costs.finalPrice', 'qqp-col-final qqp-col-total'));
  tr.appendChild(createComputedCell('costs.marginPct', 'qqp-col-final qqp-col-total'));
  return tr;
}

function ensureRows(count) {
  if (!elements.rowsHost) return;
  if (count === lastRowCount) return;
  elements.rowsHost.innerHTML = '';
  for (let i = 0; i < count; i += 1) {
    const row = buildRow();
    row.dataset.rowIndex = String(i);
    elements.rowsHost.appendChild(row);
  }
  lastRowCount = count;
}

function updateRowIndices() {
  if (!elements.rowsHost) return;
  Array.from(elements.rowsHost.children).forEach((row, idx) => {
    row.dataset.rowIndex = String(idx);
  });
}

function render(currentState) {
  const version = currentState?.versions?.[currentState.selectedVersionIndex] || {};
  const rows = Array.isArray(version.rows) ? version.rows : [];
  const derivedRows = currentState?.derived?.rows || [];

  ensureRows(rows.length);
  updateRowIndices();

  Array.from(elements.rowsHost.children).forEach((rowEl, idx) => {
    const rowData = rows[idx] || {};
    const derived = derivedRows[idx] || {};

    const setComputed = (key, value, formatter = formatCurrency) => {
      const cell = rowEl.querySelector(`[data-computed="${key}"]`);
      if (cell) cell.textContent = formatter(value || 0);
    };

    setInputValue(rowEl.querySelector('[data-field="description"]'), rowData?.description || '', null);
    setInputValue(rowEl.querySelector('[data-field="labor.baseSalary"]'), Number(rowData?.labor?.baseSalary) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="labor.chargesPct"]'), Number(rowData?.labor?.chargesPct) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="logistics.lodging"]'), Number(rowData?.logistics?.lodging) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="logistics.vehicleRental"]'), Number(rowData?.logistics?.vehicleRental) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="logistics.fuel"]'), Number(rowData?.logistics?.fuel) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="logistics.transfer"]'), Number(rowData?.logistics?.transfer) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="logistics.food"]'), Number(rowData?.logistics?.food) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="supplies.consumables"]'), Number(rowData?.supplies?.consumables) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="supplies.lifeInsurance"]'), Number(rowData?.supplies?.lifeInsurance) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="supplies.epi"]'), Number(rowData?.supplies?.epi) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="supplies.aso"]'), Number(rowData?.supplies?.aso) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="supplies.healthPlan"]'), Number(rowData?.supplies?.healthPlan) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="bdi.isqPct"]'), Number(rowData?.bdi?.isqPct) || 0, 2);
    setInputValue(rowEl.querySelector('[data-field="bdi.thirdPct"]'), Number(rowData?.bdi?.thirdPct) || 0, 2);

    setComputed('labor.hourly', derived?.labor?.hourly);
    setComputed('labor.daily', derived?.labor?.daily);
    setComputed('labor.chargesValue', derived?.labor?.chargesValue);
    setComputed('labor.total', derived?.labor?.total);
    setComputed('costs.finalPrice', derived?.costs?.finalPrice);
    setComputed('costs.marginPct', derived?.costs?.marginPct, formatPercent);
    setComputed('logistics.total', derived?.logistics?.total);
    setComputed('supplies.total', derived?.supplies?.total);
    setComputed('costs.directIsq', derived?.costs?.directIsq);
    setComputed('costs.directThird', derived?.costs?.directThird);
    setComputed('costs.bdiIsqCost', derived?.costs?.bdiIsqCost);
    setComputed('costs.bdiThirdCost', derived?.costs?.bdiThirdCost);
  });

  renderAddRow();
}

function handleInput(event) {
  const target = event.target;
  if (!target || !target.dataset.field) return;
  const rowEl = target.closest('tr');
  if (!rowEl) return;
  const rowIndex = Number(rowEl.dataset.rowIndex || 0);
  const path = target.dataset.field.split('.');
  const value = target.dataset.type === 'text' ? target.value : parseNumber(target.value);
  stateRef.updateRowField({ rowIndex, path, value });
}

function handleRowAction(event) {
  const target = event.target;
  if (!target) return;
  if (target.classList.contains('qqp-row-add-btn')) {
    const rowCount = elements.rowsHost?.querySelectorAll('tr[data-row-index]')?.length || 0;
    stateRef.addRowAfter(Math.max(0, rowCount - 1));
    return;
  }
  const rowEl = target.closest('tr');
  if (!rowEl) return;
  const rowIndex = Number(rowEl.dataset.rowIndex || 0);
  if (target.classList.contains('qqp-row-remove')) {
    stateRef.removeRowAt(rowIndex);
  }
}

function renderAddRow() {
  if (!elements.rowsHost) return;
  elements.rowsHost.querySelectorAll('tr[data-row-add="true"]').forEach(tr => tr.remove());
  const colCount = elements.table?.querySelectorAll('thead th').length || 1;
  const tr = document.createElement('tr');
  tr.dataset.rowAdd = 'true';
  tr.className = 'qqp-row-add';
  const tdSpacer = document.createElement('td');
  tdSpacer.colSpan = 1;
  tdSpacer.innerHTML = '&nbsp;';
  tr.appendChild(tdSpacer);

  const td = document.createElement('td');
  td.colSpan = 1;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn sm ghost qqp-row-add-btn';
  btn.textContent = '+';
  btn.title = 'Adicionar linha';
  btn.setAttribute('aria-label', 'Adicionar linha');
  td.appendChild(btn);
  tr.appendChild(td);

  const tdFill = document.createElement('td');
  tdFill.colSpan = Math.max(0, colCount - 2);
  tdFill.innerHTML = '&nbsp;';
  tr.appendChild(tdFill);
  elements.rowsHost.appendChild(tr);
}

const sectionClassMap = {
  labor: 'qqp-collapse-labor',
  logistics: 'qqp-collapse-logistics',
  other: 'qqp-collapse-other',
  final: 'qqp-collapse-final',
};

function setSectionCollapsed(section, collapsed) {
  if (!elements.table) return;
  const className = sectionClassMap[section];
  if (!className) return;
  elements.table.classList.toggle(className, collapsed);

  const btn = elements.table.querySelector(`.qqp-collapse-btn[data-section="${section}"]`);
  if (!btn) return;
  const label = btn.dataset.label || 'seção';
  btn.textContent = collapsed ? '+' : '-';
  btn.setAttribute('aria-expanded', String(!collapsed));
  btn.setAttribute('title', collapsed ? `Mostrar detalhes de ${label}` : `Ocultar detalhes de ${label}`);
}

function handleCollapseClick(event) {
  const btn = event.target.closest('.qqp-collapse-btn');
  if (!btn || !elements.table || !elements.table.contains(btn)) return;
  const section = btn.dataset.section;
  if (!section) return;
  const className = sectionClassMap[section];
  const isCollapsed = elements.table.classList.contains(className);
  setSectionCollapsed(section, !isCollapsed);
}

export const QqpSimplificadaView = {
  initialize(state) {
    stateRef = state;
    elements = {
      rowsHost: $('#qqpRows'),
      table: $('#qqpTable'),
    };

    elements.rowsHost?.addEventListener('input', handleInput);
    elements.rowsHost?.addEventListener('click', handleRowAction);
    elements.table?.addEventListener('click', handleCollapseClick);

    state.subscribe(render);
    render(state.getState());
    Object.keys(sectionClassMap).forEach(section => setSectionCollapsed(section, false));
  }
};
