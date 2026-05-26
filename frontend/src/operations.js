import { router } from './router.js';
import { operationProjectService } from './services/operationProjectService.js';
import { authService } from './services/authService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'operations',
  pageLabel: 'Operacoes',
  counterMode: 'admin',
});

const STAGE_COLUMNS = [
  {
    key: 'Abertura',
    title: 'Abertura',
    subtitle: 'Projetos em qualificacao e estruturacao inicial.',
  },
  {
    key: 'Contrato em andamento',
    title: 'Contrato em andamento',
    subtitle: 'Projetos com contrato ativo e execução em curso.',
  },
  {
    key: 'Contrato encerrado',
    title: 'Contrato encerrado',
    subtitle: 'Projetos em encerramento e entrega final.',
  },
];

const els = {
  board: document.getElementById('operationsKanbanBoard'),
  searchInput: document.getElementById('operationsSearchInput'),
  statProjects: document.getElementById('statProjectCount'),
  statInProgress: document.getElementById('statInProgressCount'),
  statClosed: document.getElementById('statClosedCount'),
  greeting: document.getElementById('homeUsername'),
  createBtn: document.getElementById('operationsCreateBtn'),
  modal: document.getElementById('createOperationProjectModal'),
  form: document.getElementById('createOperationProjectForm'),
  nameInput: document.getElementById('operationProjectName'),
  clientInput: document.getElementById('operationProjectClient'),
  totalValueInput: document.getElementById('operationProjectTotalValue'),
  scopeInput: document.getElementById('operationProjectScope'),
  stageSelect: document.getElementById('operationProjectStage'),
  cancelBtn: document.getElementById('operationProjectCancelBtn'),
  submitBtn: document.getElementById('operationProjectCreateBtn'),
};

let allProjects = [];
let searchTerm = '';

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function resolveStage(project) {
  const raw = String(project?.projectStage || '').trim();
  if (STAGE_COLUMNS.some((column) => column.key === raw)) return raw;

  const normalized = normalizeText(raw);
  if (normalized === 'abertura') return 'Abertura';
  if (normalized === 'contrato em andamento') return 'Contrato em andamento';
  if (normalized === 'fechamento' || normalized === 'contrato encerrado') return 'Contrato encerrado';

  return 'Abertura';
}

function formatCurrency(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parsed);
}

function formatResponsible(value) {
  const text = String(value || '').trim();
  return text || 'Nao informado';
}

function sortProjects(items) {
  return items.slice().sort((a, b) => {
    const aDate = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const bDate = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return bDate - aDate;
  });
}

function groupProjectsByStage(projects) {
  const map = new Map(STAGE_COLUMNS.map((column) => [column.key, []]));
  projects.forEach((project) => {
    const stage = resolveStage(project);
    map.get(stage).push(project);
  });
  return map;
}

function buildProjectSearchText(project) {
  return normalizeText([
    project?.name,
    project?.client,
    project?.projectStage,
    project?.linkedBusinessTitle,
    project?.costCenterNumber,
    project?.commercialResponsible,
    project?.operationsResponsible,
  ].filter(Boolean).join(' '));
}

function getFilteredProjects() {
  const term = normalizeText(searchTerm);
  if (!term) return allProjects;

  return allProjects.filter((project) => {
    return buildProjectSearchText(project).includes(term);
  });
}

function buildCard(project, index) {
  const card = document.createElement('a');
  card.className = 'kanban-card';
  card.style.setProperty('--delay', index);
  card.href = `/public/operations-project.html?id=${project._id}`;

  const title = document.createElement('p');
  title.className = 'kanban-card__title';
  title.textContent = project?.name || 'Projeto sem nome';

  const scope = document.createElement('p');
  scope.className = 'kanban-card__owner';
  scope.textContent = project?.client || 'Cliente nao informado';

  const meta = document.createElement('div');
  meta.className = 'kanban-card__meta';

  const costCenter = document.createElement('span');
  costCenter.className = 'kanban-pill';
  costCenter.textContent = project?.costCenterNumber
    ? `CC: ${project.costCenterNumber}`
    : 'CC: -';

  const cnpj = document.createElement('span');
  cnpj.className = 'kanban-pill soft';
  cnpj.textContent = formatCurrency(project?.totalValue || 0);

  const responsibles = document.createElement('div');
  responsibles.className = 'kanban-card__responsibles';

  const commercialResponsible = document.createElement('p');
  commercialResponsible.className = 'kanban-responsible';
  commercialResponsible.textContent = `Resp. comercial: ${formatResponsible(project?.commercialResponsible)}`;

  const operationsResponsible = document.createElement('p');
  operationsResponsible.className = 'kanban-responsible';
  operationsResponsible.textContent = `Resp. operacoes: ${formatResponsible(project?.operationsResponsible)}`;

  meta.appendChild(costCenter);
  meta.appendChild(cnpj);
  responsibles.appendChild(commercialResponsible);
  responsibles.appendChild(operationsResponsible);

  card.appendChild(title);
  card.appendChild(scope);
  card.appendChild(responsibles);
  card.appendChild(meta);

  return card;
}

