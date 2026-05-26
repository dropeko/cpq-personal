import { $ } from '../../utils/dom.js';
import { FunctionSearchModalView } from './FunctionSearchModalView.js';
// The state is imported as a store, so we'll alias it to avoid confusion
// and use its methods to interact with the application state.

// --- State and Configuration ---
let stateStore = null;
const money = (v) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function getFunctionCatalog() {
  const buildFromState = (current) => {
    if (!current) return [];
    const version = current.versions?.[current.selectedVersionIndex];
    if (!version) return [];

    const catalog = new Map();
    const addRole = (value, label, workers = 0) => {
      const key = String(value || '').trim();
      if (!key) return;
      const existing = catalog.get(key);
      const nextLabel = String(label || key).trim() || key;
      const nextWorkers = Number(workers) || 0;
      if (!existing) {
        catalog.set(key, { value: key, label: nextLabel, workers: nextWorkers });
        return;
      }
      const merged = {
        value: existing.value,
        label: existing.label || nextLabel,
        workers: Number(existing.workers) || nextWorkers,
      };
      catalog.set(key, merged);
    };

    if (current.type === 'cronogram') {
      const cols = Array.isArray(version.grid?.cols) ? version.grid.cols : [];
      cols
        .filter(col => col?.kind !== 'otherCost')
        .forEach(col => addRole(col.role || col.id, col.role || col.label || col.id, 0));
    } else {
      const rowsObj = version.grid?.rows || {};
      if (rowsObj instanceof Map) {
        rowsObj.forEach((row, key) => {
          addRole(key, row?.label || row?.role || key, row?.workers);
        });
      } else if (Array.isArray(rowsObj)) {
        rowsObj.forEach((row) => {
          const key = row?.label || row?.role || row?.name || row?.id;
          addRole(key, row?.label || row?.role || row?.name || key, row?.workers);
        });
      } else if (rowsObj && typeof rowsObj === 'object') {
        Object.entries(rowsObj).forEach(([key, row]) => {
          addRole(key, row?.label || row?.role || key, row?.workers);
        });
      }
    }

    return Array.from(catalog.values()).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  };

  const current = stateStore?.getState?.();
  let catalog = buildFromState(current);
  if (catalog.length === 0 && window._appState) {
    catalog = buildFromState(window._appState);
  }
  return catalog;
}

function getCurrentStateSnapshot() {
  const current = stateStore?.getState?.();
  if (current) return current;
  if (window._appState) return window._appState;
  return null;
}

function resolveCurrentVersion(current) {
  if (!current) return null;
  const index = Number.isFinite(current.selectedVersionIndex) ? current.selectedVersionIndex : 0;
  return current.versions?.[index] || current.versions?.[0] || null;
}

function getAutoLodgingDays() {
  const current = getCurrentStateSnapshot();
  const version = resolveCurrentVersion(current);
  if (!current || !version) return 1;

  let days = 0;
  if (current.type === 'cronogram') {
    days = Number(current?.derived?.plan?.totalDays);
  } else {
    const columns = Array.isArray(version.grid?.columns) ? version.grid.columns : [];
    const rowsObj = version.grid?.rows || {};
    const rows = (rowsObj instanceof Map)
      ? Array.from(rowsObj.values())
      : (Array.isArray(rowsObj) ? rowsObj : Object.values(rowsObj));
    const maxRowDays = rows.reduce((max, row) => Math.max(max, Number(row?.days) || 0), 0);
    days = Math.max(columns.length, maxRowDays);
  }

  if (!Number.isFinite(days) || days <= 0) return 1;
  return Math.ceil(days);
}

// --- DOM References ---
const viewRefs = {}; // For the summary view on the main page
const mainModalRefs = {}; // For the main logistics modal
const itemModalRefs = {}; // For the add/edit item modal

let localItems = []; // Local copy of items while modal is open

function sanitizeItems(items) {
  return Array.isArray(items) ? items.filter(Boolean) : [];
}

