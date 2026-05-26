import { $ } from '../../utils/dom.js';
import { serpApiService } from '../../services/serpApiService.js';

const CROSSCHECK_TOLERANCE = 0.0001;

const DEFAULTS_URL = './data/VALORES_PADRÃO.json';
let defaultsCache = null;
let defaultsPromise = null;

let elements = {};
let state = null;
let isHotelSubmitting = false;
let hotelAiUsed = false;
const hotelMoneyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function mapElements() {
  elements = {
    modal: $('#rowLogModal'),
    title: $('#rowLogTitle'),
    closeBtn: $('#rowLogClose'),
    cancelBtn: $('#rowLogCancel'),
    okBtn: $('#rowLogOk'),
    copySelect: $('#rowLogCopySelect'),
    copyBtn: $('#rowLogCopyBtn'),
    hotelAiBtn: $('#rowLogHotelAiBtn'),
    workers: $('#rl_workers'),
    days: $('#rl_days'),

    // Veículo
    veh: {
      days: $('#rlv_days'),
      daily: $('#rlv_daily'),
      kmDay: $('#rlv_km_day'),
      cons: $('#rlv_consumption'),
      fuel: $('#rlv_fuel_price'),
      subRent: $('#rlv_sub_rent'),
      subFuel: $('#rlv_sub_fuel'),
    },

    // Translado Checkboxes
    transChk: {
      plane: $('#rlt_opt_plane'),
      bus: $('#rlt_opt_bus'),
      car: $('#rlt_opt_car'),
      uber: $('#rlt_opt_uber'),
    },

    // Translado Inputs
    trans: {
      plane: { go: $('#rlt_plane_go'), back: $('#rlt_plane_back') },
      bus: { go: $('#rlt_bus_go'), back: $('#rlt_bus_back') },
      car: {
        kmGo: $('#rlt_car_km_go'),
        kmBack: $('#rlt_car_km_back'),
        days: $('#rlt_car_days'),
        daily: $('#rlt_car_daily'),
        cons: $('#rlt_car_consumption'),
        fuel: $('#rlt_car_fuel_price'),
      },
      uber: { go: $('#rlt_uber_go'), back: $('#rlt_uber_back') },
    },

    // Hospedagem e Alimentação
    lod: { days: $('#rll_days'), daily: $('#rll_daily') },
    lodSub: $('#rll_sub'),
    food: { days: $('#rlf_days'), daily: $('#rlf_daily') },
    // Itens individuais
    indiv: {
      epiValue: $('#rli_epi_value'),
      epiType: $('#rli_epi_type'),
      days: $('#rli_days'),
      life: $('#rli_life'),
      health: $('#rli_health'),
      laundry: $('#rli_laundry'),
    },


    // Sumário do Modal
    summary: {
      veh: $('#rl_tVeh'),
      trans: $('#rl_tTrans'),
      lod: $('#rl_tLod'),
      food: $('#rl_tFood'),
      indiv: $('#rl_tIndiv'),
      all: $('#rl_tAll'),
    },
    crosscheck: {
      modal: $('#rowLogCrosscheckModal'),
      message: $('#rowLogCrosscheckMessage'),
      list: $('#rowLogCrosscheckList'),
      confirmBtn: $('#rowLogCrosscheckConfirm'),
      backBtn: $('#rowLogCrosscheckBack'),
      backBtnTop: $('#rowLogCrosscheckBackTop'),
    },
    hotel: {
      modal: $('#rowLogHotelModal'),
      closeBtn: $('#rowLogHotelClose'),
      cancelBtn: $('#rowLogHotelCancel'),
      searchBtn: $('#rowLogHotelSearch'),
      status: $('#rowLogHotelStatus'),
      result: $('#rowLogHotelResult'),
      destination: $('#rowLogHotelDestination'),
      checkIn: $('#rowLogHotelCheckIn'),
      checkOut: $('#rowLogHotelCheckOut'),
      adults: $('#rowLogHotelAdults'),
    },
  };
}

let currentFuncName = null;

/**
 * Formata um número como moeda BRL, garantindo que seja um número antes de formatar.
 * @param {number|string} v - O valor a ser formatado.
 * @returns {string} O valor formatado como 'R$ 1.234,56'.
 */
