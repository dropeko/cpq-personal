import { $ } from '../../utils/dom.js';
import { logisticsWebhookService } from '../../services/logisticsWebhookService.js';

let elements = {};
let isSubmitting = false;
let loadingIntervalId = null;
const loadingMessages = [
  'Buscando os melhores voos',
  'Consultando os hoteis do destino',
  'Mapeando distancia por terra e pedagios',
  'Compilando resultados',
];

const moneyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function mapElements() {
  elements = {
    modal: $('#logisticsWebhookModal'),
    openBtn: $('#openLogisticsWebhookBtn'),
    closeBtn: $('#logisticsWebhookClose'),
    cancelBtn: $('#logisticsWebhookCancel'),
    submitBtn: $('#logisticsWebhookSubmit'),
    status: $('#logisticsWebhookStatus'),
    result: $('#logisticsWebhookResult'),
    inputs: {
      origemCidade: $('#logisticsOrigemCidade'),
      destinoCidade: $('#logisticsDestinoCidade'),
      dataIda: $('#logisticsDataIda'),
      dataVolta: $('#logisticsDataVolta'),
      origemAeroporto: $('#logisticsOrigemAeroporto'),
      destinoAeroporto: $('#logisticsDestinoAeroporto'),
    },
  };
}

function setStatus(message = '', state = '') {
  if (!elements.status) return;
  if (state === 'loading') {
    startLoadingAnimation();
    return;
  }
  stopLoadingAnimation();
  elements.status.textContent = message;
  elements.status.hidden = !message;
  if (state) elements.status.dataset.state = state;
  else delete elements.status.dataset.state;
}

function setResult(text = '') {
  if (!elements.result) return;
  elements.result.textContent = text;
  elements.result.dataset.mode = text ? 'text' : '';
}

function clearResult() {
  if (!elements.result) return;
  elements.result.innerHTML = '';
  delete elements.result.dataset.mode;
}

function startLoadingAnimation() {
  if (!elements.status) return;
  stopLoadingAnimation();
  elements.status.hidden = false;
  elements.status.dataset.state = 'loading';
  elements.status.innerHTML = '<span class="logistics-webhook-spinner" aria-hidden="true"></span><span class="logistics-webhook-loading-text"></span>';
  const textEl = elements.status.querySelector('.logistics-webhook-loading-text');
  let index = 0;
  const updateText = () => {
    if (!textEl) return;
    textEl.textContent = loadingMessages[index];
    index = (index + 1) % loadingMessages.length;
  };
  updateText();
  loadingIntervalId = window.setInterval(updateText, 1800);
}

function stopLoadingAnimation() {
  if (loadingIntervalId) {
    window.clearInterval(loadingIntervalId);
    loadingIntervalId = null;
  }
}

function formatMoney(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '-';
  return moneyFormatter.format(num);
}

