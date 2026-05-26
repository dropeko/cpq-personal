import { $ } from '../../utils/dom.js';
import {
  buildLaborChargesTableModel,
  calculateLaborChargesTotal,
  cloneDefaultLaborChargesItems,
  normalizeLaborChargesItems,
} from '../../utils/laborCharges.js';

let elements = {};

const DEFAULT_BASE_HOURS = 191;
const DEFAULT_CHARGES_PERCENTAGE = calculateLaborChargesTotal(cloneDefaultLaborChargesItems());

let state = null;

function closeChargesModal() {
  if (!elements.chargesModal) return;
  elements.chargesModal.hidden = true;
  elements.chargesBtn?.setAttribute('aria-expanded', 'false');
}

function openChargesModal() {
  if (!elements.chargesModal) return;
  elements.chargesModal.hidden = false;
  elements.chargesBtn?.setAttribute('aria-expanded', 'true');
}

function money(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function pct(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function inputPct(v) {
  const numeric = Number(v) || 0;
  const rounded = Math.round(numeric * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function getCurrentLaborChargesItems(currentState) {
  const version = currentState?.versions?.[currentState?.selectedVersionIndex];
  return normalizeLaborChargesItems(
    version?.costs?.laborChargesItems ?? currentState?.derived?.laborChargesItems,
    {
      legacyTotalPercent: version?.costs?.laborChargesPct ?? currentState?.derived?.laborChargesPct,
    }
  );
}

function getAppliedChargesPct(currentState) {
  const items = getCurrentLaborChargesItems(currentState);
  const total = calculateLaborChargesTotal(items);
  if (Number.isFinite(total) && total > 0) return total;
  const version = currentState?.versions?.[currentState?.selectedVersionIndex];
  const pctValue = Number(version?.costs?.laborChargesPct ?? currentState?.derived?.laborChargesPct);
  return Number.isFinite(pctValue) ? pctValue : DEFAULT_CHARGES_PERCENTAGE;
}

function renderChargesTable(currentState, cltBaseCost) {
  if (!elements.chargesTableBody) return;

  const tableModel = buildLaborChargesTableModel(getCurrentLaborChargesItems(currentState));
  if (elements.chargesAppliedPct) {
    elements.chargesAppliedPct.textContent = `${pct(tableModel.totalPercent)}%`;
  }

  const html = tableModel.groups.map((group) => {
    const itemRows = group.items.map((item, index) => {
      const value = cltBaseCost * ((Number(item.percent) || 0) / 100);
      return `
        <tr>
          <td>${index === 0 ? group.groupDisplay : ''}</td>
          <td>${item.name}</td>
          <td>
            <div class="charges-percent-input-wrap">
              <input
                class="charges-percent-input"
                type="number"
                min="0"
                step="0.01"
                value="${inputPct(item.percent)}"
                data-labor-charge-input="${item.id}"
              >
              <span>%</span>
            </div>
          </td>
          <td class="charge-value">R$ ${money(value)}</td>
          <td>${item.accountCode || ''}</td>
        </tr>
      `;
    }).join('');

    const subtotalValue = cltBaseCost * ((Number(group.subtotalPercent) || 0) / 100);
    return `
      ${itemRows}
      <tr class="charges-subtotal">
        <td colspan="2">${group.subtotalLabel}</td>
        <td>${pct(group.subtotalPercent)}%</td>
        <td>R$ ${money(subtotalValue)}</td>
        <td></td>
      </tr>
    `;
  }).join('');

  const totalValue = cltBaseCost * ((Number(tableModel.totalPercent) || 0) / 100);
  elements.chargesTableBody.innerHTML = `
    ${html}
    <tr class="charges-total">
      <td colspan="2">Total dos encargos</td>
      <td>${pct(tableModel.totalPercent)}%</td>
      <td>R$ ${money(totalValue)}</td>
      <td></td>
    </tr>
  `;
}

function renderDetails(currentState) {
  if (!elements.detailsContainer) return;

  const { laborBreakdown = [], laborTotal = 0, additionalInfo } = currentState.derived;
  const totalCost = laborBreakdown.reduce((sum, item) => sum + item.cost, 0);
  const totalCharges = laborBreakdown.reduce((sum, item) => sum + item.charges, 0);

  const baseHours = additionalInfo?.hoursPerMonth || laborBreakdown[0]?.baseHoursPerMonth || DEFAULT_BASE_HOURS;
  const addMultiplier = additionalInfo?.laborMultiplier || 1;
  const addLabel = additionalInfo?.label || 'N/A';
  const appliedChargesPct = getAppliedChargesPct(currentState);

  const details = laborBreakdown.map(item => {
    const itemBaseHours = item.baseHoursPerMonth || baseHours;
    const itemLabel = item.additionalLabel || addLabel;
    const itemMultiplier = item.laborMultiplier || addMultiplier;
    const itemChargesPct = item.cost ? (item.charges / item.cost) * 100 : 0;

    return `
- ${item.func} (${item.regime})
  - Salario de referencia: R$ ${money(item.monthlySalary)}
  - Valor-hora: R$ ${money(item.rate)} (CLT = salario/${itemBaseHours}; PJ = 2x CLT)
  - Adicional: ${itemLabel} (x${itemMultiplier.toFixed(2)})
  - Horas: ${money(item.hours)}
  - Custo sem encargos: R$ ${money(item.cost)}
  - Encargos (${pct(itemChargesPct)}%): R$ ${money(item.charges)}
  - Total da mao de obra: R$ ${money(item.total)}
    `;
  }).join('\n');

  const breakdown = laborBreakdown.map(item => {
    const costDetailLines = item.costDetails
      .map(cd => `  - ${cd.label}: ${money(cd.hours)}h, Custo: R$ ${money(cd.cost)}`)
      .join('\n');
    const itemChargesPct = item.cost ? (item.charges / item.cost) * 100 : 0;
    return `
- ${item.func} (${item.regime}) - Detalhamento
${costDetailLines}
  - Multiplicador medio efetivo: ${item.effectiveMultiplier.toFixed(3)}x
  - Verificacao: custo = horas x valor-hora x multiplicador medio = ${money(item.hours)} x R$ ${money(item.rate)} x ${item.effectiveMultiplier.toFixed(3)} = R$ ${money(item.hours * item.rate * item.effectiveMultiplier)}
  - Encargos aplicados: ${pct(itemChargesPct)}%
    `;
  }).join('\n');

  const formulas = `
Formula aplicada:
- Valor-hora (CLT) = salario / ${baseHours}
- Valor-hora (PJ)  = 2 x (salario / ${baseHours})
- Adicional aplicado: ${addLabel} (x${addMultiplier.toFixed(2)} no custo de mao de obra)
- Primeiras 8 horas por colaborador: multiplicador base (conforme tipo/turno)
- Horas acima de 8h por colaborador: multiplicador de hora extra (conforme tipo de dia)
- Encargos (apenas CLT) = ${pct(appliedChargesPct)}% do custo de mao de obra (sem encargos); PJ e estagiario nao sofrem encargos
  `.trim();

  const totalLine = `TOTAL GERAL (MAO DE OBRA): R$ ${money(laborTotal)} (Custo: R$ ${money(totalCost)} + Encargos: R$ ${money(totalCharges)})`;

  elements.detailsContainer.innerHTML = `
    <pre class="muted" style="white-space: pre-wrap; margin-top: 12px;">
DEMONSTRATIVO DE PRECO - MAO DE OBRA

${details}
${totalLine}

${formulas}

${breakdown}
    </pre>
  `;
}

function render(currentState) {
  if (!elements.card || !elements.tableContainer) return;

  const { laborBreakdown = [], laborTotal = 0 } = currentState.derived;

  if (!laborBreakdown || laborBreakdown.length === 0) {
    elements.card.hidden = true;
    if (elements.toggleBtn) elements.toggleBtn.hidden = true;
    if (elements.chargesBtn) elements.chargesBtn.hidden = true;
    if (elements.chargesModal && !elements.chargesModal.hidden) closeChargesModal();
    renderChargesTable(currentState, 0);
    return;
  }

  elements.card.hidden = false;

  let totalHours = 0;
  let totalCost = 0;
  let totalCharges = 0;

  const tableRows = laborBreakdown.map(item => {
    totalHours += item.hours;
    totalCost += item.cost;
    totalCharges += item.charges;
    return `
      <tr>
        <td>${item.func}</td>
        <td>${item.regime}</td>
        <td>R$ ${money(item.rate)}</td>
        <td>${money(item.hours)}</td>
        <td>R$ ${money(item.cost)}</td>
        <td>R$ ${money(item.charges)}</td>
        <td><b>R$ ${money(item.total)}</b></td>
      </tr>
    `;
  }).join('');
  elements.tableContainer.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Funcao</th><th>Regime</th><th>Valor/h</th><th>Horas</th>
          <th>Custo (R$)</th><th>Encargos (R$)</th><th>Total (R$)</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
        <tr>
          <td><b>Total</b></td>
          <td colspan="2"></td>
          <td><b>${money(totalHours)}</b></td>
          <td><b>R$ ${money(totalCost)}</b></td>
          <td><b>R$ ${money(totalCharges)}</b></td>
          <td><b>R$ ${money(laborTotal)}</b></td>
        </tr>
      </tbody>
    </table>
  `;

  if (elements.detailsContainer) {
    renderDetails(currentState);
    elements.toggleBtn.hidden = false;
  }

  if (elements.chargesBtn) {
    elements.chargesBtn.hidden = false;
  }

  const cltBaseCost = laborBreakdown.reduce((sum, item) => {
    if (item.isPj || item.isIntern) return sum;
    return sum + (Number(item.cost) || 0);
  }, 0);
  renderChargesTable(currentState, cltBaseCost);
}

function bindChargesEvents() {
  if (!elements.chargesModal) return;

  elements.chargesBtn?.addEventListener('click', openChargesModal);
  elements.chargesClose?.addEventListener('click', closeChargesModal);
  elements.chargesCloseFooter?.addEventListener('click', closeChargesModal);
  elements.chargesReset?.addEventListener('click', () => {
    if (typeof state?.resetLaborChargesItems === 'function') {
      state.resetLaborChargesItems();
    }
  });
  elements.chargesModal.addEventListener('click', (event) => {
    if (event.target === elements.chargesModal) closeChargesModal();
  });
  elements.chargesTableBody?.addEventListener('change', (event) => {
    const input = event.target?.closest?.('[data-labor-charge-input]');
    if (!input) return;
    const itemId = String(input.dataset.laborChargeInput || '').trim();
    if (!itemId) return;
    const nextValue = Number(String(input.value || '').replace(',', '.'));
    if (typeof state?.updateLaborChargeItem === 'function') {
      state.updateLaborChargeItem(itemId, nextValue);
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !elements.chargesModal.hidden) {
      closeChargesModal();
    }
  });
}

export const LaborSummaryView = {
  initialize(appState) {
    console.log('LaborSummaryView Initialized.');
    state = appState || window.state;
    if (!state) return;
    elements = {
      card: $('#summary'),
      tableContainer: $('#summaryTable'),
      detailsContainer: $('#priceDetails'),
      toggleBtn: $('#btnPriceDetails'),
      chargesBtn: $('#btnLaborCharges'),
      chargesModal: $('#laborChargesModal'),
      chargesAppliedPct: $('#laborChargesAppliedPct'),
      chargesTableBody: $('#laborChargesTableBody'),
      chargesReset: $('#laborChargesReset'),
      chargesClose: $('#laborChargesClose'),
      chargesCloseFooter: $('#laborChargesCloseFooter'),
    };
    state.subscribe(render);
    render(state.getState());

    if (elements.toggleBtn && elements.detailsContainer) {
      elements.toggleBtn.addEventListener('click', () => {
        const isHidden = elements.detailsContainer.hasAttribute('hidden');
        elements.detailsContainer.toggleAttribute('hidden', !isHidden);
        elements.toggleBtn.setAttribute('aria-expanded', String(isHidden));
        elements.toggleBtn.textContent = isHidden ? 'Ocultar detalhes' : 'Ver detalhes';
      });
    }

    bindChargesEvents();
  }
};
