import { $ } from '../../utils/dom.js';
import { businessService } from '../../services/businessService.js';
import { authService } from '../../services/authService.js';
import { apiService } from '../../services/apiService.js';
import { ploomesService } from '../../services/ploomesService.js';
import { filterVisibleBusinesses, isMine } from '../../utils/misc.js';
import { BUSINESS_SCOPE_EVENT, getBusinessScope, setBusinessScope } from '../../utils/businessScope.js';
import { BusinessWizardView } from './BusinessWizardView.js';
import { storageGet, storageRemove, storageSet } from '../../utils/storage.js';
import { getLocale, t } from '../../i18n/index.js';

let allBusinesses = [];
let showOnlyMine = getBusinessScope() === 'mine';
let forceMineOnly = false;

const crmState = {
  loaded: false,
  loading: false,
  clients: [],
  deals: [],
};

function formatCurrencyValue(value) {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'BRL' }).format(value);
}

function setStatusMessage(el, message, isError = false) {
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? '#b00020' : '';
}

function isVisibleWhenMineOnly(business) {
  if (!business) return false;
  if (!authService.getUserId()) return false;
  return isMine(business);
}

function populateDatalist(datalistEl, items, buildLabel) {
  if (!datalistEl) return;
  datalistEl.innerHTML = '';
  items.forEach((item) => {
    const option = document.createElement('option');
    const label = buildLabel(item);
    if (label && typeof label === 'object') {
      option.value = label.value ?? '';
      if (label.label) option.label = label.label;
    } else {
      option.value = label;
    }
    option.dataset.id = item.id;
    datalistEl.appendChild(option);
  });
}

function findSelectedItem(datalistEl, items, value) {
  if (!datalistEl || !value) return null;
  const options = Array.from(datalistEl.options || datalistEl.children || []);
  const match = options.find((opt) => opt.value === value);
  if (!match?.dataset?.id) return null;
  return items.find((item) => String(item.id) === match.dataset.id) || null;
}

function updateDealOptionsForClient(clientId, dealOptionsEl, dealStatusEl, titleInput) {
  if (!dealOptionsEl) return;
  const source = crmState.deals || [];
  const filtered = clientId
    ? source.filter((deal) => String(deal.contactId || '') === String(clientId))
    : source;

  populateDatalist(
    dealOptionsEl,
    filtered,
    (deal) => ({
      value: deal.title,
      label: [
        deal.title,
        deal.contactName ? `${t('shared.sidebar.client_label')}: ${deal.contactName}` : null,
        Number.isFinite(deal.amount) ? `${t('shared.sidebar.value_label')}: ${formatCurrencyValue(deal.amount)}` : null,
      ].filter(Boolean).join(' | '),
    }),
  );

  if (dealStatusEl) {
    const label = clientId
      ? t('shared.sidebar.crm_client_deals_loaded', { count: filtered.length })
      : t('shared.sidebar.crm_deals_loaded', { count: filtered.length });
    setStatusMessage(dealStatusEl, label);
  }

  if (titleInput) {
    titleInput.value = '';
  }
}

async function handleDeleteBusiness(event, business, businessService, elements) {
  event.preventDefault();
  event.stopPropagation();

  const confirmed = confirm(t('shared.sidebar.confirm_delete_business', { title: business.title || '' }));
  if (!confirmed) return;

  businessService.deleteDocument(business._id)
    .then(() => {
      alert(t('shared.sidebar.business_deleted_success', { title: business.title || '' }));
      allBusinesses = allBusinesses.filter(b => b._id !== business._id);
      renderGroupedBusinesses(elements);
    })
    .catch(() => {
      alert(t('shared.sidebar.business_deleted_error'));
    });
}

