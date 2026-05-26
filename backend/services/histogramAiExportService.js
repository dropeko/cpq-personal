import { runCalculations, parseTypeHours } from '../../shared/histogram/calculator.js';

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function toFiniteNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toPercentValue(value) {
  return toFiniteNumber(value) * 100;
}

function toObject(value) {
  if (value instanceof Map) {
    return Object.fromEntries(Array.from(value.entries()).map(([key, entryValue]) => [key, entryValue]));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  return {};
}

function toEntries(value) {
  if (value instanceof Map) return Array.from(value.entries());
  return Object.entries(toObject(value));
}

function toPlainValue(value) {
  if (value instanceof Map) {
    return Object.fromEntries(Array.from(value.entries()).map(([key, entryValue]) => [key, toPlainValue(entryValue)]));
  }
  if (Array.isArray(value)) return value.map((entry) => toPlainValue(entry));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entryValue]) => [key, toPlainValue(entryValue)]));
  }
  return value;
}

function normalizeVersionForCalculations(version = {}) {
  const safeVersion = toPlainValue(version);
  return {
    ...safeVersion,
    grid: {
      ...(safeVersion?.grid || {}),
      rows: toObject(safeVersion?.grid?.rows),
      columns: Array.isArray(safeVersion?.grid?.columns) ? safeVersion.grid.columns : [],
      extrasVisibility: toObject(safeVersion?.grid?.extrasVisibility),
    },
    costs: {
      ...(safeVersion?.costs || {}),
      rates: toObject(safeVersion?.costs?.rates),
      rowLog: toObject(safeVersion?.costs?.rowLog),
      generalLog: {
        ...(safeVersion?.costs?.generalLog || {}),
        items: Array.isArray(safeVersion?.costs?.generalLog?.items) ? safeVersion.costs.generalLog.items : [],
      },
      otherCosts: Array.isArray(safeVersion?.costs?.otherCosts) ? safeVersion.costs.otherCosts : [],
      rateio: Array.isArray(safeVersion?.costs?.rateio) ? safeVersion.costs.rateio : [],
      laborChargesItems: Array.isArray(safeVersion?.costs?.laborChargesItems) ? safeVersion.costs.laborChargesItems : [],
      bdi: {
        ...(safeVersion?.costs?.bdi || {}),
        isq: Array.isArray(safeVersion?.costs?.bdi?.isq) ? safeVersion.costs.bdi.isq : [],
        ter: Array.isArray(safeVersion?.costs?.bdi?.ter) ? safeVersion.costs.bdi.ter : [],
      },
    },
    pricing: {
      ...(safeVersion?.pricing || {}),
    },
  };
}

function roundExportNumbers(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value * 100) / 100;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => roundExportNumbers(entry));
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entryValue]) => [key, roundExportNumbers(entryValue)])
    );
  }
  return value;
}

function pickLatestVersion(versions = []) {
  const items = Array.isArray(versions) ? versions.filter(Boolean) : [];
  if (!items.length) return null;
  return [...items].sort((left, right) => {
    const leftTime = new Date(left?.updatedAt || left?.createdAt || 0).getTime();
    const rightTime = new Date(right?.updatedAt || right?.createdAt || 0).getTime();
    return rightTime - leftTime;
  })[0] || null;
}

function compactArray(values) {
  return values.filter((value) => value !== null && value !== undefined);
}

function mapBdiLabelToKey(label = '') {
  const normalized = normalizeText(label);
  if (!normalized) return '';
  if (normalized.includes('taxa de administracao')) return 'taxaAdministracao';
  if (normalized.includes('risco')) return 'risco';
  if (normalized.includes('custo financeiro')) return 'custoFinanceiro';
  if (normalized.includes('cofins')) return 'cofins';
  if (normalized.includes('pis')) return 'pis';
  if (normalized.includes('iss')) return 'iss';
  if (normalized.includes('icms')) return 'icms';
  if (normalized.includes('ipi')) return 'ipi';
  if (normalized.includes('lucro')) return 'lucro';
  if (normalized.includes('adicional de imposto de renda')) return 'adicionalImpostoRenda';
  if (normalized.includes('imposto de renda')) return 'impostoRenda';
  if (normalized.includes('contribuicao social')) return 'csll';
  return '';
}