function money(v) {
  const num = Number(v);
  return (Number.isNaN(num) ? 0 : num).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatHotelMoney(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '-';
  return hotelMoneyFormatter.format(num);
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function createBadge(text) {
  return createEl('span', 'logistics-webhook-badge', text);
}

function toIsoDate(date) {
  return new Date(date).toISOString().split('T')[0];
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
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

function setHotelAiButtonState(active) {
  if (!elements.hotelAiBtn) return;
  elements.hotelAiBtn.classList.toggle('ai-active', !!active);
}

function resolveHotelDestination() {
  const currentState = state?.getState?.();
  const place = currentState?.business?.executionPlace || currentState?.business?.serviceExecutionPlace || '';
  return String(place || '').trim();
}

function getDefaultHotelDates() {
  const nights = Math.max(1, getDaysCount() || 1);
  const checkInDate = addDays(new Date(), 1);
  const checkOutDate = addDays(checkInDate, nights);
  return {
    checkIn: toIsoDate(checkInDate),
    checkOut: toIsoDate(checkOutDate),
  };
}

function normalizeDefaults(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const veh = raw.veiculo || {};
  const lod = raw.hospedagem || {};
  const food = raw.alimentacao || {};
  const indiv = raw.individuais || {};

  return {
    veh: {
      daily: Number(veh.valor_dia) || 0,
      kmPerDay: Number(veh.distancia_dia) || 0,
      consumption: Number(veh.consumo) || 0,
      fuelPrice: Number(veh.combustivel) || 0,
    },
    lod: {
      daily: Number(lod.valor_dia) || 0,
    },
    food: {
      daily: Number(food.valor_dia) || 0,
    },
    indiv: {
      epi: Number(indiv.epi) || 0,
      life: Number(indiv.seguro_vida) || 0,
      health: Number(indiv.plano_saude) || 0,
      laundry: Number(indiv.lavanderia) || 0,
    },
  };
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return '0.00';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}`;
}

function formatNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0,00';
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatValue(value, format) {
  if (format === 'currency') return `R$ ${money(value)}`;
  return formatNumber(value);
}

function buildCrosscheckDiffs(formData, defaults) {
  if (!defaults || !formData) return [];
  const items = [
    { label: 'Veiculo - valor/dia', value: formData.veh.daily, base: defaults.veh?.daily, format: 'currency' },
    { label: 'Veiculo - distancia/dia', value: formData.veh.kmPerDay, base: defaults.veh?.kmPerDay, format: 'number' },
    { label: 'Veiculo - consumo', value: formData.veh.consumption, base: defaults.veh?.consumption, format: 'number' },
    { label: 'Veiculo - combustivel', value: formData.veh.fuelPrice, base: defaults.veh?.fuelPrice, format: 'currency' },
    { label: 'Hospedagem - valor/dia', value: formData.lod.daily, base: defaults.lod?.daily, format: 'currency' },
    { label: 'Alimentacao - valor/dia', value: formData.food.daily, base: defaults.food?.daily, format: 'currency' },
    { label: 'EPI', value: formData.indiv.epiValue, base: defaults.indiv?.epi, format: 'currency' },
    { label: 'Seguro de vida', value: formData.indiv.life, base: defaults.indiv?.life, format: 'currency' },
    { label: 'Plano de saude', value: formData.indiv.health, base: defaults.indiv?.health, format: 'currency' },
    { label: 'Lavanderia', value: formData.indiv.laundry, base: defaults.indiv?.laundry, format: 'currency' },
  ];

  return items
    .filter(item => Number(item.value) > 0 && Number(item.base) > 0)
    .map(item => ({
      ...item,
      diffPct: ((Number(item.value) - Number(item.base)) / Number(item.base)) * 100,
    }))
    .filter(item => Math.abs(item.diffPct) > CROSSCHECK_TOLERANCE);
}

function renderCrosscheckCards(diffs) {
  if (!elements.crosscheck?.list) return;
  elements.crosscheck.list.innerHTML = '';
  if (!diffs.length) {
    elements.crosscheck.list.hidden = true;
    return;
  }
  elements.crosscheck.list.hidden = false;
  diffs.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'crosscheck-card';

    const title = document.createElement('div');
    title.className = 'crosscheck-card-title';
    title.textContent = item.label;

    const rows = document.createElement('div');
    rows.className = 'crosscheck-card-rows';

    const currentRow = document.createElement('div');
    currentRow.className = 'crosscheck-card-row';
    currentRow.innerHTML = `<span>Atual</span><b>${formatValue(item.value, item.format)}</b>`;

    const baseRow = document.createElement('div');
    baseRow.className = 'crosscheck-card-row';
    baseRow.innerHTML = `<span>Padrao</span><b>${formatValue(item.base, item.format)}</b>`;

    const diffRow = document.createElement('div');
    diffRow.className = 'crosscheck-card-row';
    diffRow.innerHTML = `<span>Desvio</span><b class="crosscheck-card-value">${formatPercent(item.diffPct)}%</b>`;

    rows.append(currentRow, baseRow, diffRow);
    card.append(title, rows);
    elements.crosscheck.list.appendChild(card);
  });
}

function showCrosscheck(diffs, { aiMissing } = {}) {
  if (!elements.crosscheck?.modal || !elements.crosscheck.message) return;
  const messageParts = [];
  if (aiMissing) {
    messageParts.push('<div class="crosscheck-alert">Atencao: pesquisa de hotel com IA nao foi realizada.</div>');
  }
  if (diffs.length) {
    messageParts.push('<p>Sua logistica tem valores diferentes do usual para essa cotacao.</p>');
  } else {
    messageParts.push('<p>Nenhuma divergencia encontrada para a logistica informada.</p>');
  }
  messageParts.push('<p>Deseja seguir com esses valores?</p>');
  elements.crosscheck.message.innerHTML = messageParts.join('');
  renderCrosscheckCards(diffs);
  elements.crosscheck.modal.hidden = false;
  if (elements.okBtn) elements.okBtn.disabled = true;
  if (elements.cancelBtn) elements.cancelBtn.disabled = true;
  if (elements.closeBtn) elements.closeBtn.disabled = true;
  if (elements.copyBtn) elements.copyBtn.disabled = true;
  if (elements.copySelect) elements.copySelect.disabled = true;
}

function hideCrosscheck() {
  if (!elements.crosscheck?.modal) return;
  elements.crosscheck.modal.hidden = true;
  if (elements.okBtn) elements.okBtn.disabled = false;
  if (elements.cancelBtn) elements.cancelBtn.disabled = false;
  if (elements.closeBtn) elements.closeBtn.disabled = false;
  if (elements.copyBtn) elements.copyBtn.disabled = false;
  if (elements.copySelect) elements.copySelect.disabled = false;
}

function setHotelStatus(message = '', stateName = '') {
  if (!elements.hotel?.status) return;
  if (!message) {
    elements.hotel.status.textContent = '';
    elements.hotel.status.hidden = true;
    delete elements.hotel.status.dataset.state;
    return;
  }
  elements.hotel.status.textContent = message;
  elements.hotel.status.hidden = false;
  if (stateName) elements.hotel.status.dataset.state = stateName;
  else delete elements.hotel.status.dataset.state;
}

function clearHotelResult() {
  if (!elements.hotel?.result) return;
  elements.hotel.result.innerHTML = '';
  delete elements.hotel.result.dataset.mode;
}

function setHotelBusy(busy) {
  isHotelSubmitting = busy;
  if (elements.hotel?.searchBtn) {
    elements.hotel.searchBtn.disabled = busy;
    elements.hotel.searchBtn.textContent = busy ? 'Pesquisando...' : 'Pesquisar';
  }
  if (elements.hotel?.closeBtn) elements.hotel.closeBtn.disabled = busy;
  if (elements.hotel?.cancelBtn) elements.hotel.cancelBtn.disabled = busy;
  [elements.hotel?.destination, elements.hotel?.checkIn, elements.hotel?.checkOut, elements.hotel?.adults]
    .filter(Boolean)
    .forEach((input) => {
      input.disabled = busy;
    });
}

function buildHotelCard(item = {}) {
  const card = createEl('article', 'logistics-webhook-card');
  card.appendChild(createEl('div', 'logistics-webhook-card-title', item.nome || 'Hotel'));

  const badges = createEl('div', 'logistics-webhook-badges');
  if (item.diaria !== undefined && item.diaria !== null) {
    badges.appendChild(createBadge(`Diaria ${formatHotelMoney(item.diaria)}`));
  }
  if (item.total !== undefined && item.total !== null) {
    badges.appendChild(createBadge(`Total ${formatHotelMoney(item.total)}`));
  }
  if (!badges.children.length && item.preco !== undefined && item.preco !== null) {
    badges.appendChild(createBadge(`Preco ${formatHotelMoney(item.preco)}`));
  }
  const rating = Number(item.avaliacao);
  if (Number.isFinite(rating)) {
    badges.appendChild(createBadge(`Nota ${rating.toFixed(1)}`));
  }
  if (badges.children.length) card.appendChild(badges);

  if (item.link) {
    const link = createEl('a', 'logistics-webhook-link', 'Abrir link');
    link.href = item.link;
    link.target = '_blank';
    link.rel = 'noopener';
    card.appendChild(link);
  }

  if (Array.isArray(item.amenidades) && item.amenidades.length) {
    const shown = item.amenidades.slice(0, 5);
    const extra = item.amenidades.length > shown.length ? ` (+${item.amenidades.length - shown.length})` : '';
    card.appendChild(createEl('div', 'logistics-webhook-card-sub', `Amenidades: ${shown.join(', ')}${extra}`));
  }

  return card;
}

function renderHotelResults(payload) {
  if (!elements.hotel?.result) return;
  clearHotelResult();

  const items = Array.isArray(payload?.data) ? payload.data : (Array.isArray(payload) ? payload : []);
  if (!items.length) {
    setHotelStatus('Nenhum hotel encontrado.', 'error');
    return;
  }

  const section = createEl('section', 'logistics-webhook-section fixed-scroll');
  const head = createEl('div', 'logistics-webhook-section-head');
  head.appendChild(createEl('h4', '', 'Hotel'));

  const metaParts = [];
  if (payload?.query?.destination) metaParts.push(payload.query.destination);
  if (payload?.query?.checkIn && payload?.query?.checkOut) {
    metaParts.push(`${payload.query.checkIn} - ${payload.query.checkOut}`);
  }
  metaParts.push(`Resultados: ${items.length}`);
  if (Number.isFinite(Number(payload?.avgDaily))) {
    metaParts.push(`Media diaria: ${formatHotelMoney(payload.avgDaily)}`);
  } else if (Number.isFinite(Number(payload?.avgPrice))) {
    metaParts.push(`Media: ${formatHotelMoney(payload.avgPrice)}`);
  }
  if (metaParts.length) head.appendChild(createEl('div', 'logistics-webhook-meta', metaParts.join(' • ')));

  section.appendChild(head);
  const grid = createEl('div', 'logistics-webhook-cards');
  items.forEach(item => grid.appendChild(buildHotelCard(item)));
  section.appendChild(grid);
  elements.hotel.result.appendChild(section);
}

function collectHotelQuery() {
  return {
    destination: elements.hotel?.destination?.value || '',
    checkIn: elements.hotel?.checkIn?.value || '',
    checkOut: elements.hotel?.checkOut?.value || '',
    adults: elements.hotel?.adults?.value || 1,
  };
}

function openHotelModal() {
  if (!elements.hotel?.modal) return;
  const defaults = getDefaultHotelDates();
  if (elements.hotel.destination && !elements.hotel.destination.value) {
    elements.hotel.destination.value = resolveHotelDestination();
  }
  if (elements.hotel.checkIn && !elements.hotel.checkIn.value) {
    elements.hotel.checkIn.value = defaults.checkIn;
  }
  if (elements.hotel.checkOut && !elements.hotel.checkOut.value) {
    elements.hotel.checkOut.value = defaults.checkOut;
  }
  setHotelStatus('');
  clearHotelResult();
  setHotelBusy(false);
  elements.hotel.modal.hidden = false;
}

function closeHotelModal() {
  if (!elements.hotel?.modal) return;
  elements.hotel.modal.hidden = true;
  setHotelStatus('');
  clearHotelResult();
}

async function submitHotelSearch() {
  if (isHotelSubmitting) return;
  const query = collectHotelQuery();
  if (!query.destination.trim()) {
    setHotelStatus('Informe o destino para pesquisar hoteis.', 'error');
    return;
  }
  setHotelStatus('Consultando hoteis...', 'loading');
  clearHotelResult();
  setHotelBusy(true);
  try {
    const responseData = await serpApiService.searchHotels(query);
    renderHotelResults(responseData);
    setHotelStatus('Resposta recebida.', 'success');
    const avgDaily = Number(responseData?.avgDaily);
    if (Number.isFinite(avgDaily) && avgDaily > 0) {
      if (elements.lod?.daily) elements.lod.daily.value = avgDaily.toFixed(2);
      calculateAndRenderSubtotals();
      hotelAiUsed = true;
      setHotelAiButtonState(true);
    }
  } catch (error) {
    setHotelStatus(error?.message || 'Falha ao consultar hoteis.', 'error');
  } finally {
    setHotelBusy(false);
  }
}

async function loadDefaults() {
  if (defaultsPromise) return defaultsPromise;
  defaultsPromise = (async () => {
    const response = await fetch(encodeURI(DEFAULTS_URL), { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Falha ao carregar valores padrao: ${response.status}`);
    }
    const json = await response.json();
    defaultsCache = normalizeDefaults(json);
    return defaultsCache;
  })().catch((err) => {
    console.warn('[LogisticsModalView] Defaults nao carregados:', err);
    defaultsCache = null;
    return null;
  });
  return defaultsPromise;
}
function N(value) {
  return Number(value) || 0;
}

