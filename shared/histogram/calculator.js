
import {
  calculateLaborChargesTotal,
  normalizeLaborChargesItems,
} from '../laborCharges.js';


/** Tabela: multiplicador base (primeiras 8h) por tipo de dia e turno. */
const BASE_MULT = {
  'DU': { D: 1.00, N: 1.20 },
  'SAB': { D: 1.50, N: 1.80 },
  'DOM/FER': { D: 2.00, N: 2.00 },
};

/** Tabela: multiplicador para as horas acima de 8h (independe do turno). */
const OT_MULT = {
  'DU': 1.50,
  'SAB': 2.00,
  'DOM/FER': 2.40,
};

const ADDITIONAL_CONFIG = {
  none: {
    key: 'none',
    label: 'N/A',
    hoursPerMonth: 191,
    laborMultiplier: 1,
  },
  hazard_pay: {
    key: 'hazard_pay',
    label: 'Periculosidade',
    hoursPerMonth: 191,
    laborMultiplier: 1.3,
  },
  offshore_work: {
    key: 'offshore_work',
    label: 'Trabalho embarcado',
    hoursPerMonth: 120,
    laborMultiplier: 1.5,
  },
};

const DEFAULT_CHARGES_PERCENTAGE = 0.69; // fallback legado

const TARGET_MARGIN = 0.28; // Margem bruta desejada de 28%
const EXTRA_DAILY_HOURS = 8;

function normalizeText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const BDI_LABEL_KEYS = [
  { key: 'air', tokens: ['adicional de imposto de renda', 'adicional imposto de renda', 'adicional ir'] },
  { key: 'ir', tokens: ['imposto de renda'] },
  { key: 'csll', tokens: ['contribuicao social', 'csll', 'contribuic'] },
  { key: 'adm', tokens: ['taxa de administracao', 'administrac'] },
  { key: 'risco', tokens: ['risco'] },
  { key: 'fin', tokens: ['custo financeiro', 'financeiro'] },
  { key: 'cofins', tokens: ['cofins'] },
  { key: 'pis', tokens: ['pis'] },
  { key: 'iss', tokens: ['iss'] },
  { key: 'icms', tokens: ['icms'] },
  { key: 'ipi', tokens: ['ipi'] },
  { key: 'lucro', tokens: ['lucro'] },
];

function inferBdiKey(label = '') {
  const normalized = normalizeText(label);
  if (!normalized) return '';
  for (const match of BDI_LABEL_KEYS) {
    if (match.tokens.some(token => normalized.includes(token))) {
      return match.key;
    }
  }
  return '';
}

function normalizeBdiItems(items = []) {
  return (items || []).map((item) => {
    const rawKey = item?.key ? normalizeText(item.key) : '';
    const rawLabel = item?.label ? normalizeText(item.label) : '';
    const resolvedKey = rawKey || (rawLabel ? inferBdiKey(rawLabel) : '');
    return {
      key: resolvedKey,
      label: rawLabel,
      value: Number(item?.value) || 0,
    };
  });
}

function sumBdi(items, { keys = [], labels = [] }) {
  if (!items.length) return 0;
  const keySet = new Set(keys.map(normalizeText));
  const labelSet = labels.map(normalizeText);
  return items.reduce((sum, item) => {
    const hasKey = Boolean(item.key);
    const keyMatch = hasKey && keySet.has(item.key);
    if (hasKey) return keyMatch ? sum + item.value : sum;
    const labelMatch = labelSet.some(label => item.label.includes(label));
    return labelMatch ? sum + item.value : sum;
  }, 0);
}

export function calculateBdiTaxRate(items = []) {
  const normalized = normalizeBdiItems(items);
  const cofins = sumBdi(normalized, { keys: ['cofins'], labels: ['cofins'] });
  const pis = sumBdi(normalized, { keys: ['pis'], labels: ['pis'] });
  const iss = sumBdi(normalized, { keys: ['iss'], labels: ['iss'] });
  return (cofins + pis + iss) / 100;
}

