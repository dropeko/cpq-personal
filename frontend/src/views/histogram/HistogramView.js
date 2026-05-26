import { $, $$ } from '../../utils/dom.js';
import { state } from '../../state/histogram/index.js';
import { LogisticsModalView } from './LogisticsModalView.js';
import { FunctionSearchModalView } from './FunctionSearchModalView.js';
import { RowSettingsModalView } from './RowSettingsModalView.js';

const elements = {
  grid: $('#grid'),
  hdrRow0: $('#hdrRow0'),
  hdrRow1: $('#hdrRow1'),
  hdrRow2: $('#hdrRow2'),
  body: $('#body'),
};
const BASE_DAY_COL_WIDTH = 70;
const MIN_ZOOM = 55;
const MAX_ZOOM = 100;

function normalizeGridZoom(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return MAX_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, num));
}

function getDayColWidth(zoom) {
  const safeZoom = normalizeGridZoom(zoom);
  return Math.round((BASE_DAY_COL_WIDTH * safeZoom) / 100);
}

function resolveExtrasVisibility(extrasVisibility = {}) {
  return {
    integracao: extrasVisibility.integracao !== false,
    mobilizacao: extrasVisibility.mobilizacao !== false,
    desmobilizacao: extrasVisibility.desmobilizacao !== false,
  };
}

/**
 * Renderiza os cabeçalhos dinâmicos da tabela com base nas colunas do estado.
 * @param {Array<object>} columns - O array de colunas do estado.
 */
function renderHeaders(columns, shiftMode, extrasVisibility, zoom) {
  const showDay = shiftMode === 'day' || shiftMode === 'both';
  const showNight = shiftMode === 'night' || shiftMode === 'both';
  const extras = resolveExtrasVisibility(extrasVisibility);
  const dayColWidth = getDayColWidth(zoom);

  const intHeader = elements.hdrRow0.querySelector('[data-fixed="int"]');
  const mobHeader = elements.hdrRow0.querySelector('[data-fixed="mob"]');
  const desmobHeader = elements.hdrRow0.querySelector('[data-fixed="desmob"]');
  intHeader?.toggleAttribute('hidden', !extras.integracao);
  mobHeader?.toggleAttribute('hidden', !extras.mobilizacao);
  desmobHeader?.toggleAttribute('hidden', !extras.desmobilizacao);

  $$('th[data-col-id], th[data-col-add]', elements.grid).forEach(th => th.remove());

  for (const col of columns) {
    // Define o colSpan corretamente
    let colSpan = 0;
    if (showDay) colSpan++;
    if (showNight) colSpan++;

    // Linha 0 — tipo de dia
    const th0 = document.createElement('th');
    th0.dataset.colId = col.id;
    th0.dataset.colTypeHours = col.typeHours; // Armazena o valor original
    const dayTypeMatch = col.typeHours.match(/^(DU|SAB|DOM\/FER)/i);
    const headerWrap = document.createElement('div');
    headerWrap.style.display = 'flex';
    headerWrap.style.alignItems = 'center';
    headerWrap.style.justifyContent = 'space-between';
    headerWrap.style.gap = '6px';
    headerWrap.style.width = '100%';

    const dayLabel = document.createElement('span');
    dayLabel.textContent = dayTypeMatch ? dayTypeMatch[0] : 'DU';

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn xs ghost danger-hover';
    removeBtn.textContent = 'x';
    removeBtn.title = 'Remover coluna';
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('Remover esta coluna?')) {
        state.removeColumn(col.id);
      }
    });

    headerWrap.appendChild(dayLabel);
    headerWrap.appendChild(removeBtn);
    th0.appendChild(headerWrap);
    th0.colSpan = colSpan;
    const groupWidth = colSpan * dayColWidth;
    th0.style.width = `${groupWidth}px`;
    th0.style.minWidth = `${groupWidth}px`;
    th0.style.maxWidth = `${groupWidth}px`;
    elements.hdrRow0.insertBefore(th0, elements.hdrRow0.querySelector('[data-fixed="log"]'));

    // Linha 1 — data
    const th1 = document.createElement('th');
    th1.dataset.colId = col.id;
    th1.colSpan = colSpan;
    th1.style.width = `${groupWidth}px`;
    th1.style.minWidth = `${groupWidth}px`;
    th1.style.maxWidth = `${groupWidth}px`;

    // Container para data e horas
    const container = document.createElement('div');
    container.className = 'day-meta';

    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.value = col.date || '';

    const hoursWrap = document.createElement('div');
    hoursWrap.className = 'day-hours';
    const hoursLabel = document.createElement('span');
    hoursLabel.textContent = 'Horas/dia';

    const hoursInput = document.createElement('input');
    hoursInput.type = 'number';
    hoursInput.min = 1;
    hoursInput.max = 12;
    const hoursMatch = col.typeHours.match(/\d+$/);
    hoursInput.value = hoursMatch ? hoursMatch[0] : '9';
    hoursInput.addEventListener('change', (e) => {
      const newHours = e.target.value;
      state.updateColumnHours(col.id, newHours);
    });

    hoursWrap.appendChild(hoursLabel);
    hoursWrap.appendChild(hoursInput);
    container.appendChild(dateInput);
    container.appendChild(hoursWrap);
    th1.appendChild(container);
    elements.hdrRow1.appendChild(th1);

    // Linha 2 — turnos
    if (showDay) {
      const th2d = document.createElement('th');
      th2d.dataset.colId = col.id;
      th2d.textContent = 'D';
      th2d.classList.add('col-day-fixed');
      th2d.style.width = `${dayColWidth}px`;
      th2d.style.minWidth = `${dayColWidth}px`;
      th2d.style.maxWidth = `${dayColWidth}px`;
      elements.hdrRow2.appendChild(th2d);
    }
    if (showNight) {
      const th2n = document.createElement('th');
      th2n.dataset.colId = col.id;
      th2n.textContent = 'N';
      th2n.classList.add('col-day-fixed');
      th2n.style.width = `${dayColWidth}px`;
      th2n.style.minWidth = `${dayColWidth}px`;
      th2n.style.maxWidth = `${dayColWidth}px`;
      elements.hdrRow2.appendChild(th2n);
    }
  }

  const addTh = document.createElement('th');
  addTh.dataset.colAdd = 'true';
  addTh.rowSpan = 3;
  addTh.className = 'col-small';
  addTh.style.width = '36px';
  addTh.style.minWidth = '36px';
  addTh.style.maxWidth = '36px';

  const addButton = document.createElement('button');
  addButton.className = 'btn primary sm';
  addButton.textContent = '+';
  addButton.type = 'button';
  addButton.style.width = '100%';
  addButton.addEventListener('click', () => state.addColumn());
  addTh.appendChild(addButton);

  const logHeader = elements.hdrRow0.querySelector('[data-fixed="log"]');
  if (logHeader) {
    elements.hdrRow0.insertBefore(addTh, logHeader);
  } else {
    elements.hdrRow0.appendChild(addTh);
  }
}

