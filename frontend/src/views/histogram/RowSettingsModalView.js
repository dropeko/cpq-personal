import { $ } from '../../utils/dom.js';

const elements = {};
let state = null;

let currentFuncName = null;
let currentTarget = null;

function getWorkplaceValue() {
  for (const radio of elements.workplaceRadios) {
    if (radio.checked) return radio.value;
  }
  return 'field';
}

function setWorkplaceValue(value) {
  for (const radio of elements.workplaceRadios) {
    radio.checked = (radio.value === value);
  }
}

function disableCronogramOnlyFields(isDisabled) {
  elements.workplaceRadios.forEach((radio) => {
    radio.disabled = isDisabled;
  });
  if (elements.notesInput) elements.notesInput.disabled = isDisabled;
}

function open(funcNameOrTarget) {
  if (!elements.modal || !funcNameOrTarget) return;
  const stateData = state.getState();
  const version = stateData.versions[stateData.selectedVersionIndex];

  if (stateData.type === 'cronogram') {
    if (elements.labelWrap) elements.labelWrap.style.display = 'none';
    if (elements.labelInput) elements.labelInput.value = '';
    const cols = Array.isArray(version.grid?.cols) ? version.grid.cols : [];
    let col = null;
    if (funcNameOrTarget && typeof funcNameOrTarget === 'object') {
      const colId = funcNameOrTarget.colId || funcNameOrTarget.id;
      const role = funcNameOrTarget.role;
      if (colId) col = cols.find(item => item.id === colId);
      if (!col && role) col = cols.find(item => item.role === role);
    } else {
      col = cols.find(item => item.id === funcNameOrTarget || item.role === funcNameOrTarget);
    }
    if (!col || col.kind === 'otherCost') return;

    currentFuncName = col.role || '';
    currentTarget = { kind: 'cronogram', colId: col.id, role: col.role };
    elements.title.textContent = `ConfiguraÃ§Ãµes: ${col.role || 'Funcao'}`;

    const cellDays = version.grid?.cellDays || {};
    const rows = Array.isArray(version.grid?.rows) ? version.grid.rows : [];
    const daysSum = rows.reduce((sum, row) => sum + Number(cellDays[row.id]?.[col.id] || 0), 0);

    elements.workersInput.value = 0;
    elements.daysInput.value = daysSum;
    elements.salaryInput.value = version.costs.rates?.[col.role]?.month || 0;
    elements.regimeSelect.value = col.regime || 'CLT';
    elements.notesInput.value = col.notes || '';
    setWorkplaceValue(col.workplace || 'field');
    if (elements.linkWrap && elements.linkSelect) {
      elements.linkWrap.style.display = '';
      elements.linkSelect.innerHTML = '';
      const optNone = document.createElement('option');
      optNone.value = '';
      optNone.textContent = 'Sem associação';
      elements.linkSelect.appendChild(optNone);
      cols
        .filter(item => item && item.kind !== 'otherCost' && item.id !== col.id)
        .forEach((item) => {
          const opt = document.createElement('option');
          opt.value = item.id;
          opt.textContent = item.role || item.id;
          elements.linkSelect.appendChild(opt);
        });
      elements.linkSelect.value = col.linkToColId || '';
    }
    disableCronogramOnlyFields(true);
    elements.modal.hidden = false;
    return;
  }

  currentFuncName = funcNameOrTarget;
  currentTarget = null;

  const rowSource = version.grid?.rows;
  const row = Array.isArray(rowSource)
    ? rowSource.find(item => item?.name === funcNameOrTarget)
    : rowSource?.[funcNameOrTarget];
  const label = row?.label || funcNameOrTarget;
  const roleName = row?.role || funcNameOrTarget;
  elements.title.textContent = `ConfiguraÃ§Ãµes: ${label}`;
  if (elements.labelWrap) elements.labelWrap.style.display = '';
  if (elements.labelInput) elements.labelInput.value = label;

  if (row) {
    elements.workersInput.value = row.workers ?? 0;
    elements.daysInput.value = row.days ?? 0;
    elements.salaryInput.value = version.costs.rates[roleName]?.month || 0;
    elements.regimeSelect.value = row.regime || 'CLT';
    elements.notesInput.value = row.notes || '';
    setWorkplaceValue(row.workplace || 'field');
  } else {
    elements.workersInput.value = 0;
    elements.daysInput.value = 0;
    elements.salaryInput.value = 0;
    elements.regimeSelect.value = 'CLT';
    elements.notesInput.value = '';
    setWorkplaceValue('field');
  }

  if (elements.linkWrap) elements.linkWrap.style.display = 'none';
  disableCronogramOnlyFields(false);
  elements.modal.hidden = false;
}

function close() {
  if (elements.modal) elements.modal.hidden = true;
  currentFuncName = null;
  currentTarget = null;
}

function save() {
  if (!currentFuncName) return;

  const workersValue = Number(elements.workersInput.value);
  const settings = {
    workers: Number.isFinite(workersValue) ? workersValue : 0,
    salary: Number(elements.salaryInput.value) || 0,
    regime: elements.regimeSelect.value,
    notes: elements.notesInput.value,
    workplace: getWorkplaceValue(),
    linkToColId: elements.linkSelect?.value || '',
  };

  const stateData = state.getState();
  if (stateData.type === 'cronogram') {
    state.updateRowSettings({ ...currentTarget, settings });
  } else {
    const version = stateData.versions[stateData.selectedVersionIndex];
    const row = version?.grid?.rows?.[currentFuncName];
    const fallbackLabel = row?.role || currentFuncName;
    const nextLabel = (elements.labelInput?.value || '').trim() || fallbackLabel;
    settings.label = nextLabel;
    state.updateRowSettings(currentFuncName, settings);
  }
  close();
}

export const RowSettingsModalView = {
  initialize(appState) {
    state = appState || window.state;
    if (!state) return;
    elements.modal = $('#rowSettingsModal');
    elements.closeBtn = $('#rowSettingsClose');
    elements.cancelBtn = $('#rowSettingsCancel');
    elements.saveBtn = $('#rowSettingsSave');
    elements.title = $('#rowSettingsTitle');

    elements.labelWrap = $('#rs_label_wrap');
    elements.labelInput = $('#rs_label');
    elements.workersInput = $('#rs_workers');
    elements.daysInput = $('#rs_days');
    elements.salaryInput = $('#rs_salary');
    elements.regimeSelect = $('#rs_regime');
    elements.notesInput = $('#rs_notes');
    elements.workplaceRadios = document.getElementsByName('rs_workplace');
    elements.linkWrap = $('#rs_link_wrap');
    elements.linkSelect = $('#rs_link');

    elements.closeBtn?.addEventListener('click', close);
    elements.cancelBtn?.addEventListener('click', close);
    elements.saveBtn?.addEventListener('click', save);
    elements.labelInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.target.blur();
      }
    });
    console.log('RowSettingsModalView Initialized');
  },
  open,
};