function renderSummary(items) {
  if (!viewRefs.summaryContainer) return;
  const safeItems = sanitizeItems(items);
  viewRefs.summaryContainer.innerHTML = '';

  if (safeItems.length === 0) {
    viewRefs.summaryContainer.innerHTML = '<div class="muted">Nenhum item de logística geral adicionado.</div>';
    if (viewRefs.totalWrapper) viewRefs.totalWrapper.hidden = true;
    return;
  }

  const list = document.createElement('ul');
  list.className = 'log-summary-list';
  let total = 0;

  safeItems.forEach(item => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${item.label}</span>: <b>R$ ${money(item.subtotal)}</b>`;
    list.appendChild(li);
    total += Number(item.subtotal) || 0;
  });

  viewRefs.summaryContainer.appendChild(list);
  if (viewRefs.totalDisplay) viewRefs.totalDisplay.textContent = money(total);
  if (viewRefs.totalWrapper) viewRefs.totalWrapper.hidden = false;
}

/**
 * Loads modal HTML from external files and injects them into a placeholder.
 */
async function loadModals() {
  const placeholder = $('#generalLogisticModal-placeholder');
  if (!placeholder || placeholder.dataset.loaded) return;

  try {
    const [mainModalHtml, itemModalHtml] = await Promise.all([
      fetch('shared/logGeneral.html').then(res => res.text()),
      fetch('shared/logGeneralItem.html').then(res => res.text())
    ]);
    placeholder.innerHTML += mainModalHtml;
    placeholder.innerHTML += itemModalHtml;
    placeholder.dataset.loaded = 'true';
    window.dispatchEvent(new CustomEvent('interaction-notes-refresh'));
  } catch (error) {
    console.error('Error loading logistics modals:', error);
    placeholder.innerHTML = '<p>Error loading modals.</p>';
  }
}


/**
 * Populates DOM references for all parts of the feature.
 */
function mapElements() {
  // Main page summary
  viewRefs.card = $('#generalLogisticsCard');
  viewRefs.summaryContainer = $('#generalLogisticsSummary');
  viewRefs.totalDisplay = $('#generalLogisticsTotal');
  viewRefs.totalWrapper = viewRefs.totalDisplay?.parentElement.parentElement;
  viewRefs.openBtn = $('#openGeneralLogisticsBtn');

  // Main modal
  const m = $('#logGenModal');
  if (!m) return;
  mainModalRefs.modal = m;
  mainModalRefs.close = m.querySelector('#logGenClose');
  mainModalRefs.cancel = m.querySelector('#logGenCancel');
  mainModalRefs.ok = m.querySelector('#logGenOk');
  mainModalRefs.add = m.querySelector('#logGenAdd');
  mainModalRefs.list = m.querySelector('#logGenListWrap');
  mainModalRefs.cards = m.querySelector('#logGenCards');
  mainModalRefs.total = m.querySelector('#logGenTotal');
  mainModalRefs.empty = m.querySelector('#logGenEmpty');
  mainModalRefs.addCentered = m.querySelector('#logGenAddCentered');

  // Item modal
  const im = $('#logGenItemModal');
  if (!im) return;
  itemModalRefs.modal = im;
  itemModalRefs.titleEl = im.querySelector('#logGenItemTitle span');
  itemModalRefs.okBtn = im.querySelector('#lgimOk');
  itemModalRefs.cancelBtn = im.querySelector('#lgimCancel');
  itemModalRefs.closeBtn = im.querySelector('#lgimClose');
  itemModalRefs.typeSel = im.querySelector('#lgimType');
  itemModalRefs.desc = im.querySelector('#lgimDesc');
  itemModalRefs.subSpan = im.querySelector('#lgimSubtotal');
  itemModalRefs.inputs = Array.from(im.querySelectorAll('input, select'));
  itemModalRefs.fieldsets = {
    vehicle: im.querySelector('#lgimVehicle'),
    plane: im.querySelector('#lgimPlane'),
    bus: im.querySelector('#lgimBus'),
    uber: im.querySelector('#lgimUber'),
    lodging: im.querySelector('#lgimLodging'),
    other: im.querySelector('#lgimOther'),
  };
  itemModalRefs.lodging = {
    roleTbody: im.querySelector('#lgim_lod_role_tbody'),
    days: im.querySelector('#lgim_lod_days'),
    singleList: im.querySelector('#lgim_lod_single_list'),
    singlePicker: im.querySelector('#lgim_lod_single_picker'),
    singlePrice: im.querySelector('#lgim_lod_single_price'),
    singleRooms: im.querySelector('#lgim_lod_single_rooms'),
    doubleList: im.querySelector('#lgim_lod_double_list'),
    doublePicker: im.querySelector('#lgim_lod_double_picker'),
    doublePrice: im.querySelector('#lgim_lod_double_price'),
    doubleRooms: im.querySelector('#lgim_lod_double_rooms'),
    tripleList: im.querySelector('#lgim_lod_triple_list'),
    triplePicker: im.querySelector('#lgim_lod_triple_picker'),
    triplePrice: im.querySelector('#lgim_lod_triple_price'),
    tripleRooms: im.querySelector('#lgim_lod_triple_rooms'),
  };
}

// --- Item Modal Logic (adapted from logGeneralItem.js) ---

function openLogGeneralItemModal(opts = {}) {
  return new Promise((resolve) => {
    const { seed, mode = 'add' } = opts;
    const { modal, titleEl, okBtn, typeSel, desc, subSpan, inputs, fieldsets, cancelBtn, closeBtn, lodging } = itemModalRefs;

    const autoLodgingDays = getAutoLodgingDays();
    const setLodgingDays = (value) => {
      if (!lodging?.days) return;
      const raw = Number(value);
      const next = Number.isFinite(raw) && raw > 0 ? raw : autoLodgingDays;
      lodging.days.value = String(next);
    };

    // Reset form
    inputs.forEach(el => {
      if (el.tagName === 'SELECT' && el.multiple) {
        Array.from(el.options).forEach(opt => { opt.selected = false; });
      } else if (el.type === 'select-one') {
        el.selectedIndex = 0;
      } else if (el.type !== 'button') {
        el.value = el.dataset.default || (el.id === 'lgim_v_count' ? '1' : '0');
      }
    });
    desc.value = '';
    setLodgingDays(autoLodgingDays);

    const roleCatalog = getFunctionCatalog();
    const roleByValue = new Map(roleCatalog.map(role => [role.value, role]));
    const workersByRole = new Map(roleCatalog.map(role => [role.value, role.workers]));
    const selections = { single: [], double: [], triple: [] };

    const registerRole = (value) => {
      if (!value || roleByValue.has(value)) return;
      const role = { value, label: value, workers: 0 };
      roleCatalog.push(role);
      roleByValue.set(value, role);
      workersByRole.set(value, 0);
    };

    const allSelected = () => new Set([
      ...selections.single,
      ...selections.double,
      ...selections.triple,
    ]);

    const renderRoleTable = () => {
      if (!lodging?.roleTbody) return;
      const selected = allSelected();
      lodging.roleTbody.innerHTML = '';
      const sorted = roleCatalog
        .slice()
        .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
      if (sorted.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="2" class="lod-empty">Nenhuma função cadastrada.</td>';
        lodging.roleTbody.appendChild(tr);
        return;
      }
      sorted.forEach(role => {
        const tr = document.createElement('tr');
        tr.dataset.role = role.value;
        if (selected.has(role.value)) tr.classList.add('is-selected');
        tr.innerHTML = `
          <td>${role.label}</td>
          <td class="lod-count">${Number(role.workers) || 0}</td>
        `;
        lodging.roleTbody.appendChild(tr);
      });
    };

    const renderRoleList = (listEl, values, sectionKey) => {
      if (!listEl) return;
      listEl.innerHTML = '';
      if (!values.length) {
        const empty = document.createElement('span');
        empty.className = 'lod-role-empty';
        empty.textContent = 'Nenhuma função adicionada';
        listEl.appendChild(empty);
        return;
      }
      values.forEach(value => {
        const role = roleByValue.get(value) || { label: value };
        const pill = document.createElement('div');
        pill.className = 'lod-role-pill';
        pill.innerHTML = `
          <span>${role.label}</span>
          <button type="button" class="lod-role-remove" data-section="${sectionKey}" data-role="${value}" aria-label="Remover">×</button>
        `;
        listEl.appendChild(pill);
      });
    };

    const updatePickerBoxes = () => {
      const selected = allSelected();
      const available = roleCatalog.filter(role => !selected.has(role.value));
      const updateBox = (btnEl) => {
        if (!btnEl) return;
        const disabled = available.length === 0;
        btnEl.disabled = disabled;
        btnEl.classList.toggle('is-disabled', disabled);
        const labelEl = btnEl.querySelector('.lod-picker-label');
        if (labelEl) {
          labelEl.textContent = disabled ? 'Sem funções disponíveis' : 'Adicionar função';
        }
      };
      updateBox(lodging?.singlePicker);
      updateBox(lodging?.doublePicker);
      updateBox(lodging?.triplePicker);
    };

    const renderSelections = () => {
      renderRoleTable();
      renderRoleList(lodging?.singleList, selections.single, 'single');
      renderRoleList(lodging?.doubleList, selections.double, 'double');
      renderRoleList(lodging?.tripleList, selections.triple, 'triple');
      updatePickerBoxes();
    };

    const addRole = (sectionKey) => {
      const picker = lodging?.[`${sectionKey}Picker`];
      const value = picker?.value;
      if (!value) return;
      registerRole(value);
      const selected = allSelected();
      if (selected.has(value)) return;
      selections[sectionKey] = [...selections[sectionKey], value];
      renderSelections();
      recalcSubtotal();
    };

    const openRolePicker = (sectionKey, title) => {
      const selected = allSelected();
      const available = roleCatalog.filter(role => !selected.has(role.value));
      FunctionSearchModalView.open({
        mode: 'picker',
        title: title || 'Selecionar função',
        catalog: available.length
          ? available.map(role => ({ value: role.value, label: role.label }))
          : roleCatalog.map(role => ({ value: role.value, label: role.label })),
        filterExisting: false,
        allowDuplicates: false,
        onSelect: (value) => {
          registerRole(value);
          selections[sectionKey] = [...selections[sectionKey], value];
          renderSelections();
          recalcSubtotal();
        },
      });
    };

    const removeRole = (sectionKey, value) => {
      selections[sectionKey] = selections[sectionKey].filter(role => role !== value);
      renderSelections();
      recalcSubtotal();
    };

    titleEl.textContent = (mode === 'edit') ? 'Editar item de logística' : 'Novo item de logística';
    okBtn.textContent = (mode === 'edit') ? 'Salvar' : 'Adicionar';

    const N = (v) => Number(v) || 0;
    const C = (v) => Math.max(1, N(v) || 1); // count >= 1
    const sumWorkers = (values) => values.reduce((sum, value) => sum + (workersByRole.get(value) || 0), 0);
    const roomsNeeded = (workers, capacity) => {
      if (!capacity || !Number.isFinite(capacity)) return 0;
      return workers > 0 ? Math.ceil(workers / capacity) : 0;
    };

    const readLodgingMeta = () => {
      const singleRoles = [...selections.single];
      const doubleRoles = [...selections.double];
      const tripleRoles = [...selections.triple];

      const singleWorkers = sumWorkers(singleRoles);
      const doubleWorkers = sumWorkers(doubleRoles);
      const tripleWorkers = sumWorkers(tripleRoles);

      const singleRooms = roomsNeeded(singleWorkers, 1);
      const doubleRooms = roomsNeeded(doubleWorkers, 2);
      const tripleRooms = roomsNeeded(tripleWorkers, 3);

      const singlePrice = N(lodging?.singlePrice?.value);
      const doublePrice = N(lodging?.doublePrice?.value);
      const triplePrice = N(lodging?.triplePrice?.value);
      const days = Math.max(1, N(lodging?.days?.value) || autoLodgingDays);

      if (lodging?.singleRooms) lodging.singleRooms.value = String(singleRooms);
      if (lodging?.doubleRooms) lodging.doubleRooms.value = String(doubleRooms);
      if (lodging?.tripleRooms) lodging.tripleRooms.value = String(tripleRooms);

      const subtotal =
        ((singleRooms * singlePrice) +
        (doubleRooms * doublePrice) +
        (tripleRooms * triplePrice)) * days;

      return {
        days,
        single: { roles: singleRoles, workers: singleWorkers, rooms: singleRooms, price: singlePrice },
        double: { roles: doubleRoles, workers: doubleWorkers, rooms: doubleRooms, price: doublePrice },
        triple: { roles: tripleRoles, workers: tripleWorkers, rooms: tripleRooms, price: triplePrice },
        subtotal,
      };
    };

    function recalcSubtotal() {
      const t = typeSel.value;
      let sub = 0;
      if (t === 'vehicle') {
        const d = N(modal.querySelector('#lgim_v_days').value);
        const dy = N(modal.querySelector('#lgim_v_daily').value);
        const km = N(modal.querySelector('#lgim_v_kmday').value);
        const cs = N(modal.querySelector('#lgim_v_cons').value);
        const fp = N(modal.querySelector('#lgim_v_fuel').value);
        const cnt = C(modal.querySelector('#lgim_v_count').value);
        const rent = d * dy;
        const fuel = (d * km > 0 && cs > 0 && fp > 0) ? ((d * km) / cs) * fp : 0;
        sub = (rent + fuel) * cnt;
      } else if (t === 'plane') {
        sub = N(modal.querySelector('#lgim_p_go').value) + N(modal.querySelector('#lgim_p_back').value);
      } else if (t === 'bus') {
        sub = N(modal.querySelector('#lgim_b_go').value) + N(modal.querySelector('#lgim_b_back').value);
      } else if (t === 'uber') {
        sub = N(modal.querySelector('#lgim_u_go').value) + N(modal.querySelector('#lgim_u_back').value);
      } else if (t === 'lodging') {
        const meta = readLodgingMeta();
        sub = meta.subtotal;
      } else if (t === 'other') {
        sub = N(modal.querySelector('#lgim_o_subtotal').value);
      }
      subSpan.textContent = money(sub);
    }

    function showFieldset(type) {
      Object.values(fieldsets || {}).forEach((fs) => {
        if (fs) fs.hidden = true;
      });
      if (fieldsets?.[type]) fieldsets[type].hidden = false;
    }

    const seedSelections = (meta) => {
      const seedRoles = {
        single: Array.isArray(meta.single?.roles) ? meta.single.roles : [],
        double: Array.isArray(meta.double?.roles) ? meta.double.roles : [],
        triple: Array.isArray(meta.triple?.roles) ? meta.triple.roles : [],
      };
      Object.values(seedRoles).flat().forEach(registerRole);
      selections.single = Array.from(new Set(seedRoles.single));
      selections.double = Array.from(new Set(seedRoles.double));
      selections.triple = Array.from(new Set(seedRoles.triple));
      renderSelections();
    };

    // Seed for editing
    if (seed) {
      typeSel.value = seed.type || 'vehicle';
      desc.value = seed.label || '';
      const meta = seed.meta || {};
      if (seed.type === 'vehicle') {
        modal.querySelector('#lgim_v_days').value = meta.days ?? 0;
        modal.querySelector('#lgim_v_daily').value = meta.daily ?? 0;
        modal.querySelector('#lgim_v_kmday').value = meta.kmPerDay ?? 0;
        modal.querySelector('#lgim_v_cons').value = meta.consumption ?? 0;
        modal.querySelector('#lgim_v_fuel').value = meta.fuelPrice ?? 0;
        modal.querySelector('#lgim_v_count').value = meta.count ?? 1;
      } else if (['plane', 'bus', 'uber'].includes(seed.type)) {
        modal.querySelector(`#lgim_${seed.type.charAt(0)}_go`).value = meta.go ?? 0;
        modal.querySelector(`#lgim_${seed.type.charAt(0)}_back`).value = meta.back ?? 0;
      } else if (seed.type === 'lodging') {
        if (lodging?.singlePrice) lodging.singlePrice.value = meta.single?.price ?? 0;
        if (lodging?.doublePrice) lodging.doublePrice.value = meta.double?.price ?? 0;
        if (lodging?.triplePrice) lodging.triplePrice.value = meta.triple?.price ?? 0;
        setLodgingDays(meta.days ?? autoLodgingDays);
        seedSelections(meta);
      } else if (seed.type === 'other') {
        modal.querySelector('#lgim_o_subtotal').value = seed.subtotal ?? 0;
      }
    }

    const onOk = () => {
      const t = typeSel.value;
      const id = seed?.id || ('gen_' + Date.now());
      let meta = {}, subtotal = 0, label = (desc.value || '').trim();

      if (t === 'vehicle') {
        meta = {
          days: N(modal.querySelector('#lgim_v_days').value),
          daily: N(modal.querySelector('#lgim_v_daily').value),
          kmPerDay: N(modal.querySelector('#lgim_v_kmday').value),
          consumption: N(modal.querySelector('#lgim_v_cons').value),
          fuelPrice: N(modal.querySelector('#lgim_v_fuel').value),
          count: C(modal.querySelector('#lgim_v_count').value),
        };
        const rent = meta.days * meta.daily;
        const fuel = (meta.days * meta.kmPerDay > 0 && meta.consumption > 0 && meta.fuelPrice > 0)
          ? ((meta.days * meta.kmPerDay) / meta.consumption) * meta.fuelPrice : 0;
        subtotal = (rent + fuel) * meta.count;
        if (!label) {
          const carWord = meta.count > 1 ? 'carros' : 'carro';
          label = `${meta.count} ${carWord}, ${meta.days}d, ${meta.kmPerDay} km/dia`;
        }
      } else if (['plane', 'bus', 'uber'].includes(t)) {
        const prefix = t.charAt(0);
        meta = { go: N(modal.querySelector(`#lgim_${prefix}_go`).value), back: N(modal.querySelector(`#lgim_${prefix}_back`).value) };
        subtotal = meta.go + meta.back;
        if (!label) label = `${t.charAt(0).toUpperCase() + t.slice(1)} ida/volta`;
      } else if (t === 'lodging') {
        const metaData = readLodgingMeta();
        meta = metaData;
        subtotal = metaData.subtotal;
        if (!label) {
          const daysLabel = meta.days > 1 ? `${meta.days} diárias` : `${meta.days} diária`;
          label = `Hospedagem (${daysLabel}): S${meta.single.rooms} D${meta.double.rooms} T${meta.triple.rooms}`;
        }
      } else if (t === 'other') {
        subtotal = N(modal.querySelector('#lgim_o_subtotal').value);
        if (!label) label = 'Outro custo logístico';
      }

      cleanup();
      resolve({ id, type: t, label, subtotal, meta });
    };

    const onCancel = () => {
      cleanup();
      resolve(null);
    };

    const cleanup = () => {
      modal.hidden = true;
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      closeBtn.removeEventListener('click', onCancel);
      typeSel.removeEventListener('change', onTypeChange);
      lodging?.singlePicker?.removeEventListener('click', onPickSingle);
      lodging?.doublePicker?.removeEventListener('click', onPickDouble);
      lodging?.triplePicker?.removeEventListener('click', onPickTriple);
      lodging?.singleList?.removeEventListener('click', onSingleListClick);
      lodging?.doubleList?.removeEventListener('click', onDoubleListClick);
      lodging?.tripleList?.removeEventListener('click', onTripleListClick);
      inputs.forEach(i => {
        i.removeEventListener('input', recalcSubtotal);
        i.removeEventListener('change', recalcSubtotal);
      });
    };

    const onSingleListClick = (event) => {
      const btn = event.target.closest('.lod-role-remove');
      if (!btn) return;
      removeRole('single', btn.dataset.role);
    };

    const onDoubleListClick = (event) => {
      const btn = event.target.closest('.lod-role-remove');
      if (!btn) return;
      removeRole('double', btn.dataset.role);
    };

    const onTripleListClick = (event) => {
      const btn = event.target.closest('.lod-role-remove');
      if (!btn) return;
      removeRole('triple', btn.dataset.role);
    };

    const onPickSingle = () => openRolePicker('single', 'Adicionar função • Quartos single');
    const onPickDouble = () => openRolePicker('double', 'Adicionar função • Quartos duplos');
    const onPickTriple = () => openRolePicker('triple', 'Adicionar função • Quartos triplos');

    const onTypeChange = () => {
      showFieldset(typeSel.value);
      recalcSubtotal();
    };

    // Attach event listeners
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    closeBtn.addEventListener('click', onCancel);
    typeSel.addEventListener('change', onTypeChange);
    lodging?.singlePicker?.addEventListener('click', onPickSingle);
    lodging?.doublePicker?.addEventListener('click', onPickDouble);
    lodging?.triplePicker?.addEventListener('click', onPickTriple);
    lodging?.singleList?.addEventListener('click', onSingleListClick);
    lodging?.doubleList?.addEventListener('click', onDoubleListClick);
    lodging?.tripleList?.addEventListener('click', onTripleListClick);
    inputs.forEach(i => {
      i.addEventListener('input', recalcSubtotal);
      i.addEventListener('change', recalcSubtotal);
    });

    // Initial setup
    showFieldset(typeSel.value);
    renderSelections();
    recalcSubtotal();
    modal.hidden = false;
  });
}

