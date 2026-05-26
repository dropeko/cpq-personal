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
  console.log('QQP Simplificada state initialized');
}

export const state = {
  getState() {
    return structuredClone(_state);
  },
  initialize: withRecalculateAndNotify(initialize),
  subscribe,
  loadQqpSimplificada: withRecalculateAndNotify(mutations.loadQqpSimplificada),
  updateHeaderInfo: withNotify(mutations.updateHeaderInfo),
  updateConsolidated: withNotify(mutations.updateConsolidated),
  updateVersion: withRecalculateAndNotify(mutations.updateVersion),
  updateCurrentVersionField: withRecalculateAndNotify(mutations.updateCurrentVersionField),
  updateRowField: withRecalculateAndNotify(mutations.updateRowField),
  addRow: withRecalculateAndNotify(mutations.addRow),
  addRowAfter: withRecalculateAndNotify(mutations.addRowAfter),
  removeLastRow: withRecalculateAndNotify(mutations.removeLastRow),
  removeRowAt: withRecalculateAndNotify(mutations.removeRowAt),
  addInteractionNote: withRecalculateAndNotify(mutations.addInteractionNote),
  setInteractionNotes: withRecalculateAndNotify(mutations.setInteractionNotes),
  createNewVersion: withRecalculateAndNotify(mutations.createNewVersion),
  forceRecalculate() {
    recomputeDerivedState();
    notify(_state);
  },
};

window.state = state;
