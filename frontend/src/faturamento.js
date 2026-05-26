import { router } from './router.js';
import { operationProjectService } from './services/operationProjectService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'operations_billing',
  pageLabel: 'Faturamento',
  counterMode: 'admin',
});

const els = {
  statTotal: document.getElementById('billingStatTotal'),
  statPending: document.getElementById('billingStatPending'),
  statCompleted: document.getElementById('billingStatCompleted'),
  statusFilter: document.getElementById('billingStatusFilter'),
  searchInput: document.getElementById('billingSearchInput'),
  refreshBtn: document.getElementById('billingRefreshBtn'),
  status: document.getElementById('billingPageStatus'),
  tableBody: document.getElementById('billingTableBody'),
};

const state = {
  tickets: [],
  loading: false,
  searchTerm: '',
  statusFilter: 'all',
  savingTicketIds: new Set(),
};

function safeValue(value, fallback = '-') {
  const text = String(value || '').trim();
  return text || fallback;
}

function normalizeStatus(value) {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (normalized === 'concluido' || normalized === 'concluida') return 'concluido';
  return 'pendente';
}

function formatDateOnly(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function formatCurrency(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return '-';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parsed);
}

function setStatus(message, type = '') {
  if (!els.status) return;
  els.status.textContent = message || '';
  els.status.classList.remove('error', 'success');
  if (type) {
    els.status.classList.add(type);
  }
}

