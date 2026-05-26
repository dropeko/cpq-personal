import { router } from './router.js';
import { documentService } from './services/documentService.js';
import { businessService } from './services/businessService.js';
import { operationProjectService } from './services/operationProjectService.js';
import { businessSharePointService } from './services/businessSharePointService.js';
import { apiService } from './services/apiService.js';
import { authService } from './services/authService.js';
import { isMine, normalizeVersion, resolveBusinessTeam, hydrateHistogramVersionsForCalc } from './utils/misc.js';
import { BUSINESS_SCOPE_EVENT, getBusinessScope, setBusinessScope } from './utils/businessScope.js';
import { runCalculations as runHistogramCalculations } from './state/histogram/calculator.js';
import { runCalculations as runCronogramCalculations } from './state/cronogram/calculator.js';
import { runCalculations as runQqpSimplificadaCalculations } from './state/qqpsimplificada/calculator.js';
import { runCalculations as runCicloFinanceiroCalculations } from './state/ciclofinanceiro/calculator.js';
import { getInitialState as getHistogramInitialState } from './state/histogram/schema.js';
import { getInitialState as getCronogramInitialState } from './state/cronogram/schema.js';
import { getInitialState as getQqpSimplificadaInitialState } from './state/qqpsimplificada/schema.js';
import { getInitialState as getCicloFinanceiroInitialState } from './state/ciclofinanceiro/schema.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { HOME_PATH } from './router.js';
import { ploomesService } from './services/ploomesService.js';
import { AccountControlMatrixView } from './views/business/AccountControlMatrixView.js';
import { state as businessState } from './state/business/index.js';
import { BusinessNotesView } from './views/business/BusinessNotesView.js';
import { CrosscheckingPipelineView as CrosscheckingView } from './views/business/CrosscheckingPipelineView.js';
import { getLocale, t } from './i18n/index.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'business',
  pageLabel: 'Pagina de negocio',
  getActivityContext: () => ({
    businessTitle: String(currentBusiness?.title || businessEl?.name?.textContent || '').trim(),
  }),
  counterMode: 'admin',
});

const params = new URLSearchParams(window.location.search);
const id = params.get('id');

const wizardState = {
  step: 1,
  selectedType: null,
};

const BUSINESS_TEAM_OPTIONS = [
  'Analistas comerciais',
  'Adm comercial',
  'Analistas Engenharia',
  'Adm Engenharia',
  'Analistas Operacoes',
  'Adm Operacoes',
  'Geral',
];
const BUSINESS_TEAM_ALIASES = new Map([
  ['comercial', 'Analistas comerciais'],
  ['engenharia', 'Analistas Engenharia'],
  ['operacao', 'Analistas Operacoes'],
  ['operacoes', 'Analistas Operacoes'],
]);

function normalizeBusinessTeamSelection(value) {
  const raw = String(value || '').trim();
  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return BUSINESS_TEAM_ALIASES.get(normalized) || raw;
}

const businessEl = {
  name: document.getElementById('businessName'),
  client: document.getElementById('businessClient'),
  ownerSelect: document.getElementById('businessOwnerSelect'),
  description: document.getElementById('businessDescription'),
  briefing: document.getElementById('businessBriefing'),
  ploomesId: document.getElementById('businessPloomesId'),
  ploomesStatus: document.getElementById('businessPloomesStatus'),
  ploomesStage: document.getElementById('businessPloomesStage'),
  ploomesLink: document.getElementById('ploomesLinkBtn'),
  totalValue: document.getElementById('businessTotalValue'),
  totalMargin: document.getElementById('businessTotalMargin'),
  totalHint: document.getElementById('businessTotalHint'),
  crossStepMd: document.getElementById('businessCrossStepMd'),
  crossStepMdSegmented: document.getElementById('businessCrossStepMdSegmented'),
  crossStepPricing: document.getElementById('businessCrossStepPricing'),
  crossStepProposal: document.getElementById('businessCrossStepProposal'),
  crossStepContract: document.getElementById('businessCrossStepContract'),
  crossProgress: document.getElementById('businessCrosscheckingProgress'),
  teamControls: document.getElementById('businessTeamControls'),
  teamSelect: document.getElementById('businessTeamSelect'),
  executionPlace: document.getElementById('businessServiceExecutionPlace'),
};

const wizardEl = {
  wizard: document.getElementById('createWizard'),
  stepSelect: document.getElementById('wizardStepSelect'),
  stepDetails: document.getElementById('wizardStepDetails'),
  options: Array.from(document.querySelectorAll('.wizard-option')),
  typePreview: document.getElementById('wizardTypePreview'),
  number: document.getElementById('wizardNumber'),
  title: document.getElementById('wizardTitleInput'),
  description: document.getElementById('wizardDescription'),
  backBtn: document.getElementById('wizardBackBtn'),
  nextBtn: document.getElementById('wizardNextBtn'),
  createBtn: document.getElementById('wizardCreateBtn'),
  dot1: document.getElementById('dotStep1'),
  dot2: document.getElementById('dotStep2'),
  titleText: document.getElementById('wizardTitle'),
  subtitle: document.getElementById('wizardSubtitle'),
};

const listEl = {
  list: document.getElementById('recentQuotesList'),
};

const breadcrumbEl = {
  nav: document.getElementById('bizBreadcrumb'),
  year: document.getElementById('crumbYear'),
  client: document.getElementById('crumbClient'),
  business: document.getElementById('crumbBusiness'),
};

const clientPageBtn = document.getElementById('viewClientBusinesses');
const exportQqpBtn = document.getElementById('exportQqpBtn');
const duplicateToOperationBtn = document.getElementById('duplicateToOperationBtn');
const openOrganogramBtn = document.getElementById('openOrganogramBtn');

const organogramEl = {
  triggerBadge: document.getElementById('organogramCountBadge'),
  modal: document.getElementById('organogramModal'),
  closeBtn: document.getElementById('organogramCloseBtn'),
  closeFooterBtn: document.getElementById('organogramCloseFooterBtn'),
  exportBtn: document.getElementById('organogramExportPngBtn'),
  exportToolbarBtn: document.getElementById('organogramExportPngToolbarBtn'),
  saveBtn: document.getElementById('organogramSaveBtn'),
  select: document.getElementById('organogramSelect'),
  newBtn: document.getElementById('organogramNewBtn'),
  nameInput: document.getElementById('organogramNameInput'),
  levelsInput: document.getElementById('organogramLevelsInput'),
  levelRows: document.getElementById('organogramLevelRows'),
  histogramSelect: document.getElementById('organogramHistogramSelect'),
  importBtn: document.getElementById('organogramImportBtn'),
  importStatus: document.getElementById('organogramImportStatus'),
  summary: document.getElementById('organogramSummary'),
  stage: document.getElementById('organogramStage'),
  canvas: document.getElementById('organogramCanvas'),
  lines: document.getElementById('organogramLines'),
  zoomOutBtn: document.getElementById('organogramZoomOutBtn'),
  zoomInBtn: document.getElementById('organogramZoomInBtn'),
  zoomLabel: document.getElementById('organogramZoomLabel'),
};

const filterEl = {
  startDate: document.getElementById('filterStartDate'),
  endDate: document.getElementById('filterEndDate'),
  ownerScope: document.getElementById('filterOwnerScope'),
  proposalCounts: Array.from(document.querySelectorAll('[data-proposal-count]')),
  greeting: document.getElementById('homeUsername'),
};

const sharePointEl = {
  card: document.getElementById('businessSharePointCard'),
  areaTabs: Array.from(document.querySelectorAll('#businessSharePointAreaTabs [data-area]')),
  tabs: Array.from(document.querySelectorAll('#businessSharePointTabs [data-tab]')),
  fileList: document.getElementById('businessSharePointFiles'),
  dropZone: document.getElementById('businessSharePointDrop'),
  fileInput: document.getElementById('businessSharePointFileInput'),
  openFolderLinkBtn: document.getElementById('businessSharePointOpenFolderLinkBtn'),
  newFolderBtn: document.getElementById('businessSharePointNewFolderBtn'),
  deleteBtn: document.getElementById('businessSharePointDeleteBtn'),
  folderPath: document.getElementById('businessSharePointFolderPath'),
};

const panelToggleEl = {
  hero: document.querySelector('.business-hero'),
  sharePointCard: document.getElementById('businessSharePointCard'),
  ploomesWrap: document.querySelector('.ploomes-wrap'),
  railsWrap: document.getElementById('heroCollapsedRails'),
  toggleSharePointBtn: document.getElementById('toggleSharePointPanelBtn'),
  togglePloomesBtn: document.getElementById('togglePloomesPanelBtn'),
  sharePointRailBtn: document.getElementById('expandSharePointPanelRail'),
  ploomesRailBtn: document.getElementById('expandPloomesPanelRail'),
};

const sharePointState = {
  activeArea: 'comercial',
  activeTab: 'comercial-entradas',
  files: [],
  folderId: '',
  parentFolderId: '',
  breadcrumbs: [],
  tabStats: {},
  selectedItemIds: [],
  folderWebUrl: '',
  loading: false,
  initialized: false,
  error: '',
};

const ORGANOGRAM_LIMITS = {
  maxLevels: 12,
  maxBoxesPerLevel: 12,
};

const ORGANOGRAM_ANCHORS = ['top', 'right', 'bottom', 'left'];
const ORGANOGRAM_ANCHOR_DIRECTIONS = {
  top: { dx: 0, dy: -1 },
  right: { dx: 1, dy: 0 },
  bottom: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
};
const ORGANOGRAM_ZOOM = {
  min: 0.5,
  max: 2,
  step: 0.1,
  default: 1,
};

const organogramState = {
  organograms: [],
  selectedId: '',
  savedCount: 0,
  name: '',
  levels: [],
  connections: [],
  loaded: false,
  saving: false,
  importing: false,
  zoom: ORGANOGRAM_ZOOM.default,
  activeLinkStart: null,
  linkPreviewPoint: null,
  lastSavedSnapshot: '',
  resizeObserver: null,
};

function syncScopeSelect(scope) {
  if (!filterEl.ownerScope) return;
  filterEl.ownerScope.value = scope;
}

function syncHeroCardHeight() {
  const hero = document.querySelector('.business-hero');
  const mainCard = document.querySelector('.business-main-card');
  const metrics = document.querySelector('.hero-right-metrics');
  const ploomesCard = document.querySelector('.ploomes-card');
  if (!hero || !mainCard) return;
  const mainRect = mainCard.getBoundingClientRect();
  const mainHeight = Math.max(mainRect.height || 0, mainCard.scrollHeight || 0);
  const metricsHeight = metrics
    ? Math.max(metrics.getBoundingClientRect().height || 0, metrics.scrollHeight || 0)
    : 0;
  const ploomesHeight = ploomesCard
    ? Math.max(ploomesCard.getBoundingClientRect().height || 0, ploomesCard.scrollHeight || 0)
    : 0;
  const height = Math.round(Math.max(mainHeight, metricsHeight, ploomesHeight));
  if (height) hero.style.setProperty('--main-card-height', `${height}px`);
}

function getPanelLayoutStorageKey() {
  return `business:${String(id || 'unknown')}:heroPanelLayout`;
}

function loadPanelLayoutState() {
  try {
    const raw = window.localStorage.getItem(getPanelLayoutStorageKey());
    if (!raw) return;
    const parsed = JSON.parse(raw);
    panelLayoutState.sharePointCollapsed = Boolean(parsed?.sharePointCollapsed);
    panelLayoutState.ploomesCollapsed = Boolean(parsed?.ploomesCollapsed);
  } catch (error) {
    panelLayoutState.sharePointCollapsed = false;
    panelLayoutState.ploomesCollapsed = false;
  }
}

function savePanelLayoutState() {
  try {
    window.localStorage.setItem(getPanelLayoutStorageKey(), JSON.stringify({
      sharePointCollapsed: panelLayoutState.sharePointCollapsed,
      ploomesCollapsed: panelLayoutState.ploomesCollapsed,
    }));
  } catch (error) {
    // no-op: localStorage can fail on restricted environments
  }
}

function setPanelToggleButtonVisualState(button, collapsed, panelName) {
  if (!button) return;
  button.textContent = collapsed ? '+' : '-';
  const action = collapsed ? 'Expandir' : 'Colapsar';
  const label = `${action} painel ${panelName}`;
  button.setAttribute('aria-label', label);
  button.title = label;
}

function applyHeroPanelLayoutState(options = {}) {
  const { persist = true, syncHeight = true } = options;
  const hero = panelToggleEl.hero;
  if (!hero) return;

  const sharePointCollapsed = Boolean(panelLayoutState.sharePointCollapsed);
  const ploomesCollapsed = Boolean(panelLayoutState.ploomesCollapsed);
  const sidePanelsCollapsed = sharePointCollapsed && ploomesCollapsed;

  hero.classList.toggle('is-sharepoint-collapsed', sharePointCollapsed);
  hero.classList.toggle('is-ploomes-collapsed', ploomesCollapsed);
  hero.classList.toggle('is-sidepanels-collapsed', sidePanelsCollapsed);

  if (panelToggleEl.sharePointCard) {
    panelToggleEl.sharePointCard.hidden = sharePointCollapsed;
  }
  if (panelToggleEl.ploomesWrap) {
    panelToggleEl.ploomesWrap.hidden = ploomesCollapsed;
  }
  if (panelToggleEl.sharePointRailBtn) {
    panelToggleEl.sharePointRailBtn.hidden = !sharePointCollapsed;
  }
  if (panelToggleEl.ploomesRailBtn) {
    panelToggleEl.ploomesRailBtn.hidden = !ploomesCollapsed;
  }
  if (panelToggleEl.railsWrap) {
    panelToggleEl.railsWrap.hidden = !sharePointCollapsed && !ploomesCollapsed;
  }

  setPanelToggleButtonVisualState(panelToggleEl.toggleSharePointBtn, sharePointCollapsed, 'SharePoint');
  setPanelToggleButtonVisualState(panelToggleEl.togglePloomesBtn, ploomesCollapsed, 'Ploomes');

  if (persist) savePanelLayoutState();
  if (syncHeight) requestAnimationFrame(syncHeroCardHeight);
}

function initializeHeroPanelLayoutControls() {
  if (panelLayoutState.initialized) return;
  if (!panelToggleEl.hero) return;

  loadPanelLayoutState();
  applyHeroPanelLayoutState({ persist: false, syncHeight: false });

  panelToggleEl.toggleSharePointBtn?.addEventListener('click', () => {
    panelLayoutState.sharePointCollapsed = !panelLayoutState.sharePointCollapsed;
    applyHeroPanelLayoutState();
  });
  panelToggleEl.togglePloomesBtn?.addEventListener('click', () => {
    panelLayoutState.ploomesCollapsed = !panelLayoutState.ploomesCollapsed;
    applyHeroPanelLayoutState();
  });
  panelToggleEl.sharePointRailBtn?.addEventListener('click', () => {
    if (!panelLayoutState.sharePointCollapsed) return;
    panelLayoutState.sharePointCollapsed = false;
    applyHeroPanelLayoutState();
  });
  panelToggleEl.ploomesRailBtn?.addEventListener('click', () => {
    if (!panelLayoutState.ploomesCollapsed) return;
    panelLayoutState.ploomesCollapsed = false;
    applyHeroPanelLayoutState();
  });

  panelLayoutState.initialized = true;
}


const summaryCache = new Map();
const includeInTotalById = new Map();
let activePopover = null;
let activePopoverCleanup = null;
let adminAccessPromise = null;
let allUsers = [];
let ownerEditorReady = false;
let userListLoaded = false;

const closeActivePopover = () => {
  if (activePopoverCleanup) {
    activePopoverCleanup();
  }
  activePopoverCleanup = null;
  activePopover = null;
};

const openPopover = (popover, anchor, onClose) => {
  if (!popover) return;
  if (activePopover === popover) {
    closeActivePopover();
    return;
  }
  if (activePopover && activePopover !== popover) closeActivePopover();

  const usePortal = popover.dataset.portal === 'body';
  const scrollParent = anchor?.closest?.('.business-table-wrap') || null;

  if (usePortal) {
    if (!popover.__portalParent) {
      popover.__portalParent = popover.parentNode;
      popover.__portalNextSibling = popover.nextSibling;
    }
    if (popover.parentNode !== document.body) {
      document.body.appendChild(popover);
    }
  }

  popover.hidden = false;
  activePopover = popover;

  if (usePortal && anchor) {
    const rect = anchor.getBoundingClientRect();
    const padding = 8;
    const popWidth = popover.offsetWidth;
    const popHeight = popover.offsetHeight;
    let left = rect.right - popWidth;
    let top = rect.bottom + 6;
    if (left < padding) left = padding;
    if (left + popWidth > window.innerWidth - padding) {
      left = Math.max(padding, window.innerWidth - popWidth - padding);
    }
    if (top + popHeight > window.innerHeight - padding) {
      top = Math.max(padding, rect.top - popHeight - 6);
    }
    popover.style.position = 'fixed';
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    popover.style.right = 'auto';
    popover.style.zIndex = '300';
  } else {
    popover.style.position = '';
    popover.style.left = '';
    popover.style.top = '';
    popover.style.right = '';
  }

  const handleDocClick = (event) => {
    if (popover.contains(event.target)) return;
    if (anchor && anchor.contains(event.target)) return;
    closeActivePopover();
  };

  const handleKeydown = (event) => {
    if (event.key === 'Escape') {
      closeActivePopover();
    }
  };

  const handleScroll = () => {
    closeActivePopover();
  };

  document.addEventListener('click', handleDocClick, true);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('scroll', handleScroll, true);
  if (scrollParent) {
    scrollParent.addEventListener('scroll', handleScroll);
  }

  activePopoverCleanup = () => {
    popover.hidden = true;
    document.removeEventListener('click', handleDocClick, true);
    document.removeEventListener('keydown', handleKeydown);
    window.removeEventListener('scroll', handleScroll, true);
    if (scrollParent) {
      scrollParent.removeEventListener('scroll', handleScroll);
    }
    if (usePortal && popover.__portalParent) {
      if (popover.__portalNextSibling) {
        popover.__portalParent.insertBefore(popover, popover.__portalNextSibling);
      } else {
        popover.__portalParent.appendChild(popover);
      }
      popover.style.position = '';
      popover.style.left = '';
      popover.style.top = '';
      popover.style.right = '';
      popover.style.zIndex = '';
    }
    if (typeof onClose === 'function') {
      onClose();
    }
  };
};
let allDocuments = [];
let allSummaries = [];
let currentBusiness = null;
let teamEditorReady = false;
const panelLayoutState = {
  sharePointCollapsed: false,
  ploomesCollapsed: false,
  initialized: false,
};

resetBreadcrumb();

