
import { $ } from '../../utils/dom.js';

let stateRef = null;
let elements = {};
let lastCostsCount = 0;
let lastRevenuesCount = 0;
let isDailyFlowVisible = false;

const SUMMARY_HELP_TEXT = {
  taxaJurosMes: 'Significado: taxa de juros mensal usada no custo financeiro.\nFormula: entrada manual (parametro taxaJurosMes).\nEditavel: sim.',
  taxaJurosDia: 'Significado: taxa diaria equivalente para calcular custo financeiro.\nFormula: (1 + taxaJurosMes_normalizada)^(1/30) - 1.\nEditavel: nao.',
  custoFinanceiro: 'Significado: total da despesa financeira teorica do fluxo.\nFormula: totalCustoFinanceiro = -Soma(custoFinanceiroDia), com custoFinanceiroDia = (gap < 1 ? gap * taxaJurosDia : 0).\nEditavel: nao.',
  taxaAplicacaoMes: 'Significado: taxa mensal de aplicacao segura para custo de oportunidade.\nFormula: entrada manual (parametro taxaAplicacaoMes).\nEditavel: sim.',
  taxaAplicacaoDia: 'Significado: taxa diaria equivalente da aplicacao segura.\nFormula: (1 + taxaAplicacaoMes_normalizada)^(1/30) - 1.\nEditavel: nao.',
  ROB: 'Significado: receita operacional bruta total.\nFormula: ROB = Soma(valorBM_ROB).\nEditavel: nao.',
  ROL: 'Significado: receita operacional liquida total.\nFormula: ROL = ROB * fatorROL.\nEditavel: nao.',
  CUSTOS: 'Significado: custo total previsto do ciclo.\nFormula: CUSTOS = Soma(custoPrevisto * numeroRepeticoes).\nEditavel: nao.',
  MC_MB: 'Significado: margem de contribuicao bruta (valor).\nFormula: MC_MB = ROL - CUSTOS.\nEditavel: nao.',
  MC_MB_percent: 'Significado: margem de contribuicao bruta percentual.\nFormula: MC_MB_percent = MC_MB / ROL.\nEditavel: nao.',
  ROB_ponderado: 'Significado: ROB na visao ponderada.\nFormula: ROB_ponderado = ROB.\nEditavel: nao.',
  ROL_ponderado: 'Significado: ROL na visao ponderada.\nFormula: ROL_ponderado = ROL.\nEditavel: nao.',
  CUSTOS_ponderado: 'Significado: custo total com despesa financeira teorica.\nFormula: CUSTOS_ponderado = CUSTOS + totalCustoFinanceiro.\nEditavel: nao.',
  MC_MB_ponderado: 'Significado: margem ponderada em valor.\nFormula: MC_MB_ponderado = ROL_ponderado - CUSTOS_ponderado.\nEditavel: nao.',
  MC_MB_percent_ponderado: 'Significado: margem ponderada em percentual.\nFormula: MC_MB_percent_ponderado = MC_MB_ponderado / ROL_ponderado.\nEditavel: nao.',
  novaReceitaROB: 'Significado: nova receita ROB para recompor custos ponderados.\nFormula: novaReceitaROB = CUSTOS_ponderado / fatorROL.\nEditavel: nao.',
  novaReceitaROL: 'Significado: nova receita ROL para manter a margem original.\nFormula: novaReceitaROL = novaReceitaROB / (1 - MC_MB_percent).\nEditavel: nao.',
  novaMC_MB: 'Significado: nova margem em valor apos ajuste de receita.\nFormula: novaMC_MB = novaReceitaROL - CUSTOS_ponderado.\nEditavel: nao.',
  novaMC_MB_percent: 'Significado: nova margem em percentual apos ajuste de receita.\nFormula: novaMC_MB_percent = novaMC_MB / novaReceitaROL.\nEditavel: nao.',
};

function toNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function normalizeRate(value) {
  const parsed = toNumber(value);
  if (Math.abs(parsed) > 1) return parsed / 100;
  return parsed;
}

function monthlyToDailyRate(value) {
  const monthly = normalizeRate(value);
  if (monthly <= -1) return -1;
  return Math.pow(1 + monthly, 1 / 30) - 1;
}

function parseNumber(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return 0;
  const hasComma = text.includes(',');
  const hasDot = text.includes('.');
  let normalized = text;
  if (hasComma && hasDot) {
    normalized = text.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    normalized = text.replace(',', '.');
  }
  return toNumber(normalized);
}

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(toNumber(value));
}

function formatPercent(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toNumber(value));
}

