import { runCalculations as runHistogramCalculations } from '../state/histogram/calculator.js';
import { runCalculations as runCronogramCalculations } from '../state/cronogram/calculator.js';

/**
 * Generates a TXT summary from the application state and triggers a download.
 * @param {object} currentState The complete state object from state.js.
 */
function buildSummary(currentState, derived) {
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const costs = version.costs || {};

  const money = (value) => (Number(value) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const safeText = (value, fallback) => {
    const text = String(value || '').trim();
    return text || fallback;
  };

  const lines = [];
  const pushLine = (line = '') => lines.push(line);

  pushLine('Mao de obra:');
  const laborBreakdown = [...(derived.laborBreakdown || [])];
  if (laborBreakdown.length === 0) {
    pushLine('- Nenhum item de mao de obra.');
  } else {
    laborBreakdown.sort((a, b) => (Number(b.total) || 0) - (Number(a.total) || 0));
    laborBreakdown.forEach((item) => {
      const label = safeText(item.func, 'Funcao');
      const regime = safeText(item.regime, 'CLT');
      pushLine(`- ${label} (${regime}): R$ ${money(item.total)}`);
    });
  }
  pushLine(`Total mao de obra: R$ ${money(derived.laborTotal)}`);
  pushLine('');

  pushLine('Logistica:');
  const logisticsBreakdown = [...(derived.logisticsBreakdown || [])];
  if (logisticsBreakdown.length === 0) {
    pushLine('- Nenhum item de logistica individual.');
  } else {
    pushLine('Logistica individual:');
    logisticsBreakdown.sort((a, b) => (Number(b.sub) || 0) - (Number(a.sub) || 0));
    logisticsBreakdown.forEach((item) => {
      const label = safeText(item.func, 'Funcao');
      pushLine(`- ${label}:`);
      pushLine(`  Veiculo: R$ ${money(item.vSub)}`);
      pushLine(`  Transporte: R$ ${money(item.transSub)}`);
      pushLine(`  Hospedagem: R$ ${money(item.lSub)}`);
      pushLine(`  Alimentacao: R$ ${money(item.fSub)}`);
      pushLine(`  Itens individuais: R$ ${money(item.indivSub)}`);
      pushLine(`  Subtotal: R$ ${money(item.sub)}`);
    });
  }

  const generalLogistics = [...(derived.generalLogisticsBreakdown || [])];
  if (generalLogistics.length === 0) {
    pushLine('- Nenhum item de logistica geral.');
  } else {
    pushLine('Logistica geral:');
    generalLogistics.sort((a, b) => (Number(b.subtotal) || 0) - (Number(a.subtotal) || 0));
    generalLogistics.forEach((item) => {
      const label = safeText(item.label, 'Item');
      const subtotal = Number(item.subtotal) || 0;
      pushLine(`- ${label}: R$ ${money(subtotal)}`);
    });
  }

  const logisticsTotal = (Number(derived.logisticsTotal) || 0) + (Number(derived.generalLogisticsTotal) || 0);
  pushLine(`Total logistica: R$ ${money(logisticsTotal)}`);
  pushLine('');

  pushLine('Outros custos:');
  const otherCosts = Array.isArray(costs.otherCosts) ? costs.otherCosts : [];
  const rateio = Array.isArray(costs.rateio) ? costs.rateio : [];
  if (otherCosts.length === 0 && rateio.length === 0) {
    pushLine('- Nenhum item de outros custos.');
  } else {
    if (otherCosts.length > 0) {
      pushLine('Itens:');
      otherCosts.forEach((item) => {
        const label = safeText(item.itemName || item.item, 'Item');
        const qty = Number(item.qty) || 0;
        const unitPrice = Number(item.unitPrice) || 0;
        const subtotal = qty * unitPrice;
        pushLine(`- ${label}: ${qty} x R$ ${money(unitPrice)} = R$ ${money(subtotal)}`);
      });
    }
    if (rateio.length > 0) {
      pushLine('Rateio:');
      rateio.forEach((item) => {
        const label = safeText(item.description, 'Rateio');
        const value = Number(item.value) || 0;
        pushLine(`- ${label}: R$ ${money(value)}`);
      });
    }
  }
  pushLine(`Total outros custos: R$ ${money(derived.otherCostsTotal)}`);
  pushLine('');

  pushLine(`Preco final: R$ ${money(derived.grandTotal)}`);

  return lines.join('\n');
}

function exportTxt(currentState, derived, suffix = 'formacao-preco') {
  const txtString = buildSummary(currentState, derived);
  const blob = new Blob([txtString], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeTitle = String(currentState.title || 'cotacao')
    .replace(/[^A-Za-z0-9-_ ]+/g, '')
    .trim() || 'cotacao';
  a.download = `${safeTitle}.${suffix}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportHistogram(currentState) {
  const derived = runHistogramCalculations(currentState);
  exportTxt(currentState, derived, 'formacao-preco');
}

export function exportCronogram(currentState) {
  const derived = runCronogramCalculations(currentState);
  exportTxt(currentState, derived, 'cronograma');
}

function exportTecProposal(currentState) {
  const derived = currentState.derived || {};
  exportTxt(currentState, derived, 'proposta-tecnica');
}

export async function exportToCSV(file, type) {
  if (type === 'histogram') {
    exportHistogram(file);
  } else if (type === 'tecproposal') {
    exportTecProposal(file);
  } else if (type === 'cronogram') {
    exportCronogram(file);
  }
}
