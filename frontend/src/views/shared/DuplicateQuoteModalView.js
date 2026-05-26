import { $ } from '../../utils/dom.js';
import { documentService } from '../../services/documentService.js';

let elements = {};
let state = null;

function resolveDocumentPath(type) {
  if (type === 'cronogram') return '/public/cronogram.html';
  if (type === 'tecproposal') return '/public/tecproposal.html';
  if (type === 'qqpsimplificada') return '/public/qqpsimplificada.html';
  if (type === 'ciclofinanceiro') return '/public/ciclofinanceiro.html';
  return '/public/histogram.html';
}

function showError(msg) {
  elements.error.textContent = msg;
  elements.error.hidden = false;
}

function clearError() {
  elements.error.textContent = '';
  elements.error.hidden = true;
}

function stripInteractionNotesFromVersions(doc = {}) {
  const versions = Array.isArray(doc.versions) ? doc.versions : null;
  if (!versions) return doc;
  const cleaned = versions.map((version) => {
    const { interactionNotes, interactions, notes, ...rest } = version || {};
    const next = { ...rest };
    if (next.others && typeof next.others === 'object') {
      const { interactionNotes: legacyNotes, ...othersRest } = next.others;
      next.others = othersRest;
    }
    return next;
  });
  return { ...doc, versions: cleaned };
}

function open() {
  if (!elements.modal) return;
  elements.modal.hidden = false;
  const currentState = state.getState();
  elements.titleInput.value = currentState.title || '';
  clearError();
  elements.titleInput.focus();
  elements.titleInput.select();
}

function close() {
  elements.modal.hidden = true;
  clearError();
}

async function duplicate() {
  clearError();
  const newTitle = elements.titleInput.value.trim();
  if (!newTitle) {
    showError('Digite um titulo para a nova cotacao.');
    return;
  }
  const currentDoc = state.getState();
  const businessId = currentDoc.business?._id || currentDoc.businessId || currentDoc.business;
  if (!businessId) {
    showError('Nao foi possivel identificar o negocio da cotacao.');
    return;
  }
  const { _id, access, createdAt, updatedAt, type, ...cleanData } = currentDoc;
  const newDoc = stripInteractionNotesFromVersions({ ...cleanData, title: newTitle, business: businessId });
  try {
    const saved = await documentService.createDocument(type, newDoc);
    if (saved && saved._id) {
      window.location.href = `${resolveDocumentPath(type)}?id=${saved._id}`;
      return;
    }
    showError('Erro ao duplicar o documento.');
  } catch (e) {
    showError('Erro ao duplicar o documento.');
  }
}

export const DuplicateQuoteModalView = {
  initialize(appState) {
    state = appState;
    elements = {
      modal: $('#duplicateQuoteModal'),
      closeBtn: $('#duplicateQuoteClose'),
      cancelBtn: $('#duplicateQuoteCancel'),
      okBtn: $('#duplicateQuoteOk'),
      titleInput: $('#duplicateQuoteTitleInput'),
      error: $('#duplicateQuoteError'),
      openBtn: $('#duplicateQuoteBtn'),
    };
    if (!elements.modal) return;
    elements.openBtn?.addEventListener('click', open);
    elements.closeBtn?.addEventListener('click', close);
    elements.cancelBtn?.addEventListener('click', close);
    elements.okBtn?.addEventListener('click', duplicate);
    window.addEventListener('keydown', (e) => {
      if (!elements.modal.hidden && e.key === 'Escape') close();
    });
  },
  open,
  close,
};