function formatPercentFixed(value, fractionDigits = 4) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(toNumber(value));
}

function formatCompactCurrency(value) {
  const number = toNumber(value);
  return new Intl.NumberFormat('pt-BR', {
    notation: 'compact',
    compactDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(number);
}

function formatChartDate(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) return `${match[3]}/${match[2]}`;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(parsed);
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setInputValue(input, value, decimals = null) {
  if (!input || document.activeElement === input) return;

  if (typeof value === 'string') {
    input.value = value;
    return;
  }

  const num = toNumber(value);
  if (decimals === null) {
    input.value = String(num);
    return;
  }

  input.value = num.toFixed(decimals);
}

function createInputCell({ type = 'text', field = '', step = null, min = null, className = '' }) {
  const td = document.createElement('td');
  const input = document.createElement('input');
  input.type = type;
  input.dataset.field = field;
  if (step !== null) input.step = step;
  if (min !== null) input.min = min;
  if (className) input.className = className;
  td.appendChild(input);
  return td;
}

function createRemoveButtonCell(buttonClass, label) {
  const td = document.createElement('td');
  td.className = 'fc-col-actions';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `btn xs ghost danger-hover ${buttonClass}`;
  button.textContent = 'X';
  button.title = label;
  button.setAttribute('aria-label', label);
  td.appendChild(button);
  return td;
}

function buildCostRow() {
  const tr = document.createElement('tr');
  tr.appendChild(createRemoveButtonCell('fc-remove-cost', 'Remover custo'));
  tr.appendChild(createInputCell({ type: 'text', field: 'descricaoConta' }));
  tr.appendChild(createInputCell({ type: 'number', field: 'prazoMedioPagamentoDias', step: '1', min: '0' }));
  tr.appendChild(createInputCell({ type: 'number', field: 'custoPrevisto', step: '0.01', min: '0' }));
  tr.appendChild(createInputCell({ type: 'date', field: 'dataFatoGerador' }));
  tr.appendChild(createInputCell({ type: 'number', field: 'numeroRepeticoes', step: '1', min: '1' }));
  return tr;
}

function buildRevenueRow() {
  const tr = document.createElement('tr');
  tr.appendChild(createRemoveButtonCell('fc-remove-revenue', 'Remover BM'));
  tr.appendChild(createInputCell({ type: 'text', field: 'bm' }));
  tr.appendChild(createInputCell({ type: 'date', field: 'dataApresentacaoBM' }));
  tr.appendChild(createInputCell({ type: 'number', field: 'valorBM_ROB', step: '0.01', min: '0' }));
  tr.appendChild(createInputCell({ type: 'number', field: 'prazoAvaliacaoAprovacaoDias', step: '1', min: '0' }));
  tr.appendChild(createInputCell({ type: 'number', field: 'prazoEmissaoDocumentoELiberacaoNF_Dias', step: '1', min: '0' }));
  tr.appendChild(createInputCell({ type: 'number', field: 'prazoMedioRecebimentoDias', step: '1', min: '0' }));
  return tr;
}

function ensureCostRows(count) {
  if (!elements.costsBody) return;
  if (count === lastCostsCount) return;
  elements.costsBody.innerHTML = '';
  for (let index = 0; index < count; index += 1) {
    elements.costsBody.appendChild(buildCostRow());
  }
  lastCostsCount = count;
}

function ensureRevenueRows(count) {
  if (!elements.revenuesBody) return;
  if (count === lastRevenuesCount) return;
  elements.revenuesBody.innerHTML = '';
  for (let index = 0; index < count; index += 1) {
    elements.revenuesBody.appendChild(buildRevenueRow());
  }
  lastRevenuesCount = count;
}

function renderCostRows(costs = []) {
  ensureCostRows(costs.length);
  const rows = Array.from(elements.costsBody?.children || []);
  rows.forEach((row, index) => {
    row.dataset.index = String(index);
    const cost = costs[index] || {};
    setInputValue(row.querySelector('[data-field="descricaoConta"]'), cost.descricaoConta || '', null);
    setInputValue(row.querySelector('[data-field="prazoMedioPagamentoDias"]'), cost.prazoMedioPagamentoDias || 0, 0);
    setInputValue(row.querySelector('[data-field="custoPrevisto"]'), cost.custoPrevisto || 0, 2);
    setInputValue(row.querySelector('[data-field="dataFatoGerador"]'), cost.dataFatoGerador || '', null);
    setInputValue(row.querySelector('[data-field="numeroRepeticoes"]'), cost.numeroRepeticoes || 1, 0);
  });
}

function renderRevenueRows(revenues = []) {
  ensureRevenueRows(revenues.length);
  const rows = Array.from(elements.revenuesBody?.children || []);
  rows.forEach((row, index) => {
    row.dataset.index = String(index);
    const revenue = revenues[index] || {};
    setInputValue(row.querySelector('[data-field="bm"]'), revenue.bm || '', null);
    setInputValue(row.querySelector('[data-field="dataApresentacaoBM"]'), revenue.dataApresentacaoBM || '', null);
    setInputValue(row.querySelector('[data-field="valorBM_ROB"]'), revenue.valorBM_ROB || 0, 2);
    setInputValue(row.querySelector('[data-field="prazoAvaliacaoAprovacaoDias"]'), revenue.prazoAvaliacaoAprovacaoDias || 0, 0);
    setInputValue(row.querySelector('[data-field="prazoEmissaoDocumentoELiberacaoNF_Dias"]'), revenue.prazoEmissaoDocumentoELiberacaoNF_Dias || 0, 0);
    setInputValue(row.querySelector('[data-field="prazoMedioRecebimentoDias"]'), revenue.prazoMedioRecebimentoDias || 0, 0);
  });
}

function setText(element, value) {
  if (element) element.textContent = value;
}

function isCostPlanningLinked(version = {}) {
  return Boolean(version?.others?.linkCostPlanningToCycle);
}

function setCostsEditMode(isLinked) {
  if (elements.addCostBtn) {
    elements.addCostBtn.disabled = Boolean(isLinked);
    elements.addCostBtn.title = isLinked ? 'Custos vinculados ao planejamento por conta controle.' : '';
  }
  const rows = Array.from(elements.costsBody?.children || []);
  rows.forEach((row) => {
    const removeBtn = row.querySelector('.fc-remove-cost');
    if (removeBtn) {
      removeBtn.disabled = Boolean(isLinked);
      removeBtn.title = isLinked ? 'Desative o vinculo para editar manualmente.' : 'Remover custo';
    }
    row.querySelectorAll('input').forEach((input) => {
      input.disabled = Boolean(isLinked);
    });
  });
}

function applySummaryHelpHints() {
  const rows = elements.summarySection?.querySelectorAll?.('[data-summary-key]') || [];
  rows.forEach((row) => {
    const key = row.getAttribute('data-summary-key');
    const helpText = SUMMARY_HELP_TEXT[key];
    if (!helpText) return;
    row.title = helpText;
    const label = row.querySelector('th');
    const value = row.querySelector('td');
    const editableInput = row.querySelector('input');
    if (label) label.title = helpText;
    if (value) value.title = helpText;
    if (editableInput) editableInput.title = helpText;
  });
}

function applyDailyFlowVisibility() {
  if (!elements.dailyFlowWrap || !elements.toggleDailyFlowBtn) return;

  elements.dailyFlowWrap.hidden = !isDailyFlowVisible;
  elements.toggleDailyFlowBtn.textContent = isDailyFlowVisible ? 'Ocultar' : 'Exibir';
  elements.toggleDailyFlowBtn.setAttribute('aria-expanded', isDailyFlowVisible ? 'true' : 'false');
}

function handleSummaryEditableInput(event) {
  const target = event?.target;
  if (target === elements.quadTaxaJurosMesInput) {
    stateRef.updateGlobalParam({ key: 'taxaJurosMes', value: parseNumber(target.value) });
    return;
  }
  if (target === elements.quadTaxaAplicacaoMesInput) {
    stateRef.updateGlobalParam({ key: 'taxaAplicacaoMes', value: parseNumber(target.value) });
  }
}

function renderSummaryQuads(version = {}, summary = {}, derived = {}) {
  const jurosMesBruto = toNumber(version?.parameters?.taxaJurosMes);
  const aplicacaoMesBruto = toNumber(version?.parameters?.taxaAplicacaoMes);
  const jurosDia = monthlyToDailyRate(version?.parameters?.taxaJurosMes);
  const aplicacaoDia = monthlyToDailyRate(version?.parameters?.taxaAplicacaoMes);

  setInputValue(elements.quadTaxaJurosMesInput, jurosMesBruto, 4);
  setText(elements.quadTaxaJurosDia, formatPercentFixed(jurosDia, 4));
  setText(elements.quadCustoFinanceiro, formatCurrency(derived.totalCustoFinanceiro || 0));
  setInputValue(elements.quadTaxaAplicacaoMesInput, aplicacaoMesBruto, 4);
  setText(elements.quadTaxaAplicacaoDia, formatPercentFixed(aplicacaoDia, 4));

  setText(elements.quadOriginalRob, formatCurrency(summary.ROB || 0));
  setText(elements.quadOriginalRol, formatCurrency(summary.ROL || 0));
  setText(elements.quadOriginalCustos, formatCurrency(summary.CUSTOS || 0));
  setText(elements.quadOriginalMcmb, formatCurrency(summary.MC_MB || 0));
  setText(elements.quadOriginalMcmbPct, formatPercentFixed(summary.MC_MB_percent || 0, 1));

  setText(elements.quadPondRob, formatCurrency(summary.ROB_ponderado || 0));
  setText(elements.quadPondRol, formatCurrency(summary.ROL_ponderado || 0));
  setText(elements.quadPondCustos, formatCurrency(summary.CUSTOS_ponderado || 0));
  setText(elements.quadPondMcmb, formatCurrency(summary.MC_MB_ponderado || 0));
  setText(elements.quadPondMcmbPct, formatPercentFixed(summary.MC_MB_percent_ponderado || 0, 1));

  setText(elements.quadNovaRob, formatCurrency(summary.novaReceitaROB || 0));
  setText(elements.quadNovaRol, formatCurrency(summary.novaReceitaROL || 0));
  setText(elements.quadNovaCustos, formatCurrency(summary.CUSTOS_ponderado || 0));
  setText(elements.quadNovaMcmb, formatCurrency(summary.novaMC_MB || 0));
  setText(elements.quadNovaMcmbPct, formatPercentFixed(summary.novaMC_MB_percent || 0, 1));
}

function buildLinePath(values, xFor, yFor) {
  if (!Array.isArray(values) || !values.length) return '';
  let path = '';
  for (let index = 0; index < values.length; index += 1) {
    const x = xFor(index);
    const y = yFor(values[index]);
    path += index === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
  }
  return path;
}

function buildAreaPath(values, xFor, yFor, baselineY) {
  if (!Array.isArray(values) || !values.length) return '';
  const linePath = buildLinePath(values, xFor, yFor);
  const firstX = xFor(0);
  const lastX = xFor(values.length - 1);
  return `${linePath} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`;
}

function renderEvolutionChart(rows = []) {
  const svg = elements.evolutionChartSvg;
  const empty = elements.evolutionChartEmpty;
  if (!svg) return;

  if (!rows.length) {
    svg.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }

  const bounds = svg.getBoundingClientRect();
  const width = Math.max(860, Math.round(bounds.width || 960));
  const height = Math.max(320, Math.round(bounds.height || 340));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const padding = {
    left: Math.max(62, Math.round(width * 0.07)),
    right: Math.max(20, Math.round(width * 0.022)),
    top: 16,
    bottom: Math.max(40, Math.round(height * 0.13)),
  };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const costSeries = rows.map((item) => toNumber(item?.custoAcumulado));
  const revenueSeries = rows.map((item) => toNumber(item?.faturamentoAcumulado));
  const seriesMin = Math.min(...costSeries, ...revenueSeries);
  const seriesMax = Math.max(...costSeries, ...revenueSeries);
  const range = Math.max(1, seriesMax - seriesMin);
  const yPadding = range * 0.08;
  const minY = Math.max(0, seriesMin - yPadding);
  const maxY = seriesMax + yPadding;
  const chartRange = Math.max(1, maxY - minY);

  const xFor = (index) => {
    if (rows.length <= 1) return padding.left;
    return padding.left + ((index / (rows.length - 1)) * plotWidth);
  };
  const yFor = (value) => padding.top + (((maxY - toNumber(value)) / chartRange) * plotHeight);
  const baselineY = yFor(minY);

  const horizontalTicks = 5;
  let gridMarkup = '';
  for (let tick = 0; tick <= horizontalTicks; tick += 1) {
    const value = minY + ((chartRange / horizontalTicks) * tick);
    const y = yFor(value);
    const cssClass = tick === 0 ? 'fc-chart-grid-line fc-chart-grid-line-base' : 'fc-chart-grid-line';
    gridMarkup += `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" class="${cssClass}" />`;
    gridMarkup += `<text x="${padding.left - 9}" y="${y + 4}" text-anchor="end" class="fc-chart-axis-label fc-chart-axis-label-y">${escapeXml(formatCompactCurrency(value))}</text>`;
  }

  const xTickDivisions = Math.min(4, Math.max(1, rows.length - 1));
  const xTickIndexes = [];
  for (let tick = 0; tick <= xTickDivisions; tick += 1) {
    xTickIndexes.push(Math.round((rows.length - 1) * (tick / xTickDivisions)));
  }

  const uniqueXTickIndexes = [...new Set(xTickIndexes)];
  const xAxisY = height - padding.bottom + 20;
  const xLabelsMarkup = uniqueXTickIndexes
    .map((index, tickPosition) => {
      const anchor = tickPosition === 0 ? 'start' : (tickPosition === uniqueXTickIndexes.length - 1 ? 'end' : 'middle');
      const x = xFor(index);
      const label = formatChartDate(rows[index]?.data || '');
      return `<text x="${x}" y="${xAxisY}" text-anchor="${anchor}" class="fc-chart-axis-label fc-chart-axis-label-x">${escapeXml(label)}</text>`;
    })
    .join('');

  const costPath = buildLinePath(costSeries, xFor, yFor);
  const revenuePath = buildLinePath(revenueSeries, xFor, yFor);
  const costAreaPath = buildAreaPath(costSeries, xFor, yFor, baselineY);
  const revenueAreaPath = buildAreaPath(revenueSeries, xFor, yFor, baselineY);

  const lastIndex = rows.length - 1;
  const lastCostX = xFor(lastIndex);
  const lastCostY = yFor(costSeries[lastIndex]);
  const lastRevenueX = xFor(lastIndex);
  const lastRevenueY = yFor(revenueSeries[lastIndex]);
  const markerStep = Math.max(1, Math.floor(rows.length / 8));

  const costMarkersMarkup = costSeries
    .map((value, index) => {
      if (index % markerStep !== 0 && index !== lastIndex) return '';
      return `<circle cx="${xFor(index)}" cy="${yFor(value)}" r="2.4" class="fc-chart-point fc-chart-point-cost fc-chart-point-muted" />`;
    })
    .join('');

  const revenueMarkersMarkup = revenueSeries
    .map((value, index) => {
      if (index % markerStep !== 0 && index !== lastIndex) return '';
      return `<circle cx="${xFor(index)}" cy="${yFor(value)}" r="2.4" class="fc-chart-point fc-chart-point-revenue fc-chart-point-muted" />`;
    })
    .join('');

  const costChipText = escapeXml(formatCompactCurrency(costSeries[lastIndex]));
  const revenueChipText = escapeXml(formatCompactCurrency(revenueSeries[lastIndex]));
  const chipWidthCost = Math.max(74, Math.ceil(costChipText.length * 7.2) + 16);
  const chipWidthRevenue = Math.max(74, Math.ceil(revenueChipText.length * 7.2) + 16);
  const chipHeight = 22;
  const chipMinX = padding.left;
  const chipMaxXCost = width - padding.right - chipWidthCost;
  const chipMaxXRevenue = width - padding.right - chipWidthRevenue;

  const chipCostX = Math.min(Math.max(chipMinX, lastCostX + 10), chipMaxXCost);
  const chipRevenueX = Math.min(Math.max(chipMinX, lastRevenueX + 10), chipMaxXRevenue);
  const chipCostY = Math.min(Math.max(2, lastCostY - chipHeight - 8), height - padding.bottom - chipHeight - 2);
  const chipRevenueY = Math.min(Math.max(2, lastRevenueY - chipHeight - 8), height - padding.bottom - chipHeight - 2);

  svg.innerHTML = `
    <defs>
      <linearGradient id="fcChartBgGradient" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fbfdff" />
        <stop offset="100%" stop-color="#f5f8fc" />
      </linearGradient>
      <linearGradient id="fcChartAreaCost" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#e11d48" stop-opacity="0.24" />
        <stop offset="100%" stop-color="#e11d48" stop-opacity="0.02" />
      </linearGradient>
      <linearGradient id="fcChartAreaRevenue" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#16a34a" stop-opacity="0.23" />
        <stop offset="100%" stop-color="#16a34a" stop-opacity="0.02" />
      </linearGradient>
      <filter id="fcChartLineShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="1.5" stdDeviation="1.3" flood-color="#0f172a" flood-opacity="0.1" />
      </filter>
    </defs>
    <g>
      <rect x="${padding.left}" y="${padding.top}" width="${plotWidth}" height="${plotHeight}" rx="8" ry="8" class="fc-chart-bg" />
      ${gridMarkup}
      <line x1="${padding.left}" y1="${padding.top}" x2="${padding.left}" y2="${height - padding.bottom}" class="fc-chart-axis-line" />
      <line x1="${padding.left}" y1="${height - padding.bottom}" x2="${width - padding.right}" y2="${height - padding.bottom}" class="fc-chart-axis-line" />
      <line x1="${lastCostX}" y1="${padding.top}" x2="${lastCostX}" y2="${height - padding.bottom}" class="fc-chart-end-guide" />
      <path d="${costAreaPath}" class="fc-chart-area fc-chart-area-cost" />
      <path d="${revenueAreaPath}" class="fc-chart-area fc-chart-area-revenue" />
      <path d="${costPath}" class="fc-chart-series fc-chart-series-cost" />
      <path d="${revenuePath}" class="fc-chart-series fc-chart-series-revenue" />
      ${costMarkersMarkup}
      ${revenueMarkersMarkup}
      <circle cx="${lastCostX}" cy="${lastCostY}" r="3.5" class="fc-chart-point fc-chart-point-cost" />
      <circle cx="${lastRevenueX}" cy="${lastRevenueY}" r="3.5" class="fc-chart-point fc-chart-point-revenue" />
      <g transform="translate(${chipCostX} ${chipCostY})" class="fc-chart-chip fc-chart-chip-cost">
        <rect width="${chipWidthCost}" height="${chipHeight}" rx="11" ry="11" class="fc-chart-chip-bg" />
        <text x="${chipWidthCost / 2}" y="14.5" text-anchor="middle" class="fc-chart-chip-text">${costChipText}</text>
      </g>
      <g transform="translate(${chipRevenueX} ${chipRevenueY})" class="fc-chart-chip fc-chart-chip-revenue">
        <rect width="${chipWidthRevenue}" height="${chipHeight}" rx="11" ry="11" class="fc-chart-chip-bg" />
        <text x="${chipWidthRevenue / 2}" y="14.5" text-anchor="middle" class="fc-chart-chip-text">${revenueChipText}</text>
      </g>
      ${xLabelsMarkup}
    </g>
  `;
  if (empty) empty.hidden = true;
}

function renderDailyFlowRows(rows = []) {
  if (!elements.dailyFlowBody) return;
  elements.dailyFlowBody.innerHTML = '';

  if (!rows.length) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');
    emptyCell.colSpan = 8;
    emptyCell.className = 'fc-empty-row';
    emptyCell.textContent = 'Sem eventos para montar o fluxo diário.';
    emptyRow.appendChild(emptyCell);
    elements.dailyFlowBody.appendChild(emptyRow);
    return;
  }

  rows.forEach((item) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${item.data || ''}</td>
      <td>${formatCurrency(item.custoDia)}</td>
      <td>${formatCurrency(item.faturamentoDia)}</td>
      <td>${formatCurrency(item.custoAcumulado)}</td>
      <td>${formatCurrency(item.faturamentoAcumulado)}</td>
      <td>${formatCurrency(item.gap)}</td>
      <td>${formatCurrency(item.custoFinanceiroDia)}</td>
      <td>${formatCurrency(item.custoOportunidadeDia)}</td>
    `;
    elements.dailyFlowBody.appendChild(tr);
  });
}

function renderPriceTable(rows = []) {
  if (!elements.priceTableBody) return;
  elements.priceTableBody.innerHTML = '';

  if (!rows.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'fc-empty-row';
    td.textContent = 'Sem parcelas para simulação.';
    tr.appendChild(td);
    elements.priceTableBody.appendChild(tr);
    return;
  }

  rows.forEach((item) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${item.parcela}</td>
      <td>${formatCurrency(item.saldoInicial)}</td>
      <td>${formatCurrency(item.juros)}</td>
      <td>${formatCurrency(item.amortizacao)}</td>
      <td>${formatCurrency(item.saldoDevedor)}</td>
    `;
    elements.priceTableBody.appendChild(tr);
  });
}