function formatDate(value) {
  if (!value) return '-';
  const parts = value.split('T')[0].split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`; // Retorna DD/MM/YYYY puro
  }
  return value;
}

function formatCurrency(value) {
  if (!Number.isFinite(value)) return '-';
  return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'BRL' }).format(value);
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return '-';
  return new Intl.NumberFormat(getLocale(), {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function formatFileSize(bytes) {
  const value = Number(bytes || 0);
  if (!Number.isFinite(value) || value <= 0) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = value;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function setSharePointPlaceholder(message) {
  if (!sharePointEl.fileList) return;
  sharePointEl.fileList.innerHTML = `<li class="sharepoint-file-empty">${message}</li>`;
}

function initializeSharePointTabBadges() {
  sharePointEl.tabs.forEach((button) => {
    const label = String(button.dataset.label || button.textContent || '').trim();
    button.dataset.label = label || 'Aba';
    button.innerHTML = '';

    const labelEl = document.createElement('span');
    labelEl.className = 'sharepoint-tab-label';
    labelEl.textContent = button.dataset.label;

    const badgeEl = document.createElement('span');
    badgeEl.className = 'sharepoint-tab-badge';
    badgeEl.textContent = '0';

    button.appendChild(labelEl);
    button.appendChild(badgeEl);
  });
}

function updateSharePointTabBadges() {
  sharePointEl.tabs.forEach((button) => {
    const tab = button.dataset.tab || '';
    const count = Number(sharePointState?.tabStats?.[tab]?.files || 0);
    const badge = button.querySelector('.sharepoint-tab-badge');
    if (badge) {
      badge.textContent = String(Number.isFinite(count) ? count : 0);
    }
  });
}

function getSharePointAreaFromTab(tab) {
  return String(tab || '').startsWith('operacoes-') ? 'operacoes' : 'comercial';
}

function getSelectedSharePointItems() {
  const selectedIds = Array.isArray(sharePointState.selectedItemIds)
    ? sharePointState.selectedItemIds
    : [];
  if (!selectedIds.length) return [];
  const selectedSet = new Set(selectedIds);
  return (Array.isArray(sharePointState.files) ? sharePointState.files : [])
    .filter((item) => selectedSet.has(String(item?.id || '')));
}

function syncSharePointActionButtons() {
  if (sharePointEl.newFolderBtn) {
    sharePointEl.newFolderBtn.disabled = sharePointState.loading;
  }
  if (sharePointEl.openFolderLinkBtn) {
    sharePointEl.openFolderLinkBtn.disabled = sharePointState.loading;
  }
  if (sharePointEl.deleteBtn) {
    sharePointEl.deleteBtn.disabled = sharePointState.loading || getSelectedSharePointItems().length === 0;
  }
}

function renderSharePointFolderPath() {
  if (!sharePointEl.folderPath) return;

  const breadcrumbs = Array.isArray(sharePointState.breadcrumbs)
    ? sharePointState.breadcrumbs
    : [];
  sharePointEl.folderPath.innerHTML = '';

  if (!breadcrumbs.length) {
    const empty = document.createElement('span');
    empty.className = 'sharepoint-file-empty';
    empty.textContent = '/';
    sharePointEl.folderPath.appendChild(empty);
  } else {
    breadcrumbs.forEach((crumb, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sharepoint-crumb';
      button.textContent = String(crumb?.name || 'Pasta');

      const isCurrent = String(crumb?.id || '') === String(sharePointState.folderId || '');
      button.classList.toggle('current', isCurrent);
      button.disabled = isCurrent || sharePointState.loading;

      button.addEventListener('click', () => {
        const folderId = String(crumb?.id || '').trim();
        if (!folderId || folderId === String(sharePointState.folderId || '')) return;
        sharePointState.folderId = folderId;
        sharePointState.selectedItemIds = [];
        loadSharePointFilesForActiveTab();
      });

      sharePointEl.folderPath.appendChild(button);

      if (index < breadcrumbs.length - 1) {
        const sep = document.createElement('span');
        sep.className = 'sharepoint-crumb-sep';
        sep.textContent = '/';
        sharePointEl.folderPath.appendChild(sep);
      }
    });
  }
  syncSharePointActionButtons();
}

function setSharePointLoading(isLoading, message = '') {
  sharePointState.loading = isLoading;
  if (sharePointEl.dropZone) {
    sharePointEl.dropZone.textContent = isLoading
      ? (message || 'Carregando...')
      : 'Arraste arquivos aqui';
  }
  if (sharePointEl.fileInput) {
    sharePointEl.fileInput.disabled = isLoading;
  }
  sharePointEl.tabs.forEach((button) => {
    button.disabled = isLoading;
  });
  syncSharePointActionButtons();
  renderSharePointFolderPath();
}

function openSharePointPreviewInNewTab(preview) {
  const previewUrl = preview?.previewUrl;
  if (!previewUrl) return false;

  if (preview.postParameters && typeof preview.postParameters === 'object') {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = previewUrl;
    form.target = '_blank';
    form.style.display = 'none';
    Object.entries(preview.postParameters).forEach(([key, value]) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
    form.remove();
    return true;
  }

  window.open(previewUrl, '_blank', 'noopener,noreferrer');
  return true;
}

function openSharePointCurrentFolderInNewTab() {
  const webUrl = String(sharePointState.folderWebUrl || '').trim();
  if (!webUrl) return false;
  window.open(webUrl, '_blank', 'noopener,noreferrer');
  return true;
}

function triggerBrowserDownload(blob, fileName) {
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = String(fileName || 'arquivo');
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(downloadUrl);
}

async function downloadSharePointFile(file) {
  const fileId = String(file?.id || '').trim();
  if (!fileId || !id) return;

  try {
    const response = await businessSharePointService.downloadFile(id, fileId);
    const blob = await response.blob();
    triggerBrowserDownload(blob, file?.name || 'arquivo');
  } catch (error) {
    console.error('[business] Falha ao baixar arquivo SharePoint', error);
    const opened = String(file?.webUrl || '').trim()
      ? Boolean(window.open(file.webUrl, '_blank', 'noopener,noreferrer'))
      : false;
    if (!opened) {
      alert('Nao foi possivel baixar o arquivo.');
    }
  }
}

function renderSharePointFiles() {
  if (!sharePointEl.fileList) return;
  updateSharePointTabBadges();
  renderSharePointFolderPath();

  if (sharePointState.loading) {
    setSharePointPlaceholder('Carregando arquivos...');
    return;
  }

  if (sharePointState.error) {
    setSharePointPlaceholder(sharePointState.error);
    return;
  }

  if (!Array.isArray(sharePointState.files) || !sharePointState.files.length) {
    setSharePointPlaceholder('Nenhum arquivo nesta aba.');
    return;
  }

  const sortByName = (a, b) => {
    return String(a?.name || '').localeCompare(String(b?.name || ''), 'pt-BR', { sensitivity: 'base' });
  };
  const items = Array.isArray(sharePointState.files) ? [...sharePointState.files] : [];
  const orderedItems = [
    ...items.filter((item) => Boolean(item?.folder)).sort(sortByName),
    ...items.filter((item) => !item?.folder).sort(sortByName),
  ];

  sharePointEl.fileList.innerHTML = '';
  orderedItems.forEach((file) => {
    const isFolder = Boolean(file?.folder);
    const fileId = String(file?.id || '').trim();
    const item = document.createElement('li');
    item.className = 'sharepoint-file-item';
    item.dataset.itemId = fileId;
    item.classList.toggle('is-folder', isFolder);
    item.classList.toggle('is-selected', fileId && sharePointState.selectedItemIds.includes(fileId));
    item.title = String(file.name || (isFolder ? 'Pasta' : 'Arquivo'));
    item.addEventListener('click', (event) => {
      if (!fileId) return;
      const allowMulti = event.ctrlKey || event.metaKey;
      if (!allowMulti) {
        sharePointState.selectedItemIds = [fileId];
        sharePointEl.fileList?.querySelectorAll('.sharepoint-file-item').forEach((node) => {
          const isCurrent = node.dataset.itemId === fileId;
          node.classList.toggle('is-selected', isCurrent);
        });
      } else {
        if (!Array.isArray(sharePointState.selectedItemIds)) {
          sharePointState.selectedItemIds = [];
        }
        const index = sharePointState.selectedItemIds.indexOf(fileId);
        if (index >= 0) {
          sharePointState.selectedItemIds.splice(index, 1);
          item.classList.remove('is-selected');
        } else {
          sharePointState.selectedItemIds.push(fileId);
          item.classList.add('is-selected');
        }
      }
      syncSharePointActionButtons();
    });
    item.addEventListener('dblclick', async () => {
      if (!fileId) return;
      sharePointState.selectedItemIds = [fileId];
      sharePointEl.fileList?.querySelectorAll('.sharepoint-file-item').forEach((node) => {
        const isCurrent = node.dataset.itemId === fileId;
        node.classList.toggle('is-selected', isCurrent);
      });
      syncSharePointActionButtons();
      if (isFolder) {
        sharePointState.folderId = fileId;
        sharePointState.selectedItemIds = [];
        await loadSharePointFilesForActiveTab();
        return;
      }
      try {
        const preview = await businessSharePointService.previewFile(id, fileId);
        const opened = openSharePointPreviewInNewTab(preview);
        if (!opened && file.webUrl) {
          window.open(file.webUrl, '_blank', 'noopener,noreferrer');
        }
      } catch (error) {
        console.error('[business] Falha ao abrir preview SharePoint', error);
        alert('Nao foi possivel abrir o preview do arquivo.');
      }
    });

    const title = document.createElement('div');
    title.className = 'sharepoint-file-title';

    const primary = document.createElement('span');
    primary.className = 'sharepoint-file-primary';
    primary.classList.toggle('folder-only', isFolder);

    if (isFolder) {
      const icon = document.createElement('img');
      icon.className = 'sharepoint-file-icon';
      icon.src = '/public/assets/folder-2x3.svg';
      icon.alt = '';
      icon.setAttribute('aria-hidden', 'true');
      primary.appendChild(icon);
    }

    if (!isFolder) {
      const name = document.createElement('span');
      name.className = 'sharepoint-file-name';
      name.textContent = file.name || 'Arquivo';
      primary.appendChild(name);
    }
    title.appendChild(primary);

    if (isFolder) {
      const folderName = document.createElement('span');
      folderName.className = 'sharepoint-folder-name';
      folderName.textContent = file.name || 'Pasta';
      title.appendChild(folderName);
    }

    if (isFolder) {
      item.appendChild(title);
      sharePointEl.fileList.appendChild(item);
      return;
    }

    const meta = document.createElement('div');
    meta.className = 'sharepoint-file-meta';

    const size = document.createElement('span');
    size.className = 'sharepoint-file-size';
    if (isFolder) {
      const totalItems = Number(file?.folderChildCount || 0);
      size.textContent = `${Number.isFinite(totalItems) ? totalItems : 0} item(ns)`;
    } else {
      size.textContent = formatFileSize(file.size);
    }
    meta.appendChild(size);
    const actions = document.createElement('div');
    actions.className = 'sharepoint-file-actions';
    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'sharepoint-file-btn';
    downloadBtn.textContent = 'Download';
    downloadBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      void downloadSharePointFile(file);
    });
    actions.appendChild(downloadBtn);

    meta.appendChild(actions);

    item.appendChild(title);
    item.appendChild(meta);
    sharePointEl.fileList.appendChild(item);
  });
  syncSharePointActionButtons();
}

async function putFileChunks(uploadUrl, file, chunkSize) {
  let start = 0;
  while (start < file.size) {
    const end = Math.min(start + chunkSize, file.size) - 1;
    const chunk = file.slice(start, end + 1);
    let success = false;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Length': String(chunk.size),
          'Content-Range': `bytes ${start}-${end}/${file.size}`,
        },
        body: chunk,
      });

      if (response.status === 202) {
        const payload = await response.json();
        const nextRange = payload?.nextExpectedRanges?.[0];
        if (nextRange) {
          const [nextStart] = nextRange.split('-');
          const parsedStart = Number(nextStart);
          start = Number.isFinite(parsedStart) ? parsedStart : end + 1;
        } else {
          start = end + 1;
        }
        success = true;
        break;
      }

      if (response.ok) {
        const body = await response.json();
        return body;
      }

      if (attempt === 3) {
        const failBody = await response.text();
        throw new Error(failBody || `Upload falhou com status ${response.status}`);
      }

      await new Promise((resolve) => setTimeout(resolve, attempt * 350));
    }

    if (!success) {
      throw new Error('Falha ao enviar bloco do arquivo.');
    }
  }

  return null;
}

async function uploadFilesToActiveSharePointTab(files = []) {
  if (!files.length || !id) return;
  try {
    setSharePointLoading(true, 'Enviando arquivos...');
    renderSharePointFiles();

    for (const file of files) {
      const session = await businessSharePointService.createUploadSession(id, {
        tab: sharePointState.activeTab,
        parentFolderId: sharePointState.folderId || undefined,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
      });

      if (!session?.uploadUrl) {
        throw new Error('Upload URL nao recebida do backend.');
      }

      const uploadResult = await putFileChunks(
        session.uploadUrl,
        file,
        Number(session.chunkSizeBytes) || (5 * 1024 * 1024)
      );

      if (uploadResult?.id) {
        await businessSharePointService.finalizeUpload(id, {
          driveItemId: uploadResult.id,
        });
      }
    }
  } catch (error) {
    console.error('[business] Falha no upload SharePoint', error);
    alert('Falha ao enviar arquivo para o SharePoint.');
  } finally {
    setSharePointLoading(false);
    await loadSharePointFilesForActiveTab();
  }
}

async function loadSharePointFilesForActiveTab() {
  if (!id || !sharePointEl.card) return;

  try {
    sharePointState.error = '';
    setSharePointLoading(true, 'Carregando arquivos...');
    renderSharePointFiles();

    const response = await businessSharePointService.listFiles(id, sharePointState.activeTab, {
      folderId: sharePointState.folderId || undefined,
    });
    sharePointState.files = Array.isArray(response?.items) ? response.items : [];
    const validIds = new Set(sharePointState.files.map((item) => String(item?.id || '')));
    sharePointState.selectedItemIds = (Array.isArray(sharePointState.selectedItemIds) ? sharePointState.selectedItemIds : [])
      .filter((itemId) => validIds.has(String(itemId || '')));
    sharePointState.folderId = String(response?.folderId || '');
    sharePointState.folderWebUrl = String(response?.currentFolderWebUrl || '');
    sharePointState.parentFolderId = String(response?.parentFolderId || '');
    sharePointState.breadcrumbs = Array.isArray(response?.breadcrumbs) ? response.breadcrumbs : [];
    sharePointState.tabStats = response?.tabStats && typeof response.tabStats === 'object'
      ? response.tabStats
      : {};
  } catch (error) {
    console.error('[business] Falha ao carregar arquivos SharePoint', error);
    sharePointState.files = [];
    sharePointState.selectedItemIds = [];
    sharePointState.folderWebUrl = '';
    sharePointState.parentFolderId = '';
    sharePointState.breadcrumbs = [];
    sharePointState.error = error?.message || 'Falha ao carregar arquivos.';
  } finally {
    setSharePointLoading(false);
    renderSharePointFiles();
  }
}

async function createFolderInActiveSharePointTab() {
  const folderName = window.prompt('Nome da nova pasta:');
  if (!folderName || !folderName.trim()) return;

  try {
    setSharePointLoading(true, 'Criando pasta...');
    renderSharePointFiles();
    await businessSharePointService.createFolder(id, {
      tab: sharePointState.activeTab,
      parentFolderId: sharePointState.folderId || undefined,
      name: folderName.trim(),
    });
  } catch (error) {
    console.error('[business] Falha ao criar pasta SharePoint', error);
    alert('Nao foi possivel criar a pasta.');
  } finally {
    setSharePointLoading(false);
    await loadSharePointFilesForActiveTab();
  }
}

async function deleteSelectedFilesInActiveSharePointTab() {
  if (!id) return;
  const itemsToDelete = getSelectedSharePointItems();
  if (!itemsToDelete.length) {
    alert('Selecione ao menos um item para excluir.');
    return;
  }

  const confirmMessage = itemsToDelete.length === 1
    ? `Excluir ${itemsToDelete[0].folder ? 'a pasta' : 'o arquivo'} "${itemsToDelete[0].name}"?${itemsToDelete[0].folder ? ' Todo o conteudo da pasta tambem sera removido.' : ''}`
    : `Excluir ${itemsToDelete.length} itens selecionados? Pastas tambem terao todo o conteudo removido.`;
  const confirmed = window.confirm(confirmMessage);
  if (!confirmed) return;

  try {
    setSharePointLoading(true, 'Excluindo itens...');
    renderSharePointFiles();
    for (const item of itemsToDelete) {
      await businessSharePointService.deleteFile(id, item.id);
    }
    sharePointState.selectedItemIds = [];
  } catch (error) {
    console.error('[business] Falha ao excluir itens SharePoint', error);
    alert('Nao foi possivel excluir os itens selecionados.');
  } finally {
    setSharePointLoading(false);
    await loadSharePointFilesForActiveTab();
  }
}

function setActiveSharePointTab(tab) {
  sharePointState.activeArea = getSharePointAreaFromTab(tab);
  sharePointState.activeTab = tab;
  sharePointState.folderId = '';
  sharePointState.folderWebUrl = '';
  sharePointState.parentFolderId = '';
  sharePointState.breadcrumbs = [];
  sharePointState.selectedItemIds = [];
  sharePointEl.areaTabs.forEach((button) => {
    const isActive = button.dataset.area === sharePointState.activeArea;
    button.classList.toggle('is-active', isActive);
  });
  sharePointEl.tabs.forEach((button) => {
    const isActive = button.dataset.tab === tab;
    button.hidden = button.dataset.area !== sharePointState.activeArea;
    button.classList.toggle('is-active', isActive);
  });
  loadSharePointFilesForActiveTab();
}

function setActiveSharePointArea(area) {
  const nextArea = area === 'operacoes' ? 'operacoes' : 'comercial';
  setActiveSharePointTab(`${nextArea}-entradas`);
}

function initializeSharePointCard() {
  if (!sharePointEl.card || sharePointState.initialized) return;
  initializeSharePointTabBadges();
  renderSharePointFolderPath();

  sharePointEl.areaTabs.forEach((button) => {
    button.addEventListener('click', () => {
      setActiveSharePointArea(button.dataset.area);
    });
  });

  sharePointEl.tabs.forEach((button) => {
    button.addEventListener('click', () => {
      const tab = button.dataset.tab;
      if (!tab || tab === sharePointState.activeTab) return;
      setActiveSharePointTab(tab);
    });
  });

  sharePointEl.fileInput?.addEventListener('change', async (event) => {
    const files = Array.from(event.target?.files || []);
    if (!files.length) return;
    await uploadFilesToActiveSharePointTab(files);
    event.target.value = '';
  });

  sharePointEl.newFolderBtn?.addEventListener('click', createFolderInActiveSharePointTab);
  sharePointEl.deleteBtn?.addEventListener('click', deleteSelectedFilesInActiveSharePointTab);
  sharePointEl.openFolderLinkBtn?.addEventListener('click', () => {
    const opened = openSharePointCurrentFolderInNewTab();
    if (!opened) {
      alert('Link da pasta indisponivel no momento.');
    }
  });

  if (sharePointEl.dropZone) {
    const activateDrop = () => sharePointEl.dropZone.classList.add('is-dragover');
    const deactivateDrop = () => sharePointEl.dropZone.classList.remove('is-dragover');

    sharePointEl.dropZone.addEventListener('dragover', (event) => {
      event.preventDefault();
      activateDrop();
    });
    sharePointEl.dropZone.addEventListener('dragenter', (event) => {
      event.preventDefault();
      activateDrop();
    });
    sharePointEl.dropZone.addEventListener('dragleave', () => {
      deactivateDrop();
    });
    sharePointEl.dropZone.addEventListener('drop', async (event) => {
      event.preventDefault();
      deactivateDrop();
      const files = Array.from(event.dataTransfer?.files || []);
      if (!files.length) return;
      await uploadFilesToActiveSharePointTab(files);
    });
  }

  sharePointState.initialized = true;
  loadSharePointFilesForActiveTab();
}

function isForecastFilled(forecast) {
  const startMonth = Number(forecast?.startMonth) || 0;
  const duration = Number(forecast?.duration) || 0;
  if (!startMonth || !duration) return false;

  const values = forecast?.values || {};
  const activeCount = Math.min(Math.max(duration, 0), 60);
  const rows = Object.values(values);
  if (!rows.length) return false;

  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    for (let i = 0; i < activeCount; i += 1) {
      if (Number(row[i]) > 0) return true;
    }
  }

  return false;
}

function setupForecastIndicator() {
  const btn = document.getElementById('openAccountMatrixBtn');
  if (!btn) return;
  if (btn.dataset.forecastIndicatorBound === '1') return;

  const applyIndicator = () => {
    const snapshot = businessState.getState();
    const filled = isForecastFilled(snapshot?.forecast);
    btn.classList.toggle('has-alert', !filled);
  };

  businessState.subscribe(applyIndicator);
  applyIndicator();
  btn.dataset.forecastIndicatorBound = '1';
}

function sanitizeFilename(value, fallback = 'negocio') {
  const normalized = String(value || fallback || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_ ]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return normalized || fallback;
}

function buildSafeVersions(type, versions, hasCalcData = true) {
  const list = Array.isArray(versions) ? versions : [];

  if (type === 'histogram') {
    if (list.length) {
      const source = hasCalcData ? list : list.map((version) => normalizeVersion(version));
      return hydrateHistogramVersionsForCalc(source);
    }
    return hydrateHistogramVersionsForCalc([normalizeVersion()]);
  }

  if (type === 'cronogram') {
    if (list.length) return list;
    const fallback = getCronogramInitialState()?.versions?.[0];
    return fallback ? [fallback] : [];
  }

  if (type === 'qqpsimplificada') {
    if (list.length) return list;
    const fallback = getQqpSimplificadaInitialState()?.versions?.[0];
    return fallback ? [fallback] : [];
  }

  if (type === 'ciclofinanceiro') {
    if (list.length) return list;
    const fallback = getCicloFinanceiroInitialState()?.versions?.[0];
    return fallback ? [fallback] : [];
  }

  return list;
}

function computeDerivedTotals(type, versions, selectedVersionIndex) {
  if (!Array.isArray(versions) || versions.length === 0) return null;
  const safeIndex = Math.min(Math.max(Number(selectedVersionIndex) || 0, 0), versions.length - 1);
  const payload = { versions, selectedVersionIndex: safeIndex };

  if (type === 'histogram') return runHistogramCalculations(payload);
  if (type === 'cronogram') return runCronogramCalculations(payload);
  if (type === 'qqpsimplificada') return runQqpSimplificadaCalculations(payload);
  if (type === 'ciclofinanceiro') return runCicloFinanceiroCalculations(payload);
  return null;
}

async function exportQqpXlsx() {
  if (!window.XLSX) {
    alert(t('common.generic_error'));
    return;
  }

  if (!Array.isArray(allDocuments) || allDocuments.length === 0) {
    alert(t('business.empty_quotes'));
    return;
  }

  const summaries = (await Promise.all(allDocuments.map(buildQuoteSummary))).filter(Boolean);
  if (!summaries.length) {
    alert(t('business.empty_quotes'));
    return;
  }

  summaries.sort((a, b) => (a.title || '').localeCompare(b.title || '', getLocale(), { sensitivity: 'base' }));

  const rows = summaries.map((summary) => {
    const title = summary.title || t('shared.untitled');
    const dailyCount = Number.isFinite(summary.pricingDays) && summary.pricingDays > 0 ? summary.pricingDays : 1;
    const quantity = summary.pricingMode === 'daily' ? dailyCount : 1;
    const rawUnit = summary.pricingMode === 'daily'
      ? (Number.isFinite(summary.baseTotal) ? summary.baseTotal : (Number.isFinite(summary.total) ? summary.total / quantity : 0))
      : (Number.isFinite(summary.total) ? summary.total : 0);
    const unitValue = Number.isFinite(rawUnit) ? rawUnit : 0;
    return [title, unitValue, quantity];
  });

  const totalRowIndex = rows.length + 2;
  const worksheet = window.XLSX.utils.aoa_to_sheet([
    ['Item', 'Valor unitario', 'Quantidade', 'Total'],
    ...rows,
    ['Total', null, null, null],
  ]);

  const lastDataRow = rows.length + 1;
  for (let r = 2; r <= lastDataRow; r += 1) {
    const cellRef = window.XLSX.utils.encode_cell({ r: r - 1, c: 3 });
    worksheet[cellRef] = { f: `B${r}*C${r}`, t: 'n' };
  }
  const totalCellRef = window.XLSX.utils.encode_cell({ r: totalRowIndex - 1, c: 3 });
  worksheet[totalCellRef] = { f: `SUM(D2:D${lastDataRow})`, t: 'n' };

  const range = window.XLSX.utils.decode_range(worksheet['!ref']);
  for (let r = 1; r <= range.e.r; r += 1) {
    const unitCell = worksheet[window.XLSX.utils.encode_cell({ r, c: 1 })];
    if (unitCell && typeof unitCell.v === 'number') {
      unitCell.z = '"R$" #,##0.00';
    }
    const totalCell = worksheet[window.XLSX.utils.encode_cell({ r, c: 3 })];
    if (totalCell && (typeof totalCell.v === 'number' || totalCell.f)) {
      totalCell.z = '"R$" #,##0.00';
    }
  }
  worksheet['!cols'] = [{ wch: 48 }, { wch: 18 }, { wch: 12 }, { wch: 18 }];

  const workbook = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(workbook, worksheet, 'QQP');
  const baseName = sanitizeFilename(currentBusiness?.title || 'negocio', 'negocio');
  window.XLSX.writeFile(workbook, `qqp_${baseName}.xlsx`);
}

function setupQqpExport() {
  if (!exportQqpBtn) return;
  if (exportQqpBtn.dataset.boundQqpExport === '1') return;
  exportQqpBtn.addEventListener('click', () => {
    exportQqpXlsx().catch((error) => {
      console.error('[business] Failed to export QQP', error);
      alert(t('common.generic_error'));
    });
  });
  exportQqpBtn.dataset.boundQqpExport = '1';
}

function buildOperationContractPayloadFromBusiness(business, crosscheckingOverride = null) {
  const businessTitle = String(business?.title || '').trim();
  const businessDescription = String(business?.description || '').trim();
  const rawCrosschecking = crosscheckingOverride || business?.others?.crosschecking;
  const normalizedCrosschecking = rawCrosschecking && typeof rawCrosschecking === 'object' && !Array.isArray(rawCrosschecking)
    ? rawCrosschecking
    : {};

  return {
    name: businessTitle || t('shared.untitled'),
    client: String(business?.client || '').trim(),
    scope: businessDescription,
    projectStage: 'Contrato em andamento',
    linkedBusinessId: String(business?._id || '').trim(),
    linkedBusinessTitle: businessTitle,
    crosschecking: normalizedCrosschecking,
  };
}

function setDuplicateToOperationButtonVisualState(isLoading) {
  if (!duplicateToOperationBtn) return;
  const label = isLoading ? t('business.duplicating_to_operation') : t('business.duplicate_to_operation_btn');
  const labelEl = duplicateToOperationBtn.querySelector('[data-role="label"]');
  if (labelEl) {
    labelEl.textContent = label;
  } else {
    duplicateToOperationBtn.textContent = label;
  }
  duplicateToOperationBtn.disabled = isLoading;
}

async function duplicateCurrentBusinessToOperationProject() {
  if (!currentBusiness?._id) {
    alert(t('business.no_access_to_business'));
    return;
  }

  const crosscheckingData = CrosscheckingView.getData
    ? CrosscheckingView.getData()
    : (currentBusiness?.others?.crosschecking || {});
  const crosscheckingCompletion = CrosscheckingView.getCompletionStatus
    ? CrosscheckingView.getCompletionStatus(crosscheckingData)
    : { complete: true };
  const confirmationMessage = crosscheckingCompletion.complete
    ? t('business.confirm_duplicate_to_operation')
    : 'nem todos os itens do crosschecking foram preenchidos. Duplicar mesmo assim?';
  const confirmed = window.confirm(confirmationMessage);
  if (!confirmed) return;

  setDuplicateToOperationButtonVisualState(true);

  try {
    if (CrosscheckingView.flushPendingSave) {
      await CrosscheckingView.flushPendingSave();
    }
    const payload = buildOperationContractPayloadFromBusiness(currentBusiness, crosscheckingData);
    const created = await operationProjectService.createProject(payload);
    const createdId = String(created?._id || created?.id || '').trim();

    if (!createdId) {
      alert(t('business.duplicate_to_operation_success'));
      return;
    }

    window.location.href = `/public/operations-project.html?id=${encodeURIComponent(createdId)}`;
  } catch (error) {
    console.error('[business] Falha ao duplicar negocio para operações', error);
    alert(t('business.duplicate_to_operation_error'));
  } finally {
    setDuplicateToOperationButtonVisualState(false);
  }
}

function setupDuplicateToOperation() {
  if (!duplicateToOperationBtn) return;
  if (duplicateToOperationBtn.dataset.boundDuplicateToOperation === '1') return;

  setDuplicateToOperationButtonVisualState(false);
  duplicateToOperationBtn.addEventListener('click', duplicateCurrentBusinessToOperationProject);
  duplicateToOperationBtn.dataset.boundDuplicateToOperation = '1';
}

function clampInteger(value, min, max, fallback = min) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function buildOrganogramBoxId(levelIndex, existingIds = new Set()) {
  let cursor = existingIds.size;
  let candidate = `l${levelIndex}b${cursor}`;
  while (existingIds.has(candidate)) {
    cursor += 1;
    candidate = `l${levelIndex}b${cursor}`;
  }
  return candidate;
}

function createOrganogramBox(levelIndex, boxIndex, seed = {}, existingIds = new Set()) {
  const requestedId = String(seed?.id || '').trim();
  const safeRequestedId = requestedId ? requestedId.slice(0, 80) : '';
  const id = safeRequestedId && !existingIds.has(safeRequestedId)
    ? safeRequestedId
    : buildOrganogramBoxId(levelIndex, existingIds);
  existingIds.add(id);
  const parentId = seed?.parentId ? String(seed.parentId).trim() : '';
  return {
    id,
    title: String(seed?.title || ''),
    parentId: parentId || null,
  };
}

function createOrganogramLevel(levelIndex, boxCount = 1) {
  const safeCount = clampInteger(boxCount, 1, ORGANOGRAM_LIMITS.maxBoxesPerLevel, 1);
  const boxes = [];
  const ids = new Set();
  for (let boxIndex = 0; boxIndex < safeCount; boxIndex += 1) {
    boxes.push(createOrganogramBox(levelIndex, boxIndex, {}, ids));
  }
  return { boxes };
}

function createOrganogramId() {
  const seed = Math.random().toString(36).slice(2, 8);
  return `og_${Date.now().toString(36)}_${seed}`;
}

function createDefaultOrganogramName(index = 1) {
  return t('business.organogram.default_name', { index });
}

function isOrganogramAnchor(value) {
  return ORGANOGRAM_ANCHORS.includes(String(value || '').trim());
}

function sanitizeOrganogramConnectionEndpoint(rawEndpoint, availableIds = new Set()) {
  if (!rawEndpoint || typeof rawEndpoint !== 'object') return null;
  const boxId = String(rawEndpoint.boxId || '').trim();
  const anchor = String(rawEndpoint.anchor || '').trim();
  if (!boxId || !availableIds.has(boxId) || !isOrganogramAnchor(anchor)) return null;
  return { boxId, anchor };
}

function buildOrganogramConnectionKey(connection) {
  const left = `${connection.from.boxId}:${connection.from.anchor}`;
  const right = `${connection.to.boxId}:${connection.to.anchor}`;
  return left < right ? `${left}|${right}` : `${right}|${left}`;
}

function normalizeOrganogramConnections(rawConnections, levels = []) {
  const availableIds = new Set();
  (levels || []).forEach((level) => {
    (level?.boxes || []).forEach((box) => {
      const id = String(box?.id || '').trim();
      if (id) availableIds.add(id);
    });
  });

  const normalized = [];
  const seen = new Set();
  const source = Array.isArray(rawConnections) ? rawConnections : [];
  source.forEach((rawConnection) => {
    if (!rawConnection || typeof rawConnection !== 'object') return;
    const from = sanitizeOrganogramConnectionEndpoint(rawConnection.from, availableIds);
    const to = sanitizeOrganogramConnectionEndpoint(rawConnection.to, availableIds);
    if (!from || !to) return;
    if (from.boxId === to.boxId && from.anchor === to.anchor) return;
    const candidate = { from, to };
    const key = buildOrganogramConnectionKey(candidate);
    if (seen.has(key)) return;
    seen.add(key);
    normalized.push(candidate);
  });
  return normalized;
}

function buildLegacyParentConnections(levels = []) {
  const legacy = [];
  const seen = new Set();
  for (let levelIndex = 1; levelIndex < levels.length; levelIndex += 1) {
    const boxes = levels[levelIndex]?.boxes || [];
    boxes.forEach((box) => {
      const parentId = String(box?.parentId || '').trim();
      const childId = String(box?.id || '').trim();
      if (!parentId || !childId) return;
      const candidate = {
        from: { boxId: parentId, anchor: 'bottom' },
        to: { boxId: childId, anchor: 'top' },
      };
      const key = buildOrganogramConnectionKey(candidate);
      if (seen.has(key)) return;
      seen.add(key);
      legacy.push(candidate);
    });
  }
  return normalizeOrganogramConnections(legacy, levels);
}

function normalizeOrganogramItem(item, index = 0) {
  const normalized = normalizeOrganogram(item);
  const idSeed = String(item?.id || '').trim().slice(0, 80);
  const id = idSeed || createOrganogramId();
  const nameSeed = String(item?.name || '').trim().slice(0, 120);
  const name = nameSeed || createDefaultOrganogramName(index + 1);
  return {
    id,
    name,
    levels: normalized.levels,
    connections: normalized.connections,
  };
}

function normalizeOrganogramsFromBusiness(business) {
  const orgData = business?.others?.organograms;
  let items = [];
  let selectedId = '';
  let savedCount = 0;

  if (orgData && typeof orgData === 'object' && Array.isArray(orgData.items)) {
    items = orgData.items.map((item, index) => normalizeOrganogramItem(item, index));
    selectedId = String(orgData.selectedId || '').trim();
    savedCount = items.length;
  } else if (business?.others?.organogram && typeof business.others.organogram === 'object') {
    items = [normalizeOrganogramItem({
      id: 'og_legacy',
      name: createDefaultOrganogramName(1),
      levels: business.others.organogram.levels,
    }, 0)];
    selectedId = items[0].id;
    savedCount = 1;
  }

  if (!selectedId || !items.some((item) => item.id === selectedId)) {
    selectedId = items[0]?.id || '';
  }
  return { items, selectedId, savedCount };
}

function cloneLevels(levels = []) {
  return (levels || []).map((level) => ({
    boxes: (level?.boxes || []).map((box) => ({
      id: String(box?.id || ''),
      title: String(box?.title || ''),
      parentId: box?.parentId ? String(box.parentId) : null,
    })),
  }));
}

function cloneConnections(connections = []) {
  return (connections || []).map((connection) => ({
    from: {
      boxId: String(connection?.from?.boxId || ''),
      anchor: String(connection?.from?.anchor || ''),
    },
    to: {
      boxId: String(connection?.to?.boxId || ''),
      anchor: String(connection?.to?.anchor || ''),
    },
  }));
}

function getSelectedOrganogramIndex() {
  return organogramState.organograms.findIndex((item) => String(item?.id || '') === String(organogramState.selectedId || ''));
}

function getSelectedOrganogram() {
  const index = getSelectedOrganogramIndex();
  return index >= 0 ? organogramState.organograms[index] : null;
}

function ensureOrganogramWorkingItem() {
  if (organogramState.organograms.length) return;
  const first = normalizeOrganogramItem({}, 0);
  organogramState.organograms.push(first);
  organogramState.selectedId = first.id;
}

function syncEditorIntoSelectedOrganogram() {
  const selected = getSelectedOrganogram();
  if (!selected) return;
  selected.name = String(organogramState.name || '').trim().slice(0, 120) || selected.name || createDefaultOrganogramName(1);
  selected.levels = cloneLevels(organogramState.levels);
  selected.connections = cloneConnections(organogramState.connections);
}

function loadSelectedOrganogramIntoEditor() {
  const selected = getSelectedOrganogram();
  if (!selected) {
    organogramState.levels = [createOrganogramLevel(0, 1)];
    organogramState.connections = [];
    organogramState.name = createDefaultOrganogramName(1);
    return;
  }
  organogramState.levels = cloneLevels(selected.levels);
  organogramState.connections = cloneConnections(selected.connections || []);
  sanitizeOrganogramConnections();
  organogramState.name = String(selected.name || createDefaultOrganogramName(1));
}

function selectOrganogramById(nextId) {
  const targetId = String(nextId || '').trim();
  if (!targetId) return;
  const current = getSelectedOrganogram();
  if (current && current.id === targetId) return;
  syncEditorIntoSelectedOrganogram();
  organogramState.selectedId = targetId;
  loadSelectedOrganogramIntoEditor();
}

function addNewOrganogram() {
  syncEditorIntoSelectedOrganogram();
  const next = normalizeOrganogramItem({}, organogramState.organograms.length);
  organogramState.organograms.push(next);
  organogramState.selectedId = next.id;
  loadSelectedOrganogramIntoEditor();
}

function updateOrganogramBadge() {
  const count = Number(organogramState.savedCount || 0);
  if (!organogramEl.triggerBadge) return;
  organogramEl.triggerBadge.textContent = String(count);
  organogramEl.triggerBadge.hidden = count <= 0;
  organogramEl.triggerBadge.classList.toggle('hide-zero', count <= 0);
}

function normalizeOrganogram(rawValue) {
  if (!rawValue || typeof rawValue !== 'object') {
    const levels = [createOrganogramLevel(0, 1)];
    return { levels, connections: [] };
  }

  const rawLevels = Array.isArray(rawValue.levels) ? rawValue.levels : [];
  const safeLevels = (rawLevels.length ? rawLevels : [{}])
    .slice(0, ORGANOGRAM_LIMITS.maxLevels)
    .map((rawLevel, levelIndex) => {
      const levelData = rawLevel && typeof rawLevel === 'object' ? rawLevel : {};
      const rawBoxes = Array.isArray(levelData.boxes) ? levelData.boxes : [];
      const desiredCount = clampInteger(
        rawBoxes.length || levelData.boxCount || 1,
        1,
        ORGANOGRAM_LIMITS.maxBoxesPerLevel,
        1
      );
      const boxes = [];
      const ids = new Set();
      for (let boxIndex = 0; boxIndex < desiredCount; boxIndex += 1) {
        const source = rawBoxes[boxIndex] && typeof rawBoxes[boxIndex] === 'object'
          ? rawBoxes[boxIndex]
          : {};
        boxes.push(createOrganogramBox(levelIndex, boxIndex, source, ids));
      }
      return { boxes };
    });

  for (let levelIndex = 1; levelIndex < safeLevels.length; levelIndex += 1) {
    const parentIds = new Set((safeLevels[levelIndex - 1]?.boxes || []).map((box) => box.id));
    (safeLevels[levelIndex]?.boxes || []).forEach((box) => {
      if (!box.parentId || !parentIds.has(box.parentId)) {
        box.parentId = null;
      }
    });
  }

  const rawConnections = Array.isArray(rawValue.connections) ? rawValue.connections : [];
  const normalizedConnections = normalizeOrganogramConnections(rawConnections, safeLevels);
  const connections = normalizedConnections.length
    ? normalizedConnections
    : buildLegacyParentConnections(safeLevels);
  return { levels: safeLevels, connections };
}

function sanitizeOrganogramConnections() {
  const availableIds = new Set();
  (organogramState.levels || []).forEach((level) => {
    (level?.boxes || []).forEach((box) => {
      const id = String(box?.id || '').trim();
      if (id) availableIds.add(id);
    });
  });

  organogramState.connections = normalizeOrganogramConnections(
    organogramState.connections,
    organogramState.levels
  );

  if (organogramState.activeLinkStart) {
    const active = sanitizeOrganogramConnectionEndpoint(
      organogramState.activeLinkStart,
      availableIds
    );
    if (!active) {
      organogramState.activeLinkStart = null;
      organogramState.linkPreviewPoint = null;
    } else {
      organogramState.activeLinkStart = active;
    }
  }
}

function getOrganogramPayload() {
  syncEditorIntoSelectedOrganogram();
  return {
    items: organogramState.organograms.map((item) => ({
      id: String(item?.id || ''),
      name: String(item?.name || ''),
      levels: cloneLevels(item?.levels || []),
      connections: cloneConnections(item?.connections || []),
    })),
    selectedId: String(organogramState.selectedId || ''),
  };
}

function getOrganogramSnapshot() {
  return JSON.stringify(getOrganogramPayload());
}

function getOrganogramBoxTotal() {
  return (organogramState.levels || []).reduce((total, level) => {
    return total + (Array.isArray(level?.boxes) ? level.boxes.length : 0);
  }, 0);
}

function setOrganogramStatus(message = '', isError = false) {
  if (!organogramEl.importStatus) return;
  organogramEl.importStatus.textContent = message || t('business.organogram.import_hint');
  organogramEl.importStatus.classList.toggle('is-error', Boolean(isError));
}

function updateOrganogramSummary() {
  if (!organogramEl.summary) return;
  const summary = t('business.organogram.summary', {
    levels: organogramState.levels.length,
    boxes: getOrganogramBoxTotal(),
  });
  const hasUnsavedChanges = organogramState.lastSavedSnapshot !== getOrganogramSnapshot();
  const base = organogramState.name
    ? `${organogramState.name} - ${summary}`
    : summary;
  organogramEl.summary.textContent = hasUnsavedChanges
    ? `${base} - ${t('business.organogram.unsaved')}`
    : base;
}

function loadOrganogramFromBusiness(business) {
  const parsed = normalizeOrganogramsFromBusiness(business);
  organogramState.organograms = parsed.items;
  organogramState.selectedId = parsed.selectedId;
  organogramState.savedCount = parsed.savedCount;
  organogramState.loaded = true;
  organogramState.lastSavedSnapshot = JSON.stringify({
    items: parsed.items.map((item) => ({
      id: item.id,
      name: item.name,
      levels: cloneLevels(item.levels),
      connections: cloneConnections(item.connections || []),
    })),
    selectedId: parsed.selectedId,
  });
  ensureOrganogramWorkingItem();
  if (!organogramState.selectedId) {
    organogramState.selectedId = organogramState.organograms[0]?.id || '';
  }
  loadSelectedOrganogramIntoEditor();
  if (!parsed.items.length) {
    organogramState.lastSavedSnapshot = getOrganogramSnapshot();
  }
  updateOrganogramBadge();
}

function ensureOrganogramLoaded() {
  if (organogramState.loaded) return;
  loadOrganogramFromBusiness(currentBusiness);
}

function sanitizeOrganogramParents(startLevel = 1) {
  if (!Array.isArray(organogramState.levels)) return;
  for (let levelIndex = Math.max(1, startLevel); levelIndex < organogramState.levels.length; levelIndex += 1) {
    const parentIds = new Set((organogramState.levels[levelIndex - 1]?.boxes || []).map((box) => box.id));
    (organogramState.levels[levelIndex]?.boxes || []).forEach((box) => {
      if (!box.parentId || !parentIds.has(box.parentId)) {
        box.parentId = null;
      }
    });
  }
}

function setOrganogramLevels(nextLevelCount) {
  const desired = clampInteger(nextLevelCount, 1, ORGANOGRAM_LIMITS.maxLevels, 1);
  if (!Array.isArray(organogramState.levels)) organogramState.levels = [];

  while (organogramState.levels.length < desired) {
    organogramState.levels.push(createOrganogramLevel(organogramState.levels.length, 1));
  }
  if (organogramState.levels.length > desired) {
    organogramState.levels.splice(desired);
  }
  sanitizeOrganogramParents(1);
  sanitizeOrganogramConnections();
}

function setOrganogramBoxCount(levelIndex, nextBoxCount) {
  const level = organogramState.levels[levelIndex];
  if (!level) return;
  const boxes = Array.isArray(level.boxes) ? level.boxes : [];
  const desired = clampInteger(nextBoxCount, 1, ORGANOGRAM_LIMITS.maxBoxesPerLevel, boxes.length || 1);
  const ids = new Set(boxes.map((box) => String(box?.id || '').trim()).filter(Boolean));

  while (boxes.length < desired) {
    boxes.push(createOrganogramBox(levelIndex, boxes.length, {}, ids));
  }

  if (boxes.length > desired) {
    const removedIds = boxes.splice(desired).map((box) => String(box?.id || ''));
    const nextLevel = organogramState.levels[levelIndex + 1];
    if (nextLevel?.boxes?.length) {
      nextLevel.boxes.forEach((box) => {
        if (removedIds.includes(String(box?.parentId || ''))) {
          box.parentId = null;
        }
      });
    }
  }

  level.boxes = boxes;
  sanitizeOrganogramParents(levelIndex + 1);
  sanitizeOrganogramConnections();
}

function setOrganogramZoom(nextZoom) {
  const parsed = Number.parseFloat(nextZoom);
  if (!Number.isFinite(parsed)) return;
  const clamped = Math.max(ORGANOGRAM_ZOOM.min, Math.min(ORGANOGRAM_ZOOM.max, parsed));
  organogramState.zoom = Number(clamped.toFixed(2));

  if (organogramEl.stage) {
    organogramEl.stage.style.setProperty('--organogram-zoom', String(organogramState.zoom));
  }
  if (organogramEl.zoomLabel) {
    organogramEl.zoomLabel.textContent = `${Math.round(organogramState.zoom * 100)}%`;
  }
  if (organogramEl.zoomInBtn) {
    organogramEl.zoomInBtn.disabled = organogramState.zoom >= ORGANOGRAM_ZOOM.max;
    organogramEl.zoomInBtn.title = 'Aumentar zoom';
  }
  if (organogramEl.zoomOutBtn) {
    organogramEl.zoomOutBtn.disabled = organogramState.zoom <= ORGANOGRAM_ZOOM.min;
    organogramEl.zoomOutBtn.title = 'Reduzir zoom';
  }

  requestAnimationFrame(drawOrganogramLines);
}

function createOrganogramSvgPath(d, className = 'organogram-line') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  node.setAttribute('d', d);
  node.setAttribute('class', className);
  return node;
}

function getOrganogramNodeMetrics(stageEl, nodeEl) {
  const stageRect = stageEl.getBoundingClientRect();
  const rect = nodeEl.getBoundingClientRect();
  const left = rect.left - stageRect.left + stageEl.scrollLeft;
  const top = rect.top - stageRect.top + stageEl.scrollTop;
  return {
    leftX: left,
    rightX: left + rect.width,
    centerX: left + rect.width / 2,
    centerY: top + rect.height / 2,
    topY: top,
    bottomY: top + rect.height,
  };
}

function getOrganogramAnchorPoint(metrics, anchor) {
  const leftX = Number.isFinite(metrics?.leftX) ? metrics.leftX : metrics?.x;
  const rightX = Number.isFinite(metrics?.rightX) ? metrics.rightX : (metrics?.x + (metrics?.width || 0));
  const topY = Number.isFinite(metrics?.topY) ? metrics.topY : metrics?.y;
  const bottomY = Number.isFinite(metrics?.bottomY) ? metrics.bottomY : (metrics?.y + (metrics?.height || 0));
  const centerX = Number.isFinite(metrics?.centerX) ? metrics.centerX : (leftX + ((rightX - leftX) / 2));
  const centerY = Number.isFinite(metrics?.centerY) ? metrics.centerY : (topY + ((bottomY - topY) / 2));
  switch (anchor) {
    case 'top':
      return { x: centerX, y: topY };
    case 'right':
      return { x: rightX, y: centerY };
    case 'bottom':
      return { x: centerX, y: bottomY };
    case 'left':
      return { x: leftX, y: centerY };
    default:
      return { x: centerX, y: centerY };
  }
}

function pointsToOrthogonalPath(points = []) {
  const sanitized = [];
  points.forEach((point) => {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    const rounded = { x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 };
    const previous = sanitized[sanitized.length - 1];
    if (!previous || previous.x !== rounded.x || previous.y !== rounded.y) {
      sanitized.push(rounded);
    }
  });
  if (!sanitized.length) return '';
  return sanitized.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
}

function buildOrthogonalConnectionPath(startPoint, startAnchor, endPoint, endAnchor, stubScale = organogramState.zoom) {
  const startDirection = ORGANOGRAM_ANCHOR_DIRECTIONS[startAnchor] || { dx: 0, dy: 1 };
  const endDirection = ORGANOGRAM_ANCHOR_DIRECTIONS[endAnchor] || { dx: 0, dy: -1 };
  const stub = 16 * (Number.isFinite(stubScale) ? stubScale : 1);

  const startStub = {
    x: startPoint.x + (startDirection.dx * stub),
    y: startPoint.y + (startDirection.dy * stub),
  };
  const endStub = {
    x: endPoint.x + (endDirection.dx * stub),
    y: endPoint.y + (endDirection.dy * stub),
  };

  const midpoint = Math.abs(startDirection.dx) === 1
    ? { x: endStub.x, y: startStub.y }
    : { x: startStub.x, y: endStub.y };

  return pointsToOrthogonalPath([
    startPoint,
    startStub,
    midpoint,
    endStub,
    endPoint,
  ]);
}

function buildOrthogonalPreviewPath(startPoint, startAnchor, endPoint) {
  const startDirection = ORGANOGRAM_ANCHOR_DIRECTIONS[startAnchor] || { dx: 0, dy: 1 };
  const inferredEndAnchor = Math.abs(endPoint.x - startPoint.x) > Math.abs(endPoint.y - startPoint.y)
    ? (endPoint.x >= startPoint.x ? 'left' : 'right')
    : (endPoint.y >= startPoint.y ? 'top' : 'bottom');
  const endDirection = ORGANOGRAM_ANCHOR_DIRECTIONS[inferredEndAnchor];
  const stub = 16 * organogramState.zoom;

  const startStub = {
    x: startPoint.x + (startDirection.dx * stub),
    y: startPoint.y + (startDirection.dy * stub),
  };
  const endStub = {
    x: endPoint.x + (endDirection.dx * stub),
    y: endPoint.y + (endDirection.dy * stub),
  };

  const midpoint = Math.abs(startDirection.dx) === 1
    ? { x: endStub.x, y: startStub.y }
    : { x: startStub.x, y: endStub.y };

  return pointsToOrthogonalPath([
    startPoint,
    startStub,
    midpoint,
    endStub,
    endPoint,
  ]);
}

function drawOrganogramLines() {
  const stage = organogramEl.stage;
  const svg = organogramEl.lines;
  if (!stage || !svg || organogramEl.modal?.hidden) return;

  const width = Math.max(stage.scrollWidth || 0, stage.clientWidth || 0, 1);
  const height = Math.max(stage.scrollHeight || 0, stage.clientHeight || 0, 1);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.innerHTML = '';

  const nodeElements = Array.from(stage.querySelectorAll('.organogram-box[data-box-id]'));
  if (!nodeElements.length) return;

  const metricsById = new Map();
  nodeElements.forEach((nodeEl) => {
    const boxId = String(nodeEl.dataset.boxId || '').trim();
    if (!boxId) return;
    metricsById.set(boxId, getOrganogramNodeMetrics(stage, nodeEl));
  });

  organogramState.connections.forEach((connection) => {
    const fromMetrics = metricsById.get(connection?.from?.boxId);
    const toMetrics = metricsById.get(connection?.to?.boxId);
    if (!fromMetrics || !toMetrics) return;
    const startPoint = getOrganogramAnchorPoint(fromMetrics, connection.from.anchor);
    const endPoint = getOrganogramAnchorPoint(toMetrics, connection.to.anchor);
    const pathData = buildOrthogonalConnectionPath(
      startPoint,
      connection.from.anchor,
      endPoint,
      connection.to.anchor
    );
    if (!pathData) return;
    svg.appendChild(createOrganogramSvgPath(pathData, 'organogram-line'));
  });

  if (organogramState.activeLinkStart && organogramState.linkPreviewPoint) {
    const startMetrics = metricsById.get(organogramState.activeLinkStart.boxId);
    if (startMetrics) {
      const startPoint = getOrganogramAnchorPoint(startMetrics, organogramState.activeLinkStart.anchor);
      const pathData = buildOrthogonalPreviewPath(
        startPoint,
        organogramState.activeLinkStart.anchor,
        organogramState.linkPreviewPoint
      );
      if (pathData) {
        svg.appendChild(createOrganogramSvgPath(pathData, 'organogram-line preview'));
      }
    }
  }
}

function renderOrganogramSelectOptions() {
  if (!organogramEl.select) return;
  const currentValue = String(organogramState.selectedId || '');
  organogramEl.select.innerHTML = '';

  organogramState.organograms.forEach((item, index) => {
    const option = document.createElement('option');
    option.value = String(item.id || '');
    option.textContent = item.name || createDefaultOrganogramName(index + 1);
    organogramEl.select.appendChild(option);
  });

  if (organogramState.organograms.length) {
    organogramEl.select.value = currentValue && organogramState.organograms.some((item) => item.id === currentValue)
      ? currentValue
      : (organogramState.organograms[0].id || '');
    if (!organogramState.selectedId) {
      organogramState.selectedId = organogramEl.select.value;
    }
  }
}

function renderOrganogramLevelRows() {
  if (!organogramEl.levelRows) return;
  organogramEl.levelRows.innerHTML = '';

  organogramState.levels.forEach((level, levelIndex) => {
    const row = document.createElement('div');
    row.className = 'organogram-level-row';

    const title = document.createElement('p');
    title.textContent = t('business.organogram.level_label', { index: levelIndex + 1 });

    const countLabel = document.createElement('label');
    const countText = document.createElement('span');
    countText.textContent = t('business.organogram.functions_per_level');

    const countInput = document.createElement('input');
    countInput.type = 'number';
    countInput.min = '1';
    countInput.max = String(ORGANOGRAM_LIMITS.maxBoxesPerLevel);
    countInput.step = '1';
    countInput.value = String(Array.isArray(level?.boxes) ? level.boxes.length : 1);
    countInput.addEventListener('change', () => {
      setOrganogramBoxCount(levelIndex, countInput.value);
      renderOrganogram();
    });

    countLabel.appendChild(countText);
    countLabel.appendChild(countInput);
    row.appendChild(title);
    row.appendChild(countLabel);
    organogramEl.levelRows.appendChild(row);
  });

  if (organogramEl.levelsInput) {
    organogramEl.levelsInput.value = String(organogramState.levels.length || 1);
  }
}

function cancelOrganogramLinkSelection() {
  if (!organogramState.activeLinkStart && !organogramState.linkPreviewPoint) return;
  organogramState.activeLinkStart = null;
  organogramState.linkPreviewPoint = null;
  drawOrganogramLines();
}

function commitOrganogramConnection(startEndpoint, endEndpoint) {
  if (!startEndpoint || !endEndpoint) return;
  if (startEndpoint.boxId === endEndpoint.boxId) {
    setOrganogramStatus('Selecione pontos de caixas diferentes para ligar.', true);
    return;
  }

  const candidate = {
    from: { boxId: startEndpoint.boxId, anchor: startEndpoint.anchor },
    to: { boxId: endEndpoint.boxId, anchor: endEndpoint.anchor },
  };
  const nextKey = buildOrganogramConnectionKey(candidate);
  const existingIndex = organogramState.connections.findIndex(
    (connection) => buildOrganogramConnectionKey(connection) === nextKey
  );
  const alreadyExists = existingIndex >= 0;
  if (alreadyExists) {
    organogramState.connections.splice(existingIndex, 1);
    updateOrganogramSummary();
    setOrganogramStatus('Ligacao removida.');
    return;
  }

  organogramState.connections.push(candidate);
  sanitizeOrganogramConnections();
  updateOrganogramSummary();
  setOrganogramStatus('Ligacao criada com sucesso.');
}

function handleOrganogramConnectorClick(boxId, anchor, event) {
  event.preventDefault();
  event.stopPropagation();

  const endpoint = { boxId: String(boxId || '').trim(), anchor: String(anchor || '').trim() };
  if (!endpoint.boxId || !isOrganogramAnchor(endpoint.anchor)) return;

  if (!organogramState.activeLinkStart) {
    organogramState.activeLinkStart = endpoint;
    organogramState.linkPreviewPoint = null;
    setOrganogramStatus('Selecione o segundo ponto para criar a ligacao.');
    renderOrganogramCanvas();
    return;
  }

  commitOrganogramConnection(organogramState.activeLinkStart, endpoint);
  organogramState.activeLinkStart = null;
  organogramState.linkPreviewPoint = null;
  renderOrganogramCanvas();
}

function updateOrganogramLinkPreviewFromPointer(event) {
  if (!organogramState.activeLinkStart || !organogramEl.stage) return;
  const stageRect = organogramEl.stage.getBoundingClientRect();
  organogramState.linkPreviewPoint = {
    x: (event.clientX - stageRect.left) + organogramEl.stage.scrollLeft,
    y: (event.clientY - stageRect.top) + organogramEl.stage.scrollTop,
  };
  drawOrganogramLines();
}

function createOrganogramConnectorButton(boxId, anchor) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'organogram-connector';
  button.dataset.anchor = anchor;
  button.dataset.boxId = String(boxId || '');
  button.title = `${anchor}`;
  if (
    organogramState.activeLinkStart
    && organogramState.activeLinkStart.boxId === String(boxId || '')
    && organogramState.activeLinkStart.anchor === anchor
  ) {
    button.classList.add('is-active');
  }
  button.addEventListener('click', (event) => handleOrganogramConnectorClick(boxId, anchor, event));
  return button;
}

function renderOrganogramCanvas() {
  if (!organogramEl.canvas) return;
  organogramEl.canvas.innerHTML = '';

  if (!organogramState.levels.length) {
    const empty = document.createElement('p');
    empty.className = 'organogram-empty';
    empty.textContent = t('business.organogram.empty_canvas');
    organogramEl.canvas.appendChild(empty);
    drawOrganogramLines();
    return;
  }

  organogramState.levels.forEach((level, levelIndex) => {
    const levelRow = document.createElement('div');
    levelRow.className = 'organogram-level';
    levelRow.dataset.levelIndex = String(levelIndex);

    const boxes = Array.isArray(level?.boxes) ? level.boxes : [];
    boxes.forEach((box, boxIndex) => {
      const card = document.createElement('div');
      card.className = 'organogram-box';
      card.dataset.boxId = String(box.id || '');

      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.className = 'organogram-box-title';
      titleInput.placeholder = t('business.organogram.box_placeholder', { index: boxIndex + 1 });
      titleInput.value = String(box.title || '');
      titleInput.addEventListener('input', (event) => {
        box.title = String(event?.target?.value || '');
        updateOrganogramSummary();
        drawOrganogramLines();
      });
      card.appendChild(titleInput);
      ORGANOGRAM_ANCHORS.forEach((anchor) => {
        card.appendChild(createOrganogramConnectorButton(box.id, anchor));
      });

      levelRow.appendChild(card);
    });

    organogramEl.canvas.appendChild(levelRow);
  });

  requestAnimationFrame(drawOrganogramLines);
}

function getHistogramDocumentsForOrganogram() {
  if (!Array.isArray(allDocuments)) return [];
  return allDocuments.filter((doc) => String(doc?.type || '').toLowerCase() === 'histogram');
}

function refreshOrganogramHistogramSelect() {
  if (!organogramEl.histogramSelect || !organogramEl.importBtn) return;
  const currentValue = String(organogramEl.histogramSelect.value || '');
  const docs = getHistogramDocumentsForOrganogram();
  organogramEl.histogramSelect.innerHTML = '';

  if (!docs.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = t('business.organogram.import_empty');
    organogramEl.histogramSelect.appendChild(option);
    organogramEl.importBtn.disabled = true;
    return;
  }

  docs.forEach((doc, index) => {
    const option = document.createElement('option');
    option.value = String(doc._id || '');
    option.textContent = doc.title || t('business.organogram.histogram_default', { index: index + 1 });
    organogramEl.histogramSelect.appendChild(option);
  });

  if (currentValue && docs.some((doc) => String(doc?._id || '') === currentValue)) {
    organogramEl.histogramSelect.value = currentValue;
  }
  organogramEl.importBtn.disabled = false;
}

function extractRolesFromHistogramDocument(documentData) {
  if (!documentData || typeof documentData !== 'object') return [];
  const versions = Array.isArray(documentData.versions) ? documentData.versions : [];
  if (!versions.length) return [];

  const consolidatedRaw = documentData.consolidated;
  const consolidatedId = typeof consolidatedRaw === 'string'
    ? consolidatedRaw
    : consolidatedRaw?._id;
  const selectedVersion = consolidatedId
    ? (versions.find((version) => String(version?._id || '') === String(consolidatedId)) || versions[versions.length - 1])
    : versions[versions.length - 1];

  const rows = selectedVersion?.grid?.rows;
  const names = [];
  const pushName = (value, fallback = '') => {
    const safe = String(value || fallback || '').trim();
    if (!safe) return;
    names.push(safe);
  };

  if (rows instanceof Map) {
    rows.forEach((row, key) => pushName(row?.label, key));
  } else if (Array.isArray(rows)) {
    rows.forEach((row, index) => {
      pushName(row?.label || row?.name || row?.title || row?.role, t('business.organogram.box_ref', { index: index + 1 }));
    });
  } else if (rows && typeof rows === 'object') {
    Object.entries(rows).forEach(([key, row]) => {
      pushName(row?.label || row?.name || row?.title, key);
    });
  }

  const seen = new Set();
  const unique = [];
  names.forEach((name) => {
    const normalized = name.toLocaleLowerCase(getLocale()).trim();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    unique.push(name);
  });

  unique.sort((a, b) => a.localeCompare(b, getLocale(), { sensitivity: 'base' }));
  return unique;
}

async function importHistogramRolesIntoOrganogram() {
  if (organogramState.importing || !organogramEl.histogramSelect) return;
  const selectedId = String(organogramEl.histogramSelect.value || '').trim();
  if (!selectedId) {
    setOrganogramStatus(t('business.organogram.import_pick'), true);
    return;
  }

  organogramState.importing = true;
  if (organogramEl.importBtn) organogramEl.importBtn.disabled = true;
  setOrganogramStatus(t('business.loading_versions'));

  try {
    const histogramDocument = await documentService.getById(selectedId);
    const roleNames = extractRolesFromHistogramDocument(histogramDocument);
    if (!roleNames.length) {
      setOrganogramStatus(t('business.organogram.import_no_roles'), true);
      return;
    }

    let imported = 0;
    organogramState.levels.forEach((level) => {
      (level?.boxes || []).forEach((box) => {
        if (imported >= roleNames.length) return;
        box.title = roleNames[imported];
        imported += 1;
      });
    });

    renderOrganogram();
    if (imported < roleNames.length) {
      setOrganogramStatus(t('business.organogram.import_partial', { imported, total: roleNames.length }));
    } else {
      setOrganogramStatus(t('business.organogram.import_success', { count: imported }));
    }
  } catch (error) {
    console.error('[business] Falha ao importar funcoes do histograma', error);
    setOrganogramStatus(t('business.organogram.import_error'), true);
  } finally {
    organogramState.importing = false;
    refreshOrganogramHistogramSelect();
  }
}

function buildOrganogramExportLayout(levels = [], connections = []) {
  const boxWidth = 300;
  const boxHeight = 96;
  const gapX = 40;
  const gapY = 120;
  const padding = 56;

  const normalizedLevels = levels.map((level) => ({
    boxes: Array.isArray(level?.boxes) ? level.boxes : [],
  }));

  const rowWidths = normalizedLevels.map((level) => {
    const count = Math.max(level.boxes.length, 1);
    return (count * boxWidth) + ((count - 1) * gapX);
  });
  const contentWidth = Math.max(...rowWidths, boxWidth);
  const contentHeight = (normalizedLevels.length * boxHeight) + (Math.max(0, normalizedLevels.length - 1) * gapY);

  const width = contentWidth + (padding * 2);
  const height = contentHeight + (padding * 2);
  const boxes = [];
  const boxById = new Map();

  normalizedLevels.forEach((level, levelIndex) => {
    const rowWidth = rowWidths[levelIndex];
    const startX = padding + ((contentWidth - rowWidth) / 2);
    const y = padding + (levelIndex * (boxHeight + gapY));
    level.boxes.forEach((box, boxIndex) => {
      const x = startX + (boxIndex * (boxWidth + gapX));
      const node = {
        id: String(box?.id || ''),
        title: String(box?.title || ''),
        boxIndex,
        x,
        y,
        width: boxWidth,
        height: boxHeight,
        centerX: x + (boxWidth / 2),
        centerY: y + (boxHeight / 2),
        topY: y,
        bottomY: y + boxHeight,
      };
      boxes.push(node);
      if (node.id) boxById.set(node.id, node);
    });
  });

  const safeConnections = normalizeOrganogramConnections(connections, normalizedLevels);
  const linePaths = [];

  safeConnections.forEach((connection) => {
    const fromBox = boxById.get(connection?.from?.boxId);
    const toBox = boxById.get(connection?.to?.boxId);
    if (!fromBox || !toBox) return;
    const startPoint = getOrganogramAnchorPoint(fromBox, connection.from.anchor);
    const endPoint = getOrganogramAnchorPoint(toBox, connection.to.anchor);
    const pathPoints = buildOrthogonalConnectionPath(
      startPoint,
      connection.from.anchor,
      endPoint,
      connection.to.anchor,
      1
    );
    if (!pathPoints) return;
    linePaths.push(pathPoints);
  });

  return { width, height, boxes, linePaths };
}

function drawRoundedRectPath(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function wrapCanvasText(context, text, maxWidth, maxLines = 3) {
  const safeText = String(text || '').trim();
  if (!safeText) return [];
  const words = safeText.split(/\s+/);
  const lines = [];
  let current = '';

  const pushCurrent = () => {
    if (current) lines.push(current);
    current = '';
  };

  words.forEach((word) => {
    const next = current ? `${current} ${word}` : word;
    if (context.measureText(next).width <= maxWidth) {
      current = next;
      return;
    }
    pushCurrent();
    if (context.measureText(word).width <= maxWidth) {
      current = word;
      return;
    }
    let slice = '';
    for (const char of word) {
      const candidate = `${slice}${char}`;
      if (context.measureText(candidate).width <= maxWidth) {
        slice = candidate;
      } else {
        if (slice) lines.push(slice);
        slice = char;
      }
      if (lines.length >= maxLines) break;
    }
    current = slice;
  });
  pushCurrent();
  return lines.slice(0, maxLines);
}

async function exportOrganogramPng() {
  if (!organogramState.levels.length) {
    setOrganogramStatus(t('business.organogram.empty_canvas'), true);
    return;
  }

  try {
    const layout = buildOrganogramExportLayout(organogramState.levels, organogramState.connections);
    const pixelRatio = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(layout.width * pixelRatio));
    canvas.height = Math.max(1, Math.round(layout.height * pixelRatio));
    const context = canvas.getContext('2d');
    if (!context) {
      setOrganogramStatus(t('business.organogram.export_error'), true);
      return;
    }

    context.scale(pixelRatio, pixelRatio);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, layout.width, layout.height);

    context.strokeStyle = '#64748b';
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    layout.linePaths.forEach((pathData) => {
      const path = new Path2D(pathData);
      context.stroke(path);
    });

    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '700 16px "Segoe UI", Arial, sans-serif';

    layout.boxes.forEach((box) => {
      drawRoundedRectPath(context, box.x, box.y, box.width, box.height, 14);
      context.fillStyle = '#f8fafc';
      context.fill();
      context.strokeStyle = '#cbd5e1';
      context.lineWidth = 1.5;
      context.stroke();

      const text = box.title || t('business.organogram.box_ref', { index: box.boxIndex + 1 });
      context.fillStyle = '#0f172a';
      const lines = wrapCanvasText(context, text, box.width - 26, 3);
      const lineHeight = 18;
      const firstY = box.y + (box.height / 2) - (((lines.length - 1) * lineHeight) / 2);
      lines.forEach((line, index) => {
        context.fillText(line, box.centerX, firstY + (index * lineHeight));
      });
    });

    const fileName = sanitizeFilename(
      `${currentBusiness?.title || 'negocio'}_${organogramState.name || 'organograma'}`,
      'organograma'
    );
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1));
    if (!blob) {
      setOrganogramStatus(t('business.organogram.export_error'), true);
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${fileName}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setOrganogramStatus(t('business.organogram.export_success'));
  } catch (error) {
    console.error('[business] Falha ao exportar organograma em PNG', error);
    setOrganogramStatus(t('business.organogram.export_error'), true);
  }
}

async function saveOrganogram() {
  if (organogramState.saving || !currentBusiness?._id) return;
  organogramState.saving = true;
  if (organogramEl.saveBtn) organogramEl.saveBtn.disabled = true;

  try {
    const payload = getOrganogramPayload();
    await businessService.updateBusiness(id, { organograms: payload });
    if (!currentBusiness.others || typeof currentBusiness.others !== 'object') {
      currentBusiness.others = {};
    }
    currentBusiness.others.organograms = payload;
    const selectedItem = payload.items.find((item) => item.id === payload.selectedId) || payload.items[0] || null;
    currentBusiness.others.organogram = selectedItem
      ? {
        levels: selectedItem.levels,
        connections: selectedItem.connections || [],
        updatedAt: new Date().toISOString(),
      }
      : null;
    organogramState.savedCount = payload.items.length;
    organogramState.lastSavedSnapshot = getOrganogramSnapshot();
    updateOrganogramBadge();
    updateOrganogramSummary();
    setOrganogramStatus(t('business.organogram.save_success'));
  } catch (error) {
    console.error('[business] Falha ao salvar organograma', error);
    setOrganogramStatus(t('business.organogram.save_error'), true);
  } finally {
    organogramState.saving = false;
    if (organogramEl.saveBtn) organogramEl.saveBtn.disabled = false;
  }
}

function renderOrganogram() {
  sanitizeOrganogramConnections();
  renderOrganogramSelectOptions();
  renderOrganogramLevelRows();
  renderOrganogramCanvas();
  if (organogramEl.nameInput) {
    organogramEl.nameInput.value = organogramState.name || '';
  }
  setOrganogramZoom(organogramState.zoom);
  updateOrganogramSummary();
  updateOrganogramBadge();
}

function openOrganogramModal() {
  if (!organogramEl.modal) return;
  if (!currentBusiness?._id) return;
  ensureOrganogramLoaded();
  cancelOrganogramLinkSelection();
  refreshOrganogramHistogramSelect();
  setOrganogramStatus();
  renderOrganogram();
  organogramEl.modal.hidden = false;
  requestAnimationFrame(drawOrganogramLines);
}

function closeOrganogramModal() {
  if (!organogramEl.modal) return;
  cancelOrganogramLinkSelection();
  organogramEl.modal.hidden = true;
}

function setupOrganogram() {
  if (!openOrganogramBtn || !organogramEl.modal) return;
  if (openOrganogramBtn.dataset.boundOrganogram === '1') return;

  openOrganogramBtn.addEventListener('click', openOrganogramModal);
  organogramEl.closeBtn?.addEventListener('click', closeOrganogramModal);
  organogramEl.closeFooterBtn?.addEventListener('click', closeOrganogramModal);
  organogramEl.modal.addEventListener('click', (event) => {
    if (event.target === organogramEl.modal) closeOrganogramModal();
  });

  organogramEl.select?.addEventListener('change', () => {
    ensureOrganogramLoaded();
    selectOrganogramById(organogramEl.select.value);
    renderOrganogram();
  });

  organogramEl.newBtn?.addEventListener('click', () => {
    ensureOrganogramLoaded();
    addNewOrganogram();
    setOrganogramStatus(t('business.organogram.new_created'));
    renderOrganogram();
  });

  organogramEl.nameInput?.addEventListener('input', (event) => {
    organogramState.name = String(event?.target?.value || '');
    updateOrganogramSummary();
    renderOrganogramSelectOptions();
  });

  organogramEl.levelsInput?.addEventListener('change', () => {
    ensureOrganogramLoaded();
    setOrganogramLevels(organogramEl.levelsInput.value);
    renderOrganogram();
  });
  organogramEl.saveBtn?.addEventListener('click', saveOrganogram);
  organogramEl.exportBtn?.addEventListener('click', exportOrganogramPng);
  organogramEl.exportToolbarBtn?.addEventListener('click', exportOrganogramPng);
  organogramEl.importBtn?.addEventListener('click', importHistogramRolesIntoOrganogram);
  organogramEl.stage?.addEventListener('scroll', drawOrganogramLines);
  organogramEl.stage?.addEventListener('mousemove', updateOrganogramLinkPreviewFromPointer);
  organogramEl.stage?.addEventListener('mouseleave', () => {
    if (!organogramState.activeLinkStart) return;
    organogramState.linkPreviewPoint = null;
    drawOrganogramLines();
  });
  organogramEl.stage?.addEventListener('click', () => {
    if (!organogramState.activeLinkStart) return;
    cancelOrganogramLinkSelection();
    setOrganogramStatus();
    renderOrganogramCanvas();
  });
  organogramEl.zoomInBtn?.addEventListener('click', () => {
    setOrganogramZoom(organogramState.zoom + ORGANOGRAM_ZOOM.step);
  });
  organogramEl.zoomOutBtn?.addEventListener('click', () => {
    setOrganogramZoom(organogramState.zoom - ORGANOGRAM_ZOOM.step);
  });
  window.addEventListener('resize', drawOrganogramLines);
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!organogramState.activeLinkStart || organogramEl.modal?.hidden) return;
    cancelOrganogramLinkSelection();
    setOrganogramStatus();
    renderOrganogramCanvas();
  });

  if (typeof ResizeObserver === 'function' && organogramEl.stage && !organogramState.resizeObserver) {
    organogramState.resizeObserver = new ResizeObserver(() => drawOrganogramLines());
    organogramState.resizeObserver.observe(organogramEl.stage);
    if (organogramEl.canvas) {
      organogramState.resizeObserver.observe(organogramEl.canvas);
    }
  }

  setOrganogramZoom(organogramState.zoom);
  updateOrganogramBadge();
  openOrganogramBtn.dataset.boundOrganogram = '1';
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function formatExecutionPlace(value) {
  const normalized = normalizeText(value);
  if (!normalized) return '';
  if (['campo', 'field', 'externo', 'externa'].includes(normalized)) return 'Campo';
  if (['escritorio', 'office', 'interno', 'interna'].includes(normalized)) return 'Escritorio';
  return String(value || '').trim();
}

function resolveExecutionPlace(business) {
  return business?.serviceExecutionPlace
    || business?.executionPlace
    || business?.others?.serviceExecutionPlace
    || business?.others?.executionPlace
    || '';
}

function renderExecutionPlace(business) {
  if (!businessEl.executionPlace) return;
  const place = formatExecutionPlace(resolveExecutionPlace(business));
  businessEl.executionPlace.textContent = place || t('business.not_informed');
}

function renderBusinessTeam(business) {
  const team = normalizeBusinessTeamSelection(resolveBusinessTeam(business));
  if (businessEl.teamSelect && BUSINESS_TEAM_OPTIONS.includes(team)) {
    businessEl.teamSelect.value = team;
  }
}

function formatUserLabel(user) {
  if (!user) return '';
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.name || user.email || '';
}

async function loadUsers() {
  if (userListLoaded) return;
  userListLoaded = true;
  try {
    const users = await apiService.user('/info', { method: 'GET' });
    allUsers = Array.isArray(users) ? users : [];
  } catch (error) {
    console.error('[business] Falha ao carregar usuarios', error);
    allUsers = [];
    userListLoaded = false;
  }
}

function resolveOwnerId(business) {
  if (!business) return '';
  const owner = business.owner;
  if (owner && typeof owner === 'object') return owner._id || '';
  return owner || '';
}

function populateOwnerSelect(ownerId, ownerLabel) {
  if (!businessEl.ownerSelect) return;
  const select = businessEl.ownerSelect;
  const currentId = String(ownerId || '').trim();
  const currentLabel = String(ownerLabel || '').trim();
  const users = Array.isArray(allUsers) ? [...allUsers] : [];
  users.sort((a, b) => {
    const aName = formatUserLabel(a);
    const bName = formatUserLabel(b);
    return aName.localeCompare(bName, 'pt-BR', { sensitivity: 'base' });
  });

  select.innerHTML = '';
  let hasCurrent = false;
  users.forEach((user) => {
    const option = document.createElement('option');
    option.value = user._id;
    option.textContent = formatUserLabel(user) || 'Usuario';
    if (currentId && String(user._id) === currentId) {
      option.selected = true;
      hasCurrent = true;
    }
    select.appendChild(option);
  });

  if (currentId && !hasCurrent) {
    const fallback = document.createElement('option');
    fallback.value = currentId;
    fallback.textContent = currentLabel || 'Responsavel atual';
    fallback.selected = true;
    select.insertBefore(fallback, select.firstChild);
  }

  if (!users.length) {
    const option = document.createElement('option');
    option.value = currentId || '';
    option.textContent = currentLabel || t('business.not_informed');
    option.selected = true;
    select.appendChild(option);
  }
}

async function ensureAdminAccess() {
  if (adminAccessPromise) return adminAccessPromise;
  adminAccessPromise = (async () => {
    const userId = authService.getUserId();
    if (!userId) return false;
    try {
      const user = await apiService.user(`/info/${userId}`, { method: 'GET' });
      authService.setUserMeta({
        role: user.role,
        team: user.team,
        permission: user.permission,
        editPermission: user.editPermission,
        pageAccess: user.pageAccess,
      });
      return authService.isAdmin();
    } catch (error) {
      console.error('[business] Falha ao validar usuario', error);
      return false;
    }
  })();
  return adminAccessPromise;
}

async function setupOwnerEditor(business) {
  if (!businessEl.ownerSelect) return;
  await loadUsers();

  const ownerId = resolveOwnerId(business);
  const ownerLabel = formatUserLabel(business?.owner);
  populateOwnerSelect(ownerId, ownerLabel);
  businessEl.ownerSelect.disabled = false;

  if (!ownerEditorReady) {
    businessEl.ownerSelect.addEventListener('change', async () => {
      const nextOwnerId = businessEl.ownerSelect.value;
      const currentOwnerId = resolveOwnerId(currentBusiness || business);
      if (!nextOwnerId || nextOwnerId === currentOwnerId) return;

      businessEl.ownerSelect.disabled = true;
      try {
        await businessService.updateBusiness(id, { owner: nextOwnerId });
        const nextOwner = allUsers.find((user) => String(user._id) === String(nextOwnerId));
        const selectedLabel = businessEl.ownerSelect.options[businessEl.ownerSelect.selectedIndex]?.textContent || '';
        const resolvedOwner = nextOwner || { _id: nextOwnerId, firstName: selectedLabel, lastName: '' };
        if (currentBusiness) {
          currentBusiness.owner = resolvedOwner;
        }
        business.owner = resolvedOwner;
        populateOwnerSelect(nextOwnerId, selectedLabel);
        renderBusinessTeam(currentBusiness || business);
      } catch (error) {
        console.error('[business] Falha ao atualizar responsavel', error);
        alert(t('business.error_update_owner'));
        businessEl.ownerSelect.value = currentOwnerId;
      } finally {
        businessEl.ownerSelect.disabled = false;
      }
    });
    ownerEditorReady = true;
  }
}

async function setupTeamEditor(business) {
  if (!businessEl.teamControls || !businessEl.teamSelect) return;

  const isAdmin = await ensureAdminAccess();
  businessEl.teamControls.hidden = false;

  const getCurrentTeam = () => resolveBusinessTeam(currentBusiness || business);

  if (!isAdmin) {
    businessEl.teamControls.classList.add('is-readonly');
    businessEl.teamSelect.disabled = true;
    return;
  }

  businessEl.teamControls.classList.remove('is-readonly');
  businessEl.teamSelect.disabled = false;

  if (!teamEditorReady) {
    businessEl.teamSelect.addEventListener('change', async () => {
      const nextTeam = businessEl.teamSelect.value;
      const currentTeam = getCurrentTeam();

      if (nextTeam === currentTeam) return;
      if (!BUSINESS_TEAM_OPTIONS.includes(nextTeam)) {
        alert(t('business.invalid_team'));
        businessEl.teamSelect.value = currentTeam;
        return;
      }

      businessEl.teamSelect.disabled = true;
      businessEl.teamControls.classList.add('is-saving');
      try {
        const updated = await businessService.updateBusiness(id, { team: nextTeam });
        const resolvedTeam = updated?.team || nextTeam;
        if (currentBusiness) {
          currentBusiness.team = resolvedTeam;
        }
        renderBusinessTeam(currentBusiness || { ...updated, team: resolvedTeam });
      } catch (error) {
        console.error('[business] Falha ao atualizar equipe', error);
        alert(t('business.error_update_team'));
        businessEl.teamSelect.value = currentTeam;
      } finally {
        businessEl.teamSelect.disabled = false;
        businessEl.teamControls.classList.remove('is-saving');
      }
    });
    teamEditorReady = true;
  }
}

function isIncludedInTotal(summaryId) {
  if (!summaryId) return true;
  return includeInTotalById.get(summaryId) ?? true;
}

function setIncludedInTotal(summaryId, include) {
  if (!summaryId) return;
  includeInTotalById.set(summaryId, include);
}

function updateBusinessTotalsFromSummaries() {
  const available = (allSummaries || []).filter((item) => item && Number.isFinite(item.total));
  const included = available.filter((item) => isIncludedInTotal(item.id));
  const totalValue = included.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
  const weightedMargin = included.reduce((acc, item) => {
    const rawProposalValue = item?.total;
    const rawMarginPct = item?.marginPct;
    if (
      rawProposalValue === null
      || rawProposalValue === undefined
      || rawProposalValue === ''
      || rawMarginPct === null
      || rawMarginPct === undefined
      || rawMarginPct === ''
    ) {
      return acc;
    }
    const proposalValue = Number(rawProposalValue);
    const marginPct = Number(rawMarginPct);
    if (!Number.isFinite(proposalValue) || !Number.isFinite(marginPct) || proposalValue <= 0) {
      return acc;
    }
    return {
      weightedSum: acc.weightedSum + (proposalValue * marginPct),
      totalWeight: acc.totalWeight + proposalValue,
    };
  }, { weightedSum: 0, totalWeight: 0 });
  const weightedMarginPct = weightedMargin.totalWeight > 0
    ? (weightedMargin.weightedSum / weightedMargin.totalWeight)
    : null;
  updateBusinessTotal(totalValue, included.length, available.length, weightedMarginPct);
}

function updateBusinessTotal(totalValue = 0, count = 0, availableCount = count, marginPct = null) {
  const safeTotal = Number.isFinite(totalValue) ? totalValue : 0;
  if (businessEl.totalValue) businessEl.totalValue.textContent = formatCurrency(safeTotal);
  if (businessEl.totalMargin) {
    businessEl.totalMargin.textContent = `${t('business.final_margin')}: ${formatPercent(marginPct)}`;
  }
  if (businessEl.totalHint) {
    if (!count) {
      businessEl.totalHint.textContent = t('business.total_hint_empty');
    } else {
      const label = count === 1 ? t('business.single_pricing_sheet') : t('business.plural_pricing_sheets');
      businessEl.totalHint.textContent = t('business.total_hint_count', { count, label });
    }
  }
}

function getCrosscheckingPipelineState(crosscheckingPayload) {
  const crosschecking = crosscheckingPayload && typeof crosscheckingPayload === 'object' && !Array.isArray(crosscheckingPayload)
    ? crosscheckingPayload
    : {};
  const pipeline = crosschecking.pipeline && typeof crosschecking.pipeline === 'object' && !Array.isArray(crosschecking.pipeline)
    ? crosschecking.pipeline
    : {};
  const md = pipeline.md && typeof pipeline.md === 'object' && !Array.isArray(pipeline.md)
    ? pipeline.md
    : {};
  const segmentedAnalysis = md.segmentedAnalysis && typeof md.segmentedAnalysis === 'object' && !Array.isArray(md.segmentedAnalysis)
    ? md.segmentedAnalysis
    : null;

  const mdExecuted = Boolean(md.completed || md?.file?.storedName);
  const segmentedExecuted = Boolean(
    segmentedAnalysis
    && (
      String(segmentedAnalysis.status || '').trim()
      || segmentedAnalysis.parsedResponse
      || String(segmentedAnalysis.rawResponse || segmentedAnalysis.response || '').trim()
    )
  );
  const pricingExecuted = Boolean(pipeline?.pricing?.completed);
  const proposalExecuted = Boolean(pipeline?.proposal?.completed);
  const contractExecuted = Boolean(pipeline?.contract?.completed);

  return {
    md: mdExecuted,
    mdSegmented: segmentedExecuted,
    pricing: pricingExecuted,
    proposal: proposalExecuted,
    contract: contractExecuted,
  };
}

function applyCrosscheckingStepStatus(element, statusCode) {
  if (!element) return;
  const normalized = ['ok', 'x', '!'].includes(String(statusCode || '').toLowerCase())
    ? String(statusCode).toLowerCase()
    : 'x';
  element.textContent = normalized;
  element.classList.toggle('is-ok', normalized === 'ok');
  element.classList.toggle('is-x', normalized === 'x');
  element.classList.toggle('is-attention', normalized === '!');
}

function renderCrosscheckingOpportunitySummary() {
  const card = document.getElementById('businessCrosscheckingCard');
  const crosschecking = currentBusiness?.others?.crosschecking || {};
  const statuses = getCrosscheckingPipelineState(crosschecking);
  const assistantStatus = String(crosschecking?.pipeline?.md?.assistant?.status || '').trim().toLowerCase();
  const segmentedStatus = String(crosschecking?.pipeline?.md?.segmentedAnalysis?.status || '').trim().toLowerCase();
  const mdCode = statuses.md
    ? (assistantStatus && assistantStatus !== 'completed' ? '!' : 'ok')
    : 'x';
  const segmentedCode = statuses.mdSegmented
    ? (segmentedStatus && segmentedStatus !== 'completed' ? '!' : 'ok')
    : 'x';
  const pricingCode = statuses.pricing ? 'ok' : 'x';
  const proposalCode = statuses.proposal ? 'ok' : 'x';
  const contractCode = statuses.contract ? 'ok' : 'x';

  const statusCodes = [mdCode, segmentedCode, pricingCode, proposalCode, contractCode];
  const executedCount = statusCodes.filter((code) => code !== 'x').length;
  const hasAttention = statusCodes.includes('!');
  const total = 5;

  applyCrosscheckingStepStatus(businessEl.crossStepMd, mdCode);
  applyCrosscheckingStepStatus(businessEl.crossStepMdSegmented, segmentedCode);
  applyCrosscheckingStepStatus(businessEl.crossStepPricing, pricingCode);
  applyCrosscheckingStepStatus(businessEl.crossStepProposal, proposalCode);
  applyCrosscheckingStepStatus(businessEl.crossStepContract, contractCode);

  if (businessEl.crossProgress) {
    businessEl.crossProgress.textContent = `${executedCount}/${total} etapas executadas.`;
  }

  if (card) {
    const allExecuted = executedCount === total && !hasAttention;
    card.classList.toggle('is-complete', allExecuted);
    card.classList.toggle('is-pending', !allExecuted || hasAttention);
  }
}

function updateConsolidatedMaster() {
  renderCrosscheckingOpportunitySummary();
}
function getClientNameFromBusiness(business) {
  return business?.client || '';
}

function extractYear(dateStr) {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) return String(parsed.getFullYear());
  const match = String(dateStr).match(/^(\d{4})/);
  return match ? match[1] : '';
}

function buildClientPageLink(business) {
  const clientName = getClientNameFromBusiness(business);
  const qs = new URLSearchParams();
  if (business?.ploomesClientId) qs.set('clientId', business.ploomesClientId);
  if (clientName) qs.set('client', clientName);
  if (!qs.toString()) return null;
  return `/public/client-business.html?${qs.toString()}`;
}

function resetBreadcrumb() {
  if (breadcrumbEl.nav) breadcrumbEl.nav.hidden = true;
  if (clientPageBtn) {
    clientPageBtn.href = '#';
    clientPageBtn.setAttribute('aria-disabled', 'true');
  }
}

function updateBreadcrumb(business) {
  if (!breadcrumbEl.nav) return;
  const year = extractYear(business?.date || business?.createdAt);
  const clientName = getClientNameFromBusiness(business) || 'Cliente';
  const businessTitle = business?.title || 'NegÃ³cio';

  if (breadcrumbEl.year) breadcrumbEl.year.textContent = year || 'Ano';
  if (breadcrumbEl.client) {
    breadcrumbEl.client.textContent = clientName;
    const clientLink = buildClientPageLink(business);
    if (clientLink) {
      breadcrumbEl.client.href = clientLink;
      breadcrumbEl.client.classList.remove('disabled');
      breadcrumbEl.client.setAttribute('aria-disabled', 'false');
      if (clientPageBtn) {
        clientPageBtn.href = clientLink;
        clientPageBtn.setAttribute('aria-disabled', 'false');
      }
    } else {
      breadcrumbEl.client.removeAttribute('href');
      breadcrumbEl.client.classList.add('disabled');
      breadcrumbEl.client.setAttribute('aria-disabled', 'true');
      if (clientPageBtn) {
        clientPageBtn.href = '#';
        clientPageBtn.setAttribute('aria-disabled', 'true');
      }
    }
  }
  if (breadcrumbEl.business) breadcrumbEl.business.textContent = businessTitle;
  breadcrumbEl.nav.hidden = false;
}

async function buildQuoteSummary(meta) {
  if (!meta?._id) return null;
  if (summaryCache.has(meta._id)) {
    return summaryCache.get(meta._id);
  }
  const summaryPromise = (async () => {
    let source = meta;
    let versions = Array.isArray(meta.versions) ? meta.versions : [];
    let hasCalcData = versions.some((version) => Boolean(version?.grid || version?.costs || version?.pricing));

    if (!hasCalcData) {
      try {
        const detailed = await documentService.getById(meta._id);
        if (detailed) {
          source = detailed;
          versions = Array.isArray(detailed.versions) ? detailed.versions : versions;
          hasCalcData = versions.some((version) => Boolean(version?.grid || version?.costs || version?.pricing));
        }
      } catch (error) {
        console.error('[business] Falha ao buscar detalhes da cotaÃ§Ã£o', meta._id, error);
      }
    }

    const summary = {
      id: source._id || meta._id,
      type: source.type || meta.type,
      title: source.title || meta.title || 'Proposta sem título',
      client: source.client || meta.client || 'Cliente não informado',
      description: source.description || meta.description || meta.desc || '',
      createdAt: source.createdAt || meta.createdAt || source.date || meta.date,
      updatedAt: source.updatedAt || meta.updatedAt || source.date || meta.date,
      versionCount: Array.isArray(versions) ? versions.length : 0,
      total: null,
      baseTotal: null,
      pricingMode: 'fixed',
      pricingDays: 1,
      marginPct: null,
      consolidated: source.consolidated ?? meta.consolidated ?? null,
      includeInTotal: source.includeInTotal ?? meta.includeInTotal ?? true,
      versions,
    };

    const storedInclude = includeInTotalById.get(summary.id);
    if (storedInclude === undefined) {
      includeInTotalById.set(summary.id, summary.includeInTotal);
    } else {
      summary.includeInTotal = storedInclude;
    }

    // Find the index of the consolidated version, or fallback to last version
    const versionList = Array.isArray(summary.versions) ? summary.versions : [];
    let selectedVersionIndex = versionList.findIndex(
      v => v._id?.toString() === summary.consolidated?.toString()
    );
    if (selectedVersionIndex === -1) {
      selectedVersionIndex = Math.max(versionList.length - 1, 0);
    }

    const safeVersions = buildSafeVersions(summary.type, summary.versions, hasCalcData);
    let derived = null;
    try {
      derived = computeDerivedTotals(summary.type, safeVersions, selectedVersionIndex);
    } catch (error) {
      console.error('[business] Falha ao calcular totais da cotacao', summary.id, error);
    }
    summary.pricingMode = derived?.pricingMode || 'fixed';
    summary.pricingDays = derived?.pricingDays ?? 1;
    summary.baseTotal = derived?.saleTotal ?? null;
    summary.total = derived?.pricingTotal ?? derived?.saleTotal ?? null;
    summary.marginPct = derived?.marginPct ?? null;
    summary.updatedAt = meta.updatedAt || meta.versions?.[selectedVersionIndex]?.updatedAt || summary.updatedAt;
    return summary;
  })();

  summaryCache.set(meta._id, summaryPromise);
  return summaryPromise;
}

function createQuoteRow(summary) {
  const row = document.createElement('tr');
  row.className = 'quote-row';

  const consolidated = Boolean(summary.consolidated);
  const pricingDisplay = summary.pricingMode === 'daily'
    ? `Diária (${formatCurrency(summary.baseTotal)} / dia)`
    : 'Preço fechado';
  const dailyCount = Number.isFinite(summary.pricingDays) && summary.pricingDays > 0 ? summary.pricingDays : 1;
  const totalDisplay = summary.pricingMode === 'daily'
    ? `${formatCurrency(summary.total)} (${dailyCount})`
    : formatCurrency(summary.total);

  if (!Array.isArray(summary.versions)) {
    summary.versions = [];
  }
  let versionList = summary.versions;
  let hasCalcData = versionList.some((version) => Boolean(version?.grid || version?.costs || version?.pricing));
  let calcVersions = buildSafeVersions(summary.type, versionList, hasCalcData);
  const getConsolidatedVersionId = () => {
    if (typeof summary.consolidated === 'string') return summary.consolidated;
    if (summary.consolidated && typeof summary.consolidated === 'object' && summary.consolidated._id) {
      return summary.consolidated._id;
    }
    if (summary.consolidated === true && versionList.length) {
      return versionList[versionList.length - 1]._id;
    }
    return null;
  };
  const getConsolidatedVersionIndex = () => {
    const consolidatedId = getConsolidatedVersionId();
    if (!consolidatedId) return -1;
    return versionList.findIndex((version) => String(version._id) === String(consolidatedId));
  };
  const getSelectedVersionIndex = () => {
    const consolidatedId = getConsolidatedVersionId();
    if (consolidatedId) {
      const index = getConsolidatedVersionIndex();
      if (index >= 0) return index;
    }
    return Math.max(versionList.length - 1, 0);
  };
  const getConsolidatedLabel = () => {
    const consolidatedId = getConsolidatedVersionId();
    if (!consolidatedId) return { text: 'Nao', isConsolidated: false };
    const index = getConsolidatedVersionIndex();
    if (index >= 0) {
      return { text: t('business.yes_with_version', { version: index + 1 }), isConsolidated: true };
    }
    return { text: t('business.yes'), isConsolidated: true };
  };
  const isVersionConsolidated = (versionId) => {
    const consolidatedId = getConsolidatedVersionId();
    return consolidatedId && String(consolidatedId) === String(versionId);
  };

  const typeIcons = {
    histogram: '/public/assets/icons/histogram.svg',
    cronogram: '/public/assets/icons/calendar.svg',
    tecproposal: '/public/assets/icons/assignment.svg',
    qqpsimplificada: '/public/assets/icons/cash.svg',
    ciclofinanceiro: '/public/assets/icons/coins.svg'
  };
  const iconSrc = typeIcons[summary.type] || '/public/assets/icons/document.svg';

  const initialInclude = summary.includeInTotal ?? true;
  if (!includeInTotalById.has(summary.id)) {
    includeInTotalById.set(summary.id, initialInclude);
  } else {
    summary.includeInTotal = includeInTotalById.get(summary.id);
  }

  const detailsRow = document.createElement('tr');
  detailsRow.className = 'quote-details-row';
  detailsRow.hidden = true;
  const detailsCell = document.createElement('td');
  detailsCell.colSpan = 11;
  const detailsWrap = document.createElement('div');
  detailsWrap.className = 'quote-details';
  const versionDetails = document.createElement('div');
  versionDetails.className = 'version-details';
  versionDetails.style.display = 'none';

  detailsWrap.appendChild(versionDetails);
  detailsCell.appendChild(detailsWrap);
  detailsRow.appendChild(detailsCell);

  row.innerHTML = `
    <td class="cell-icon">
      <img src="${iconSrc}" alt="${summary.type}" class="doc-type-icon">
    </td>
    <td class="cell-title">
      <a class="quote-title-link" href="/public/${summary.type}.html?id=${summary.id}"></a>
    </td>
    <td class="cell-center">
      <button class="btn sm version-toggle-btn" type="button">${summary.versionCount || 0}</button>
    </td>
    <td>${formatDate(summary.createdAt)}</td>
    <td data-summary-field="updatedAt">${formatDate(summary.updatedAt)}</td>
    <td class="cell-value" data-summary-field="total">${totalDisplay}</td>
    <td>
      <span class="pill ${consolidated ? 'pill-success' : 'pill-danger'}" data-consolidated-pill>
        ${consolidated ? t('business.yes') : t('business.no')}
      </span>
    </td>
    <td data-summary-field="pricing">${pricingDisplay}</td>
    <td data-summary-field="margin">${formatPercent(summary.marginPct)}</td>
    <td class="cell-center">
      <label class="toggle toggle-compact">
        <input type="checkbox" class="quote-include-input" aria-label="Contabiliza preÃ§o">
        <span class="toggle-track" aria-hidden="true"></span>
      </label>
    </td>
    <td class="cell-center cell-actions">
      <button class="btn icon-btn edit-doc-btn" type="button" aria-label="Editar">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 17.25V20h2.75L17.81 8.94l-2.75-2.75L4 17.25z"></path>
          <path d="M20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"></path>
        </svg>
      </button>
    </td>
  `;

  const titleLink = row.querySelector('.quote-title-link');
  const titleText = summary.title || 'Sem titulo';
  titleLink.textContent = titleText;
  titleLink.title = titleText;
  titleLink.dataset.full = titleText;

  const includeInput = row.querySelector('.quote-include-input');
  const editBtn = row.querySelector('.edit-doc-btn');
  const versionToggleBtn = row.querySelector('.version-toggle-btn');
  const consolidatedPill = row.querySelector('[data-consolidated-pill]');
  const summaryFields = {
    updatedAt: row.querySelector('[data-summary-field="updatedAt"]'),
    total: row.querySelector('[data-summary-field="total"]'),
    pricing: row.querySelector('[data-summary-field="pricing"]'),
    margin: row.querySelector('[data-summary-field="margin"]'),
  };

  const updateDetailsVisibility = () => {
    const versionsVisible = versionDetails.style.display !== 'none';
    detailsRow.hidden = !versionsVisible;
  };

  includeInput.checked = isIncludedInTotal(summary.id);
  const applyIncludedState = (included) => {
    row.classList.toggle('is-excluded', !included);
    detailsRow.classList.toggle('is-excluded', !included);
  };
  applyIncludedState(includeInput.checked);
  const syncVersionIncludeToggles = () => {
    versionDetails.querySelectorAll('.version-include-input').forEach((input) => {
      input.checked = isIncludedInTotal(summary.id);
    });
  };
  syncVersionIncludeToggles();
  includeInput.addEventListener('change', async () => {
    const previous = isIncludedInTotal(summary.id);
    const included = includeInput.checked;
    setIncludedInTotal(summary.id, included);
    summary.includeInTotal = included;
    applyIncludedState(included);
    syncVersionIncludeToggles();
    updateBusinessTotalsFromSummaries();
    includeInput.disabled = true;
    try {
      await documentService.updateDocument(summary.id, { includeInTotal: included });
    } catch (error) {
      setIncludedInTotal(summary.id, previous);
      summary.includeInTotal = previous;
      includeInput.checked = previous;
      applyIncludedState(previous);
      syncVersionIncludeToggles();
      updateBusinessTotalsFromSummaries();
      alert(t('business.error_save_final_price_state'));
    } finally {
      includeInput.disabled = false;
    }
  });

  const refreshVersionData = () => {
    versionList = summary.versions;
    hasCalcData = versionList.some((version) => Boolean(version?.grid || version?.costs || version?.pricing));
    calcVersions = buildSafeVersions(summary.type, versionList, hasCalcData);
    summary.versionCount = versionList.length;
  };
  const updateVersionCount = () => {
    if (versionToggleBtn) {
      versionToggleBtn.textContent = (summary.versionCount || 0).toString();
    }
  };
  const updateSummaryDerived = () => {
    refreshVersionData();
    const selectedVersionIndex = getSelectedVersionIndex();
    try {
      const derived = computeDerivedTotals(summary.type, calcVersions, selectedVersionIndex);
      summary.pricingMode = derived?.pricingMode || 'fixed';
      summary.pricingDays = derived?.pricingDays ?? 1;
      summary.baseTotal = derived?.saleTotal ?? null;
      summary.total = derived?.pricingTotal ?? derived?.saleTotal ?? null;
      summary.marginPct = derived?.marginPct ?? null;
    } catch (error) {
      console.error('[business] Falha ao calcular totais da cotacao', summary.id, error);
    }
    summary.updatedAt = versionList?.[selectedVersionIndex]?.updatedAt || summary.updatedAt;
  };
  const updateVersionRowLabels = () => {
    const rows = versionDetails.querySelectorAll('tr[data-version-id]');
    rows.forEach((rowEl, index) => {
      const labelEl = rowEl.querySelector('.version-title-text');
      const baseTitle = rowEl.dataset.versionTitle || 'sem titulo';
      const label = `V${index + 1}: ${baseTitle}`;
      if (labelEl) {
        labelEl.textContent = label;
        labelEl.title = label;
      }
    });
  };
  const getVersionIndexById = (versionId) => (
    versionList.findIndex((item) => String(item?._id) === String(versionId))
  );
  const updateVersionRowDerived = (rowEl) => {
    if (!rowEl) return;
    const versionId = rowEl.dataset.versionId;
    const versionIndex = getVersionIndexById(versionId);
    if (versionIndex < 0) return;
    const version = versionList[versionIndex];
    let derived = null;
    try {
      derived = computeDerivedTotals(summary.type, calcVersions, versionIndex);
    } catch (error) {
      console.error('[business] Falha ao calcular totais da versao', versionId, error);
    }
    const pricingMode = derived?.pricingMode || 'fixed';
    const pricingDays = derived?.pricingDays ?? 1;
    const baseTotal = derived?.saleTotal ?? null;
    const total = derived?.pricingTotal ?? derived?.saleTotal ?? null;
    const totalDisplay = pricingMode === 'daily'
      ? `${formatCurrency(total)} (${pricingDays})`
      : formatCurrency(total);
    const pricingDisplay = pricingMode === 'daily'
      ? `Diaria (${formatCurrency(baseTotal)} / dia)`
      : 'Preco fechado';
    const updatedCell = rowEl.querySelector('[data-version-field="updatedAt"]');
    const totalCell = rowEl.querySelector('[data-version-field="total"]');
    const pricingCell = rowEl.querySelector('[data-version-field="pricing"]');
    const marginCell = rowEl.querySelector('[data-version-field="margin"]');
    if (updatedCell) {
      updatedCell.textContent = formatDate(version.updatedAt || version.createdAt || summary.updatedAt);
    }
    if (totalCell) totalCell.textContent = totalDisplay;
    if (pricingCell) pricingCell.textContent = pricingDisplay;
    if (marginCell) marginCell.textContent = formatPercent(derived?.marginPct ?? null);
  };
  const updateVersionRowsDerived = () => {
    refreshVersionData();
    versionDetails.querySelectorAll('tr[data-version-id]').forEach((rowEl) => {
      updateVersionRowDerived(rowEl);
    });
  };
  const updateSummaryDisplays = () => {
    const dailyCount = Number.isFinite(summary.pricingDays) && summary.pricingDays > 0 ? summary.pricingDays : 1;
    const totalDisplay = summary.pricingMode === 'daily'
      ? `${formatCurrency(summary.total)} (${dailyCount})`
      : formatCurrency(summary.total);
    const pricingDisplay = summary.pricingMode === 'daily'
      ? `Diária (${formatCurrency(summary.baseTotal)} / dia)`
      : 'Preço fechado';
    if (summaryFields.updatedAt) summaryFields.updatedAt.textContent = formatDate(summary.updatedAt);
    if (summaryFields.total) summaryFields.total.textContent = totalDisplay;
    if (summaryFields.pricing) summaryFields.pricing.textContent = pricingDisplay;
    if (summaryFields.margin) summaryFields.margin.textContent = formatPercent(summary.marginPct);
    updateBusinessTotalsFromSummaries();
  };
  const updateConsolidatedPill = () => {
    if (!consolidatedPill) return;
    const { text, isConsolidated } = getConsolidatedLabel();
    consolidatedPill.textContent = text;
    consolidatedPill.className = `pill ${isConsolidated ? 'pill-success' : 'pill-danger'}`;
  };
  updateConsolidatedPill();

  const actionsCell = row.querySelector('.cell-actions');
  const actionPopover = document.createElement('div');
  actionPopover.className = 'action-popover';
  actionPopover.hidden = true;
  actionPopover.dataset.portal = 'body';
  actionPopover.id = `doc-actions-${summary.id}`;
  actionPopover.innerHTML = `
    <div class="action-popover-title">Editar documento</div>
    <label class="action-popover-field">
      <span>Descricao</span>
      <textarea rows="3" class="action-popover-textarea" placeholder="Descreva este documento..."></textarea>
    </label>
    <div class="action-popover-actions">
      <button class="btn sm" type="button" data-action="save">Salvar</button>
      <button class="btn sm ghost" type="button" data-action="cancel">Cancelar</button>
      <button class="btn sm danger" type="button" data-action="delete">Excluir documento</button>
    </div>
  `;
  if (actionsCell) {
    actionsCell.appendChild(actionPopover);
  }

  const popoverDesc = actionPopover.querySelector('.action-popover-textarea');
  const popoverSave = actionPopover.querySelector('[data-action="save"]');
  const popoverCancel = actionPopover.querySelector('[data-action="cancel"]');
  const popoverDelete = actionPopover.querySelector('[data-action="delete"]');

  if (editBtn) {
    editBtn.setAttribute('aria-controls', actionPopover.id);
    editBtn.setAttribute('aria-expanded', 'false');
    editBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (activePopover === actionPopover && !actionPopover.hidden) {
        closeActivePopover();
        return;
      }
      if (popoverDesc) {
        popoverDesc.value = summary.description || '';
      }
      openPopover(actionPopover, editBtn, () => {
        editBtn.setAttribute('aria-expanded', 'false');
      });
      editBtn.setAttribute('aria-expanded', 'true');
    });
  }

  popoverSave.addEventListener('click', async () => {
    const newDesc = popoverDesc.value;
    popoverSave.disabled = true;
    try {
      await documentService.updateDocument(summary.id, { description: newDesc });
      summary.description = newDesc;
      closeActivePopover();
    } catch (err) {
      alert(t('business.error_update_document'));
    } finally {
      popoverSave.disabled = false;
    }
  });

  popoverCancel.addEventListener('click', () => {
    popoverDesc.value = summary.description || '';
    closeActivePopover();
  });

  popoverDelete.addEventListener('click', async () => {
    if (!confirm(t('business.confirm_delete_document'))) return;
    popoverDelete.disabled = true;
    try {
      await documentService.deleteDocument(summary.id);
      closeActivePopover();
      row.remove();
      detailsRow.remove();
    } catch (err) {
      alert(t('business.error_delete_document'));
      popoverDelete.disabled = false;
    }
  });

  const syncConsolidatedToggles = () => {
    versionDetails.querySelectorAll('.version-consolidated-toggle').forEach((input) => {
      const versionId = input.dataset.versionId || '';
      input.checked = isVersionConsolidated(versionId);
    });
  };

  const updateConsolidatedVersion = async (versionId, toggle) => {
    const previous = summary.consolidated;
    const shouldEnable = toggle ? toggle.checked : true;
    const nextId = shouldEnable && versionId ? String(versionId) : null;
    try {
      await documentService.updateDocument(summary.id, { consolidated: nextId });
      summary.consolidated = nextId;
      updateSummaryDerived();
      updateSummaryDisplays();
      updateConsolidatedPill();
      syncConsolidatedToggles();
    } catch (err) {
      summary.consolidated = previous;
      updateSummaryDerived();
      updateSummaryDisplays();
      updateConsolidatedPill();
      syncConsolidatedToggles();
      if (toggle) {
        toggle.checked = previous && String(previous) === String(versionId);
      }
      alert(t('business.error_set_consolidated_version'));
    }
  };

  const buildVersionRow = (version, index, tbody) => {
    const tr = document.createElement('tr');
    tr.dataset.versionId = version._id;
    tr.dataset.versionTitle = version.title || 'sem titulo';

    const getRowIndex = () => {
      if (!tr.parentNode) return index;
      return Array.from(tr.parentNode.children).indexOf(tr);
    };

    const iconCell = document.createElement('td');
    iconCell.className = 'cell-icon';
    iconCell.innerHTML = `<img src="${iconSrc}" alt="${summary.type}" class="doc-type-icon">`;

    const titleCell = document.createElement('td');
    titleCell.className = 'cell-title';
    const titleSpan = document.createElement('span');
    titleSpan.className = 'quote-title-link version-title-text';
    const updateTitleLabel = () => {
      const baseTitle = tr.dataset.versionTitle || 'sem titulo';
      const label = `V${getRowIndex() + 1}: ${baseTitle}`;
      titleSpan.textContent = label;
      titleSpan.title = label;
    };
    updateTitleLabel();
    titleCell.appendChild(titleSpan);

    const versionsCell = document.createElement('td');
    versionsCell.className = 'cell-center';
    versionsCell.textContent = '-';

    const createdCell = document.createElement('td');
    createdCell.textContent = formatDate(version.createdAt || summary.createdAt);

    const updatedCell = document.createElement('td');
    updatedCell.dataset.versionField = 'updatedAt';
    updatedCell.textContent = formatDate(version.updatedAt || version.createdAt || summary.updatedAt);

    const totalCell = document.createElement('td');
    totalCell.className = 'cell-value';
    totalCell.dataset.versionField = 'total';

    const consolidatedCell = document.createElement('td');
    consolidatedCell.className = 'cell-center';
    const consolidatedLabel = document.createElement('label');
    consolidatedLabel.className = 'toggle toggle-compact';
    consolidatedLabel.innerHTML = `
      <input type="checkbox" class="version-consolidated-toggle" data-version-id="${version._id}">
      <span class="toggle-track" aria-hidden="true"></span>
    `;
    consolidatedCell.appendChild(consolidatedLabel);
    const consolidatedInput = consolidatedLabel.querySelector('.version-consolidated-toggle');

    const pricingCell = document.createElement('td');
    pricingCell.dataset.versionField = 'pricing';

    const marginCell = document.createElement('td');
    marginCell.dataset.versionField = 'margin';

    const includeCell = document.createElement('td');
    includeCell.className = 'cell-center';
    const includeLabel = document.createElement('label');
    includeLabel.className = 'toggle toggle-compact';
    includeLabel.innerHTML = `
      <input type="checkbox" class="version-include-input" aria-label="Contabiliza preco" disabled>
      <span class="toggle-track" aria-hidden="true"></span>
    `;
    const includeInput = includeLabel.querySelector('.version-include-input');
    includeInput.checked = isIncludedInTotal(summary.id);
    includeCell.appendChild(includeLabel);

    const actionsCell = document.createElement('td');
    actionsCell.className = 'cell-center cell-actions';
    const editBtn = document.createElement('button');
    editBtn.className = 'btn icon-btn edit-doc-btn';
    editBtn.type = 'button';
    editBtn.setAttribute('aria-label', 'Editar versao');
    editBtn.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 17.25V20h2.75L17.81 8.94l-2.75-2.75L4 17.25z"></path>
        <path d="M20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"></path>
      </svg>
    `;

    const actionPopover = document.createElement('div');
    actionPopover.className = 'action-popover';
    actionPopover.hidden = true;
    actionPopover.dataset.portal = 'body';
    actionPopover.id = `version-actions-${version._id}`;
    actionPopover.innerHTML = `
      <div class="action-popover-title">Editar versao</div>
      <label class="action-popover-field">
        <span>Titulo</span>
        <input type="text" class="action-popover-input">
      </label>
      <label class="action-popover-field">
        <span>Descricao</span>
        <textarea rows="3" class="action-popover-textarea" placeholder="Descreva esta versao..."></textarea>
      </label>
      <div class="action-popover-actions">
        <button class="btn sm" type="button" data-action="save">Salvar</button>
        <button class="btn sm ghost" type="button" data-action="cancel">Cancelar</button>
        <button class="btn sm danger" type="button" data-action="delete">Excluir versao</button>
      </div>
    `;

    actionsCell.appendChild(editBtn);
    actionsCell.appendChild(actionPopover);

    const actionTitleInput = actionPopover.querySelector('.action-popover-input');
    const actionDescInput = actionPopover.querySelector('.action-popover-textarea');
    const actionSave = actionPopover.querySelector('[data-action="save"]');
    const actionCancel = actionPopover.querySelector('[data-action="cancel"]');
    const actionDelete = actionPopover.querySelector('[data-action="delete"]');

    editBtn.setAttribute('aria-controls', actionPopover.id);
    editBtn.setAttribute('aria-expanded', 'false');
    editBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (activePopover === actionPopover && !actionPopover.hidden) {
        closeActivePopover();
        return;
      }
      actionTitleInput.value = version.title || '';
      actionDescInput.value = version.description || '';
      openPopover(actionPopover, editBtn, () => {
        editBtn.setAttribute('aria-expanded', 'false');
      });
      editBtn.setAttribute('aria-expanded', 'true');
    });

    actionSave.addEventListener('click', async () => {
      const newTitle = actionTitleInput.value;
      const newDesc = actionDescInput.value;
      actionSave.disabled = true;
      try {
        await documentService.updateVersion(version._id, { title: newTitle, description: newDesc });
        version.title = newTitle;
        version.description = newDesc;
        version.updatedAt = new Date().toISOString();
        tr.dataset.versionTitle = newTitle || 'sem titulo';
        updateVersionRowLabels();
        updateVersionRowDerived(tr);
        updateSummaryDerived();
        updateSummaryDisplays();
        closeActivePopover();
      } catch (err) {
        alert(t('business.error_save_version'));
      } finally {
        actionSave.disabled = false;
      }
    });

    actionCancel.addEventListener('click', () => {
      actionTitleInput.value = version.title || '';
      actionDescInput.value = version.description || '';
      closeActivePopover();
    });

    actionDelete.addEventListener('click', async () => {
      refreshVersionData();
      if (versionList.length <= 1) {
        alert(t('business.cannot_delete_only_version'));
        return;
      }

      const currentIndex = getVersionIndexById(version._id);
      const label = currentIndex >= 0 ? `V${currentIndex + 1}` : 'esta versao';
      const confirmed = confirm(t('business.confirm_delete_version', { label }));
      if (!confirmed) return;

      actionDelete.disabled = true;

      const ok = await documentService.deleteVersion(version._id);
      if (!ok) {
        actionDelete.disabled = false;
        alert(t('business.error_delete_version'));
        return;
      }

      const removeIndex = getVersionIndexById(version._id);
      if (removeIndex >= 0) {
        versionList.splice(removeIndex, 1);
      }

      const consolidatedId = summary.consolidated?._id || summary.consolidated;
      if (consolidatedId && String(consolidatedId) === String(version._id)) {
        summary.consolidated = false;
        try {
          await documentService.updateDocument(summary.id, { consolidated: false });
        } catch (err) {
          console.error('[business] Falha ao atualizar consolidado apos exclusao', err);
        }
      }

      updateSummaryDerived();
      updateSummaryDisplays();
      updateConsolidatedPill();
      syncConsolidatedToggles();
      updateVersionCount();
      closeActivePopover();
      tr.remove();
      if (!versionList.length) {
        tbody.innerHTML = `<tr class="empty-row"><td colspan="11">${t('business.empty_versions')}</td></tr>`;
      } else {
        updateVersionRowLabels();
        updateVersionRowsDerived();
        syncVersionIncludeToggles();
      }
    });

    consolidatedInput.addEventListener('change', () => {
      updateConsolidatedVersion(version._id, consolidatedInput);
    });

    tr.appendChild(iconCell);
    tr.appendChild(titleCell);
    tr.appendChild(versionsCell);
    tr.appendChild(createdCell);
    tr.appendChild(updatedCell);
    tr.appendChild(totalCell);
    tr.appendChild(consolidatedCell);
    tr.appendChild(pricingCell);
    tr.appendChild(marginCell);
    tr.appendChild(includeCell);
    tr.appendChild(actionsCell);

    updateVersionRowDerived(tr);

    return tr;
  };

  versionToggleBtn.addEventListener('click', async () => {
    if (versionDetails.style.display === 'none') {
      versionDetails.innerHTML = `<div class="muted">${t('business.loading_versions')}</div>`;
      versionDetails.style.display = 'block';
      updateDetailsVisibility();
      try {
        const doc = summary;
        refreshVersionData();
        if (doc.versions && doc.versions.length) {
          versionDetails.innerHTML = '';
          const table = document.createElement('table');
          table.className = 'business-table quotes-table version-table';
          table.innerHTML = `
            <thead>
              <tr>
                <th class="cell-icon">Tipo</th>
                <th>Titulo</th>
                <th class="cell-center">Versoes</th>
                <th>Criada em</th>
                <th>Atualizada</th>
                <th class="cell-value">Total</th>
                <th>Consolidado</th>
                <th>Modelo de preco</th>
                <th>Margem</th>
                <th class="cell-center">Contabiliza preco</th>
                <th class="cell-center">Acoes</th>
              </tr>
            </thead>
          `;
          const tbody = document.createElement('tbody');
          doc.versions.forEach((v, idx) => {
            tbody.appendChild(buildVersionRow(v, idx, tbody));
          });
          table.appendChild(tbody);
          versionDetails.appendChild(table);
          updateVersionRowLabels();
          updateVersionRowsDerived();
          syncVersionIncludeToggles();
          updateConsolidatedPill();
          syncConsolidatedToggles();
        } else {
          versionDetails.innerHTML = `<div class="muted">${t('business.empty_versions')}</div>`;
        }
      } catch (e) {
        versionDetails.innerHTML = '<div class="muted">Erro ao carregar VersÃµes.</div>';
      }
    } else {
      versionDetails.style.display = 'none';
      updateDetailsVisibility();
    }
  });

  const fragment = document.createDocumentFragment();
  fragment.appendChild(row);
  fragment.appendChild(detailsRow);
  return fragment;
}

