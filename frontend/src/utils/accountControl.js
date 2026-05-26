const ACCOUNT_CATALOG = [
  { label: 'Loca\u00e7\u00e3o de Ve\u00edculos', code: '3.01.03.01.0002' },
  { label: 'Hospedagens', code: '3.01.03.03.0002' },
  { label: 'Combust\u00edveis e Lubrificantes', code: '3.01.03.06.0007' },
  { label: 'Passagens A\u00e9reas e Rodovi\u00e1rias', code: '3.01.03.03.0003' },
  { label: 'Lanches e Refei\u00e7\u00f5es', code: '3.01.03.06.0004' },
  { label: 'Taxi/Condu\u00e7\u00f5es', code: '3.01.03.06.0005' },
  { label: 'Lavanderia', code: '3.01.03.06.0038' },
  { label: 'Excesso de Bagagem', code: '3.01.03.03.0005' },
  { label: 'Loca\u00e7\u00e3o de M\u00e1quinas e Equipamentos', code: '3.01.03.01.0003' },
  { label: 'Loca\u00e7\u00e3o de Computadores ,Perif\u00e9rico e Softwares', code: '3.01.03.01.0009' },
  { label: 'Outras Loca\u00e7\u00f5es', code: '3.01.03.01.0006' },
  { label: 'Material de Consumo', code: '3.01.03.06.0003' },
  { label: 'Equipamento de Seguran\u00e7a', code: '3.01.03.06.0012' },
  { label: 'Material de Escrit\u00f3rio', code: '3.01.03.06.0001' },
  { label: 'Grafica e Copiadora', code: '3.01.03.06.0039' },
  { label: 'Uniformes', code: '3.01.03.06.0025' },
  { label: 'Material de Higiene e Limpeza', code: '3.01.03.06.0002' },
  { label: 'Exames M\u00e9dicos em Geral-PJ', code: '3.01.02.01.0003' },
  { label: 'Medicamentos / Vacinas', code: '3.01.03.06.0021' },
  { label: 'Manuten\u00e7\u00e3o de M\u00e1quinas e Equipamentos', code: '3.01.03.02.0001' },
  { label: 'Manuten\u00e7\u00e3o Ve\u00edculos', code: '3.01.03.02.0005' },
  { label: 'Manuten\u00e7\u00e3o Computadores e Perif\u00e9ricos', code: '3.01.03.02.0002' },
  { label: 'Outras Conserva\u00e7\u00e3o e Manuten\u00e7\u00e3o', code: '3.01.03.02.0004' },
  { label: 'Licen\u00e7a Programas / Softwares', code: '3.01.03.06.0043' },
  { label: 'Manuten\u00e7\u00e3o - Sistemas, Aplicativos e Software', code: '3.01.03.02.0003' },
  { label: 'INSS', code: '3.01.01.02.0001' },
  { label: 'SESI ou SESC', code: '3.01.01.02.0001' },
  { label: 'SENAI ou SENAC', code: '3.01.01.02.0001' },
  { label: 'INCRA', code: '3.01.01.02.0001' },
  { label: 'SAL\u00c1RIO EDUCA\u00c7\u00c3O', code: '3.01.01.02.0001' },
  { label: 'SEGURO ACIDENTE DO TRABALHO', code: '3.01.01.02.0001' },
  { label: 'FGTS', code: '3.01.01.02.0002' },
  { label: 'SEBRAE', code: '3.01.01.02.0001' },
  { label: 'F\u00c9RIAS', code: '3.01.01.01.0009' },
  { label: 'ADICIONAL DE F\u00c9RIAS', code: '3.01.01.01.0009' },
  { label: 'D\u00c9CIMO TERCEIRO SAL\u00c1RIO', code: '3.01.01.01.0010' },
  { label: 'FERIADOS/DIAS SANTOS', code: '3.01.01.01.0014' },
  { label: 'LICEN\u00c7A PATERNIDADE', code: '3.01.01.01.0002' },
  { label: 'AVISO PR\u00c9VIO', code: '3.01.01.01.0007' },
  { label: 'DEP\u00d3SITO RESCIS\u00c3O DE CONTRATO', code: '3.01.01.01.0007' },
  { label: 'INCID\u00caNCIAS CUMULATIVAS', code: '3.01.01.01.0013' },
  { label: 'Sal\u00e1rio', code: '3.01.01.01.0001' },
];

