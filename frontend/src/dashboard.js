import { router } from './router.js';
import { businessService } from './services/businessService.js';
import { documentService } from './services/documentService.js';
import { ploomesService } from './services/ploomesService.js';
import { authService } from './services/authService.js';
import { startPageActivityTracking } from './services/pageActivityService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { BusinessWizardView } from './views/shared/BusinessWizardView.js';
import { filterVisibleBusinesses, isMine } from './utils/misc.js';
import { BUSINESS_SCOPE_EVENT, getBusinessScope, setBusinessScope } from './utils/businessScope.js';
import { getLocale, t } from './i18n/index.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'dashboard',
  pageLabel: 'Dashboard',
  counterMode: 'admin',
});

const els = {
  board: document.getElementById('kanbanBoard'),
  statBusiness: document.getElementById('statBusinessCount'),
  statDocs: document.getElementById('statDocCount'),
  statOwners: document.getElementById('statOwnerCount'),
  greeting: document.getElementById('homeUsername'),
  scopeSelect: document.getElementById('dashboardScopeSelect'),
  groupingButtons: Array.from(document.querySelectorAll('[data-dashboard-grouping]')),
  sortFieldSelect: document.getElementById('dashboardSortField'),
  sortDirectionBtn: document.getElementById('dashboardSortDirectionBtn'),
  stageFilterButton: document.getElementById('dashboardStageFilterBtn'),
  stageFilterMenu: document.getElementById('dashboardStageFilterMenu'),
  stageFilterOptions: document.getElementById('dashboardStageFilterOptions'),
  stageFilterClearBtn: document.getElementById('dashboardStageFilterClearBtn'),
  statusFilterButton: document.getElementById('dashboardStatusFilterBtn'),
  statusFilterMenu: document.getElementById('dashboardStatusFilterMenu'),
  statusFilterOptions: document.getElementById('dashboardStatusFilterOptions'),
  statusFilterClearBtn: document.getElementById('dashboardStatusFilterClearBtn'),
  kanbanTitle: document.getElementById('dashboardKanbanTitle'),
  kanbanSubtitle: document.getElementById('dashboardKanbanSubtitle'),
};

const uiState = {
  groupMode: 'owner',
  sortField: 'date',
  sortDirection: 'desc',
  selectedStages: new Set(),
  availableStages: [],
  selectedStatuses: new Set(),
  availableStatuses: [],
};

let allBusinesses = [];
const documentCountByBusiness = new Map();
let scopeForceMineOnly = false;
let dashboardFilterMenusBound = false;

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function formatDate(value) {
  if (!value) return '-';
  const raw = String(value).trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const parsed = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString(getLocale());
}

function formatCurrency(value) {
  if (!Number.isFinite(value)) return '-';
  return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'BRL' }).format(value);
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function resolveOwnerName(business) {
  if (!business) return t('dashboard.no_owner');
  if (business.ownerFullName) return business.ownerFullName;
  if (business.ownerName) return business.ownerName;
  if (typeof business.owner === 'string') return business.owner;
  if (business.owner?.firstName || business.owner?.lastName) {
    return [business.owner.firstName, business.owner.lastName].filter(Boolean).join(' ');
  }
  return t('dashboard.no_owner');
}

function resolveOwnerId(business) {
  if (!business) return '';
  if (business.ownerId) return String(business.ownerId);
  if (typeof business.owner === 'string' || typeof business.owner === 'number') return String(business.owner);
  if (business.owner && typeof business.owner === 'object') {
    return String(business.owner._id || business.owner.id || business.owner.userId || '');
  }
  return '';
}

function getActiveOwnerReference() {
  return {
    id: String(authService.getUserId() || ''),
    name: String(authService.getUsername() || '').trim(),
  };
}

function isActiveOwnerGroup(group) {
  const active = getActiveOwnerReference();
  if (active.id && group.ownerId) return active.id === group.ownerId;
  if (!active.name) return false;
  return normalizeText(group.owner) === normalizeText(active.name);
}

