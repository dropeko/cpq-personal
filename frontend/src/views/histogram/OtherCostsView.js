import { $ } from '../../utils/dom.js';
import { dataService } from '../../services/dataService.js';

// --- Catalog loading logic (items + kits) ---
let _catalog = null; // { [categoria]: [{id, name, price}] }
let _kits = null;    // [{id,name,price?,items:[{cat,id,qty}]}]
let elements;
let _catalogKeyMap = null;
let state = null;

function isValidCatalogItem(it) {
  return it && typeof it.name === 'string' && it.name.trim() !== '' &&
    (typeof it.price === 'number' && Number.isFinite(it.price));
}

function normalizeCatalog(catalogRaw) {
  const map = {};
  for (const [catName, arr] of Object.entries(catalogRaw || {})) {
    if (!Array.isArray(arr)) continue;
    const normItems = arr
      .map(it => ({
        id: (it.id && String(it.id)) || slugify(it.name || ''),
        name: String(it.name || '').trim(),
        price: Number(it.price) || 0
      }))
      .filter(isValidCatalogItem);
    if (normItems.length) map[catName] = normItems;
  }
  if (!map['OUTROS']) map['OUTROS'] = [{ id: 'custom', name: 'Item personalizado', price: 0 }];
  return map;
}

function slugify(s) {
  return String(s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function normalizeCategoryKey(cat) {
  return String(cat || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCatalogKeyMap() {
  const normalized = {};
  const byCode = {};
  getCategories().forEach((cat) => {
    const norm = normalizeCategoryKey(cat);
    if (norm) normalized[norm] = cat;
    const match = norm.match(/^CA-?(\d{2})/);
    if (match && !byCode[match[1]]) byCode[match[1]] = cat;
  });
  _catalogKeyMap = { normalized, byCode };
}

function getCatalogCategoryKey(rawCat) {
  if (!_catalog) return '';
  if (!_catalogKeyMap) buildCatalogKeyMap();
  if (!rawCat) return '';
  const norm = normalizeCategoryKey(rawCat);
  return _catalogKeyMap.normalized[norm] || '';
}

function getCatalogCategoryKeyByCode(code) {
  if (!_catalog) return '';
  if (!_catalogKeyMap) buildCatalogKeyMap();
  return _catalogKeyMap.byCode[code] || '';
}

function resolveKitItem(kitItem) {
  if (!kitItem) return { item: null, categoryKey: '' };
  const itemId = String(kitItem.id || '').trim();
  let categoryKey = '';

  if (kitItem.cat) {
    categoryKey = getCatalogCategoryKey(kitItem.cat);
  }

  if (!categoryKey && itemId) {
    const codeMatch = itemId.match(/^(\d{2})(\d{3})$/);
    if (codeMatch) {
      categoryKey = getCatalogCategoryKeyByCode(codeMatch[1]);
    }
  }

  let item = null;

  if (categoryKey) {
    const items = getItemsFor(categoryKey);
    if (itemId) {
      item = items.find((ci) => ci.id === itemId) || null;
    }
    if (!item && itemId) {
      const codeMatch = itemId.match(/^(\d{2})(\d{3})$/);
      if (codeMatch) {
        const index = Number(codeMatch[2]) - 1;
        if (index >= 0 && index < items.length) {
          item = items[index] || null;
        }
      }
    }
  }

  if (!item && itemId) {
    for (const cat of getCategories()) {
      const found = getItemsFor(cat).find((ci) => ci.id === itemId);
      if (found) {
        item = found;
        categoryKey = cat;
        break;
      }
    }
  }

  return { item, categoryKey };
}

async function loadOtherCostsCatalog() {
  if (_catalog) return _catalog;
  try {
    const other = await dataService.getOtherCosts()
    _catalog = normalizeCatalog(other);
    _catalogKeyMap = null;
  } catch (e) {
    console.error('Error loading other costs catalog:', e);
    _catalog = normalizeCatalog({});
    _catalogKeyMap = null;
  }
  return _catalog;
}

function getCategories() {
  return _catalog ? Object.keys(_catalog) : [];
}

function getItemsFor(category) {
  return _catalog && _catalog[category] ? _catalog[category] : [];
}

function normalizeKits(kitsRaw) {
  if (!Array.isArray(kitsRaw)) return [];
  return kitsRaw.map(k => ({
    id: (k.id && String(k.id)) || '',
    name: (k.name && String(k.name).trim()) || '',
    price: Number(k.price),
    items: Array.isArray(k.items) ? k.items.map(it => ({
      cat: String(it.cat || ''),
      id: String(it.id || ''),
      qty: Number(it.qty) || 0
    })) : []
  })).filter(k => k.id && k.name);
}

async function loadKitsCatalog() {
  if (_kits) return _kits;
  try {
    const kits = await dataService.getKits();
    _kits = normalizeKits(kits);
  } catch (e) {
    console.error('Error loading kits catalog:', e);
    _kits = [];
  }
  return _kits;
}

function getKits() {
  return Array.isArray(_kits) ? _kits : [];
}

function getKitById(kitId) {
  return getKits().find(k => k.id === kitId) || null;
}

function computeKitPrice(kit) {
  if (!kit) return 0;
  // if (Number.isFinite(kit.price)) return Number(kit.price);
  const price = (kit.items || []).reduce((acc, it) => {
    const resolved = resolveKitItem(it);
    const unitPrice = Number(resolved.item?.price) || 0;
    return acc + unitPrice * (Number(it.qty) || 0);
  }, 0);
  if (price === 0 && Number.isFinite(kit.price)) return roundMoney(kit.price);
  return roundMoney(price);
}
// --- End Catalog loading logic ---

function money(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function formatMoneyInput(value) {
  return roundMoney(value).toFixed(2);
}

function buildSelect(options, selectedValue, dataField) {
  const select = document.createElement('select');
  select.dataset.field = dataField;
  options.forEach(opt => {
    const optionElement = document.createElement('option');
    optionElement.value = opt.value;
    optionElement.textContent = opt.text;
    if (opt.value === selectedValue) {
      optionElement.selected = true;
    }
    select.appendChild(optionElement);
  });
  return select;
}

function buildKitSelect(options, selectedValue) {
  const select = document.createElement('select');
  select.dataset.field = 'kit';
  options.forEach(opt => {
    const optionElement = document.createElement('option');
    optionElement.value = opt.value;
    optionElement.textContent = opt.text;
    if (opt.value === selectedValue) {
      optionElement.selected = true;
    }
    select.appendChild(optionElement);
  });
  return select;
}

function updateRowInData(rowId, updatedData) {
  const currentState = state.getState();
  const newRows = currentState.versions[currentState.selectedVersionIndex].costs.otherCosts.map(row => {
    if (row.id === rowId) {
      return { ...row, ...updatedData };
    }
    return row;
  });
  state.updateOtherCosts(newRows);
}

function updateRateioRowInData(rowId, updatedData) {
  const currentState = state.getState();
  const version = currentState.versions[currentState.selectedVersionIndex];
  const newRows = (version.costs.rateio || []).map(row => row.id === rowId ? { ...row, ...updatedData } : row);
  state.updateRateio(newRows);
}

function createItemField(selectedCategory, selectedItemId, selectedItemName) {
  if (selectedCategory === 'OUTROS') {
    const input = document.createElement('input');
    input.type = 'text';
    input.dataset.field = 'itemName';
    input.placeholder = 'Nome do item personalizado';
    input.value = selectedItemName || '';
    return input;
  } else {
    const items = getItemsFor(selectedCategory);
    return buildSelect(
      items.map(item => ({ value: item.id, text: item.name })),
      selectedItemId,
      'item'
    );
  }
}


// Atualiza o preço unitário baseado no item selecionado
function updateUnitPrice(tr, categorySelect, itemField) {
  const category = categorySelect.value;
  const unitPriceInput = tr.querySelector('[data-field="unitPrice"]');

  if (!unitPriceInput) return;

  if (category === 'OUTROS') {
    unitPriceInput.value = formatMoneyInput(0);
  } else if (itemField.tagName === 'SELECT') {
    const itemId = itemField.value;
    const item = getItemsFor(category).find(it => it.id === itemId);
    unitPriceInput.value = formatMoneyInput(item?.price ?? 0);
  }
}

// Configura listener para o campo de item
function setupItemFieldListener(itemField, tr, categorySelect, rowData) {
  if (itemField.tagName === 'INPUT') {
    const commitItemName = () => {
      updateRowInData(rowData.id, { itemName: itemField.value });
    };
    itemField.addEventListener('blur', commitItemName);
    itemField.addEventListener('change', commitItemName);
    itemField.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitItemName();
        itemField.blur();
      }
    });
  } else {
    // Select para outras categorias
    itemField.addEventListener('change', (e) => {
      const itemId = e.target.value;
      const category = categorySelect.value;
      const item = getItemsFor(category).find(it => it.id === itemId);

      updateUnitPrice(tr, categorySelect, itemField);
      updateRowInData(rowData.id, {
        itemId: itemId,
        itemName: itemField.options[itemField.selectedIndex]?.textContent || '',
        unitPrice: roundMoney(item?.price ?? 0),
      });
    });
  }
}

function createRowElement(rowData) {
  const tr = document.createElement('tr');
  tr.dataset.id = rowData.id;
  const isLinked = rowData.source === 'cronogram';
  // Setup dados iniciais
  const categories = getCategories();
  const selectedCategory = rowData.category || categories[0] || 'OUTROS';
  const items = getItemsFor(selectedCategory);
  const selectedItemId = rowData.itemId || rowData.item || items[0]?.id || '';
  const selectedItemName = rowData.itemName || '';
  const unitPrice = roundMoney(rowData.unitPrice ?? items.find(it => it.id === selectedItemId)?.price ?? 0);

  // Criar elementos
  const categorySelect = buildSelect(
    categories.map(cat => ({ value: cat, text: cat })),
    selectedCategory,
    'category'
  );
  if (isLinked) categorySelect.disabled = true;

  let itemField = createItemField(selectedCategory, selectedItemId, selectedItemName);
  const costTypeOptions = [
    { value: 'isq', text: 'ISQ' },
    { value: 'ter', text: 'Terceiro' },
  ];
  const costTypeSelect = buildSelect(costTypeOptions, rowData.costType || 'isq', 'costType');
  if (isLinked) costTypeSelect.disabled = true;
  if (isLinked) itemField.disabled = true;

  // Montar HTML
  tr.innerHTML = `
    <td></td>
    <td></td>
    <td></td>
    <td><input type="number" min="0" step="1" placeholder="0" value="${rowData.qty || ''}" data-field="qty"></td>
    <td><input type="number" min="0" step="0.01" placeholder="0,00" value="${formatMoneyInput(unitPrice)}" data-field="unitPrice"></td>
    <td class="subtotal" style="text-align:right;">${money((rowData.qty || 0) * unitPrice)}</td>
    <td style="text-align:center;"><button class="btn sm ghost" type="button">X</button></td>
  `;

  tr.querySelector('td:nth-child(1)').appendChild(categorySelect);
  tr.querySelector('td:nth-child(2)').appendChild(itemField);
  tr.querySelector('td:nth-child(3)').appendChild(costTypeSelect);

  // Listeners
  if (!isLinked) setupItemFieldListener(itemField, tr, categorySelect, rowData);
  costTypeSelect.addEventListener('change', () => {
    updateRowInData(rowData.id, { costType: costTypeSelect.value });
  });

  categorySelect.addEventListener('change', (e) => {
    const newCategory = e.target.value;
    const newItems = getItemsFor(newCategory);
    const firstNewItem = newItems[0];

    // Substitui o campo de item
    const oldItemField = tr.querySelector('[data-field="item"], [data-field="itemName"]');
    itemField = createItemField(newCategory, firstNewItem?.id || '', '');
    tr.querySelector('td:nth-child(2)').replaceChild(itemField, oldItemField);

    // Atualiza preço unitário
    const unitPriceInput = tr.querySelector('[data-field="unitPrice"]');
    const newPrice = newCategory === 'OUTROS' ? 0 : (firstNewItem?.price ?? 0);
    unitPriceInput.value = formatMoneyInput(newPrice);

    // Setup listener do novo campo de item
    if (!isLinked) setupItemFieldListener(itemField, tr, categorySelect, rowData);

    // Atualiza dados
    updateRowInData(rowData.id, {
      category: newCategory,
      itemId: newCategory === 'OUTROS' ? '' : (firstNewItem?.id || ''),
      itemName: newCategory === 'OUTROS' ? '' : (firstNewItem?.name || ''),
      unitPrice: roundMoney(newPrice),
    });
  });

  const qtyInput = tr.querySelector('[data-field="qty"]');
  const priceInput = tr.querySelector('[data-field="unitPrice"]');

  if (isLinked) {
    qtyInput.disabled = true;
    qtyInput.title = 'Quantidade vinculada ao cronograma';
  } else {
    const commitQty = () => {
      updateRowInData(rowData.id, { qty: parseInt(qtyInput.value, 10) || 0 });
    };
    qtyInput.addEventListener('change', commitQty);
    qtyInput.addEventListener('blur', commitQty);
    qtyInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitQty();
        qtyInput.blur();
      }
    });
  }

  if (isLinked) {
    priceInput.disabled = true;
    priceInput.title = 'Preco vinculado ao cronograma';
  } else {
    const commitPrice = () => {
      updateRowInData(rowData.id, { unitPrice: parseFloat(priceInput.value) || 0 });
    };
    priceInput.addEventListener('change', commitPrice);
    priceInput.addEventListener('blur', commitPrice);
    priceInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitPrice();
        priceInput.blur();
      }
    });
  }

  // Listener para remover linha
  const removeBtn = tr.querySelector('.btn.sm.ghost');
  if (removeBtn) {
    if (isLinked) {
      removeBtn.disabled = true;
      removeBtn.title = 'Remova a coluna no cronograma para excluir este item';
    } else {
      removeBtn.addEventListener('click', () => {
        const _state = state.getState();
        const currentRows = _state.versions[_state.selectedVersionIndex].costs.otherCosts;
        const newRows = currentRows.filter(r => r.id !== rowData.id);
        state.updateOtherCosts(newRows);
      });
    }
  }

  return tr;
}