function buildCompactBdi(items = []) {
  return (Array.isArray(items) ? items : []).reduce((acc, item) => {
    const key = mapBdiLabelToKey(item?.label);
    if (!key) return acc;
    acc[key] = toFiniteNumber(item?.value);
    return acc;
  }, {});
}

function aggregateJourneys(rowData = {}, columns = []) {
  const columnMap = new Map((Array.isArray(columns) ? columns : []).map((column) => [String(column?.id || ''), column]));
  const grouped = new Map();
  const rowEntries = toEntries(rowData?.data);

  rowEntries.forEach(([cellKey, rawValue]) => {
    const quantity = toFiniteNumber(rawValue);
    if (quantity <= 0) return;

    const [columnId, shift = 'D'] = String(cellKey || '').split('_');
    const column = columnMap.get(String(columnId || ''));
    const typeHours = String(column?.typeHours || '').trim();
    const { type, hours } = parseTypeHours(typeHours);
    const groupKey = `${typeHours}|${shift}`;

    if (!grouped.has(groupKey)) {
      grouped.set(groupKey, {
        tipoHora: typeHours || `${type}${hours}`,
        tipoDia: type,
        horasPorJornada: hours,
        turno: shift,
        quantidadeTotal: 0,
        horasTotal: 0,
        datas: new Set(),
      });
    }

    const current = grouped.get(groupKey);
    current.quantidadeTotal += quantity;
    current.horasTotal += quantity * hours;
    if (column?.date) current.datas.add(String(column.date));
  });

  return Array.from(grouped.values()).map((item) => ({
    tipoHora: item.tipoHora,
    tipoDia: item.tipoDia,
    horasPorJornada: item.horasPorJornada,
    turno: item.turno,
    ocorrenciasData: item.datas.size,
    quantidadeTotal: item.quantidadeTotal,
    horasTotal: item.horasTotal,
  }));
}

function buildLaborSection(version = {}, derived = {}) {
  const rows = toObject(version?.grid?.rows);
  const laborByLabel = new Map((Array.isArray(derived?.laborBreakdown) ? derived.laborBreakdown : []).map((item) => [String(item?.func || ''), item]));

  const items = Object.values(rows)
    .map((rowData) => {
      const label = String(rowData?.label || rowData?.role || '').trim();
      const derivedRow = laborByLabel.get(label);
      if (!derivedRow) return null;
      return {
        cargo: label,
        regime: String(rowData?.regime || '').trim() || 'CLT',
        local: String(rowData?.workplace || '').trim() || 'field',
        quantidadeProfissionais: toFiniteNumber(rowData?.workers),
        dias: toFiniteNumber(rowData?.days),
        jornadas: aggregateJourneys(rowData, version?.grid?.columns || []),
        extras: {
          integracao: toFiniteNumber(rowData?.extras?.integracao),
          mobilizacao: toFiniteNumber(rowData?.extras?.mobilizacao),
          desmobilizacao: toFiniteNumber(rowData?.extras?.desmobilizacao),
        },
        tarifaMensalAplicada: toFiniteNumber(derivedRow?.monthlySalary),
        valorHoraAplicado: toFiniteNumber(derivedRow?.rate),
        custoSemEncargos: toFiniteNumber(derivedRow?.cost),
        encargos: toFiniteNumber(derivedRow?.charges),
        subtotal: toFiniteNumber(derivedRow?.total),
      };
    })
    .filter((item) => item && item.subtotal > 0);

  return {
    subtotal: toFiniteNumber(derived?.laborTotal),
    itens: items,
  };
}