// Agrupa os negÃ³cios por ano e cliente
function groupBusinessesByYearAndClient(businesses) {
  const grouped = {};
  businesses.forEach(biz => {
    const year = new Date(biz.createdAt || biz.date).getFullYear();
    const client = biz.client || t('shared.sidebar.client_not_informed');
    if (!grouped[year]) grouped[year] = {};
    if (!grouped[year][client]) grouped[year][client] = [];
    grouped[year][client].push(biz);
  });
  return grouped;
}

/**
 * Renderiza a lista de negÃ³cios organizada por Ano > Cliente > NegÃ³cios.
 */
function renderGroupedBusinesses(elements) {
  if (!elements.proposalList) return;
  const normalizePath = (value) => value.replace(/\/+$/, '');
  const currentPath = normalizePath(window.location.pathname);
  const isBusinessPage = currentPath.endsWith('/public/business.html');
  const businessPagePath = '/public/business.html';
  elements.proposalList.hidden = !isBusinessPage;
  if (!isBusinessPage) {
    storageRemove('sb_selected_business');
  }
  elements.proposalList.innerHTML = ''; // Limpa a lista antes de renderizar

  const currentId = isBusinessPage
    ? new URLSearchParams(window.location.search).get('id')
    : null;
  if (isBusinessPage && currentId) {
    storageSet('sb_selected_business', currentId);
  }
  const selectedId = isBusinessPage ? (currentId || storageGet('sb_selected_business')) : null;

  if (!forceMineOnly) {
    // Toggle de filtro (Apenas meus negÃ³cios)
    const filterDiv = document.createElement('div');
    filterDiv.style.cssText = 'padding: 2px 8px 6px 6px; display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text);';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = 'sb-filter-mine';
    checkbox.checked = showOnlyMine;
    checkbox.style.cursor = 'pointer';

    const label = document.createElement('label');
    label.htmlFor = 'sb-filter-mine';
    label.textContent = t('shared.sidebar.only_my_businesses');
    label.style.cursor = 'pointer';
    label.style.userSelect = 'none';

    checkbox.addEventListener('change', (e) => {
      const next = e.target.checked ? 'mine' : 'all';
      setBusinessScope(next);
    });

    filterDiv.appendChild(checkbox);
    filterDiv.appendChild(label);
    elements.proposalList.appendChild(filterDiv);
  }

  const visibleBusinesses = filterVisibleBusinesses(allBusinesses);
  const businesses = forceMineOnly
    ? visibleBusinesses.filter(isVisibleWhenMineOnly)
    : (showOnlyMine ? visibleBusinesses.filter(isMine) : visibleBusinesses);

  const username = authService.getUsername();
  if (elements.usernameDisplay && username) {
    elements.usernameDisplay.textContent = `${t('shared.sidebar.hello')}, ${username}`;
  }

  if (businesses.length === 0) {
    const noBizDiv = document.createElement('div');
    noBizDiv.className = 'muted';
    noBizDiv.style.padding = '12px';
    noBizDiv.textContent = t('shared.sidebar.no_businesses_found');
    elements.proposalList.appendChild(noBizDiv);
    return;
  }

  const grouped = groupBusinessesByYearAndClient(businesses);

  Object.entries(grouped).forEach(([year, clients]) => {
    let yearHasSelected = false;
    // Ano
    const yearDiv = document.createElement('div');
    yearDiv.className = 'sb-year-group';

    const yearBtn = document.createElement('button');
    yearBtn.className = 'sb-year-btn is-link';
    yearBtn.innerHTML = `<span class="sb-tree-arrow">&rsaquo;</span> <span class="sb-tree-label">${year}</span>`;
    yearBtn.setAttribute('aria-expanded', 'false');

    const clientList = document.createElement('div');
    clientList.className = 'sb-client-list';
    clientList.hidden = true;

    yearBtn.addEventListener('click', () => {
      clientList.hidden = !clientList.hidden;
      yearBtn.setAttribute('aria-expanded', String(!clientList.hidden));
      // Rotate arrow
      const arrow = yearBtn.querySelector('.sb-tree-arrow');
      arrow.classList.toggle('expanded', !clientList.hidden);
    });

    Object.entries(clients).forEach(([client, businesses]) => {
      let clientHasSelected = false;
      // Cliente
      const clientDiv = document.createElement('div');
      clientDiv.className = 'sb-client-group';

      const clientBtn = document.createElement('button');
      clientBtn.className = 'sb-client-btn is-link';
      clientBtn.innerHTML = `<span class="sb-tree-arrow">&rsaquo;</span> <span class="sb-tree-label">${client}</span>`;
      clientBtn.setAttribute('aria-expanded', 'false');

      const businessList = document.createElement('div');
      businessList.className = 'sb-business-list';
      businessList.hidden = true;

      clientBtn.addEventListener('click', () => {
        businessList.hidden = !businessList.hidden;
        clientBtn.setAttribute('aria-expanded', String(!businessList.hidden));
        // Rotate arrow
        const arrow = clientBtn.querySelector('.sb-tree-arrow');
        arrow.classList.toggle('expanded', !businessList.hidden);
      });

      businesses.forEach(biz => {
        const bizLink = document.createElement('a');
        bizLink.className = 'sb-subitem';
        bizLink.href = `${businessPagePath}?id=${biz._id}`;
        const isSelected = selectedId && biz._id === selectedId;
        if (isSelected) {
          bizLink.classList.add('selected');
          clientHasSelected = true;
          yearHasSelected = true;
        }

        // Container for title and delete button
        const bizRow = document.createElement('div');
        bizRow.className = 'sb-business-row';

        const titleSpan = document.createElement('span');
        titleSpan.textContent = biz.title || t('shared.sidebar.untitled');

        // BotÃ£o para deletar o negÃ³cio - feature desativada temporariamente
        // const deleteBtn = document.createElement('button');
        // deleteBtn.className = 'btn sm ghost';
        // deleteBtn.textContent = 'X';
        // deleteBtn.addEventListener('click', (event) =>
        //   handleDeleteBusiness(event, biz, businessService, elements)
        // );

        // bizRow.appendChild(deleteBtn);
        bizRow.appendChild(titleSpan);
        bizLink.appendChild(bizRow);
        bizLink.addEventListener('click', () => {
          storageSet('sb_selected_business', biz._id);
        });
        businessList.appendChild(bizLink);
      });

      if (clientHasSelected) {
        businessList.hidden = false;
        clientBtn.setAttribute('aria-expanded', 'true');
        const arrow = clientBtn.querySelector('.sb-tree-arrow');
        arrow.classList.toggle('expanded', true);
      }

      clientDiv.appendChild(clientBtn);
      clientDiv.appendChild(businessList);
      clientList.appendChild(clientDiv);
    });

    if (yearHasSelected) {
      clientList.hidden = false;
      yearBtn.setAttribute('aria-expanded', 'true');
      const arrow = yearBtn.querySelector('.sb-tree-arrow');
      arrow.classList.toggle('expanded', true);
    }

    yearDiv.appendChild(yearBtn);
    yearDiv.appendChild(clientList);
    elements.proposalList.appendChild(yearDiv);
  });
}


