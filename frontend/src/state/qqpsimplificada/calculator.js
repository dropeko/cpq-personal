const TAX_1425 = 0.1425; // Imposto de 14,25% (mesmo critério do histogram)

function toNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function runCalculations(currentState) {
  const versions = currentState?.versions || [];
  const idx = currentState?.selectedVersionIndex || 0;
  const version = versions[idx] || {};

  const rows = Array.isArray(version?.rows) ? version.rows : [];
  const derivedRows = rows.map((row) => {
    const baseSalary = toNumber(row?.labor?.baseSalary);
    const chargesPct = toNumber(row?.labor?.chargesPct ?? 69);
    const hourly = baseSalary / 191;
    const daily = hourly * 8;
    const chargesValue = (chargesPct / 100) * daily;
    const laborTotal = daily + chargesValue;

    const lodging = toNumber(row?.logistics?.lodging);
    const vehicleRental = toNumber(row?.logistics?.vehicleRental);
    const fuel = toNumber(row?.logistics?.fuel);
    const transfer = toNumber(row?.logistics?.transfer);
    const food = toNumber(row?.logistics?.food);
    const logisticsTotal = lodging + vehicleRental + fuel + transfer + food;

    const consumables = toNumber(row?.supplies?.consumables);
    const lifeInsurance = toNumber(row?.supplies?.lifeInsurance ?? 1);
    const epi = toNumber(row?.supplies?.epi ?? 15);
    const aso = toNumber(row?.supplies?.aso ?? 3.56);
    const healthPlan = toNumber(row?.supplies?.healthPlan ?? 19);
    const suppliesTotal = consumables + lifeInsurance + epi + aso + healthPlan;

    const directIsq = laborTotal + suppliesTotal;
    const directThird = logisticsTotal;

    const bdiIsqPct = toNumber(row?.bdi?.isqPct ?? 59);
    const bdiThirdPct = toNumber(row?.bdi?.thirdPct ?? 40);
    const bdiIsqCost = directIsq * (bdiIsqPct / 100);
    const bdiThirdCost = directThird * (bdiThirdPct / 100);
    const costIsq = directIsq + bdiIsqCost;
    const costThird = directThird + bdiThirdCost;
    const finalPrice = directIsq + bdiIsqCost + directThird + bdiThirdCost;
    const marginValue = finalPrice - (directIsq + directThird);
    const netRevenue = finalPrice * (1 - TAX_1425);
    const marginPct = netRevenue > 0 ? (netRevenue - directIsq - directThird) / netRevenue : 0;

    return {
      labor: { hourly, daily, chargesValue, total: laborTotal },
      logistics: { fuel, total: logisticsTotal },
      supplies: { total: suppliesTotal },
      costs: {
        directIsq,
        directThird,
        bdiIsqCost,
        bdiThirdCost,
        costIsq,
        costThird,
        finalPrice,
        marginValue,
        marginPct,
      },
    };
  });

  const totals = derivedRows.reduce((acc, row) => {
    acc.finalPrice += row.costs.finalPrice || 0;
    acc.marginValue += row.costs.marginValue || 0;
    acc.directIsq += row.costs.directIsq || 0;
    acc.directThird += row.costs.directThird || 0;
    acc.bdiIsqCost += row.costs.bdiIsqCost || 0;
    acc.bdiThirdCost += row.costs.bdiThirdCost || 0;
    acc.costIsq += row.costs.costIsq || 0;
    acc.costThird += row.costs.costThird || 0;
    return acc;
  }, {
    finalPrice: 0,
    marginValue: 0,
    directIsq: 0,
    directThird: 0,
    bdiIsqCost: 0,
    bdiThirdCost: 0,
    costIsq: 0,
    costThird: 0,
  });

  return {
    rows: derivedRows,
    totals,
    pricingMode: 'fixed',
    pricingDays: 1,
    saleTotal: totals.finalPrice,
    pricingTotal: totals.finalPrice,
    marginPct: (() => {
      const netRevenue = totals.finalPrice * (1 - TAX_1425);
      return netRevenue > 0 ? (netRevenue - totals.directIsq - totals.directThird) / netRevenue : 0;
    })(),
  };
}
