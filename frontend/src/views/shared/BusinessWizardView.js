import { $ } from '../../utils/dom.js';
import { businessService } from '../../services/businessService.js';
import { ploomesService } from '../../services/ploomesService.js';
import { getLocale, t } from '../../i18n/index.js';

const crmState = {
  loaded: false,
  loading: false,
  clients: [],
  deals: [],
};

let elements = {};

function mapElements() {
  elements = {
    modal: $('#createWizard'),
    form: $('#simpleWizardForm'),
    clientInput: $('#wizardClient'),
    titleInput: $('#wizardTitleInput'),
    yearInput: $('#wizardYear'),
    descInput: $('#wizardDescription'),
    allowNoCrmToggle: $('#wizardAllowNoCrm'),
    cancelBtn: $('#wizardCancelBtn'),
    createBtn: $('#wizardCreateBtn'),
    clientList: $('#wizardClientOptions'),
    dealList: $('#wizardDealOptions'),
    clientStatus: $('#wizardClientStatus'),
    dealStatus: $('#wizardDealStatus'),
  };
}

function formatCurrencyValue(value) {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'BRL' }).format(value);
}

function setStatusMessage(el, message, isError = false) {
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? '#b00020' : '';
}

function populateDatalist(datalistEl, items, buildLabel) {
  if (!datalistEl) return;
  datalistEl.innerHTML = '';
  items.forEach((item) => {
    const option = document.createElement('option');
    const label = buildLabel(item);
    if (label && typeof label === 'object') {
      option.value = label.value ?? '';
      if (label.label) option.label = label.label;
    } else {
      option.value = label;
    }
    option.dataset.id = item.id;
    datalistEl.appendChild(option);
  });
}

function findSelectedItem(datalistEl, items, value) {
  if (!datalistEl || !value) return null;
  const options = Array.from(datalistEl.options || datalistEl.children || []);
  const match = options.find((opt) => opt.value === value);
  if (!match?.dataset?.id) return null;
  return items.find((item) => String(item.id) === match.dataset.id) || null;
}

function updateDealOptionsForClient(clientId, { resetDealInput = true } = {}) {
  if (!elements.dealList) return;
  const source = crmState.deals || [];
  const filtered = clientId
    ? source.filter((deal) => String(deal.contactId || '') === String(clientId))
    : source;

  populateDatalist(
    elements.dealList,
    filtered,
    (deal) => ({
      value: deal.title,
      label: [
        deal.title,
        deal.contactName ? `${t('shared.sidebar.client_label')}: ${deal.contactName}` : null,
        Number.isFinite(deal.amount) ? `${t('shared.sidebar.value_label')}: ${formatCurrencyValue(deal.amount)}` : null,
      ].filter(Boolean).join(' | '),
    }),
  );

  if (elements.dealStatus) {
    const label = clientId
      ? t('shared.sidebar.wizard.crm_client_deals_loaded', { count: filtered.length })
      : t('shared.sidebar.wizard.crm_deals_loaded', { count: filtered.length });
    setStatusMessage(elements.dealStatus, label);
  }

  if (elements.titleInput && resetDealInput) {
    elements.titleInput.value = '';
  }
}

function syncDealOptionsFromClientInput(options = {}) {
  const val = elements.clientInput?.value.trim() || '';
  const selectedClient = findSelectedItem(elements.clientList, crmState.clients, val);
  updateDealOptionsForClient(selectedClient?.id, options);
}

async function loadCrmData() {
  if (crmState.loading || crmState.loaded) return;
  crmState.loading = true;

  setStatusMessage(elements.clientStatus, t('shared.sidebar.wizard.loading_clients'));
  setStatusMessage(elements.dealStatus, t('shared.sidebar.wizard.loading_deals'));

  try {
    const [clients, deals] = await Promise.all([
      ploomesService.getCachedContacts({ all: true }),
      ploomesService.getCachedDeals({ all: true }),
    ]);

    crmState.clients = clients;
    crmState.deals = deals;

    populateDatalist(
      elements.clientList,
      clients,
      (client) => {
        const suffix = client.companyName ? ` (${client.companyName})` : '';
        return `${client.name}${suffix}`;
      },
    );

    populateDatalist(
      elements.dealList,
      deals,
      (deal) => ({
        value: deal.title,
        label: [
          deal.title,
          deal.contactName ? `${t('shared.sidebar.client_label')}: ${deal.contactName}` : null,
          Number.isFinite(deal.amount) ? `${t('shared.sidebar.value_label')}: ${formatCurrencyValue(deal.amount)}` : null,
        ].filter(Boolean).join(' | '),
      }),
    );

    setStatusMessage(elements.clientStatus, t('shared.sidebar.wizard.crm_clients_loaded', { count: clients.length }));
    setStatusMessage(elements.dealStatus, t('shared.sidebar.wizard.crm_deals_loaded', { count: deals.length }));
    syncDealOptionsFromClientInput({ resetDealInput: false });
    crmState.loaded = true;
  } catch (error) {
    console.error('[BusinessWizardView] Failed to load CRM data', error);
    setStatusMessage(elements.clientStatus, t('shared.sidebar.wizard.error_loading_clients'), true);
    setStatusMessage(elements.dealStatus, t('shared.sidebar.wizard.error_loading_deals'), true);
  } finally {
    crmState.loading = false;
  }
}