function getDocumentCount(business) {
  const businessId = String(business?._id || '');
  if (businessId && documentCountByBusiness.has(businessId)) {
    return documentCountByBusiness.get(businessId) || 0;
  }

  const count = Array.isArray(business?.documents)
    ? business.documents.length
    : (business?.documentCount ?? 0);
  const parsed = Number(count);
  return Number.isFinite(parsed) ? parsed : 0;
}

function resolveDocumentBusinessId(doc) {
  const business = doc?.business;
  if (!business) return '';
  if (typeof business === 'string' || typeof business === 'number') return String(business);
  if (typeof business === 'object') {
    return String(business._id || business.id || business.businessId || '');
  }
  return '';
}

function rebuildDocumentCountMap(businesses, documents) {
  documentCountByBusiness.clear();
  const businessIds = new Set(
    businesses.map((business) => String(business?._id || '')).filter(Boolean)
  );
  if (!businessIds.size || !Array.isArray(documents) || !documents.length) return;

  documents.forEach((doc) => {
    const businessId = resolveDocumentBusinessId(doc);
    if (!businessId || !businessIds.has(businessId)) return;
    documentCountByBusiness.set(businessId, (documentCountByBusiness.get(businessId) || 0) + 1);
  });
}

function getBusinessTotal(business) {
  if (!business) return null;
  const candidates = [
    business.total,
    business.totalValue,
    business.pricingTotal,
    business.saleTotal,
    business.businessTotal,
    business.amount,
    business.ploomesDealAmount,
    business.__ploomesAmount,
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

function resolveBusinessDateValue(business) {
  const raw = business?.createdAt || business?.updatedAt || business?.date || '';
  const value = new Date(raw).getTime();
  return Number.isNaN(value) ? 0 : value;
}

function resolveStageLabel(business) {
  const candidates = [
    business?.ploomesDealStage,
    business?.__ploomesStage,
    business?.stage,
    business?.stageName,
    business?.others?.ploomesDealStage,
    business?.others?.stage,
  ];
  const resolved = candidates.find((value) => String(value || '').trim());
  return String(resolved || '').trim() || t('dashboard.filters.no_stage');
}

function resolveStageId(business) {
  const candidates = [
    business?.ploomesDealStageId,
    business?.__ploomesStageId,
    business?.stageId,
    business?.others?.ploomesDealStageId,
  ];
  const resolved = candidates.find((value) => String(value || '').trim());
  return String(resolved || '').trim();
}

function resolveStatusLabel(business) {
  const candidates = [
    business?.ploomesDealStatus,
    business?.__ploomesStatus,
    business?.status,
    business?.statusName,
    business?.others?.ploomesDealStatus,
    business?.others?.status,
  ];
  const resolved = candidates.find((value) => String(value || '').trim());
  return String(resolved || '').trim() || t('dashboard.filters.no_status');
}

function updateStats(businesses) {
  const totalDocs = businesses.reduce((acc, biz) => acc + getDocumentCount(biz), 0);
  const ownerSet = new Set(
    businesses
      .map((biz) => resolveOwnerName(biz))
      .filter((owner) => String(owner || '').trim())
  );

  if (els.statBusiness) els.statBusiness.textContent = businesses.length.toString();
  if (els.statDocs) els.statDocs.textContent = totalDocs.toString();
  if (els.statOwners) els.statOwners.textContent = ownerSet.size.toString();
}

function getScopeLockedByPermission() {
  if (authService.isAdmin()) return false;
  const normalized = normalizeText(authService.getUserPermission());
  return normalized === 'apenas seus negocios' || normalized === 'seus negocios';
}

function getEffectiveBusinessScope() {
  if (scopeForceMineOnly) return 'mine';
  return getBusinessScope();
}

function getScopedBusinesses() {
  const scope = getEffectiveBusinessScope();
  if (scope === 'mine') {
    return allBusinesses.filter(isMine);
  }
  return allBusinesses.slice();
}

function getVisibleBusinesses() {
  return getScopedBusinesses().filter((business) => {
    const matchesStage = !uiState.selectedStages.size || uiState.selectedStages.has(resolveStageLabel(business));
    if (!matchesStage) return false;
    return !uiState.selectedStatuses.size || uiState.selectedStatuses.has(resolveStatusLabel(business));
  });
}

function syncStageAvailability(sourceBusinesses) {
  const availableStages = Array.from(
    new Set(sourceBusinesses.map(resolveStageLabel).filter(Boolean))
  ).sort((a, b) => {
    const aIsEmpty = a === t('dashboard.filters.no_stage');
    const bIsEmpty = b === t('dashboard.filters.no_stage');
    if (aIsEmpty !== bIsEmpty) return aIsEmpty ? 1 : -1;
    return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
  });

  uiState.availableStages = availableStages;

  const nextSelected = new Set(
    Array.from(uiState.selectedStages).filter((stage) => availableStages.includes(stage))
  );
  uiState.selectedStages = nextSelected;
}

function syncStatusAvailability(sourceBusinesses) {
  const availableStatuses = Array.from(
    new Set(sourceBusinesses.map(resolveStatusLabel).filter(Boolean))
  ).sort((a, b) => {
    const aIsEmpty = a === t('dashboard.filters.no_status');
    const bIsEmpty = b === t('dashboard.filters.no_status');
    if (aIsEmpty !== bIsEmpty) return aIsEmpty ? 1 : -1;
    return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
  });

  uiState.availableStatuses = availableStatuses;

  const nextSelected = new Set(
    Array.from(uiState.selectedStatuses).filter((status) => availableStatuses.includes(status))
  );
  uiState.selectedStatuses = nextSelected;
}

function syncScopeSelector() {
  if (!els.scopeSelect) return;

  Array.from(els.scopeSelect.options).forEach((option) => {
    if (option.value === 'mine') option.textContent = t('dashboard.filters.scope_mine');
    if (option.value === 'all') option.textContent = t('dashboard.filters.scope_all');
  });

  els.scopeSelect.value = getEffectiveBusinessScope();
  els.scopeSelect.disabled = scopeForceMineOnly;
  if (scopeForceMineOnly) {
    els.scopeSelect.title = t('dashboard.scope_locked_title');
  } else {
    els.scopeSelect.title = '';
  }
}

function getSortDirectionLabel() {
  return uiState.sortDirection === 'asc'
    ? t('dashboard.sort.direction_asc')
    : t('dashboard.sort.direction_desc');
}

function syncSortControls() {
  if (els.sortFieldSelect) {
    els.sortFieldSelect.value = uiState.sortField;
    Array.from(els.sortFieldSelect.options).forEach((option) => {
      if (option.value === 'date') option.textContent = t('dashboard.sort.by_date');
      if (option.value === 'title') option.textContent = t('dashboard.sort.by_title');
    });
  }

  if (els.sortDirectionBtn) {
    els.sortDirectionBtn.textContent = getSortDirectionLabel();
    els.sortDirectionBtn.setAttribute(
      'aria-label',
      t('dashboard.sort.direction_toggle_aria', { direction: getSortDirectionLabel() })
    );
  }
}

function syncGroupingControls() {
  els.groupingButtons.forEach((button) => {
    const mode = button.dataset.dashboardGrouping;
    button.classList.toggle('is-active', mode === uiState.groupMode);
    button.setAttribute('aria-pressed', mode === uiState.groupMode ? 'true' : 'false');
    if (mode === 'owner') button.textContent = t('dashboard.grouping.by_owner');
    if (mode === 'ploomesStage') button.textContent = t('dashboard.grouping.by_ploomes_stage');
  });

  if (els.kanbanTitle) {
    els.kanbanTitle.textContent = uiState.groupMode === 'ploomesStage'
      ? t('dashboard.kanban.title_stage')
      : t('dashboard.kanban.title_owner');
  }

  if (els.kanbanSubtitle) {
    els.kanbanSubtitle.textContent = uiState.groupMode === 'ploomesStage'
      ? t('dashboard.kanban.subtitle_stage')
      : t('dashboard.kanban.subtitle_owner');
  }
}

function getStageFilterSummary() {
  if (!uiState.availableStages.length) return t('dashboard.filters.stage_empty');
  if (!uiState.selectedStages.size) return t('dashboard.filters.stage_all');
  if (uiState.selectedStages.size === 1) {
    return Array.from(uiState.selectedStages)[0];
  }
  return t('dashboard.filters.stage_selected_count', { count: uiState.selectedStages.size });
}

function getStatusFilterSummary() {
  if (!uiState.availableStatuses.length) return t('dashboard.filters.status_empty');
  if (!uiState.selectedStatuses.size) return t('dashboard.filters.status_all');
  if (uiState.selectedStatuses.size === 1) {
    return Array.from(uiState.selectedStatuses)[0];
  }
  return t('dashboard.filters.status_selected_count', { count: uiState.selectedStatuses.size });
}

function closeFilterMenu(menuEl, buttonEl) {
  if (!menuEl || !buttonEl) return;
  menuEl.hidden = true;
  buttonEl.setAttribute('aria-expanded', 'false');
}

function closeDashboardFilterMenus() {
  closeFilterMenu(els.stageFilterMenu, els.stageFilterButton);
  closeFilterMenu(els.statusFilterMenu, els.statusFilterButton);
}

function syncStageFilterControls() {
  if (els.stageFilterButton) {
    els.stageFilterButton.textContent = getStageFilterSummary();
    els.stageFilterButton.disabled = !uiState.availableStages.length;
    els.stageFilterButton.title = t('dashboard.filters.stage_button_title');
  }

  if (els.stageFilterClearBtn) {
    els.stageFilterClearBtn.textContent = t('dashboard.filters.clear');
    els.stageFilterClearBtn.disabled = !uiState.selectedStages.size;
  }

  if (!els.stageFilterOptions) return;
  els.stageFilterOptions.innerHTML = '';

  if (!uiState.availableStages.length) {
    const empty = document.createElement('p');
    empty.className = 'dashboard-filter-menu__empty';
    empty.textContent = t('dashboard.filters.stage_empty');
    els.stageFilterOptions.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  uiState.availableStages.forEach((stage) => {
    const label = document.createElement('label');
    label.className = 'dashboard-checkbox';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = stage;
    input.checked = uiState.selectedStages.has(stage);
    input.addEventListener('change', () => {
      if (input.checked) {
        uiState.selectedStages.add(stage);
      } else {
        uiState.selectedStages.delete(stage);
      }
      syncStageFilterControls();
      renderScopedDashboard();
    });

    const text = document.createElement('span');
    text.textContent = stage;

    label.appendChild(input);
    label.appendChild(text);
    fragment.appendChild(label);
  });

  els.stageFilterOptions.appendChild(fragment);
}

function syncStatusFilterControls() {
  if (els.statusFilterButton) {
    els.statusFilterButton.textContent = getStatusFilterSummary();
    els.statusFilterButton.disabled = !uiState.availableStatuses.length;
    els.statusFilterButton.title = t('dashboard.filters.status_button_title');
  }

  if (els.statusFilterClearBtn) {
    els.statusFilterClearBtn.textContent = t('dashboard.filters.clear');
    els.statusFilterClearBtn.disabled = !uiState.selectedStatuses.size;
  }

  if (!els.statusFilterOptions) return;
  els.statusFilterOptions.innerHTML = '';

  if (!uiState.availableStatuses.length) {
    const empty = document.createElement('p');
    empty.className = 'dashboard-filter-menu__empty';
    empty.textContent = t('dashboard.filters.status_empty');
    els.statusFilterOptions.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  uiState.availableStatuses.forEach((status) => {
    const label = document.createElement('label');
    label.className = 'dashboard-checkbox';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = status;
    input.checked = uiState.selectedStatuses.has(status);
    input.addEventListener('change', () => {
      if (input.checked) {
        uiState.selectedStatuses.add(status);
      } else {
        uiState.selectedStatuses.delete(status);
      }
      syncStatusFilterControls();
      renderScopedDashboard();
    });

    const text = document.createElement('span');
    text.textContent = status;

    label.appendChild(input);
    label.appendChild(text);
    fragment.appendChild(label);
  });

  els.statusFilterOptions.appendChild(fragment);
}

function setupDashboardFilterMenus() {
  if (dashboardFilterMenusBound) return;

  const bindToggle = (buttonEl, menuEl, otherMenuEl, otherButtonEl) => {
    buttonEl?.addEventListener('click', (event) => {
      event.preventDefault();
      if (!menuEl) return;
      const willOpen = menuEl.hidden;
      if (willOpen) {
        closeFilterMenu(otherMenuEl, otherButtonEl);
      }
      menuEl.hidden = !willOpen;
      buttonEl.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  };

  bindToggle(els.stageFilterButton, els.stageFilterMenu, els.statusFilterMenu, els.statusFilterButton);
  bindToggle(els.statusFilterButton, els.statusFilterMenu, els.stageFilterMenu, els.stageFilterButton);

  els.stageFilterClearBtn?.addEventListener('click', () => {
    uiState.selectedStages.clear();
    syncStageFilterControls();
    renderScopedDashboard();
  });

  els.statusFilterClearBtn?.addEventListener('click', () => {
    uiState.selectedStatuses.clear();
    syncStatusFilterControls();
    renderScopedDashboard();
  });

  document.addEventListener('click', (event) => {
    const clickedStageButton = els.stageFilterButton?.contains(event.target);
    const clickedStageMenu = els.stageFilterMenu?.contains(event.target);
    const clickedStatusButton = els.statusFilterButton?.contains(event.target);
    const clickedStatusMenu = els.statusFilterMenu?.contains(event.target);
    if (clickedStageButton || clickedStageMenu || clickedStatusButton || clickedStatusMenu) return;
    closeDashboardFilterMenus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeDashboardFilterMenus();
    }
  });

  dashboardFilterMenusBound = true;
}

function sortBusinesses(list) {
  const direction = uiState.sortDirection === 'asc' ? 1 : -1;
  return list.slice().sort((a, b) => {
    if (uiState.sortField === 'title') {
      const titleA = String(a?.title || t('dashboard.business_untitled')).trim();
      const titleB = String(b?.title || t('dashboard.business_untitled')).trim();
      return titleA.localeCompare(titleB, 'pt-BR', { sensitivity: 'base' }) * direction;
    }

    const dateDiff = resolveBusinessDateValue(a) - resolveBusinessDateValue(b);
    if (dateDiff !== 0) return dateDiff * direction;
    const titleA = String(a?.title || t('dashboard.business_untitled')).trim();
    const titleB = String(b?.title || t('dashboard.business_untitled')).trim();
    return titleA.localeCompare(titleB, 'pt-BR', { sensitivity: 'base' }) * direction;
  });
}

function buildEmptyOwnerGroup() {
  const active = getActiveOwnerReference();
  const owner = active.name || t('dashboard.no_owner');
  return {
    key: active.id ? `owner:${active.id}` : `owner:${normalizeText(owner)}`,
    owner,
    ownerId: active.id,
    items: [],
  };
}

function groupBusinessesByOwner(businesses) {
  const map = new Map();
  businesses.forEach((biz) => {
    const owner = resolveOwnerName(biz);
    const ownerId = resolveOwnerId(biz);
    const key = ownerId ? `owner:${ownerId}` : `owner:${normalizeText(owner)}`;
    if (!map.has(key)) {
      map.set(key, { key, owner, ownerId, items: [] });
    }
    map.get(key).items.push(biz);
  });

  const groups = Array.from(map.values());
  const activeReference = getActiveOwnerReference();
  const hasActiveGroup = groups.some((group) => isActiveOwnerGroup(group));
  if ((activeReference.id || activeReference.name) && !hasActiveGroup) {
    groups.push(buildEmptyOwnerGroup());
  }

  groups.sort((a, b) => {
    const aIsActive = isActiveOwnerGroup(a);
    const bIsActive = isActiveOwnerGroup(b);
    if (aIsActive !== bIsActive) return aIsActive ? -1 : 1;
    if (b.items.length !== a.items.length) return b.items.length - a.items.length;
    return a.owner.localeCompare(b.owner, 'pt-BR', { sensitivity: 'base' });
  });

  return groups.map((group) => ({ ...group, groupType: 'owner' }));
}

function groupBusinessesByStage(businesses) {
  const map = new Map();
  businesses.forEach((biz) => {
    const stage = resolveStageLabel(biz);
    const stageId = resolveStageId(biz);
    const key = stageId ? `stage:${stageId}` : `stage:${normalizeText(stage)}`;
    if (!map.has(key)) {
      map.set(key, { key, owner: stage, ownerId: stageId, items: [] });
    }
    map.get(key).items.push(biz);
  });

  return Array.from(map.values())
    .sort((a, b) => a.owner.localeCompare(b.owner, 'pt-BR', { sensitivity: 'base' }))
    .map((group) => ({ ...group, groupType: 'stage' }));
}

function buildCard(business, index) {
  const card = document.createElement('a');
  card.className = 'kanban-card';
  card.style.setProperty('--delay', index);

  const title = document.createElement('p');
  title.className = 'kanban-card__title';
  title.textContent = business?.title || t('dashboard.business_untitled');

  const amount = document.createElement('p');
  amount.className = 'kanban-card__amount';
  amount.textContent = formatCurrency(getBusinessTotal(business));

  const badges = document.createElement('div');
  badges.className = 'kanban-card__badges';

  const stageBadge = document.createElement('span');
  stageBadge.className = 'kanban-card__badge';
  stageBadge.textContent = resolveStageLabel(business);
  badges.appendChild(stageBadge);

  const statusBadge = document.createElement('span');
  statusBadge.className = 'kanban-card__badge';
  statusBadge.textContent = resolveStatusLabel(business);
  badges.appendChild(statusBadge);

  const meta = document.createElement('div');
  meta.className = 'kanban-card__meta';

  const date = document.createElement('span');
  date.className = 'kanban-card__value';
  date.textContent = `${t('dashboard.card.date_label')}: ${formatDate(business?.createdAt || business?.date)}`;

  const docs = document.createElement('span');
  docs.className = 'kanban-card__docs';
  docs.textContent = t('dashboard.card.docs_count', { count: getDocumentCount(business) });

  meta.appendChild(date);
  meta.appendChild(docs);

  card.appendChild(title);
  card.appendChild(amount);
  card.appendChild(badges);
  card.appendChild(meta);

  if (business?._id) {
    card.href = `/public/business.html?id=${business._id}`;
  } else {
    card.href = '#';
    card.classList.add('is-disabled');
    card.setAttribute('aria-disabled', 'true');
  }

  return card;
}

function buildColumn(group, index) {
  const column = document.createElement('section');
  column.className = 'kanban-column';
  column.style.setProperty('--delay', index);

  const header = document.createElement('div');
  header.className = 'kanban-column__header';

  const owner = document.createElement('div');
  owner.className = 'kanban-column__titleblock';

  const ownerName = document.createElement('p');
  ownerName.className = 'kanban-owner';
  ownerName.textContent = group.owner;

  const ownerType = document.createElement('span');
  ownerType.className = 'kanban-column__eyebrow';
  ownerType.textContent = group.groupType === 'stage'
    ? t('dashboard.grouping.stage_column')
    : (isActiveOwnerGroup(group) ? t('dashboard.grouping.active_user_column') : t('dashboard.grouping.other_user_column'));

  owner.appendChild(ownerType);
  owner.appendChild(ownerName);

  const meta = document.createElement('div');
  meta.className = 'kanban-column__meta';

  const count = document.createElement('span');
  count.className = 'kanban-count';
  count.textContent = t('dashboard.kanban.count_businesses', { count: group.items.length });

  const totals = group.items
    .map(getBusinessTotal)
    .filter((val) => Number.isFinite(val));
  const totalValue = totals.reduce((acc, val) => acc + val, 0);

  const total = document.createElement('span');
  total.className = 'kanban-total';
  total.textContent = totals.length ? formatCurrency(totalValue) : '-';

  meta.appendChild(count);
  meta.appendChild(total);

  header.appendChild(owner);
  header.appendChild(meta);

  const list = document.createElement('div');
  list.className = 'kanban-column__list';

  const sorted = sortBusinesses(group.items);
  if (!sorted.length) {
    const empty = document.createElement('div');
    empty.className = 'kanban-column__empty';
    empty.textContent = t('dashboard.empty_filtered_businesses');
    list.appendChild(empty);
  } else {
    sorted.forEach((business, cardIndex) => list.appendChild(buildCard(business, cardIndex)));
  }

  column.appendChild(header);
  column.appendChild(list);

  return column;
}

function renderBoard(businesses) {
  if (!els.board) return;

  const groups = uiState.groupMode === 'ploomesStage'
    ? groupBusinessesByStage(businesses)
    : groupBusinessesByOwner(businesses);

  if (!groups.length) {
    els.board.innerHTML = `<div class="muted">${t('dashboard.empty_businesses')}</div>`;
    return;
  }

  const fragment = document.createDocumentFragment();
  groups.forEach((group, index) => fragment.appendChild(buildColumn(group, index)));

  els.board.innerHTML = '';
  els.board.appendChild(fragment);
}

function renderScopedDashboard() {
  const scopedBusinesses = getScopedBusinesses();
  syncStageAvailability(scopedBusinesses);
  syncStatusAvailability(scopedBusinesses);
  syncStageFilterControls();
  syncStatusFilterControls();
  const visibleBusinesses = getVisibleBusinesses();
  updateStats(visibleBusinesses);
  renderBoard(visibleBusinesses);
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
    return {
      ...business,
      __ploomesStage: String(deal.stage || '').trim(),
      __ploomesStageId: String(deal.stageId || '').trim(),
      __ploomesAmount: toFiniteNumber(deal.amount),
      __ploomesStatus: String(deal.status || '').trim(),
      ploomesDealStage: business.ploomesDealStage || String(deal.stage || '').trim(),
      ploomesDealStageId: business.ploomesDealStageId || String(deal.stageId || '').trim(),
      ploomesDealStatus: business.ploomesDealStatus || String(deal.status || '').trim(),
      ploomesDealAmount: Number.isFinite(toFiniteNumber(business.ploomesDealAmount))
        ? toFiniteNumber(business.ploomesDealAmount)
        : toFiniteNumber(deal.amount),
    };
  });
}

async function loadBusinesses() {
  if (els.board) {
    els.board.innerHTML = `<div class="muted">${t('dashboard.loading_businesses')}</div>`;
  }

  try {
    await authService.refreshUserMeta().catch(() => null);
    scopeForceMineOnly = getScopeLockedByPermission();
    if (scopeForceMineOnly && getBusinessScope() !== 'mine') {
      setBusinessScope('mine');
    }

    const [fetchedBusinesses, fetchedDocuments, fetchedDeals] = await Promise.all([
      businessService.getAll(),
      documentService.getAll(),
      ploomesService.getCachedDeals({ all: true }).catch((error) => {
        console.warn('[dashboard] Falha ao carregar estagios do Ploomes', error);
        return [];
      }),
    ]);

    const rawList = Array.isArray(fetchedBusinesses) ? fetchedBusinesses : (fetchedBusinesses?.items || []);
    const visibleBusinesses = filterVisibleBusinesses(rawList);
    allBusinesses = enrichBusinessesWithDeals(visibleBusinesses, fetchedDeals);
    rebuildDocumentCountMap(allBusinesses, fetchedDocuments);
    syncScopeSelector();
    syncGroupingControls();
    syncSortControls();
    renderScopedDashboard();
  } catch (error) {
    console.error('[dashboard] Falha ao carregar negocios', error);
    allBusinesses = [];
    documentCountByBusiness.clear();
    syncScopeSelector();
    syncGroupingControls();
    syncSortControls();
    renderScopedDashboard();
    if (els.board) {
      els.board.innerHTML = `<div class="muted">${t('dashboard.error_loading_businesses')}</div>`;
    }
  }
}

function setupGreeting() {
  const name = authService.getUsername();
  if (els.greeting && name) {
    els.greeting.textContent = name;
  }
}

function setupScopeSelector() {
  els.scopeSelect?.addEventListener('change', () => {
    if (scopeForceMineOnly) {
      syncScopeSelector();
      return;
    }
    const nextScope = els.scopeSelect.value === 'mine' ? 'mine' : 'all';
    setBusinessScope(nextScope);
  });

  window.addEventListener(BUSINESS_SCOPE_EVENT, (event) => {
    const nextScope = event?.detail?.scope || 'all';
    if (!scopeForceMineOnly) {
      if (els.scopeSelect) els.scopeSelect.value = nextScope;
    } else {
      syncScopeSelector();
    }
    closeDashboardFilterMenus();
    renderScopedDashboard();
  });
}

function setupDashboardControls() {
  els.groupingButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const nextMode = button.dataset.dashboardGrouping === 'ploomesStage'
        ? 'ploomesStage'
        : 'owner';
      if (uiState.groupMode === nextMode) return;
      uiState.groupMode = nextMode;
      syncGroupingControls();
      renderScopedDashboard();
    });
  });

  els.sortFieldSelect?.addEventListener('change', () => {
    uiState.sortField = els.sortFieldSelect.value === 'title' ? 'title' : 'date';
    syncSortControls();
    renderScopedDashboard();
  });

  els.sortDirectionBtn?.addEventListener('click', () => {
    uiState.sortDirection = uiState.sortDirection === 'asc' ? 'desc' : 'asc';
    syncSortControls();
    renderScopedDashboard();
  });

  setupDashboardFilterMenus();
}

function syncDashboardCopy() {
  syncScopeSelector();
  syncGroupingControls();
  syncSortControls();
  syncStageFilterControls();
  syncStatusFilterControls();
  renderScopedDashboard();
}

fetch('shared/sidebar.html')
  .then((res) => res.text())
  .then((html) => {
    document.getElementById('sidebar-container').innerHTML = html;

    SidebarView.initialize();
    BusinessWizardView.initialize();

    const createBtn = document.getElementById('homeCreateBtn');
    if (createBtn) createBtn.addEventListener('click', BusinessWizardView.open);

    setupGreeting();
    setupScopeSelector();
    setupDashboardControls();
    syncDashboardCopy();
    loadBusinesses();

    window.addEventListener('i18n:locale-changed', () => {
      closeDashboardFilterMenus();
      syncDashboardCopy();
    });
  })
  .catch((error) => {
    console.error('[dashboard] Falha ao carregar sidebar', error);
    if (els.board) {
      els.board.innerHTML = `<div class="muted">${t('dashboard.error_loading_components')}</div>`;
    }
  });
