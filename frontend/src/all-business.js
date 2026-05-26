import { router } from './router.js';
import { businessService } from './services/businessService.js';
import { ploomesService } from './services/ploomesService.js';
import { authService } from './services/authService.js';
import { filterVisibleBusinesses, isMine } from './utils/misc.js';
import { BUSINESS_SCOPE_EVENT, getBusinessScope, setBusinessScope } from './utils/businessScope.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { BusinessWizardView } from './views/shared/BusinessWizardView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'all_businesses',
  pageLabel: 'Todos os negocios',
  counterMode: 'admin',
});

const els = {
  list: document.getElementById('businessList'),
  search: document.getElementById('businessSearch'),
  clientFilter: document.getElementById('businessClientFilter'),
  ownerFilter: document.getElementById('businessOwnerFilter'),
  sortableHeaders: Array.from(document.querySelectorAll('[data-sort-key]')),

  count: document.getElementById('businessCount'),
  countInline: document.getElementById('businessCountInline'),
  scopeLabel: document.getElementById('scopeLabel'),
  greeting: document.getElementById('homeUsername'),
  scopeToggle: document.getElementById('allBusinessScopeToggle'),
  scopeToggleInput: document.getElementById('allBusinessScopeToggleInput'),
  scopeLabelAll: document.getElementById('allBusinessScopeLabelAll'),
  scopeLabelMine: document.getElementById('allBusinessScopeLabelMine'),
};

let allBusinesses = [];
let sortState = {
  key: 'createdAt',
  direction: 'desc',
};

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('pt-BR');
}