function close() {
  if (elements.modal) {
    elements.modal.classList.add('wizard-hide');
    if (elements.form) elements.form.reset();
  }
}

function open() {
  if (elements.modal) {
    elements.modal.classList.remove('wizard-hide');
    if (elements.yearInput && !elements.yearInput.value) {
      elements.yearInput.valueAsDate = new Date();
    }
    loadCrmData();
  }
}

function resolvePostCreateRedirect(newBusinessId) {
  const fallback = `/public/business.html?id=${newBusinessId}`;
  const configuredPath = document.body?.dataset?.newBusinessRedirect;
  if (!configuredPath || typeof configuredPath !== 'string') return fallback;
  if (!configuredPath.startsWith('/public/')) return fallback;
  const separator = configuredPath.includes('?') ? '&' : '?';
  return `${configuredPath}${separator}id=${newBusinessId}`;
}

async function handleSubmit(e) {
  e.preventDefault();

  const clientValue = elements.clientInput?.value.trim() || '';
  const titleValue = elements.titleInput?.value.trim() || '';
  const year = elements.yearInput?.value.trim();
  const description = elements.descInput?.value.trim();

  const selectedClient = findSelectedItem(elements.clientList, crmState.clients, clientValue);
  const selectedDeal = findSelectedItem(elements.dealList, crmState.deals, titleValue);
  const allowNoCrm = Boolean(elements.allowNoCrmToggle?.checked);

  if (!selectedDeal && !allowNoCrm) {
    alert(t('shared.sidebar.wizard.select_crm_deal_to_define_title'));
    elements.titleInput?.focus();
    return;
  }

  const payload = {
    client: selectedClient?.name || clientValue,
    title: selectedDeal?.title || titleValue,
    date: year,
    description,
  };

  if (selectedClient) {
    payload.ploomesClientId = selectedClient.id;
    payload.ploomesClientName = selectedClient.name;
    if (selectedClient.document) payload.ploomesClientDocument = selectedClient.document;
  }

  if (selectedDeal) {
    payload.ploomesDealId = selectedDeal.id;
    payload.ploomesDealTitle = selectedDeal.title;
    if (selectedDeal.amount !== null && selectedDeal.amount !== undefined) {
      payload.ploomesDealAmount = selectedDeal.amount;
    }
    if (selectedDeal.contactName) payload.ploomesDealContact = selectedDeal.contactName;
  }

  try {
    if (elements.createBtn) {
      elements.createBtn.disabled = true;
      elements.createBtn.textContent = t('shared.sidebar.wizard.creating');
    }

    const newBusiness = await businessService.createBusiness(payload);

    if (newBusiness && newBusiness._id) {
      window.location.href = resolvePostCreateRedirect(newBusiness._id);
    } else {
      window.location.reload();
    }
  } catch (error) {
    console.error('Failed to create business:', error);
    alert(t('shared.sidebar.wizard.error_create_business'));
  } finally {
    if (elements.createBtn) {
      elements.createBtn.disabled = false;
      elements.createBtn.textContent = t('shared.sidebar.wizard.create');
    }
  }
}

export const BusinessWizardView = {
  initialize() {
    mapElements();

    if (elements.cancelBtn) {
      elements.cancelBtn.addEventListener('click', close);
    }

    if (elements.form) {
      elements.form.addEventListener('submit', handleSubmit);
    }

    elements.allowNoCrmToggle?.addEventListener('change', () => {
      if (elements.allowNoCrmToggle.checked) {
        alert(t('shared.sidebar.wizard.allow_no_crm_alert'));
      }
    });

    const handleCrmFieldFocus = () => {
      loadCrmData();
      syncDealOptionsFromClientInput({ resetDealInput: false });
    };

    elements.clientInput?.addEventListener('focus', handleCrmFieldFocus);
    elements.clientInput?.addEventListener('click', handleCrmFieldFocus);
    elements.titleInput?.addEventListener('focus', handleCrmFieldFocus);
    elements.titleInput?.addEventListener('click', handleCrmFieldFocus);

    elements.clientInput?.addEventListener('input', () => {
      syncDealOptionsFromClientInput();
    });

    elements.titleInput?.addEventListener('input', () => {
      const val = elements.titleInput.value.trim();
      const selectedDeal = findSelectedItem(elements.dealList, crmState.deals, val);
      if (selectedDeal) {
        setStatusMessage(elements.dealStatus, t('shared.sidebar.wizard.crm_deal_selected', { id: selectedDeal.id }));
      }
    });

    setStatusMessage(elements.clientStatus, t('shared.sidebar.wizard.crm_clients_will_load_on_open'));
    setStatusMessage(elements.dealStatus, t('shared.sidebar.wizard.crm_deals_will_load_on_open'));
  },
  open,
};
