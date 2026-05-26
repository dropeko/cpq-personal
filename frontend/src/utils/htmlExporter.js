import { runCalculations } from '../state/histogram/calculator.js';
import { runCalculations as runCronogramCalculations } from '../state/cronogram/calculator.js';

const SHIFT_LABELS = {
  both: 'Dia e Noite',
  day: 'Dia',
  night: 'Noite',
};

const ATTACHMENT_BASE_URL = resolveAttachmentBaseUrl();
const LOGO_DATA_URI = 'data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBzdGFuZGFsb25lPSJubyI/Pg0KPCFET0NUWVBFIHN2ZyBQVUJMSUMgIi0vL1czQy8vRFREIFNWRyAyMDAxMDkwNC8vRU4iDQogImh0dHA6Ly93d3cudzMub3JnL1RSLzIwMDEvUkVDLVNWRy0yMDAxMDkwNC9EVEQvc3ZnMTAuZHRkIj4NCjxzdmcgdmVyc2lvbj0iMS4wIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciDQogd2lkdGg9IjEwMzMuMDAwMDAwcHQiIGhlaWdodD0iOTgzLjAwMDAwMHB0IiB2aWV3Qm94PSIwIDAgMTAzMy4wMDAwMDAgOTgzLjAwMDAwMCINCiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJ4TWlkWU1pZCBtZWV0Ij4NCg0KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMC4wMDAwMDAsOTgzLjAwMDAwMCkgc2NhbGUoMC4xMDAwMDAsLTAuMTAwMDAwKSINCmZpbGw9IiMwMDAwMDAiIHN0cm9rZT0ibm9uZSI+DQo8cGF0aCBkPSJNNDg5NSA5ODI0IGMtNDEzIC0xNyAtMTAwNCAtODIgLTE0MzEgLTE1OSAtODUxIC0xNTMgLTE1NzIgLTM4Nw0KLTIxNTQgLTcwMCAtNDM0IC0yMzMgLTc0MSAtNTA3IC05MjQgLTgyNCAtMTE5IC0yMDcgLTE1NyAtMzQyIC0yMjUgLTgxNiAtMTc5DQotMTIzOCAtMjAzIC0yNjg2IC03MSAtNDM2NSA1MiAtNjU1IDc0IC03NjEgMjExIC0xMDMxIDMxNyAtNjIzIDEwMDggLTExMTYNCjIwMzQgLTE0NTIgNDk3IC0xNjMgODY5IC0yNTMgMTQwNyAtMzQxIDYwMyAtOTkgOTc5IC0xMzAgMTU3OCAtMTMwIDM5NiAwIDUzMA0KNyA5MDUgNDUgOTI2IDk0IDE3NzkgMzM0IDI1MjUgNzA4IDQzNyAyMjAgNjg3IDM4OCA5MjEgNjIxIDM0MyAzNDEgNTMyIDczOQ0KNTkzIDEyNTEgMzkgMzE2IDYwIDEwNDkgNTkgMjAxOSAwIDE0NDEgLTU1IDI1OTcgLTEzOCAyOTQ3IC0xMTIgNDY5IC00NTcgOTIxDQotOTU1IDEyNDkgLTIxMyAxNDAgLTQzNCAyNDcgLTgyNSAzOTcgLTgxMyAzMTEgLTE3MDYgNTA1IC0yNjIwIDU2NyAtMTY3IDExDQotNzM0IDIwIC04OTAgMTR6IG04NDUgLTQ3NCBjNzMzIC01MCAxNDEzIC0xODMgMjA5MCAtNDA5IDYwNCAtMjAyIDEwMDYgLTQwMA0KMTI4NSAtNjMyIDMzOCAtMjgzIDU1NCAtNjI2IDYyNSAtOTk2IDQ1IC0yMzEgNzYgLTgxOSA5MSAtMTcyMyAxOSAtMTEyNCAtNw0KLTI0NjMgLTU3IC0yODU1IC04OCAtNzA1IC00NjIgLTExNDMgLTEzNDkgLTE1ODAgLTQ2NiAtMjI5IC05NDQgLTM5MiAtMTQ3MA0KLTQ5OSAtNTQwIC0xMTAgLTk2MCAtMTU1IC0xNTI1IC0xNjEgLTU3NCAtNyAtMTA3MCAyOCAtMTU2NSAxMTEgLTcwNSAxMTgNCi0xMjM1IDI1OCAtMTc0NiA0NjIgLTg3OCAzNTEgLTEzODEgODYyIC0xNDkzIDE1MjAgLTE3IDk0IC01NiA1NDYgLTgxIDkxNw0KLTc5IDEyMDEgLTcwIDI0MDYgMjYgMzIzNSAyNyAyMzUgODYgNjU2IDEwNSA3NTUgNDkgMjQ1IDE2NCA0NTQgMzU5IDY1MSAxODANCjE4MiAzOTggMzMwIDczNSA0OTggMjc5IDEzOSA1MDggMjI3IDg4OCAzNDIgNzExIDIxNSAxMzc1IDMyNSAyMjgyIDM3OCAxMDUgNg0KNjQzIC0zIDgwMCAtMTR6Ii8+DQo8cGF0aCBkPSJNMTI1MCA2NjcwIGwwIC00ODAgNTIzIDIgNTIyIDMgMyA0NzggMiA0NzcgLTUyNSAwIC01MjUgMCAwIC00ODB6Ii8+DQo8cGF0aCBkPSJNMzYxMyA3MTM5IGMtNDg3IC00NyAtOTI1IC00OTUgLTEwMjQgLTEwNDkgLTIxIC0xMTQgLTE2IC0zNDUgOQ0KLTQ1NiA1NSAtMjQ0IDE1NiAtNDEwIDM1NyAtNTg3IDE4NiAtMTY0IDg2MCAtNzE5IDEwNTAgLTg2NCAxNjMgLTEyNCAyMzkNCi0yMTYgMjc1IC0zMzIgMjMgLTcxIDE2IC0xMjMgLTE5IC0xNTUgLTUwIC00NSAtNDcgLTQ1IC05ODYgLTQ2IGwtODkwIDAgMzANCi0yOSBjMTcgLTE2IDI2OCAtMjI3IDU1OSAtNDcwIGw1MjggLTQ0MSA4MyAtMjUgYzM3NCAtMTE0IDc2OCAtNzEgMTA4MCAxMTkNCjIyOSAxMzggMzkzIDMzMyA1MDEgNTkxIDIwIDUwIDQwIDkzIDQ0IDk4IDMgNCAyMSAtMzAgMzggLTc2IDY1IC0xNzEgMjU2DQotNDEzIDQyOCAtNTQzIDEwMyAtNzcgMjI5IC0xNDIgMzExIC0xNTkgNTUgLTEyIDE5MCAtMTUgNzI2IC0xNSA0NDMgMCA2NTYgMw0KNjUyIDEwIC00IDYgLTI1NyAyMTEgLTU2MyA0NTcgLTMwNiAyNDUgLTU2NSA0NTUgLTU3NCA0NjcgLTE3IDIwIC0xOCA5MSAtMTUNCjExNzYgbDIgMTE1NSAyNCA1MiBjMjcgNjIgOTIgMTI1IDE0NyAxNDQgMzIgMTEgMTY2IDE0IDcxOSAxNCBsNjgwIDAgNDkgLTI0DQpjMjcgLTEzIDY3IC00MiA4OCAtNjQgNzIgLTc1IDY5IC0xNiA2NSAtMTIyMyAtMiAtOTQ1IC01IC0xMDg1IC0xOCAtMTEyOSAtMzANCi05NCAtNTEgLTExNSAtMTAwIC05NiAtMTMgNSAtMjQyIDE3NiAtNTA5IDM4MCAtNDU5IDM1MSAtNDg2IDM3MCAtNTAyIDM1Mw0KLTQyIC00MiAtNTM2IC02NDcgLTUzMyAtNjUyIDUgLTkgMTI0OSAtOTYxIDEyOTggLTk5NCBsNDIgLTI4IDMwNSA2IGMzMjQgNw0KNDAyIDE2IDUxMCA1OSAyMjcgOTIgNDAxIDI4OSA0NzIgNTM0IGwyMyA3OCAwIDE1NTUgMCAxNTU1IC0yNCA1OCBjLTU1IDEzOQ0KLTIxNSAzMjkgLTM1MSA0MTggLTE0NCA5NSAtMzE5IDE2MiAtNDY4IDE3OSAtMTIwIDE0IC0yMDc2IDEzIC0yMTYxIDAgLTI4Mw0KLTQ2IC01NTkgLTI1OSAtNzAwIC01MzkgLTYyIC0xMjIgLTYxIC05NCAtNjEgLTEyNDYgbDAgLTEwNTAgLTIyIDM1IGMtMTI3DQoyMDggLTI0NyAzNTUgLTQwMCA0OTAgLTEzMiAxMTcgLTQzMiAzNTYgLTcxMyA1NjcgLTM1MyAyNjQgLTUwOCAzOTcgLTU1MSA0NjkNCi02MiAxMDUgLTIgMjQ1IDEyNSAyOTAgMjcgMTAgMTU5IDEzIDU1MyAxNCBsNTE4IDAgMjkgMjggYzE4IDE2IDU0IDc5IDg5IDE1Nw0KMzMgNzIgMTI3IDI3NSAyMTEgNDUxIDgzIDE3NyAxNTEgMzI3IDE1MSAzMzMgMCAxMyAtMTQ1MSAxNCAtMTU4NyAweiIvPg0KPHBhdGggZD0iTTEyNjAgNDI0MCBsMCAtMTUzMCA1MjMgMiA1MjIgMyAzIDE1MjggMiAxNTI3IC01MjUgMCAtNTI1IDAgMA0KLTE1MzB6Ii8+DQo8L2c+DQo8L3N2Zz4NCg==';

