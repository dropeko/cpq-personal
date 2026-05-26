import { $ } from '../../utils/dom.js';
import { getFullName } from '../../utils/misc.js';
import { documentService } from '../../services/documentService.js';
import { t } from '../../i18n/index.js';

let elements = {};

function extractYear(dateStr) {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) return String(parsed.getFullYear());
  const match = String(dateStr).match(/^(\d{4})/);
  return match ? match[1] : '';
}

function setCrumbText(el, value, fallback) {
  if (!el) return;
  el.textContent = value || fallback;
}

function setBusinessLink(businessId, businessTitle) {
  if (!elements.crumbBusiness) return;
  if (businessId) {
    elements.crumbBusiness.href = `/public/business.html?id=${businessId}`;
    elements.crumbBusiness.classList.remove('disabled');
    elements.crumbBusiness.removeAttribute('aria-disabled');
    elements.crumbBusiness.setAttribute('title', t('shared.header.back_to_business_with_name', { name: businessTitle || '' }).trim());
  } else {
    elements.crumbBusiness.removeAttribute('href');
    elements.crumbBusiness.classList.add('disabled');
    elements.crumbBusiness.setAttribute('aria-disabled', 'true');
    elements.crumbBusiness.removeAttribute('title');
  }
}

function resolveConsolidatedId(consolidated) {
  if (typeof consolidated === 'string') return consolidated;
  if (consolidated && typeof consolidated === 'object' && consolidated._id) return consolidated._id;
  return null;
}

async function renderBreadcrumb(currentState) {
  if (!elements.breadcrumb) return;

  const year = extractYear(currentState.date);
  const clientName = currentState.business.client || t('shared.header.client');
  const businessTitle = currentState.business.title || t('shared.header.business');
  const proposalTitle = currentState.title || t('shared.header.proposal');
  const businessId = currentState.business._id;

  setCrumbText(elements.crumbYear, year || t('shared.header.year'), t('shared.header.year'));
  setCrumbText(elements.crumbClient, clientName, t('shared.header.client'));
  setCrumbText(elements.crumbBusiness, businessTitle, t('shared.header.business'));
  setCrumbText(elements.crumbProposal, proposalTitle, t('shared.header.proposal'));
  setBusinessLink(businessId, businessTitle);
  elements.breadcrumb.hidden = false;
}

function render(currentState) {
  if (elements.titleInput) {
    elements.titleInput.value = currentState.title || '';
  }

  if (elements.clientField) {
    elements.clientField.textContent = currentState.business.client || t('shared.nc');
  }
  if (elements.businessField) {
    elements.businessField.textContent = currentState.business.title || t('shared.nc');
  }

  if (elements.dateInput && currentState.date) {
    elements.dateInput.value = currentState.date.substring(0, 10);
  }

  if (elements.ownerField) {
    elements.ownerField.textContent = getFullName(currentState.owner) || '';
  }

  if (elements.consolidatedToggle) {
    const currentVersionId = currentState.versions?.[currentState.selectedVersionIndex]?._id;
    const consolidatedId = resolveConsolidatedId(currentState.consolidated);
    const isConsolidated = consolidatedId
      ? String(consolidatedId) === String(currentVersionId)
      : Boolean(currentState.consolidated);
    elements.consolidatedToggle.checked = isConsolidated;
    if (elements.consolidatedLabel) {
      elements.consolidatedLabel.textContent = isConsolidated ? t('shared.header.enabled') : t('shared.header.disabled');
      elements.consolidatedLabel.style.color = isConsolidated ? '#16a34a' : '#dc2626';
    }
  }

  renderBreadcrumb(currentState).catch((error) => {
    console.warn('[HeaderView] Failed to render breadcrumb:', error);
  });
}

export const HeaderView = {
  initialize(state) {
    elements = {
      titleInput: $('#proposalTitle'),
      clientField: $('#businessClient'),
      businessField: $('#businessTitle'),
      ownerField: $('#proposalOwner'),
      dateInput: $('#proposalDate'),
      consolidatedToggle: $('#consolidatedToggle'),
      consolidatedLabel: $('#consolidatedLabel'),
      breadcrumb: $('#docBreadcrumb'),
      crumbYear: $('#crumbYear'),
      crumbClient: $('#crumbClient'),
      crumbBusiness: $('#crumbBusiness'),
      crumbProposal: $('#crumbProposal'),
    };

    if (!elements.titleInput) return;

    state.subscribe(render);

    elements.titleInput.addEventListener('change', (e) => {
      state.updateHeaderInfo('title', e.target.value);
    });
    elements.dateInput.addEventListener('change', (e) => {
      state.updateHeaderInfo('date', e.target.value);
    });
    elements.consolidatedToggle?.addEventListener('change', async (e) => {
      const val = e.target.checked;
      const snapshot = state.getState();
      const currentVersionId = snapshot.versions?.[snapshot.selectedVersionIndex]?._id;
      const prev = snapshot.consolidated;
      if (val && !currentVersionId) {
        e.target.checked = false;
        return;
      }
      const nextConsolidated = val ? currentVersionId : false;
      state.updateConsolidated(nextConsolidated);
      const currentId = snapshot._id;
      if (!currentId) return;
      try {
        const payload = state.getState();
        await documentService.updateDocument(currentId, { ...payload, consolidated: nextConsolidated });
      } catch (err) {
        console.warn('[HeaderView] Failed to save consolidated state', err);
        state.updateConsolidated(prev);
        if (elements.consolidatedLabel) {
          const prevId = resolveConsolidatedId(prev);
          const isPrevConsolidated = prevId
            ? String(prevId) === String(currentVersionId)
            : Boolean(prev);
          elements.consolidatedLabel.textContent = isPrevConsolidated ? t('shared.header.enabled') : t('shared.header.disabled');
          elements.consolidatedLabel.style.color = isPrevConsolidated ? '#16a34a' : '#dc2626';
        }
        e.target.checked = Boolean(prev);
        alert(t('shared.header.error_save_consolidated'));
      }
    });

    window.addEventListener('i18n:locale-changed', () => {
      render(state.getState());
    });
  },
};