function setBoxEnabled(boxEl, enabled) {
  if (!boxEl) return;
  if (!boxEl.dataset.displayOriginal) {
    const comp = getComputedStyle(boxEl);
    boxEl.dataset.displayOriginal = comp.display && comp.display !== 'none' ? comp.display : 'block';
  }
  boxEl.hidden = !enabled;
  boxEl.style.display = enabled ? boxEl.dataset.displayOriginal : 'none';
  boxEl.querySelectorAll('input, select, textarea, button').forEach(ctrl => {
    ctrl.disabled = !enabled;
  });
}

function syncTransBoxes() {
  setBoxEnabled($('#rlt_plane_box'), !!elements.transChk.plane?.checked);
  setBoxEnabled($('#rlt_bus_box'), !!elements.transChk.bus?.checked);
  setBoxEnabled($('#rlt_car_box'), !!elements.transChk.car?.checked);
  setBoxEnabled($('#rlt_uber_box'), !!elements.transChk.uber?.checked);
}

/**
 * Calcula todos os subtotais e o resumo com base nos valores atuais dos inputs do modal e atualiza a UI.
 */
function calculateAndRenderSubtotals() {
  const data = getFormData();
  const workers = getWorkersCount();
  const days = getDaysCount();
  if (elements.workers) elements.workers.value = workers;
  if (elements.days) elements.days.value = days;

  const resolveDaysValue = (seedValue) => {
    const seedNum = Number(seedValue);
    if (!Number.isFinite(seedNum)) return days;
    if (Number.isFinite(daysAll) && seedNum === daysAll) return days;
    return seedNum;
  };


  // Veículo
  const vehRent = data.veh.days * data.veh.daily;
  const vehFuel = (() => {
    const km = data.veh.kmPerDay * data.veh.days;
    return (km > 0 && data.veh.consumption > 0 && data.veh.fuelPrice > 0)
      ? (km / data.veh.consumption) * data.veh.fuelPrice
      : 0;
  })();
  const totalVeh = vehRent + vehFuel;

  // Translado
  const totalPlane = data.trans.plane.enabled ? data.trans.plane.go + data.trans.plane.back : 0;
  const totalBus = data.trans.bus.enabled ? data.trans.bus.go + data.trans.bus.back : 0;
  const totalUber = data.trans.uber.enabled ? data.trans.uber.go + data.trans.uber.back : 0;
  const totalCar = data.trans.car.enabled ? (() => {
    const rent = data.trans.car.days * data.trans.car.daily;
    const dist = data.trans.car.kmGo + data.trans.car.kmBack;
    const fuel = (dist > 0 && data.trans.car.consumption > 0 && data.trans.car.fuelPrice > 0)
      ? (dist / data.trans.car.consumption) * data.trans.car.fuelPrice
      : 0;
    return rent + fuel;
  })() : 0;
  const totalTransBase = totalPlane + totalBus + totalUber + totalCar;

  // Hospedagem e Alimentação
  const totalLodBase = data.lod.days * data.lod.daily;
  const totalFoodBase = data.food.days * data.food.daily;

  const totalTrans = totalTransBase * workers;
  const totalLod = totalLodBase * workers;
  const totalFood = totalFoodBase * workers;

  const totalIndivBase =
    data.indiv.epiValue +
    data.indiv.life +
    data.indiv.health +
    data.indiv.laundry;
  const totalIndiv = totalIndivBase * workers * days;

  // Total Geral do Modal
  const totalAll = totalVeh + totalTrans + totalLod + totalFood + totalIndiv;

  // --- Renderização ---
  if (elements.veh.subRent) elements.veh.subRent.value = money(vehRent);
  if (elements.veh.subFuel) elements.veh.subFuel.value = money(vehFuel);
  if (elements.lodSub) elements.lodSub.value = money(totalLod);

  if (elements.summary.veh) elements.summary.veh.textContent = money(totalVeh);
  if (elements.summary.trans) elements.summary.trans.textContent = money(totalTrans);
  if (elements.summary.lod) elements.summary.lod.textContent = money(totalLod);
  if (elements.summary.food) elements.summary.food.textContent = money(totalFood);
  if (elements.summary.indiv) elements.summary.indiv.textContent = money(totalIndiv);
  if (elements.summary.all) elements.summary.all.textContent = money(totalAll);
}

