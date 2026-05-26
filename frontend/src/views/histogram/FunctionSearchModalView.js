import { $ } from '../../utils/dom.js';
import { dataService } from '../../services/dataService.js';
import { buildRoleCounts, buildRoleCountsFromRows, buildRoleLabelMap, formatRoleLabel } from '../../utils/roleLabels.js';
import { getLocale, t } from '../../i18n/index.js';

const elements = {};

let allFunctionNames = [];
let state = null;
let selectHandler = null;
let mode = 'rows';
let allowOtherCosts = false;
let otherCatalog = null;
let otherItems = [];
let activeTab = 'roles';
let selectedOtherItem = null;
let editingOtherCostColId = null;
let customLabelMap = new Map();
let allowDuplicatesOverride = null;
let filterExisting = true;
let previousZIndex = '';

function normalizeOtherCatalog(raw) {
  const map = {};
  for (const [catName, arr] of Object.entries(raw || {})) {
    if (!Array.isArray(arr)) continue;
    const items = arr
      .map(it => ({
        id: (it.id && String(it.id)) || String(it.name || ''),
        name: String(it.name || '').trim(),
        price: Number(it.price) || 0,
      }))
      .filter(it => it.name);
    if (items.length) map[catName] = items;
  }
  if (!map.OUTROS) map.OUTROS = [{ id: 'custom', name: t('shared.modals.function_search.custom_item'), price: 0 }];
  return map;
}

async function loadOtherCostsCatalog() {
  if (otherCatalog) return otherCatalog;
  try {
    const raw = await dataService.getOtherCosts();
    otherCatalog = normalizeOtherCatalog(raw);
    otherItems = Object.entries(otherCatalog).flatMap(([category, items]) =>
      items.map(item => ({ category, ...item }))
    );
  } catch (e) {
    console.error('Erro ao carregar outros custos:', e);
    otherCatalog = normalizeOtherCatalog({});
    otherItems = [];
  }
  return otherCatalog;
}

function resolveExistingFunctions(stateData) {
  if (!filterExisting) return [];
  const version = stateData.versions[stateData.selectedVersionIndex];
  if (mode === 'cols') {
    return (version.grid?.cols || []).map(col => col?.role).filter(Boolean);
  }
  const currentRows = version.grid.rows;
  if (currentRows instanceof Map) {
    return Array.from(currentRows.keys()).filter(Boolean);
  }
  return Array.isArray(currentRows)
    ? currentRows.map(row => row?.name).filter(Boolean)
    : Object.keys(currentRows || {});
}

function renderList(searchTerm = '') {
  if (!elements.listContainer) return;

  const term = searchTerm.trim().toLowerCase();

  const stateData = state.getState();
  const existingFunctions = resolveExistingFunctions(stateData);
  const allowDuplicates = typeof allowDuplicatesOverride === 'boolean'
    ? allowDuplicatesOverride
    : (mode === 'cols' || mode === 'rows');
  const version = stateData.versions[stateData.selectedVersionIndex];
  const laborCols = mode === 'cols'
    ? (version.grid?.cols || []).filter(col => col?.kind !== 'otherCost')
    : [];
  const roleCounts = allowDuplicates
    ? (mode === 'cols' ? buildRoleCounts(laborCols) : buildRoleCountsFromRows(version.grid?.rows || {}))
    : new Map();

  const availableFunctions = allowDuplicates
    ? allFunctionNames
    : allFunctionNames.filter(name => !existingFunctions.includes(name));

  const filteredFunctions = term
    ? availableFunctions.filter((name) => {
      const baseLabel = customLabelMap.get(name) || name;
      const displayName = allowDuplicates
        ? formatRoleLabel(baseLabel, (roleCounts.get(name) || 0) + 1)
        : baseLabel;
      return name.toLowerCase().includes(term) || displayName.toLowerCase().includes(term);
    })
    : availableFunctions;

  elements.listContainer.innerHTML = '';
  if (filteredFunctions.length === 0) {
    const emptyMessage = allowDuplicates
      ? t('shared.modals.function_search.no_function_found')
      : t('shared.modals.function_search.no_function_or_all_added');
    elements.listContainer.innerHTML = `<div class="muted" style="padding: 10px;">${emptyMessage}</div>`;
    return;
  }

  filteredFunctions.forEach(funcName => {
    const item = document.createElement('div');
    const baseLabel = customLabelMap.get(funcName) || funcName;
    const displayName = allowDuplicates
      ? formatRoleLabel(baseLabel, (roleCounts.get(funcName) || 0) + 1)
      : baseLabel;
    item.textContent = displayName;
    item.style.padding = '8px 12px';
    item.style.cursor = 'pointer';
    item.addEventListener('click', () => {
      if (typeof selectHandler === 'function') {
        selectHandler(funcName);
      } else if (mode === 'cols') {
        const version = state.getState().versions[state.getState().selectedVersionIndex];
        const roles = (version.grid?.cols || []).filter(col => col?.kind !== 'otherCost').map(col => col.role);
        state.setColumns([...roles, funcName]);
      } else {
        state.addRow(funcName);
      }
      close();
    });
    item.addEventListener('mouseenter', () => item.style.backgroundColor = '#f0f0f0');
    item.addEventListener('mouseleave', () => item.style.backgroundColor = 'transparent');
    elements.listContainer.appendChild(item);
  });
}