export function calculateBdiPercentage(items = []) {
  const normalized = normalizeBdiItems(items);
  const lucro = sumBdi(normalized, { keys: ['lucro'], labels: ['lucro'] });
  const impostoRenda = sumBdi(normalized, {
    keys: ['ir', 'air'],
    labels: ['imposto de renda', 'adicional de imposto de renda']
  });
  const csll = sumBdi(normalized, { keys: ['csll'], labels: ['contribuicao social', 'csll'] });
  const taxaAdministracao = sumBdi(normalized, { keys: ['adm'], labels: ['taxa de administracao'] });
  const risco = sumBdi(normalized, { keys: ['risco'], labels: ['risco'] });
  const custoFinanceiro = sumBdi(normalized, { keys: ['fin'], labels: ['custo financeiro'] });
  const cofins = sumBdi(normalized, { keys: ['cofins'], labels: ['cofins'] });
  const pis = sumBdi(normalized, { keys: ['pis'], labels: ['pis'] });
  const iss = sumBdi(normalized, { keys: ['iss'], labels: ['iss'] });

  const lucroRate = lucro / 100;
  const impostoRendaRate = impostoRenda / 100;
  const csllRate = csll / 100;
  const admRate = taxaAdministracao / 100;
  const riscoRate = risco / 100;
  const finRate = custoFinanceiro / 100;
  const cofinsRate = cofins / 100;
  const pisRate = pis / 100;
  const issRate = iss / 100;

  const lucroDen = 1 - impostoRendaRate - csllRate;
  const lucroFactor = lucroDen > 0 ? (1 + (lucroRate / lucroDen)) : 1;
  const overheadFactor = 1 + admRate + riscoRate + finRate;
  const taxDen = 1 - cofinsRate - pisRate - issRate;
  if (taxDen <= 0) return 0;
  const bdiRate = (lucroFactor * overheadFactor) / taxDen - 1;
  return bdiRate * 100;
}

function isInternFunction(funcName = '') {
  const normalized = normalizeText(funcName);
  return normalized.includes('estagiario');
}

function isOtherCostRecoverable(row = {}) {
  const block = ['beneficio', 'seguro', 'saude', 'clt', 'folha', 'encargo'];
  const keywords = [
    'equip', 'aluguel', 'locacao', 'deprec',
    'epi', 'material', 'auxiliar', 'servic', 'combust', 'veiculo',
    'desloc', 'transp', 'hosped', 'passag', 'hotel', 'viagem'
  ];
  const haystack = normalizeText(`${row.category || ''} ${row.itemName || row.item || ''}`);
  if (block.some(k => haystack.includes(k))) return false;
  return keywords.some(k => haystack.includes(k));
}

function isGeneralLogItemRecoverable(item = {}) {
  if (item.type === 'lodging') return true;
  if (['vehicle', 'plane', 'bus', 'uber'].includes(item.type)) return true;
  if (item.type === 'other') {
    const haystack = normalizeText(item.label || '');
    return ['hosped', 'passag', 'desloc', 'viagem', 'combust', 'veiculo', 'aluguel', 'locacao'].some(k => haystack.includes(k));
  }
  return false;
}

export function getAdditionalSettings(version) {
  const selected = version?.grid?.additional;
  const config = ADDITIONAL_CONFIG[selected] || ADDITIONAL_CONFIG.none;
  return { ...config };
}

export function parseTypeHours(str) {
  const m = String(str || '').match(/^(DU|SAB|DOM\/FER)(\d{1,2})$/i);
  if (!m) return { type: 'DU', hours: 9 };
  return { type: m[1].toUpperCase(), hours: Number(m[2]) };
}

