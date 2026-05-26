import { $ } from '../../utils/dom.js';
import { documentService } from '../../services/documentService.js';
import { t } from '../../i18n/index.js';

let elements = {};
let state = null;

function open() {
  if (!elements.modal) return;
  const versions = state.getState().versions || [];
  elements.baseSelect.innerHTML = '';
  versions.forEach((ver, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = t('shared.actions.version_label', {
      index: idx + 1,
      title: ver.title || t('shared.untitled'),
    });
    elements.baseSelect.appendChild(option);
  });
  elements.newName.value = '';
  elements.errorMsg.hidden = true;
  elements.modal.hidden = false;
  elements.newName.focus();
}

function close() {
  if (elements.modal) elements.modal.hidden = true;
}

async function save() {
  const selectedIdx = elements.baseSelect.value;
  const title = elements.newName.value.trim();
  if (!title) {
    elements.errorMsg.textContent = t('shared.modals.new_version.name_required');
    elements.errorMsg.hidden = false;
    return;
  }
  try {
    const currentState = state.getState();
    const documentId = currentState._id;
    const versionId = currentState.versions[selectedIdx]._id;
    await documentService.createDocumentVersion(documentId, {
      versionId,
      title,
    });
    alert(t('shared.modals.new_version.created_success'));
    close();
    location.reload();
  } catch (error) {
    elements.errorMsg.textContent = t('shared.modals.new_version.created_error', { message: error.message });
    elements.errorMsg.hidden = false;
  }
}

export const NewVersionModalView = {
  initialize(appState) {
    state = appState;
    elements = {
      modal: $('#newVersionModal'),
      closeBtn: $('#newVersionClose'),
      cancelBtn: $('#newVersionCancel'),
      okBtn: $('#newVersionOk'),
      baseSelect: $('#newVersionBaseSelect'),
      newName: $('#newVersionName'),
      errorMsg: $('#newVersionError'),
    };

    if (!elements.modal) return;
    elements.closeBtn?.addEventListener('click', close);
    elements.cancelBtn?.addEventListener('click', close);
    elements.okBtn?.addEventListener('click', save);
    window.addEventListener('keydown', (e) => {
      if (!elements.modal.hidden && e.key === 'Escape') close();
    });
  },
  open,
  close,
};