function passesDateFilter(document) {
  const start = filterEl.startDate?.value ? new Date(filterEl.startDate.value) : null;
  const end = filterEl.endDate?.value ? new Date(filterEl.endDate.value) : null;
  const dateStr = document.createdAt || document.date;
  if (!dateStr) return true;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return true;
  if (start && d < start) return false;
  if (end) {
    const endDay = new Date(end);
    endDay.setHours(23, 59, 59, 999);
    if (d > endDay) return false;
  }
  return true;
}

async function applyFilters() {
  if (!listEl.list) return;
  const scope = getBusinessScope();
  let filtered = (allDocuments || []).filter(h => passesDateFilter(h));

  filtered = filtered.filter(h => {
    if (scope === 'mine') return isMine(h);

    return true;
  });

  filterEl.proposalCounts.forEach(el => {
    el.textContent = filtered.length.toString();
  });

  if (!filtered.length) {
    listEl.list.innerHTML = `<tr class="empty-row"><td colspan="11">${t('business.empty_quotes')}</td></tr>`;
    return;
  }

  const sorted = filtered
    .slice()
    .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));

  const summaries = (await Promise.all(sorted.map(buildQuoteSummary))).filter(Boolean);
  listEl.list.innerHTML = '';
  summaries.forEach(summary => listEl.list.appendChild(createQuoteRow(summary)));
  updateConsolidatedMaster(summaries);
}

