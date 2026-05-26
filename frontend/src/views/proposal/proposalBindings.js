export function setupInputBindings({ updateStateForField } = {}) {
  document.querySelectorAll('input[data-field], textarea[data-field], select[data-field]').forEach((input) => {
    const key = input.dataset.field;
    const eventName = input.tagName === 'SELECT' ? 'change' : 'input';
    input.addEventListener(eventName, () => {
      updateStateForField(key, input.value);
    });
  });
}

export function setupTeamBindings({
  getAnalystOptions,
  getTechnicianOptions,
  updateCurrentVersionField,
} = {}) {
  const analystSelect = document.getElementById('analystSelect');
  const technicianSelect = document.getElementById('technicianSelect');
  const analystNameInput = document.querySelector('input[data-field="analista"]');
  const technicianNameInput = document.querySelector('input[data-field="tecnico"]');
  const OTHER_OPTION_VALUE = '__other__';

  analystSelect?.addEventListener('change', () => {
    if (analystSelect.value === OTHER_OPTION_VALUE) {
      analystNameInput?.focus();
      analystNameInput?.select?.();
      return;
    }

    const selected = (getAnalystOptions?.() || []).find((item) => {
      const value = item.id || item.email || item.name;
      return value === analystSelect.value;
    });
    if (!selected) return;
    updateCurrentVersionField(['team', 'analyst', 'name'], selected.name || '');
    updateCurrentVersionField(['team', 'analyst', 'phone'], selected.phone || '');
    updateCurrentVersionField(['team', 'analyst', 'email'], selected.email || '');
  });

  technicianSelect?.addEventListener('change', () => {
    if (technicianSelect.value === OTHER_OPTION_VALUE) {
      technicianNameInput?.focus();
      technicianNameInput?.select?.();
      return;
    }

    const selected = (getTechnicianOptions?.() || []).find((item) => {
      const value = item.id || item.email || item.name;
      return value === technicianSelect.value;
    });
    if (!selected) return;
    updateCurrentVersionField(['team', 'technician', 'name'], selected.name || '');
    updateCurrentVersionField(['team', 'technician', 'phone'], selected.phone || '');
    updateCurrentVersionField(['team', 'technician', 'email'], selected.email || '');
  });
}

export function setupWysiwygEditors({
  initializeWysiwygWrapper,
  updateStateForField,
} = {}) {
  document.querySelectorAll('.wysiwyg').forEach((wrapper) => {
    const editor = wrapper.querySelector('.wysiwyg-editor');
    const key = editor?.dataset.field;
    if (!editor || !key) return;
    initializeWysiwygWrapper(wrapper, {
      onCommit: (sanitized) => {
        updateStateForField(key, sanitized);
      },
    });
  });
}