/**
 * Configura a interatividade da barra lateral, como expandir/recolher.
 */
function setupSidebarInteractions(elements) {
  if (!elements.shell || !elements.toggleButton) return;

  function toggleSidebar(force) {
    const isCollapsed = force ?? !elements.shell.classList.contains('sb-collapsed');
    elements.shell.classList.toggle('sb-collapsed', isCollapsed);
    storageSet('sb_collapsed', isCollapsed ? '1' : '0');
  }

  elements.logoutBtn.addEventListener('click', () => {
    authService.logout();
  });

  elements.toggleButton.addEventListener('click', () => toggleSidebar());

  if (storageGet('sb_collapsed') === '1') {
    toggleSidebar(true);
  }
}

function setActiveNavLink() {
  const links = Array.from(document.querySelectorAll('.sidebar .sb-item.is-link'));
  if (!links.length) return;
  const normalizePath = (value) => value.replace(/\/+$/, '');
  const currentPath = normalizePath(window.location.pathname);
  let matched = false;

  links.forEach((link) => {
    link.classList.remove('is-active');
    link.removeAttribute('aria-current');
    const href = link.getAttribute('href');
    if (!href) return;
    const linkPath = normalizePath(new URL(href, window.location.origin).pathname);
    if (linkPath === currentPath) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'page');
      matched = true;
    }
  });

  if (!matched && currentPath.endsWith('/public/business.html')) {
    const fallback = document.getElementById('sbBusinessLink');
    if (fallback) {
      fallback.classList.add('is-active');
      fallback.setAttribute('aria-current', 'page');
    }
  } else if (!matched && currentPath.endsWith('/public/operations-project.html')) {
    const fallback = document.getElementById('sbOperationsLink');
    if (fallback) {
      fallback.classList.add('is-active');
      fallback.setAttribute('aria-current', 'page');
    }
  } else if (!matched && currentPath.endsWith('/public/operation-report.html')) {
    const fallback = document.getElementById('sbOperationsLink');
    if (fallback) {
      fallback.classList.add('is-active');
      fallback.setAttribute('aria-current', 'page');
    }
  } else if (!matched && currentPath.endsWith('/public/faturamento.html')) {
    const fallback = document.getElementById('sbOperationsLink');
    if (fallback) {
      fallback.classList.add('is-active');
      fallback.setAttribute('aria-current', 'page');
    }
  } else if (!matched && currentPath.endsWith('/public/client-business.html')) {
    const fallback = document.getElementById('sbClientsLink');
    if (fallback) {
      fallback.classList.add('is-active');
      fallback.setAttribute('aria-current', 'page');
    }
  }
}

