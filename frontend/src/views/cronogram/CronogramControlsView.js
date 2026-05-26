import { $, $$ } from '../../utils/dom.js';
import { state as cronogramState } from '../../state/cronogram/index.js';
import { LogisticsModalView } from '../histogram/LogisticsModalView.js';
import { FunctionSearchModalView } from '../histogram/FunctionSearchModalView.js';
import { RowSettingsModalView } from '../histogram/RowSettingsModalView.js';
import { TaskModalView } from './TaskModalView.js';
import { exportToJson } from '../../utils/jsonExporter.js';
import { exportToCSV } from '../../utils/csvExporter.js';
import { exportCronogramXlsx } from '../../utils/xlsxExporter.js';
import { importJson } from '../../utils/jsonImporter.js';
import { buildRoleLabelMap } from '../../utils/roleLabels.js';
import { buildStageIndex, formatTaskLabel, normalizeStage } from '../../utils/cronogramTasks.js';

const elements = {
  clearColsBtn: () => $('#clearCols'),
  clearTasksBtn: () => $('#clearTasks'),
  hoursPerDayInput: () => $('#hoursPerDay'),
  genPriceBtn: () => $('#genPrice'),
  exportCronogramaBtn: () => $('#exportCronograma'),
  importCronogramaFile: () => $('#importCronogramaFile'),
  exportCSVBtn: () => $('#exportCSV'),
  exportXLSXBtn: () => $('#exportXLSX'),
  schedHdr0: () => $('#schedHdr0'),
  schedHdr1: () => $('#schedHdr1'),
  schedBody: () => $('#schedBody'),
  taskColWidthInput: () => $('#taskColWidth'),
  schedGrid: () => $('#schedGrid'),
};

let lastKeys = { cols: '', rows: '' };
let didRender = false;
let viewState = cronogramState;
const TASK_COL_WIDTH_MIN = 220;
const TASK_COL_WIDTH_MAX = 900;
const TASK_COL_WIDTH_DEFAULT = 420;