function getOtherItemKey(item) {
  if (!item) return '';
  return `${item.category || ''}::${item.id || item.name || ''}`;
}

function setSelectedOtherItem(item) {
  selectedOtherItem = item || null;
  if (elements.otherCostSelected) {
    elements.otherCostSelected.textContent = selectedOtherItem
      ? t('shared.modals.function_search.selected_item', {
        category: selectedOtherItem.category,
        name: selectedOtherItem.name,
      })
      : t('shared.modals.function_search.select_item_above');
  }
  if (elements.otherCostAddBtn) {
    elements.otherCostAddBtn.disabled = !selectedOtherItem;
  }

  const activeKey = getOtherItemKey(selectedOtherItem);
  elements.otherCostSearchList?.querySelectorAll('[data-oc-key]').forEach((el) => {
    el.classList.toggle('is-selected', el.getAttribute('data-oc-key') === activeKey);
  });
}

function renderOtherSearchResults(term = '') {
  if (!elements.otherCostSearchList) return;
  const query = term.trim().toLowerCase();
  const results = query
    ? otherItems.filter(it =>
      it.name.toLowerCase().includes(query) ||
      it.category.toLowerCase().includes(query)
    )
    : otherItems;

  elements.otherCostSearchList.innerHTML = '';
  if (results.length === 0) {
    elements.otherCostSearchList.innerHTML = `<div class="muted" style="padding: 10px;">${t('shared.modals.function_search.no_item_found')}</div>`;
    return;
  }

  const activeKey = getOtherItemKey(selectedOtherItem);
  results.slice(0, 60).forEach(it => {
    const row = document.createElement('div');
    row.textContent = `${it.category} - ${it.name}`;
    row.style.padding = '6px 10px';
    row.style.cursor = 'pointer';
    const key = getOtherItemKey(it);
    row.setAttribute('data-oc-key', key);
    if (activeKey && activeKey === key) row.classList.add('is-selected');
    row.addEventListener('click', () => setSelectedOtherItem(it));
    row.addEventListener('mouseenter', () => row.style.backgroundColor = '#f0f0f0');
    row.addEventListener('mouseleave', () => row.style.backgroundColor = 'transparent');
    elements.otherCostSearchList.appendChild(row);
  });
}