function buildLogisticsIndividualSection(version = {}, derived = {}) {
  const rows = toObject(version?.grid?.rows);
  const rowLog = toObject(version?.costs?.rowLog);
  const derivedLogByLabel = new Map((Array.isArray(derived?.logisticsBreakdown) ? derived.logisticsBreakdown : []).map((item) => [String(item?.func || ''), item]));

  return Object.entries(rowLog)
    .map(([funcName, logData]) => {
      const rowData = rows[funcName] || {};
      const label = String(rowData?.label || funcName || '').trim();
      const derivedItem = derivedLogByLabel.get(label);
      if (!derivedItem) return null;
      const workers = Math.max(1, toFiniteNumber(rowData?.workers));

      const plane = logData?.trans?.plane?.enabled ? {
        ida: toFiniteNumber(logData.trans.plane.go),
        volta: toFiniteNumber(logData.trans.plane.back),
        subtotalBase: toFiniteNumber(logData.trans.plane.go) + toFiniteNumber(logData.trans.plane.back),
        subtotal: (toFiniteNumber(logData.trans.plane.go) + toFiniteNumber(logData.trans.plane.back)) * workers,
      } : null;

      const bus = logData?.trans?.bus?.enabled ? {
        ida: toFiniteNumber(logData.trans.bus.go),
        volta: toFiniteNumber(logData.trans.bus.back),
        subtotalBase: toFiniteNumber(logData.trans.bus.go) + toFiniteNumber(logData.trans.bus.back),
        subtotal: (toFiniteNumber(logData.trans.bus.go) + toFiniteNumber(logData.trans.bus.back)) * workers,
      } : null;

      const uber = logData?.trans?.uber?.enabled ? {
        ida: toFiniteNumber(logData.trans.uber.go),
        volta: toFiniteNumber(logData.trans.uber.back),
        subtotalBase: toFiniteNumber(logData.trans.uber.go) + toFiniteNumber(logData.trans.uber.back),
        subtotal: (toFiniteNumber(logData.trans.uber.go) + toFiniteNumber(logData.trans.uber.back)) * workers,
      } : null;

      const carSubtotalBase = logData?.trans?.car?.enabled ? (() => {
        const distance = toFiniteNumber(logData.trans.car.kmGo) + toFiniteNumber(logData.trans.car.kmBack);
        const rent = toFiniteNumber(logData.trans.car.days) * toFiniteNumber(logData.trans.car.daily);
        const consumption = toFiniteNumber(logData.trans.car.consumption);
        const fuelPrice = toFiniteNumber(logData.trans.car.fuelPrice);
        const fuel = distance > 0 && consumption > 0 && fuelPrice > 0
          ? (distance / consumption) * fuelPrice
          : 0;
        return rent + fuel;
      })() : 0;

      const car = logData?.trans?.car?.enabled ? {
        kmIda: toFiniteNumber(logData.trans.car.kmGo),
        kmVolta: toFiniteNumber(logData.trans.car.kmBack),
        dias: toFiniteNumber(logData.trans.car.days),
        diaria: toFiniteNumber(logData.trans.car.daily),
        consumoKmLitro: toFiniteNumber(logData.trans.car.consumption),
        precoCombustivel: toFiniteNumber(logData.trans.car.fuelPrice),
        subtotalBase: carSubtotalBase,
        subtotal: carSubtotalBase * workers,
      } : null;

      return {
        cargo: label,
        quantidadeProfissionais: toFiniteNumber(rowData?.workers),
        dias: toFiniteNumber(rowData?.days),
        veiculo: (derivedItem?.vSub || 0) > 0 ? {
          dias: toFiniteNumber(logData?.veh?.days),
          diaria: toFiniteNumber(logData?.veh?.daily),
          kmPorDia: toFiniteNumber(logData?.veh?.kmPerDay),
          consumoKmLitro: toFiniteNumber(logData?.veh?.consumption),
          precoCombustivel: toFiniteNumber(logData?.veh?.fuelPrice),
          subtotal: toFiniteNumber(derivedItem?.vSub),
        } : null,
        translado: compactArray([plane && { modal: 'aviao', ...plane }, bus && { modal: 'onibus', ...bus }, car && { modal: 'carro', ...car }, uber && { modal: 'uber', ...uber }]),
        hospedagem: (derivedItem?.lSub || 0) > 0 ? {
          dias: toFiniteNumber(logData?.lod?.days),
          diaria: toFiniteNumber(logData?.lod?.daily),
          subtotal: toFiniteNumber(derivedItem?.lSub),
        } : null,
        alimentacao: (derivedItem?.fSub || 0) > 0 ? {
          dias: toFiniteNumber(logData?.food?.days),
          diaria: toFiniteNumber(logData?.food?.daily),
          subtotal: toFiniteNumber(derivedItem?.fSub),
        } : null,
        individuais: (derivedItem?.indivSub || 0) > 0 ? {
          epi: toFiniteNumber(logData?.indiv?.epiValue),
          tipoEpi: String(logData?.indiv?.epiType || '').trim(),
          seguroVida: toFiniteNumber(logData?.indiv?.life),
          planoSaude: toFiniteNumber(logData?.indiv?.health),
          lavanderia: toFiniteNumber(logData?.indiv?.laundry),
          subtotal: toFiniteNumber(derivedItem?.indivSub),
        } : null,
        subtotal: toFiniteNumber(derivedItem?.sub),
      };
    })
    .filter((item) => item && item.subtotal > 0);
}