function money(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function clampTaskColWidth(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return TASK_COL_WIDTH_DEFAULT;
  return Math.round(Math.max(TASK_COL_WIDTH_MIN, Math.min(TASK_COL_WIDTH_MAX, num)));
}

function applyTaskColWidth(value) {
  const width = clampTaskColWidth(value);
  const grid = elements.schedGrid();
  if (grid) grid.style.setProperty('--task-col-width', `${width}px`);
  const input = elements.taskColWidthInput();
  if (input && document.activeElement !== input) {
    input.value = String(width);
  }
}

function ensureTaskColWidthControl() {
  if (elements.taskColWidthInput()) return;
  const hoursInput = elements.hoursPerDayInput();
  const container = hoursInput?.parentElement;
  if (!container) return;

  const label = document.createElement('label');
  label.className = 'muted';
  label.textContent = 'Largura da coluna tarefa (px)';

  const input = document.createElement('input');
  input.id = 'taskColWidth';
  input.type = 'number';
  input.min = String(TASK_COL_WIDTH_MIN);
  input.max = String(TASK_COL_WIDTH_MAX);
  input.step = '10';
  input.value = String(TASK_COL_WIDTH_DEFAULT);

  container.appendChild(label);
  container.appendChild(input);
}

function getColLabel(col, labelById) {
  if (!col) return '';
  if (col.kind === 'otherCost') {
    return col.label || col.itemName || col.role || 'Outro custo';
  }
  return labelById.get(col.id) || col.role || 'Funcao';
}

function openAddColumnModal() {
  FunctionSearchModalView.open({
    mode: 'cols',
    allowOtherCosts: true,
    onSelect: (funcName) => {
      const currentState = viewState.getState();
      const version = currentState.versions[currentState.selectedVersionIndex];
      const roles = (version.grid?.cols || []).filter(col => col?.kind !== 'otherCost').map(col => col.role);
      viewState.setColumns([...roles, funcName]);
    },
  });
}

function openEditOtherCost(colId) {
  const currentState = viewState.getState();
  const version = currentState.versions[currentState.selectedVersionIndex];
  const col = (version.grid?.cols || []).find(item => item.id === colId && item.kind === 'otherCost');
  if (!col) return;
  FunctionSearchModalView.open({
    mode: 'cols',
    allowOtherCosts: true,
    activeTab: 'other',
    otherCostEdit: {
      colId: col.id,
      category: col.category,
      itemId: col.itemId,
      itemName: col.label,
      unitPrice: col.unitPrice,
      linkToColId: col.linkToColId,
      multiplier: col.multiplier,
    },
  });
}

function openAddTaskModal() {
  TaskModalView.open();
}

function updateHeaderLogBadges(currentState) {
  const version = currentState.versions[currentState.selectedVersionIndex];
  const cols = (version.grid?.cols || []).filter(col => col?.kind !== 'otherCost');
  const logItems = currentState.derived?.logisticsBreakdown || [];
  const logByCol = new Map(logItems.map(item => [item.colId, item.sub]));

  cols.forEach(col => {
    const target = document.getElementById(`log-sum-col-${col.id}`);
    if (!target) return;
    target.textContent = money(logByCol.get(col.id) || 0);
  });
}

function rebuildHeaders(currentState) {
  const hdr0 = elements.schedHdr0();
  const hdr1 = elements.schedHdr1();
  if (!hdr0 || !hdr1) return;

  hdr0.querySelectorAll('th[data-col-id], th[data-col-add]').forEach(th => th.remove());
  hdr1.querySelectorAll('th[data-col-id], th[data-col-add]').forEach(th => th.remove());

  const version = currentState.versions[currentState.selectedVersionIndex];
  const cols = version.grid?.cols || [];
  const colById = new Map(cols.map(col => [col.id, col]));
  const labelById = buildRoleLabelMap(cols);

  cols.forEach((col) => {
    const isOtherCost = col.kind === 'otherCost';
    const linkedCol = col.linkToColId ? colById.get(col.linkToColId) : null;
    const multiplier = Number.isFinite(Number(col.multiplier)) ? Number(col.multiplier) : 1;
    const th0 = document.createElement('th');
    th0.dataset.colId = col.id;
    th0.className = `col-day${isOtherCost ? ' col-other-cost' : ''}`;
    if (isOtherCost) {
      const label = getColLabel(col, labelById);
      const linkLabel = linkedCol ? getColLabel(linkedCol, labelById) : 'funcao';
      const linkText = linkedCol ? `x ${multiplier} de ${linkLabel || 'funcao'}` : 'Outros custos';
      th0.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:4px;align-items:center;justify-content:center">
          <div style="display:flex;gap:6px;align-items:center;justify-content:center">
            <span>${label}</span>
            <button class="btn sm ghost" data-col-edit="${col.id}" type="button" title="Editar coluna">Editar</button>
            <button class="btn sm ghost danger-hover" data-col-remove="${col.id}" type="button" title="Remover coluna">X</button>
          </div>
          <span class="muted" style="font-size:11px">${linkText}</span>
        </div>`;
    } else {
      const label = getColLabel(col, labelById);
      th0.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:6px;align-items:center;justify-content:center">
          <div style="display:flex;gap:6px;align-items:center;justify-content:center">
            <span>${label}</span>
            <select data-col-regime="${col.id}" style="width:auto">
              <option value="CLT"${col.regime === 'CLT' ? ' selected' : ''}>CLT</option>
              <option value="PJ"${col.regime === 'PJ' ? ' selected' : ''}>PJ</option>
            </select>
            <button class="btn sm ghost" data-col-settings="${col.id}" type="button" title="Configurações da função">⚙</button>
            <button class="btn sm ghost danger-hover" data-col-remove="${col.id}" type="button" title="Remover coluna">X</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;justify-content:center">
            <button class="btn sm" data-open-log-col="${col.id}" type="button">Logistica</button>
            <span class="muted">R$ <span id="log-sum-col-${col.id}">0,00</span></span>
          </div>
        </div>`;
    }
    hdr0.appendChild(th0);

    const th1 = document.createElement('th');
    th1.dataset.colId = col.id;
    th1.className = `col-day${isOtherCost ? ' col-other-cost' : ''}`;
    th1.textContent = isOtherCost ? 'qtd' : 'dias';
    hdr1.appendChild(th1);
  });

  const addTh0 = document.createElement('th');
  addTh0.dataset.colAdd = 'true';
  addTh0.className = 'col-day';
  const addBtn = document.createElement('button');
  addBtn.className = 'btn sm';
  addBtn.type = 'button';
  addBtn.textContent = '+';
  addBtn.title = 'Adicionar coluna';
  addBtn.style.width = '100%';
  addBtn.addEventListener('click', openAddColumnModal);
  addTh0.appendChild(addBtn);
  hdr0.appendChild(addTh0);

  const addTh1 = document.createElement('th');
  addTh1.dataset.colAdd = 'true';
  addTh1.className = 'col-day';
  addTh1.innerHTML = '&nbsp;';
  hdr1.appendChild(addTh1);

  $$('select[data-col-regime]').forEach(sel => {
    sel.addEventListener('change', () => {
      const id = sel.getAttribute('data-col-regime');
      if (!id) return;
      viewState.updateColumnRegime(id, sel.value);
    });
  });

  $$('button[data-open-log-col]').forEach(btn => {
    btn.addEventListener('click', () => {
      const colId = btn.getAttribute('data-open-log-col');
      if (!colId) return;
      LogisticsModalView.open(`col:${colId}`);
    });
  });

  $$('button[data-col-settings]').forEach(btn => {
    btn.addEventListener('click', () => {
      const colId = btn.getAttribute('data-col-settings');
      if (!colId) return;
      RowSettingsModalView.open({ colId });
    });
  });

  $$('button[data-col-remove]').forEach(btn => {
    btn.addEventListener('click', () => {
      const colId = btn.getAttribute('data-col-remove');
      if (!colId) return;
      const shouldRemove = confirm('Remover esta coluna?');
      if (shouldRemove) viewState.removeColumn(colId);
    });
  });

  $$('button[data-col-edit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const colId = btn.getAttribute('data-col-edit');
      if (!colId) return;
      openEditOtherCost(colId);
    });
  });

  updateHeaderLogBadges(currentState);
}