function renderOtherCostLinkOptions(selectedId = '') {
  if (!elements.otherCostLinkSelect) return;
  const version = state.getState().versions[state.getState().selectedVersionIndex];
  const laborCols = (version.grid?.cols || []).filter(col => col?.kind !== 'otherCost');
  const labelById = buildRoleLabelMap(laborCols);

  elements.otherCostLinkSelect.innerHTML = '';
  const optNone = document.createElement('option');
  optNone.value = '';
  optNone.textContent = t('shared.modals.function_search.no_association');
  elements.otherCostLinkSelect.appendChild(optNone);

  laborCols.forEach(col => {
    const opt = document.createElement('option');
    opt.value = col.id;
    opt.textContent = labelById.get(col.id) || col.role || col.label || col.id;
    elements.otherCostLinkSelect.appendChild(opt);
  });

  elements.otherCostLinkSelect.disabled = laborCols.length === 0;
  elements.otherCostLinkSelect.value = selectedId || '';
}

function setActiveTab(tab) {
  activeTab = tab === 'other' ? 'other' : 'roles';
  const isOther = activeTab === 'other';
  if (elements.tabRoles) elements.tabRoles.classList.toggle('active', !isOther);
  if (elements.tabOther) elements.tabOther.classList.toggle('active', isOther);
  if (elements.paneRoles) elements.paneRoles.hidden = isOther;
  if (elements.paneOther) elements.paneOther.hidden = !isOther;
}

function resetOtherCostState() {
  editingOtherCostColId = null;
  setSelectedOtherItem(null);
  if (elements.otherCostLinkSelect) elements.otherCostLinkSelect.value = '';
  if (elements.otherCostMultiplier) elements.otherCostMultiplier.value = '1';
  if (elements.otherCostAddBtn) elements.otherCostAddBtn.textContent = t('shared.modals.function_search.add_button');
}

async function open(options = {}) {
  if (!elements.modal) return;
  const { onSelect, mode: nextMode, allowOtherCosts: allowCosts, activeTab: preferredTab, otherCostEdit, catalog, allowDuplicates, filterExisting: filterExistingOpt, title } = options || {};
  selectHandler = typeof onSelect === 'function' ? onSelect : null;
  allowDuplicatesOverride = typeof allowDuplicates === 'boolean' ? allowDuplicates : null;
  filterExisting = typeof filterExistingOpt === 'boolean' ? filterExistingOpt : true;
  customLabelMap = new Map();

  if (elements.titleEl) {
    elements.titleEl.textContent = title || t('shared.modals.function_search.title');
  }

  if (Array.isArray(catalog) && catalog.length > 0) {
    mode = nextMode || 'picker';
    allowOtherCosts = false;
    filterExisting = typeof filterExistingOpt === 'boolean' ? filterExistingOpt : false;
    allFunctionNames = catalog
      .map(item => {
        if (typeof item === 'string') return item;
        const value = item?.value ?? item?.id ?? item?.label ?? '';
        const label = item?.label ?? value;
        if (value) customLabelMap.set(String(value), String(label));
        return value;
      })
      .filter(Boolean);
  } else {
    mode = nextMode === 'cols' ? 'cols' : 'rows';
    allowOtherCosts = Boolean(allowCosts) && typeof state.addOtherCostColumn === 'function';
  }

  if (elements.tabOther) elements.tabOther.hidden = !allowOtherCosts;
  setActiveTab(preferredTab === 'other' ? 'other' : 'roles');

  const version = state.getState().versions[state.getState().selectedVersionIndex];
  const costs = version.costs;
  if (!Array.isArray(catalog) || catalog.length === 0) {
    allFunctionNames = Object.keys(costs.rates)
      .sort((a, b) => a.localeCompare(b, getLocale(), { sensitivity: 'base' }));
  }
  renderList();

  if (allowOtherCosts) {
    await loadOtherCostsCatalog();
    resetOtherCostState();
    renderOtherSearchResults(elements.otherCostSearchInput?.value || '');
    renderOtherCostLinkOptions();

    if (otherCostEdit?.colId) {
      editingOtherCostColId = otherCostEdit.colId;
      const match = otherItems.find(item =>
        String(item.id) === String(otherCostEdit.itemId) &&
        String(item.category) === String(otherCostEdit.category)
      );
      if (match) setSelectedOtherItem(match);
      renderOtherCostLinkOptions(otherCostEdit.linkToColId || '');
      if (elements.otherCostMultiplier) {
        const mult = Number.isFinite(Number(otherCostEdit.multiplier)) ? otherCostEdit.multiplier : 1;
        elements.otherCostMultiplier.value = String(mult);
      }
      if (elements.otherCostAddBtn) elements.otherCostAddBtn.textContent = t('shared.modals.function_search.save_button');
      setActiveTab('other');
    }
  }

  elements.modal.hidden = false;
  if (elements.modal) {
    previousZIndex = elements.modal.style.zIndex || '';
    elements.modal.style.zIndex = '140';
  }
  if (elements.searchInput) elements.searchInput.focus();
}