function formatCurrency(value) {
  if (!Number.isFinite(value)) return '-';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function getBusinessTotal(business) {
  if (!business) return null;
  const candidates = [
    business.ploomesDealAmount,
    business.__ploomesAmount,
    business.total,
    business.totalValue,
    business.pricingTotal,
    business.saleTotal,
    business.businessTotal,
    business.amount,
  ];
  const direct = candidates
    .map(toFiniteNumber)
    .find((val) => Number.isFinite(val));
  if (Number.isFinite(direct)) return direct;

  if (Array.isArray(business.documents) && business.documents.length) {
    const total = business.documents.reduce((acc, doc) => {
      const docCandidates = [doc.pricingTotal, doc.saleTotal, doc.total];
      const docValue = docCandidates
        .map(toFiniteNumber)
        .find((val) => Number.isFinite(val));
      return acc + (Number.isFinite(docValue) ? docValue : 0);
    }, 0);
    return total || null;
  }

  return null;
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getBriefing(business) {
  const candidates = [
    business?.briefingAi,
    business?.__ploomesBriefing,
    business?.others?.briefing,
    business?.others?.briefingAi,
    business?.briefing,
    business?.description,
  ];
  const briefing = candidates.find((value) => String(value || '').trim());
  return String(briefing || 'Não informado').trim();
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function enrichBusinessesWithDeals(businesses, deals) {
  const dealMap = new Map();
  (Array.isArray(deals) ? deals : []).forEach((deal) => {
    const id = String(deal?.id || '').trim();
    if (!id) return;
    dealMap.set(id, deal);
  });

  return businesses.map((business) => {
    const dealId = String(business?.ploomesDealId || '').trim();
    const deal = dealId ? dealMap.get(dealId) : null;
    if (!deal) return business;

    const localAmount = toFiniteNumber(business.ploomesDealAmount);
    const dealAmount = toFiniteNumber(deal.amount);
    const dealBriefing = String(deal.briefingAi || '').trim();

    return {
      ...business,
      __ploomesAmount: dealAmount,
      __ploomesBriefing: dealBriefing,
      ploomesDealAmount: Number.isFinite(localAmount) ? localAmount : dealAmount,
      briefingAi: String(business.briefingAi || '').trim() || dealBriefing,
    };
  });
}


function getOwnerName(business) {
  if (!business) return 'Não informado';
  if (business.ownerFullName) return business.ownerFullName;
  if (business.ownerName) return business.ownerName;
  if (typeof business.owner === 'string') return business.owner;
  if (business.owner?.firstName || business.owner?.lastName) {
    return [business.owner.firstName, business.owner.lastName].filter(Boolean).join(' ');
  }
  return 'Não informado';
}

function getSortValue(business, key) {
  const values = {
    title: business?.title || business?.ploomesDealTitle || '',
    client: business?.client || business?.ploomesClientName || '',
    createdAt: business?.createdAt || business?.date || '',
    owner: getOwnerName(business),
    briefing: getBriefing(business),
    value: getBusinessTotal(business),
  };
  return values[key];
}

function compareValues(a, b, key) {
  const aValue = getSortValue(a, key);
  const bValue = getSortValue(b, key);

  if (key === 'createdAt') {
    return new Date(aValue || 0) - new Date(bValue || 0);
  }

  if (key === 'value') {
    const aNumber = Number.isFinite(aValue) ? aValue : -Infinity;
    const bNumber = Number.isFinite(bValue) ? bValue : -Infinity;
    return aNumber - bNumber;
  }

  return String(aValue || '').localeCompare(String(bValue || ''), 'pt-BR', {
    numeric: true,
    sensitivity: 'base',
  });
}

function sortBusinesses(businesses) {
  const direction = sortState.direction === 'asc' ? 1 : -1;
  return businesses.slice().sort((a, b) => compareValues(a, b, sortState.key) * direction);
}

function updateSortHeaders() {
  els.sortableHeaders.forEach((header) => {
    const isActive = header.dataset.sortKey === sortState.key;
    header.setAttribute('aria-sort', isActive ? (sortState.direction === 'asc' ? 'ascending' : 'descending') : 'none');
    header.classList.toggle('is-sorted', isActive);
    const indicator = header.querySelector('.sort-indicator');
    if (indicator) indicator.textContent = isActive ? (sortState.direction === 'asc' ? '▲' : '▼') : '↕';
  });
}

function setCounts(total) {
  if (els.count) els.count.textContent = total.toString();
  if (els.countInline) els.countInline.textContent = total.toString();
}

function updateScopeLabel(scope) {
  if (!els.scopeLabel) return;
  const scopeLabels = {
    all: 'Todos',
    mine: 'Meus negócios',

  };
  els.scopeLabel.textContent = scopeLabels[scope] || 'Todos';
}

function updateScopeToggle(scope) {
  if (els.scopeToggleInput) {
    els.scopeToggleInput.checked = scope === 'mine';
  }
  els.scopeLabelAll?.classList.toggle('is-active', scope !== 'mine');
  els.scopeLabelMine?.classList.toggle('is-active', scope === 'mine');
}


function openBusiness(business) {
  if (!business?._id) return;
  window.location.href = `/public/business.html?id=${business._id}`;
}

function createCell(text, className) {
  const cell = document.createElement('td');
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function createRow(business) {
  const row = document.createElement('tr');
  row.className = 'business-row';

  const title = business?.title || business?.ploomesDealTitle || 'Negócio sem título';
  const client = business?.client || business?.ploomesClientName || 'Cliente não informado';
  const owner = getOwnerName(business);
  const createdAt = formatDate(business?.createdAt || business?.date);
  const total = formatCurrency(getBusinessTotal(business));
  const briefing = getBriefing(business);

  row.appendChild(createCell(title, 'cell-title'));
  row.appendChild(createCell(client));
  row.appendChild(createCell(createdAt));
  row.appendChild(createCell(owner));
  row.appendChild(createCell(briefing, 'cell-briefing'));
  row.appendChild(createCell(total, 'cell-value'));

  if (business?._id) {
    row.dataset.id = business._id;
    row.setAttribute('role', 'link');
    row.tabIndex = 0;
    row.addEventListener('click', () => openBusiness(business));
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openBusiness(business);
      }
    });
  } else {
    row.classList.add('is-disabled');
    row.setAttribute('aria-disabled', 'true');
  }

  return row;
}

function renderList(documents) {
  if (!els.list) return;
  if (!documents.length) {
    els.list.innerHTML = '<tr class="empty-row"><td colspan="6">Nenhum negócio encontrado.</td></tr>';
    return;
  }
  const fragment = document.createDocumentFragment();
  documents.forEach(doc => fragment.appendChild(createRow(doc)));
  els.list.innerHTML = '';
  els.list.appendChild(fragment);
}

function buildFilterOptions(select, values, placeholder) {
  if (!select) return;
  const current = select.value;
  select.innerHTML = '';

  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = placeholder;
  select.appendChild(empty);

  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });

  select.value = values.includes(current) ? current : '';
}

