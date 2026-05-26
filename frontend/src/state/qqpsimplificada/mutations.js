import { createDefaultRow, getInitialState } from './schema.js';

function normalizeNotes(input) {
  if (Array.isArray(input)) return input;
  return [];
}

function calcFuelFromLegacy(fuelCalc) {
  if (!fuelCalc || typeof fuelCalc !== 'object') return 0;
  const kmPerDay = Number(fuelCalc.kmPerDay) || 0;
  const days = Number(fuelCalc.days) || 0;
  const kmPerLiter = Number(fuelCalc.kmPerLiter) || 0;
  const pricePerLiter = Number(fuelCalc.pricePerLiter) || 0;
  if (kmPerLiter <= 0) return 0;
  return ((kmPerDay * days) / kmPerLiter) * pricePerLiter;
}

function normalizeRow(raw = {}) {
  const defaults = createDefaultRow();
  const legacyFuel = raw?.logistics?.fuelCalc ? calcFuelFromLegacy(raw.logistics.fuelCalc) : null;
  return {
    code: raw.code ?? defaults.code,
    description: raw.description ?? defaults.description,
    labor: {
      baseSalary: raw.labor?.baseSalary ?? defaults.labor.baseSalary,
      chargesPct: raw.labor?.chargesPct ?? defaults.labor.chargesPct,
    },
    logistics: {
      lodging: raw.logistics?.lodging ?? defaults.logistics.lodging,
      vehicleRental: raw.logistics?.vehicleRental ?? defaults.logistics.vehicleRental,
      fuel: raw.logistics?.fuel ?? (legacyFuel ?? defaults.logistics.fuel),
      transfer: raw.logistics?.transfer ?? defaults.logistics.transfer,
      food: raw.logistics?.food ?? defaults.logistics.food,
    },
    supplies: {
      consumables: raw.supplies?.consumables ?? defaults.supplies.consumables,
      lifeInsurance: raw.supplies?.lifeInsurance ?? defaults.supplies.lifeInsurance,
      epi: raw.supplies?.epi ?? defaults.supplies.epi,
      aso: raw.supplies?.aso ?? defaults.supplies.aso,
      healthPlan: raw.supplies?.healthPlan ?? defaults.supplies.healthPlan,
    },
    bdi: {
      isqPct: raw.bdi?.isqPct ?? defaults.bdi.isqPct,
      thirdPct: raw.bdi?.thirdPct ?? defaults.bdi.thirdPct,
    },
  };
}

function normalizeVersion(raw = {}) {
  const defaults = getInitialState().versions[0];
  const rows = Array.isArray(raw.rows) && raw.rows.length
    ? raw.rows.map(normalizeRow)
    : [normalizeRow({
      labor: raw.labor,
      logistics: raw.logistics,
      supplies: raw.supplies,
      bdi: raw.bdi,
    })];

  return {
    _id: raw._id ?? null,
    title: raw.title ?? defaults.title,
    description: raw.description ?? defaults.description,
    others: raw.others ?? {},
    rows,
    interactionNotes: normalizeNotes(
      raw.interactionNotes
      || raw.others?.interactionNotes
      || defaults.interactionNotes
    ),
  };
}

export function loadQqpSimplificada(state, data) {
  if (!data) return;
  const initialState = getInitialState();
  Object.assign(state, initialState);

  state._id = data._id;
  state.title = data.title || '';
  state.description = data.description || '';
  state.type = data.type || 'qqpsimplificada';
  state.owner = data.owner;
  state.date = data.date || initialState.date;
  state.access = data.access || [];
  state.consolidated = data.consolidated ?? null;

  const businessField = data.business ?? data.businessId ?? {};
  state.business._id = data.business?._id || businessField._id || data.businessId || '';
  state.business.client = data.business?.client || businessField.client || '';
  state.business.title = data.business?.title || businessField.title || '';

  const rawVersions = Array.isArray(data.versions) ? data.versions : [];
  state.versions = rawVersions.length ? rawVersions.map(normalizeVersion) : [normalizeVersion()];
  const lastIndex = rawVersions.length ? rawVersions.length - 1 : 0;
  state.selectedVersionIndex = lastIndex >= 0 ? lastIndex : 0;
  state.derived = {};
}