function render(currentState) {
  const version = currentState?.versions?.[currentState.selectedVersionIndex] || {};
  const linkedToCostPlanning = isCostPlanningLinked(version);

  renderCostRows(Array.isArray(version.costs) ? version.costs : []);
  setCostsEditMode(linkedToCostPlanning);
  renderRevenueRows(Array.isArray(version.revenues) ? version.revenues : []);

  const params = version.parameters || {};
  setInputValue(elements.taxaJurosMesInput, params.taxaJurosMes || 0, 4);
  setInputValue(elements.taxaAplicacaoMesInput, params.taxaAplicacaoMes || 0, 4);
  setInputValue(elements.fatorRolInput, params.fatorROL || 0, 6);
  if (elements.linkToCostPlanningInput) {
    elements.linkToCostPlanningInput.checked = linkedToCostPlanning;
  }

  const priceInput = version.priceSimulation || {};
  setInputValue(elements.valorFinanciadoInput, priceInput.valorFinanciado || 0, 2);
  setInputValue(elements.prazoMesesInput, priceInput.prazoMeses || 1, 0);
  setInputValue(elements.taxaAnualCetInput, priceInput.taxaAnualCET || 0, 4);

  const derived = currentState?.derived || {};
  renderEvolutionChart(derived.dailyFlow || []);
  renderDailyFlowRows(derived.dailyFlow || []);
  renderSummaryQuads(version, derived.summary || {}, derived);

  const price = derived.priceSimulation || {};
  if (elements.prestacaoOutput) elements.prestacaoOutput.textContent = formatCurrency(price.prestacao || 0);
  if (elements.rendaMinimaOutput) elements.rendaMinimaOutput.textContent = formatCurrency(price.rendaMinima || 0);
  if (elements.taxaMensalOutput) elements.taxaMensalOutput.textContent = formatPercent(price.taxaMensal || 0);
  renderPriceTable(price.table || []);

  if (elements.totalCustoFinanceiroOutput) {
    elements.totalCustoFinanceiroOutput.textContent = formatCurrency(derived.totalCustoFinanceiro || 0);
  }
  if (elements.totalCustoOportunidadeOutput) {
    elements.totalCustoOportunidadeOutput.textContent = formatCurrency(derived.totalCustoOportunidade || 0);
  }
  if (elements.flowPeriodOutput) {
    const startDate = derived.flowPeriod?.startDate;
    const endDate = derived.flowPeriod?.endDate;
    elements.flowPeriodOutput.textContent = startDate && endDate
      ? `${startDate} até ${endDate}`
      : 'Sem período definido';
  }

  applyDailyFlowVisibility();
}

