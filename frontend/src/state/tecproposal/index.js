import { getInitialState } from './schema.js';
import { subscribe, notify } from './subscriptions.js';
import * as mutations from './mutations.js';

let _state = getInitialState();


export const state = {
  // Permite que um componente (View) se inscreva para receber atualizações.
  subscribe,

  async initialize() {
    console.log('State Initialized:', structuredClone(_state));
    notify(_state);
  },

  loadTecProposal(tecProposalData) {
    mutations.loadTecProposal(_state, tecProposalData);
    console.log('State loaded from database/file');
    notify(_state);
  },

  // Retorna uma cópia segura do estado atual.
  getState() {
    return structuredClone(_state);
  },

  switchVersion(newIndex) {
    mutations.switchVersion(_state, newIndex);
    notify(_state);
  },

  updateBaseDate(date) {
    mutations.updateBaseDate(_state, date);
    notify(_state);
  },

  updateHeaderInfo(key, value) {
    mutations.updateHeaderInfo(_state, { key, value });
    notify(_state);
  },

  updateCurrentVersionField(path, value) {
    mutations.updateCurrentVersionField(_state, { path, value });
    notify(_state);
  },

  updateVersion(versionIndex) {
    mutations.updateVersion(_state, versionIndex);
    notify(_state);
  },

  createNewVersion() {
    mutations.createNewVersion(_state);
    const newIndex = (_state.versions || []).length - 1;
    mutations.updateVersion(_state, newIndex);
    notify(_state);
  },

  updateAccessList(newAccessList) {
    mutations.updateAccessList(_state, newAccessList);
    notify(_state);
  },

  addInteractionNote(payload) {
    mutations.addInteractionNote(_state, payload);
    notify(_state);
  },

  setInteractionNotes(nextList) {
    mutations.setInteractionNotes(_state, nextList);
    notify(_state);
  }
};

// Para depuração: expõe o estado interno no console do navegador
window.state = state;