function normalizeTickets(rawTickets = []) {
  if (!Array.isArray(rawTickets)) return [];

  return rawTickets
    .map((ticket) => {
      if (!ticket || typeof ticket !== 'object') return null;
      const id = String(ticket.id || ticket.ticketId || ticket._id || '').trim();
      const projectId = String(ticket.projectId || '').trim();
      if (!id || !projectId) return null;

      const parsedValue = Number(ticket.value);
      return {
        id,
        projectId,
        projectName: String(ticket.projectName || '').trim(),
        measurementDate: String(ticket.measurementDate || '').trim(),
        costCenter: String(ticket.costCenter || '').trim(),
        bmContact: String(ticket.bmContact || '').trim(),
        value: Number.isFinite(parsedValue) ? parsedValue : 0,
        comments: String(ticket.comments || '').trim(),
        invoiceNumber: String(ticket.invoiceNumber || '').trim(),
        status: normalizeStatus(ticket.status),
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const statusWeightA = a.status === 'pendente' ? 0 : 1;
      const statusWeightB = b.status === 'pendente' ? 0 : 1;
      if (statusWeightA !== statusWeightB) return statusWeightA - statusWeightB;
      const dateA = new Date(a.measurementDate || 0).getTime();
      const dateB = new Date(b.measurementDate || 0).getTime();
      return dateB - dateA;
    });
}

function buildTicketSearchText(ticket) {
  return [
    ticket.projectName,
    ticket.costCenter,
    ticket.bmContact,
    ticket.comments,
    ticket.invoiceNumber,
  ].join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getVisibleTickets() {
  const normalizedTerm = String(state.searchTerm || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return state.tickets.filter((ticket) => {
    if (state.statusFilter !== 'all' && ticket.status !== state.statusFilter) {
      return false;
    }
    if (!normalizedTerm) return true;
    return buildTicketSearchText(ticket).includes(normalizedTerm);
  });
}

function updateStats() {
  const total = state.tickets.length;
  const pending = state.tickets.filter((ticket) => ticket.status === 'pendente').length;
  const completed = total - pending;

  if (els.statTotal) els.statTotal.textContent = String(total);
  if (els.statPending) els.statPending.textContent = String(pending);
  if (els.statCompleted) els.statCompleted.textContent = String(completed);
}

async function finalizeTicket(ticket, invoiceInput) {
  const invoiceNumber = String(invoiceInput?.value || '').trim();
  if (!invoiceNumber) {
    setStatus('Informe o Nº da nota fiscal para finalizar.', 'error');
    invoiceInput?.focus();
    return;
  }

  try {
    state.savingTicketIds.add(ticket.id);
    renderTable();
    setStatus('Finalizando BM...');

    await operationProjectService.finalizeBillingTicket(ticket.projectId, ticket.id, { invoiceNumber });
    await loadTickets();
    setStatus('BM finalizado com sucesso.', 'success');
  } catch (error) {
    console.error('[faturamento] Falha ao finalizar ticket', error);
    setStatus('Falha ao finalizar BM.', 'error');
  } finally {
    state.savingTicketIds.delete(ticket.id);
    renderTable();
  }
}

function renderTable() {
  if (!els.tableBody) return;

  els.tableBody.innerHTML = '';
  if (state.loading) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 9;
    cell.className = 'billing-table-empty';
    cell.textContent = 'Carregando boletins...';
    row.appendChild(cell);
    els.tableBody.appendChild(row);
    return;
  }

  const visibleTickets = getVisibleTickets();
  if (!visibleTickets.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 9;
    cell.className = 'billing-table-empty';
    cell.textContent = 'Nenhum boletim encontrado para o filtro atual.';
    row.appendChild(cell);
    els.tableBody.appendChild(row);
    return;
  }

  visibleTickets.forEach((ticket) => {
    const row = document.createElement('tr');

    const projectCell = document.createElement('td');
    const projectLink = document.createElement('a');
    projectLink.className = 'billing-project-link';
    projectLink.href = `/public/operations-project.html?id=${encodeURIComponent(ticket.projectId)}`;
    projectLink.textContent = safeValue(ticket.projectName, 'Projeto');
    projectCell.appendChild(projectLink);
    row.appendChild(projectCell);

    const measurementDateCell = document.createElement('td');
    measurementDateCell.textContent = formatDateOnly(ticket.measurementDate);
    row.appendChild(measurementDateCell);

    const costCenterCell = document.createElement('td');
    costCenterCell.textContent = safeValue(ticket.costCenter, '-');
    row.appendChild(costCenterCell);

    const contactCell = document.createElement('td');
    contactCell.textContent = safeValue(ticket.bmContact, '-');
    row.appendChild(contactCell);

    const valueCell = document.createElement('td');
    valueCell.textContent = formatCurrency(ticket.value);
    row.appendChild(valueCell);

    const commentsCell = document.createElement('td');
    commentsCell.textContent = safeValue(ticket.comments, '-');
    row.appendChild(commentsCell);

    const invoiceCell = document.createElement('td');
    let invoiceInput = null;
    if (ticket.status === 'concluido') {
      invoiceCell.textContent = safeValue(ticket.invoiceNumber, '-');
    } else {
      invoiceInput = document.createElement('input');
      invoiceInput.type = 'text';
      invoiceInput.placeholder = 'NÂº nota fiscal';
      invoiceInput.value = ticket.invoiceNumber || '';
      invoiceInput.disabled = state.savingTicketIds.has(ticket.id);
      invoiceCell.appendChild(invoiceInput);
    }
    row.appendChild(invoiceCell);

    const statusCell = document.createElement('td');
    const statusBadge = document.createElement('span');
    statusBadge.className = `billing-status-badge ${ticket.status === 'concluido' ? 'completed' : 'pending'}`;
    statusBadge.textContent = ticket.status === 'concluido' ? 'Concluido' : 'Pendente';
    statusCell.appendChild(statusBadge);
    row.appendChild(statusCell);

    const actionCell = document.createElement('td');
    if (ticket.status === 'concluido') {
      actionCell.textContent = '-';
    } else {
      const finalizeBtn = document.createElement('button');
      finalizeBtn.type = 'button';
      finalizeBtn.className = 'btn primary';
      finalizeBtn.textContent = state.savingTicketIds.has(ticket.id) ? 'Finalizando...' : 'Finalizar';
      finalizeBtn.disabled = state.savingTicketIds.has(ticket.id);
      finalizeBtn.addEventListener('click', () => {
        finalizeTicket(ticket, invoiceInput);
      });
      actionCell.appendChild(finalizeBtn);
    }
    row.appendChild(actionCell);

    els.tableBody.appendChild(row);
  });
}

async function loadTickets() {
  try {
    state.loading = true;
    if (els.refreshBtn) els.refreshBtn.disabled = true;
    renderTable();

    const response = await operationProjectService.listBillingTickets();
    state.tickets = normalizeTickets(response.items);
    updateStats();
  } catch (error) {
    console.error('[faturamento] Falha ao carregar tickets', error);
    state.tickets = [];
    updateStats();
    setStatus('Falha ao carregar boletins.', 'error');
  } finally {
    state.loading = false;
    if (els.refreshBtn) els.refreshBtn.disabled = false;
    renderTable();
  }
}

function setupEvents() {
  els.statusFilter?.addEventListener('change', () => {
    state.statusFilter = els.statusFilter.value || 'all';
    renderTable();
  });

  els.searchInput?.addEventListener('input', () => {
    state.searchTerm = String(els.searchInput.value || '');
    renderTable();
  });

  els.refreshBtn?.addEventListener('click', () => {
    loadTickets();
  });
}

fetch('shared/sidebar.html')
  .then((res) => res.text())
  .then(async (html) => {
    document.getElementById('sidebar-container').innerHTML = html;
    await SidebarView.initialize();
    setupEvents();
    await loadTickets();
  })
  .catch((error) => {
    console.error('[faturamento] Falha ao carregar sidebar', error);
    setStatus('Falha ao carregar componentes da pagina.', 'error');
  });