function createRateioRowElement(rowData) {
  const tr = document.createElement('tr');
  tr.dataset.id = rowData.id;
  const renderContent = (editMode) => {
    if (editMode) {
      tr.innerHTML = `
        <td class="rateio-col-desc"><input type="text" placeholder="Descrição" value="${rowData.description || ''}" data-field="description" style="width: 100%; box-sizing: border-box;"></td>
        <td class="rateio-col-value"><input type="number" min="0" step="0.01" placeholder="0,00" value="${rowData.value ?? ''}" data-field="value" style="width: 100%; box-sizing: border-box;" class="table-input right"></td>
        <td class="rateio-col-actions">
          <button class="btn sm primary" type="button" title="Salvar" style="width: 100%;">Salvar</button>
        </td>
      `;

      const descInput = tr.querySelector('[data-field="description"]');
      const valInput = tr.querySelector('[data-field="value"]');
      const saveBtn = tr.querySelector('.btn.primary');

      saveBtn.addEventListener('click', () => {
        updateRateioRowInData(rowData.id, {
          description: descInput.value,
          value: Number(valInput.value) || 0
        });
      });

      descInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') renderContent(false);
      });
      valInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') renderContent(false);
      });
    } else {
      tr.innerHTML = `
        <td class="rateio-col-desc">${rowData.description || '<span class="muted">Sem descrição</span>'}</td>
        <td class="rateio-col-value">R$ ${money(Number(rowData.value) || 0)}</td>
        <td class="rateio-col-actions">
          <button class="btn sm ghost" type="button" title="Editar" style="margin-right: 4px;">?</button>
          <button class="btn sm ghost danger-hover" type="button" title="Remover">X</button>
        </td>
      `;

      tr.querySelector('[title="Editar"]').addEventListener('click', () => renderContent(true));
      tr.querySelector('[title="Remover"]').addEventListener('click', () => {
        const _state = state.getState();
        const currentRows = _state.versions[_state.selectedVersionIndex].costs.rateio || [];
        const newRows = currentRows.filter(r => r.id !== rowData.id);
        state.updateRateio(newRows);
      });
    }
  };

  renderContent(false);

  return tr;
}