async function loadRecentQuotes(documents) {
  if (!listEl.list) return;
  listEl.list.innerHTML = `<tr class="empty-row"><td colspan="11">${t('business.loading_latest_quotes')}</td></tr>`;

  allDocuments = Array.isArray(documents) ? documents : [];
  refreshOrganogramHistogramSelect();
  summaryCache.clear();
  const summaries = (await Promise.all(allDocuments.map(buildQuoteSummary))).filter(Boolean);
  allSummaries = summaries;
  updateBusinessTotalsFromSummaries();
  updateConsolidatedMaster(summaries);
  await applyFilters();
}

function setupBusinessEdit(business) {
  const editBtn = document.getElementById('editBusinessBtn');
  const nameEl = document.getElementById('businessName');
  const dateEl = document.getElementById('businessDate');
  const clientEl = document.getElementById('businessClient');
  const descEl = document.getElementById('businessDescription');
  const placeEl = document.getElementById('businessServiceExecutionPlace');
  if (!editBtn || !nameEl || !dateEl || !clientEl || !descEl) return;

  let editing = false;
  let original = {};
  const editIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 17.25V20h2.75L17.81 8.94l-2.75-2.75L4 17.25z"></path>
      <path d="M20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"></path>
    </svg>
  `;
  const saveIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"></path>
    </svg>
  `;
  const setEditButtonVisualState = (isSaving) => {
    const label = isSaving ? t('business.save') : t('business.edit_business');
    editBtn.innerHTML = isSaving ? saveIcon : editIcon;
    editBtn.setAttribute('aria-label', label);
    editBtn.title = label;
  };
  const renderDescriptionValue = (value) => {
    descEl.innerHTML = '';
    const label = document.createElement('span');
    label.className = 'label-inline';
    label.textContent = `${t('business.description')}:`;
    descEl.appendChild(label);
    descEl.appendChild(document.createTextNode(` ${value || 'Sem descricao.'}`));
  };

  const existingDeleteBtn = document.getElementById('deleteBusinessBtn');
  const deleteBtn = existingDeleteBtn || document.createElement('button');
  deleteBtn.id = 'deleteBusinessBtn';
  deleteBtn.className = 'btn danger';
  deleteBtn.textContent = t('business.delete_business_btn');
  deleteBtn.type = 'button';
  deleteBtn.hidden = true;
  if (!existingDeleteBtn) {
    editBtn.parentNode.appendChild(deleteBtn);
  }
  setEditButtonVisualState(false);

  deleteBtn.addEventListener('click', async () => {
    if (confirm(t('business.confirm_delete_business'))) {
      try {
        await businessService.deleteBusiness(id);
        alert(t('business.business_deleted_success'));
        window.location.href = HOME_PATH;
      } catch (err) {
        alert(t('business.error_delete_business'));
      }
    }
  });

  editBtn.addEventListener('click', () => {
    if (!editing) {
      original = {
        client: business.client || '',
        description: business.description || '',
        executionPlace: resolveExecutionPlace(business) || '',
        date: dateEl.dataset.rawDate || '',
      };

      const clientInput = document.createElement('input');
      clientInput.type = 'text';
      clientInput.id = 'businessClientInput';
      clientInput.className = 'editable-h3';
      clientInput.setAttribute('aria-label', t('business.breadcrumb.client'));
      clientInput.value = original.client;
      clientEl.innerHTML = '';
      clientEl.appendChild(clientInput);

      const dateInput = document.createElement('input');
      dateInput.type = 'date';
      dateInput.id = 'businessDateInput';
      dateInput.className = 'editable-h3';
      dateInput.setAttribute('aria-label', t('business.date'));
      dateInput.value = original.date;
      dateEl.innerHTML = '';
      dateEl.appendChild(dateInput);

      descEl.innerHTML = '';
      const descLabel = document.createElement('span');
      descLabel.className = 'label-inline';
      descLabel.textContent = `${t('business.description')}:`;
      const descInput = document.createElement('textarea');
      descInput.id = 'businessDescriptionInput';
      descInput.rows = 2;
      descInput.className = 'editable-h3';
      descInput.value = original.description;
      descEl.appendChild(descLabel);
      descEl.appendChild(document.createTextNode(' '));
      descEl.appendChild(descInput);

      if (placeEl) {
        const placeInput = document.createElement('input');
        placeInput.type = 'text';
        placeInput.id = 'businessExecutionPlaceInput';
        placeInput.className = 'editable-h3';
        placeInput.value = original.executionPlace;
        placeEl.innerHTML = '';
        placeEl.appendChild(placeInput);
      }
      setEditButtonVisualState(true);
      deleteBtn.hidden = false;
      editing = true;
      syncHeroCardHeight();
    } else {
      const clientInput = document.getElementById('businessClientInput');
      const dateInput = document.getElementById('businessDateInput');
      const descInput = document.getElementById('businessDescriptionInput');
      const placeInput = document.getElementById('businessExecutionPlaceInput');
      if (!clientInput || !dateInput || !descInput) return;

      const payload = {
        client: clientInput.value,
        date: dateInput.value,
        description: descInput.value,
      };
      if (placeInput) {
        payload.serviceExecutionPlace = placeInput.value;
      }
      editBtn.disabled = true;
      deleteBtn.disabled = true;
      businessService.updateBusiness(id, payload)
        .then(() => {
          business.client = payload.client;
          business.date = payload.date;
          business.description = payload.description;
          if (payload.serviceExecutionPlace !== undefined) {
            business.serviceExecutionPlace = payload.serviceExecutionPlace;
          }

          nameEl.textContent = business.title || 'Sem titulo';
          clientEl.textContent = payload.client || t('business.not_informed');
          renderDescriptionValue(payload.description);
          dateEl.dataset.rawDate = payload.date;
          renderExecutionPlace(business);
          dateEl.textContent = payload.date ? formatDate(payload.date) : 'Nao informada';
          setEditButtonVisualState(false);
          deleteBtn.hidden = true;
          editing = false;
          syncHeroCardHeight();
        })
        .catch(() => {
          alert(t('business.error_update_business'));
        })
        .finally(() => {
          editBtn.disabled = false;
          deleteBtn.disabled = false;
        });
    }
  });
}

