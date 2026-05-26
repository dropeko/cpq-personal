import { runCalculations } from './calculator.js';
import { getInitialState } from './schema.js';
import { subscribe, notify } from './subscriptions.js';
import * as mutations from './mutations.js';

let _state = getInitialState();
window._appState = _state;

function recomputeDerivedState() {
  const derived = runCalculations(_state);
  _state.derived = { ..._state.derived, ...derived };
}

function withNotify(mutationFn) {
  return function (...args) {
    mutationFn(_state, ...args);
    notify(_state);
  };
}

function withRecalculateAndNotify(mutationFn) {
  return function (...args) {
    mutationFn(_state, ...args);
    recomputeDerivedState();
    notify(_state);
  };
}

async function initialize() {
  console.log('Ciclo financeiro state initialized');
}

export const state = {
  getState() {
    return structuredClone(_state);
  },
  initialize: withRecalculateAndNotify(initialize),
  subscribe,
  loadCicloFinanceiro: withRecalculateAndNotify(mutations.loadCicloFinanceiro),
  updateHeaderInfo: withNotify(mutations.updateHeaderInfo),
  updateConsolidated: withNotify(mutations.updateConsolidated),
  updateVersion: withRecalculateAndNotify(mutations.updateVersion),
  setCostPlanningLink: withRecalculateAndNotify(mutations.setCostPlanningLink),
  setAccountControlMatrix: withRecalculateAndNotify(mutations.setAccountControlMatrix),
  updateGlobalParam: withRecalculateAndNotify(mutations.updateGlobalParam),
  updatePriceSimulationField: withRecalculateAndNotify(mutations.updatePriceSimulationField),
  addCostItem: withRecalculateAndNotify(mutations.addCostItem),
  removeCostItem: withRecalculateAndNotify(mutations.removeCostItem),
  updateCostField: withRecalculateAndNotify(mutations.updateCostField),
  addRevenueItem: withRecalculateAndNotify(mutations.addRevenueItem),
  removeRevenueItem: withRecalculateAndNotify(mutations.removeRevenueItem),
  updateRevenueField: withRecalculateAndNotify(mutations.updateRevenueField),
  addInteractionNote: withRecalculateAndNotify(mutations.addInteractionNote),
  setInteractionNotes: withRecalculateAndNotify(mutations.setInteractionNotes),
  createNewVersion: withRecalculateAndNotify(mutations.createNewVersion),
  forceRecalculate() {
    recomputeDerivedState();
    notify(_state);
  },
};

window.state = state;
