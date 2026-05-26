import { $, $$ } from '../../utils/dom.js';
import { apiService } from '../../services/apiService.js';
import { documentService } from '../../services/documentService.js';
import { t } from '../../i18n/index.js';

let elements = {}; // moved to module scope and assigned in initialize()
let allUsers = [];
let accessSet = new Set();
let state = null;

async function getUsers() {
  return await apiService.user('/info', { method: 'GET' });
}

async function render(stateData) {
  if (!allUsers.length) {
    allUsers = await getUsers();
  }
  accessSet = new Set(stateData.access || []);
  accessSet.add(stateData.owner._id); // Ensure owner always has access
  elements.accessList.innerHTML = '';
  allUsers.forEach(user => {
    const li = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = user._id;
    checkbox.checked = accessSet.has(user._id);
    if (user._id === stateData.owner._id) {
      checkbox.disabled = true; // Owner cannot be unchecked
    } else {
      checkbox.addEventListener('change', (e) => {
        if (e.target.checked) {
          accessSet.add(user._id);
        } else {
          accessSet.delete(user._id);
        }
      });
    }
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(` ${user.firstName} ${user.lastName}`));
    li.appendChild(label);
    elements.accessList.appendChild(li);
  });
}

async function save() {
  try {
    const accessList = Array.from(accessSet);
    const histogramId = state.getState()._id;
    const newState = { ...state.getState(), access: accessList };
    await documentService.updateDocument(histogramId, newState);
    state.updateAccessList(accessList);
    close();
  } catch (error) {
    console.error('[AccessModalView] Falha ao salvar alteraÃ§Ãµes de acesso:', error);
    elements.errorMsg.hidden = false;
    elements.errorMsg.textContent = t('shared.modals.access.error_save_changes');
  }
}

function open() {
  elements.errorMsg.hidden = true;
  if (!elements.modal) return;
  render(state.getState());
  elements.modal.hidden = false;
}

function close() {
  if (elements.modal) elements.modal.hidden = true;
}

function reset() {
  // Re-render the list with the original access from state
  render(state.getState());
}

export const AccessModalView = {
  initialize(appState) {
    state = appState || window.state;
    if (!state) return;
    elements = {
      modal: $('#accessModal'),
      openBtn: $('#editAccessBtn'),
      closeBtn: $('#accessClose'),
      okBtn: $('#accessOk'),
      errorMsg: $('#accessError'),
      accessList: $('#accessList'),
      resetBtn: $('#accessReset'),
    };

    if (!elements.modal) return;
    elements.openBtn?.addEventListener('click', open);
    elements.closeBtn?.addEventListener('click', close);
    elements.okBtn?.addEventListener('click', save);
    elements.resetBtn?.addEventListener('click', reset);
    window.addEventListener('keydown', (e) => {
      if (!elements.modal.hidden && e.key === 'Escape') {
        close();
      }
    });
  }
};