function populateFilterOptions() {
  const clients = Array.from(new Set(
    allBusinesses
      .map((business) => business?.client || business?.ploomesClientName || '')
      .map((value) => String(value).trim())
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));

  const owners = Array.from(new Set(
    allBusinesses
      .map(getOwnerName)
      .map((value) => String(value).trim())
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));

  buildFilterOptions(els.clientFilter, clients, 'Todos os clientes');
  buildFilterOptions(els.ownerFilter, owners, 'Todos os responsáveis');
}

function applyFilters() {
  if (!els.list) return;
  const scope = getBusinessScope();
  updateScopeLabel(scope);

  const term = normalizeText(els.search?.value || '');
  const clientFilter = normalizeText(els.clientFilter?.value || '');
  const ownerFilter = normalizeText(els.ownerFilter?.value || '');
  let filtered = allBusinesses.slice();

  filtered = filtered.filter(doc => {
    if (scope === 'mine') return isMine(doc);

    return true;
  });

  if (term) {
    filtered = filtered.filter(doc => {
      const haystack = [
        doc.title,
        doc.ploomesDealTitle,
        doc.client,
        doc.ploomesClientName,
        doc.ownerName,
        doc.ownerFullName,
        getOwnerName(doc),
        getBriefing(doc),
      ].map(normalizeText);
      return haystack.some(v => v.includes(term));
    });
  }

  if (clientFilter) {
    filtered = filtered.filter(doc => normalizeText(doc.client || doc.ploomesClientName) === clientFilter);
  }

  if (ownerFilter) {
    filtered = filtered.filter(doc => normalizeText(getOwnerName(doc)) === ownerFilter);
  }

  filtered = sortBusinesses(filtered);
  updateSortHeaders();
  setCounts(filtered.length);
  renderList(filtered);
}

async function loadAll() {
  if (!els.list) return;
  els.list.innerHTML = '<tr class="empty-row"><td colspan="6">Carregando negócios...</td></tr>';
  await authService.refreshUserMeta().catch(() => null);
  const [fetched, fetchedDeals] = await Promise.all([
    businessService.getAll(),
    ploomesService.getCachedDeals({ all: true }).catch((error) => {
      console.warn('[all-business] Falha ao carregar dados do Ploomes', error);
      return [];
    }),
  ]);
  const rawList = Array.isArray(fetched) ? fetched : (fetched?.items || []);
  allBusinesses = enrichBusinessesWithDeals(filterVisibleBusinesses(rawList), fetchedDeals);
  populateFilterOptions();
  applyFilters();
}

function setupFilters() {
  els.search?.addEventListener('input', applyFilters);
  els.clientFilter?.addEventListener('change', applyFilters);
  els.ownerFilter?.addEventListener('change', applyFilters);
  els.sortableHeaders.forEach((header) => {
    header.addEventListener('click', () => {
      const key = header.dataset.sortKey;
      if (!key) return;
      sortState = {
        key,
        direction: sortState.key === key && sortState.direction === 'asc' ? 'desc' : 'asc',
      };
      applyFilters();
    });
  });
  
  els.scopeToggleInput?.addEventListener('change', () => {
    const next = els.scopeToggleInput.checked ? 'mine' : 'all';
    setBusinessScope(next);
  });
  window.addEventListener(BUSINESS_SCOPE_EVENT, (event) => {
    const scope = event?.detail?.scope || 'all';
    updateScopeToggle(scope);
    applyFilters();
  });
}

function setupGreeting() {
  const name = authService.getUsername();
  if (name && els.greeting) {
    els.greeting.textContent = name;
  }
}

fetch('shared/sidebar.html')
  .then(res => res.text())
  .then(html => {
    document.getElementById('sidebar-container').innerHTML = html;
    SidebarView.initialize();
    BusinessWizardView.initialize();

    const createBtn = document.getElementById('homeCreateBtn');
    if (createBtn) createBtn.addEventListener('click', BusinessWizardView.open);

    setupFilters();
    setupGreeting();
    loadAll();
    const scope = getBusinessScope();
    updateScopeToggle(scope);
    updateScopeLabel(scope);
  })
  .catch(err => {
    console.error('[all-business] Falha ao carregar sidebar ou negócios', err);
  });