function renderAddRow(cols) {
  const body = elements.schedBody();
  if (!body) return;

  const tr = document.createElement('tr');
  tr.dataset.rowAdd = 'true';

  const tdTask = document.createElement('td');
  const addButton = document.createElement('button');
  addButton.className = 'btn primary sm';
  addButton.type = 'button';
  addButton.textContent = '+';
  addButton.title = 'Adicionar tarefa';
  addButton.style.width = '100%';
  addButton.addEventListener('click', openAddTaskModal);
  tdTask.appendChild(addButton);
  tr.appendChild(tdTask);

  const tdPlace = document.createElement('td');
  tdPlace.className = 'col-small';
  tdPlace.innerHTML = '&nbsp;';
  tr.appendChild(tdPlace);

  cols.forEach((col) => {
    const td = document.createElement('td');
    td.className = `col-day${col.kind === 'otherCost' ? ' col-other-cost' : ''}`;
    td.innerHTML = '&nbsp;';
    tr.appendChild(td);
  });

  const tdAdd = document.createElement('td');
  tdAdd.dataset.colAdd = 'true';
  tdAdd.className = 'col-day';
  tdAdd.innerHTML = '&nbsp;';
  tr.appendChild(tdAdd);

  body.appendChild(tr);
}

function rebuildBody(currentState) {
  const body = elements.schedBody();
  if (!body) return;
  body.innerHTML = '';

  const version = currentState.versions[currentState.selectedVersionIndex];
  const rows = version.grid?.rows || [];
  const cols = version.grid?.cols || [];
  const colById = new Map(cols.map(col => [col.id, col]));
  const labelById = buildRoleLabelMap(cols);
  const cellDays = version.grid?.cellDays || {};
  const stageIndex = buildStageIndex(rows);
  const predecessorOptions = rows
    .filter(row => row?.id)
    .map(row => ({
      id: row.id,
      label: formatTaskLabel(row, stageIndex),
    }));

  rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.dataset.rowId = row.id;

    const tdTask = document.createElement('td');
    tdTask.style.textAlign = 'left';

    const taskLine = document.createElement('div');
    taskLine.className = 'cronogram-task-line';

    const stageInput = document.createElement('input');
    stageInput.type = 'number';
    stageInput.min = '1';
    stageInput.step = '1';
    stageInput.className = 'table-input center cronogram-task-stage';
    stageInput.value = String(normalizeStage(row.stage, 1));
    stageInput.setAttribute('aria-label', 'Etapa');
    stageInput.title = 'Etapa';
    stageInput.addEventListener('change', () => {
      viewState.updateTaskStage(row.id, stageInput.value);
    });

    const taskTitle = document.createElement('input');
    taskTitle.type = 'text';
    taskTitle.className = 'cronogram-task-title-input';
    taskTitle.value = String(row?.name || 'Tarefa').trim() || 'Tarefa';
    taskTitle.setAttribute('aria-label', 'Titulo da tarefa');
    taskTitle.addEventListener('change', () => {
      viewState.updateTaskName(row.id, taskTitle.value);
    });
    taskTitle.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        taskTitle.blur();
      }
    });

    const taskRight = document.createElement('div');
    taskRight.className = 'cronogram-task-right';

    const predSelect = document.createElement('select');
    predSelect.className = 'table-select cronogram-task-predecessor';
    predSelect.setAttribute('aria-label', 'Predecessor');
    predSelect.title = 'Predecessor';
    const emptyOption = document.createElement('option');
    emptyOption.value = '';
    emptyOption.textContent = 'Sem predecessor';
    predSelect.appendChild(emptyOption);
    predecessorOptions.forEach((opt) => {
      if (opt.id === row.id) return;
      const option = document.createElement('option');
      option.value = opt.id;
      option.textContent = opt.label;
      if (row.predecessor && String(row.predecessor) === String(opt.id)) {
        option.selected = true;
      }
      predSelect.appendChild(option);
    });
    predSelect.addEventListener('change', () => {
      viewState.updateTaskPredecessor(row.id, predSelect.value);
    });
    taskRight.appendChild(predSelect);

    const taskActions = document.createElement('div');
    taskActions.className = 'cronogram-task-actions';

    const moveUp = document.createElement('button');
    moveUp.className = 'btn xs ghost';
    moveUp.type = 'button';
    moveUp.textContent = '▲';
    moveUp.title = 'Mover para cima';
    moveUp.disabled = rows[0]?.id === row.id;
    moveUp.addEventListener('click', () => viewState.moveTask(row.id, 'up'));

    const moveDown = document.createElement('button');
    moveDown.className = 'btn xs ghost';
    moveDown.type = 'button';
    moveDown.textContent = '▼';
    moveDown.title = 'Mover para baixo';
    moveDown.disabled = rows[rows.length - 1]?.id === row.id;
    moveDown.addEventListener('click', () => viewState.moveTask(row.id, 'down'));

    const removeTask = document.createElement('button');
    removeTask.className = 'btn xs ghost danger-hover';
    removeTask.type = 'button';
    removeTask.textContent = 'X';
    removeTask.title = 'Excluir tarefa';
    removeTask.setAttribute('aria-label', 'Excluir tarefa');
    removeTask.addEventListener('click', () => {
      const shouldRemove = confirm('Excluir esta tarefa?');
      if (shouldRemove) viewState.removeTask(row.id);
    });

    taskActions.appendChild(moveUp);
    taskActions.appendChild(moveDown);
    taskActions.appendChild(removeTask);

    taskRight.appendChild(taskActions);

    taskLine.appendChild(stageInput);
    taskLine.appendChild(taskTitle);
    taskLine.appendChild(taskRight);

    tdTask.appendChild(taskLine);
    tr.appendChild(tdTask);

    const tdPlace = document.createElement('td');
    tdPlace.className = 'col-small';
    const placeSelect = document.createElement('select');
    placeSelect.className = 'table-select';
    placeSelect.innerHTML = `
      <option value="campo">Campo</option>
      <option value="escritorio">Escritorio</option>
    `;
    placeSelect.value = row.place === 'escritorio' ? 'escritorio' : 'campo';
    placeSelect.addEventListener('change', () => {
      viewState.updateTaskPlace(row.id, placeSelect.value);
    });
    tdPlace.appendChild(placeSelect);
    tr.appendChild(tdPlace);

    cols.forEach((col) => {
      const isOtherCost = col.kind === 'otherCost';
      const linkedCol = col.linkToColId ? colById.get(col.linkToColId) : null;
      const multiplier = Number.isFinite(Number(col.multiplier)) ? Number(col.multiplier) : 1;
      const td = document.createElement('td');
      td.dataset.colId = col.id;
      td.className = `col-day${isOtherCost ? ' col-other-cost' : ''}`;

      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '0';
      inp.step = '1';
      inp.placeholder = '0';
      let v = cellDays[row.id]?.[col.id] ?? '';
      const isLinkedOtherCost = isOtherCost && linkedCol;
      const isLinkedLabor = !isOtherCost && linkedCol && linkedCol.kind !== 'otherCost';
      const isLinked = isLinkedOtherCost || isLinkedLabor;
      if (isLinked) {
        const baseValue = Number(cellDays[row.id]?.[linkedCol.id] || 0);
        const derived = isLinkedOtherCost ? (baseValue * multiplier) : baseValue;
        v = derived ? String(derived) : '';
        inp.disabled = true;
        inp.title = `Vinculado a ${getColLabel(linkedCol, labelById) || 'funcao'}`;
      } else {
        inp.addEventListener('input', () => {
          viewState.updateCell(row.id, col.id, Number(inp.value) || 0);
        });
      }
      if (v !== '') inp.value = String(v);

      td.appendChild(inp);
      tr.appendChild(td);
    });

    const tdAdd = document.createElement('td');
    tdAdd.dataset.colAdd = 'true';
    tdAdd.className = 'col-day';
    tdAdd.innerHTML = '&nbsp;';
    tr.appendChild(tdAdd);

    body.appendChild(tr);
  });

  renderAddRow(cols);
}

