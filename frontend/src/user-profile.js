import { SidebarView } from './views/shared/SidebarView.js';
import { authService } from './services/authService.js';
import { apiService } from './services/apiService.js';
import { businessService } from './services/businessService.js';
import { documentService } from './services/documentService.js';
import { operationProjectService } from './services/operationProjectService.js';
import { startPageActivityTracking } from './services/pageActivityService.js';
import { normalizeVersion, hydrateHistogramVersionsForCalc } from './utils/misc.js';
import { runCalculations as runHistogramCalculations } from './state/histogram/calculator.js';
import { runCalculations as runCronogramCalculations } from './state/cronogram/calculator.js';
import { runCalculations as runQqpSimplificadaCalculations } from './state/qqpsimplificada/calculator.js';
import { runCalculations as runCicloFinanceiroCalculations } from './state/ciclofinanceiro/calculator.js';
import { getInitialState as getCronogramInitialState } from './state/cronogram/schema.js';
import { getInitialState as getQqpSimplificadaInitialState } from './state/qqpsimplificada/schema.js';
import { getInitialState as getCicloFinanceiroInitialState } from './state/ciclofinanceiro/schema.js';

startPageActivityTracking({
  pageKey: 'user_profile',
  pageLabel: 'Pagina do usuario',
  counterMode: 'admin',
});

const els = {
  sidebar: document.getElementById('sidebar-container'),
  name: document.getElementById('userProfileName'),
  avatar: document.getElementById('userProfileAvatar'),
  photo: document.getElementById('userProfilePhoto'),
  subtitle: document.getElementById('userProfileSubtitle'),
  team: document.getElementById('userProfileTeam'),
  role: document.getElementById('userProfileRole'),
  emailTag: document.getElementById('userProfileEmailTag'),
  form: document.getElementById('userProfileForm'),
  firstName: document.getElementById('profileFirstName'),
  lastName: document.getElementById('profileLastName'),
  email: document.getElementById('profileEmail'),
  phone: document.getElementById('profilePhone'),
  password: document.getElementById('profilePassword'),
  photoUrl: document.getElementById('profilePhotoUrl'),
  status: document.getElementById('profileStatus'),
  saveBtn: document.getElementById('profileSaveBtn'),
  insightProposalCount: document.getElementById('insightProposalCount'),
  insightProposalValue: document.getElementById('insightProposalValue'),
  insightUsageTime: document.getElementById('insightUsageTime'),
  insightDocumentsOpened: document.getElementById('insightDocumentsOpened'),
  signatureList: document.getElementById('signatureList'),
};

let currentProfile = null;

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function getFullName(user) {
  const first = String(user?.firstName || '').trim();
  const last = String(user?.lastName || '').trim();
  return `${first} ${last}`.trim() || String(user?.email || authService.getUsername() || 'Usuário').trim();
}

function getUserId(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return String(value._id || value.id || value.value || '');
}