/** Helper: custo com regra de hora extra por bloco de horas de UM colaborador. */
export function costWithOvertime(workerHours, type, shift, rate) {
  const baseMult = BASE_MULT[type]?.[shift] ?? 1.0;
  const otMult = OT_MULT[type] ?? baseMult;
  const baseH = Math.min(workerHours, 8);
  const extraH = Math.max(workerHours - 8, 0);
  const baseCost = baseH * rate * baseMult;
  const extraCost = extraH * rate * otMult;
  return baseCost + extraCost;
}

/**
 * Recebe o estado completo da aplicação e retorna todos os valores calculados.
 * @param {object} state - O estado completo da aplicação.
 * @returns {object} Um objeto com todos os valores derivados.
 */
export function runCalculations(state) {
  // --- 1. Calculo de Mao de Obra ---
  const laborBreakdown = [];
  let laborTotal = 0;
  let laborPjTotal = 0;
  let laborCltTotal = 0;

  const version = state.versions[state.selectedVersionIndex];
  const laborChargesItems = normalizeLaborChargesItems(
    version?.costs?.laborChargesItems,
    { legacyTotalPercent: version?.costs?.laborChargesPct }
  );
  const laborChargesPct = calculateLaborChargesTotal(laborChargesItems);
  const laborChargesRate = Number.isFinite(laborChargesPct) && laborChargesPct > 0
    ? (laborChargesPct / 100)
    : DEFAULT_CHARGES_PERCENTAGE;
  const additionalSettings = getAdditionalSettings(version);
  const extrasVisibility = version.grid?.extrasVisibility || {};
  const includeIntegracao = extrasVisibility.integracao !== false;
  const includeMobilizacao = extrasVisibility.mobilizacao !== false;
  const includeDesmobilizacao = extrasVisibility.desmobilizacao !== false;
  const functionNames = Object.keys(version.grid?.rows || {});
  for (const funcName of functionNames) {
    const rowData = version.grid.rows[funcName];
    const roleName = rowData.role || funcName;
    const label = rowData.label || funcName;
    const rateData = version.costs?.rates?.[roleName] || {}; // Ex: { month: 10210.8 }
    const monthlySalary = Number(rateData.month || rateData.MONTH); // Handle both cases for robustness
    const cltRate = monthlySalary / additionalSettings.hoursPerMonth;
    const isPj = (rowData.regime || '').toUpperCase() === 'PJ';
    const isIntern = isInternFunction(roleName);
    const hourRate = isPj ? (cltRate * 2) : cltRate;

    let roleHours = 0;
    let roleCost = 0;
    const costDetails = [];

    // Horas da grade (considerando multiplicadores)
    for (const col of version.grid.columns) {
      const { type, hours: hoursPerWorker } = parseTypeHours(col.typeHours); // Ex: 'DU', 9

      // Célula Dia
      const dayQty = Number(rowData.data[`${col.id}_D`]) || 0;
      if (dayQty > 0) {
        roleHours += dayQty * hoursPerWorker;
        const cost = dayQty * costWithOvertime(hoursPerWorker, type, 'D', hourRate);
        roleCost += cost;
        costDetails.push({
          label: `${type} ${'D'} (x${dayQty})`,
          hours: dayQty * hoursPerWorker,
          cost: cost,
          details: `(${dayQty} colab. × ${hoursPerWorker}h)`
        });
      }

      // Célula Noite
      const nightQty = Number(rowData.data[`${col.id}_N`]) || 0;
      if (nightQty > 0) {
        roleHours += nightQty * hoursPerWorker;
        const cost = nightQty * costWithOvertime(hoursPerWorker, type, 'N', hourRate);
        roleCost += cost;
        costDetails.push({
          label: `${type} ${'N'} (x${nightQty})`,
          hours: nightQty * hoursPerWorker,
          cost: cost,
          details: `(${nightQty} colab. × ${hoursPerWorker}h)`
        });
      }
    }

    const extrasMap = [
      { key: 'integracao', label: 'Integracao', enabled: includeIntegracao },
      { key: 'mobilizacao', label: 'Mobilizacao', enabled: includeMobilizacao },
      { key: 'desmobilizacao', label: 'Desmobilizacao', enabled: includeDesmobilizacao },
    ];
    for (const extra of extrasMap) {
      if (!extra.enabled) continue;
      const qty = Number(rowData.extras?.[extra.key]) || 0;
      if (qty <= 0) continue;
      const hours = qty * EXTRA_DAILY_HOURS;
      const cost = qty * costWithOvertime(EXTRA_DAILY_HOURS, 'DU', 'D', hourRate);
      roleHours += hours;
      roleCost += cost;
      costDetails.push({
        label: `${extra.label} (x${qty})`,
        hours: hours,
        cost: cost,
        details: `(${qty} diaria(s) - ${EXTRA_DAILY_HOURS}h)`
      });
    }

    const baseRoleCost = roleCost;
    const adjustedRoleCost = baseRoleCost * additionalSettings.laborMultiplier;
    const multiplierExtraCost = adjustedRoleCost - baseRoleCost;
    if (additionalSettings.laborMultiplier !== 1) {
      costDetails.push({
        label: `Adicional (${additionalSettings.label})`,
        hours: 0,
        cost: multiplierExtraCost,
        details: `Multiplicador ${additionalSettings.laborMultiplier.toFixed(2)} aplicado sobre o custo base.`
      });
    }

    roleCost = adjustedRoleCost;
    const chargesPercentage = (isPj || isIntern) ? 0 : laborChargesRate;
    const roleCharges = roleCost * chargesPercentage;
    const roleTotal = roleCost + roleCharges;

    laborBreakdown.push({
      func: label,
      regime: rowData.regime || 'CLT',
      monthlySalary: monthlySalary, // Novo
      rate: hourRate,
      hours: roleHours,
      cost: roleCost,
      baseCost: baseRoleCost,
      multiplierExtraCost,
      charges: roleCharges,
      total: roleTotal,
      effectiveMultiplier: (roleHours > 0 && hourRate > 0) ? (roleCost / (roleHours * hourRate)) : 1, // Novo
      costDetails: costDetails, // Novo
      baseHoursPerMonth: additionalSettings.hoursPerMonth,
      laborMultiplier: additionalSettings.laborMultiplier,
      additional: additionalSettings.key,
      additionalLabel: additionalSettings.label,
      isPj,
      isIntern,
    });
    laborTotal += roleTotal;
    if (isPj) {
      laborPjTotal += roleTotal;
    } else {
      laborCltTotal += roleTotal;
    }
  }

  // --- 2. Calculo de Logistica ---
  const logisticsBreakdown = [];
  let logisticsTotal = 0;
  const logFunctionNames = Object.keys(version.costs?.rowLog || {});
  for (const funcName of logFunctionNames) {
    const logData = version.costs.rowLog[funcName];
    if (!logData) continue;
    const workers = Number(version.grid?.rows?.[funcName]?.workers) || 0;
    const days = Number(version.grid?.rows?.[funcName]?.days) || 0;
    const rowLabel = version.grid?.rows?.[funcName]?.label || funcName;

    // Veículo
    const vehRent = (logData.veh?.days || 0) * (logData.veh?.daily || 0);
    const vehFuel = (() => {
      const km = (logData.veh?.kmPerDay || 0) * (logData.veh?.days || 0);
      const cons = logData.veh?.consumption || 0;
      const fp = logData.veh?.fuelPrice || 0;
      return km > 0 && cons > 0 && fp > 0 ? (km / cons) * fp : 0;
    })();
    const vSub = vehRent + vehFuel;

    // Translado
    const tPlane = logData.trans?.plane?.enabled ? (logData.trans.plane.go || 0) + (logData.trans.plane.back || 0) : 0;
    const tBus = logData.trans?.bus?.enabled ? (logData.trans.bus.go || 0) + (logData.trans.bus.back || 0) : 0;
    const tUber = logData.trans?.uber?.enabled ? (logData.trans.uber.go || 0) + (logData.trans.uber.back || 0) : 0;
    const tCar = logData.trans?.car?.enabled ? (() => {
      const dist = (logData.trans.car.kmGo || 0) + (logData.trans.car.kmBack || 0);
      const rent = (logData.trans.car.days || 0) * (logData.trans.car.daily || 0);
      const cons = logData.trans.car.consumption || 0;
      const fp = logData.trans.car.fuelPrice || 0;
      const fuel = dist > 0 && cons > 0 && fp > 0 ? (dist / cons) * fp : 0;
      return rent + fuel;
    })() : 0;
    const transSubBase = tPlane + tBus + tCar + tUber;

    // Hospedagem e Alimentação
    const lSubBase = (logData.lod?.days || 0) * (logData.lod?.daily || 0);
    const fSubBase = (logData.food?.days || 0) * (logData.food?.daily || 0);

    const transSub = transSubBase * workers;
    const lSub = lSubBase * workers;
    const fSub = fSubBase * workers;
    const indivBase =
      (logData.indiv?.epiValue || 0) +
      (logData.indiv?.life || 0) +
      (logData.indiv?.health || 0) +
      (logData.indiv?.laundry || 0);
    const indivSub = indivBase * workers * days;

    const subTotal = vSub + transSub + lSub + fSub + indivSub;
    logisticsTotal += subTotal;

    logisticsBreakdown.push({ func: rowLabel, vSub, transSub, lSub, fSub, indivSub, sub: subTotal });
  }

  // --- 2.5. Calculo de Logistica Geral ---
  const generalLogisticsItems = version.costs?.generalLog?.items || [];
  const generalLogisticsBreakdown = [...generalLogisticsItems]; // Cria uma cópia para o breakdown
  const generalLogisticsTotal = generalLogisticsItems.reduce((total, item) => {
    return total + (Number(item.subtotal) || 0);
  }, 0);

  // --- 3. Calculo de Outros Custos ---
  const otherCostsTotals = (version.costs?.otherCosts || []).reduce((acc, row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.unitPrice) || 0);
    const costType = row.costType === 'ter' ? 'ter' : 'isq';
    acc.total += subtotal;
    acc[costType] += subtotal;
    if (isOtherCostRecoverable(row)) {
      if (costType === 'ter') acc.pisTer += subtotal;
      else acc.pisIsq += subtotal;
    }
    return acc;
  }, {
    total: 0,
    isq: 0,
    ter: 0,
    pisIsq: 0,
    pisTer: 0,
  });
  const rateioTotal = (version.costs?.rateio || []).reduce((total, row) => total + (Number(row.value) || 0), 0);
  const otherCostsTotal = otherCostsTotals.total + rateioTotal;

  // --- 4. Consolidacao e Calculo de Venda ---
  const grandTotal = laborTotal + logisticsTotal + generalLogisticsTotal + otherCostsTotal;

  // Valores para o card de Custo de Venda
  const directCostGross = laborCltTotal + otherCostsTotals.isq + rateioTotal;
  const indirectCostGross = logisticsTotal + generalLogisticsTotal + laborPjTotal + otherCostsTotals.ter;

  const bdiIsqItems = version.costs?.bdi?.isq || [];
  const bdiTerItems = version.costs?.bdi?.ter || [];
  const bdiIsqPercentage = calculateBdiPercentage(bdiIsqItems);
  const bdiTerPercentage = calculateBdiPercentage(bdiTerItems);

  // Base elegivel para recuperacao de PIS/COFINS
  const logisticsPisBase = logisticsBreakdown.reduce((sum, item) => {
    const eligible = (Number(item.vSub) || 0) + (Number(item.transSub) || 0) + (Number(item.lSub) || 0);
    return sum + eligible;
  }, 0);

  const generalLogisticsPisBase = generalLogisticsBreakdown.reduce((sum, item) => {
    if (!item) return sum;
    return sum + (isGeneralLogItemRecoverable(item) ? (Number(item.subtotal) || 0) : 0);
  }, 0);

  const otherCostsPisBaseIsq = otherCostsTotals.pisIsq;
  const otherCostsPisBaseTer = otherCostsTotals.pisTer;
  const rateioPisBase = (version.costs?.rateio || []).reduce((total, row) => {
    const subtotal = Number(row.value) || 0;
    return total + (isOtherCostRecoverable({ itemName: row.description }) ? subtotal : 0);
  }, 0);

  const pisTax = (version.costs?.pis_tax ?? 9.5);
  const pisRate = pisTax / 100;
  const pisDirectBase = otherCostsPisBaseIsq + rateioPisBase;
  const pisIndirectBase = logisticsPisBase + generalLogisticsPisBase + laborPjTotal + otherCostsPisBaseTer;
  const pisRecDirect = pisDirectBase * pisRate;
  const pisRecIndirect = pisIndirectBase * pisRate;
  const pisRec = pisRecDirect + pisRecIndirect;

  const directCost = Math.max(0, directCostGross - pisRecDirect);
  const indirectCost = Math.max(0, indirectCostGross - pisRecIndirect);
  const portalTax = (version.costs?.portal_tax || 0);
  const bdiIsqValue = directCost * (bdiIsqPercentage / 100);
  const bdiTerValue = indirectCost * (bdiTerPercentage / 100);
  const portalBase = directCost + indirectCost + bdiIsqValue + bdiTerValue;
  const portalCost = portalBase * (portalTax / 100);

  const saleTotal = directCost + indirectCost + bdiIsqValue + bdiTerValue + portalCost;
  const pricingConfig = version.pricing || {};
  const pricingMode = pricingConfig.mode === 'daily' ? 'daily' : 'fixed';
  const rawDailyCount = Number(pricingConfig.dailyCount);
  const pricingDays = pricingMode === 'daily'
    ? Math.max(1, Number.isFinite(rawDailyCount) ? rawDailyCount : 1)
    : 1;
  const pricingTotal = pricingMode === 'daily' ? saleTotal * pricingDays : saleTotal;

  // --- 6. Cálculo de Margem ---
  const taxRate = bdiIsqItems.length
    ? calculateBdiTaxRate(bdiIsqItems)
    : calculateBdiTaxRate(bdiTerItems);
  const netRevenue = saleTotal * (1 - taxRate);
  const margin = netRevenue > 0 ? (netRevenue - directCost - indirectCost) / netRevenue : 0;
  const marginPct = margin; // Mantemos como fração para consistência, a view formata para %

  // --- 5. Retorno dos Dados Derivados ---
  return {
    // Totais principais
    laborTotal,
    logisticsTotal,
    generalLogisticsTotal,
    otherCostsTotal,
    grandTotal,

    // Detalhamentos para as Views
    laborBreakdown,
    logisticsBreakdown,
    generalLogisticsBreakdown,

    // Valores para o card de Custo de Venda
    directCost,
    indirectCost,
    directCostGross,
    indirectCostGross,
    bdiIsqPercentage,
    bdiIsqValue,
    bdiTerPercentage,
    bdiTerValue,
    saleTotal,
    pricingMode,
    pricingDays,
    pricingTotal,
    pisTax,
    pisRec,
    pisBase: pisDirectBase + pisIndirectBase,
    pisBreakdown: {
      laborPj: laborPjTotal,
      otherCosts: otherCostsPisBaseIsq + otherCostsPisBaseTer + rateioPisBase,
      logistics: logisticsPisBase,
      generalLogistics: generalLogisticsPisBase,
      directBase: pisDirectBase,
      indirectBase: pisIndirectBase,
      creditDirect: pisRecDirect,
      creditIndirect: pisRecIndirect,
    },
    portalTax,
    portalCost,
    additionalInfo: additionalSettings,
    laborChargesPct: laborChargesRate * 100,
    laborChargesItems,

    // Margem
    netRevenue,
    marginPct,
    TARGET_MARGIN, // Incluimos a margem alvo para a view usar
  };
}
