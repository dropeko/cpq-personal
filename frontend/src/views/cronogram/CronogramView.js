import { $ } from '../../utils/dom.js';
import { storageGet, storageSet } from '../../utils/storage.js';
import { state } from '../../state/cronogram/index.js';
import { buildStageIndex, formatTaskLabel } from '../../utils/cronogramTasks.js';

const LS_GANTT = 'cpq_gantt_opts_v1';

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fmtDDMM(d) {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getGanttOpts() {
  try {
    return JSON.parse(storageGet(LS_GANTT)) || {};
  } catch {
    return {};
  }
}

function setGanttOpts(opts) {
  storageSet(LS_GANTT, JSON.stringify(opts || {}));
}

function calcTaskDays(rowId, cols, cellDays, mode) {
  const arr = cols.map(c => Number(cellDays[rowId]?.[c.id] || 0));
  if (!arr.length) return 0;
  const sum = arr.reduce((a, b) => a + b, 0);
  const mx = Math.max(...arr);
  return mode === 'sum' ? sum : mx;
}

function buildPlan(baseDate, rows, cols, cellDays, mode) {
  const tasks = [];
  const rowById = new Map(rows.map(row => [row.id, row]));
  const daysById = new Map();
  const baseStartById = new Map();
  let cursor = 0;
  rows.forEach((row) => {
    const d = calcTaskDays(row.id, cols, cellDays, mode);
    daysById.set(row.id, d);
    baseStartById.set(row.id, cursor);
    const end = Math.max(cursor + d - 1, cursor);
    cursor = end + 1;
  });

  const taskById = new Map();
  const visiting = new Set();

  const resolveTask = (row) => {
    if (!row) return null;
    if (taskById.has(row.id)) return taskById.get(row.id);
    if (visiting.has(row.id)) {
      const d = daysById.get(row.id) ?? 0;
      const fallbackStart = baseStartById.get(row.id) ?? 0;
      const fallbackEnd = Math.max(fallbackStart + d - 1, fallbackStart);
      const fallback = { id: row.id, name: row.name, days: d, start: fallbackStart, end: fallbackEnd, predecessor: null };
      taskById.set(row.id, fallback);
      return fallback;
    }
    visiting.add(row.id);
    const d = daysById.get(row.id) ?? 0;
    let start = baseStartById.get(row.id) ?? 0;
    const predecessorId = String(row.predecessor || '').trim();
    if (predecessorId && predecessorId !== row.id) {
      const predRow = rowById.get(predecessorId);
      const predTask = resolveTask(predRow);
      if (predTask) start = predTask.end + 1;
    }
    const end = Math.max(start + d - 1, start);
    const task = { id: row.id, name: row.name, days: d, start, end, predecessor: predecessorId || null };
    taskById.set(row.id, task);
    visiting.delete(row.id);
    return task;
  };

  rows.forEach((row) => {
    tasks.push(resolveTask(row));
  });

  const totalDays = Math.max(tasks.reduce((max, task) => Math.max(max, (task?.end ?? 0) + 1), 1), 1);
  return { tasks, totalDays, baseDate };
}

let elements = {};
let lastState = null;

function renderGantt(currentState) {
  const {
    gantt,
    baseInput,
    modeSel,
    zoomRange,
    scale,
    rowsHost,
    headerSel,
    weekLenSel,
    weekLenWrap,
  } = elements;

  if (!gantt || !baseInput || !modeSel || !zoomRange || !scale || !rowsHost) return;

  const opts = getGanttOpts();
  const version = currentState.versions[currentState.selectedVersionIndex];
  const grid = version.grid || {};

  const baseValue = grid.baseDate || opts.baseDate || iso(new Date());
  baseInput.value = baseValue;
  modeSel.value = grid.durationMode || opts.mode || 'max';
  if (!zoomRange.value) zoomRange.value = String(opts.zoom || 28);

  const headerMode = headerSel?.value || opts.header || 'day';
  const weekLen = Number((weekLenSel?.value) || opts.weekLen || 7);

  if (weekLenWrap) weekLenWrap.style.display = headerMode === 'week' ? '' : 'none';

  gantt.style.setProperty('--cell', `${Number(zoomRange.value || 28)}px`);
  const zoomVal = document.getElementById('g_zoom_val');
  if (zoomVal) zoomVal.textContent = `${Number(zoomRange.value || 28)}px`;

  const baseDate = new Date(baseValue + 'T00:00:00');
  const planCols = (grid.cols || []).filter(col => col?.kind !== 'otherCost');
  const plan = currentState.derived?.plan || buildPlan(
    baseDate,
    grid.rows || [],
    planCols,
    grid.cellDays || {},
    modeSel.value
  );
  const stageIndex = buildStageIndex(grid.rows || []);
  const labelById = new Map((grid.rows || []).map(row => [row.id, formatTaskLabel(row, stageIndex)]));

  scale.innerHTML = '';
  if (headerMode === 'day') {
    for (let i = 0; i < plan.totalDays; i++) {
      const d = addDays(baseDate, i);
      const div = document.createElement('div');
      div.className = 'day';
      const wd = d.getDay();
      if (wd === 0 || wd === 6) div.classList.add('weekend');
      div.textContent = fmtDDMM(d);
      scale.appendChild(div);
    }
  } else if (headerMode === 'week') {
    const bucket = (weekLen === 5 ? 5 : 7);
    const buckets = Math.ceil(plan.totalDays / bucket);
    for (let b = 0; b < buckets; b++) {
      const span = Math.min(bucket, plan.totalDays - b * bucket);
      const div = document.createElement('div');
      div.className = 'day';
      div.style.gridColumn = `span ${span}`;
      div.textContent = `Semana ${b + 1}`;
      scale.appendChild(div);
    }
  } else {
    const bucket = 30;
    const buckets = Math.ceil(plan.totalDays / bucket);
    for (let m = 0; m < buckets; m++) {
      const span = Math.min(bucket, plan.totalDays - m * bucket);
      const div = document.createElement('div');
      div.className = 'day';
      div.style.gridColumn = `span ${span}`;
      div.textContent = `Mes ${m + 1}`;
      scale.appendChild(div);
    }
  }

  rowsHost.innerHTML = '';
  if (plan.tasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.style.padding = '12px';
    empty.textContent = 'Nenhuma tarefa adicionada ainda.';
    rowsHost.appendChild(empty);
    return;
  }

  for (const t of plan.tasks) {
    const row = document.createElement('div');
    row.className = 'g-row';

    const label = document.createElement('div');
    label.className = 'label';
    label.textContent = labelById.get(t.id) || t.name || 'Tarefa';
    row.appendChild(label);

    const track = document.createElement('div');
    track.className = 'track';

    const gridEl = document.createElement('div');
    gridEl.className = 'grid';
    for (let i = 0; i < plan.totalDays; i++) gridEl.appendChild(document.createElement('div'));
    track.appendChild(gridEl);

    if (t.days > 0) {
      const bar = document.createElement('div');
      bar.className = 'g-bar';
      bar.style.left = `calc(${t.start} * var(--cell))`;
      bar.style.width = `calc(${t.days} * var(--cell))`;
      const txt = document.createElement('div');
      txt.className = 'txt';
      txt.textContent = `${t.days} dia${t.days > 1 ? 's' : ''}`;
      bar.appendChild(txt);
      track.appendChild(bar);
    }

    row.appendChild(track);
    rowsHost.appendChild(row);
  }

  setGanttOpts({
    baseDate: baseInput.value,
    mode: modeSel.value,
    zoom: Number(zoomRange.value || 28),
    header: headerMode,
    weekLen,
  });
}

function wireGanttControls() {
  const baseInput = document.getElementById('g_baseDate');
  const modeSel = document.getElementById('g_mode');
  const zoomRange = document.getElementById('g_zoom');
  const reloadBtn = document.getElementById('g_reload');
  const headerSel = document.getElementById('g_header');
  const weekLenSel = document.getElementById('g_weekLen');
  const weekLenWrap = document.getElementById('g_weekLen_wrap');
  const zoomVal = document.getElementById('g_zoom_val');

  if (!baseInput || !modeSel || !zoomRange) return;

  const opts = getGanttOpts();
  if (headerSel) headerSel.value = opts.header || headerSel.value || 'day';
  if (weekLenSel) weekLenSel.value = String(opts.weekLen || weekLenSel.value || 7);
  if (weekLenWrap) weekLenWrap.style.display = ((headerSel?.value || 'day') === 'week') ? '' : 'none';

  if (!zoomRange.value && typeof opts.zoom !== 'undefined') {
    zoomRange.value = String(opts.zoom);
  }
  if (zoomVal) zoomVal.textContent = `${Number(zoomRange.value || 28)}px`;

  const saveOpts = () => {
    setGanttOpts({
      baseDate: baseInput.value,
      mode: modeSel.value,
      zoom: Number(zoomRange.value || 28),
      header: headerSel?.value || 'day',
      weekLen: Number(weekLenSel?.value || 7),
    });
  };

  baseInput.addEventListener('change', () => {
    state.updateBaseDate(baseInput.value);
    saveOpts();
  });
  modeSel.addEventListener('change', () => {
    state.updateDurationMode(modeSel.value);
    saveOpts();
  });
  zoomRange.addEventListener('input', () => {
    if (zoomVal) zoomVal.textContent = `${Number(zoomRange.value || 28)}px`;
    const gantt = document.getElementById('gantt');
    if (gantt) gantt.style.setProperty('--cell', `${Number(zoomRange.value || 28)}px`);
    saveOpts();
  });
  reloadBtn?.addEventListener('click', () => {
    if (lastState) renderGantt(lastState);
  });
  headerSel?.addEventListener('change', () => {
    if (weekLenWrap) weekLenWrap.style.display = (headerSel.value === 'week') ? '' : 'none';
    saveOpts();
    if (lastState) renderGantt(lastState);
  });
  weekLenSel?.addEventListener('change', () => {
    saveOpts();
    if (lastState) renderGantt(lastState);
  });
}

function render(currentState) {
  lastState = currentState;
  renderGantt(currentState);
}

export const CronogramView = {
  initialize() {
    elements = {
      gantt: $('#gantt'),
      baseInput: $('#g_baseDate'),
      modeSel: $('#g_mode'),
      zoomRange: $('#g_zoom'),
      scale: $('#g_scale'),
      rowsHost: $('#g_rows'),
      headerSel: $('#g_header'),
      weekLenSel: $('#g_weekLen'),
      weekLenWrap: $('#g_weekLen_wrap'),
    };

    if (!elements.gantt) return;
    wireGanttControls();
    state.subscribe(render);
  }
};