function parseAmount(value) {
  const direct = Number(value);
  if (Number.isFinite(direct)) return direct;
  if (typeof value !== 'string') return 0;
  const normalized = value
    .replace(/[^\d,.-]/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getBusinessAmount(business) {
  const candidates = [
    business?.total,
    business?.totalValue,
    business?.pricingTotal,
    business?.saleTotal,
    business?.businessTotal,
    business?.amount,
    business?.ploomesDealAmount,
    business?.__ploomesAmount,
    business?.others?.total,
    business?.others?.totalValue,
    business?.others?.pricingTotal,
    business?.others?.saleTotal,
    business?.others?.businessTotal,
    business?.others?.proposalValue,
    business?.others?.ploomesDealAmount,
  ];
  return candidates.reduce((best, value) => {
    const amount = parseAmount(value);
    return amount > 0 && best <= 0 ? amount : best;
  }, 0);
}

function getDocumentBusinessId(doc) {
  const business = doc?.business;
  if (!business) return '';
  if (typeof business === 'string' || typeof business === 'number') return String(business);
  return String(business._id || business.id || business.businessId || '');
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
  if (!Array.isArray(versions) || !versions.length) return null;
  const safeIndex = Math.min(Math.max(Number(selectedVersionIndex) || 0, 0), versions.length - 1);
  const payload = { versions, selectedVersionIndex: safeIndex };
  if (type === 'histogram') return runHistogramCalculations(payload);
  if (type === 'cronogram') return runCronogramCalculations(payload);
  if (type === 'qqpsimplificada') return runQqpSimplificadaCalculations(payload);
  if (type === 'ciclofinanceiro') return runCicloFinanceiroCalculations(payload);
  return null;
}

function getConsolidatedVersionIndex(doc, versions) {
  const consolidated = doc?.consolidated;
  if (consolidated) {
    const index = versions.findIndex((version) => {
      const versionId = String(version?._id || version?.id || '');
      if (!versionId) return false;
      if (typeof consolidated === 'object') {
        return versionId === String(consolidated._id || consolidated.id || '');
      }
      return versionId === String(consolidated);
    });
    if (index >= 0) return index;
  }
  return Math.max(versions.length - 1, 0);
}

function getDocumentStoredAmount(doc) {
  const candidates = [
    doc?.pricingTotal,
    doc?.saleTotal,
    doc?.total,
    doc?.totalValue,
    doc?.amount,
    doc?.others?.pricingTotal,
    doc?.others?.saleTotal,
    doc?.others?.total,
    doc?.others?.totalValue,
  ];
  return candidates.reduce((best, value) => {
    const amount = parseAmount(value);
    return amount > 0 && best <= 0 ? amount : best;
  }, 0);
}

async function getDocumentAmount(doc) {
  if (!doc || doc.includeInTotal === false) return 0;
  const stored = getDocumentStoredAmount(doc);
  if (stored > 0) return stored;

  let source = doc;
  let versions = Array.isArray(source.versions) ? source.versions : [];
  let hasCalcData = versions.some((version) => Boolean(version?.grid || version?.costs || version?.pricing || version?.riscos || version?.bms));

  if (!hasCalcData && source._id) {
    try {
      const detailed = await documentService.getById(source._id);
      if (detailed) {
        source = detailed;
        versions = Array.isArray(detailed.versions) ? detailed.versions : versions;
        hasCalcData = versions.some((version) => Boolean(version?.grid || version?.costs || version?.pricing || version?.riscos || version?.bms));
      }
    } catch (error) {
      console.warn('[user-profile] Falha ao buscar detalhes do documento para total', source._id, error);
    }
  }

  const safeVersions = buildSafeVersions(source.type, versions, hasCalcData);
  const selectedVersionIndex = getConsolidatedVersionIndex(source, safeVersions);
  try {
    const derived = computeDerivedTotals(source.type, safeVersions, selectedVersionIndex);
    return parseAmount(derived?.pricingTotal ?? derived?.saleTotal ?? derived?.grandTotal);
  } catch (error) {
    console.warn('[user-profile] Falha ao calcular total do documento', source?._id, error);
    return 0;
  }
}

async function buildDocumentTotalsByBusiness(documents = []) {
  const totals = new Map();
  await Promise.all((Array.isArray(documents) ? documents : []).map(async (doc) => {
    const businessId = getDocumentBusinessId(doc);
    if (!businessId) return;
    const amount = await getDocumentAmount(doc);
    if (amount <= 0) return;
    totals.set(businessId, (totals.get(businessId) || 0) + amount);
  }));
  return totals;
}

function isMine(business) {
  const myId = String(authService.getUserId() || '');
  if (!myId) return false;
  return getUserId(business?.owner) === myId
    || getUserId(business?.responsible) === myId
    || getUserId(business?.responsavel) === myId
    || getUserId(business?.others?.responsible) === myId
    || getUserId(business?.others?.responsavel) === myId;
}

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatDuration(ms) {
  const minutes = Math.round((Number(ms) || 0) / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours}h ${rest}min` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const dayHours = hours % 24;
  return dayHours ? `${days}d ${dayHours}h` : `${days}d`;
}

function sumUsageTime(profile) {
  const activity = profile?.others?.pageActivity;
  if (!activity || typeof activity !== 'object') return 0;
  return Object.values(activity).reduce((sum, entry) => {
    if (!entry || typeof entry !== 'object') return sum;
    return sum + (Number(entry.pageOpenMs) || 0);
  }, 0);
}

function countOpenedDocuments(profile, documents = []) {
  const fromDocuments = documents.filter((document) => {
    const activity = document?.others?.documentActivity;
    return activity && (
      (Number(activity.pageOpenMs) || 0) > 0
      || (Number(activity.mouseActiveMs) || 0) > 0
    );
  }).length;

  const activity = profile?.others?.pageActivity;
  const fromActivity = activity && typeof activity === 'object'
    ? Object.values(activity).filter((entry) => {
      const key = String(entry?.pageKey || '').toLowerCase();
      const label = String(entry?.pageLabel || '').toLowerCase();
      return key.includes('proposal') || key.includes('document') || label.includes('documento') || label.includes('proposta');
    }).length
    : 0;

  try {
    const local = JSON.parse(window.localStorage.getItem('documentActivity') || '{}');
    const localCount = local && typeof local === 'object' ? Object.keys(local).length : 0;
    return Math.max(fromDocuments, fromActivity, localCount);
  } catch (_) {
    return Math.max(fromDocuments, fromActivity);
  }
}

function setStatus(message, tone = 'neutral') {
  if (!els.status) return;
  els.status.textContent = message || '';
  els.status.style.color = tone === 'error' ? '#b91c1c' : (tone === 'success' ? '#047857' : '#64748b');
}

function renderHeader(profile = currentProfile) {
  const name = getFullName(profile);
  if (els.name) els.name.textContent = name;
  if (els.avatar) els.avatar.textContent = name.slice(0, 1).toUpperCase();
  if (els.team) els.team.textContent = `Equipe: ${profile?.team || authService.getUserTeam() || '-'}`;
  if (els.role) els.role.textContent = `Perfil: ${profile?.role === 'admin' ? 'Administrador' : 'Usuario'}`;
  if (els.emailTag) els.emailTag.textContent = profile?.email || '-';

  if (els.photo) {
    const src = String(profile?.profilePicture || '').trim();
    els.photo.src = src || '';
    els.photo.style.display = src ? 'block' : 'none';
    els.photo.onerror = () => {
      els.photo.style.display = 'none';
    };
  }

  const sidebarName = document.getElementById('sbUsername');
  if (sidebarName && profile) {
    sidebarName.textContent = `Olá, ${profile.firstName || name}`;
  }
  const sidebarPhoto = document.getElementById('sbProfilePhoto');
  if (sidebarPhoto) {
    const src = String(profile?.profilePicture || '').trim();
    sidebarPhoto.src = src || 'assets/icons/person.svg';
  }
}

function renderForm(profile = currentProfile) {
  if (!profile) return;
  if (els.firstName) els.firstName.value = profile.firstName || '';
  if (els.lastName) els.lastName.value = profile.lastName || '';
  if (els.email) els.email.value = profile.email || '';
  if (els.phone) els.phone.value = Array.isArray(profile.phones) ? (profile.phones[0] || '') : '';
  if (els.password) els.password.value = '';
  if (els.photoUrl) els.photoUrl.value = profile.profilePicture || '';
}

async function renderInsights(profile, businesses = [], documents = []) {
  const mine = businesses.filter(isMine);
  const totalsByBusiness = await buildDocumentTotalsByBusiness(documents);
  const total = mine.reduce((sum, business) => {
    const businessId = String(business?._id || '');
    const documentTotal = businessId ? (totalsByBusiness.get(businessId) || 0) : 0;
    return sum + (documentTotal > 0 ? documentTotal : getBusinessAmount(business));
  }, 0);
  if (els.insightProposalCount) els.insightProposalCount.textContent = String(mine.length);
  if (els.insightProposalValue) els.insightProposalValue.textContent = formatCurrency(total);
  if (els.insightUsageTime) els.insightUsageTime.textContent = formatDuration(sumUsageTime(profile));
  if (els.insightDocumentsOpened) els.insightDocumentsOpened.textContent = String(countOpenedDocuments(profile, documents));
}

function renderSignatures(signatures = []) {
  if (!els.signatureList) return;
  els.signatureList.innerHTML = '';

  if (!signatures.length) {
    const empty = document.createElement('p');
    empty.className = 'signature-empty';
    empty.textContent = 'Nenhuma pendência de assinatura encontrada.';
    els.signatureList.appendChild(empty);
    if (els.subtitle) els.subtitle.textContent = 'Sem pendências no momento';
    return;
  }

  const pendingCount = signatures.filter((signature) => signature.pending).length;
  if (els.subtitle) {
    els.subtitle.textContent = `${pendingCount} pendência${pendingCount === 1 ? '' : 's'} de assinatura`;
  }

  signatures.forEach((signature) => {
    const item = document.createElement('article');
    item.className = 'signature-item';

    const body = document.createElement('div');
    const title = document.createElement('p');
    title.className = 'signature-title';
    title.textContent = signature.projectName || 'Projeto em operação';
    const meta = document.createElement('p');
    meta.className = 'signature-meta';
    meta.textContent = signature.pending
      ? `Cliente: ${signature.client || '-'} | Reunião de abertura pendente`
      : `Assinado em ${formatDateTime(signature.participant?.signedAt)}`;
    body.appendChild(title);
    body.appendChild(meta);
    item.appendChild(body);

    const action = document.createElement('button');
    action.className = signature.pending ? 'btn primary' : 'btn ghost';
    action.type = 'button';
    action.textContent = signature.pending ? 'Assinar' : 'Abrir projeto';
    action.addEventListener('click', async () => {
      if (!signature.pending) {
        window.location.href = `/public/operations-project.html?id=${encodeURIComponent(signature.projectId)}`;
        return;
      }
      action.disabled = true;
      action.textContent = 'Assinando...';
      await operationProjectService.signOpeningMeeting(signature.projectId);
      await loadSignatures();
    });
    item.appendChild(action);

    els.signatureList.appendChild(item);
  });
}

async function loadSignatures() {
  const signatures = await operationProjectService.listMyOpeningMeetingSignatures();
  renderSignatures(signatures);
}

async function loadProfile() {
  currentProfile = await apiService.user('/profile', { method: 'GET' });
  renderHeader(currentProfile);
  renderForm(currentProfile);
  return currentProfile;
}

async function loadInsights(profilePromise) {
  const [profile, businesses, documents] = await Promise.all([
    profilePromise,
    businessService.getAll(),
    documentService.getAll(),
  ]);
  await renderInsights(profile, businesses, documents);
}

async function loadSidebar() {
  const response = await fetch('shared/sidebar.html');
  const html = await response.text();
  els.sidebar.innerHTML = html;
  await SidebarView.initialize();
}

function bindProfileForm() {
  if (!els.form) return;
  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setStatus('Salvando...');
    if (els.saveBtn) els.saveBtn.disabled = true;
    try {
      const payload = {
        firstName: els.firstName?.value || '',
        lastName: els.lastName?.value || '',
        email: els.email?.value || '',
        phone: els.phone?.value || '',
        profilePicture: els.photoUrl?.value || '',
      };
      const password = String(els.password?.value || '').trim();
      if (password) payload.password = password;

      currentProfile = await apiService.user('/profile', {
        method: 'PUT',
        body: payload,
      });
      renderHeader(currentProfile);
      renderForm(currentProfile);
      authService.setUsername(currentProfile.firstName || getFullName(currentProfile));
      authService.setUserMeta({
        role: currentProfile.role,
        team: currentProfile.team,
        permission: currentProfile.permission,
        editPermission: currentProfile.editPermission,
        contractPermission: currentProfile.contractPermission,
        contractEditPermission: currentProfile.contractEditPermission,
        pageAccess: currentProfile.pageAccess,
      });
      setStatus('Perfil atualizado.', 'success');
    } catch (error) {
      setStatus(error?.message || 'Falha ao salvar perfil.', 'error');
    } finally {
      if (els.saveBtn) els.saveBtn.disabled = false;
    }
  });
}

async function initializePage() {
  bindProfileForm();
  renderHeader();
  const profilePromise = loadProfile();
  await Promise.all([
    loadSidebar(),
    loadInsights(profilePromise),
    loadSignatures(),
  ]);
}

initializePage().catch((error) => {
  console.error('[user-profile] Falha ao carregar pagina do usuario', error);
  renderSignatures([]);
});