function createKitRowElement(rowData) {
  const tr = document.createElement('tr');
  tr.dataset.id = rowData.id;
  tr.setAttribute('data-kit-row', '');

  const kits = getKits();
  const selectedKitId = rowData.kitId || kits[0]?.id || '';

  // Criação do Select
  const kitSelect = buildKitSelect(
    kits.map(k => ({ value: k.id, text: k.name })),
    selectedKitId
  );
  // Adiciona classe para estilização
  kitSelect.classList.add('table-select');
  const costTypeSelect = buildSelect([
    { value: 'isq', text: 'ISQ' },
    { value: 'ter', text: 'Terceiro' },
  ], rowData.costType || 'isq', 'costType');
  costTypeSelect.classList.add('table-select');

  const chosenKit = getKitById(selectedKitId);
  const unitPrice = computeKitPrice(chosenKit);

  tr.innerHTML = `
    <td class="cell-name"></td>
    <td class="cell-type"></td>
    <td class="cell-qty"><input type="number" min="0" step="1" placeholder="0" value="${rowData.qty || 1}" data-field="qty" class="table-input center"></td>
    <td class="cell-price"><input type="number" min="0" step="0.01" placeholder="0,00" value="${formatMoneyInput(unitPrice)}" data-field="unitPrice" class="table-input right"></td>
    <td class="subtotal cell-subtotal" style="text-align:right;">${money((rowData.qty || 0) * unitPrice)}</td>
    <td class="cell-actions">
        <button class="btn sm ghost danger-hover" type="button" title="Remover">X</button>
        <span class="expand-icon" title="Ver detalhes">&#9660;</span>
    </td>
  `;

  // Inserir o Select na primeira coluna
  tr.querySelector('.cell-name').appendChild(kitSelect);
  tr.querySelector('.cell-type').appendChild(costTypeSelect);
  costTypeSelect.addEventListener('change', () => {
    updateRowInData(rowData.id, { costType: costTypeSelect.value });
  });

  // --- CRIAÇÃO DA LINHA DE DETALHES ---
  const detailsRow = document.createElement('tr');
  detailsRow.setAttribute('data-kit-details', rowData.id);
  detailsRow.style.display = 'none';
  detailsRow.className = 'details-row-container'; // Classe CSS para animar/estilizar

  // Tabela interna simplificada (SEM PREÇOS)
  detailsRow.innerHTML = `
    <td colspan="6" class="details-td">
      <div class="details-wrapper">
        <strong>Itens do Kit:</strong>
        <table class="inner-table">
          <thead>
            <tr>
              <th style="width: 30%">Categoria</th>
              <th style="width: 50%">Item</th>
              <th style="width: 10%; text-align: center;">Qtd</th>
              <th style="width: 10%; text-align: center;">Preço Unit. (R$)</th>
            </tr>
          </thead>
          <tbody id="kit-items-${rowData.id}">
          </tbody>
        </table>
      </div>
    </td>
  `;

  // função auxiliar para preencher itens (sem buscar preço)
  const fillKitItems = (kit) => {
    const itemsBody = detailsRow.querySelector(`#kit-items-${rowData.id}`);
    itemsBody.innerHTML = '';

    if (kit && Array.isArray(kit.items)) {
      kit.items.forEach(kitItem => {
        const resolved = resolveKitItem(kitItem);
        const catalogItem = resolved.item;
        const categoryLabel = resolved.categoryKey || kitItem.cat || 'N/C';
        const itemLabel = catalogItem?.name || kitItem.id || 'N/C';
        const priceLabel = Number.isFinite(Number(catalogItem?.price)) ? money(catalogItem.price) : 'N/C';

        const itemRow = document.createElement('tr');
        itemRow.innerHTML = `
          <td>${categoryLabel}</td>
          <td style="text-align: left;">${itemLabel}</td>
          <td style="text-align: center;">${kitItem.qty}</td>
          <td style="text-align: center;">${priceLabel}</td>
        `;
        itemsBody.appendChild(itemRow);
      });
    }
  };

  // Preencher itens iniciais
  fillKitItems(chosenKit);

  // --- EVENTOS ---

  // Toggle Detalhes
  const expandIcon = tr.querySelector('.expand-icon');
  expandIcon.addEventListener('click', () => {
    const isVisible = detailsRow.style.display !== 'none';
    detailsRow.style.display = isVisible ? 'none' : 'table-row';
    if (!isVisible) expandIcon.classList.add('rotated');
    else expandIcon.classList.remove('rotated');
  });

  // Change Select
  kitSelect.addEventListener('change', (e) => {
    const newKitId = e.target.value;
    const newKit = getKitById(newKitId);
    const defaultPrice = computeKitPrice(newKit);

    // Atualiza preço unitário sugerido
    const unitPriceInput = tr.querySelector('[data-field="unitPrice"]');
    if (unitPriceInput) {
      unitPriceInput.value = formatMoneyInput(defaultPrice);
    }

    // Atualiza itens da tabela de detalhes
    fillKitItems(newKit);

    // Atualiza dados globais
    updateRowInData(rowData.id, {
      kitId: newKitId,
      itemName: kitSelect.options[kitSelect.selectedIndex]?.textContent || '',
      unitPrice: unitPriceInput ? Number(unitPriceInput.value) || 0 : defaultPrice,
      items: newKit?.items || []
    });
  });

  // Updates de Input (Qtd / preço)
  tr.querySelectorAll('[data-field="qty"], [data-field="unitPrice"]').forEach(input => {
    input.addEventListener('input', () => {
      const field = input.dataset.field;
      const value = field === 'qty' ? parseInt(input.value, 10) || 0 : parseFloat(input.value) || 0;
      updateRowInData(rowData.id, { [field]: value });
    });
  });

  // Remover Linha
  const removeBtn = tr.querySelector('.btn.sm.ghost');
  if (removeBtn) {
    removeBtn.addEventListener('click', () => {
      const rowId = tr.dataset.id;
      if (rowId) {
        const _state = state.getState();
        const currentRows = _state.versions[_state.selectedVersionIndex].costs.otherCosts;
        const newRows = currentRows.filter(r => r.id !== rowId);
        state.updateOtherCosts(newRows);
      }
    });
  }
return { mainRow: tr, detailsRow };
}

