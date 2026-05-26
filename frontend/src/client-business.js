import { router } from './router.js';
import { businessService } from './services/businessService.js';
import { documentService } from './services/documentService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { authService } from './services/authService.js';
import { isMine } from './utils/misc.js';
import { BUSINESS_SCOPE_EVENT, getBusinessScope, setBusinessScope } from './utils/businessScope.js';
import { normalizeVersion, hydrateHistogramVersionsForCalc } from './utils/misc.js';
import { runCalculations } from './state/histogram/calculator.js';
import { getLocale, t } from './i18n/index.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'client_business',
  pageLabel: 'Pagina de cliente',
  counterMode: 'admin',
});

const params = new URLSearchParams(window.location.search);
let targetClientId = (params.get('clientId') || params.get('contactId') || '').trim();
let targetClientName = (params.get('client') || params.get('clientName') || params.get('name') || '').trim();

const els = {
  list: document.getElementById('clientBusinessList'),
  search: document.getElementById('businessSearch'),
  scope: document.getElementById('filterOwnerScope'),
  startDate: document.getElementById('filterStartDate'),
  endDate: document.getElementById('filterEndDate'),
  count: document.getElementById('businessCount'),
  countInline: document.getElementById('businessCountInline'),
  clientName: document.getElementById('clientNameHeading'),
  clientId: document.getElementById('clientIdLabel'),
  docCount: document.getElementById('clientDocCount'),
  lastUpdate: document.getElementById('clientLastUpdate'),
  heroSubtitle: document.getElementById('clientHeroSubtitle'),
  breadcrumb: document.getElementById('clientBreadcrumb'),
  breadcrumbName: document.getElementById('clientBreadcrumbName'),
};

let allBusinesses = [];
let clientBusinesses = [];
const totalsByBusiness = new Map();

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString(getLocale());
}

function formatCurrency(value) {
  if (!Number.isFinite(value)) return '-';
  return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'BRL' }).format(value);
}

function normalizeClientName(business) {
  return (business?.client || business?.ploomesClientName || '').trim();
}

function getOwnerName(business) {
  if (!business) return t('client_business.not_informed');
  const owner = business.ownerFullName || business.ownerName || business.owner;
  if (!owner) return t('client_business.not_informed');
  if (typeof owner === 'string') return owner;
  if (owner.firstName || owner.lastName) return `${owner.firstName || ''} ${owner.lastName || ''}`.trim();
  return owner.name || t('client_business.not_informed');
}

function getDocCount(business) {
  if (!business) return 0;
  if (Array.isArray(business.documents)) return business.documents.length;
  if (Number.isFinite(business.documentCount)) return business.documentCount;
  return 0;
}

function getBusinessTotal(business) {
  if (business?._id && totalsByBusiness.has(business._id)) {
    return totalsByBusiness.get(business._id);
  }
  if (!business) return null;
  const candidates = [
    business.total,
    business.totalValue,
    business.pricingTotal,
    business.saleTotal,
    business.businessTotal,
  ];
  const fromField = candidates.find((v) => Number.isFinite(Number(v)));
  if (Number.isFinite(Number(fromField))) return Number(fromField);

  if (Array.isArray(business.documents) && business.documents.length) {
    const total = business.documents.reduce((acc, doc) => {
      const docCandidates = [doc.pricingTotal, doc.saleTotal, doc.total];
      const docValue = docCandidates.find((v) => Number.isFinite(Number(v)));
      return acc + (Number.isFinite(Number(docValue)) ? Number(docValue) : 0);
    }, 0);
    return total || null;
  }

  return null;
}

