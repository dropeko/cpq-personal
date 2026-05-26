import { calculateBdiPercentage, calculateBdiTaxRate, getAdditionalSettings, costWithOvertime } from '../histogram/calculator.js';
import { buildRoleLabelMap } from '../../utils/roleLabels.js';
import {
  calculateLaborChargesTotal,
  normalizeLaborChargesItems,
} from '../../utils/laborCharges.js';

const DEFAULT_CHARGES_PERCENTAGE = 0.69;
const TARGET_MARGIN = 0.28;

function normalizeText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isOfficePlace(place) {
  const normalized = normalizeText(place);
  return ['escritorio', 'office', 'interno', 'interna'].includes(normalized);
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

/** Valor/h derivado do salario mensal:
 *  CLT = month / hoursPerMonth
 *  PJ  = 2 * (month / hoursPerMonth)
 */
export function getRate(rates, role, regime, hoursPerMonth = 191) {
  const r = rates?.[role];
  if (!r) return 0;
  const month = Number(r.MONTH ?? r.month ?? 0);
  if (!month || !hoursPerMonth) return 0;
  const clt = month / hoursPerMonth;
  return regime === 'PJ' ? (clt * 2) : clt;
}

function resolveCellValue(rowId, col, cellDays, colById, visiting = new Set()) {
  if (!col || !rowId) return 0;
  if (visiting.has(col.id)) {
    return Number(cellDays[rowId]?.[col.id] || 0);
  }
  if (col.linkToColId && colById.has(col.linkToColId)) {
    visiting.add(col.id);
    const linked = colById.get(col.linkToColId);
    if (linked && linked.id !== col.id && linked.kind !== 'otherCost') {
      return resolveCellValue(rowId, linked, cellDays, colById, visiting);
    }
  }
  return Number(cellDays[rowId]?.[col.id] || 0);
}

function calcTaskDays(rowId, cols, cellDays, mode, colById) {
  const arr = cols.map(c => resolveCellValue(rowId, c, cellDays, colById));
  if (!arr.length) return 0;
  const sum = arr.reduce((a, b) => a + b, 0);
  const mx = Math.max(...arr);
  return mode === 'sum' ? sum : mx;
}

function buildPlan(baseDate, rows, cols, cellDays, mode) {
  const tasks = [];
  const rowById = new Map(rows.map(row => [row.id, row]));
  const colById = new Map(cols.map(col => [col.id, col]));
  const daysById = new Map();
  const baseStartById = new Map();
  let cursor = 0;
  rows.forEach((row) => {
    const d = calcTaskDays(row.id, cols, cellDays, mode, colById);
    daysById.set(row.id, d);
    baseStartById.set(row.id, cursor);
    const end = Math.max(cursor + d - 1, cursor);
    cursor = end + 1;
  });

  const taskById = new Map();
  const visiting = new Set();

  const resolveTask = (row) => {
    if (!row) return null;
    if (taskById.has(row.id)) return taskById.get(row.id);
    if (visiting.has(row.id)) {
      const d = daysById.get(row.id) ?? 0;
      const fallbackStart = baseStartById.get(row.id) ?? 0;
      const fallbackEnd = Math.max(fallbackStart + d - 1, fallbackStart);
      const fallback = { id: row.id, name: row.name, days: d, start: fallbackStart, end: fallbackEnd, predecessor: null };
      taskById.set(row.id, fallback);
      return fallback;
    }
    visiting.add(row.id);
    const d = daysById.get(row.id) ?? 0;
    let start = baseStartById.get(row.id) ?? 0;
    const predecessorId = String(row.predecessor || '').trim();
    if (predecessorId && predecessorId !== row.id) {
      const predRow = rowById.get(predecessorId);
      const predTask = resolveTask(predRow);
      if (predTask) start = predTask.end + 1;
    }
    const end = Math.max(start + d - 1, start);
    const task = { id: row.id, name: row.name, days: d, start, end, predecessor: predecessorId || null };
    taskById.set(row.id, task);
    visiting.delete(row.id);
    return task;
  };

  rows.forEach((row) => {
    tasks.push(resolveTask(row));
  });

  const totalDays = Math.max(tasks.reduce((max, task) => Math.max(max, (task?.end ?? 0) + 1), 1), 1);
  return { tasks, totalDays, baseDate };
}

function computeLogSubtotals(gl, workers = 1, days = 0) {
  const vehRent = (gl?.veh?.days || 0) * (gl?.veh?.daily || 0);
  const vehFuel = (() => {
    const km = (gl?.veh?.kmPerDay || 0) * (gl?.veh?.days || 0);
    const cons = gl?.veh?.consumption || 0;
    const fp = gl?.veh?.fuelPrice || 0;
    return km > 0 && cons > 0 && fp > 0 ? (km / cons) * fp : 0;
  })();

  const tPlane = gl?.trans?.plane?.enabled ? (gl.trans.plane.go || 0) + (gl.trans.plane.back || 0) : 0;
  const tBus = gl?.trans?.bus?.enabled ? (gl.trans.bus.go || 0) + (gl.trans.bus.back || 0) : 0;
  const tUber = gl?.trans?.uber?.enabled ? (gl.trans.uber.go || 0) + (gl.trans.uber.back || 0) : 0;
  const tCar = gl?.trans?.car?.enabled ? (() => {
    const dist = (gl.trans.car.kmGo || 0) + (gl.trans.car.kmBack || 0);
    const rent = (gl.trans.car.days || 0) * (gl.trans.car.daily || 0);
    const cons = gl?.trans?.car?.consumption || 0;
    const fp = gl?.trans?.car?.fuelPrice || 0;
    const fuel = dist > 0 && cons > 0 && fp > 0 ? (dist / cons) * fp : 0;
    return rent + fuel;
  })() : 0;

  const lSubBase = (gl?.lod?.days || 0) * (gl?.lod?.daily || 0);
  const fSubBase = (gl?.food?.days || 0) * (gl?.food?.daily || 0);

  const vSub = vehRent + vehFuel;
  const transSub = (tPlane + tBus + tCar + tUber) * workers;
  const lSub = lSubBase * workers;
  const fSub = fSubBase * workers;
  const indivBase =
    (gl?.indiv?.epiValue || 0) +
    (gl?.indiv?.life || 0) +
    (gl?.indiv?.health || 0) +
    (gl?.indiv?.laundry || 0);
  const indivSub = indivBase * workers * (Number(days) || 0);

  return { vSub, transSub, lSub, fSub, indivSub, sub: vSub + transSub + lSub + fSub + indivSub };
}

function resolveLogDays(seedDays, daysInfo) {
  const seedNum = Number(seedDays);
  if (!Number.isFinite(seedNum)) return 0;
  if (Number.isFinite(daysInfo?.daysAll) && seedNum === daysInfo.daysAll) return daysInfo.days;
  return seedNum;
}

function calcColDays(rows, cellDays, colId, colById) {
  let days = 0;
  let daysAll = 0;
  rows.forEach((row) => {
    const col = colById.get(colId);
    const value = resolveCellValue(row?.id, col, cellDays, colById);
    if (!value) return;
    daysAll += value;
    if (!isOfficePlace(row?.place)) days += value;
  });
  return { days, daysAll };
}

export function runCalculations(state) {
  const version = state.versions[state.selectedVersionIndex];
  const grid = version.grid || {};
  const costs = version.costs || {};
  const pricing = version.pricing || {};

  const cols = Array.isArray(grid.cols) ? grid.cols : [];
  const laborCols = cols.filter(col => col?.kind !== 'otherCost');
  const rows = Array.isArray(grid.rows) ? grid.rows : [];
  const cellDays = grid.cellDays || {};
  const colById = new Map(cols.map(col => [col.id, col]));
  const rates = costs.rates || {};
  const hoursPerDay = Number(grid.hoursPerDay) || 8;
  const laborChargesItems = normalizeLaborChargesItems(
    version?.costs?.laborChargesItems,
    { legacyTotalPercent: version?.costs?.laborChargesPct }
  );
  const laborChargesPct = calculateLaborChargesTotal(laborChargesItems);
  const laborChargesRate = Number.isFinite(laborChargesPct) && laborChargesPct > 0
    ? (laborChargesPct / 100)
    : DEFAULT_CHARGES_PERCENTAGE;
  const additionalSettings = getAdditionalSettings(version);
  const roleLabels = buildRoleLabelMap(laborCols);

  // 1. Labor calculation
  const laborBreakdown = [];
  let laborTotal = 0;
  let laborPjTotal = 0;
  let laborCltTotal = 0;

  for (const col of laborCols) {
    const displayRole = roleLabels.get(col.id) || col.role;
    const daysSum = rows.reduce((sum, row) => sum + resolveCellValue(row.id, col, cellDays, colById), 0);
    const hours = daysSum * hoursPerDay;
    const monthlySalary = Number(rates?.[col.role]?.month ?? rates?.[col.role]?.MONTH ?? 0);
    const cltRate = monthlySalary / (additionalSettings.hoursPerMonth || 191);
    const isPj = (col.regime || '').toUpperCase() === 'PJ';
    const isIntern = isInternFunction(col.role);
    const hourRate = isPj ? (cltRate * 2) : cltRate;
    const dailyCost = costWithOvertime(hoursPerDay, 'DU', 'D', hourRate);
    const baseCost = daysSum * dailyCost;
    const adjustedCost = baseCost * additionalSettings.laborMultiplier;
    const multiplierExtraCost = adjustedCost - baseCost;
    const chargesPercentage = (isPj || isIntern) ? 0 : laborChargesRate;
    const charges = adjustedCost * chargesPercentage;
    const total = adjustedCost + charges;

    const costDetails = [];
    if (hours > 0) {
      const overtimeNote = hoursPerDay > 8 ? ' com hora extra' : '';
      costDetails.push({
        label: 'Dias trabalhados',
        hours,
        cost: baseCost,
        details: `(${daysSum} dia(s) - ${hoursPerDay}h/dia${overtimeNote})`,
      });
    }
    if (additionalSettings.laborMultiplier !== 1) {
      costDetails.push({
        label: `Adicional (${additionalSettings.label})`,
        hours: 0,
        cost: multiplierExtraCost,
        details: `Multiplicador ${additionalSettings.laborMultiplier.toFixed(2)} aplicado.`,
      });
    }

    laborBreakdown.push({
      func: displayRole,
      regime: col.regime || 'CLT',
      monthlySalary,
      rate: hourRate,
      hours,
      cost: adjustedCost,
      baseCost,
      multiplierExtraCost,
      charges,
      total,
      effectiveMultiplier: (hours > 0 && hourRate > 0) ? (adjustedCost / (hours * hourRate)) : 1,
      costDetails,
      baseHoursPerMonth: additionalSettings.hoursPerMonth,
      laborMultiplier: additionalSettings.laborMultiplier,
      additional: additionalSettings.key,
      additionalLabel: additionalSettings.label,
      isPj,
      isIntern,
    });

    laborTotal += total;
    if (isPj) laborPjTotal += total;
    else laborCltTotal += total;
  }

  // 2. Logistics calculation
  const logisticsBreakdown = laborCols.map(col => {
    const displayRole = roleLabels.get(col.id) || col.role;
    const key = `col:${col.id}`;
    const gl = costs.rowLog?.[key] || {};
    const daysInfo = calcColDays(rows, cellDays, col.id, colById);
    const glAdjusted = {
      ...gl,
      veh: gl?.veh ? { ...gl.veh, days: resolveLogDays(gl.veh?.days, daysInfo) } : gl?.veh,
      lod: gl?.lod ? { ...gl.lod, days: resolveLogDays(gl.lod?.days, daysInfo) } : gl?.lod,
      food: gl?.food ? { ...gl.food, days: resolveLogDays(gl.food?.days, daysInfo) } : gl?.food,
    };
    const { vSub, transSub, lSub, fSub, indivSub, sub } = computeLogSubtotals(glAdjusted, 1, daysInfo?.days || 0);
    return { func: displayRole, colId: col.id, vSub, transSub, lSub, fSub, indivSub, sub };
  });
  const logisticsTotal = logisticsBreakdown.reduce((sum, item) => sum + (item.sub || 0), 0);

  // 2.5. General logistics
  const generalLogisticsItems = costs.generalLog?.items || [];
  const generalLogisticsBreakdown = [...generalLogisticsItems];
  const generalLogisticsTotal = generalLogisticsItems.reduce((total, item) => total + (Number(item.subtotal) || 0), 0);

  // 3. Other costs
  const otherCostsTotals = (costs.otherCosts || []).reduce((acc, row) => {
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
  const rateioTotal = (costs.rateio || []).reduce((total, row) => total + (Number(row.value) || 0), 0);
  const otherCostsTotal = otherCostsTotals.total + rateioTotal;

  // 4. Consolidation and sales calculation
  const grandTotal = laborTotal + logisticsTotal + generalLogisticsTotal + otherCostsTotal;

  const directCostGross = laborCltTotal + otherCostsTotals.isq + rateioTotal;
  const indirectCostGross = logisticsTotal + generalLogisticsTotal + laborPjTotal + otherCostsTotals.ter;

  const bdiIsqItems = costs.bdi?.isq || [];
  const bdiTerItems = costs.bdi?.ter || [];
  const bdiIsqPercentage = calculateBdiPercentage(bdiIsqItems);
  const bdiTerPercentage = calculateBdiPercentage(bdiTerItems);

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
  const rateioPisBase = (costs.rateio || []).reduce((total, row) => {
    const subtotal = Number(row.value) || 0;
    return total + (isOtherCostRecoverable({ itemName: row.description }) ? subtotal : 0);
  }, 0);

  const pisTax = (costs.pis_tax ?? 9.5);
  const pisRate = pisTax / 100;
  const pisDirectBase = otherCostsPisBaseIsq + rateioPisBase;
  const pisIndirectBase = logisticsPisBase + generalLogisticsPisBase + laborPjTotal + otherCostsPisBaseTer;
  const pisRecDirect = pisDirectBase * pisRate;
  const pisRecIndirect = pisIndirectBase * pisRate;
  const pisRec = pisRecDirect + pisRecIndirect;

  const directCost = Math.max(0, directCostGross - pisRecDirect);
  const indirectCost = Math.max(0, indirectCostGross - pisRecIndirect);
  const portalTax = (costs.portal_tax || 0);
  const bdiIsqValue = directCost * (bdiIsqPercentage / 100);
  const bdiTerValue = indirectCost * (bdiTerPercentage / 100);
  const portalBase = directCost + indirectCost + bdiIsqValue + bdiTerValue;
  const portalCost = portalBase * (portalTax / 100);

  const saleTotal = directCost + indirectCost + bdiIsqValue + bdiTerValue + portalCost;
  const pricingMode = pricing.mode === 'daily' ? 'daily' : 'fixed';
  const rawDailyCount = Number(pricing.dailyCount);
  const pricingDays = pricingMode === 'daily'
    ? Math.max(1, Number.isFinite(rawDailyCount) ? rawDailyCount : 1)
    : 1;
  const pricingTotal = pricingMode === 'daily' ? saleTotal * pricingDays : saleTotal;

  const taxRate = bdiIsqItems.length
    ? calculateBdiTaxRate(bdiIsqItems)
    : calculateBdiTaxRate(bdiTerItems);
  const netRevenue = saleTotal * (1 - taxRate);
  const margin = netRevenue > 0 ? (netRevenue - directCost - indirectCost) / netRevenue : 0;
  const marginPct = margin;

  const plan = buildPlan(
    grid.baseDate,
    rows,
    laborCols,
    cellDays,
    grid.durationMode || 'max'
  );

  return {
    laborTotal,
    logisticsTotal,
    generalLogisticsTotal,
    otherCostsTotal,
    grandTotal,

    laborBreakdown,
    logisticsBreakdown,
    generalLogisticsBreakdown,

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

    netRevenue,
    marginPct,
    TARGET_MARGIN,
    plan,
  };
}