function renderSummaryDetails(currentState) {
  if (!elements.detailsContainer) return;

  const version = currentState.versions[currentState.selectedVersionIndex];
  const otherCosts = version.costs.otherCosts || [];
  const rateioCosts = version.costs.rateio || [];
  const combinedOther = [
    ...otherCosts,
    ...rateioCosts.map(r => ({
      ...r,
      itemName: r.description || "Rateio",
      qty: 1,
      unitPrice: Number(r.value) || 0,
      rateio: true,
    })),
  ];

  if (combinedOther.length === 0) {
    elements.detailsContainer.innerHTML = '<p class="muted">Nenhum custo adicional registrado.</p>';
    return;
  }

  const items = [];
  const kits = [];

  combinedOther.forEach(row => {
    if (row.kitId) kits.push(row);
    else items.push(row);
  });

  const itemsDetails = items.map(item => {
    const subtotal = (item.qty || 0) * (item.unitPrice || 0);
    const label = item.rateio ? `${item.itemName || "Rateio"} (Rateio)` : (item.itemName || item.itemId);
    const category = item.rateio ? "Rateio" : (item.category || "Nao especificada");
    return `
- ${label}
  - Categoria: ${category}
  - Quantidade: ${item.qty || 0}
  - preço unitário: R$ ${money(item.unitPrice || 0)}
  - Subtotal: R$ ${money(subtotal)}
    `;
  }).join('\n');

  const kitsDetails = kits.map(kit => {
    const subtotal = (kit.qty || 0) * (kit.unitPrice || 0);
    const kitObj = getKitById(kit.kitId);

    const kitItemsBreakdown = (kitObj?.items || []).map(kitItem => {
      const resolved = resolveKitItem(kitItem);
      const catalogItem = resolved.item;
      const categoryLabel = resolved.categoryKey || kitItem.cat || 'N/C';
      const itemLabel = catalogItem?.name || kitItem.id || 'N/C';
      const unitPrice = Number(catalogItem?.price) || 0;
      const itemCost = unitPrice * (kitItem.qty || 0);
      return `    - ${itemLabel} (${categoryLabel}): ${kitItem.qty}x R$ ${money(unitPrice)} = R$ ${money(itemCost)}`;
    }).join('\n');

    return `
- ${kit.itemName} (Kit: ${kit.kitId})
  - Quantidade: ${kit.qty || 0}
  - preço unitário: R$ ${money(kit.unitPrice || 0)}
  - Composicao do kit:
${kitItemsBreakdown}
  - Subtotal: R$ ${money(subtotal)}
    `;
  }).join('\n');

  const itemsTotal = items.reduce((sum, item) => sum + ((item.qty || 0) * (item.unitPrice || 0)), 0);
  const kitsTotal = kits.reduce((sum, kit) => sum + ((kit.qty || 0) * (kit.unitPrice || 0)), 0);
  const grandTotal = itemsTotal + kitsTotal;

  const summaryContent = `
DEMONSTRATIVO - OUTROS CUSTOS

${items.length > 0 ? `ITENS (${items.length})
${itemsDetails}
Subtotal itens: R$ ${money(itemsTotal)}

` : ""}
${kits.length > 0 ? `KITS (${kits.length})
${kitsDetails}
Subtotal kits: R$ ${money(kitsTotal)}

` : ""}
TOTAL GERAL (Outros custos): R$ ${money(grandTotal)}
  `;

  elements.detailsContainer.innerHTML = `
    <pre class="muted" style="white-space: pre-wrap; margin-top: 12px;">
${summaryContent}
    </pre>
  `;
}