async function loadBusinessDetails(id) {
  if (!id) return;
  try {
    const response = await businessService.getById(id);
    const { documents, ...business } = response || {};
    if (!business || !business._id) {
      alert(t('business.no_access_to_business'));
      window.location.href = HOME_PATH;
      return { documents: [], business: null };
    }
    currentBusiness = business;
    loadOrganogramFromBusiness(business);
    document.getElementById('businessName').textContent = business.title || 'Sem tÃ­tulo';
    if (businessEl.client) {
      businessEl.client.textContent = business.client || t('business.not_informed');
    }
    document.getElementById('businessDescription').textContent = `DescriÃ§Ã£o: ${business.description || 'Sem descriÃ§Ã£o.'}`;
    if (businessEl.briefing) {
      businessEl.briefing.textContent = t('business.not_informed');
    }
    renderExecutionPlace(business);
    const dateEl = document.getElementById('businessDate');
    dateEl.dataset.rawDate = business.date.substring(0, 10);
    // dateEl.dataset.rawDate = business.date ? business.date.split('T')[0] : '';
    dateEl.textContent = business.date ? formatDate(business.date) : 'Nao informada';
    document.getElementById('businessDescription').textContent = `DescriÃ§Ã£o: ${business.description || 'Sem descriÃ§Ã£o.'}`;
    if (businessEl.ploomesId) {
      businessEl.ploomesId.textContent = business.ploomesDealId
        ? `${business.ploomesDealId}`
        : t('business.not_informed');
    }
    if (businessEl.ploomesLink) {
      if (business.ploomesDealId) {
        businessEl.ploomesLink.href = `https://app10.ploomes.com/deal/${business.ploomesDealId}`; 
        businessEl.ploomesLink.setAttribute('aria-disabled', 'false');
      } else {
        businessEl.ploomesLink.href = '#';
        businessEl.ploomesLink.setAttribute('aria-disabled', 'true');
      }
    }
    if (businessEl.ploomesStatus || businessEl.ploomesStage) {
      const defaultStatus = t('business.not_informed');
      const defaultStage = t('business.not_informed');
      if (businessEl.ploomesStatus) businessEl.ploomesStatus.textContent = defaultStatus;
      if (businessEl.ploomesStage) businessEl.ploomesStage.textContent = defaultStage;

      if (business.ploomesDealId) {
        try {
          const deal = await ploomesService.getDealById(business.ploomesDealId);
          if (businessEl.ploomesStatus) {
            businessEl.ploomesStatus.textContent = deal?.status
              ? `${deal.status}`
              : defaultStatus;
          }
          if (businessEl.ploomesStage) {
            businessEl.ploomesStage.textContent = deal?.stage
              ? `${deal.stage}`
              : defaultStage;
          }
          if (businessEl.briefing) {
            businessEl.briefing.textContent = deal?.briefingAi
              ? deal.briefingAi
              : t('business.not_informed');
          }
        } catch (statusErr) {
          if (businessEl.ploomesStatus) businessEl.ploomesStatus.textContent = defaultStatus;
          if (businessEl.ploomesStage) businessEl.ploomesStage.textContent = defaultStage;
          if (businessEl.briefing) businessEl.briefing.textContent = t('business.not_informed');
        }
      }
    }
    updateBreadcrumb(business);
    renderCrosscheckingOpportunitySummary();
    renderBusinessTeam(business);
    await setupOwnerEditor(business);
    await setupTeamEditor(business);
    requestAnimationFrame(syncHeroCardHeight);
    // setupBusinessEdit();
    return { documents, business };
  } catch (err) {
    currentBusiness = null;
    organogramState.loaded = false;
    organogramState.organograms = [];
    organogramState.selectedId = '';
    organogramState.name = '';
    organogramState.savedCount = 0;
    organogramState.levels = [];
    organogramState.connections = [];
    organogramState.zoom = ORGANOGRAM_ZOOM.default;
    organogramState.activeLinkStart = null;
    organogramState.linkPreviewPoint = null;
    organogramState.lastSavedSnapshot = '';
    updateOrganogramBadge();
    document.getElementById('businessName').textContent = 'Negocio nao encontrado';
    if (businessEl.client) businessEl.client.textContent = t('business.not_informed');
    document.getElementById('businessDescription').textContent = '';
    if (businessEl.ploomesId) {
      businessEl.ploomesId.textContent = t('business.not_informed');
    }
    if (businessEl.ploomesStatus) {
      businessEl.ploomesStatus.textContent = t('business.not_informed');
    }
    if (businessEl.ploomesStage) {
      businessEl.ploomesStage.textContent = t('business.not_informed');
    }
    if (businessEl.briefing) {
      businessEl.briefing.textContent = t('business.not_informed');
    }
    if (businessEl.ploomesLink) {
      businessEl.ploomesLink.href = '#';
      businessEl.ploomesLink.setAttribute('aria-disabled', 'true');
    }
    if (businessEl.teamSelect) {
      businessEl.teamSelect.value = '';
      businessEl.teamSelect.disabled = true;
    }
    if (businessEl.ownerSelect) {
      populateOwnerSelect('', t('business.not_informed'));
      businessEl.ownerSelect.disabled = true;
    }
    if (businessEl.executionPlace) businessEl.executionPlace.textContent = t('business.not_informed');
    resetBreadcrumb();
    updateBusinessTotal(0, 0);
    return { documents: [], business: null };
  }
}

