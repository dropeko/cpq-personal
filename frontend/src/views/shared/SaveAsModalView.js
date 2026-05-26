import { $, $$ } from '../../utils/dom.js';
import { businessService } from '../../services/businessService.js';
import { documentService } from '../../services/documentService.js';
import { getBusinessScope } from '../../utils/businessScope.js';
import { isMine } from '../../utils/misc.js';
import { t } from '../../i18n/index.js';

let elements = {};
let selectedBusinessId = null;
let state = null;

function resolveDocumentPath(type) {
  if (type === 'cronogram') return '/public/cronogram.html';
  if (type === 'tecproposal') return '/public/tecproposal.html';
  if (type === 'qqpsimplificada') return '/public/qqpsimplificada.html';
  if (type === 'ciclofinanceiro') return '/public/ciclofinanceiro.html';
  return '/public/histogram.html';
}

function groupBusinessesByYearAndClient(businesses) {
  const grouped = {};
  businesses.forEach(biz => {
    const year = new Date(biz.createdAt || biz.date).getFullYear();
    const client = biz.client || t('shared.sidebar.client_not_informed');
    if (!grouped[year]) grouped[year] = {};
    if (!grouped[year][client]) grouped[year][client] = [];
    grouped[year][client].push(biz);
  });
  return grouped;
}

function filterBusinessesByScope(businesses) {
  const scope = getBusinessScope();
  if (scope === 'mine') return businesses.filter(isMine);
  return businesses;
}


function renderTree(businesses) {
  const container = elements.tree;
  container.innerHTML = '';
  const grouped = groupBusinessesByYearAndClient(businesses);

  Object.entries(grouped).forEach(([year, clients]) => {
    const yearDiv = document.createElement('div');
    yearDiv.className = 'sb-year-group';

    const yearBtn = document.createElement('button');
    yearBtn.className = 'sb-year-btn is-link';
    yearBtn.innerHTML = `<span class="sb-tree-arrow">&#9654;</span> <span class="sb-tree-label">${year}</span>`;
    yearBtn.setAttribute('aria-expanded', 'false');

    const clientList = document.createElement('div');
    clientList.className = 'sb-client-list';
    clientList.hidden = true;

    yearBtn.addEventListener('click', () => {
      clientList.hidden = !clientList.hidden;
      yearBtn.setAttribute('aria-expanded', String(!clientList.hidden));
      yearBtn.querySelector('.sb-tree-arrow').classList.toggle('expanded', !clientList.hidden);
    });

    Object.entries(clients).forEach(([client, businesses]) => {
      const clientDiv = document.createElement('div');
      clientDiv.className = 'sb-client-group';

      const clientBtn = document.createElement('button');
      clientBtn.className = 'sb-client-btn is-link';
      clientBtn.innerHTML = `<span class="sb-tree-arrow">&#9654;</span> <span class="sb-tree-label">${client}</span>`;
      clientBtn.setAttribute('aria-expanded', 'false');

      const businessList = document.createElement('div');
      businessList.className = 'sb-business-list';
      businessList.hidden = true;

      clientBtn.addEventListener('click', () => {
        businessList.hidden = !businessList.hidden;
        clientBtn.setAttribute('aria-expanded', String(!businessList.hidden));
        clientBtn.querySelector('.sb-tree-arrow').classList.toggle('expanded', !businessList.hidden);
      });

      businesses.forEach(biz => {
        const bizDiv = document.createElement('div');
        bizDiv.className = 'sb-subitem';
        bizDiv.textContent = biz.title || t('shared.untitled');
        bizDiv.tabIndex = 0;
        bizDiv.style.cursor = 'pointer';
        bizDiv.dataset.businessId = biz._id;

        bizDiv.addEventListener('click', () => {
          console.log('Clicked:', biz._id, biz.title);
          $$('.sb-subitem', elements.tree).forEach(el => el.classList.remove('selected'));
          bizDiv.classList.add('selected');
          selectedBusinessId = biz._id;
        });

        businessList.appendChild(bizDiv);
      });

      clientDiv.appendChild(clientBtn);
      clientDiv.appendChild(businessList);
      clientList.appendChild(clientDiv);
    });

    yearDiv.appendChild(yearBtn);
    yearDiv.appendChild(clientList);
    container.appendChild(yearDiv);
  });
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
  elements.modal.hidden = false;
  elements.titleInput.value = state.getState().title || '';
  selectedBusinessId = null;
  clearError();
  businessService.getAll().then((list) => renderTree(filterBusinessesByScope(list || [])));
}

function close() {
  elements.modal.hidden = true;
  clearError();
}

async function saveAs() {
  clearError();
  if (!selectedBusinessId) {
    showError(t('shared.modals.save_as.select_business_to_save'));
    return;
  }
  const newTitle = elements.titleInput.value.trim();
  if (!newTitle) {
    showError(t('shared.modals.save_as.enter_new_document_title'));
    return;
  }
  const currentDoc = state.getState();
  const { _id, access, createdAt, updatedAt, type, ...cleanData } = currentDoc;
  const newDoc = stripInteractionNotesFromVersions({ ...cleanData, title: newTitle, business: selectedBusinessId });
  try {
    const saved = await documentService.createDocument(type, newDoc);
    if (saved && saved._id) {
      window.location.href = `${resolveDocumentPath(type)}?id=${saved._id}`;
    } else {
      showError(t('shared.modals.save_as.error_save_document'));
    }
  } catch (e) {
    showError(t('shared.modals.save_as.error_save_document'));
  }
}

export const SaveAsModalView = {
  initialize(appState) {
    state = appState;
    elements = {
      modal: $('#saveAsModal'),
      tree: $('#saveAsTree'),
      closeBtn: $('#saveAsClose'),
      cancelBtn: $('#saveAsCancel'),
      okBtn: $('#saveAsOk'),
      titleInput: $('#saveAsTitleInput'),
      error: $('#saveAsError'),
      openBtn: $('#saveAsDocumentBtn'),
    };
    if (!elements.modal) return;
    elements.openBtn?.addEventListener('click', open);
    elements.closeBtn?.addEventListener('click', close);
    elements.cancelBtn?.addEventListener('click', close);
    elements.okBtn?.addEventListener('click', saveAs);
    window.addEventListener('keydown', (e) => {
      if (!elements.modal.hidden && e.key === 'Escape') close();
    });
  },
  open,
  close,
};