function syncCellValues(currentState) {
  const body = elements.schedBody();
  if (!body) return;
  const version = currentState.versions[currentState.selectedVersionIndex];
  const cols = version.grid?.cols || [];
  const colById = new Map(cols.map(col => [col.id, col]));
  const cellDays = version.grid?.cellDays || {};
  const active = document.activeElement;

  body.querySelectorAll('tr[data-row-id]').forEach((tr) => {
    const rowId = tr.dataset.rowId;
    tr.querySelectorAll('td[data-col-id] input').forEach((input) => {
      if (input === active) return;
      const colId = input.parentElement?.dataset?.colId;
      if (!colId) return;
      const col = colById.get(colId);
      let nextValue = cellDays[rowId]?.[colId] ?? '';
      if (col?.linkToColId && colById.has(col.linkToColId)) {
        const baseValue = Number(cellDays[rowId]?.[col.linkToColId] || 0);
        const multiplier = Number.isFinite(Number(col.multiplier)) ? Number(col.multiplier) : 1;
        const derived = (col.kind === 'otherCost') ? (baseValue * multiplier) : baseValue;
        nextValue = derived ? String(derived) : '';
      }
      const nextText = nextValue === '' ? '' : String(nextValue);
      if (input.value !== nextText) input.value = nextText;
    });
  });
}