function resetWizard() {
  wizardState.step = 1;
  wizardState.selectedType = null;
  wizardEl.options.forEach(o => o.classList.remove('active'));
  wizardEl.typePreview.value = '';
  // wizardEl.number.value = '';
  wizardEl.title.value = '';
  wizardEl.description.value = '';
  updateStep();
}

function updateDots() {
  if (wizardEl.dot1 && wizardEl.dot2) {
    wizardEl.dot1.classList.toggle('active', wizardState.step === 1);
    wizardEl.dot2.classList.toggle('active', wizardState.step === 2);
  }
}

function updateStep() {
  const isStep1 = wizardState.step === 1;
  wizardEl.stepSelect?.classList.toggle('wizard-hide', !isStep1);
  wizardEl.stepDetails?.classList.toggle('wizard-hide', isStep1);
  wizardEl.nextBtn?.classList.toggle('wizard-hide', !isStep1);
  wizardEl.createBtn?.classList.toggle('wizard-hide', isStep1);
  if (wizardEl.backBtn) wizardEl.backBtn.disabled = isStep1;
  if (wizardEl.nextBtn) wizardEl.nextBtn.disabled = isStep1 && !wizardState.selectedType;

  if (wizardState.selectedType && wizardEl.typePreview) {
    const labelMap = {
      histogram: 'Histograma',
      cronogram: 'Cronograma',
      tecproposal: 'Proposta técnica',
      qqpsimplificada: 'QQP simplificada',
      ciclofinanceiro: 'Ciclo financeiro'
    };
    wizardEl.typePreview.value = labelMap[wizardState.selectedType] || wizardState.selectedType;
  }

  if (wizardState.step === 1) {
    wizardEl.titleText.textContent = 'O que você deseja criar?';
    wizardEl.subtitle.textContent = 'Selecione o tipo de documento para começar.';
  } else {
    wizardEl.titleText.textContent = 'Defina os dados iniciais';
    wizardEl.subtitle.textContent = 'Preencha informações básicas antes de criar.';
  }

  updateDots();
}