function buildGeneralLogisticsSection(version = {}) {
  return (Array.isArray(version?.costs?.generalLog?.items) ? version.costs.generalLog.items : [])
    .map((item) => ({
      tipo: String(item?.type || '').trim(),
      label: String(item?.label || '').trim(),
      subtotal: toFiniteNumber(item?.subtotal),
      meta: item?.meta && typeof item.meta === 'object' ? toPlainValue(item.meta) : undefined,
    }))
    .filter((item) => item.subtotal > 0);
}

function buildOtherCostsSection(version = {}, derived = {}) {
  const items = (Array.isArray(version?.costs?.otherCosts) ? version.costs.otherCosts : [])
    .map((item) => {
      const qty = toFiniteNumber(item?.qty);
      const unitPrice = toFiniteNumber(item?.unitPrice);
      const subtotal = qty * unitPrice;
      return {
        categoria: String(item?.category || '').trim(),
        nome: String(item?.itemName || item?.id || '').trim(),
        quantidade: qty,
        valorUnitario: unitPrice,
        subtotal,
        tipoCusto: String(item?.costType || 'isq').trim() || 'isq',
        origem: String(item?.source || '').trim() || undefined,
        kitId: String(item?.kitId || '').trim() || undefined,
      };
    })
    .filter((item) => item.subtotal > 0);

  const rateio = (Array.isArray(version?.costs?.rateio) ? version.costs.rateio : [])
    .map((item) => ({
      descricao: String(item?.description || '').trim(),
      valor: toFiniteNumber(item?.value),
    }))
    .filter((item) => item.valor > 0);

  return {
    subtotal: toFiniteNumber(derived?.otherCostsTotal),
    itens: items,
    rateio,
  };
}

function buildAlerts(histogram = {}, version = {}, sections = {}) {
  const alerts = [];
  if (!sections.maoDeObra.itens.length) alerts.push('Sem itens de mao de obra com subtotal positivo.');
  if (!sections.logistica.individual.length) alerts.push('Sem logistica individual cadastrada.');
  if (!sections.logistica.geral.length) alerts.push('Sem logistica geral cadastrada.');
  if (!sections.outrosCustos.itens.length && !sections.outrosCustos.rateio.length) alerts.push('Sem outros custos ou rateio cadastrados.');
  if (histogram?.includeInTotal === false) alerts.push('Este histograma esta marcado para nao compor o total.');
  if ((version?.pricing?.mode || 'fixed') === 'daily') {
    alerts.push(`Precificacao diaria configurada com ${Math.max(1, toFiniteNumber(version?.pricing?.dailyCount) || 1)} dia(s).`);
  }

  const missingRates = sections.maoDeObra.itens
    .filter((item) => toFiniteNumber(item.tarifaMensalAplicada) <= 0)
    .map((item) => item.cargo);
  if (missingRates.length) {
    alerts.push(`Cargos sem tarifa mensal aplicada: ${missingRates.join(', ')}.`);
  }

  return alerts;
}

