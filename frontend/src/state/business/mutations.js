import { getInitialState } from './schema.js';

export function resetBusinessState(state) {
  const initialState = getInitialState();
  Object.assign(state, initialState);
}

export function loadBusinessForecast(state, payload = {}) {
  const initialState = getInitialState();
  Object.assign(state, initialState);

  state.businessId = payload.businessId ?? state.businessId;
  state.title = payload.title ?? state.title;
  state.client = payload.client ?? state.client;
  state.date = payload.date ?? state.date;

  const forecast = payload.forecast || {};
  state.forecast = {
    ...initialState.forecast,
    ...forecast,
    values: forecast.values ? structuredClone(forecast.values) : {},
  };

  state.updatedAt = new Date().toISOString();
}

export function updateBusinessMeta(state, payload = {}) {
  if (payload.title !== undefined) state.title = payload.title;
  if (payload.client !== undefined) state.client = payload.client;
  if (payload.date !== undefined) state.date = payload.date;
  if (payload.businessId !== undefined) state.businessId = payload.businessId;
  state.updatedAt = new Date().toISOString();
}

export function updateForecastSettings(state, payload = {}) {
  if (!state.forecast) state.forecast = getInitialState().forecast;
  if (payload.startMonth !== undefined) state.forecast.startMonth = payload.startMonth;
  if (payload.duration !== undefined) state.forecast.duration = payload.duration;
  if (payload.manual !== undefined) state.forecast.manual = payload.manual;
  state.updatedAt = new Date().toISOString();
}

export function updateForecastValues(state, values = {}) {
  if (!state.forecast) state.forecast = getInitialState().forecast;
  state.forecast.values = structuredClone(values);
  state.updatedAt = new Date().toISOString();
}

export function updateForecastCell(state, payload = {}) {
  if (!state.forecast) state.forecast = getInitialState().forecast;
  const { code, monthIndex, value } = payload;
  if (!code && code !== 0) return;
  const index = Number(monthIndex);
  if (!Number.isFinite(index) || index < 0) return;
  if (!state.forecast.values) state.forecast.values = {};
  if (!Array.isArray(state.forecast.values[code])) {
    state.forecast.values[code] = [];
  }
  state.forecast.values[code][index] = value;
  state.updatedAt = new Date().toISOString();
}