function resolveRowStats(currentState, funcName) {
  const version = currentState.versions[currentState.selectedVersionIndex];
  const grid = version.grid || {};
  const rows = grid.rows;

  if (rows && !Array.isArray(rows) && rows[funcName]) {
    return {
      workers: Number(rows[funcName].workers) || 0,
      days: Number(rows[funcName].days) || 0,
      daysAll: Number(rows[funcName].days) || 0,
    };
  }

  if (typeof funcName === 'string' && funcName.startsWith('col:') && Array.isArray(rows)) {
    const colId = funcName.slice(4);
    const cellDays = grid.cellDays || {};
    let days = 0;
    let daysAll = 0;
    rows.forEach((row) => {
      const value = Number(cellDays[row?.id]?.[colId] || 0);
      if (!value) return;
      daysAll += value;
      if (!isOfficePlace(row?.place)) days += value;
    });
    return { workers: 1, days, daysAll };
  }

  return { workers: 0, days: 0, daysAll: 0 };
}

function getWorkersCount() {
  if (!currentFuncName) return 0;
  const stats = resolveRowStats(state.getState(), currentFuncName);
  return Number(stats.workers) || 0;
}

function getDaysCount() {
  if (!currentFuncName) return 0;
  const stats = resolveRowStats(state.getState(), currentFuncName);
  return Number(stats.days) || 0;
}