const ACCOUNT_CODES = {
  locVeiculos: '3.01.03.01.0002',
  hospedagem: '3.01.03.03.0002',
  combustiveis: '3.01.03.06.0007',
  passagens: '3.01.03.03.0003',
  refeicoes: '3.01.03.06.0004',
  taxi: '3.01.03.06.0005',
  lavanderia: '3.01.03.06.0038',
  bagagem: '3.01.03.03.0005',
  locMaquinas: '3.01.03.01.0003',
  locComputadores: '3.01.03.01.0009',
  outrasLocacoes: '3.01.03.01.0006',
  materialConsumo: '3.01.03.06.0003',
  equipamentoSeguranca: '3.01.03.06.0012',
  materialEscritorio: '3.01.03.06.0001',
  grafica: '3.01.03.06.0039',
  uniformes: '3.01.03.06.0025',
  higiene: '3.01.03.06.0002',
  exames: '3.01.02.01.0003',
  medicamentos: '3.01.03.06.0021',
  manutMaquinas: '3.01.03.02.0001',
  manutVeiculos: '3.01.03.02.0005',
  manutComputadores: '3.01.03.02.0002',
  manutOutros: '3.01.03.02.0004',
  licencaSoftware: '3.01.03.06.0043',
  manutSistemas: '3.01.03.02.0003',
  inss: '3.01.01.02.0001',
  fgts: '3.01.01.02.0002',
  ferias: '3.01.01.01.0009',
  decimo: '3.01.01.01.0010',
  feriados: '3.01.01.01.0014',
  licencaPaternidade: '3.01.01.01.0002',
  avisoPrevio: '3.01.01.01.0007',
  incidencias: '3.01.01.01.0013',
  salario: '3.01.01.01.0001',
};

const ACCOUNT_LABELS = new Map();
ACCOUNT_CATALOG.forEach(({ code, label }) => {
  if (!ACCOUNT_LABELS.has(code)) ACCOUNT_LABELS.set(code, []);
  ACCOUNT_LABELS.get(code).push(label);
});

const CATEGORY_ACCOUNT_MAP = new Map([
  ['CA-01-ALUGUEL DE EQUIPAMENTOS', ACCOUNT_CODES.locMaquinas],
  ['CA-02-DEPRECIACAO', ACCOUNT_CODES.locMaquinas],
  ['CA-03-LICENCAS', ACCOUNT_CODES.licencaSoftware],
  ['CA-04-RELATORIOS', ACCOUNT_CODES.grafica],
  ['CA-05-ENSAIOS', ACCOUNT_CODES.outrasLocacoes],
  ['CA-06-INSUMOS GERAIS', ACCOUNT_CODES.materialConsumo],
  ['CA-07-EPIS', ACCOUNT_CODES.equipamentoSeguranca],
  ['CA-09-ACESSORIOS', ACCOUNT_CODES.materialConsumo],
  ['CA-10-DOCUMENTOS DE SMS', ACCOUNT_CODES.grafica],
  ['OUTROS', ACCOUNT_CODES.materialConsumo],
].map(([key, value]) => [normalizeKey(key), value]));

const CHARGES_BREAKDOWN = [
  { label: 'INSS', code: ACCOUNT_CODES.inss, pct: 20 },
  { label: 'SESI ou SESC', code: ACCOUNT_CODES.inss, pct: 1.5 },
  { label: 'SENAI ou SENAC', code: ACCOUNT_CODES.inss, pct: 1 },
  { label: 'INCRA', code: ACCOUNT_CODES.inss, pct: 0.2 },
  { label: 'SALARIO EDUCACAO', code: ACCOUNT_CODES.inss, pct: 2.5 },
  { label: 'SEGURO ACIDENTE DO TRABALHO', code: ACCOUNT_CODES.inss, pct: 1 },
  { label: 'FGTS', code: ACCOUNT_CODES.fgts, pct: 8 },
  { label: 'SEBRAE', code: ACCOUNT_CODES.inss, pct: 0.6 },
  { label: 'FERIAS', code: ACCOUNT_CODES.ferias, pct: 8.33 },
  { label: 'ADICIONAL DE FERIAS', code: ACCOUNT_CODES.ferias, pct: 2.77 },
  { label: 'DECIMO TERCEIRO SALARIO', code: ACCOUNT_CODES.decimo, pct: 8.33 },
  { label: 'FERIADOS/DIAS SANTOS', code: ACCOUNT_CODES.feriados, pct: 3.58 },
  { label: 'LICENCA PATERNIDADE', code: ACCOUNT_CODES.licencaPaternidade, pct: 0.08 },
  { label: 'AVISO PREVIO', code: ACCOUNT_CODES.avisoPrevio, pct: 5.81 },
  { label: 'DEPOSITO RESCISAO DE CONTRATO', code: ACCOUNT_CODES.avisoPrevio, pct: 2.41 },
  { label: 'INCIDENCIAS CUMULATIVAS', code: ACCOUNT_CODES.incidencias, pct: 4.14 },
];