export function updateHeaderInfo(state, key, value) {
  if (state[key] !== value) {
    state[key] = value;
  }
}

export function updateConsolidated(state, value) {
  state.consolidated = value;
}

export function updateVersion(state, newIndex) {
  if (Number.isInteger(newIndex) && newIndex >= 0 && newIndex < state.versions.length) {
    state.selectedVersionIndex = newIndex;
  }
}

export function updateCurrentVersionField(state, { path, value }) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  let obj = version;
  for (let i = 0; i < path.length - 1; i += 1) {
    if (!obj[path[i]]) obj[path[i]] = {};
    obj = obj[path[i]];
  }
  obj[path[path.length - 1]] = value;
}

export function updateRowField(state, { rowIndex, path, value }) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version || !Array.isArray(version.rows)) return;
  const row = version.rows[rowIndex];
  if (!row) return;
  let obj = row;
  for (let i = 0; i < path.length - 1; i += 1) {
    if (!obj[path[i]]) obj[path[i]] = {};
    obj = obj[path[i]];
  }
  obj[path[path.length - 1]] = value;
}

export function addInteractionNote(state, payload) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  if (!Array.isArray(version.interactionNotes)) version.interactionNotes = [];
  const id = String(payload?.id || '').trim() || `note_${Date.now().toString(36)}_${version.interactionNotes.length + 1}`;
  const note = {
    id,
    author: payload?.author || 'Usuario',
    content: payload?.content || '',
    createdAt: payload?.createdAt || new Date().toISOString(),
  };
  version.interactionNotes.push(note);
  if (!version.others) version.others = {};
  if (!Array.isArray(version.others.interactionNotes)) {
    version.others.interactionNotes = [];
  }
  version.others.interactionNotes.push(note);
}

export function setInteractionNotes(state, nextNotes = []) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  const normalized = normalizeNotes(nextNotes);
  version.interactionNotes = normalized;
  if (!version.others) version.others = {};
  version.others.interactionNotes = normalized;
}

export function addRow(state) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  if (!Array.isArray(version.rows)) version.rows = [];
  if (version.rows.length === 0) {
    version.rows.push(normalizeRow());
    return;
  }
  const lastRow = version.rows[version.rows.length - 1];
  const clone = JSON.parse(JSON.stringify(lastRow));
  version.rows.push(normalizeRow(clone));
}

export function addRowAfter(state, index) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  if (!Array.isArray(version.rows)) version.rows = [];
  const safeIndex = Number.isInteger(index) ? index : version.rows.length - 1;
  const baseRow = version.rows[safeIndex] || version.rows[version.rows.length - 1] || normalizeRow();
  const clone = JSON.parse(JSON.stringify(baseRow));
  const insertAt = Math.min(version.rows.length, Math.max(0, safeIndex + 1));
  version.rows.splice(insertAt, 0, normalizeRow(clone));
}

export function removeLastRow(state) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version || !Array.isArray(version.rows)) return;
  if (version.rows.length <= 1) return;
  version.rows.pop();
}

export function removeRowAt(state, index) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version || !Array.isArray(version.rows)) return;
  if (version.rows.length <= 1) return;
  const safeIndex = Number.isInteger(index) ? index : version.rows.length - 1;
  if (safeIndex < 0 || safeIndex >= version.rows.length) return;
  version.rows.splice(safeIndex, 1);
}

export function createNewVersion(state, payload) {
  const base = state.versions[state.selectedVersionIndex];
  if (!base) return;
  const clone = normalizeVersion(JSON.parse(JSON.stringify(base)));
  clone._id = null;
  clone.title = payload?.title || '';
  state.versions.push(clone);
  state.selectedVersionIndex = state.versions.length - 1;
}