// --- Main Modal Logic (adapted from logGeneral.js) ---

function renderMainModal() {
  const { list, cards, total, empty, addCentered } = mainModalRefs;
  const has = localItems.length > 0;

  if (list) list.hidden = !has;
  if (empty) {
    empty.hidden = has;
    empty.style.display = has ? 'none' : 'flex';
  }

  cards.innerHTML = '';
  let tot = 0;

  const labelType = (t) => ({
    vehicle: 'Veículo',
    plane: 'Avião',
    bus: 'Ônibus',
    uber: 'Uber/Taxi',
    lodging: 'Hospedagem',
    other: 'Outro'
  }[t] || 'Desconhecido');

  const colorVarFor = (t) => ({
    vehicle: '--lg-veh',
    plane: '--lg-plane',
    bus: '--lg-bus',
    uber: '--lg-uber',
    lodging: '--lg-other',
    other: '--lg-other'
  }[t] || '--lg-other');

  localItems.forEach((it, idx) => {
    tot += Number(it.subtotal) || 0;
    const card = document.createElement('div');
    card.className = 'lg-card';
    card.style.setProperty('--lg-kind', `var(${colorVarFor(it.type)})`);

    const vehicleCountBadge = (it.type === 'vehicle' && Number(it?.meta?.count) > 1)
      ? `<span class="lg-badge">×${Number(it.meta.count)}</span>`
      : '';

    card.innerHTML = `
      <div class="lg-card-head">
        <span class="lg-chip">${labelType(it.type)}</span>
        <div style="display:flex;gap:6px;align-items:center">
          ${vehicleCountBadge}
          <button class="btn xs ghost" data-edit="${idx}" type="button" aria-label="Editar">Editar</button>
          <button class="btn xs ghost" data-del="${idx}" type="button" aria-label="Remover">Remover</button>
        </div>
      </div>
      <div class="lg-card-body">
        <div class="lg-desc">${it.label || '-'}</div>
        <div class="lg-sub">Subtotal</div>
        <div class="lg-money">R$ ${money(it.subtotal || 0)}</div>
      </div>
    `;
    cards.appendChild(card);
  });

  total.textContent = money(tot);

  cards.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-del'));
      localItems.splice(i, 1);
      renderMainModal();
    });
  });

  cards.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const i = Number(btn.getAttribute('data-edit'));
      const old = localItems[i];
      if (!old) return;
      const edited = await openLogGeneralItemModal({ seed: old, mode: 'edit' });
      if (!edited) return;
      localItems[i] = edited;
      renderMainModal();
    });
  });
}