function getFormData() {
  const v = elements.veh;
  const tc = elements.transChk;
  const t = elements.trans;
  const l = elements.lod;
  const f = elements.food;
  const i = elements.indiv;

  return {
    veh: {
      days: N(v.days?.value),
      daily: N(v.daily?.value),
      kmPerDay: N(v.kmDay?.value),
      consumption: N(v.cons?.value),
      fuelPrice: N(v.fuel?.value),
    },
    trans: {
      plane: { enabled: !!tc.plane?.checked, go: N(t.plane.go?.value), back: N(t.plane.back?.value) },
      bus: { enabled: !!tc.bus?.checked, go: N(t.bus.go?.value), back: N(t.bus.back?.value) },
      car: {
        enabled: !!tc.car?.checked,
        kmGo: N(t.car.kmGo?.value),
        kmBack: N(t.car.kmBack?.value),
        days: N(t.car.days?.value),
        daily: N(t.car.daily?.value),
        consumption: N(t.car.cons?.value),
        fuelPrice: N(t.car.fuel?.value),
      },
      uber: { enabled: !!tc.uber?.checked, go: N(t.uber.go?.value), back: N(t.uber.back?.value) },
    },
    lod: { days: N(l.days?.value), daily: N(l.daily?.value) },
    food: { days: N(f.days?.value), daily: N(f.daily?.value) },
    indiv: {
      epiValue: N(i.epiValue?.value),
      epiType: i.epiType?.value || 'basic',
      life: N(i.life?.value),
      health: N(i.health?.value),
      laundry: N(i.laundry?.value),
    },
  };
}