export function setupValueTableBindings({
  valueTableColumns,
  getCurrentValueTableState,
  commitValueTable,
  renderValueTablePreview,
  updateValueEditorColumnVisibility,
  renderValueTableEditor,
  parseNumberish,
  roundMoney,
  createValueTableRow,
  getState,
  getIsImportingBusinessValues,
  setIsImportingBusinessValues,
  buildBusinessDocumentValueRows,
} = {}) {
  const tableBody = document.getElementById('valueEditorTableBody');
  const addRowBtn = document.getElementById('addValueTableRow');
  const importBtn = document.getElementById('importBusinessValues');

  document.querySelectorAll('[data-value-col-toggle]').forEach((checkbox) => {
    if (checkbox.dataset.bound === '1') return;
    checkbox.addEventListener('change', () => {
      const columnKey = checkbox.dataset.valueColToggle;
      if (!valueTableColumns.includes(columnKey)) return;
      const valueTable = getCurrentValueTableState();
      valueTable.columns[columnKey] = checkbox.checked;
      const enabledCount = valueTableColumns.reduce((count, key) => count + (valueTable.columns[key] !== false ? 1 : 0), 0);
      if (enabledCount === 0) {
        valueTable.columns.item = true;
        const itemToggle = document.querySelector('[data-value-col-toggle="item"]');
        if (itemToggle instanceof HTMLInputElement) itemToggle.checked = true;
      }
      commitValueTable(valueTable);
      renderValueTablePreview(valueTable);
      updateValueEditorColumnVisibility(valueTable);
    });
    checkbox.dataset.bound = '1';
  });

  if (tableBody && tableBody.dataset.bound !== '1') {
    tableBody.addEventListener('input', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) return;

      const rowId = target.dataset.valueRowId;
      const columnKey = target.dataset.valueCol;
      if (!rowId || !valueTableColumns.includes(columnKey)) return;

      const valueTable = getCurrentValueTableState();
      const row = valueTable.rows.find((item) => item.id === rowId);
      if (!row) return;

      if (columnKey === 'item') {
        row.item = target.value;
      } else {
        row[columnKey] = parseNumberish(target.value);
      }

      const quantity = parseNumberish(row.quantity);
      const unitPrice = parseNumberish(row.unitPrice);
      if (Number.isFinite(quantity) && Number.isFinite(unitPrice)) {
        row.total = roundMoney(quantity * unitPrice);
      }

      commitValueTable(valueTable);
      renderValueTablePreview(valueTable);
    });

    tableBody.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove-value-row]');
      if (!button) return;
      const rowId = button.dataset.removeValueRow;
      if (!rowId) return;

      const valueTable = getCurrentValueTableState();
      valueTable.rows = valueTable.rows.filter((row) => row.id !== rowId);
      if (!valueTable.rows.length) {
        valueTable.rows = [createValueTableRow({ item: 'Item 1', quantity: 1 })];
      }

      commitValueTable(valueTable);
      renderValueTableEditor(getState());
      renderValueTablePreview(valueTable);
    });

    tableBody.dataset.bound = '1';
  }

  if (addRowBtn && addRowBtn.dataset.bound !== '1') {
    addRowBtn.addEventListener('click', () => {
      const valueTable = getCurrentValueTableState();
      valueTable.rows.push(createValueTableRow({ item: `Item ${valueTable.rows.length + 1}`, quantity: 1 }));
      commitValueTable(valueTable);
      renderValueTableEditor(getState());
      renderValueTablePreview(valueTable);
    });
    addRowBtn.dataset.bound = '1';
  }

  if (importBtn && importBtn.dataset.bound !== '1') {
    importBtn.addEventListener('click', async () => {
      if (getIsImportingBusinessValues?.()) return;

      const beforeLabel = importBtn.textContent;
      setIsImportingBusinessValues?.(true);
      importBtn.disabled = true;
      importBtn.textContent = 'Importando...';

      try {
        const importedRows = await buildBusinessDocumentValueRows();
        if (!importedRows.length) {
          alert('Nenhum histograma ou cronograma com valor calculado foi encontrado para importar.');
          return;
        }

        const valueTable = getCurrentValueTableState();
        valueTable.rows = importedRows;
        commitValueTable(valueTable);
        renderValueTableEditor(getState());
        renderValueTablePreview(valueTable);
      } catch (error) {
        console.error('[ProposalView] Failed to import business values', error);
        alert('Nao foi possivel importar valores do negocio.');
      } finally {
        setIsImportingBusinessValues?.(false);
        importBtn.disabled = false;
        importBtn.textContent = beforeLabel;
      }
    });
    importBtn.dataset.bound = '1';
  }
}

export function setupMeasurementPlanBindings({
  getCurrentMeasurementPlanState,
  commitMeasurementPlan,
  renderMeasurementPlanPreview,
  updateMeasurementPlanHint,
  renderMeasurementPlanEditor,
  parseNumberish,
  getDefaultMeasurementPlanRows,
  createMeasurementPlanRow,
  getState,
} = {}) {
  const tableBody = document.getElementById('measurementPlanTableBody');
  const addRowBtn = document.getElementById('addMeasurementPlanRow');

  if (tableBody && tableBody.dataset.bound !== '1') {
    tableBody.addEventListener('input', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) return;

      const rowId = target.dataset.measurementRowId;
      const columnKey = target.dataset.measurementCol;
      if (!rowId || !['stage', 'percent'].includes(columnKey)) return;

      const rows = getCurrentMeasurementPlanState();
      const row = rows.find((item) => item.id === rowId);
      if (!row) return;

      if (columnKey === 'stage') {
        row.stage = target.value;
      } else {
        row.percent = parseNumberish(target.value);
      }

      commitMeasurementPlan(rows);
      renderMeasurementPlanPreview(rows);
      updateMeasurementPlanHint(rows);
    });

    tableBody.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove-measurement-row]');
      if (!button) return;
      const rowId = button.dataset.removeMeasurementRow;
      if (!rowId) return;

      let rows = getCurrentMeasurementPlanState().filter((row) => row.id !== rowId);
      if (!rows.length) rows = getDefaultMeasurementPlanRows();

      commitMeasurementPlan(rows);
      renderMeasurementPlanEditor(getState());
      renderMeasurementPlanPreview(rows);
      updateMeasurementPlanHint(rows);
    });

    tableBody.dataset.bound = '1';
  }

  if (addRowBtn && addRowBtn.dataset.bound !== '1') {
    addRowBtn.addEventListener('click', () => {
      const rows = getCurrentMeasurementPlanState();
      rows.push(createMeasurementPlanRow({ stage: `Etapa ${rows.length + 1}`, percent: null }));
      commitMeasurementPlan(rows);
      renderMeasurementPlanEditor(getState());
      renderMeasurementPlanPreview(rows);
      updateMeasurementPlanHint(rows);
    });
    addRowBtn.dataset.bound = '1';
  }
}
