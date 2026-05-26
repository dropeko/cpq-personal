import { $ } from '../../utils/dom.js';
import { BdiModalView } from './BdiModalView.js';

let elements;
let state = null;

/**
 * Formata um número como moeda BRL.
 */
function money(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Formata um numero como porcentagem BRL.
 */
function pct(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    style: 'percent',
    useGrouping: true,
  });
}

/**
 * A função de renderização. Recebe o estado e atualiza a UI.
 * @param {object} currentState O estado completo da aplicação.
 */
function render(currentState) {
  console.log('SaleCostView is rendering...');

  const { derived } = currentState;

  if (elements.direct) elements.direct.textContent = money(derived.directCost);
  if (elements.indirect) elements.indirect.textContent = money(derived.indirectCost);
  if (elements.bdiIsqPct) elements.bdiIsqPct.textContent = money(derived.bdiIsqPercentage);
  if (elements.bdiIsqVal) elements.bdiIsqVal.textContent = money(derived.bdiIsqValue);
  if (elements.bdiTerPct) elements.bdiTerPct.textContent = money(derived.bdiTerPercentage);
  if (elements.bdiTerVal) elements.bdiTerVal.textContent = money(derived.bdiTerValue);
  if (elements.pis) elements.pis.textContent = money(derived.pisRec);
  if (elements.pisCredit) elements.pisCredit.textContent = money(derived.pisRec);
  const breakdown = derived.pisBreakdown || {};
  if (elements.pisBase) elements.pisBase.textContent = money(derived.pisBase);
  if (elements.pisBaseLabor) elements.pisBaseLabor.textContent = money(breakdown.laborPj);
  if (elements.pisBaseLogistics) elements.pisBaseLogistics.textContent = money(breakdown.logistics);
  if (elements.pisBaseGeneral) elements.pisBaseGeneral.textContent = money(breakdown.generalLogistics);
  if (elements.pisBaseOther) elements.pisBaseOther.textContent = money(breakdown.otherCosts);
  if (elements.pisRate) {
    elements.pisRate.textContent = (Number(derived.pisTax) || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (elements.portalTax) elements.portalTax.value = derived.portalTax;
  if (elements.portalCost) elements.portalCost.textContent = money(derived.portalCost);
  if (elements.total) elements.total.textContent = money(derived.saleTotal);

  const pricingMode = derived.pricingMode === 'daily' ? 'daily' : 'fixed';
  const pricingDays = Number.isFinite(derived.pricingDays) && derived.pricingDays > 0 ? derived.pricingDays : 1;
  const pricingTotal = Number.isFinite(derived.pricingTotal) ? derived.pricingTotal : derived.saleTotal;

  if (elements.pricingModeFixed) elements.pricingModeFixed.checked = pricingMode !== 'daily';
  if (elements.pricingModeDaily) elements.pricingModeDaily.checked = pricingMode === 'daily';
  if (elements.pricingDaysGroup) elements.pricingDaysGroup.toggleAttribute('hidden', pricingMode !== 'daily');
  if (elements.pricingDaysInput) {
    elements.pricingDaysInput.disabled = pricingMode !== 'daily';
    if (pricingMode === 'daily') elements.pricingDaysInput.value = pricingDays;
  }
  if (elements.pricingTotal) elements.pricingTotal.textContent = money(pricingTotal);
  if (elements.pricingHint) {
    const baseLabel = `R$ ${money(derived.saleTotal)}`;
    elements.pricingHint.textContent = pricingMode === 'daily'
      ? `${baseLabel} x ${pricingDays} diária(s)`
      : 'Preço fechado usando o total calculado.';
  }
  if (elements.priceMarginTotal) elements.priceMarginTotal.textContent = money(pricingTotal);
  if (elements.priceMarginPct) elements.priceMarginPct.textContent = pct(derived.marginPct);
  if (elements.priceMarginTarget) elements.priceMarginTarget.textContent = pct(derived.TARGET_MARGIN);
  const marginOk = (Number(derived.marginPct) || 0) >= (Number(derived.TARGET_MARGIN) || 0);
  if (elements.priceMarginBox) {
    elements.priceMarginBox.classList.toggle('ok', marginOk);
    elements.priceMarginBox.classList.toggle('bad', !marginOk);
  }
  if (elements.marginTarget) elements.marginTarget.textContent = pct(derived.TARGET_MARGIN);
  if (elements.marginObt) {
    elements.marginObt.textContent = pct(derived.marginPct);
    elements.marginObt.title = '(PF*(1-0,1425) - direto - indireto) / (PF*(1-0,1425)) = ' + elements.marginObt.textContent;
  }
  if (elements.marginObtCard) {
    elements.marginObtCard.classList.toggle('ok', marginOk);
    elements.marginObtCard.classList.toggle('bad', !marginOk);
  }
}

export const SaleCostView = {
  initialize(appState) {
    elements = {
      direct: $('#sc_direct'),
      indirect: $('#sc_indirect'),
      bdiIsqPct: $('#sc_bdi_isq_pct'),
      bdiIsqVal: $('#sc_bdi_isq_val'),
      bdiTerPct: $('#sc_bdi_ter_pct'),
      bdiTerVal: $('#sc_bdi_ter_val'),
      total: $('#sc_total'),
      editIsqBtn: $('#sc_edit_bdi_isq'),
      editTerBtn: $('#sc_edit_bdi_ter'),
      pis: $('#sc_pis_recovery'),
      pisBase: $('#sc_pis_base'),
      pisBaseLabor: $('#sc_pis_base_labor'),
      pisBaseLogistics: $('#sc_pis_base_logistics'),
      pisBaseGeneral: $('#sc_pis_base_general'),
      pisBaseOther: $('#sc_pis_base_other'),
      pisRate: $('#sc_pis_rate'),
      pisCredit: $('#sc_pis_credit'),
      pisDetailBtn: $('#sc_pis_detail_btn'),
      pisDetailRow: $('#sc_pis_detail_row'),
      portalTax: $('#sc_portal_pct'),
      portalCost: $('#sc_portal_val'),
      pricingModeFixed: $('#pricingModeFixed'),
      pricingModeDaily: $('#pricingModeDaily'),
      pricingDaysInput: $('#pricingDaysInput'),
      pricingTotal: $('#pricingModeTotal'),
      pricingHint: $('#pricingModeHint'),
      pricingDaysGroup: $('#pricingDaysGroup'),
      priceMarginTotal: $('#priceMarginTotal'),
      priceMarginPct: $('#priceMarginPct'),
      priceMarginTarget: $('#priceMarginTarget'),
      priceMarginBox: $('#priceMarginBox'),
      marginTarget: $('#sc_margin_target'),
      marginObt: $('#sc_margin_obt'),
      marginObtCard: $('#sc_margin_obt_card'),
    };

    console.log('SaleCostView Initialized.');
    state = appState || window.state;
    if (!state) return;
    state.subscribe(render);

    elements.editIsqBtn?.addEventListener('click', () => BdiModalView.open('isq'));
    elements.editTerBtn?.addEventListener('click', () => BdiModalView.open('ter'));
    elements.pisDetailBtn?.addEventListener('click', () => {
      const isHidden = elements.pisDetailRow?.hasAttribute('hidden');
      elements.pisDetailRow?.toggleAttribute('hidden', !isHidden);
      if (elements.pisDetailBtn) {
        elements.pisDetailBtn.textContent = isHidden ? 'Ocultar detalhes' : 'Ver detalhes';
        elements.pisDetailBtn.setAttribute('aria-expanded', String(Boolean(isHidden)));
      }
    });
    elements.portalTax?.addEventListener('change', () => {
      const val = parseFloat(elements.portalTax.value);
      state.updatePortalTax(val);
    });
    elements.pricingModeFixed?.addEventListener('change', () => {
      if (elements.pricingModeFixed.checked) state.updatePricingMode('fixed');
    });
    elements.pricingModeDaily?.addEventListener('change', () => {
      if (elements.pricingModeDaily.checked) state.updatePricingMode('daily');
    });
    elements.pricingDaysInput?.addEventListener('input', () => {
      const val = Number(elements.pricingDaysInput.value);
      state.updatePricingDays(val);
    });
  }
};