function renderSummary(currentState) {
  // Renderiza os detalhes
  if (elements.detailsContainer) {
    renderSummaryDetails(currentState);
    if (elements.toggleBtn) elements.toggleBtn.hidden = false;
  }
}

function render(currentState) {
  if (!elements.tbody) return;

  elements.tbody.innerHTML = '';
  if (elements.kitTbody) elements.kitTbody.innerHTML = '';
  if (elements.rateioTbody) elements.rateioTbody.innerHTML = '';

  const items = [];
  const kits = [];
  const rateioRows = currentState.versions[currentState.selectedVersionIndex].costs.rateio || [];
  const otherCosts = (currentState.versions[currentState.selectedVersionIndex].costs.otherCosts || []);
  otherCosts.forEach(row => {
    if (row.kitId) kits.push(row);
    else items.push(row);
  });


  // Itens avulsos
  items.forEach(rowData => {
    const tr = createRowElement(rowData);
    elements.tbody.appendChild(tr);
  });

  // kits
  kits.forEach(rowData => {
    if (!elements.kitTbody) return;
    const { mainRow, detailsRow } = createKitRowElement(rowData);
    elements.kitTbody.appendChild(mainRow);
    elements.kitTbody.appendChild(detailsRow);
  });

  // Rateio
  if (elements.rateioTbody) {
    rateioRows.forEach(rowData => {
      const tr = createRateioRowElement(rowData);
      elements.rateioTbody.appendChild(tr);
    });
  }

  if (elements.totalSpan) {
    elements.totalSpan.textContent = money(currentState.derived.otherCostsTotal);
  }
  if (elements.rateioTotal) {
    const rateioTotal = rateioRows.reduce((sum, r) => sum + (Number(r.value) || 0), 0);
    elements.rateioTotal.textContent = money(rateioTotal);
  }

  renderSummary(currentState);
}