function applySidebarAccessVisibility(elements) {
  if (elements.dashboardLink) elements.dashboardLink.hidden = !authService.hasPageAccess('dashboard');
  if (elements.clientsLink) elements.clientsLink.hidden = !authService.hasPageAccess('allBusinesses');
  if (elements.businessLink) elements.businessLink.hidden = !authService.hasPageAccess('allBusinesses');
  if (elements.operationsLink) elements.operationsLink.hidden = !authService.hasPageAccess('operations');
  if (elements.lessonsLink) elements.lessonsLink.hidden = !authService.hasPageAccess('lessonsLearned');
  if (elements.repositoryLink) elements.repositoryLink.hidden = !authService.hasPageAccess('onlineRepository');

  const isAdmin = authService.isAdmin();
  elements.adminLink.hidden = !isAdmin;
  forceMineOnly = !isAdmin && authService.getUserPermission() === 'Apenas seus negocios';
  showOnlyMine = forceMineOnly ? false : getBusinessScope() === 'mine';
}

function hideProtectedSidebarLinks(elements) {
  if (elements.dashboardLink) elements.dashboardLink.hidden = true;
  if (elements.clientsLink) elements.clientsLink.hidden = true;
  if (elements.businessLink) elements.businessLink.hidden = true;
  if (elements.operationsLink) elements.operationsLink.hidden = true;
  if (elements.lessonsLink) elements.lessonsLink.hidden = true;
  if (elements.repositoryLink) elements.repositoryLink.hidden = true;
  if (elements.adminLink) elements.adminLink.hidden = true;
}

async function ensureSidebarAccessVisibility(elements) {
  if (!elements.adminLink) return;
  hideProtectedSidebarLinks(elements);
  try {
    await authService.refreshUserMeta();
    applySidebarAccessVisibility(elements);
  } catch (error) {
    console.error('[SidebarView] Falha ao carregar dados do usuario', error);
  }
}