function formatDuration(minutes) {
  const total = Number(minutes);
  if (Number.isNaN(total) || total <= 0) return '-';
  const hours = Math.floor(total / 60);
  const mins = Math.round(total % 60);
  if (hours <= 0) return `${mins}m`;
  if (mins <= 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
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

function renderSection(title, metaText, cards = [], extraClass = '') {
  const sectionClass = ['logistics-webhook-section', extraClass].filter(Boolean).join(' ');
  const section = createEl('section', sectionClass);
  const head = createEl('div', 'logistics-webhook-section-head');
  const heading = createEl('h4', '', title);
  head.appendChild(heading);
  if (metaText) {
    head.appendChild(createEl('div', 'logistics-webhook-meta', metaText));
  }
  section.appendChild(head);

  const grid = createEl('div', 'logistics-webhook-cards');
  cards.forEach((card) => grid.appendChild(card));
  section.appendChild(grid);
  elements.result.appendChild(section);
}

function buildFlightCard(item = {}) {
  const card = createEl('article', 'logistics-webhook-card');
  const title = `${item.cia || 'Companhia'}${item.voo ? ` ${item.voo}` : ''}`.trim();
  card.appendChild(createEl('div', 'logistics-webhook-card-title', title || 'Voo'));

  const sub = [item.rota, item.tipo].filter(Boolean).join(' • ');
  if (sub) card.appendChild(createEl('div', 'logistics-webhook-card-sub', sub));

  const badges = createEl('div', 'logistics-webhook-badges');
  badges.appendChild(createBadge(formatMoney(item.preco)));
  if (item.total_escalas !== undefined) {
    const escText = item.total_escalas === 0 ? 'Direto' : `${item.total_escalas} escala(s)`;
    badges.appendChild(createBadge(escText));
  }
  if (item.classe) badges.appendChild(createBadge(item.classe));
  card.appendChild(badges);

  const list = createEl('ul', 'logistics-webhook-list');
  const dur = formatDuration(item.total_duracao);
  if (dur !== '-') list.appendChild(createEl('li', '', `Duracao: ${dur}`));
  if (item.aviao) list.appendChild(createEl('li', '', `Aviao: ${item.aviao}`));
  if (item.saida?.iata || item.saida?.horario) {
    const saida = `${item.saida?.iata || ''} ${item.saida?.horario || ''}`.trim();
    list.appendChild(createEl('li', '', `Saida: ${saida}`));
  }
  if (item.chegada?.iata || item.chegada?.horario) {
    const chegada = `${item.chegada?.iata || ''} ${item.chegada?.horario || ''}`.trim();
    list.appendChild(createEl('li', '', `Chegada: ${chegada}`));
  }
  if (Array.isArray(item.escalas) && item.escalas.length) {
    list.appendChild(createEl('li', '', `Escalas: ${item.escalas.join(', ')}`));
  }
  if (list.children.length) card.appendChild(list);
  return card;
}

function buildHotelCard(item = {}) {
  const card = createEl('article', 'logistics-webhook-card');
  card.appendChild(createEl('div', 'logistics-webhook-card-title', item.nome || 'Hotel'));

  const badges = createEl('div', 'logistics-webhook-badges');
  if (item.preco !== undefined) badges.appendChild(createBadge(formatMoney(item.preco)));
  if (item.avaliacao !== undefined) badges.appendChild(createBadge(`Nota ${Number(item.avaliacao).toFixed(1)}`));
  card.appendChild(badges);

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

function buildMessageCard(message) {
  const card = createEl('article', 'logistics-webhook-card');
  card.appendChild(createEl('div', 'logistics-webhook-card-title', 'Outras informacoes'));
  card.appendChild(createEl('div', 'logistics-webhook-card-sub', message));
  return card;
}

function detectCategory(item = {}) {
  if (Array.isArray(item.data) && item.data.length) {
    const sample = item.data[0] || {};
    if (sample.voo || sample.cia || sample.rota) return 'translado';
    if (sample.nome || sample.avaliacao || sample.amenidades) return 'hotel';
    return 'dados';
  }
  if (item.mensagem) return 'info';
  return 'dados';
}

function renderResponse(responseData) {
  if (!elements.result) return;
  clearResult();

  if (responseData === null || responseData === undefined) {
    setResult('Resposta vazia.');
    return;
  }

  if (typeof responseData === 'string') {
    setResult(responseData);
    return;
  }

  const list = Array.isArray(responseData) ? responseData : [responseData];
  list.forEach((item) => {
    if (!item || typeof item !== 'object') {
      const card = buildMessageCard(String(item));
      renderSection('Outras informacoes', '', [card]);
      return;
    }

    if (item.mensagem) {
      renderSection('Outras informacoes', '', [buildMessageCard(item.mensagem)]);
      return;
    }

    const category = detectCategory(item);
    const metaParts = [];
    if (item.status) metaParts.push(`Status: ${item.status}`);
    if (item.total !== undefined) metaParts.push(`Total: ${item.total}`);
    if (item.ordenacao) metaParts.push(`Ordenacao: ${item.ordenacao}`);
    if (Array.isArray(item.filtros) && item.filtros.length) {
      metaParts.push(`Filtros: ${item.filtros.join(', ')}`);
    }
    const metaText = metaParts.join(' • ');

    if (category === 'translado') {
      const cards = item.data.map(buildFlightCard);
      renderSection('Translado', metaText, cards, 'fixed-scroll');
      return;
    }

    if (category === 'hotel') {
      const cards = item.data.map(buildHotelCard);
      renderSection('Hotel', metaText, cards, 'fixed-scroll');
      return;
    }

    const cards = Array.isArray(item.data)
      ? item.data.map((entry) => buildMessageCard(JSON.stringify(entry)))
      : [buildMessageCard(JSON.stringify(item))];
    renderSection('Outras informacoes', metaText, cards);
  });
}

function setBusy(busy) {
  isSubmitting = busy;
  if (elements.submitBtn) {
    elements.submitBtn.disabled = busy;
    elements.submitBtn.textContent = busy ? 'Consultando...' : 'Consultar';
  }
  if (elements.closeBtn) elements.closeBtn.disabled = busy;
  if (elements.cancelBtn) elements.cancelBtn.disabled = busy;
  Object.values(elements.inputs).forEach((input) => {
    if (input) input.disabled = busy;
  });
}

function collectQuery() {
  const inputs = elements.inputs;
  return {
    origemCidade: inputs.origemCidade?.value || '',
    destinoCidade: inputs.destinoCidade?.value || '',
    dataIda: inputs.dataIda?.value || '',
    dataVolta: inputs.dataVolta?.value || '',
    origemAeroporto: inputs.origemAeroporto?.value || '',
    destinoAeroporto: inputs.destinoAeroporto?.value || '',
  };
}

function open() {
  if (!elements.modal) return;
  elements.modal.hidden = false;
  setStatus('');
  setBusy(false);
}

function close() {
  if (!elements.modal) return;
  elements.modal.hidden = true;
  setStatus('');
  setResult('');
}

async function submit() {
  if (isSubmitting) return;
  setStatus('Aguardando resposta...', 'loading');
  clearResult();
  setBusy(true);
  try {
    const responseData = await logisticsWebhookService.sendLogisticsWebhook(collectQuery());
    renderResponse(responseData);
    setStatus('Resposta recebida.', 'success');
  } catch (error) {
    setStatus(error?.message || 'Falha ao consultar webhook.', 'error');
  } finally {
    setBusy(false);
  }
}

export const LogisticsWebhookView = {
  initialize() {
    mapElements();
    if (!elements.modal) return;
    elements.openBtn?.addEventListener('click', open);
    elements.closeBtn?.addEventListener('click', close);
    elements.cancelBtn?.addEventListener('click', close);
    elements.submitBtn?.addEventListener('click', submit);
    window.addEventListener('keydown', (e) => {
      if (isSubmitting) return;
      if (e.key === 'Escape' && !elements.modal.hidden) close();
    });
  },
  open,
  close,
};