function buildVersionAiSummary(version = {}) {
  const safeVersion = normalizeVersionForCalculations(version);
  let derived;

  try {
    const calculationState = {
      versions: [safeVersion],
      selectedVersionIndex: 0,
    };
    derived = runCalculations(calculationState);
  } catch (error) {
    return {
      versionId: String(version?._id || ''),
      versionUpdatedAt: version?.updatedAt || version?.createdAt || '',
      contexto: {
        dataBase: String(safeVersion?.grid?.baseDate || '').trim(),
        modoPrecificacao: String(safeVersion?.pricing?.mode || 'fixed').trim(),
        diasPrecificacao: Math.max(1, toFiniteNumber(safeVersion?.pricing?.dailyCount) || 1),
        turnoPadrao: String(safeVersion?.grid?.shiftMode || 'day').trim(),
        adicional: String(safeVersion?.grid?.additional || 'none').trim(),
        colunasAtivas: Array.isArray(safeVersion?.grid?.columns) ? safeVersion.grid.columns.length : 0,
      },
      resumoExecutivo: {
        maoDeObraSubtotal: 0,
        logisticaSubtotal: 0,
        outrosCustosSubtotal: 0,
        subtotalComposicao: 0,
        totalVendaBase: 0,
        totalVendaCalculado: 0,
        margemPercentual: 0,
      },
      maoDeObra: { subtotal: 0, itens: [] },
      logistica: {
        subtotal: 0,
        individualSubtotal: 0,
        geralSubtotal: 0,
        individual: [],
        geral: [],
      },
      outrosCustos: { subtotal: 0, itens: [], rateio: [] },
      parametrosFinanceiros: {
        tributos: {
          pisTax: toFiniteNumber(safeVersion?.costs?.pis_tax),
          portalTax: toFiniteNumber(safeVersion?.costs?.portal_tax),
        },
        bdi: {
          isq: buildCompactBdi(safeVersion?.costs?.bdi?.isq),
          ter: buildCompactBdi(safeVersion?.costs?.bdi?.ter),
          isqPercentual: 0,
          terPercentual: 0,
        },
        creditoPis: {
          total: 0,
          baseTotal: 0,
        },
      },
      exportError: String(error?.message || 'Erro ao calcular a versao para exportacao.'),
    };
  }

  const laborSection = buildLaborSection(safeVersion, derived);
  const logisticsIndividual = buildLogisticsIndividualSection(safeVersion, derived);
  const logisticsGeneral = buildGeneralLogisticsSection(safeVersion);
  const logisticsSection = {
    subtotal: toFiniteNumber(derived?.logisticsTotal) + toFiniteNumber(derived?.generalLogisticsTotal),
    individualSubtotal: toFiniteNumber(derived?.logisticsTotal),
    geralSubtotal: toFiniteNumber(derived?.generalLogisticsTotal),
    individual: logisticsIndividual,
    geral: logisticsGeneral,
  };
  const otherCostsSection = buildOtherCostsSection(safeVersion, derived);

  const sections = {
    maoDeObra: laborSection,
    logistica: logisticsSection,
    outrosCustos: otherCostsSection,
  };

  return {
    versionId: String(version?._id || ''),
    versionUpdatedAt: version?.updatedAt || version?.createdAt || '',
    contexto: {
      dataBase: String(safeVersion?.grid?.baseDate || '').trim(),
      modoPrecificacao: String(safeVersion?.pricing?.mode || 'fixed').trim(),
      diasPrecificacao: Math.max(1, toFiniteNumber(safeVersion?.pricing?.dailyCount) || 1),
      turnoPadrao: String(safeVersion?.grid?.shiftMode || 'day').trim(),
      adicional: String(safeVersion?.grid?.additional || 'none').trim(),
      colunasAtivas: Array.isArray(safeVersion?.grid?.columns) ? safeVersion.grid.columns.length : 0,
    },
    resumoExecutivo: {
      maoDeObraSubtotal: toFiniteNumber(derived?.laborTotal),
      logisticaSubtotal: logisticsSection.subtotal,
      outrosCustosSubtotal: toFiniteNumber(derived?.otherCostsTotal),
      subtotalComposicao: toFiniteNumber(derived?.grandTotal),
      totalVendaBase: toFiniteNumber(derived?.saleTotal),
      totalVendaCalculado: toFiniteNumber(derived?.pricingTotal),
      margemPercentual: toPercentValue(derived?.marginPct),
    },
    maoDeObra: laborSection,
    logistica: logisticsSection,
    outrosCustos: otherCostsSection,
    parametrosFinanceiros: {
      tributos: {
        pisTax: toFiniteNumber(safeVersion?.costs?.pis_tax),
        portalTax: toFiniteNumber(safeVersion?.costs?.portal_tax),
      },
      bdi: {
        isq: buildCompactBdi(safeVersion?.costs?.bdi?.isq),
        ter: buildCompactBdi(safeVersion?.costs?.bdi?.ter),
        isqPercentual: toFiniteNumber(derived?.bdiIsqPercentage),
        terPercentual: toFiniteNumber(derived?.bdiTerPercentage),
      },
      creditoPis: {
        total: toFiniteNumber(derived?.pisRec),
        baseTotal: toFiniteNumber(derived?.pisBase),
      },
    },
  };
}

