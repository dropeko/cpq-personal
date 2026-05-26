function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toPositiveInt(value, fallback = 0) {
  const parsed = Math.trunc(toNumber(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, parsed);
}

function safeDivide(numerator, denominator) {
  const den = toNumber(denominator);
  if (!den) return 0;
  return toNumber(numerator) / den;
}

function normalizeRate(value) {
  const parsed = toNumber(value);
  if (!Number.isFinite(parsed)) return 0;
  if (Math.abs(parsed) > 1) return parsed / 100;
  return parsed;
}

function toDailyRateFromMonthly(monthlyRate) {
  const normalized = normalizeRate(monthlyRate);
  if (normalized <= -1) return -1;
  return Math.pow(1 + normalized, 1 / 30) - 1;
}

function parseIsoDate(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

function addDays(date, days) {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function buildCostEvents(costs = []) {
  const events = [];
  costs.forEach((item, index) => {
    const baseDate = parseIsoDate(item?.dataFatoGerador);
    if (!baseDate) return;
    const repetitions = Math.max(1, toPositiveInt(item?.numeroRepeticoes, 1));
    const paymentInterval = toPositiveInt(item?.prazoMedioPagamentoDias, 0);
    const costValue = toNumber(item?.custoPrevisto);

    for (let repetition = 0; repetition < repetitions; repetition += 1) {
      const eventDate = addDays(baseDate, repetition * paymentInterval);
      events.push({
        type: 'cost',
        index,
        repetition: repetition + 1,
        date: formatIsoDate(eventDate),
        value: costValue,
      });
    }
  });
  return events;
}

function buildRevenueEvents(revenues = [], fatorROL = 0.8575) {
  const events = [];
  revenues.forEach((item, index) => {
    const baseDate = parseIsoDate(item?.dataApresentacaoBM);
    if (!baseDate) return;

    const prazoTotal = toPositiveInt(item?.prazoAvaliacaoAprovacaoDias, 0)
      + toPositiveInt(item?.prazoEmissaoDocumentoELiberacaoNF_Dias, 0)
      + toPositiveInt(item?.prazoMedioRecebimentoDias, 0);

    const rob = toNumber(item?.valorBM_ROB);
    const rol = rob * toNumber(fatorROL);

    const eventDate = addDays(baseDate, prazoTotal);
    events.push({
      type: 'revenue',
      index,
      date: formatIsoDate(eventDate),
      rob,
      rol,
      value: rol,
    });
  });
  return events;
}

function sumByDate(events = [], accessor) {
  const map = new Map();
  events.forEach((event) => {
    const key = String(event?.date || '').trim();
    if (!key) return;
    const current = map.get(key) || 0;
    map.set(key, current + toNumber(accessor(event)));
  });
  return map;
}

function buildDailyTimeline(costEvents = [], revenueEvents = [], rates = {}) {
  const allDates = [...costEvents, ...revenueEvents]
    .map((item) => parseIsoDate(item?.date))
    .filter(Boolean);

  if (!allDates.length) {
    return {
      rows: [],
      totalCustoFinanceiro: 0,
      totalCustoOportunidade: 0,
      startDate: null,
      endDate: null,
    };
  }

  const orderedDates = allDates.sort((a, b) => a.getTime() - b.getTime());
  const startDate = orderedDates[0];
  const endDate = orderedDates[orderedDates.length - 1];

  const costByDate = sumByDate(costEvents, (event) => event.value);
  const revenueByDate = sumByDate(revenueEvents, (event) => event.value);

  const taxaJurosDia = toDailyRateFromMonthly(rates?.taxaJurosMes);
  const taxaAplicacaoDia = toDailyRateFromMonthly(rates?.taxaAplicacaoMes);

  const rows = [];
  let custoAcumulado = 0;
  let faturamentoAcumulado = 0;
  let somaCustoFinanceiroDia = 0;
  let somaCustoOportunidadeDia = 0;

  for (let date = new Date(startDate.getTime()); date <= endDate; date = addDays(date, 1)) {
    const isoDate = formatIsoDate(date);
    const custoDia = toNumber(costByDate.get(isoDate));
    const faturamentoDia = toNumber(revenueByDate.get(isoDate));

    custoAcumulado += custoDia;
    faturamentoAcumulado += faturamentoDia;

    const gap = faturamentoAcumulado - custoAcumulado;
    const custoFinanceiroDia = gap < 1 ? gap * taxaJurosDia : 0;
    const custoOportunidadeDia = gap < 1 ? gap * taxaAplicacaoDia : 0;

    somaCustoFinanceiroDia += custoFinanceiroDia;
    somaCustoOportunidadeDia += custoOportunidadeDia;

    rows.push({
      data: isoDate,
      custoDia,
      faturamentoDia,
      custoAcumulado,
      faturamentoAcumulado,
      gap,
      custoFinanceiroDia,
      custoOportunidadeDia,
    });
  }

  return {
    rows,
    totalCustoFinanceiro: somaCustoFinanceiroDia * -1,
    totalCustoOportunidade: somaCustoOportunidadeDia * -1,
    startDate: formatIsoDate(startDate),
    endDate: formatIsoDate(endDate),
  };
}

function buildSummary({ revenues = [], costs = [], fatorROL = 0.8575, totalCustoFinanceiro = 0 }) {
  const rob = revenues.reduce((sum, item) => sum + toNumber(item?.valorBM_ROB), 0);
  const rol = rob * toNumber(fatorROL);
  const custos = costs.reduce((sum, item) => {
    const repeats = Math.max(1, toPositiveInt(item?.numeroRepeticoes, 1));
    return sum + (toNumber(item?.custoPrevisto) * repeats);
  }, 0);

  const mcMb = rol - custos;
  const mcMbPercent = safeDivide(mcMb, rol);

  const custosPonderado = custos + toNumber(totalCustoFinanceiro);
  const robPonderado = rob;
  const rolPonderado = rol;
  const mcMbPonderado = rolPonderado - custosPonderado;
  const mcMbPercentPonderado = safeDivide(mcMbPonderado, rolPonderado);

  const fator = toNumber(fatorROL);
  const novaReceitaROB = fator ? (custosPonderado / fator) : 0;
  const denominator = 1 - mcMbPercent;
  const novaReceitaROL = denominator ? (novaReceitaROB / denominator) : 0;

  const novaMC_MB = novaReceitaROL - custosPonderado;
  const novaMC_MB_percent = safeDivide(novaMC_MB, novaReceitaROL);

  return {
    ROB: rob,
    ROL: rol,
    CUSTOS: custos,
    MC_MB: mcMb,
    MC_MB_percent: mcMbPercent,

    ROB_ponderado: robPonderado,
    ROL_ponderado: rolPonderado,
    CUSTOS_ponderado: custosPonderado,
    MC_MB_ponderado: mcMbPonderado,
    MC_MB_percent_ponderado: mcMbPercentPonderado,

    novaReceitaROB,
    novaReceitaROL,
    novaMC_MB,
    novaMC_MB_percent,
  };
}

function calculatePMT(rate, periods, presentValue) {
  const n = Math.max(0, toPositiveInt(periods, 0));
  const pv = Math.max(0, toNumber(presentValue));
  if (!n) return 0;

  const monthlyRate = toNumber(rate);
  if (!monthlyRate) return pv / n;

  const factor = Math.pow(1 + monthlyRate, n);
  return pv * ((monthlyRate * factor) / (factor - 1));
}

function buildPriceSimulation(input = {}) {
  const valorFinanciado = Math.max(0, toNumber(input?.valorFinanciado));
  const prazoMeses = Math.max(0, toPositiveInt(input?.prazoMeses, 0));
  const taxaAnual = normalizeRate(input?.taxaAnualCET);
  const taxaMensal = taxaAnual <= -1 ? -1 : (Math.pow(1 + taxaAnual, 1 / 12) - 1);
  const prestacao = calculatePMT(taxaMensal, prazoMeses, valorFinanciado);
  const rendaMinima = Math.ceil(prestacao / 0.25);

  const table = [];
  let saldoDevedor = valorFinanciado;

  for (let parcela = 1; parcela <= prazoMeses; parcela += 1) {
    const saldoInicial = saldoDevedor;
    const juros = saldoInicial * taxaMensal;
    const amortizacao = prestacao - juros;
    saldoDevedor = saldoInicial + juros - prestacao;

    if (parcela === prazoMeses || Math.abs(saldoDevedor) < 1e-8) {
      saldoDevedor = 0;
    }

    table.push({
      parcela,
      saldoInicial,
      juros,
      amortizacao,
      saldoDevedor,
    });
  }

  return {
    valorFinanciado,
    prazoMeses,
    taxaAnualCET: toNumber(input?.taxaAnualCET),
    taxaMensal,
    prestacao,
    rendaMinima,
    table,
  };
}

export function runCalculations(currentState) {
  const versions = currentState?.versions || [];
  const selectedIndex = currentState?.selectedVersionIndex || 0;
  const version = versions[selectedIndex] || {};

  const parameters = {
    taxaJurosMes: toNumber(version?.parameters?.taxaJurosMes),
    taxaAplicacaoMes: toNumber(version?.parameters?.taxaAplicacaoMes),
    fatorROL: toNumber(version?.parameters?.fatorROL || 0.8575),
  };

  const costs = Array.isArray(version?.costs) ? version.costs : [];
  const revenues = Array.isArray(version?.revenues) ? version.revenues : [];

  const expandedCosts = buildCostEvents(costs);
  const expandedRevenues = buildRevenueEvents(revenues, parameters.fatorROL);

  const timeline = buildDailyTimeline(expandedCosts, expandedRevenues, parameters);
  const summary = buildSummary({
    revenues,
    costs,
    fatorROL: parameters.fatorROL,
    totalCustoFinanceiro: timeline.totalCustoFinanceiro,
  });

  const priceSimulation = buildPriceSimulation(version?.priceSimulation || {});

  return {
    parameters,
    expandedCosts,
    expandedRevenues,
    dailyFlow: timeline.rows,
    totalCustoFinanceiro: timeline.totalCustoFinanceiro,
    totalCustoOportunidade: timeline.totalCustoOportunidade,
    flowPeriod: {
      startDate: timeline.startDate,
      endDate: timeline.endDate,
    },
    summary,
    priceSimulation,

    pricingMode: 'fixed',
    pricingDays: 1,
    saleTotal: summary.novaReceitaROB,
    pricingTotal: summary.novaReceitaROB,
    marginPct: summary.novaMC_MB_percent,
  };
}

export const __testables = {
  toDailyRateFromMonthly,
  buildCostEvents,
  buildRevenueEvents,
  buildDailyTimeline,
  buildSummary,
  buildPriceSimulation,
};