const INFER_RULES = [
  { code: ACCOUNT_CODES.licencaSoftware, tokens: ['LICENCA', 'SOFTWARE'] },
  { code: ACCOUNT_CODES.manutSistemas, tokens: ['MANUTENCAO SISTEMA', 'MANUTENCAO APLIC', 'MANUTENCAO SOFTWARE'] },
  { code: ACCOUNT_CODES.manutComputadores, tokens: ['MANUTENCAO COMPUTADOR', 'MANUTENCAO NOTEBOOK', 'MANUTENCAO PERIF'] },
  { code: ACCOUNT_CODES.manutVeiculos, tokens: ['MANUTENCAO VEIC', 'MANUTENCAO CARRO'] },
  { code: ACCOUNT_CODES.manutMaquinas, tokens: ['MANUTENCAO MAQ', 'MANUTENCAO EQUIP'] },
  { code: ACCOUNT_CODES.manutOutros, tokens: ['CONSERVACAO', 'MANUTENCAO'] },
  { code: ACCOUNT_CODES.bagagem, tokens: ['BAGAGEM'] },
  { code: ACCOUNT_CODES.lavanderia, tokens: ['LAVANDER'] },
  { code: ACCOUNT_CODES.hospedagem, tokens: ['HOSPED', 'HOTEL', 'POUSADA'] },
  { code: ACCOUNT_CODES.refeicoes, tokens: ['REFEIC', 'ALIMENT', 'LANCH', 'RESTAUR'] },
  { code: ACCOUNT_CODES.passagens, tokens: ['PASSAG', 'AEREO', 'AVIAO', 'RODOVI', 'ONIBUS', 'BUS'] },
  { code: ACCOUNT_CODES.taxi, tokens: ['TAXI', 'UBER', 'CONDUC', '99'] },
  { code: ACCOUNT_CODES.combustiveis, tokens: ['COMBUST', 'GASOLINA', 'DIESEL', 'LUBRIFIC', 'OLEO'] },
  { code: ACCOUNT_CODES.locVeiculos, tokens: ['LOCACAO VEIC', 'ALUGUEL VEIC', 'VEICULO', 'CARRO'] },
  { code: ACCOUNT_CODES.uniformes, tokens: ['UNIFORM'] },
  { code: ACCOUNT_CODES.equipamentoSeguranca, tokens: ['EPI', 'SEGURAN'] },
  { code: ACCOUNT_CODES.grafica, tokens: ['GRAFICA', 'COPI', 'IMPRESS', 'XEROX'] },
  { code: ACCOUNT_CODES.materialEscritorio, tokens: ['ESCRITOR', 'CANETA'] },
  { code: ACCOUNT_CODES.higiene, tokens: ['HIGIENE', 'LIMPEZA', 'DETERG', 'SABAO', 'PAPEL TOALHA'] },
  { code: ACCOUNT_CODES.materialConsumo, tokens: ['CONSUMO', 'INSUMO', 'MATERIAL'] },
  { code: ACCOUNT_CODES.exames, tokens: ['EXAME', 'MEDICO', 'CLINIC'] },
  { code: ACCOUNT_CODES.medicamentos, tokens: ['MEDICAMENTO', 'VACINA', 'REMEDIO'] },
];

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function addAccountValue(map, code, value) {
  const amount = Number(value) || 0;
  if (!code || amount === 0) return;
  map.set(code, (map.get(code) || 0) + amount);
}

function resolveCategoryAccount(category) {
  const key = normalizeKey(category);
  return CATEGORY_ACCOUNT_MAP.get(key) || '';
}

