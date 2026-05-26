import { runCalculations } from './calculator.js';
import { getInitialState } from './schema.js';
import { subscribe, notify } from './subscriptions.js';
import * as mutations from './mutations.js';
import { dataService } from '../../services/dataService.js';
import { fetchJSON } from '../../utils/misc.js';

// --- 1. Estado e Assinantes (Subscribers) ---

let _state = getInitialState();
// Para depuração: expõe o estado interno no console do navegador
window._appState = _state;


// --- 2. Funções Internas ---

//Roda todos os cálculos e atualiza os valores derivados no estado.
function recomputeDerivedState() {
  const derived = runCalculations(_state);
  _state.derived = { ..._state.derived, ...derived };
}

// Busca os salários da API e os carrega no estado usando uma mutação pura.
async function loadSalariesIntoState() {
  const salaries = await dataService.getSalaries();
  mutations.loadSalaries(_state, salaries);
}

// Busca os itens padrão do BDI e os carrega no estado usando uma mutação pura.
async function loadBdiItemsIntoState() {
  // This urls can be a api call in the future
  const bdiItems = await fetchJSON('./data/BDI_ITEMS.json', 'itens de BDI');
  if (bdiItems && Array.isArray(bdiItems)) {
    const formattedBdi = bdiItems.map(item => ({
      key: item.key,
      label: item.label,
      value: item.percent
    }));
    mutations.loadBdiItems(_state, formattedBdi);
  }
}

function withNotify(mutationFn) {
  return function (...args) {
    mutationFn(_state, ...args);
    console.log('Forcing notification...');
    notify(_state);
  };
}

function withRecalculateAndNotify(mutationFn) {
  return function (...args) {
    mutationFn(_state, ...args);
    console.log('Forcing recalculation and notification...');
    recomputeDerivedState();
    // saveStateToStorage(); // Salva o estado após recalcular e antes de notificar
    notify(_state);
  };
}

// Inicializa o serviço, carregando o estado e fazendo a primeira notificação.
async function initialize() {
  await loadSalariesIntoState(); // Carrega os salários do Banco de Dados
  await loadBdiItemsIntoState(); // Carrega os itens padrão do Banco de Dados
  console.log('State Initialized:', structuredClone(_state));
}


// --- 3. API Pública do Módulo de Estado ---

export const state = {

  // Retorna uma cópia segura do estado atual.
  getState() {
    return structuredClone(_state);
  },
  initialize: withRecalculateAndNotify(initialize),
  subscribe,
  loadCronogram: withRecalculateAndNotify(mutations.loadCronogram),
  setColumns: withRecalculateAndNotify(mutations.setColumns),
  clearColumns: withRecalculateAndNotify(mutations.clearColumns),
  removeColumn: withRecalculateAndNotify(mutations.removeColumn),
  updateOtherCostColumn: withRecalculateAndNotify(mutations.updateOtherCostColumn),
  addTask: withRecalculateAndNotify(mutations.addTask),
  moveTask: withRecalculateAndNotify(mutations.moveTask),
  addOtherCostColumn: withRecalculateAndNotify(mutations.addOtherCostColumn),
  removeTask: withRecalculateAndNotify(mutations.removeTask),
  clearTasks: withRecalculateAndNotify(mutations.clearTasks),
  addRow: withRecalculateAndNotify(mutations.addRow),
  removeRow: withRecalculateAndNotify(mutations.removeRow),
  updateRowSettings: withRecalculateAndNotify(mutations.updateRowSettings),
  updateRates: withRecalculateAndNotify(mutations.updateRates),
  updateOtherCosts: withRecalculateAndNotify(mutations.updateOtherCosts),
  updateRateio: withRecalculateAndNotify(mutations.updateRateio),
  updateBdi: withRecalculateAndNotify(mutations.updateBdi),
  updateRowLog: withRecalculateAndNotify(mutations.updateRowLog),
  updateGeneralLog: withRecalculateAndNotify(mutations.updateGeneralLog),
  addInteractionNote: withRecalculateAndNotify(mutations.addInteractionNote),
  setInteractionNotes: withRecalculateAndNotify(mutations.setInteractionNotes),
  updateColumnRegime: withRecalculateAndNotify(mutations.updateColumnRegime),
  updateTaskPlace: withRecalculateAndNotify(mutations.updateTaskPlace),
  updateTaskStage: withRecalculateAndNotify(mutations.updateTaskStage),
  updateTaskPredecessor: withRecalculateAndNotify(mutations.updateTaskPredecessor),
  updateTaskName: withRecalculateAndNotify(mutations.updateTaskName),
  updateHoursPerDay: withRecalculateAndNotify(mutations.updateHoursPerDay),
  updateTaskColWidth: withRecalculateAndNotify(mutations.updateTaskColWidth),
  updateDurationMode: withRecalculateAndNotify(mutations.updateDurationMode),
  updatePricingMode: withRecalculateAndNotify(mutations.updatePricingMode),
  updatePricingDays: withRecalculateAndNotify(mutations.updatePricingDays),
  updateBaseDate: withRecalculateAndNotify(mutations.updateBaseDate),
  updatePortalTax: withRecalculateAndNotify(mutations.updatePortalTax), //
  updateLaborChargesPct: withRecalculateAndNotify(mutations.updateLaborChargesPct),
  updateLaborChargeItem: withRecalculateAndNotify(mutations.updateLaborChargeItem),
  resetLaborChargesItems: withRecalculateAndNotify(mutations.resetLaborChargesItems),
  updateVersion: withRecalculateAndNotify(mutations.updateVersion),
  updateCell: withRecalculateAndNotify(mutations.updateCell),
  updateHeaderInfo: withNotify(mutations.updateHeaderInfo),
  updateConsolidated: withNotify(mutations.updateConsolidated),
  updateAccessList: (...args) => mutations.updateAccessList(_state, ...args),
  createNewVersion: withRecalculateAndNotify(mutations.createNewVersion),
  forceRecalculate() {
    recomputeDerivedState();
    notify(_state);
  },
};

// Para depuração: expõe o estado interno no console do navegador
window.state = state;

