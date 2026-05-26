import { $ } from '../../utils/dom.js';

const elements = {
  card: $('#logisticsCard'),
  container: $('#logSummary'),
};

let state = null;
const GROUP_ORDER = [
  { key: 'lodging', label: 'Hospedagem' },
  { key: 'vehicleRent', label: 'Aluguel de veiculo' },
  { key: 'fuel', label: 'Combustivel' },
  { key: 'transport', label: 'Translado' },
  { key: 'food', label: 'Alimentacao' },
  { key: 'life', label: 'Seguro de vida' },
  { key: 'epi', label: 'EPI' },
  { key: 'aso', label: 'ASO' },
  { key: 'health', label: 'Plano de saude' },
  { key: 'laundry', label: 'Lavanderia' },
];

function money(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function normalizeText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isOfficePlace(place) {
  const normalized = normalizeText(place);
  return ['escritorio', 'office', 'interno', 'interna'].includes(normalized);
}

function resolveLogDays(seedDays, daysInfo) {
  const seedNum = Number(seedDays);
  if (!Number.isFinite(seedNum)) return 0;
  if (Number.isFinite(daysInfo?.daysAll) && seedNum === daysInfo.daysAll) return daysInfo.days;
  return seedNum;
}

function calcColDays(rows, cellDays, colId) {
  let days = 0;
  let daysAll = 0;
  rows.forEach((row) => {
    const value = Number(cellDays?.[row?.id]?.[colId] || 0);
    if (!value) return;
    daysAll += value;
    if (!isOfficePlace(row?.place)) days += value;
  });
  return { days, daysAll };
}

function addGroup(groups, key, value) {
  if (!Number.isFinite(value) || value === 0) return;
  groups[key] = (groups[key] || 0) + value;
}

function matchOtherLabel(label) {
  const text = normalizeText(label);
  if (!text) return '';
  const hasAny = (tokens) => tokens.some(token => text.includes(token));
  if (hasAny(['hosped', 'hotel', 'pousad'])) return 'lodging';
  if (hasAny(['aliment', 'refeic', 'comida'])) return 'food';
  if (hasAny(['combust', 'diesel', 'gasolina'])) return 'fuel';
  if (hasAny(['aluguel', 'locacao', 'loca', 'veiculo', 'carro'])) return 'vehicleRent';
  if (hasAny(['transl', 'transp', 'passag', 'aereo', 'aviao', 'onibus', 'uber', 'taxi', 'viagem', 'desloc'])) return 'transport';
  if (hasAny(['seguro', 'vida'])) return 'life';
  if (hasAny(['epi'])) return 'epi';
  if (hasAny(['aso', 'exame', 'ocupacional', 'admissional', 'demissional', 'periodic'])) return 'aso';
  if (hasAny(['saude', 'plano'])) return 'health';
  if (hasAny(['lavand'])) return 'laundry';
  return '';
}

function buildCronogramGroups(currentState) {
  const version = currentState.versions?.[currentState.selectedVersionIndex];
  const grid = version?.grid || {};
  const rows = Array.isArray(grid.rows) ? grid.rows : [];
  const cols = Array.isArray(grid.cols) ? grid.cols.filter(col => col?.kind !== 'otherCost') : [];
  const cellDays = grid.cellDays || {};
  const rowLog = version?.costs?.rowLog || {};
  const generalItems = version?.costs?.generalLog?.items || [];

  const groups = GROUP_ORDER.reduce((acc, item) => {
    acc[item.key] = 0;
    return acc;
  }, {});
  let other = 0;

  cols.forEach((col) => {
    const key = `col:${col.id}`;
    const gl = rowLog[key];
    if (!gl) return;
    const daysInfo = calcColDays(rows, cellDays, col.id);
    const workers = 1;
    const days = Number(daysInfo?.days) || 0;

    const vehDays = resolveLogDays(gl?.veh?.days, daysInfo);
    const vehRent = (vehDays || 0) * (Number(gl?.veh?.daily) || 0);
    const vehFuel = (() => {
      const km = (Number(gl?.veh?.kmPerDay) || 0) * (vehDays || 0);
      const cons = Number(gl?.veh?.consumption) || 0;
      const fp = Number(gl?.veh?.fuelPrice) || 0;
      return km > 0 && cons > 0 && fp > 0 ? (km / cons) * fp : 0;
    })();
    addGroup(groups, 'vehicleRent', vehRent);
    addGroup(groups, 'fuel', vehFuel);

    const plane = gl?.trans?.plane?.enabled ? (Number(gl.trans.plane.go) || 0) + (Number(gl.trans.plane.back) || 0) : 0;
    const bus = gl?.trans?.bus?.enabled ? (Number(gl.trans.bus.go) || 0) + (Number(gl.trans.bus.back) || 0) : 0;
    const uber = gl?.trans?.uber?.enabled ? (Number(gl.trans.uber.go) || 0) + (Number(gl.trans.uber.back) || 0) : 0;
    addGroup(groups, 'transport', (plane + bus + uber) * workers);

    if (gl?.trans?.car?.enabled) {
      const carRent = (Number(gl.trans.car.days) || 0) * (Number(gl.trans.car.daily) || 0);
      const carFuel = (() => {
        const dist = (Number(gl.trans.car.kmGo) || 0) + (Number(gl.trans.car.kmBack) || 0);
        const cons = Number(gl.trans.car.consumption) || 0;
        const fp = Number(gl.trans.car.fuelPrice) || 0;
        return dist > 0 && cons > 0 && fp > 0 ? (dist / cons) * fp : 0;
      })();
      addGroup(groups, 'vehicleRent', carRent);
      addGroup(groups, 'fuel', carFuel);
    }

    const lodDays = resolveLogDays(gl?.lod?.days, daysInfo);
    const lodging = (lodDays || 0) * (Number(gl?.lod?.daily) || 0) * workers;
    addGroup(groups, 'lodging', lodging);

    const foodDays = resolveLogDays(gl?.food?.days, daysInfo);
    const food = (foodDays || 0) * (Number(gl?.food?.daily) || 0) * workers;
    addGroup(groups, 'food', food);

    const epi = (Number(gl?.indiv?.epiValue) || 0) * workers * days;
    const life = (Number(gl?.indiv?.life) || 0) * workers * days;
    const health = (Number(gl?.indiv?.health) || 0) * workers * days;
    const laundry = (Number(gl?.indiv?.laundry) || 0) * workers * days;
    addGroup(groups, 'epi', epi);
    addGroup(groups, 'life', life);
    addGroup(groups, 'health', health);
    addGroup(groups, 'laundry', laundry);
  });

  generalItems.forEach((item) => {
    if (!item) return;
    const type = item.type;
    const meta = item.meta || {};
    if (type === 'lodging') {
      addGroup(groups, 'lodging', Number(item.subtotal) || 0);
      return;
    }
    if (type === 'vehicle') {
      const days = Number(meta.days) || 0;
      const daily = Number(meta.daily) || 0;
      const count = Number(meta.count) || 1;
      const rent = days * daily * count;
      const fuel = (() => {
        const km = (Number(meta.kmPerDay) || 0) * days;
        const cons = Number(meta.consumption) || 0;
        const fp = Number(meta.fuelPrice) || 0;
        return km > 0 && cons > 0 && fp > 0 ? (km / cons) * fp * count : 0;
      })();
      addGroup(groups, 'vehicleRent', rent);
      addGroup(groups, 'fuel', fuel);
      return;
    }
    if (['plane', 'bus', 'uber'].includes(type)) {
      addGroup(groups, 'transport', Number(item.subtotal) || 0);
      return;
    }
    if (type === 'other') {
      const mapped = matchOtherLabel(item.label);
      if (mapped) addGroup(groups, mapped, Number(item.subtotal) || 0);
      else other += Number(item.subtotal) || 0;
    }
  });

  return { groups, other };
}

function render(currentState) {
  if (!elements.card || !elements.container) return;

  const isCronogram = currentState.type === 'cronogram';
  const headerSpan = elements.card.querySelector('h3 span');

  if (isCronogram) {
    const { groups, other } = buildCronogramGroups(currentState);
    const total = Object.values(groups).reduce((sum, value) => sum + (Number(value) || 0), 0) + (Number(other) || 0);
    if (!total) {
      elements.card.hidden = true;
      return;
    }

    elements.card.hidden = false;
    if (headerSpan) headerSpan.textContent = 'Logistica (individual + geral)';

    const rows = GROUP_ORDER
      .map(item => `<tr><td style="text-align:left">${item.label}</td><td style="text-align:right">${money(groups[item.key] || 0)}</td></tr>`)
      .join('');
    const otherRow = other > 0
      ? `<tr><td style="text-align:left">Outros</td><td style="text-align:right">${money(other)}</td></tr>`
      : '';

    elements.container.innerHTML = `
      <table class="summary" style="margin:0">
        <thead>
          <tr>
            <th style="text-align:left">Tipo</th>
            <th style="text-align:right">Total (R$)</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
          ${otherRow}
          <tr>
            <td style="text-align:left"><b>Total</b></td>
            <td style="text-align:right"><b>${money(total)}</b></td>
          </tr>
        </tbody>
      </table>
    `;
    return;
  }

  const { logisticsBreakdown } = currentState.derived;
  if (!logisticsBreakdown || logisticsBreakdown.length === 0) {
    elements.card.hidden = true;
    return;
  }

  elements.card.hidden = false;

  const tableRows = logisticsBreakdown.map(item => `
    <tr>
      <td style="text-align:left">${item.func}</td>
      <td style="text-align:right">${money(item.vSub)}</td>
      <td style="text-align:right">${money(item.transSub)}</td>
      <td style="text-align:right">${money(item.lSub)}</td>
      <td style="text-align:right">${money(item.fSub)}</td>
      <td style="text-align:right">${money(item.indivSub || 0)}</td>
      <td style="text-align:right"><b>${money(item.sub)}</b></td>
    </tr>
  `).join('');

  elements.container.innerHTML = `
    <table class="summary" style="margin:0">
      <thead>
        <tr>
          <th style="text-align:left">Funcao</th><th>Veiculo (R$)</th><th>Translado (R$)</th>
          <th>Hosp. (R$)</th><th>Aliment. (R$)</th><th>Itens indiv. (R$)</th><th>Subtotal (R$)</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
        <!-- Linha de total geral pode ser adicionada aqui -->
      </tbody>
    </table>
  `;
}

export const LogisticsSummaryView = {
  initialize(appState) {
    console.log('LogisticsSummaryView Initialized.');
    state = appState || window.state;
    if (!state) return;
    state.subscribe(render);
  }
};