function handleCostInput(event) {
  const target = event.target;
  if (!target?.dataset?.field) return;
  const row = target.closest('tr[data-index]');
  if (!row) return;
  const index = Number(row.dataset.index || 0);
  const field = target.dataset.field;
  const value = target.type === 'text' || target.type === 'date'
    ? target.value
    : parseNumber(target.value);

  stateRef.updateCostField({ index, field, value });
}

function handleRevenueInput(event) {
  const target = event.target;
  if (!target?.dataset?.field) return;
  const row = target.closest('tr[data-index]');
  if (!row) return;
  const index = Number(row.dataset.index || 0);
  const field = target.dataset.field;
  const value = target.type === 'text' || target.type === 'date'
    ? target.value
    : parseNumber(target.value);

  stateRef.updateRevenueField({ index, field, value });
}

function handleTableClicks(event) {
  const removeCostBtn = event.target.closest('.fc-remove-cost');
  if (removeCostBtn) {
    const row = removeCostBtn.closest('tr[data-index]');
    if (!row) return;
    stateRef.removeCostItem(Number(row.dataset.index || 0));
    return;
  }

  const removeRevenueBtn = event.target.closest('.fc-remove-revenue');
  if (removeRevenueBtn) {
    const row = removeRevenueBtn.closest('tr[data-index]');
    if (!row) return;
    stateRef.removeRevenueItem(Number(row.dataset.index || 0));
  }
}

