import { $ } from '../../utils/dom.js';

// --- 1. Seletores de DOM (privados ao módulo) ---
let elements;
let state = null;

// --- 2. Funções de Lógica e Renderização ---

/**
* Formata um número como moeda BRL.
*/
function money(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Paleta de cores para os gráficos de pizza de detalhe
const detailPieChartColors = ['#2563eb', '#0ea5e9', '#22c55e', '#16a34a', '#f59e0b', '#f97316', '#ef4444', '#a855f7', '#8b5cf6', '#14b8a6'];

const ACCOUNT_CATALOG = [
  { label: 'Locação de Veículos', code: '3.01.03.01.0002' },
  { label: 'Hospedagens', code: '3.01.03.03.0002' },
  { label: 'Combustíveis e Lubrificantes', code: '3.01.03.06.0007' },
  { label: 'Passagens Aéreas e Rodoviárias', code: '3.01.03.03.0003' },
  { label: 'Lanches e Refeições', code: '3.01.03.06.0004' },
  { label: 'Taxi/Conduções', code: '3.01.03.06.0005' },
  { label: 'Lavanderia', code: '3.01.03.06.0038' },
  { label: 'Excesso de Bagagem', code: '3.01.03.03.0005' },
  { label: 'Locação de Máquinas e Equipamentos', code: '3.01.03.01.0003' },
  { label: 'Locação de Computadores ,Periférico e Softwares', code: '3.01.03.01.0009' },
  { label: 'Outras Locações', code: '3.01.03.01.0006' },
  { label: 'Material de Consumo', code: '3.01.03.06.0003' },
  { label: 'Equipamento de Segurança', code: '3.01.03.06.0012' },
  { label: 'Material de Escritório', code: '3.01.03.06.0001' },
  { label: 'Grafica e Copiadora', code: '3.01.03.06.0039' },
  { label: 'Uniformes', code: '3.01.03.06.0025' },
  { label: 'Material de Higiene e Limpeza', code: '3.01.03.06.0002' },
  { label: 'Exames Médicos em Geral-PJ', code: '3.01.02.01.0003' },
  { label: 'Medicamentos / Vacinas', code: '3.01.03.06.0021' },
  { label: 'Manutenção de Máquinas e Equipamentos', code: '3.01.03.02.0001' },
  { label: 'Manutenção Veículos', code: '3.01.03.02.0005' },
  { label: 'Manutenção Computadores e Periféricos', code: '3.01.03.02.0002' },
  { label: 'Outras Conservação e Manutenção', code: '3.01.03.02.0004' },
  { label: 'Licença Programas / Softwares', code: '3.01.03.06.0043' },
  { label: 'Manutenção - Sistemas, Aplicativos e Software', code: '3.01.03.02.0003' },
  { label: 'INSS', code: '3.01.01.02.0001' },
  { label: 'SESI ou SESC', code: '3.01.01.02.0001' },
  { label: 'SENAI ou SENAC', code: '3.01.01.02.0001' },
  { label: 'INCRA', code: '3.01.01.02.0001' },
  { label: 'SALÁRIO EDUCAÇÃO', code: '3.01.01.02.0001' },
  { label: 'SEGURO ACIDENTE DO TRABALHO', code: '3.01.01.02.0001' },
  { label: 'FGTS', code: '3.01.01.02.0002' },
  { label: 'SEBRAE', code: '3.01.01.02.0001' },
  { label: 'FÉRIAS', code: '3.01.01.01.0009' },
  { label: 'ADICIONAL DE FÉRIAS', code: '3.01.01.01.0009' },
  { label: 'DÉCIMO TERCEIRO SALÁRIO', code: '3.01.01.01.0010' },
  { label: 'FERIADOS/DIAS SANTOS', code: '3.01.01.01.0014' },
  { label: 'LICENÇA PATERNIDADE', code: '3.01.01.01.0002' },
  { label: 'AVISO PRÉVIO', code: '3.01.01.01.0007' },
  { label: 'DEPÓSITO RESCISÃO DE CONTRATO', code: '3.01.01.01.0007' },
  { label: 'INCIDÊNCIAS CUMULATIVAS', code: '3.01.01.01.0013' },
  { label: 'Salário', code: '3.01.01.01.0001' },
];

const ACCOUNT_LABELS = new Map();
ACCOUNT_CATALOG.forEach(({ code, label }) => {
  if (!ACCOUNT_LABELS.has(code)) ACCOUNT_LABELS.set(code, []);
  ACCOUNT_LABELS.get(code).push(label);
});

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

const CATEGORY_ACCOUNT_MAP = new Map([
  ['CA-01-ALUGUEL DE EQUIPAMENTOS', ACCOUNT_CODES.locMaquinas],
  ['CA-02-DEPRECIAÇÃO', ACCOUNT_CODES.locMaquinas],
  ['CA-03-LICENÇAS', ACCOUNT_CODES.licencaSoftware],
  ['CA-04-RELATÓRIOS', ACCOUNT_CODES.grafica],
  ['CA-05-ENSAIOS', ACCOUNT_CODES.outrasLocacoes],
  ['CA-06-INSUMOS GERAIS', ACCOUNT_CODES.materialConsumo],
  ['CA-07-EPIS', ACCOUNT_CODES.equipamentoSeguranca],
  ['CA-09-ACESSÓRIOS', ACCOUNT_CODES.materialConsumo],
  ['CA-10-DOCUMENTOS DE SMS', ACCOUNT_CODES.grafica],
  ['OUTROS', ACCOUNT_CODES.materialConsumo],
].map(([key, value]) => [normalizeKey(key), value]));

const CHARGES_BREAKDOWN = [
  { label: 'INSS', code: ACCOUNT_CODES.inss, pct: 20 },
  { label: 'SESI ou SESC', code: ACCOUNT_CODES.inss, pct: 1.5 },
  { label: 'SENAI ou SENAC', code: ACCOUNT_CODES.inss, pct: 1 },
  { label: 'INCRA', code: ACCOUNT_CODES.inss, pct: 0.2 },
  { label: 'SALÁRIO EDUCAÇÃO', code: ACCOUNT_CODES.inss, pct: 2.5 },
  { label: 'SEGURO ACIDENTE DO TRABALHO', code: ACCOUNT_CODES.inss, pct: 1 },
  { label: 'FGTS', code: ACCOUNT_CODES.fgts, pct: 8 },
  { label: 'SEBRAE', code: ACCOUNT_CODES.inss, pct: 0.6 },
  { label: 'FÉRIAS', code: ACCOUNT_CODES.ferias, pct: 8.33 },
  { label: 'ADICIONAL DE FÉRIAS', code: ACCOUNT_CODES.ferias, pct: 2.77 },
  { label: 'DÉCIMO TERCEIRO SALÁRIO', code: ACCOUNT_CODES.decimo, pct: 8.33 },
  { label: 'FERIADOS/DIAS SANTOS', code: ACCOUNT_CODES.feriados, pct: 3.58 },
  { label: 'LICENÇA PATERNIDADE', code: ACCOUNT_CODES.licencaPaternidade, pct: 0.08 },
  { label: 'AVISO PRÉVIO', code: ACCOUNT_CODES.avisoPrevio, pct: 5.81 },
  { label: 'DEPÓSITO RESCISÃO DE CONTRATO', code: ACCOUNT_CODES.avisoPrevio, pct: 2.41 },
  { label: 'INCIDÊNCIAS CUMULATIVAS', code: ACCOUNT_CODES.incidencias, pct: 4.14 },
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

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveAccountLabel(code) {
  const labels = ACCOUNT_LABELS.get(code);
  if (!labels || labels.length === 0) return { label: 'Conta nao cadastrada', title: '' };
  if (labels.length === 1) return { label: labels[0], title: labels[0] };
  return { label: `${labels[0]} + outros`, title: labels.join(' / ') };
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

function addAccountValue(map, code, value) {
  const amount = Number(value) || 0;
  if (!code || amount === 0) return;
  map.set(code, (map.get(code) || 0) + amount);
}

function computeAccountTotals(currentState) {
  const totals = new Map();
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const { laborBreakdown = [] } = currentState.derived || {};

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
  const rows = version.grid?.rows || {};
  Object.keys(rowLog).forEach((funcName) => {
    const logData = rowLog[funcName] || {};
    const workers = Number(rows?.[funcName]?.workers) || 0;
    const days = Number(rows?.[funcName]?.days) || 0;

    const vehDays = Number(logData.veh?.days) || 0;
    const vehDaily = Number(logData.veh?.daily) || 0;
    const vehKm = (Number(logData.veh?.kmPerDay) || 0) * vehDays;
    const vehCons = Number(logData.veh?.consumption) || 0;
    const vehFuelPrice = Number(logData.veh?.fuelPrice) || 0;
    const vehRent = vehDays * vehDaily;
    const vehFuel = (vehKm > 0 && vehCons > 0 && vehFuelPrice > 0)
      ? (vehKm / vehCons) * vehFuelPrice
      : 0;
    addAccountValue(totals, ACCOUNT_CODES.locVeiculos, vehRent);
    addAccountValue(totals, ACCOUNT_CODES.combustiveis, vehFuel);

    const planeBase = logData.trans?.plane?.enabled
      ? (Number(logData.trans.plane.go) || 0) + (Number(logData.trans.plane.back) || 0)
      : 0;
    const busBase = logData.trans?.bus?.enabled
      ? (Number(logData.trans.bus.go) || 0) + (Number(logData.trans.bus.back) || 0)
      : 0;
    const uberBase = logData.trans?.uber?.enabled
      ? (Number(logData.trans.uber.go) || 0) + (Number(logData.trans.uber.back) || 0)
      : 0;

    const carEnabled = logData.trans?.car?.enabled;
    const carDays = Number(logData.trans?.car?.days) || 0;
    const carDaily = Number(logData.trans?.car?.daily) || 0;
    const carKm = (Number(logData.trans?.car?.kmGo) || 0) + (Number(logData.trans?.car?.kmBack) || 0);
    const carCons = Number(logData.trans?.car?.consumption) || 0;
    const carFuelPrice = Number(logData.trans?.car?.fuelPrice) || 0;
    const carRent = carEnabled ? carDays * carDaily : 0;
    const carFuel = carEnabled && carKm > 0 && carCons > 0 && carFuelPrice > 0
      ? (carKm / carCons) * carFuelPrice
      : 0;

    if (workers > 0) {
      addAccountValue(totals, ACCOUNT_CODES.passagens, (planeBase + busBase) * workers);
      addAccountValue(totals, ACCOUNT_CODES.taxi, uberBase * workers);
      addAccountValue(totals, ACCOUNT_CODES.locVeiculos, carRent * workers);
      addAccountValue(totals, ACCOUNT_CODES.combustiveis, carFuel * workers);
    }

    const lod = (Number(logData.lod?.days) || 0) * (Number(logData.lod?.daily) || 0) * workers;
    const food = (Number(logData.food?.days) || 0) * (Number(logData.food?.daily) || 0) * workers;
    addAccountValue(totals, ACCOUNT_CODES.hospedagem, lod);
    addAccountValue(totals, ACCOUNT_CODES.refeicoes, food);

    const indiv = logData.indiv || {};
    addAccountValue(totals, ACCOUNT_CODES.equipamentoSeguranca, (Number(indiv.epiValue) || 0) * workers * days);
    addAccountValue(totals, ACCOUNT_CODES.lavanderia, (Number(indiv.laundry) || 0) * workers * days);
    addAccountValue(totals, ACCOUNT_CODES.exames, (Number(indiv.health) || 0) * workers * days);
    addAccountValue(totals, ACCOUNT_CODES.inss, (Number(indiv.life) || 0) * workers * days);
  });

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

function renderAccountDistribution(currentState) {
  if (!elements.accountsBody || !elements.accountsTotal) return;

  const totals = computeAccountTotals(currentState);
  const pricingMode = currentState?.derived?.pricingMode;
  const pricingDays = Number(currentState?.derived?.pricingDays) || 1;
  const multiplier = pricingMode === 'daily' ? pricingDays : 1;
  const rows = Array.from(totals.entries())
    .map(([code, value]) => [code, value * multiplier])
    .filter(([, value]) => value > 0);

  if (!rows.length) {
    elements.accountsBody.innerHTML = '<tr><td colspan="4" class="muted">Sem dados para exibir.</td></tr>';
    elements.accountsTotal.textContent = money(0);
    return;
  }

  rows.sort((a, b) => b[1] - a[1]);
  const totalValue = rows.reduce((sum, [, value]) => sum + value, 0);
  const grandTotal = Number(currentState?.derived?.grandTotal) || totalValue;
  const baseTotal = grandTotal > 0 ? grandTotal * multiplier : totalValue;
  elements.accountsTotal.textContent = money(totalValue);

  elements.accountsBody.innerHTML = rows.map(([code, value]) => {
    const info = resolveAccountLabel(code);
    const label = escapeHtml(info.label);
    const title = escapeHtml(info.title || '');
    const pct = baseTotal > 0 ? (value / baseTotal) * 100 : 0;
    return `
      <tr>
        <td${title ? ` title="${title}"` : ''}>${label}</td>
        <td>${escapeHtml(code)}</td>
        <td style="text-align:right">R$ ${money(value)}</td>
        <td style="text-align:right">${pct.toFixed(1)}%</td>
      </tr>
    `;
  }).join('');
}


/**
 * Cria um gráfico de pizza de detalhe para uma categoria específica.
 * @param {HTMLElement} hostElement - O elemento onde o gráfico será renderizado.
 * @param {Array<{label: string, value: number}>} data - Os dados para o gráfico.
 * @param {string} title - O título do gráfico.
 */
function createDetailPieChart(hostElement, data, title) {
  if (!hostElement) return;

  const validData = data.filter(item => item && typeof item.value === 'number' && item.value > 0);
  const total = validData.reduce((sum, item) => sum + item.value, 0);

  if (total === 0) {
    hostElement.innerHTML = `<div class="ft-empty-chart">Sem dados para ${title}</div>`;
    return;
  }

  const colors = detailPieChartColors;
  const radius = 58;
  const stroke = 16;
  const center = 80;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const svgParts = validData.map((item, i) => {
    const percent = item.value / total;
    const dash = Math.max(percent * circumference, 1);
    const offset = circumference * (1 - cumulativePercent);
    cumulativePercent += percent;

    return `
      <circle r="${radius}" cx="${center}" cy="${center}" fill="transparent" stroke="${colors[i % colors.length]}" 
        stroke-width="${stroke}" stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${offset}"
        stroke-linecap="butt" class="ft-segment"></circle>
    `;
  }).join('');

  hostElement.innerHTML = `
    <div class="ft-donut">
      <svg class="ft-donut-svg" width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="${title}">
        <circle class="ft-track" r="${radius}" cx="${center}" cy="${center}" fill="transparent" stroke-width="${stroke}"></circle>
        ${svgParts}
      </svg>
      <div class="ft-donut-center">
        <span class="ft-center-label">${title}</span>
        <span class="ft-center-value">R$ ${money(total)}</span>
      </div>
    </div>
  `;
}

/**
 * Cria um gráfico de pizza SVG bonito e animado.
 * @param {object} data - Objeto com os valores. Ex: { labor: 100, log: 50, other: 25 }
 */
function createPieChart(data) {
  if (!elements.pieHost) return;

  const { labor = 0, log = 0, other = 0, generalLog = 0 } = data;
  const total = labor + log + other + generalLog;

  if (total === 0) {
    elements.pieHost.innerHTML = '<div class="ft-empty-chart">Sem dados</div>';
    if (elements.legendList) elements.legendList.innerHTML = '';
    return;
  }

  const segments = [
    { key: 'labor', label: 'M&atilde;o de Obra', value: labor, color: '#2563eb' },
    { key: 'log', label: 'Log&iacute;stica Individual', value: log, color: '#f59e0b' },
    { key: 'general_log', label: 'Log&iacute;stica Geral', value: generalLog, color: '#a855f7' },
    { key: 'other', label: 'Outros Custos', value: other, color: '#22c55e' },
  ];

  const radius = 65;
  const stroke = 18;
  const center = 90;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const svgParts = segments
    .filter(seg => seg.value > 0)
    .map(seg => {
      const percent = seg.value / total;
      const dash = Math.max(percent * circumference, 1);
      const offset = circumference * (1 - cumulativePercent);
      cumulativePercent += percent;

      return `
        <circle
          r="${radius}"
          cx="${center}"
          cy="${center}"
          fill="transparent"
          stroke="${seg.color}"
          stroke-width="${stroke}"
          stroke-dasharray="${dash} ${circumference - dash}"
          stroke-dashoffset="${offset}"
          stroke-linecap="butt"
          class="ft-segment"
        ></circle>
      `;
    }).join('');

  if (elements.legendList) {
    const legendItems = segments.map(seg => {
      const percent = ((seg.value / total) * 100) || 0;
      return `
        <li class="ft-legend-item">
          <div class="ft-legend-left">
            <span class="ft-legend-dot" style="background:${seg.color};"></span>
            <div class="ft-legend-text">
              <span class="ft-legend-label">${seg.label}</span>
              <span class="ft-legend-sub">${percent.toFixed(1)}% do total</span>
            </div>
          </div>
          <span class="ft-legend-value" id="ft_${seg.key}">R$ ${money(seg.value)}</span>
        </li>
      `;
    }).join('');

    const totalRow = `
      <li class="ft-legend-item total">
        <div class="ft-legend-left">
          <span class="ft-legend-dot total"></span>
          <div class="ft-legend-text">
            <span class="ft-legend-label">Total do projeto</span>
            <span class="ft-legend-sub">100% consolidado</span>
          </div>
        </div>
        <span class="ft-legend-value" id="ft_total">R$ ${money(total)}</span>
      </li>
    `;

    elements.legendList.innerHTML = legendItems + totalRow;
    // Reatribui os seletores usados pelo render para manter os valores atualizados
    elements.labor = $('#ft_labor');
    elements.log = $('#ft_log');
    elements.generalLog = $('#ft_general_log');
    elements.other = $('#ft_other');
    elements.total = $('#ft_total');
  }

  elements.pieHost.innerHTML = `
    <div class="ft-main-donut">
      <svg class="ft-donut-svg" width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Resumo final do projeto">
        <circle class="ft-track" r="${radius}" cx="${center}" cy="${center}" fill="transparent" stroke-width="${stroke}"></circle>
        ${svgParts}
      </svg>
      <div class="ft-main-center">
        <span class="ft-center-label">Total do projeto</span>
        <span class="ft-center-value">R$ ${money(total)}</span>
      </div>
    </div>
  `;
}

/**
 * Renderiza a tabela de detalhes de custos em cards verticais.
 * @param {object} currentState O estado completo da aplicação.
 */
function renderDetails(currentState) {
  if (!elements.detailsBody) return;

  const { derived } = currentState;
  const costs = currentState.versions[currentState.selectedVersionIndex].costs;
  const { laborBreakdown, logisticsBreakdown, generalLogisticsBreakdown } = derived;

  const MAX_VISIBLE_ITEMS = 4;

  const makeRow = (label, value, color, total) => {
    const safeLabel = (label || 'Item').toString();
    const percentage = (value / (total || 1)) * 100;
    const tooltip = `${safeLabel} (${percentage.toFixed(1)}% do total)`.replace(/"/g, '&quot;');
    return `<tr class="ft-row" title="${tooltip}">
      <td class="ft-cell-label">
        <span class="ft-dot" style="background:${color};"></span>
        <span class="ft-label-text">${safeLabel}</span>
      </td>
      <td class="ft-cell-percent">
        ${percentage.toFixed(1)}%
      </td>
      <td class="ft-cell-value">
        R$ ${money(value)}
      </td>
    </tr>`;
  };

  const makeCard = (title, chartHostId, rows, itemCount, total) => {
    const isScrollable = itemCount > MAX_VISIBLE_ITEMS;
    const scrollClass = isScrollable ? 'is-scrollable' : '';

    return `
      <section class="ft-detail-card">
        <header class="ft-card-head">
          <div class="ft-card-title">${title}</div>
          <span class="ft-chip">Total: R$ ${money(total)}</span>
        </header>
        <div class="ft-card-body">
          <div class="ft-chart-shell">
            <div class="ft-chart" id="${chartHostId}"></div>
          </div>
          <div class="ft-table-wrap ${scrollClass}">
            <table class="ft-detail-table">
              <tbody>
                ${rows}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `;
  };

  const cardsContainer = document.createElement('div');
  cardsContainer.className = 'ft-detail-grid';

  if (laborBreakdown && laborBreakdown.length > 0) {
    laborBreakdown.sort((a, b) => b.total - a.total);
    const laborTotal = derived.laborTotal;
    const rows = laborBreakdown.map((item, i) => makeRow(item.func, item.total, detailPieChartColors[i % detailPieChartColors.length], laborTotal)).join('');
    const chartData = laborBreakdown.map(item => ({ label: item.func, value: item.total }));
    const card = document.createElement('div');
    card.innerHTML = makeCard('Mão de Obra', 'chart_labor', rows, laborBreakdown.length, laborTotal);
    cardsContainer.appendChild(card.firstElementChild);
    requestAnimationFrame(() => createDetailPieChart($('#chart_labor'), chartData, 'Mão de Obra'));
  }

  if (logisticsBreakdown && logisticsBreakdown.length > 0) {
    logisticsBreakdown.sort((a, b) => b.sub - a.sub);
    const logisticsTotal = derived.logisticsTotal;
    const rows = logisticsBreakdown.map((item, i) => makeRow(item.func, item.sub, detailPieChartColors[i % detailPieChartColors.length], logisticsTotal)).join('');
    const chartData = logisticsBreakdown.map(item => ({ label: item.func, value: item.sub }));
    const card = document.createElement('div');
    card.innerHTML = makeCard('Logística Individual', 'chart_log', rows, logisticsBreakdown.length, logisticsTotal);
    cardsContainer.appendChild(card.firstElementChild);
    requestAnimationFrame(() => createDetailPieChart($('#chart_log'), chartData, 'Logística Individual'));
  }

  if (generalLogisticsBreakdown && generalLogisticsBreakdown.length > 0) {
    generalLogisticsBreakdown.sort((a, b) => b.subtotal - a.subtotal);
    const generalLogisticsTotal = derived.generalLogisticsTotal;
    const rows = generalLogisticsBreakdown.map((item, i) => makeRow(item.label || 'Item', Number(item.subtotal) || 0, detailPieChartColors[i % detailPieChartColors.length], generalLogisticsTotal)).join('');
    const chartData = generalLogisticsBreakdown.map(item => ({ label: item.label || 'Item', value: Number(item.subtotal) || 0 }));
    const card = document.createElement('div');
    card.innerHTML = makeCard('Logística Geral', 'chart_gen_log', rows, generalLogisticsBreakdown.length, generalLogisticsTotal);
    cardsContainer.appendChild(card.firstElementChild);
    requestAnimationFrame(() => createDetailPieChart($('#chart_gen_log'), chartData, 'Logística Geral'));
  }

  const combinedOtherCosts = [
    ...(costs.otherCosts || []),
    ...(costs.rateio || []).map(r => ({
      ...r,
      itemName: r.description || 'Rateio',
      qty: 1,
      unitPrice: Number(r.value) || 0,
      rateio: true,
    })),
  ];
  if (combinedOtherCosts && combinedOtherCosts.length > 0) {
    combinedOtherCosts.sort((a, b) => ((b.qty || 0) * (b.unitPrice || 0)) - ((a.qty || 0) * (a.unitPrice || 0)));
    const otherCostsTotal = derived.otherCostsTotal;

    const validItems = combinedOtherCosts.filter(item => {
      const subtotal = (item.qty || 0) * (item.unitPrice || 0);
      return subtotal > 0;
    });

    if (validItems.length > 0) {
      const rows = validItems.map((item, i) => {
        const subtotal = (item.qty || 0) * (item.unitPrice || 0);
        const label = item.rateio ? `${item.itemName || 'Rateio'} (Rateio)` : (item.itemName || item.item || 'Item');
        return makeRow(label, subtotal, detailPieChartColors[i % detailPieChartColors.length], otherCostsTotal);
      }).join('');


      const chartData = validItems.map(item => {
        const subtotal = (item.qty || 0) * (item.unitPrice || 0);
        const label = item.rateio ? `${item.itemName || 'Rateio'} (Rateio)` : (item.itemName || item.item || 'Item');
        return { label, value: subtotal };
      });
      const card = document.createElement('div');
      card.innerHTML = makeCard('Outros Custos', 'chart_other', rows, validItems.length, otherCostsTotal);
      cardsContainer.appendChild(card.firstElementChild);
      requestAnimationFrame(() => createDetailPieChart($('#chart_other'), chartData, 'Outros Custos'));
    }
  }

  elements.detailsBody.innerHTML = '';

  if (!cardsContainer.children.length) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');
    emptyCell.textContent = 'Sem dados detalhados para exibir.';
    emptyCell.className = 'muted';
    emptyCell.style.padding = '12px';
    emptyCell.style.border = 'none';
    emptyRow.appendChild(emptyCell);
    elements.detailsBody.appendChild(emptyRow);
    return;
  }

  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = 3;
  cell.style.padding = '0';
  cell.style.border = 'none';
  cell.appendChild(cardsContainer);
  row.appendChild(cell);
  elements.detailsBody.appendChild(row);
}

/**
 * A função de renderização. Recebe o estado e atualiza a UI.
 * @param {object} currentState O estado completo da aplicação.
 */
function render(currentState) {
  console.log('FinalTotalsView is rendering with new state...');

  const { laborTotal, logisticsTotal, generalLogisticsTotal, otherCostsTotal, grandTotal } = currentState.derived;

  if (elements.labor) elements.labor.textContent = money(laborTotal);
  if (elements.log) elements.log.textContent = money(logisticsTotal);
  if (elements.generalLog) elements.generalLog.textContent = money(generalLogisticsTotal);
  if (elements.other) elements.other.textContent = money(otherCostsTotal);
  if (elements.total) elements.total.textContent = money(grandTotal);

  createPieChart({
    labor: laborTotal,
    log: logisticsTotal,
    generalLog: generalLogisticsTotal,
    other: otherCostsTotal,
  });

  // Renderiza também a tabela de detalhes
  renderDetails(currentState);
  renderAccountDistribution(currentState);
}

// --- 3. Ponto de Entrada do Componente ---

export const FinalTotalsView = {
  /**
   * Inicializa o componente, inscrevendo-o para receber atualizações de estado.
   */
  initialize(appState) {
    elements = {
      labor: $('#ft_labor'),
      log: $('#ft_log'),
      generalLog: $('#ft_general_log'),
      other: $('#ft_other'),
      total: $('#ft_total'),
      toggleBtn: $('#ft_toggle'),
      pieHost: $('#ft_dash_main'),
      legendList: $('#ft_dash_legend'),
      detailsWrap: $('#ft_details_wrap'),
      detailsBody: $('#ft_details_body'),
      accountsBtn: $('#ft_accounts_btn'),
      accountsModal: $('#accountControlModal'),
      accountsClose: $('#accountControlClose'),
      accountsCloseFooter: $('#accountControlCloseFooter'),
      accountsBody: $('#accountControlBody'),
      accountsTotal: $('#accountControlTotal'),
    };

    console.log('FinalTotalsView Initialized.');
    state = appState || window.state;
    if (!state) return;
    // Inscreve a função `render` para ser chamada sempre que o estado mudar.
    // A função `subscribe` retorna uma função de "cancelamento de inscrição",
    // que pode ser útil se o componente for destruído.
    state.subscribe(render);
    if (elements.toggleBtn && elements.detailsWrap) {
      elements.toggleBtn.addEventListener('click', () => {
        const isHidden = elements.detailsWrap.hasAttribute('hidden');
        if (isHidden) {
          elements.detailsWrap.removeAttribute('hidden');
          elements.toggleBtn.textContent = 'Ocultar detalhes';
        } else {
          elements.detailsWrap.setAttribute('hidden', '');
          elements.toggleBtn.textContent = 'Ver detalhes';
        }
      });
    }
    const closeAccountsModal = () => {
      if (!elements.accountsModal) return;
      elements.accountsModal.hidden = true;
      elements.accountsBtn?.setAttribute('aria-expanded', 'false');
    };

    const openAccountsModal = () => {
      if (!elements.accountsModal) return;
      elements.accountsModal.hidden = false;
      elements.accountsBtn?.setAttribute('aria-expanded', 'true');
      renderAccountDistribution(state.getState());
    };

    if (elements.accountsBtn && elements.accountsModal) {
      elements.accountsBtn.addEventListener('click', openAccountsModal);
      elements.accountsClose?.addEventListener('click', closeAccountsModal);
      elements.accountsCloseFooter?.addEventListener('click', closeAccountsModal);
      elements.accountsModal.addEventListener('click', (event) => {
        if (event.target === elements.accountsModal) closeAccountsModal();
      });
      window.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !elements.accountsModal.hidden) {
          closeAccountsModal();
        }
      });
    }
  }
};