async function loadBusinessTotals(businessList) {
  totalsByBusiness.clear();
  const ids = new Set(businessList.map((b) => b?._id).filter(Boolean));
  if (!ids.size) return;

  let documents = [];
  try {
    documents = await documentService.getAll();
  } catch (err) {
    console.warn('[client-business] Failed to load documents for totals', err);
    return;
  }

  const totals = new Map();
  const getDocTotal = (doc) => {
    const candidate = [doc.pricingTotal, doc.saleTotal, doc.total].find((v) => Number.isFinite(Number(v)));
    if (Number.isFinite(Number(candidate))) return Number(candidate);
    const normalizedVersions = (doc.versions || []).map(normalizeVersion);
    if (!normalizedVersions.length) return null;
    const versions = hydrateHistogramVersionsForCalc(normalizedVersions);
    const selectedVersionIndex = Math.max(versions.length - 1, 0);
    const derived = runCalculations({ versions, selectedVersionIndex });
    return derived?.pricingTotal ?? derived?.saleTotal ?? null;
  };

  const scope = getBusinessScope();
  documents.forEach((doc) => {
    const docBiz = doc.business?._id || doc.businessId || doc.business;
    if (!docBiz || !ids.has(docBiz)) return;
    if (scope === 'mine' && !isMine(doc)) return;
    const total = getDocTotal(doc);
    if (!Number.isFinite(total)) return;
    totals.set(docBiz, (totals.get(docBiz) || 0) + total);
  });

  totals.forEach((val, key) => totalsByBusiness.set(key, val));
}

function passesDateFilter(business) {
  const start = els.startDate?.value ? new Date(els.startDate.value) : null;
  const end = els.endDate?.value ? new Date(els.endDate.value) : null;
  const dateStr = business.createdAt || business.date;
  if (!dateStr || (!start && !end)) return true;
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

function setCounts(total, updateHero = true) {
  if (updateHero && els.count) els.count.textContent = total.toString();
  if (els.countInline) els.countInline.textContent = total.toString();
}

function syncScopeSelect(scope) {
  if (!els.scope) return;
  els.scope.value = scope;
}

function setHero(businesses) {
  const primary = businesses[0];
  const derivedName = targetClientName || normalizeClientName(primary);
  const clientDisplay = derivedName || t('client_business.client');
  if (els.clientName) els.clientName.textContent = clientDisplay;
  if (!targetClientName && derivedName) targetClientName = derivedName;

  if (els.clientId) {
    const clientIdLabel = targetClientId || primary?.ploomesClientId || primary?.clientId || primary?.contactId;
    els.clientId.textContent = clientIdLabel
      ? t('client_business.crm_id_with_value', { id: clientIdLabel })
      : t('client_business.crm_id_not_informed');
  }

  const totalDocs = businesses.reduce((acc, biz) => acc + getDocCount(biz), 0);
  if (els.docCount) els.docCount.textContent = totalDocs.toString();

  const lastDate = businesses.reduce((acc, biz) => {
    const val = biz.updatedAt || biz.createdAt || biz.date;
    if (!val) return acc;
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return acc;
    return !acc || d > acc ? d : acc;
  }, null);
  if (els.lastUpdate) els.lastUpdate.textContent = lastDate ? formatDate(lastDate) : '-';

  if (els.heroSubtitle) {
    els.heroSubtitle.textContent = businesses.length
      ? t('client_business.hero_subtitle_with_client', { client: clientDisplay })
      : t('client_business.hero_subtitle_empty');
  }

  if (els.breadcrumb && els.breadcrumbName) {
    els.breadcrumbName.textContent = clientDisplay;
    els.breadcrumb.hidden = false;
  }

  setCounts(businesses.length);
}

function openBusiness(business) {
  if (!business?._id) return;
  window.location.href = `/public/business.html?id=${business._id}`;
}

function createCell(text, className) {
  const cell = document.createElement('td');
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function createRow(business) {
  const row = document.createElement('tr');
  row.className = 'business-row';

  const title = business?.title || t('client_business.business_untitled');
  const client = normalizeClientName(business) || t('client_business.client_not_informed');
  const owner = getOwnerName(business);
  const createdAt = formatDate(business?.createdAt || business?.date);
  const total = formatCurrency(getBusinessTotal(business));

  row.appendChild(createCell(title, 'cell-title'));
  row.appendChild(createCell(client));
  row.appendChild(createCell(createdAt));
  row.appendChild(createCell(owner));
  row.appendChild(createCell(total, 'cell-value'));

  if (business?._id) {
    row.dataset.id = business._id;
    row.setAttribute('role', 'link');
    row.tabIndex = 0;
    row.addEventListener('click', () => openBusiness(business));
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openBusiness(business);
      }
    });
  } else {
    row.classList.add('is-disabled');
    row.setAttribute('aria-disabled', 'true');
  }

  return row;
}

