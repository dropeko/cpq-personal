import { $ } from '../../utils/dom.js';
import { buildStageIndex, formatTaskLabel, normalizeStage } from '../../utils/cronogramTasks.js';

let elements = {};
let state = null;

function buildPredecessorOptions(rows, selectedId) {
  const indexMap = buildStageIndex(rows);
  const options = rows
    .filter((row) => row?.id)
    .map((row) => ({
      id: row.id,
      label: formatTaskLabel(row, indexMap),
    }));

  if (!elements.predecessorSelect) return;
  elements.predecessorSelect.innerHTML = '';
  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = 'Sem predecessor';
  elements.predecessorSelect.appendChild(empty);

  options.forEach((opt) => {
    const option = document.createElement('option');
    option.value = opt.id;
    option.textContent = opt.label;
    if (selectedId && String(selectedId) === String(opt.id)) {
      option.selected = true;
    }
    elements.predecessorSelect.appendChild(option);
  });
}

function open(seed = {}) {
  if (!elements.modal) return;
  const seedName = typeof seed === 'string' ? seed : (seed?.name || '');
  elements.input.value = seedName || '';
  if (elements.placeSelect) elements.placeSelect.value = seed?.place || 'campo';

  const snapshot = state?.getState?.();
  const version = snapshot?.versions?.[snapshot.selectedVersionIndex];
  const rows = version?.grid?.rows || [];
  const lastStage = rows.length ? normalizeStage(rows[rows.length - 1]?.stage, 1) : 1;
  const stageValue = normalizeStage(seed?.stage ?? lastStage, 1);
  if (elements.stageInput) elements.stageInput.value = String(stageValue);
  buildPredecessorOptions(rows, seed?.predecessor);

  elements.modal.hidden = false;
  elements.input.focus();
  elements.input.select();
}

function close() {
  if (elements.modal) elements.modal.hidden = true;
}

function save() {
  const name = (elements.input.value || '').trim();
  const place = elements.placeSelect?.value || 'campo';
  const stage = normalizeStage(elements.stageInput?.value, 1);
  const predecessor = elements.predecessorSelect?.value || '';
  state.addTask(name, place, stage, predecessor);
  close();
}

export const TaskModalView = {
  initialize(appState) {
    state = appState || window.state;
    if (!state) return;
    elements = {
      modal: $('#taskModal'),
      input: $('#taskNameInput'),
      stageInput: $('#taskStageInput'),
      placeSelect: $('#taskPlaceSelect'),
      predecessorSelect: $('#taskPredecessorSelect'),
      closeBtn: $('#taskModalClose'),
      cancelBtn: $('#taskModalCancel'),
      saveBtn: $('#taskModalSave'),
    };

    if (!elements.modal) return;

    elements.closeBtn?.addEventListener('click', close);
    elements.cancelBtn?.addEventListener('click', close);
    elements.saveBtn?.addEventListener('click', save);
    elements.input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        save();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!elements.modal.hidden && e.key === 'Escape') {
        close();
      }
    });
  },
  open,
  close,
};