function openWizard() {
  if (!wizardEl.wizard) return;
  resetWizard();
  wizardEl.wizard.classList.remove('wizard-hide');
}

function closeWizard() {
  wizardEl.wizard?.classList.add('wizard-hide');
}

function setupWizard() {
  document.querySelectorAll('[data-open-wizard]').forEach(btn => {
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openWizard();
    });
  });

  wizardEl.options.forEach(option => {
    option.addEventListener('click', () => {
      wizardState.selectedType = option.dataset.type;
      wizardEl.options.forEach(o => o.classList.toggle('active', o === option));
      if (wizardEl.nextBtn) wizardEl.nextBtn.disabled = false;
    });
  });

  wizardEl.nextBtn?.addEventListener('click', () => {
    if (!wizardState.selectedType) return;
    wizardState.step = 2;
    updateStep();
  });

  wizardEl.backBtn?.addEventListener('click', () => {
    if (wizardState.step === 1) {
      closeWizard();
      return;
    }
    wizardState.step = 1;
    updateStep();
  });

  wizardEl.createBtn?.addEventListener('click', handleCreate);

  wizardEl.wizard?.addEventListener('click', (ev) => {
    if (ev.target === wizardEl.wizard) closeWizard();
  });

  if (!wizardEl.wizard) {
    console.error('[home] wizard modal nÃ£o encontrado no DOM.');
  }
}

