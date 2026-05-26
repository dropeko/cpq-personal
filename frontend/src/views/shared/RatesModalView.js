import { $, $$ } from '../../utils/dom.js';
import { dataService } from '../../services/dataService.js';
import { getAdditionalSettings } from '../../state/histogram/calculator.js';

const DEFAULT_HOURS_PER_MONTH = 191;

let elements = {};
let state = null;

function toNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function round2(n) {
  return Math.round(toNumber(n) * 100) / 100;
}

function getPercentDiff(current, base) {
  if (!base || base === 0) return '';
  const diff = ((current - base) / base) * 100;
  if (Math.abs(diff) < 0.01) return '';
  return (diff > 0 ? '+' : '') + round2(diff) + '%';
}

// Modify buildRow to accept baseSalaries and show percentage diff
function buildRow(funcName, rateData, hoursPerMonth, baseSalaries) {
  const month = toNumber(rateData.MONTH ?? rateData.month);
  const divisor = hoursPerMonth || DEFAULT_HOURS_PER_MONTH;
  const clt = round2(divisor > 0 ? month / divisor : 0);
  const pj = round2(clt * 2);

  // Get base salary for comparison
  const baseMonth = toNumber(baseSalaries?.[funcName]?.MONTH ?? baseSalaries?.[funcName]?.month);
  const percentDiff = getPercentDiff(month, baseMonth);

  const tr = document.createElement('tr');
  tr.dataset.funcName = funcName;

  tr.innerHTML = `
    <td>
      <div class="rates-func-cell">
        <span>${funcName}</span>
        <span class="rates-percent-diff${percentDiff.startsWith('+') ? ' rates-percent-positive' : percentDiff.startsWith('-') ? ' rates-percent-negative' : ' rates-percent-neutral'}">
          ${percentDiff}
        </span>
      </div>
    </td>
    <td><input type="number" min="0" step="0.01" value="${month}"></td>
    <td><input type="number" readonly value="${clt}"></td>
    <td><input type="number" readonly value="${pj}"></td>
  `;

  const monthInput = tr.querySelector('td:nth-child(2) input');
  const cltInput = tr.querySelector('td:nth-child(3) input');
  const pjInput = tr.querySelector('td:nth-child(4) input');
  const percentDiffSpan = tr.querySelector('.rates-percent-diff');

  monthInput.addEventListener('input', () => {
    const newMonth = toNumber(monthInput.value);
    const newClt = round2(divisor > 0 ? newMonth / divisor : 0);
    cltInput.value = newClt;
    pjInput.value = round2(newClt * 2);

    // Update percent diff on input
    const newPercentDiff = getPercentDiff(newMonth, baseMonth);
    percentDiffSpan.textContent = newPercentDiff;
    percentDiffSpan.className = 'rates-percent-diff' +
      (newPercentDiff.startsWith('+') ? ' rates-percent-positive'
        : newPercentDiff.startsWith('-') ? ' rates-percent-negative'
          : ' rates-percent-neutral');
  });

  return tr;
}

function resolveSelectedFuncNames(currentState) {
  const version = currentState.versions?.[currentState.selectedVersionIndex];
  const rawRows = version?.grid?.rows;
  const rowNames = Array.isArray(rawRows)
    ? rawRows.map(row => row?.role || row?.name).filter(Boolean)
    : Object.entries(rawRows || {}).map(([key, row]) => row?.role || key).filter(Boolean);
  const rowSet = new Set(rowNames);
  const rowKeyToRole = Array.isArray(rawRows)
    ? new Map((rawRows || []).map(row => [row?.name || row?.label || '', row?.role || row?.name]).filter(([key]) => key))
    : new Map(Object.entries(rawRows || {}).map(([key, row]) => [key, row?.role || key]));
  const selected = Array.isArray(currentState.selectedFuncNames)
    ? currentState.selectedFuncNames.map(name => rowKeyToRole.get(name) || name).filter(name => rowSet.has(name))
    : [];
  return selected.length > 0 ? [...new Set(selected)] : [...rowSet];
}

function applySelectedHighlight(selectedFuncNames) {
  if (!elements.body) return;
  const selectedSet = new Set(Array.isArray(selectedFuncNames)
    ? selectedFuncNames
    : selectedFuncNames ? [selectedFuncNames] : []);
  $$('tr[data-func-name]', elements.body).forEach(tr => {
    const isSelected = selectedSet.has(tr.dataset.funcName);
    tr.classList.toggle('rates-row-selected', isSelected);
  });
}

// Update render to fetch base salaries and pass to buildRow
async function render(currentState) {
  if (!elements.body) return;
  elements.body.innerHTML = '';

  const currentVersion = currentState.versions[currentState.selectedVersionIndex];
  const { hoursPerMonth } = getAdditionalSettings(currentVersion);

  // Fetch base salaries for comparison
  const baseSalaries = await dataService.getSalaries();

  const sortedFuncNames = Object.keys(currentVersion.costs.rates).sort((a, b) =>
    a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
  );

  for (const funcName of sortedFuncNames) {
    const row = buildRow(
      funcName,
      currentVersion.costs.rates[funcName],
      hoursPerMonth,
      baseSalaries
    );
    elements.body.appendChild(row);
  }

  applySelectedHighlight(resolveSelectedFuncNames(currentState));
}

// Update open to handle async render
async function open() {
  if (!elements.modal) return;
  await render(state.getState());
  elements.modal.hidden = false;
}

function close() {
  if (elements.modal) elements.modal.hidden = true;
}

function save() {
  const currentState = state.getState();
  const selectedIndex = currentState.selectedVersionIndex || 0;
  const currentRates = currentState.versions[selectedIndex].costs.rates;
  const newRates = { ...currentRates };

  $$('tr[data-func-name]', elements.body).forEach(tr => {
    const funcName = tr.dataset.funcName;
    const monthInput = tr.querySelector('td:nth-child(2) input');
    const monthValue = toNumber(monthInput.value);

    if (newRates[funcName]) {
      newRates[funcName].month = monthValue;
    }
  });

  state.updateRates(newRates);
  close();
}


async function reset() {
  const salaries = await dataService.getSalaries();
  state.updateRates(salaries);
  render(state.getState());
}

export const RatesModalView = {
  initialize(appState) {
    state = appState || window.state;
    if (!state) return;
    elements = {
      modal: $('#ratesModal'),
      body: $('#ratesTableBody'),
      openBtn: $('#editRatesBtn'),
      closeBtn: $('#ratesClose'),
      okBtn: $('#ratesOk'),
      resetBtn: $('#ratesReset'),
    };

    if (!elements.modal) return;
    console.log('RatesModalView Initialized.');

    elements.openBtn.disabled = false;
    elements.openBtn?.addEventListener('click', open);
    elements.closeBtn?.addEventListener('click', close);
    elements.okBtn?.addEventListener('click', save);
    elements.resetBtn?.addEventListener('click', reset);
    state.subscribe((nextState) => {
      if (!elements.modal || elements.modal.hidden) return;
      applySelectedHighlight(resolveSelectedFuncNames(nextState));
    });

    window.addEventListener('keydown', (e) => {
      if (!elements.modal.hidden && e.key === 'Escape') {
        close();
      }
    });
  }
};