async function fillForm(seed, funcName = currentFuncName) {
  const v = elements.veh;
  const tc = elements.transChk;
  const t = elements.trans;
  const l = elements.lod;
  const f = elements.food;

  const defaults = defaultsCache || await loadDefaults();
  const vehDefaults = defaults?.veh;
  const lodDefaults = defaults?.lod;
  const foodDefaults = defaults?.food;
  const indivDefaults = defaults?.indiv;

  const currentState = state.getState();
  const stats = resolveRowStats(currentState, funcName);
  const workers = stats.workers ?? 0;
  const days = stats.days ?? 0;
  const daysAll = Number.isFinite(Number(stats.daysAll)) ? Number(stats.daysAll) : days;
  if (elements.workers) elements.workers.value = workers;
  if (elements.days) elements.days.value = days;
  if (elements.indiv?.days) elements.indiv.days.value = days;

  const resolveDaysValue = (seedValue) => {
    const seedNum = Number(seedValue);
    if (!Number.isFinite(seedNum)) return days;
    if (Number.isFinite(daysAll) && seedNum === daysAll) return days;
    return seedNum;
  };


  // Veículo
  if (v.days) v.days.value = resolveDaysValue(seed.veh?.days);
  if (v.daily) v.daily.value = seed.veh?.daily ?? vehDefaults?.daily ?? '';
  if (v.kmDay) v.kmDay.value = seed.veh?.kmPerDay ?? vehDefaults?.kmPerDay ?? '';
  if (v.cons) v.cons.value = seed.veh?.consumption ?? vehDefaults?.consumption ?? '';
  if (v.fuel) v.fuel.value = seed.veh?.fuelPrice ?? vehDefaults?.fuelPrice ?? '';

  // Translado
  if (tc.plane) tc.plane.checked = !!seed.trans?.plane?.enabled;
  if (tc.bus) tc.bus.checked = !!seed.trans?.bus?.enabled;
  if (tc.car) tc.car.checked = !!seed.trans?.car?.enabled;
  if (tc.uber) tc.uber.checked = !!seed.trans?.uber?.enabled;

  if (t.plane.go) t.plane.go.value = seed.trans?.plane?.go ?? '';
  if (t.plane.back) t.plane.back.value = seed.trans?.plane?.back ?? '';

  if (t.bus.go) t.bus.go.value = seed.trans?.bus?.go ?? '';
  if (t.bus.back) t.bus.back.value = seed.trans?.bus?.back ?? '';

  if (t.car.kmGo) t.car.kmGo.value = seed.trans?.car?.kmGo ?? '';
  if (t.car.kmBack) t.car.kmBack.value = seed.trans?.car?.kmBack ?? '';
  if (t.car.days) t.car.days.value = seed.trans?.car?.days ?? '';
  if (t.car.daily) t.car.daily.value = seed.trans?.car?.daily ?? '';
  if (t.car.cons) t.car.cons.value = seed.trans?.car?.consumption ?? '';
  if (t.car.fuel) t.car.fuel.value = seed.trans?.car?.fuelPrice ?? '';

  if (t.uber.go) t.uber.go.value = seed.trans?.uber?.go ?? '';
  if (t.uber.back) t.uber.back.value = seed.trans?.uber?.back ?? '';

  // Hospedagem e Alimentação
  if (l.days) l.days.value = resolveDaysValue(seed.lod?.days);
  if (l.daily) l.daily.value = seed.lod?.daily ?? lodDefaults?.daily ?? '';

  if (f.days) f.days.value = resolveDaysValue(seed.food?.days);
  if (f.daily) f.daily.value = seed.food?.daily ?? foodDefaults?.daily ?? '';

  // Itens individuais
  const i = elements.indiv;
  if (i.days) i.days.value = days;
  if (i.epiValue) i.epiValue.value = seed.indiv?.epiValue ?? indivDefaults?.epi ?? '';
  if (i.epiType) i.epiType.value = seed.indiv?.epiType || 'basic';
  if (i.life) i.life.value = seed.indiv?.life ?? indivDefaults?.life ?? '';
  if (i.health) i.health.value = seed.indiv?.health ?? indivDefaults?.health ?? '';
  if (i.laundry) i.laundry.value = seed.indiv?.laundry ?? indivDefaults?.laundry ?? '';

  syncTransBoxes();
  calculateAndRenderSubtotals();
}