function close() {
  if (!elements.modal) return;
  elements.modal.hidden = true;
  if (elements.modal) {
    elements.modal.style.zIndex = previousZIndex;
    previousZIndex = '';
  }
  if (elements.searchInput) elements.searchInput.value = '';
  if (elements.otherCostSearchInput) elements.otherCostSearchInput.value = '';
  resetOtherCostState();
}

function addOtherCostColumn() {
  if (!selectedOtherItem) return;
  const linkToColId = elements.otherCostLinkSelect?.value || '';
  const rawMultiplier = Number(elements.otherCostMultiplier?.value);
  const multiplier = Number.isFinite(rawMultiplier) ? rawMultiplier : 1;

  if (editingOtherCostColId && typeof state.updateOtherCostColumn === 'function') {
    state.updateOtherCostColumn(editingOtherCostColId, {
      category: selectedOtherItem.category,
      itemId: selectedOtherItem.id,
      itemName: selectedOtherItem.name,
      unitPrice: selectedOtherItem.price,
      linkToColId,
      multiplier,
    });
  } else if (typeof state.addOtherCostColumn === 'function') {
    state.addOtherCostColumn({
      category: selectedOtherItem.category,
      itemId: selectedOtherItem.id,
      itemName: selectedOtherItem.name,
      unitPrice: selectedOtherItem.price,
      linkToColId,
      multiplier,
    });
  }
  close();
}

export const FunctionSearchModalView = {
  initialize(appState) {
    state = appState || window.state;
    if (!state) return;
    elements.modal = $('#functionSearchModal');
    elements.titleEl = $('#functionSearchTitle');
    elements.closeBtn = $('#functionSearchClose');
    elements.cancelBtn = $('#functionSearchCancel');
    elements.searchInput = $('#functionSearchInput');
    elements.listContainer = $('#functionSearchList');
    elements.tabRoles = $('#functionSearchTabRoles');
    elements.tabOther = $('#functionSearchTabOther');
    elements.paneRoles = $('#functionSearchPaneRoles');
    elements.paneOther = $('#functionSearchPaneOther');
    elements.otherCostSearchInput = $('#otherCostSearchInput');
    elements.otherCostSearchList = $('#otherCostSearchList');
    elements.otherCostAddBtn = $('#otherCostAddBtn');
    elements.otherCostSelected = $('#otherCostSelected');
    elements.otherCostLinkSelect = $('#otherCostLinkSelect');
    elements.otherCostMultiplier = $('#otherCostMultiplier');

    if (!elements.modal) return;
    console.log('FunctionSearchModalView Initialized.');
    elements.closeBtn.addEventListener('click', close);
    elements.cancelBtn.addEventListener('click', close);
    elements.searchInput.addEventListener('input', (e) => renderList(e.target.value));

    elements.tabRoles?.addEventListener('click', () => setActiveTab('roles'));
    elements.tabOther?.addEventListener('click', () => setActiveTab('other'));
    elements.otherCostSearchInput?.addEventListener('input', (e) => renderOtherSearchResults(e.target.value));
    elements.otherCostAddBtn?.addEventListener('click', addOtherCostColumn);
  },
  open,
};