function render(currentState) {
  const version = currentState.versions[currentState.selectedVersionIndex];
  const colsKey = (version.grid?.cols || []).map(col =>
    `${col.id}:${col.kind || 'labor'}:${col.role || col.label || ''}:${col.regime || ''}:${col.linkToColId || ''}:${col.multiplier || ''}`
  ).join('|');
  const rowsKey = (version.grid?.rows || []).map(row =>
    `${row.id}:${row.name}:${row.place || ''}:${row.stage || ''}:${row.predecessor || ''}`
  ).join('|');

  if (!didRender || colsKey !== lastKeys.cols || rowsKey !== lastKeys.rows) {
    rebuildHeaders(currentState);
    rebuildBody(currentState);
    didRender = true;
  } else {
    updateHeaderLogBadges(currentState);
    syncCellValues(currentState);
  }

  lastKeys = { cols: colsKey, rows: rowsKey };

  const hoursInput = elements.hoursPerDayInput();
  if (hoursInput) {
    const hours = version.grid?.hoursPerDay || 8;
    hoursInput.value = String(hours);
  }

  applyTaskColWidth(version.grid?.taskColWidth);
}

export const CronogramControlsView = {
  initialize(appState) {
    viewState = appState || cronogramState;
    viewState.subscribe(render);

    ensureTaskColWidthControl();

    elements.clearColsBtn()?.addEventListener('click', () => viewState.clearColumns());
    elements.clearTasksBtn()?.addEventListener('click', () => viewState.clearTasks());

    elements.hoursPerDayInput()?.addEventListener('input', (e) => viewState.updateHoursPerDay(Number(e.target.value)));
    const taskColInput = elements.taskColWidthInput();
    taskColInput?.addEventListener('change', (e) => {
      viewState.updateTaskColWidth(Number(e.target.value));
    });
    taskColInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.target.blur();
      }
    });
    elements.genPriceBtn()?.addEventListener('click', () => viewState.forceRecalculate());

    elements.exportCronogramaBtn()?.addEventListener('click', () => {
      const currentState = viewState.getState();
      exportToJson(currentState, currentState.type || 'cronogram');
    });
    elements.importCronogramaFile()?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        await importJson(file, 'cronogram', viewState);
        alert('Cronograma importado com sucesso!');
      } catch (err) {
        console.error('Falha ao importar cronograma:', err);
        alert(`Falha ao importar cronograma: ${err.message}`);
      } finally {
        e.target.value = '';
      }
    });
    elements.exportCSVBtn()?.addEventListener('click', () => {
      const currentState = viewState.getState();
      exportToCSV(currentState, currentState.type || 'cronogram');
    });
    elements.exportXLSXBtn()?.addEventListener('click', () => {
      const currentState = viewState.getState();
      exportCronogramXlsx(currentState, currentState.type || 'cronogram');
    });
  }
};