function buildColumn(column, items, index) {
  const section = document.createElement('section');
  section.className = 'kanban-column';
  section.style.setProperty('--delay', index);

  const header = document.createElement('div');
  header.className = 'kanban-column__header';

  const textWrap = document.createElement('div');
  const title = document.createElement('p');
  title.className = 'kanban-owner';
  title.textContent = column.title;

  const subtitle = document.createElement('p');
  subtitle.className = 'kanban-column__status';
  subtitle.textContent = column.subtitle;

  textWrap.appendChild(title);
  textWrap.appendChild(subtitle);

  const meta = document.createElement('div');
  meta.className = 'kanban-column__meta';

  const count = document.createElement('span');
  count.className = 'kanban-count';
  count.textContent = `${items.length} projeto(s)`;

  meta.appendChild(count);
  header.appendChild(textWrap);
  header.appendChild(meta);

  const list = document.createElement('div');
  list.className = 'kanban-column__list';

  const sorted = sortProjects(items);
  if (!sorted.length) {
    const empty = document.createElement('div');
    empty.className = 'muted kanban-empty';
    empty.textContent = 'Nenhum projeto nesta etapa.';
    list.appendChild(empty);
  } else {
    sorted.forEach((project, cardIndex) => list.appendChild(buildCard(project, cardIndex)));
  }

  section.appendChild(header);
  section.appendChild(list);
  return section;
}

function renderBoard(projects) {
  if (!els.board) return;

  if (!projects.length) {
    els.board.innerHTML = '<div class="muted">Nenhum projeto encontrado.</div>';
    return;
  }

  const grouped = groupProjectsByStage(projects);
  const fragment = document.createDocumentFragment();

  STAGE_COLUMNS.forEach((column, index) => {
    const items = grouped.get(column.key) || [];
    fragment.appendChild(buildColumn(column, items, index));
  });

  els.board.innerHTML = '';
  els.board.appendChild(fragment);
}

function renderBoardFromCurrentFilters() {
  renderBoard(getFilteredProjects());
}

function updateStats(projects) {
  const grouped = groupProjectsByStage(projects);

  if (els.statProjects) {
    els.statProjects.textContent = String(projects.length);
  }
  if (els.statInProgress) {
    els.statInProgress.textContent = String(grouped.get('Contrato em andamento')?.length || 0);
  }
  if (els.statClosed) {
    els.statClosed.textContent = String(grouped.get('Contrato encerrado')?.length || 0);
  }
}

function setupGreeting() {
  const name = authService.getUsername();
  if (els.greeting && name) {
    els.greeting.textContent = name;
  }
}

function openModal() {
  if (!els.modal) return;
  els.modal.classList.remove('wizard-hide');
  if (els.stageSelect && !els.stageSelect.value) {
    els.stageSelect.value = 'Abertura';
  }
  els.nameInput?.focus();
}

function closeModal() {
  if (!els.modal) return;
  els.modal.classList.add('wizard-hide');
  els.form?.reset();
}

async function handleCreateProject(event) {
  event.preventDefault();
  const name = String(els.nameInput?.value || '').trim();
  const client = String(els.clientInput?.value || '').trim();
  const totalValue = Number(els.totalValueInput?.value || 0);
  const scope = String(els.scopeInput?.value || '').trim();
  const projectStage = String(els.stageSelect?.value || 'Abertura').trim();

  if (!name) {
    alert('Nome do projeto e obrigatorio.');
    els.nameInput?.focus();
    return;
  }

  try {
    if (els.submitBtn) {
      els.submitBtn.disabled = true;
      els.submitBtn.textContent = 'Criando...';
    }

    const created = await operationProjectService.createProject({
      name,
      client,
      totalValue: Number.isFinite(totalValue) ? totalValue : 0,
      scope,
      projectStage,
    });

    if (created?._id) {
      window.location.href = `/public/operations-project.html?id=${created._id}`;
      return;
    }

    closeModal();
    await loadProjects();
  } catch (error) {
    console.error('[operations] Falha ao criar projeto', error);
    alert('Falha ao criar projeto de operações.');
  } finally {
    if (els.submitBtn) {
      els.submitBtn.disabled = false;
      els.submitBtn.textContent = 'Criar projeto';
    }
  }
}

function setupCreateModal() {
  els.createBtn?.addEventListener('click', openModal);
  els.cancelBtn?.addEventListener('click', closeModal);
  els.form?.addEventListener('submit', handleCreateProject);

  els.modal?.addEventListener('click', (event) => {
    if (event.target === els.modal) {
      closeModal();
    }
  });
}

function setupSearchFilter() {
  els.searchInput?.addEventListener('input', () => {
    searchTerm = String(els.searchInput.value || '');
    renderBoardFromCurrentFilters();
  });
}

async function loadProjects() {
  if (els.board) {
    els.board.innerHTML = '<div class="muted">Carregando projetos...</div>';
  }

  allProjects = await operationProjectService.getAll();
  updateStats(allProjects);
  renderBoardFromCurrentFilters();
}

async function loadSidebar() {
  const response = await fetch('shared/sidebar.html');
  const html = await response.text();
  document.getElementById('sidebar-container').innerHTML = html;
  await SidebarView.initialize();
}

async function initializePage() {
  const sidebarPromise = loadSidebar();
  const projectsPromise = loadProjects();

  setupGreeting();
  setupCreateModal();
  setupSearchFilter();

  try {
    await sidebarPromise;
  } catch (error) {
    console.error('[operations] Falha ao carregar sidebar', error);
  }

  await projectsPromise;
}

initializePage().catch((error) => {
  console.error('[operations] Falha ao inicializar pagina', error);
  if (els.board) {
    els.board.innerHTML = '<div class="muted">Falha ao carregar projetos.</div>';
  }
});
