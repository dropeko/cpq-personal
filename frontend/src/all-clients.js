import { router } from './router.js';
import { businessService } from './services/businessService.js';
import { authService } from './services/authService.js';
import { filterVisibleBusinesses, isMine } from './utils/misc.js';
import { BUSINESS_SCOPE_EVENT, getBusinessScope, setBusinessScope } from './utils/businessScope.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { BusinessWizardView } from './views/shared/BusinessWizardView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'all_clients',
  pageLabel: 'Todos os clientes',
  counterMode: 'admin',
});

const els = {
  list: document.getElementById('clientList'),
  search: document.getElementById('clientSearch'),
  count: document.getElementById('clientCount'),
  countInline: document.getElementById('clientCountInline'),
  scopeLabel: document.getElementById('clientScopeLabel'),
  greeting: document.getElementById('homeUsername'),
  scopeToggleInput: document.getElementById('allClientsScopeToggleInput'),
  scopeLabelAll: document.getElementById('allClientsScopeLabelAll'),
  scopeLabelMine: document.getElementById('allClientsScopeLabelMine'),
};

let allBusinesses = [];

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function formatDate(value) {
  if (!value) return '-';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('pt-BR');
}

function getOwnerName(business) {
  if (!business) return 'Nao informado';
  if (business.ownerFullName) return business.ownerFullName;
  if (business.ownerName) return business.ownerName;
  if (typeof business.owner === 'string') return business.owner;
  if (business.owner?.firstName || business.owner?.lastName) {
    return [business.owner.firstName, business.owner.lastName].filter(Boolean).join(' ');
  }
  return 'Nao informado';
}

function getClientName(business) {
  return String(business?.client || '').trim();
}

function getClientId(business) {
  return String(
    business?.ploomesClientId
      || business?.clientId
      || business?.contactId
      || ''
  ).trim();
}

function buildClientSummaries(businesses) {
  const grouped = new Map();

  businesses.forEach((business) => {
    const name = getClientName(business) || 'Cliente nao informado';
    const id = getClientId(business);
    const key = id ? `id:${id}` : `name:${normalizeText(name) || name}`;

    if (!grouped.has(key)) {
      grouped.set(key, {
        id,
        name,
        businessCount: 0,
        latestDate: null,
        owners: new Set(),
      });
    }

    const summary = grouped.get(key);
    summary.businessCount += 1;
    summary.owners.add(getOwnerName(business));

    const createdAt = new Date(business?.createdAt || business?.date || 0);
    if (!Number.isNaN(createdAt.getTime())) {
      if (!summary.latestDate || createdAt > summary.latestDate) {
        summary.latestDate = createdAt;
      }
    }
  });

  return Array.from(grouped.values())
    .map((summary) => ({
      id: summary.id,
      name: summary.name,
      businessCount: summary.businessCount,
      latestDate: summary.latestDate,
      owners: Array.from(summary.owners).filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    }))
    .sort((a, b) => {
      if (b.businessCount !== a.businessCount) return b.businessCount - a.businessCount;
      return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
    });
}

function setCounts(total) {
  if (els.count) els.count.textContent = String(total);
  if (els.countInline) els.countInline.textContent = String(total);
}

function updateScopeLabel(scope) {
  if (!els.scopeLabel) return;
  const labels = {
    all: 'Todos',
    mine: 'Meus negocios',
  };
  els.scopeLabel.textContent = labels[scope] || 'Todos';
}

function updateScopeToggle(scope) {
  if (els.scopeToggleInput) {
    els.scopeToggleInput.checked = scope === 'mine';
  }
  els.scopeLabelAll?.classList.toggle('is-active', scope !== 'mine');
  els.scopeLabelMine?.classList.toggle('is-active', scope === 'mine');
}

function openClient(client) {
  if (!client) return;
  const query = new URLSearchParams();
  if (client.id) query.set('clientId', client.id);
  if (client.name) query.set('client', client.name);
  window.location.href = `/public/client-business.html?${query.toString()}`;
}

function createCell(text, className = '') {
  const cell = document.createElement('td');
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function createRow(client) {
  const row = document.createElement('tr');
  row.className = 'business-row';

  const ownersText = client.owners.length ? client.owners.join(', ') : 'Nao informado';
  row.appendChild(createCell(client.name || 'Cliente nao informado', 'cell-title'));
  row.appendChild(createCell(String(client.businessCount || 0), 'cell-value'));
  row.appendChild(createCell(formatDate(client.latestDate)));
  row.appendChild(createCell(ownersText));

  row.setAttribute('role', 'link');
  row.tabIndex = 0;
  row.addEventListener('click', () => openClient(client));
  row.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openClient(client);
    }
  });

  return row;
}

function renderList(clients) {
  if (!els.list) return;
  if (!clients.length) {
    els.list.innerHTML = '<tr class="empty-row"><td colspan="4">Nenhum cliente encontrado.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  clients.forEach((client) => fragment.appendChild(createRow(client)));
  els.list.innerHTML = '';
  els.list.appendChild(fragment);
}

function applyFilters() {
  if (!els.list) return;
  const scope = getBusinessScope();
  updateScopeLabel(scope);

  const term = normalizeText(els.search?.value || '');
  let scopedBusinesses = allBusinesses.slice();

  scopedBusinesses = scopedBusinesses.filter((business) => {
    if (scope === 'mine') return isMine(business);
    return true;
  });

  let clients = buildClientSummaries(scopedBusinesses);
  if (term) {
    clients = clients.filter((client) => {
      const haystack = [
        client.name,
        client.id,
        client.owners.join(' '),
      ].map((value) => normalizeText(value));
      return haystack.some((value) => value.includes(term));
    });
  }

  setCounts(clients.length);
  renderList(clients);
}

async function loadAll() {
  if (!els.list) return;
  els.list.innerHTML = '<tr class="empty-row"><td colspan="4">Carregando clientes...</td></tr>';
  await authService.refreshUserMeta().catch(() => null);
  const fetched = await businessService.getAll();
  const rawList = Array.isArray(fetched) ? fetched : (fetched?.items || []);
  allBusinesses = filterVisibleBusinesses(rawList);
  applyFilters();
}

function setupFilters() {
  els.search?.addEventListener('input', applyFilters);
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
  .then((res) => res.text())
  .then((html) => {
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
  .catch((err) => {
    console.error('[all-clients] Falha ao carregar sidebar ou clientes', err);
  });