async function addRow() {
  const categories = getCategories();
  const defaultCategory = categories[0] || 'OUTROS';
  const defaultItem = getItemsFor(defaultCategory)[0];
  const _state = state.getState();
  const currentRows = _state.versions[_state.selectedVersionIndex].costs.otherCosts;
  const newRowData = {
    category: defaultCategory,
    itemId: defaultItem?.id || '',
    itemName: defaultItem?.name || '',
    qty: 1,
    unitPrice: defaultItem?.price ?? 0,
    costType: 'isq',
  };
  const newRows = [...currentRows, newRowData];
  state.updateOtherCosts(newRows);
}

async function addKitRow() {
  const kits = getKits();
  const defaultKit = kits[0];
  const defaultPrice = computeKitPrice(defaultKit);
  const _state = state.getState();
  const currentRows = _state.versions[_state.selectedVersionIndex].costs.otherCosts;
  const newRowData = {

    type: 'kit',
    kitId: defaultKit?.id || '',
    itemName: defaultKit?.name || 'Kit',
    qty: 1,
    unitPrice: defaultPrice,
    costType: 'isq',
    items: Array.isArray(defaultKit?.items) ? defaultKit.items : [],
  };
  const newRows = [...currentRows, newRowData];
  state.updateOtherCosts(newRows);
}