function populateCopySelect(currentFunc) {
  if (!elements.copySelect) return;
  elements.copySelect.innerHTML = '<option value="">Selecione uma opção</option>';

  const currentState = state.getState();
  const rowLog = currentState.versions[currentState.selectedVersionIndex].costs.rowLog || {};

  Object.keys(rowLog).sort().forEach(key => {
    if (key !== currentFunc) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = key;
      elements.copySelect.appendChild(opt);
    }
  });
}

function copyFromSelected() {
  const sourceFunc = elements.copySelect?.value;
  if (!sourceFunc) return;

  const currentState = state.getState();
  const sourceData = currentState.versions[currentState.selectedVersionIndex].costs.rowLog?.[sourceFunc];

  if (sourceData) {
    fillForm(sourceData, currentFuncName);
  }
}

function save() {
  if (!currentFuncName) return;
  const formData = getFormData();
  state.updateRowLog(currentFuncName, formData);
  close();
}

async function handleOk() {
  if (!currentFuncName) return;
  const formData = getFormData();
  const defaults = defaultsCache || await loadDefaults();
  if (!defaults) {
    save();
    return;
  }
  const diffs = buildCrosscheckDiffs(formData, defaults);
  const aiMissing = !hotelAiUsed;
  if (!diffs.length && !aiMissing) {
    save();
    return;
  }
  showCrosscheck(diffs, { aiMissing });
}

