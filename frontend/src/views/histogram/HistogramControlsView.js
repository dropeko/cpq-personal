import { $ } from '../../utils/dom.js';
import { state } from '../../state/histogram/index.js';

const elements = {
  // Colunas
  addColBtn: $('#addCol'),
  removeColBtn: $('#removeCol'),
  baseDateInput: $('#baseDate'),
  fillDatesBtn: $('#fillDates'),

  // Turnos
  shDayRadio: $('#shDay'),
  shBothRadio: $('#shBoth'),
  shNightRadio: $('#shNight'),

  // Adicionais
  addNoneCb: $('#addNone'),
  addPericCb: $('#addPericulosidade'),
  addEmbCb: $('#addTrabalhoEmbarcado'),

  // Colunas extras
  extraIntCb: $('#extraIntegracao'),
  extraMobCb: $('#extraMobilizacao'),
  extraDesmobCb: $('#extraDesmobilizacao'),

  // Coluna de funcao
  funcColWidthInput: $('#funcColWidth'),
  grid: $('#grid'),
  zoomRange: $('#histZoomRange'),
  zoomValue: $('#histZoomValue'),
  zoomOutBtn: $('#histZoomOutBtn'),
};

const FUNC_COL_WIDTH_MIN = 160;
const FUNC_COL_WIDTH_MAX = 800;
const FUNC_COL_WIDTH_DEFAULT = 220;
const GRID_ZOOM_MIN = 55;
const GRID_ZOOM_MAX = 100;
const GRID_ZOOM_DEFAULT = 100;

function clampFuncColWidth(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return FUNC_COL_WIDTH_DEFAULT;
  return Math.round(Math.max(FUNC_COL_WIDTH_MIN, Math.min(FUNC_COL_WIDTH_MAX, num)));
}

function applyFuncColWidth(value) {
  const width = clampFuncColWidth(value);
  if (elements.grid) {
    elements.grid.style.setProperty('--func-col-width', `${width}px`);
  }
  if (elements.funcColWidthInput && document.activeElement !== elements.funcColWidthInput) {
    elements.funcColWidthInput.value = String(width);
  }
}

function clampGridZoom(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return GRID_ZOOM_DEFAULT;
  const clamped = Math.max(GRID_ZOOM_MIN, Math.min(GRID_ZOOM_MAX, num));
  return Math.round(clamped / 5) * 5;
}

function applyGridZoom(value) {
  const zoom = clampGridZoom(value);
  if (elements.grid) {
    elements.grid.style.setProperty('--histogram-zoom', String(zoom));
  }
  if (elements.zoomRange && document.activeElement !== elements.zoomRange) {
    elements.zoomRange.value = String(zoom);
  }
  if (elements.zoomValue) {
    elements.zoomValue.textContent = `${zoom}%`;
  }
}

function render(currentState) {
  const { grid } = currentState.versions[currentState.selectedVersionIndex];

  // Update base date input
  if (elements.baseDateInput) {
    elements.baseDateInput.value = grid.baseDate.substring(0, 10);
  }
  // Update shift mode radio buttons
  if (elements.shDayRadio) elements.shDayRadio.checked = grid.shiftMode === 'day';
  if (elements.shBothRadio) elements.shBothRadio.checked = grid.shiftMode === 'both';
  if (elements.shNightRadio) elements.shNightRadio.checked = grid.shiftMode === 'night';

  // Adicionais
  const selectedAdditional = grid.additional || 'none';
  if (elements.addNoneCb) elements.addNoneCb.checked = selectedAdditional === 'none';
  if (elements.addPericCb) elements.addPericCb.checked = selectedAdditional === 'hazard_pay';
  if (elements.addEmbCb) elements.addEmbCb.checked = selectedAdditional === 'offshore_work';

  const extrasVisibility = grid.extrasVisibility || {};
  const showIntegracao = extrasVisibility.integracao !== false;
  const showMobilizacao = extrasVisibility.mobilizacao !== false;
  const showDesmobilizacao = extrasVisibility.desmobilizacao !== false;
  if (elements.extraIntCb) elements.extraIntCb.checked = showIntegracao;
  if (elements.extraMobCb) elements.extraMobCb.checked = showMobilizacao;
  if (elements.extraDesmobCb) elements.extraDesmobCb.checked = showDesmobilizacao;

  applyFuncColWidth(grid.funcColWidth);
  applyGridZoom(grid.zoom);
}

export const GridControlsView = {
  initialize() {
    console.log('GridControlsView Initialized.');
    state.subscribe(render);

    elements.addColBtn?.addEventListener('click', () => state.addColumn());
    elements.removeColBtn?.addEventListener('click', () => state.removeLastColumn());

    // Add event listener for base date input
    elements.baseDateInput?.addEventListener('change', (e) => {
      state.updateBaseDate(e.target.value);
    });

    elements.fillDatesBtn?.addEventListener('click', () => {
      const baseDate = elements.baseDateInput?.value || '';
      state.fillDatesFromBase(baseDate);
    });

    // Add event listeners for shift mode radio buttons
    elements.shDayRadio?.addEventListener('change', () => state.updateShiftMode('day'));
    elements.shBothRadio?.addEventListener('change', () => state.updateShiftMode('both'));
    elements.shNightRadio?.addEventListener('change', () => state.updateShiftMode('night'));

    const selectAdditional = (value) => {
      // Força seleção exclusiva entre os checkboxes
      if (elements.addNoneCb) elements.addNoneCb.checked = value === 'none';
      if (elements.addPericCb) elements.addPericCb.checked = value === 'hazard_pay';
      if (elements.addEmbCb) elements.addEmbCb.checked = value === 'offshore_work';
      state.updateAdditional(value);
    };

    elements.addNoneCb?.addEventListener('change', () => selectAdditional('none'));
    elements.addPericCb?.addEventListener('change', (e) => selectAdditional(e.target.checked ? 'hazard_pay' : 'none'));
    elements.addEmbCb?.addEventListener('change', (e) => selectAdditional(e.target.checked ? 'offshore_work' : 'none'));

    elements.extraIntCb?.addEventListener('change', (e) => state.updateExtrasVisibility('integracao', e.target.checked));
    elements.extraMobCb?.addEventListener('change', (e) => state.updateExtrasVisibility('mobilizacao', e.target.checked));
    elements.extraDesmobCb?.addEventListener('change', (e) => state.updateExtrasVisibility('desmobilizacao', e.target.checked));

    elements.funcColWidthInput?.addEventListener('change', (e) => {
      state.updateFuncColWidth(Number(e.target.value));
    });
    elements.funcColWidthInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.target.blur();
      }
    });

    elements.zoomRange?.addEventListener('input', (e) => {
      const zoom = clampGridZoom(e.target.value);
      applyGridZoom(zoom);
      state.updateGridZoom(zoom);
    });

    elements.zoomOutBtn?.addEventListener('click', () => {
      const current = clampGridZoom(elements.zoomRange?.value);
      const next = clampGridZoom(current - 5);
      applyGridZoom(next);
      state.updateGridZoom(next);
    });
  }
};
