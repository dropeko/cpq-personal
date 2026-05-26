import { getInitialState } from './schema.js';
import { subscribe, notify } from './subscriptions.js';
import * as mutations from './mutations.js';

let _state = getInitialState();
window._businessState = _state;

function withNotify(mutationFn) {
  return function (...args) {
    mutationFn(_state, ...args);
    notify(_state);
  };
}

export const state = {
  getState() {
    return structuredClone(_state);
  },
  subscribe,
  reset: withNotify(mutations.resetBusinessState),
  loadBusinessForecast: withNotify(mutations.loadBusinessForecast),
  updateBusinessMeta: withNotify(mutations.updateBusinessMeta),
  updateForecastSettings: withNotify(mutations.updateForecastSettings),
  updateForecastValues: withNotify(mutations.updateForecastValues),
  updateForecastCell: withNotify(mutations.updateForecastCell),
};

window.businessState = state;