/**
 * Renderiza a linha especial para adicionar novas funções.
 * @param {Array<object>} columns - O array de colunas do estado.
 * @param {string} shiftMode - O modo de turno atual ('day', 'night', 'both').
 */
function renderAddRow(columns, shiftMode, extrasVisibility) {
  const tr = document.createElement('tr');
  tr.id = 'add-row';
  const extras = resolveExtrasVisibility(extrasVisibility);

  // Célula vazia para coluna de exclusão
  const tdDel = document.createElement('td');
  tdDel.innerHTML = '&nbsp;';
  tr.appendChild(tdDel);

  // Célula de Adicionar Função
  const tdFunc = document.createElement('td');
  tdFunc.dataset.fixed = 'func';
  const addButton = document.createElement('button');
  addButton.className = 'btn primary sm';
  addButton.textContent = '+';
  addButton.style.width = '100%';
  addButton.addEventListener('click', () => {
    FunctionSearchModalView.open();
  });
  tdFunc.appendChild(addButton);
  tr.appendChild(tdFunc);

  // Células vazias para preencher o espaço
  const extraCellsCount = (extras.integracao ? 1 : 0) + (extras.mobilizacao ? 1 : 0);
  const emptyCellsCount = 1 + extraCellsCount; // REGIME + extras visiveis
  for (let i = 0; i < emptyCellsCount; i++) {
    const td = document.createElement('td');
    td.innerHTML = '&nbsp;'; // Add non-breaking space to ensure cell borders
    tr.appendChild(td);
  }

  // Células dinâmicas vazias
  const showDay = shiftMode === 'day' || shiftMode === 'both';
  const showNight = shiftMode === 'night' || shiftMode === 'both';
  for (const _ of columns) {
    if (showDay) {
      const td = document.createElement('td');
      td.innerHTML = '&nbsp;';
      tr.appendChild(td);
    }
    if (showNight) {
      const td = document.createElement('td');
      td.innerHTML = '&nbsp;';
      tr.appendChild(td);
    }
  }

  // Células fixas finais vazias
  const tdAddCol = document.createElement('td');
  tdAddCol.innerHTML = '&nbsp;';
  tr.appendChild(tdAddCol);

  const tdLog = document.createElement('td');
  tdLog.innerHTML = '&nbsp;';
  tr.appendChild(tdLog);
  if (extras.desmobilizacao) {
    const tdDesmob = document.createElement('td');
    tdDesmob.innerHTML = '&nbsp;';
    tr.appendChild(tdDesmob);
  }

  elements.body.appendChild(tr);
}