function renderList(list) {
  if (!els.list) return;
  if (!list.length) {
    els.list.innerHTML = `<tr class="empty-row"><td colspan="5">${t('client_business.empty_businesses')}</td></tr>`;
    return;
  }
  const fragment = document.createDocumentFragment();
  list.forEach((biz) => fragment.appendChild(createRow(biz)));
  els.list.innerHTML = '';
  els.list.appendChild(fragment);
}

function filterForClient(source) {
  if (!targetClientId && !targetClientName) return [];
  return source.filter((biz) => {
    const bizId = biz.ploomesClientId || biz.clientId || biz.contactId;
    const bizName = normalizeClientName(biz).toLowerCase();
    const idMatch = targetClientId && String(bizId || '') === String(targetClientId);
    const nameMatch = targetClientName && bizName === targetClientName.toLowerCase();
    return idMatch || nameMatch;
  });
}

function applyFilters() {
  if (!els.list) return;
  let filtered = clientBusinesses.slice().filter(passesDateFilter);
  const scope = getBusinessScope();
  if (scope === 'mine') filtered = filtered.filter(isMine);

  const term = (els.search?.value || '').trim().toLowerCase();
  if (term) {
    filtered = filtered.filter((biz) => {
      const haystack = [
        biz.title,
        biz.description,
        normalizeClientName(biz),
        getOwnerName(biz),
        biz.ploomesDealStage,
        biz.ploomesDealStatus,
      ].map((v) => (v ? String(v).toLowerCase() : ''));
      return haystack.some((v) => v.includes(term));
    });
  }

  filtered.sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
  setHero(filtered);
  renderList(filtered);
}

async function loadBusinesses() {
  if (els.list) {
    els.list.innerHTML = `<tr class="empty-row"><td colspan="5">${t('client_business.loading_businesses')}</td></tr>`;
  }
  try {
    const fetched = await businessService.getAll();
    const rawList = Array.isArray(fetched) ? fetched : (fetched?.items || []);
    allBusinesses = rawList;
    if (!targetClientId && !targetClientName && allBusinesses.length) {
      targetClientName = normalizeClientName(allBusinesses[0]);
      targetClientId = allBusinesses[0].ploomesClientId || allBusinesses[0].clientId || allBusinesses[0].contactId || '';
    }
    clientBusinesses = filterForClient(allBusinesses);
    setHero(clientBusinesses);
    await loadBusinessTotals(clientBusinesses);
    applyFilters();
  } catch (err) {
    console.error('[client-business] Failed to load businesses', err);
    if (els.list) {
      els.list.innerHTML = `<tr class="empty-row"><td colspan="5">${t('client_business.error_loading_client_businesses')}</td></tr>`;
    }
    setCounts(0);
  }
}

function setupFilters() {
  els.search?.addEventListener('input', applyFilters);
  els.scope?.addEventListener('change', () => setBusinessScope(els.scope.value));
  els.startDate?.addEventListener('change', applyFilters);
  els.endDate?.addEventListener('change', applyFilters);
  window.addEventListener(BUSINESS_SCOPE_EVENT, (event) => {
    const scope = event?.detail?.scope || 'all';
    syncScopeSelect(scope);
    applyFilters();
    loadBusinessTotals(clientBusinesses);
  });
}

function setupGreeting() {
  const name = authService.getUsername();
  const greetingEl = document.getElementById('clientGreeting');
  if (name && greetingEl) {
    greetingEl.textContent = name;
  }
}

function boot() {
  fetch('shared/sidebar.html')
    .then((res) => res.text())
    .then(async (html) => {
      document.getElementById('sidebar-container').innerHTML = html;
      SidebarView.initialize();
      setupFilters();
      const scope = getBusinessScope();
      syncScopeSelect(scope);
      setupGreeting();
      await loadBusinesses();

      window.addEventListener('i18n:locale-changed', () => {
        const nextScope = getBusinessScope();
        syncScopeSelect(nextScope);
        applyFilters();
      });
    })
    .catch((err) => {
      console.error('[client-business] Failed to initialize', err);
      if (els.list) {
        els.list.innerHTML = `<tr class="empty-row"><td colspan="5">${t('client_business.error_loading_components')}</td></tr>`;
      }
    });
}

boot();