function addRateioRow() {
  const _state = state.getState();
  const currentRows = _state.versions[_state.selectedVersionIndex].costs.rateio || [];
  const newRowData = { description: '', value: 0 };
  state.updateRateio([...currentRows, newRowData]);
}

export const OtherCostsView = {
  async initialize(appState) {
    elements = {
      card: $('#otherCostsCard'),
      tbody: $('#oc_tbody'),
      kitTbody: $('#oc_kit_tbody'),
      addRowBtn: $('#oc_addRow'),
      addKitBtn: $('#oc_addKit'),
      clearBtn: $('#oc_clear'),
      totalSpan: $('#oc_total'),
      rateioTbody: $('#rateio_tbody'),
      rateioAddBtn: $('#rateio_addRow'),
      rateioTotal: $('#rateio_total'),
      toggleBtn: $('#btnOtherCostsDetails'), // Novo elemento
      detailsContainer: $('#otherCostsDetails'), // Novo elemento
    };

    state = appState || window.state;
    if (!state) return;
    state.subscribe(render);
    if (!elements.card) return;
    console.log('OtherCostsView Initialized.');
    await Promise.all([loadOtherCostsCatalog(), loadKitsCatalog()]);

    render(state.getState());

    elements.addRowBtn?.addEventListener('click', addRow);
    elements.addKitBtn?.addEventListener('click', addKitRow);
    elements.rateioAddBtn?.addEventListener('click', addRateioRow);
    elements.clearBtn?.addEventListener('click', () => {
      state.updateOtherCosts([]);
      state.updateRateio([]);
    });

    // Setup toggle para detalhes
    if (elements.toggleBtn && elements.detailsContainer) {
      elements.toggleBtn.addEventListener('click', () => {
        const isHidden = elements.detailsContainer.hasAttribute('hidden');
        elements.detailsContainer.toggleAttribute('hidden', !isHidden);
        elements.toggleBtn.setAttribute('aria-expanded', String(isHidden));
        elements.toggleBtn.textContent = isHidden ? 'Ocultar detalhes ?' : 'Ver detalhes ?';
      });
    }
  }
};