function close() {
  hideCrosscheck();
  closeHotelModal();
  hotelAiUsed = false;
  setHotelAiButtonState(false);
  if (elements.modal) elements.modal.hidden = true;
  currentFuncName = null;
}

export const LogisticsModalView = {
  initialize(appState) {
    mapElements();
    if (!elements.modal) return;
    console.log('LogisticsModalView Initialized.');
    state = appState || window.state;
    if (!state) return;
    if (elements.crosscheck?.modal && elements.crosscheck.modal.parentElement !== document.body) {
      document.body.appendChild(elements.crosscheck.modal);
    }
    if (elements.hotel?.modal && elements.hotel.modal.parentElement !== document.body) {
      document.body.appendChild(elements.hotel.modal);
    }

    elements.okBtn?.addEventListener('click', handleOk);
    elements.cancelBtn?.addEventListener('click', close);
    elements.closeBtn?.addEventListener('click', close);
    elements.copyBtn?.addEventListener('click', copyFromSelected);
    elements.crosscheck?.confirmBtn?.addEventListener('click', save);
    elements.crosscheck?.backBtn?.addEventListener('click', hideCrosscheck);
    elements.crosscheck?.backBtnTop?.addEventListener('click', hideCrosscheck);
    elements.hotelAiBtn?.addEventListener('click', openHotelModal);
    elements.hotel?.closeBtn?.addEventListener('click', closeHotelModal);
    elements.hotel?.cancelBtn?.addEventListener('click', closeHotelModal);
    elements.hotel?.searchBtn?.addEventListener('click', submitHotelSearch);

    // Adiciona listeners para os checkboxes de translado
    Object.values(elements.transChk).forEach(chk => {
      chk?.addEventListener('change', syncTransBoxes);
    });

    // Adiciona listener para todos os inputs numéricos para recalcular em tempo real
    elements.modal.querySelectorAll('input[type="number"], input[type="checkbox"]').forEach(input => {
      input.addEventListener('input', calculateAndRenderSubtotals);
    });


    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (elements.hotel?.modal && !elements.hotel.modal.hidden) {
        closeHotelModal();
        return;
      }
      if (elements.modal && !elements.modal.hidden) {
        close();
      }
    });
  },

  open(funcName) {
    if (!funcName) return;
    currentFuncName = funcName;

    if (elements.title) elements.title.textContent = `Logística de ${funcName}`;

    const currentState = state.getState();
    const seed = currentState.versions[currentState.selectedVersionIndex].costs.rowLog?.[funcName] || {};

    populateCopySelect(funcName);
    fillForm(seed, funcName);
    hideCrosscheck();
    hotelAiUsed = false;
    setHotelAiButtonState(false);

    if (elements.modal) elements.modal.hidden = false;
  }
};