function resolveAttachmentBaseUrl() {
  if (typeof window === 'undefined') return '';
  const globalOverride = window.__CPQ_API_BASE_URL || window.__API_BASE_URL;
  if (typeof globalOverride === 'string' && globalOverride.trim()) {
    return globalOverride.trim().replace(/\/+$/, '');
  }

  const { protocol, hostname, port, origin } = window.location;
  const isLoopbackHost = hostname === 'localhost'
    || hostname === '127.0.0.1'
    || hostname === '[::1]';

  if (port === '8080') {
    return isLoopbackHost
      ? `${protocol}//${hostname}:3000`
      : `${origin}/api`;
  }

  if (port === '3000') {
    return origin;
  }

  return `${origin}/api`;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeText(value, fallback = '-') {
  const text = String(value || '').trim();
  return text ? text : fallback;
}

function money(value) {
  return (Number(value) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatNumber(value, digits = 2) {
  return (Number(value) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('pt-BR');
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR');
}

function formatPct(value) {
  const num = Number(value) || 0;
  return `${formatNumber(num, 2)}%`;
}

function detailLine(label, value, formatter = (v) => v) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && value === 0) return '';
  if (value === '') return '';
  return `<div><span class="label-inline">${escapeHtml(label)}:</span> ${escapeHtml(formatter(value))}</div>`;
}

function buildStack(lines, emptyLabel = 'Sem dados') {
  const safeLines = lines.filter(Boolean);
  if (!safeLines.length) {
    return `<div class="cell-stack muted">${escapeHtml(emptyLabel)}</div>`;
  }
  return `<div class="cell-stack">${safeLines.join('')}</div>`;
}

function formatGeneralLogDetails(item = {}) {
  const meta = item.meta || {};
  if (item.type === 'vehicle') {
    return [
      detailLine('Qtd', meta.count, (v) => formatNumber(v, 0)),
      detailLine('Dias', meta.days, (v) => formatNumber(v, 0)),
      detailLine('Diaria', meta.daily, (v) => `R$ ${money(v)}`),
      detailLine('Km/dia', meta.kmPerDay, (v) => formatNumber(v, 0)),
      detailLine('Consumo', meta.consumption, (v) => formatNumber(v, 2)),
      detailLine('Combustivel', meta.fuelPrice, (v) => `R$ ${money(v)}`),
    ].filter(Boolean).join('') || '-';
  }
  if (['plane', 'bus', 'uber'].includes(item.type)) {
    return [
      detailLine('Ida', meta.go, (v) => `R$ ${money(v)}`),
      detailLine('Volta', meta.back, (v) => `R$ ${money(v)}`),
    ].filter(Boolean).join('') || '-';
  }
  if (item.type === 'other' && meta && Object.keys(meta).length) {
    return Object.entries(meta)
      .map(([key, value]) => detailLine(key, value))
      .filter(Boolean)
      .join('') || '-';
  }
  return '-';
}

function resolveOwner(owner) {
  if (!owner) return '-';
  if (typeof owner === 'string') return owner;
  if (owner.name) return owner.name;
  if (owner.firstName || owner.lastName) {
    return [owner.firstName, owner.lastName].filter(Boolean).join(' ');
  }
  if (owner.email) return owner.email;
  return '-';
}

function normalizeAttachments(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((attachment) => {
    if (!attachment) return null;
    if (typeof attachment === 'string') {
      return { type: 'image', url: attachment };
    }
    const url = attachment.url || attachment.path || attachment.href || '';
    if (!url) return null;
    const mime = attachment.mime || attachment.mimetype || '';
    const type = attachment.type || (String(mime).startsWith('image/') ? 'image' : 'file');
    return {
      type,
      url,
      name: attachment.name || attachment.filename || '',
      size: attachment.size || 0,
      mime,
    };
  }).filter(Boolean);
}

function resolveAttachmentUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const normalizedUrl = url.startsWith('/') ? url : `/${url}`;
  if (ATTACHMENT_BASE_URL.endsWith('/api') && normalizedUrl.startsWith('/api/')) {
    return `${ATTACHMENT_BASE_URL}${normalizedUrl.slice(4)}`;
  }
  return `${ATTACHMENT_BASE_URL}${normalizedUrl}`;
}

function isImageAttachment(attachment) {
  if (!attachment) return false;
  if (attachment.type === 'image') return true;
  const mime = String(attachment.mime || '');
  if (mime.startsWith('image/')) return true;
  const url = String(attachment.url || '');
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(url);
}

function normalizeInteractionNotes(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  let counter = 1;
  const makeId = () => {
    let id;
    do {
      id = `note_${Date.now().toString(36)}_${counter++}`;
    } while (seen.has(id));
    seen.add(id);
    return id;
  };
  return list.map((note) => {
    const rawId = String(note?.id || '').trim();
    const id = rawId && !seen.has(rawId) ? rawId : makeId();
    seen.add(id);
    const author = String(note?.author || note?.user || '').trim() || 'Usuario';
    const content = String(note?.content || note?.text || note?.note || '').trim();
    const attachments = normalizeAttachments(note?.attachments || note?.files || note?.images);
    const hasAttachments = attachments.length > 0;
    if (!content && !hasAttachments) return null;
    const createdAt = note?.createdAt || note?.date || new Date().toISOString();
    const isLesson = Boolean(note?.isLesson || note?.lesson || note?.tag === 'lesson' || note?.type === 'lesson');
    return {
      id,
      author,
      content,
      createdAt,
      isLesson,
      attachments,
    };
  }).filter(Boolean);
}

function buildInteractionNotesBlock(notes) {
  const list = Array.isArray(notes) ? notes : [];
  const cards = list.map((note) => {
    const content = String(note?.content || '').trim();
    const createdAt = formatDateTime(note?.createdAt);
    const attachments = Array.isArray(note?.attachments) ? note.attachments : [];
    const images = attachments
      .filter(isImageAttachment)
      .map((attachment) => {
        const src = resolveAttachmentUrl(attachment.url);
        if (!src) return '';
        const alt = attachment.name ? `Imagem: ${attachment.name}` : 'Imagem anexada';
        return `<img class="interaction-note-image" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />`;
      })
      .filter(Boolean)
      .join('');

    return `
      <div class="interaction-note-card">
        <div class="interaction-note-meta">
          <span class="interaction-note-author">${escapeHtml(note?.author || 'Usuario')}</span>
          ${note?.isLesson ? '<span class="interaction-note-tag">Licao aprendida</span>' : ''}
          ${createdAt ? `<span class="interaction-note-date">${escapeHtml(createdAt)}</span>` : ''}
        </div>
        ${content ? `<div class="interaction-note-body">${escapeHtml(content)}</div>` : ''}
        ${images ? `<div class="interaction-note-attachments">${images}</div>` : ''}
      </div>
    `;
  }).join('');

  if (!cards) {
    return `
      <section class="section">
        <h2>Registros de interacao</h2>
        <div class="muted note">Sem registros de interacao.</div>
      </section>
    `;
  }

  return `
    <section class="section">
      <h2>Registros de interacao</h2>
      <div class="interaction-notes">
        ${cards}
      </div>
    </section>
  `;
}

export function buildHistogramHtml(currentState) {
  const derived = runCalculations(currentState);
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const costs = version.costs || {};
  const grid = version.grid || {};

  const title = safeText(currentState.business?.title || version.title || 'Cotacao');
  const client = safeText(currentState.business?.client || 'Cliente');
  const responsible = safeText(resolveOwner(currentState.owner), 'Responsavel');
  const createdAt = formatDate(currentState.date);
  const versionLabel = `V${(currentState.selectedVersionIndex || 0) + 1}${version.title ? ` - ${version.title}` : ''}`;
  const shiftLabel = SHIFT_LABELS[grid.shiftMode] || SHIFT_LABELS.both;

  const rowsCount = Object.keys(grid.rows || {}).length;
  const columnsCount = Array.isArray(grid.columns) ? grid.columns.length : 0;
  const additional = derived.additionalInfo || {};

  const pricingMode = derived.pricingMode === 'daily' ? 'Diaria' : 'Fechado';
  const pricingDays = Number.isFinite(derived.pricingDays) ? derived.pricingDays : 1;
  const finalPrice = Number.isFinite(derived.pricingTotal)
    ? derived.pricingTotal
    : (Number.isFinite(derived.saleTotal) ? derived.saleTotal : derived.grandTotal);
  const finalLabel = derived.pricingMode === 'daily'
    ? `Preco final (x${pricingDays} diaria)`
    : 'Preco final';

  const logisticsTotal = (Number(derived.logisticsTotal) || 0) + (Number(derived.generalLogisticsTotal) || 0);

  const summaryCards = [
    { label: 'Mao de obra', value: derived.laborTotal },
    { label: 'Logistica', value: logisticsTotal },
    { label: 'Outros custos', value: derived.otherCostsTotal },
    { label: 'Total de custos', value: derived.grandTotal },
    { label: 'Preco base (venda)', value: derived.saleTotal },
    { label: finalLabel, value: finalPrice },
  ];

  const laborBreakdown = [...(derived.laborBreakdown || [])];
  const laborRows = laborBreakdown.length
    ? laborBreakdown.map((item) => `
      <tr>
        <td>${escapeHtml(safeText(item.func, 'Funcao'))}</td>
        <td>${escapeHtml(safeText(item.regime, 'CLT'))}</td>
        <td class="num">${formatNumber(item.hours, 2)}</td>
        <td class="num">R$ ${money(item.rate)}</td>
        <td class="num">R$ ${money(item.cost)}</td>
        <td class="num">R$ ${money(item.charges)}</td>
        <td class="num">R$ ${money(item.total)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="7" class="muted">Sem itens de mao de obra.</td></tr>';

  const logisticsBreakdown = [...(derived.logisticsBreakdown || [])];
  const logisticsRows = logisticsBreakdown.length
    ? logisticsBreakdown.map((item) => `
      <tr>
        <td>${escapeHtml(safeText(item.func, 'Funcao'))}</td>
        <td class="num">R$ ${money(item.vSub)}</td>
        <td class="num">R$ ${money(item.transSub)}</td>
        <td class="num">R$ ${money(item.lSub)}</td>
        <td class="num">R$ ${money(item.fSub)}</td>
        <td class="num">R$ ${money(item.indivSub)}</td>
        <td class="num">R$ ${money(item.sub)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="7" class="muted">Sem itens de logistica individual.</td></tr>';

  const generalLogistics = [...(derived.generalLogisticsBreakdown || [])];
  const generalLogRows = generalLogistics.length
    ? generalLogistics.map((item) => `
      <tr>
        <td>${escapeHtml(safeText(item.label, 'Item'))}</td>
        <td>${escapeHtml(safeText(item.type, '-'))}</td>
        <td>${buildStack([formatGeneralLogDetails(item)], 'Sem detalhes')}</td>
        <td class="num">R$ ${money(item.subtotal)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="4" class="muted">Sem itens de logistica geral.</td></tr>';

  const otherCosts = Array.isArray(costs.otherCosts) ? costs.otherCosts : [];
  const rateio = Array.isArray(costs.rateio) ? costs.rateio : [];
  const combinedOtherCosts = [
    ...otherCosts.map(item => ({ ...item, type: 'Item' })),
    ...rateio.map(item => ({
      itemName: item.description || 'Rateio',
      qty: 1,
      unitPrice: Number(item.value) || 0,
      category: 'Rateio',
      type: 'Rateio',
    })),
  ];
  const otherCostRows = combinedOtherCosts.length
    ? combinedOtherCosts.map((item) => {
      const qty = Number(item.qty) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      const subtotal = qty * unitPrice;
      return `
        <tr>
          <td>${escapeHtml(safeText(item.itemName || item.item, 'Item'))}</td>
          <td>${escapeHtml(safeText(item.category, '-'))}</td>
          <td>${escapeHtml(safeText(item.type, 'Item'))}</td>
          <td class="num">${formatNumber(qty, 2)}</td>
          <td class="num">R$ ${money(unitPrice)}</td>
          <td class="num">R$ ${money(subtotal)}</td>
        </tr>
      `;
    }).join('')
    : '<tr><td colspan="6" class="muted">Sem itens de outros custos.</td></tr>';

  const description = safeText(version.description || currentState.description, '');
  const descriptionBlock = description
    ? `
      <section class="section">
        <h2>Observacoes</h2>
        <div class="note">${escapeHtml(description)}</div>
      </section>
    `
    : '';

  const interactionNotes = normalizeInteractionNotes(
    version.interactionNotes
    || version.interactions
    || version.notes
    || version.others?.interactionNotes
  );
  const interactionNotesBlock = buildInteractionNotesBlock(interactionNotes);

  const rowLog = costs.rowLog || {};
  const logDetails = Object.entries(rowLog).map(([funcName, logData]) => {
    const workers = Number(grid.rows?.[funcName]?.workers) || 0;
    const days = Number(grid.rows?.[funcName]?.days) || 0;
    const veh = logData?.veh || {};
    const vehRent = (Number(veh.days) || 0) * (Number(veh.daily) || 0);
    const vehFuel = (() => {
      const km = (Number(veh.kmPerDay) || 0) * (Number(veh.days) || 0);
      const cons = Number(veh.consumption) || 0;
      const fp = Number(veh.fuelPrice) || 0;
      return km > 0 && cons > 0 && fp > 0 ? (km / cons) * fp : 0;
    })();
    const vehTotal = vehRent + vehFuel;

    const trans = logData?.trans || {};
    const plane = trans.plane?.enabled ? (Number(trans.plane.go) || 0) + (Number(trans.plane.back) || 0) : 0;
    const bus = trans.bus?.enabled ? (Number(trans.bus.go) || 0) + (Number(trans.bus.back) || 0) : 0;
    const uber = trans.uber?.enabled ? (Number(trans.uber.go) || 0) + (Number(trans.uber.back) || 0) : 0;
    const car = trans.car?.enabled ? (() => {
      const dist = (Number(trans.car.kmGo) || 0) + (Number(trans.car.kmBack) || 0);
      const rent = (Number(trans.car.days) || 0) * (Number(trans.car.daily) || 0);
      const cons = Number(trans.car.consumption) || 0;
      const fp = Number(trans.car.fuelPrice) || 0;
      const fuel = dist > 0 && cons > 0 && fp > 0 ? (dist / cons) * fp : 0;
      return rent + fuel;
    })() : 0;
    const transBase = plane + bus + uber + car;
    const transTotal = transBase * workers;

    const lod = logData?.lod || {};
    const lodBase = (Number(lod.days) || 0) * (Number(lod.daily) || 0);
    const lodTotal = lodBase * workers;

    const food = logData?.food || {};
    const foodBase = (Number(food.days) || 0) * (Number(food.daily) || 0);
    const foodTotal = foodBase * workers;

    const indiv = logData?.indiv || {};
    const indivBase =
      (Number(indiv.epiValue) || 0) +
      (Number(indiv.life) || 0) +
      (Number(indiv.health) || 0) +
      (Number(indiv.laundry) || 0);
    const indivTotal = indivBase * workers * days;

    const subtotal = vehTotal + transTotal + lodTotal + foodTotal + indivTotal;
    const hasData = [vehTotal, transBase, lodBase, foodBase, indivBase].some((val) => Number(val) > 0);

    return {
      funcName,
      workers,
      veh,
      vehRent,
      vehFuel,
      vehTotal,
      plane,
      bus,
      uber,
      car,
      transBase,
      transTotal,
      lod,
      lodBase,
      lodTotal,
      food,
      foodBase,
      foodTotal,
      indiv,
      indivBase,
      indivTotal,
      subtotal,
      hasData,
    };
  }).filter((item) => item.hasData);

  const logDetailRows = logDetails.length
    ? logDetails.map((item) => {
      const vehStack = buildStack([
        detailLine('Dias', item.veh?.days, (v) => formatNumber(v, 0)),
        detailLine('Diaria', item.veh?.daily, (v) => `R$ ${money(v)}`),
        detailLine('Aluguel', item.vehRent, (v) => `R$ ${money(v)}`),
        detailLine('Km/dia', item.veh?.kmPerDay, (v) => formatNumber(v, 0)),
        detailLine('Consumo', item.veh?.consumption, (v) => formatNumber(v, 2)),
        detailLine('Combustivel', item.vehFuel, (v) => `R$ ${money(v)}`),
        detailLine('Total', item.vehTotal, (v) => `R$ ${money(v)}`),
      ]);
      const transStack = buildStack([
        detailLine('Aviao', item.plane, (v) => `R$ ${money(v)}`),
        detailLine('Onibus', item.bus, (v) => `R$ ${money(v)}`),
        detailLine('Uber', item.uber, (v) => `R$ ${money(v)}`),
        detailLine('Carro', item.car, (v) => `R$ ${money(v)}`),
        detailLine('Base', item.transBase, (v) => `R$ ${money(v)}`),
        detailLine('Total', item.transTotal, (v) => `R$ ${money(v)}`),
      ]);
      const lodStack = buildStack([
        detailLine('Dias', item.lod?.days, (v) => formatNumber(v, 0)),
        detailLine('Diaria', item.lod?.daily, (v) => `R$ ${money(v)}`),
        detailLine('Base', item.lodBase, (v) => `R$ ${money(v)}`),
        detailLine('Total', item.lodTotal, (v) => `R$ ${money(v)}`),
      ]);
      const foodStack = buildStack([
        detailLine('Dias', item.food?.days, (v) => formatNumber(v, 0)),
        detailLine('Diaria', item.food?.daily, (v) => `R$ ${money(v)}`),
        detailLine('Base', item.foodBase, (v) => `R$ ${money(v)}`),
        detailLine('Total', item.foodTotal, (v) => `R$ ${money(v)}`),
      ]);
      const indivStack = buildStack([
        detailLine('EPI', item.indiv?.epiValue, (v) => `R$ ${money(v)}`),
        detailLine('Vida', item.indiv?.life, (v) => `R$ ${money(v)}`),
        detailLine('Saude', item.indiv?.health, (v) => `R$ ${money(v)}`),
        detailLine('Lavanderia', item.indiv?.laundry, (v) => `R$ ${money(v)}`),
        detailLine('Base', item.indivBase, (v) => `R$ ${money(v)}`),
        detailLine('Total', item.indivTotal, (v) => `R$ ${money(v)}`),
      ]);

      return `
        <tr>
          <td>${escapeHtml(safeText(item.funcName, 'Funcao'))}</td>
          <td class="num">${formatNumber(item.workers, 0)}</td>
          <td>${vehStack}</td>
          <td>${transStack}</td>
          <td>${lodStack}</td>
          <td>${foodStack}</td>
          <td>${indivStack}</td>
          <td class="num">R$ ${money(item.subtotal)}</td>
        </tr>
      `;
    }).join('')
    : '<tr><td colspan="8" class="muted">Sem detalhes de logistica individual.</td></tr>';

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Formacao de Preco - ${escapeHtml(title)}</title>
    <style>
      @page { size: A4; margin: 16mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; }
      body {
        font-family: "Segoe UI", Arial, sans-serif;
        font-size: 11px;
        color: #0f172a;
        background: #f1f5f9;
      }
      .page {
        width: 210mm;
        min-height: 297mm;
        margin: 0 auto;
        padding: 16mm;
        background: #ffffff;
      }
      .header {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        border-bottom: 2px solid #0f172a;
        padding-bottom: 12px;
        margin-bottom: 16px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .brand-logo {
        height: 38px;
        width: auto;
      }
      .brand-title {
        font-size: 18px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 1px;
      }
      .brand-sub {
        margin-top: 4px;
        font-size: 12px;
        color: #475569;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 18px;
        font-size: 10px;
      }
      .meta-grid .label {
        display: block;
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #64748b;
      }
      .badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        background: #e2e8f0;
        font-size: 9px;
        letter-spacing: 0.3px;
      }
      .section {
        margin-top: 18px;
      }
      .section h2 {
        margin: 0 0 8px 0;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.8px;
        border-left: 3px solid #0f172a;
        padding-left: 8px;
      }
      .summary-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .summary-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
      }
      .summary-label {
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #64748b;
      }
      .summary-value {
        margin-top: 4px;
        font-size: 15px;
        font-weight: 700;
        color: #0f172a;
      }
      .cell-stack {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .label-inline {
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.3px;
        color: #64748b;
        margin-right: 4px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 8px;
        font-size: 10px;
      }
      th, td {
        border: 1px solid #e2e8f0;
        padding: 6px 8px;
        text-align: left;
        vertical-align: top;
      }
      thead th {
        background: #0f172a;
        color: #ffffff;
        text-transform: uppercase;
        font-size: 9px;
        letter-spacing: 0.5px;
      }
      tbody tr:nth-child(even) {
        background: #f8fafc;
      }
      td.num {
        text-align: right;
        white-space: nowrap;
      }
      .muted {
        color: #94a3b8;
        font-style: italic;
        text-align: center;
      }
      .note {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
        white-space: pre-wrap;
      }
      .interaction-notes {
        display: grid;
        gap: 10px;
      }
      .interaction-note-card {
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
        background: #ffffff;
      }
      .interaction-note-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.4px;
        color: #64748b;
      }
      .interaction-note-author {
        font-weight: 700;
        color: #0f172a;
      }
      .interaction-note-tag {
        padding: 2px 6px;
        border-radius: 999px;
        background: #fee2e2;
        color: #991b1b;
        font-weight: 700;
        letter-spacing: 0.3px;
      }
      .interaction-note-body {
        margin-top: 6px;
        white-space: pre-wrap;
      }
      .interaction-note-attachments {
        margin-top: 8px;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 8px;
      }
      .interaction-note-image {
        width: 100%;
        height: auto;
        border-radius: 6px;
        border: 1px solid #e2e8f0;
        object-fit: cover;
      }
      .footer {
        margin-top: 20px;
        font-size: 9px;
        color: #64748b;
        display: flex;
        justify-content: space-between;
      }
      @media print {
        body { background: #ffffff; }
        .page { margin: 0; }
      }
    </style>
  </head>
  <body>
    <div class="page">
      <header class="header">
        <div class="brand">
          <img class="brand-logo" src="${LOGO_DATA_URI}" alt="ISQ Brasil" />
          <div>
            <div class="brand-title">Formacao de Preco</div>
            <div class="brand-sub">${escapeHtml(title)}</div>
          </div>
        </div>
        <div class="meta-grid">
          <div><span class="label">Cliente</span>${escapeHtml(client)}</div>
          <div><span class="label">Responsavel</span>${escapeHtml(responsible)}</div>
          <div><span class="label">Data</span>${escapeHtml(createdAt)}</div>
          <div><span class="label">Versao</span>${escapeHtml(versionLabel)}</div>
          <div><span class="label">Turnos</span>${escapeHtml(shiftLabel)}</div>
          <div><span class="label">Base</span>${escapeHtml(formatDate(grid.baseDate))}</div>
          <div><span class="label">Linhas</span>${rowsCount}</div>
          <div><span class="label">Dias</span>${columnsCount}</div>
          <div><span class="label">Modo de preco</span>${escapeHtml(pricingMode)}</div>
          <div><span class="label">Adicional</span>${escapeHtml(safeText(additional.label, 'N/A'))}</div>
        </div>
      </header>

      <section class="section">
        <h2>Resumo</h2>
        <div class="summary-grid">
          ${summaryCards.map(card => `
            <div class="summary-card">
              <div class="summary-label">${escapeHtml(card.label)}</div>
              <div class="summary-value">R$ ${money(card.value)}</div>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="section">
        <h2>Resumo financeiro</h2>
        <table>
          <tbody>
            <tr>
              <th>Custo direto</th>
              <td class="num">R$ ${money(derived.directCost)}</td>
              <th>Custo indireto</th>
              <td class="num">R$ ${money(derived.indirectCost)}</td>
            </tr>
            <tr>
              <th>BDI ISQ</th>
              <td class="num">${formatPct(derived.bdiIsqPercentage)}</td>
              <th>Valor BDI ISQ</th>
              <td class="num">R$ ${money(derived.bdiIsqValue)}</td>
            </tr>
            <tr>
              <th>BDI TER</th>
              <td class="num">${formatPct(derived.bdiTerPercentage)}</td>
              <th>Valor BDI TER</th>
              <td class="num">R$ ${money(derived.bdiTerValue)}</td>
            </tr>
            <tr>
              <th>PIS (taxa)</th>
              <td class="num">${formatPct(derived.pisTax)}</td>
              <th>Recuperacao PIS</th>
              <td class="num">R$ ${money(derived.pisRec)}</td>
            </tr>
            <tr>
              <th>Portal (taxa)</th>
              <td class="num">${formatPct(derived.portalTax)}</td>
              <th>Valor portal</th>
              <td class="num">R$ ${money(derived.portalCost)}</td>
            </tr>
            <tr>
              <th>Preco base (venda)</th>
              <td class="num">R$ ${money(derived.saleTotal)}</td>
              <th>${escapeHtml(finalLabel)}</th>
              <td class="num">R$ ${money(finalPrice)}</td>
            </tr>
            <tr>
              <th>Receita liquida</th>
              <td class="num">R$ ${money(derived.netRevenue)}</td>
              <th>Margem</th>
              <td class="num">${formatPct((Number(derived.marginPct) || 0) * 100)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Mao de obra</h2>
        <table>
          <thead>
            <tr>
              <th>Funcao</th>
              <th>Regime</th>
              <th>Horas</th>
              <th>Valor hora</th>
              <th>Custo</th>
              <th>Encargos</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${laborRows}
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Logistica individual</h2>
        <table>
          <thead>
            <tr>
              <th>Funcao</th>
              <th>Veiculo</th>
              <th>Transporte</th>
              <th>Hospedagem</th>
              <th>Alimentacao</th>
              <th>Itens indiv.</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${logisticsRows}
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Logistica detalhada (individual)</h2>
        <table>
          <thead>
            <tr>
              <th>Funcao</th>
              <th>Colab</th>
              <th>Veiculo</th>
              <th>Transporte</th>
              <th>Hospedagem</th>
              <th>Alimentacao</th>
              <th>Itens indiv.</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${logDetailRows}
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Logistica geral</h2>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Tipo</th>
              <th>Detalhes</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${generalLogRows}
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Outros custos</h2>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Categoria</th>
              <th>Tipo</th>
              <th>Qtde</th>
              <th>Unitario</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${otherCostRows}
          </tbody>
        </table>
      </section>

      ${descriptionBlock}

      ${interactionNotesBlock}

      <div class="footer">
        <div>Gerado em ${escapeHtml(formatDate(new Date()))}</div>
        <div class="badge">Cotacao ${escapeHtml(versionLabel)}</div>
      </div>
    </div>
  </body>
</html>
  `.trim();

  return html;
}

export function exportHistogramHtml(currentState) {
  const htmlString = buildHistogramHtml(currentState);
  const blob = new Blob([htmlString], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeTitle = String(currentState.business?.title || currentState.title || 'cotacao')
    .replace(/[^A-Za-z0-9-_ ]+/g, '')
    .trim() || 'cotacao';
  a.href = url;
  a.download = `${safeTitle}.cotacao.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildCronogramHtml(currentState) {
  const derived = runCronogramCalculations(currentState);
  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const costs = version.costs || {};
  const grid = version.grid || {};

  const title = safeText(currentState.business?.title || version.title || 'Cotacao');
  const client = safeText(currentState.business?.client || 'Cliente');
  const responsible = safeText(resolveOwner(currentState.owner), 'Responsavel');
  const createdAt = formatDate(currentState.date);
  const versionLabel = `V${(currentState.selectedVersionIndex || 0) + 1}${version.title ? ` - ${version.title}` : ''}`;

  const rowsCount = Array.isArray(grid.rows) ? grid.rows.length : 0;
  const columnsCount = Array.isArray(grid.cols)
    ? grid.cols.filter(col => col?.kind !== 'otherCost').length
    : 0;
  const additional = derived.additionalInfo || {};
  const hoursPerDay = Number(grid.hoursPerDay) || 8;

  const pricingMode = derived.pricingMode === 'daily' ? 'Diaria' : 'Fechado';
  const pricingDays = Number.isFinite(derived.pricingDays) ? derived.pricingDays : 1;
  const finalPrice = Number.isFinite(derived.pricingTotal)
    ? derived.pricingTotal
    : (Number.isFinite(derived.saleTotal) ? derived.saleTotal : derived.grandTotal);
  const finalLabel = derived.pricingMode === 'daily'
    ? `Preco final (x${pricingDays} diaria)`
    : 'Preco final';

  const logisticsTotal = (Number(derived.logisticsTotal) || 0) + (Number(derived.generalLogisticsTotal) || 0);

  const summaryCards = [
    { label: 'Mao de obra', value: derived.laborTotal },
    { label: 'Logistica', value: logisticsTotal },
    { label: 'Outros custos', value: derived.otherCostsTotal },
    { label: 'Total de custos', value: derived.grandTotal },
    { label: 'Preco base (venda)', value: derived.saleTotal },
    { label: finalLabel, value: finalPrice },
  ];

  const laborBreakdown = [...(derived.laborBreakdown || [])];
  const laborRows = laborBreakdown.length
    ? laborBreakdown.map((item) => `
      <tr>
        <td>${escapeHtml(safeText(item.func, 'Funcao'))}</td>
        <td>${escapeHtml(safeText(item.regime, 'CLT'))}</td>
        <td class="num">${formatNumber(item.hours, 2)}</td>
        <td class="num">R$ ${money(item.rate)}</td>
        <td class="num">R$ ${money(item.cost)}</td>
        <td class="num">R$ ${money(item.charges)}</td>
        <td class="num">R$ ${money(item.total)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="7" class="muted">Sem itens de mao de obra.</td></tr>';

  const logisticsBreakdown = [...(derived.logisticsBreakdown || [])];
  const logisticsRows = logisticsBreakdown.length
    ? logisticsBreakdown.map((item) => `
      <tr>
        <td>${escapeHtml(safeText(item.func, 'Funcao'))}</td>
        <td class="num">R$ ${money(item.vSub)}</td>
        <td class="num">R$ ${money(item.transSub)}</td>
        <td class="num">R$ ${money(item.lSub)}</td>
        <td class="num">R$ ${money(item.fSub)}</td>
        <td class="num">R$ ${money(item.indivSub)}</td>
        <td class="num">R$ ${money(item.sub)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="7" class="muted">Sem itens de logistica individual.</td></tr>';

  const generalLogistics = [...(derived.generalLogisticsBreakdown || [])];
  const generalLogRows = generalLogistics.length
    ? generalLogistics.map((item) => `
      <tr>
        <td>${escapeHtml(safeText(item.label, 'Item'))}</td>
        <td>${escapeHtml(safeText(item.type, '-'))}</td>
        <td>${buildStack([formatGeneralLogDetails(item)], 'Sem detalhes')}</td>
        <td class="num">R$ ${money(item.subtotal)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="4" class="muted">Sem itens de logistica geral.</td></tr>';

  const otherCosts = Array.isArray(costs.otherCosts) ? costs.otherCosts : [];
  const rateio = Array.isArray(costs.rateio) ? costs.rateio : [];
  const combinedOtherCosts = [
    ...otherCosts.map(item => ({ ...item, type: 'Item' })),
    ...rateio.map(item => ({
      itemName: item.description || 'Rateio',
      qty: 1,
      unitPrice: Number(item.value) || 0,
      category: 'Rateio',
      type: 'Rateio',
    })),
  ];
  const otherCostRows = combinedOtherCosts.length
    ? combinedOtherCosts.map((item) => {
      const qty = Number(item.qty) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      const subtotal = qty * unitPrice;
      return `
        <tr>
          <td>${escapeHtml(safeText(item.itemName || item.item, 'Item'))}</td>
          <td>${escapeHtml(safeText(item.category, '-'))}</td>
          <td>${escapeHtml(safeText(item.type, 'Item'))}</td>
          <td class="num">${formatNumber(qty, 2)}</td>
          <td class="num">R$ ${money(unitPrice)}</td>
          <td class="num">R$ ${money(subtotal)}</td>
        </tr>
      `;
    }).join('')
    : '<tr><td colspan="6" class="muted">Sem itens de outros custos.</td></tr>';

  const description = safeText(version.description || currentState.description, '');
  const descriptionBlock = description
    ? `
      <section class="section">
        <h2>Observacoes</h2>
        <div class="note">${escapeHtml(description)}</div>
      </section>
    `
    : '';

  const interactionNotes = normalizeInteractionNotes(
    version.interactionNotes
    || version.interactions
    || version.notes
    || version.others?.interactionNotes
  );
  const interactionNotesBlock = buildInteractionNotesBlock(interactionNotes);

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Formacao de Preco - ${escapeHtml(title)}</title>
    <style>
      @page { size: A4; margin: 16mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; }
      body {
        font-family: "Segoe UI", Arial, sans-serif;
        font-size: 11px;
        color: #0f172a;
        background: #f1f5f9;
      }
      .page {
        width: 210mm;
        min-height: 297mm;
        margin: 0 auto;
        padding: 16mm;
        background: #ffffff;
      }
      .header {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        border-bottom: 2px solid #0f172a;
        padding-bottom: 12px;
        margin-bottom: 16px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .brand-logo {
        height: 38px;
        width: auto;
      }
      .brand-title {
        font-size: 18px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 1px;
      }
      .brand-sub {
        margin-top: 4px;
        font-size: 12px;
        color: #475569;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 18px;
        font-size: 10px;
      }
      .meta-grid .label {
        display: block;
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #64748b;
      }
      .badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        background: #e2e8f0;
        font-size: 9px;
        letter-spacing: 0.3px;
      }
      .section {
        margin-top: 18px;
      }
      .section h2 {
        margin: 0 0 8px 0;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.8px;
        border-left: 3px solid #0f172a;
        padding-left: 8px;
      }
      .summary-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .summary-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
      }
      .summary-label {
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #64748b;
      }
      .summary-value {
        margin-top: 4px;
        font-size: 15px;
        font-weight: 700;
        color: #0f172a;
      }
      .cell-stack {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .label-inline {
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.3px;
        color: #64748b;
        margin-right: 4px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 8px;
        font-size: 10px;
      }
      th, td {
        border: 1px solid #e2e8f0;
        padding: 6px 8px;
        text-align: left;
        vertical-align: top;
      }
      thead th {
        background: #0f172a;
        color: #ffffff;
        text-transform: uppercase;
        font-size: 9px;
        letter-spacing: 0.5px;
      }
      tbody tr:nth-child(even) {
        background: #f8fafc;
      }
      td.num {
        text-align: right;
        white-space: nowrap;
      }
      .muted {
        color: #94a3b8;
        font-style: italic;
        text-align: center;
      }
      .note {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
        white-space: pre-wrap;
      }
      .interaction-notes {
        display: grid;
        gap: 10px;
      }
      .interaction-note-card {
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
        background: #ffffff;
      }
      .interaction-note-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.4px;
        color: #64748b;
      }
      .interaction-note-author {
        font-weight: 700;
        color: #0f172a;
      }
      .interaction-note-tag {
        padding: 2px 6px;
        border-radius: 999px;
        background: #fee2e2;
        color: #991b1b;
        font-weight: 700;
        letter-spacing: 0.3px;
      }
      .interaction-note-body {
        margin-top: 6px;
        white-space: pre-wrap;
      }
      .interaction-note-attachments {
        margin-top: 8px;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 8px;
      }
      .interaction-note-image {
        width: 100%;
        height: auto;
        border-radius: 6px;
        border: 1px solid #e2e8f0;
        object-fit: cover;
      }
      .footer {
        margin-top: 20px;
        font-size: 9px;
        color: #64748b;
        display: flex;
        justify-content: space-between;
      }
      @media print {
        body { background: #ffffff; }
        .page { margin: 0; }
      }
    </style>
  </head>
  <body>
    <div class="page">
      <header class="header">
        <div class="brand">
          <img class="brand-logo" src="${LOGO_DATA_URI}" alt="ISQ Brasil" />
          <div>
            <div class="brand-title">Formacao de Preco</div>
            <div class="brand-sub">${escapeHtml(title)}</div>
          </div>
        </div>
        <div class="meta-grid">
          <div><span class="label">Cliente</span>${escapeHtml(client)}</div>
          <div><span class="label">Responsavel</span>${escapeHtml(responsible)}</div>
          <div><span class="label">Data</span>${escapeHtml(createdAt)}</div>
          <div><span class="label">Versao</span>${escapeHtml(versionLabel)}</div>
          <div><span class="label">Base</span>${escapeHtml(formatDate(grid.baseDate))}</div>
          <div><span class="label">Horas/dia</span>${hoursPerDay}</div>
          <div><span class="label">Tarefas</span>${rowsCount}</div>
          <div><span class="label">Colaboradores</span>${columnsCount}</div>
          <div><span class="label">Modo de preco</span>${escapeHtml(pricingMode)}</div>
          <div><span class="label">Adicional</span>${escapeHtml(safeText(additional.label, 'N/A'))}</div>
        </div>
      </header>

      <section class="section">
        <h2>Resumo</h2>
        <div class="summary-grid">
          ${summaryCards.map(card => `
            <div class="summary-card">
              <div class="summary-label">${escapeHtml(card.label)}</div>
              <div class="summary-value">R$ ${money(card.value)}</div>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="section">
        <h2>Resumo financeiro</h2>
        <table>
          <tbody>
            <tr>
              <th>Custo direto</th>
              <td class="num">R$ ${money(derived.directCost)}</td>
              <th>Custo indireto</th>
              <td class="num">R$ ${money(derived.indirectCost)}</td>
            </tr>
            <tr>
              <th>BDI ISQ</th>
              <td class="num">${formatPct(derived.bdiIsqPercentage)}</td>
              <th>Valor BDI ISQ</th>
              <td class="num">R$ ${money(derived.bdiIsqValue)}</td>
            </tr>
            <tr>
              <th>BDI TER</th>
              <td class="num">${formatPct(derived.bdiTerPercentage)}</td>
              <th>Valor BDI TER</th>
              <td class="num">R$ ${money(derived.bdiTerValue)}</td>
            </tr>
            <tr>
              <th>PIS (taxa)</th>
              <td class="num">${formatPct(derived.pisTax)}</td>
              <th>Recuperacao PIS</th>
              <td class="num">R$ ${money(derived.pisRec)}</td>
            </tr>
            <tr>
              <th>Portal (taxa)</th>
              <td class="num">${formatPct(derived.portalTax)}</td>
              <th>Valor portal</th>
              <td class="num">R$ ${money(derived.portalCost)}</td>
            </tr>
            <tr>
              <th>Preco base (venda)</th>
              <td class="num">R$ ${money(derived.saleTotal)}</td>
              <th>${escapeHtml(finalLabel)}</th>
              <td class="num">R$ ${money(finalPrice)}</td>
            </tr>
            <tr>
              <th>Receita liquida</th>
              <td class="num">R$ ${money(derived.netRevenue)}</td>
              <th>Margem</th>
              <td class="num">${formatPct((Number(derived.marginPct) || 0) * 100)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Mao de obra</h2>
        <table>
          <thead>
            <tr>
              <th>Funcao</th>
              <th>Regime</th>
              <th>Horas</th>
              <th>Valor hora</th>
              <th>Custo</th>
              <th>Encargos</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${laborRows}
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Logistica individual</h2>
        <table>
          <thead>
            <tr>
              <th>Funcao</th>
              <th>Veiculo</th>
              <th>Transporte</th>
              <th>Hospedagem</th>
              <th>Alimentacao</th>
              <th>Itens indiv.</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${logisticsRows}
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Logistica geral</h2>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Tipo</th>
              <th>Detalhes</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${generalLogRows}
          </tbody>
        </table>
      </section>

      <section class="section">
        <h2>Outros custos</h2>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Categoria</th>
              <th>Tipo</th>
              <th>Qtde</th>
              <th>Unitario</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${otherCostRows}
          </tbody>
        </table>
      </section>

      ${descriptionBlock}

      ${interactionNotesBlock}

      <div class="footer">
        <div>Gerado em ${escapeHtml(formatDate(new Date()))}</div>
        <div class="badge">Cotacao ${escapeHtml(versionLabel)}</div>
      </div>
    </div>
  </body>
</html>
  `.trim();

  return html;
}

export function exportCronogramHtml(currentState) {
  const htmlString = buildCronogramHtml(currentState);
  const blob = new Blob([htmlString], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeTitle = String(currentState.business?.title || currentState.title || 'cotacao')
    .replace(/[^A-Za-z0-9-_ ]+/g, '')
    .trim() || 'cotacao';
  a.href = url;
  a.download = `${safeTitle}.cotacao.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildGenericQuoteHtml(currentState, type = 'documento') {
  const version = currentState?.versions?.[currentState?.selectedVersionIndex] || {};
  const title = safeText(currentState?.business?.title || version?.title || currentState?.title || 'Cotacao');
  const client = safeText(currentState?.business?.client || currentState?.client || 'Cliente');
  const responsible = safeText(resolveOwner(currentState?.owner), 'Responsavel');
  const createdAt = formatDate(currentState?.date || currentState?.createdAt);
  const versionLabel = `V${(currentState?.selectedVersionIndex || 0) + 1}${version?.title ? ` - ${version.title}` : ''}`;
  const safeType = safeText(type, 'documento');
  const rawState = escapeHtml(JSON.stringify(currentState, null, 2));

  return `
<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)} - Cotacao</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 0; background: #f3f6fa; color: #0f172a; }
      .container { max-width: 1080px; margin: 0 auto; padding: 24px; }
      .card { background: #fff; border: 1px solid #dbe3ef; border-radius: 12px; padding: 18px; margin-bottom: 16px; }
      h1 { margin: 0 0 8px; font-size: 24px; }
      .meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-top: 10px; }
      .meta div { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; }
      .label { display: block; font-size: 12px; color: #475569; margin-bottom: 4px; font-weight: 700; text-transform: uppercase; }
      pre { white-space: pre-wrap; word-break: break-word; background: #020617; color: #e2e8f0; border-radius: 10px; padding: 16px; overflow: auto; }
      .footer { font-size: 12px; color: #64748b; margin-top: 10px; }
    </style>
  </head>
  <body>
    <div class="container">
      <section class="card">
        <h1>${escapeHtml(title)}</h1>
        <div class="meta">
          <div><span class="label">Tipo</span>${escapeHtml(safeType)}</div>
          <div><span class="label">Cliente</span>${escapeHtml(client)}</div>
          <div><span class="label">Responsavel</span>${escapeHtml(responsible)}</div>
          <div><span class="label">Versao</span>${escapeHtml(versionLabel)}</div>
          <div><span class="label">Data</span>${escapeHtml(createdAt)}</div>
        </div>
      </section>
      <section class="card">
        <h2>Dados da cotacao</h2>
        <pre>${rawState}</pre>
      </section>
      <div class="footer">Gerado em ${escapeHtml(formatDate(new Date()))}</div>
    </div>
  </body>
</html>
  `.trim();
}

function exportGenericQuoteHtml(currentState, type) {
  const htmlString = buildGenericQuoteHtml(currentState, type);
  const blob = new Blob([htmlString], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeTitle = String(currentState?.business?.title || currentState?.title || 'cotacao')
    .replace(/[^A-Za-z0-9-_ ]+/g, '')
    .trim() || 'cotacao';
  a.href = url;
  a.download = `${safeTitle}.cotacao.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportToHtml(file, type) {
  if (type === 'histogram') {
    exportHistogramHtml(file);
  } else if (type === 'cronogram') {
    exportCronogramHtml(file);
  } else {
    exportGenericQuoteHtml(file, type);
  }
}