function buildHistogramAiDocument(histogram = {}) {
  const latestVersion = pickLatestVersion(histogram?.versions);
  const currentVersion = latestVersion ? buildVersionAiSummary(latestVersion) : null;
  const alerts = buildAlerts(histogram, latestVersion || {}, currentVersion || {
    maoDeObra: { itens: [] },
    logistica: { individual: [], geral: [] },
    outrosCustos: { itens: [], rateio: [] },
  });
  if (currentVersion?.exportError) {
    alerts.unshift(`Falha ao calcular a versao atual para exportacao: ${currentVersion.exportError}`);
  }

  return {
    histogramId: String(histogram?._id || ''),
    histogramTitle: String(histogram?.title || '').trim(),
    includeInTotal: histogram?.includeInTotal !== false,
    date: String(histogram?.date || '').trim(),
    owner: histogram?.owner ? {
      _id: String(histogram.owner._id || ''),
      firstName: String(histogram.owner.firstName || '').trim(),
      lastName: String(histogram.owner.lastName || '').trim(),
    } : null,
    versionCount: Array.isArray(histogram?.versions) ? histogram.versions.length : 0,
    currentVersion: currentVersion ? {
      ...currentVersion,
      alertas: alerts,
    } : {
      alertas: ['Histograma sem versao disponivel para exportacao.'],
    },
  };
}

export function buildHistogramAiExportPayload(histograms = []) {
  const groupedByBusiness = new Map();

  (Array.isArray(histograms) ? histograms : []).forEach((histogram) => {
    const businessId = String(histogram?.business?._id || '').trim();
    const businessTitle = String(histogram?.business?.title || '').trim();
    const mapKey = businessId || '__without_business__';

    if (!groupedByBusiness.has(mapKey)) {
      groupedByBusiness.set(mapKey, {
        businessId,
        businessTitle,
        businessClient: String(histogram?.business?.client || '').trim(),
        serviceExecutionPlace: String(histogram?.business?.serviceExecutionPlace || '').trim(),
        histogramCount: 0,
        histograms: [],
      });
    }

    const group = groupedByBusiness.get(mapKey);
    group.histograms.push(buildHistogramAiDocument(histogram));
    group.histogramCount = group.histograms.length;
  });

  const payload = Array.from(groupedByBusiness.values());
  return roundExportNumbers(payload.length === 1 ? payload[0] : payload);
}