function handleParamsInput() {
  stateRef.updateGlobalParam({ key: 'taxaJurosMes', value: parseNumber(elements.taxaJurosMesInput?.value) });
  stateRef.updateGlobalParam({ key: 'taxaAplicacaoMes', value: parseNumber(elements.taxaAplicacaoMesInput?.value) });
  stateRef.updateGlobalParam({ key: 'fatorROL', value: parseNumber(elements.fatorRolInput?.value) });
}

function handlePriceInput() {
  stateRef.updatePriceSimulationField({ key: 'valorFinanciado', value: parseNumber(elements.valorFinanciadoInput?.value) });
  stateRef.updatePriceSimulationField({ key: 'prazoMeses', value: parseNumber(elements.prazoMesesInput?.value) });
  stateRef.updatePriceSimulationField({ key: 'taxaAnualCET', value: parseNumber(elements.taxaAnualCetInput?.value) });
}

export const CicloFinanceiroView = {
  initialize(state) {
    stateRef = state;
    isDailyFlowVisible = false;
    elements = {
      costsBody: $('#fcCostsBody'),
      revenuesBody: $('#fcRevenuesBody'),
      addCostBtn: $('#fcAddCostBtn'),
      linkToCostPlanningInput: $('#fcLinkToCostPlanning'),
      addRevenueBtn: $('#fcAddRevenueBtn'),

      taxaJurosMesInput: $('#fcTaxaJurosMes'),
      taxaAplicacaoMesInput: $('#fcTaxaAplicacaoMes'),
      fatorRolInput: $('#fcFatorRol'),

      totalCustoFinanceiroOutput: $('#fcTotalCustoFinanceiro'),
      totalCustoOportunidadeOutput: $('#fcTotalCustoOportunidade'),
      flowPeriodOutput: $('#fcFlowPeriod'),
      evolutionChartSvg: $('#fcEvolutionChart'),
      evolutionChartEmpty: $('#fcEvolutionChartEmpty'),
      toggleDailyFlowBtn: $('#fcToggleDailyFlowBtn'),
      dailyFlowWrap: $('#fcDailyFlowWrap'),
      dailyFlowBody: $('#fcDailyFlowBody'),
      summarySection: $('#fcSummarySection'),

      quadTaxaJurosMesInput: $('#fcQuadTaxaJurosMesInput'),
      quadTaxaJurosDia: $('#fcQuadTaxaJurosDia'),
      quadCustoFinanceiro: $('#fcQuadCustoFinanceiro'),
      quadTaxaAplicacaoMesInput: $('#fcQuadTaxaAplicacaoMesInput'),
      quadTaxaAplicacaoDia: $('#fcQuadTaxaAplicacaoDia'),

      quadOriginalRob: $('#fcQuadOriginalROB'),
      quadOriginalRol: $('#fcQuadOriginalROL'),
      quadOriginalCustos: $('#fcQuadOriginalCustos'),
      quadOriginalMcmb: $('#fcQuadOriginalMcmb'),
      quadOriginalMcmbPct: $('#fcQuadOriginalMcmbPct'),

      quadPondRob: $('#fcQuadPondROB'),
      quadPondRol: $('#fcQuadPondROL'),
      quadPondCustos: $('#fcQuadPondCustos'),
      quadPondMcmb: $('#fcQuadPondMcmb'),
      quadPondMcmbPct: $('#fcQuadPondMcmbPct'),

      quadNovaRob: $('#fcQuadNovaROB'),
      quadNovaRol: $('#fcQuadNovaROL'),
      quadNovaCustos: $('#fcQuadNovaCustos'),
      quadNovaMcmb: $('#fcQuadNovaMcmb'),
      quadNovaMcmbPct: $('#fcQuadNovaMcmbPct'),

      valorFinanciadoInput: $('#fcValorFinanciado'),
      prazoMesesInput: $('#fcPrazoMeses'),
      taxaAnualCetInput: $('#fcTaxaAnualCET'),
      prestacaoOutput: $('#fcPrestacaoOutput'),
      rendaMinimaOutput: $('#fcRendaMinimaOutput'),
      taxaMensalOutput: $('#fcTaxaMensalOutput'),
      priceTableBody: $('#fcPriceTableBody'),
    };

    elements.costsBody?.addEventListener('input', handleCostInput);
    elements.revenuesBody?.addEventListener('input', handleRevenueInput);

    elements.costsBody?.addEventListener('click', handleTableClicks);
    elements.revenuesBody?.addEventListener('click', handleTableClicks);

    elements.addCostBtn?.addEventListener('click', () => stateRef.addCostItem());
    elements.addRevenueBtn?.addEventListener('click', () => stateRef.addRevenueItem());
    elements.linkToCostPlanningInput?.addEventListener('change', () => {
      stateRef.setCostPlanningLink(Boolean(elements.linkToCostPlanningInput?.checked));
    });

    elements.taxaJurosMesInput?.addEventListener('input', handleParamsInput);
    elements.taxaAplicacaoMesInput?.addEventListener('input', handleParamsInput);
    elements.fatorRolInput?.addEventListener('input', handleParamsInput);

    elements.valorFinanciadoInput?.addEventListener('input', handlePriceInput);
    elements.prazoMesesInput?.addEventListener('input', handlePriceInput);
    elements.taxaAnualCetInput?.addEventListener('input', handlePriceInput);
    elements.quadTaxaJurosMesInput?.addEventListener('input', handleSummaryEditableInput);
    elements.quadTaxaAplicacaoMesInput?.addEventListener('input', handleSummaryEditableInput);
    elements.toggleDailyFlowBtn?.addEventListener('click', () => {
      isDailyFlowVisible = !isDailyFlowVisible;
      applyDailyFlowVisibility();
    });

    applySummaryHelpHints();
    state.subscribe(render);
    render(state.getState());
  },
};