async function addItemFlow() {
  const item = await openLogGeneralItemModal({ mode: 'add' });
  if (!item) return;
  localItems.push(item);
  renderMainModal();
}

function openMainModal() {
  const state = stateStore.getState();
  const version = state?.versions?.[state.selectedVersionIndex ?? 0] || state?.versions?.[0];
  const currentItems = sanitizeItems(version?.costs?.generalLog?.items);
  localItems = JSON.parse(JSON.stringify(currentItems)); // Deep copy for local editing
  renderMainModal();
  mainModalRefs.modal.hidden = false;
}

function closeMainModal() {
  mainModalRefs.modal.hidden = true;
  localItems = [];
}

function saveAndCloseMainModal() {
  // The view is no longer responsible for mutating the state directly.
  // It dispatches an action to the central state store.
  const snapshot = JSON.parse(JSON.stringify(localItems));
  if (typeof stateStore.updateGeneralLog === 'function') {
    stateStore.updateGeneralLog(snapshot);
  }
  renderSummary(snapshot);
  closeMainModal();
}

// --- Public View Object ---

export const GeneralLogisticsView = {
  async initialize(appState) {
    console.log('GeneralLogisticsView Initialized.');
    stateStore = appState || window.state;
    if (!stateStore) return;
    stateStore.subscribe(() => this.render());
    await loadModals();
    mapElements();
    this.render();

    if (!viewRefs.openBtn) return;

    viewRefs.openBtn.addEventListener('click', openMainModal);

    // Main modal listeners
    mainModalRefs.add?.addEventListener('click', addItemFlow);
    mainModalRefs.addCentered?.addEventListener('click', addItemFlow);
    mainModalRefs.close?.addEventListener('click', closeMainModal);
    mainModalRefs.cancel?.addEventListener('click', closeMainModal);
    mainModalRefs.ok?.addEventListener('click', saveAndCloseMainModal);

  },

  render() {
    const state = (typeof stateStore?.getState === 'function') ? stateStore.getState() : stateStore;
    if (!state) return;
    const version = state?.versions?.[state.selectedVersionIndex ?? 0] || state?.versions?.[0];
    const currentItems = sanitizeItems(version?.costs?.generalLog?.items);
    renderSummary(currentItems);
  }
};