/**
 * Renderiza o corpo da tabela com as linhas de função.
 * @param {object} rows - O objeto de linhas do estado.
 * @param {Array<object>} columns - O array de colunas do estado.
 */
function renderBody(rows, columns, shiftMode, derived, rowLog, extrasVisibility) {
  elements.body.innerHTML = '';
  const extras = resolveExtrasVisibility(extrasVisibility);
  const logItems = derived?.logisticsBreakdown || [];
  const logByFunc = new Map(logItems.map(item => [item.func, item]));
  if (rows) {
    const showDay = shiftMode === 'day' || shiftMode === 'both';
    const showNight = shiftMode === 'night' || shiftMode === 'both';
    // const functionNames = Object.keys(rows).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const functionNames = Object.keys(rows)
    for (const funcName of functionNames) {
      const rowData = rows[funcName];
      const label = rowData.label || funcName;
      const tr = document.createElement('tr');
      tr.dataset.funcName = funcName;
      const selectRow = () => state.selectFunction(funcName);
      tr.addEventListener('click', selectRow);
      tr.addEventListener('focusin', selectRow);

      // Células fixas
      const integracaoCell = extras.integracao
        ? `<td data-fixed="int"><input type="number" name="integracao" value="${rowData.extras.integracao || 0}" /></td>`
        : '';
      const mobilizacaoCell = extras.mobilizacao
        ? `<td data-fixed="mob"><input type="number" name="mobilizacao" value="${rowData.extras.mobilizacao || 0}" /></td>`
        : '';
      tr.innerHTML = `
      <td data-fixed="del" style="text-align:center;"></td>
      <td data-fixed="func">
        <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
          <span class="func-label">${label}</span>
        </div>
      </td>
      <td data-fixed="reg"></td>
      ${integracaoCell}
      ${mobilizacaoCell}
    `;

      // Botão de Excluir (X)
      const btnDel = document.createElement('button');
      btnDel.className = 'btn icon danger sm';
      btnDel.textContent = '×';
      btnDel.title = 'Remover linha';
      btnDel.style.padding = '0 6px';
      btnDel.addEventListener('click', () => {
        if (confirm(`Deseja remover a função "${label}"?`)) {
          state.removeRow(funcName);
        }
      });
      tr.querySelector('[data-fixed="del"]').appendChild(btnDel);

      // Botão de Configurações (Engrenagem)
      const btnSettings = document.createElement('button');
      btnSettings.className = 'btn icon sm ghost';
      btnSettings.textContent = '⚙';
      btnSettings.title = 'Configurações da função';
      btnSettings.style.marginLeft = '8px';
      btnSettings.addEventListener('click', () => {
        RowSettingsModalView.open(funcName);
      });
      tr.querySelector('[data-fixed="func"] > div').appendChild(btnSettings);

      // Regime (Apenas Texto)
      const tdReg = tr.querySelector('[data-fixed="reg"]');
      tdReg.textContent = rowData.regime || 'CLT';
      tdReg.style.textAlign = 'center';

      // Inputs de Extras (Integração, Mobilização)
      tr.querySelectorAll('[data-fixed="int"] input, [data-fixed="mob"] input').forEach(input => {
        input.addEventListener('input', (e) => {
          const value = Number(e.target.value) || 0;
          state.updateRowExtra(funcName, e.target.name, value);
        });
      });

      // Células dinâmicas (colunas)
      for (const col of columns) {
        if (showDay) {
          // Dia
          const tdDay = document.createElement('td');
          tdDay.classList.add('col-day-fixed');
          const inputDay = document.createElement('input');
          inputDay.type = 'number';
          inputDay.dataset.colId = col.id;
          inputDay.dataset.shift = 'D';
          inputDay.value = rowData.data[`${col.id}_D`] || 0;
          inputDay.addEventListener('input', (e) => {
            const value = Number(e.target.value) || 0;
            state.updateCell(funcName, `${col.id}_D`, value);
          });
          tdDay.appendChild(inputDay);
          tr.appendChild(tdDay);
        }

        if (showNight) {
          // Noite
          const tdNight = document.createElement('td');
          tdNight.classList.add('col-day-fixed');
          const inputNight = document.createElement('input');
          inputNight.type = 'number';
          inputNight.dataset.colId = col.id;
          inputNight.dataset.shift = 'N';
          inputNight.value = rowData.data[`${col.id}_N`] || 0;
          inputNight.addEventListener('input', (e) => {
            const value = Number(e.target.value) || 0;
            state.updateCell(funcName, `${col.id}_N`, value);
          });
          tdNight.appendChild(inputNight);
          tr.appendChild(tdNight);
        }
      }

      // Células fixas finais
      const tdAddCol = document.createElement('td');
      tdAddCol.dataset.fixed = 'addcol';
      tdAddCol.innerHTML = '&nbsp;';
      tr.appendChild(tdAddCol);

      const tdLog = document.createElement('td');
      tdLog.dataset.fixed = 'log';

      // wrapper
      const logWrapper = document.createElement('div');
      logWrapper.style.display = 'flex';
      logWrapper.style.flexDirection = 'column';
      logWrapper.style.alignItems = 'center';
      logWrapper.style.gap = '4px';

      // valor
      const logItem = logByFunc.get(funcName);
      const logValue = logItem ? logItem.sub : computeLogisticsSubtotal(rowLog?.[funcName], rowData.workers, rowData.days);
      const logValueStr = (Number(logValue) || 0).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });

      const logValueEl = document.createElement('div');
      logValueEl.textContent = logValueStr;
      logValueEl.style.fontSize = '0.75rem';
      logValueEl.style.color = '#888';
      logValueEl.style.lineHeight = '1';

      // botão
      const logButton = document.createElement('button');
      logButton.className = 'btn sm ghost';
      logButton.textContent = 'Editar';
      logButton.addEventListener('click', () => LogisticsModalView.open(funcName));

      // monta tudo
      logWrapper.appendChild(logButton);
      logWrapper.appendChild(logValueEl);
      tdLog.appendChild(logWrapper);
      tr.appendChild(tdLog);

      if (extras.desmobilizacao) {
        const tdDesmob = document.createElement('td');
        tdDesmob.dataset.fixed = 'desmob';
        const desmobInput = document.createElement('input');
        desmobInput.type = 'number';
        desmobInput.name = 'desmobilizacao';
        desmobInput.value = rowData.extras.desmobilizacao || 0;
        desmobInput.addEventListener('input', (e) => state.updateRowExtra(funcName, e.target.name, Number(e.target.value) || 0));
        tdDesmob.appendChild(desmobInput);
        tr.appendChild(tdDesmob);
      }

      elements.body.appendChild(tr);
    }
  }

  renderAddRow(columns, shiftMode, extrasVisibility);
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

/**
 * Função de renderização principal para a grade.
 * @param {object} currentState - O estado completo da aplicação.
 */
function render(currentState) {
  const version = currentState.versions[currentState.selectedVersionIndex];
  const { grid } = version;
  console.log('GridView is rendering with shiftMode:', grid.shiftMode);
  renderHeaders(grid.columns, grid.shiftMode, grid.extrasVisibility, grid.zoom);
  renderBody(grid.rows, grid.columns, grid.shiftMode, currentState.derived, version.costs?.rowLog, grid.extrasVisibility);
}

export const GridView = {
  initialize() {
    if (!elements.grid) return;
    console.log('GridView Initialized.');
    state.subscribe(render);
  }
};