function inferAccountFromText(text) {
  const norm = normalizeKey(text);
  if (!norm) return '';
  for (const rule of INFER_RULES) {
    if (rule.tokens.some(token => norm.includes(token))) return rule.code;
  }
  return '';
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isOfficePlace(place) {
  const normalized = normalizeText(place);
  return ['escritorio', 'office', 'interno', 'interna'].includes(normalized);
}

function getCronogramColDays(version, colKey) {
  if (!version || !colKey || typeof colKey !== 'string' || !colKey.startsWith('col:')) return 0;
  const colId = colKey.slice(4);
  const rows = Array.isArray(version.grid?.rows) ? version.grid.rows : [];
  const cellDays = version.grid?.cellDays || {};
  let days = 0;
  rows.forEach((row) => {
    const value = Number(cellDays[row?.id]?.[colId] || 0);
    if (!value) return;
    if (!isOfficePlace(row?.place)) days += value;
  });
  return days;
}

function applyRowLogAccounts(logData, workers, totals, days = 0) {
  const w = Number(workers) || 0;
  const d = Number(days) || 0;
  const vehDays = Number(logData?.veh?.days) || 0;
  const vehDaily = Number(logData?.veh?.daily) || 0;
  const vehKm = (Number(logData?.veh?.kmPerDay) || 0) * vehDays;
  const vehCons = Number(logData?.veh?.consumption) || 0;
  const vehFuelPrice = Number(logData?.veh?.fuelPrice) || 0;
  const vehRent = vehDays * vehDaily;
  const vehFuel = (vehKm > 0 && vehCons > 0 && vehFuelPrice > 0)
    ? (vehKm / vehCons) * vehFuelPrice
    : 0;
  addAccountValue(totals, ACCOUNT_CODES.locVeiculos, vehRent);
  addAccountValue(totals, ACCOUNT_CODES.combustiveis, vehFuel);

  const planeBase = logData?.trans?.plane?.enabled
    ? (Number(logData.trans.plane.go) || 0) + (Number(logData.trans.plane.back) || 0)
    : 0;
  const busBase = logData?.trans?.bus?.enabled
    ? (Number(logData.trans.bus.go) || 0) + (Number(logData.trans.bus.back) || 0)
    : 0;
  const uberBase = logData?.trans?.uber?.enabled
    ? (Number(logData.trans.uber.go) || 0) + (Number(logData.trans.uber.back) || 0)
    : 0;

  const carEnabled = logData?.trans?.car?.enabled;
  const carDays = Number(logData?.trans?.car?.days) || 0;
  const carDaily = Number(logData?.trans?.car?.daily) || 0;
  const carKm = (Number(logData?.trans?.car?.kmGo) || 0) + (Number(logData?.trans?.car?.kmBack) || 0);
  const carCons = Number(logData?.trans?.car?.consumption) || 0;
  const carFuelPrice = Number(logData?.trans?.car?.fuelPrice) || 0;
  const carRent = carEnabled ? carDays * carDaily : 0;
  const carFuel = carEnabled && carKm > 0 && carCons > 0 && carFuelPrice > 0
    ? (carKm / carCons) * carFuelPrice
    : 0;

  if (w > 0) {
    addAccountValue(totals, ACCOUNT_CODES.passagens, (planeBase + busBase) * w);
    addAccountValue(totals, ACCOUNT_CODES.taxi, uberBase * w);
    addAccountValue(totals, ACCOUNT_CODES.locVeiculos, carRent * w);
    addAccountValue(totals, ACCOUNT_CODES.combustiveis, carFuel * w);
  } else {
    addAccountValue(totals, ACCOUNT_CODES.locVeiculos, carRent);
    addAccountValue(totals, ACCOUNT_CODES.combustiveis, carFuel);
  }

  const lod = (Number(logData?.lod?.days) || 0) * (Number(logData?.lod?.daily) || 0) * w;
  const food = (Number(logData?.food?.days) || 0) * (Number(logData?.food?.daily) || 0) * w;
  addAccountValue(totals, ACCOUNT_CODES.hospedagem, lod);
  addAccountValue(totals, ACCOUNT_CODES.refeicoes, food);

  const indiv = logData?.indiv || {};
  addAccountValue(totals, ACCOUNT_CODES.equipamentoSeguranca, (Number(indiv.epiValue) || 0) * w * d);
  addAccountValue(totals, ACCOUNT_CODES.lavanderia, (Number(indiv.laundry) || 0) * w * d);
  addAccountValue(totals, ACCOUNT_CODES.exames, (Number(indiv.health) || 0) * w * d);
  addAccountValue(totals, ACCOUNT_CODES.inss, (Number(indiv.life) || 0) * w * d);
}

export function resolveAccountLabel(code) {
  const labels = ACCOUNT_LABELS.get(code);
  if (!labels || labels.length === 0) return { label: 'Conta nao cadastrada', title: '' };
  if (labels.length === 1) return { label: labels[0], title: labels[0] };
  return { label: `${labels[0]} + outros`, title: labels.join(' / ') };
}

export function computeAccountTotalsForVersion({ type = 'histogram', version, derived }) {
  const totals = new Map();
  if (!version || !derived) return totals;

  const laborBreakdown = derived.laborBreakdown || [];
  const laborBase = laborBreakdown.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  addAccountValue(totals, ACCOUNT_CODES.salario, laborBase);

  const chargesTotal = laborBreakdown.reduce((sum, item) => sum + (Number(item.charges) || 0), 0);
  if (chargesTotal > 0) {
    const totalPct = CHARGES_BREAKDOWN.reduce((sum, item) => sum + item.pct, 0) || 1;
    CHARGES_BREAKDOWN.forEach((item) => {
      addAccountValue(totals, item.code, chargesTotal * (item.pct / totalPct));
    });
  }

  const rowLog = version.costs?.rowLog || {};
  if (type === 'histogram') {
    const rows = version.grid?.rows || {};
    Object.keys(rowLog).forEach((funcName) => {
      const workers = Number(rows?.[funcName]?.workers) || 0;
      const days = Number(rows?.[funcName]?.days) || 0;
      applyRowLogAccounts(rowLog[funcName], workers, totals, days);
    });
  } else {
    Object.keys(rowLog).forEach((key) => {
      const days = getCronogramColDays(version, key);
      applyRowLogAccounts(rowLog[key], 1, totals, days);
    });
  }

  const generalItems = version.costs?.generalLog?.items || [];
  generalItems.forEach((item) => {
    const subtotal = Number(item.subtotal) || 0;
    if (subtotal <= 0) return;

    if (item.type === 'vehicle') {
      const meta = item.meta || {};
      const count = Math.max(1, Number(meta.count) || 1);
      const days = Number(meta.days) || 0;
      const daily = Number(meta.daily) || 0;
      const kmPerDay = Number(meta.kmPerDay) || 0;
      const consumption = Number(meta.consumption) || 0;
      const fuelPrice = Number(meta.fuelPrice) || 0;
      const rent = days * daily * count;
      const km = days * kmPerDay;
      const fuel = (km > 0 && consumption > 0 && fuelPrice > 0) ? ((km / consumption) * fuelPrice * count) : 0;
      const remaining = Math.max(0, subtotal - rent - fuel);
      addAccountValue(totals, ACCOUNT_CODES.locVeiculos, rent + remaining);
      addAccountValue(totals, ACCOUNT_CODES.combustiveis, fuel);
      return;
    }

    if (item.type === 'plane' || item.type === 'bus') {
      addAccountValue(totals, ACCOUNT_CODES.passagens, subtotal);
      return;
    }

    if (item.type === 'uber') {
      addAccountValue(totals, ACCOUNT_CODES.taxi, subtotal);
      return;
    }

    if (item.type === 'lodging') {
      addAccountValue(totals, ACCOUNT_CODES.hospedagem, subtotal);
      return;
    }

    const inferred = inferAccountFromText(item.label) || ACCOUNT_CODES.materialConsumo;
    addAccountValue(totals, inferred, subtotal);
  });

  const otherCosts = version.costs?.otherCosts || [];
  otherCosts.forEach((row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.unitPrice) || 0);
    if (subtotal <= 0) return;

    if (row.kitId && Array.isArray(row.items) && row.items.length) {
      const totalWeight = row.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
      if (totalWeight > 0) {
        row.items.forEach((item) => {
          const code = resolveCategoryAccount(item.cat)
            || inferAccountFromText(item.cat || item.id)
            || ACCOUNT_CODES.materialConsumo;
          addAccountValue(totals, code, subtotal * ((Number(item.qty) || 0) / totalWeight));
        });
      } else {
        const fallbackCode = resolveCategoryAccount(row.category)
          || row.contaControle
          || ACCOUNT_CODES.materialConsumo;
        addAccountValue(totals, fallbackCode, subtotal);
      }
      return;
    }

    const labelText = `${row.itemName || ''} ${row.item || ''} ${row.itemId || ''}`;
    const code = row.contaControle
      || resolveCategoryAccount(row.category)
      || inferAccountFromText(labelText)
      || ACCOUNT_CODES.materialConsumo;
    addAccountValue(totals, code, subtotal);
  });

  const rateio = version.costs?.rateio || [];
  rateio.forEach((row) => {
    const value = Number(row.value) || 0;
    if (value === 0) return;
    const code = inferAccountFromText(row.description) || ACCOUNT_CODES.materialConsumo;
    addAccountValue(totals, code, value);
  });

  return totals;
}

export function mergeAccountTotals(target, source) {
  if (!source) return target;
  if (!target) return new Map(source);
  source.forEach((value, code) => {
    addAccountValue(target, code, value);
  });
  return target;
}

export { ACCOUNT_CATALOG };