async function handleCreate() {
  if (!wizardState.selectedType) return;
  const payload = {
    // number: wizardEl.number?.value?.trim(),
    title: wizardEl.title?.value?.trim(),
    description: wizardEl.description?.value?.trim(),
    business: id,
  };
  if (wizardState.selectedType === 'qqpsimplificada') {
    payload.versions = [getQqpSimplificadaInitialState().versions[0]];
  }
  if (wizardState.selectedType === 'histogram') {
    payload.versions = [getHistogramInitialState().versions[0]];
  }
  if (wizardState.selectedType === 'ciclofinanceiro') {
    payload.versions = [getCicloFinanceiroInitialState().versions[0]];
  }

  if (wizardEl.createBtn) {
    wizardEl.createBtn.disabled = true;
    wizardEl.createBtn.textContent = t('business.creating');
  }

  // Cria o documento
  try {
    const created = await documentService.createDocument(wizardState.selectedType, payload);
    window.location.href = `/public/${wizardState.selectedType}.html?id=${created._id}`;
    return;

  } catch (error) {
    alert(t('business.create_failed'));
    console.error('[home] erro ao criar documento', error);

  } finally {
    if (wizardEl.createBtn) {
      wizardEl.createBtn.disabled = false;
      wizardEl.createBtn.textContent = t('business.wizard.create_btn');
    }
  }
}


function setupFilters() {
  filterEl.startDate?.addEventListener('change', applyFilters);
  filterEl.endDate?.addEventListener('change', applyFilters);
  filterEl.ownerScope?.addEventListener('change', () => setBusinessScope(filterEl.ownerScope.value));
  window.addEventListener(BUSINESS_SCOPE_EVENT, (event) => {
    const scope = event?.detail?.scope || 'all';
    syncScopeSelect(scope);
    applyFilters();
  });
}

function render() {
  fetch('shared/sidebar.html')
    .then(res => res.text())
    .then(async html => {
      document.getElementById('sidebar-container').innerHTML = html;

      SidebarView.initialize();
      if (!id) {
        console.log('[boot] No Histogram ID in URL. Redirecting to home.');
        window.location.href = HOME_PATH;
        return;
      }
      setupWizard();
      setupFilters();
      const scope = getBusinessScope();
      syncScopeSelect(scope);
      setupQqpExport();
      setupDuplicateToOperation();
      setupOrganogram();
      const { documents, business } = await loadBusinessDetails(id);
      if (!business) return;
      AccountControlMatrixView.initialize({ businessId: id, business, documents });
      setupForecastIndicator();
      setupBusinessEdit(business);
      BusinessNotesView.initialize({ businessId: id, business });
      CrosscheckingView.initialize({
        businessId: id,
        business,
        documents,
        onBusinessUpdated: (updatedBusiness) => {
          if (updatedBusiness && typeof updatedBusiness === 'object') {
            currentBusiness = updatedBusiness;
            renderCrosscheckingOpportunitySummary();
          }
        },
      });
      initializeSharePointCard();
      initializeHeroPanelLayoutControls();
      syncHeroCardHeight();
      window.addEventListener('resize', syncHeroCardHeight);
      loadRecentQuotes(documents);
    });
}

render();