async function loadCrmData({ clientOptionsEl, dealOptionsEl, clientStatusEl, dealStatusEl }) {
  if (crmState.loading || crmState.loaded) return;
  crmState.loading = true;
  setStatusMessage(clientStatusEl, t('shared.sidebar.loading_crm_clients'));
  setStatusMessage(dealStatusEl, t('shared.sidebar.loading_crm_deals'));

  try {
    const [clients, deals] = await Promise.all([
      ploomesService.getCachedContacts({ all: true }),
      ploomesService.getCachedDeals({ all: true }),
    ]);

    crmState.clients = clients;
    crmState.deals = deals;

    populateDatalist(
      clientOptionsEl,
      clients,
      (client) => {
        const suffix = client.companyName ? ` (${client.companyName})` : '';
        return `${client.name}${suffix}`;
      },
    );

    populateDatalist(
      dealOptionsEl,
      deals,
      (deal) => ({
        value: deal.title,
        label: [
          deal.title,
          deal.contactName ? `${t('shared.sidebar.client_label')}: ${deal.contactName}` : null,
          Number.isFinite(deal.amount) ? `${t('shared.sidebar.value_label')}: ${formatCurrencyValue(deal.amount)}` : null,
        ].filter(Boolean).join(' | '),
      }),
    );

    setStatusMessage(clientStatusEl, t('shared.sidebar.crm_clients_loaded', { count: clients.length }));
    setStatusMessage(dealStatusEl, t('shared.sidebar.crm_deals_loaded', { count: deals.length }));
    crmState.loaded = true;
  } catch (error) {
    console.error('[SidebarView] Falha ao carregar dados do CRM', error);
    setStatusMessage(clientStatusEl, t('shared.sidebar.error_loading_crm_clients'), true);
    setStatusMessage(dealStatusEl, t('shared.sidebar.error_loading_crm_deals'), true);
  } finally {
    crmState.loading = false;
  }
}

export const SidebarView = {
  async initialize() {
    const elements = {
      proposalList: $('#grp-propostas-list'),
      newBusinessBtn: $('#newBusinessBtn'),
      usernameDisplay: $('#sbUsername'),
      profilePhoto: $('#sbProfilePhoto'),
      dashboardLink: $('#sbDashboardLink'),
      clientsLink: $('#sbClientsLink'),
      businessLink: $('#sbBusinessLink'),
      operationsLink: $('#sbOperationsLink'),
      lessonsLink: $('#sbLessonsLink'),
      repositoryLink: $('#sbRepositoryLink'),
      adminLink: $('#sbAdminLink'),
      shell: $('.shell'),
      toggleButton: $('#sbToggle'),
      logoutBtn: $('#logoutButton'),
    };
    console.log('SidebarView Initialized.');

    setupSidebarInteractions(elements);
    await ensureSidebarAccessVisibility(elements);
    setActiveNavLink();
    const userId = authService.getUserId();
    if (elements.profilePhoto && userId) {
      apiService.user(`/info/${encodeURIComponent(userId)}`, { method: 'GET' })
        .then((user) => {
          const picture = String(user?.profilePicture || '').trim();
          if (picture) elements.profilePhoto.src = picture;
        })
        .catch(() => {});
    }

    window.addEventListener(BUSINESS_SCOPE_EVENT, (event) => {
      if (forceMineOnly) return;
      const scope = event?.detail?.scope || 'all';
      showOnlyMine = scope === 'mine';
      renderGroupedBusinesses(elements);
    });

    BusinessWizardView.initialize();
    elements.newBusinessBtn?.addEventListener('click', BusinessWizardView.open);

    const fetched = await businessService.getAll();
    const rawList = Array.isArray(fetched) ? fetched : (fetched?.items || []);
    allBusinesses = rawList;
    renderGroupedBusinesses(elements);

    window.addEventListener('i18n:locale-changed', () => {
      renderGroupedBusinesses(elements);
    });
  },
};









