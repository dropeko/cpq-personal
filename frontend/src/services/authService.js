import { apiService } from './apiService.js';
import { storageGet, storageSet, storageRemove } from '../utils/storage.js';

const TOKEN_KEY = 'smartCPQ_auth_token';
const USERID_KEY = 'smartCPQ_user_id';
const USERNAME_KEY = 'smartCPQ_username';
const USERROLE_KEY = 'smartCPQ_user_role';
const USERTEAM_KEY = 'smartCPQ_user_team';
const USERPERMISSION_KEY = 'smartCPQ_user_permission';
const USEREDITPERMISSION_KEY = 'smartCPQ_user_edit_permission';
const USERCONTRACTPERMISSION_KEY = 'smartCPQ_user_contract_permission';
const USERCONTRACTEDITPERMISSION_KEY = 'smartCPQ_user_contract_edit_permission';
const USERPAGEACCESS_KEY = 'smartCPQ_user_page_access';

const PAGE_ACCESS_OPTIONS = ['dashboard', 'allBusinesses', 'operations', 'lessonsLearned', 'onlineRepository'];
const PAGE_ACCESS_ALIASES = new Map([
  ['dashboard', 'dashboard'],
  ['painel', 'dashboard'],
  ['home', 'dashboard'],
  ['allbusinesses', 'allBusinesses'],
  ['todososnegocios', 'allBusinesses'],
  ['todosnegocios', 'allBusinesses'],
  ['negocios', 'allBusinesses'],
  ['operations', 'operations'],
  ['operacoes', 'operations'],
  ['operacao', 'operations'],
  ['lessonslearned', 'lessonsLearned'],
  ['licoesaprendidas', 'lessonsLearned'],
  ['licaoaprendida', 'lessonsLearned'],
  ['onlinerepository', 'onlineRepository'],
  ['repository', 'onlineRepository'],
  ['repositorioonline', 'onlineRepository'],
  ['repositorio', 'onlineRepository'],
]);

const PATH_ACCESS_MAP = new Map([
  ['/public/dashboard.html', 'dashboard'],
  ['/public/all-clients.html', 'allBusinesses'],
  ['/public/all-business.html', 'allBusinesses'],
  ['/public/operations.html', 'operations'],
  ['/public/faturamento.html', 'operations'],
  ['/public/operations-project.html', 'operations'],
  ['/public/operation-report.html', 'operations'],
  ['/public/licoes-aprendidas.html', 'lessonsLearned'],
  ['/public/repository-explorer.html', 'onlineRepository'],
]);

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizePageAccessKey(value) {
  if (!value) return '';
  if (PAGE_ACCESS_OPTIONS.includes(value)) return value;
  return PAGE_ACCESS_ALIASES.get(normalizeText(value)) || '';
}

function normalizePageAccessList(pageAccess) {
  const source = Array.isArray(pageAccess)
    ? pageAccess
    : (typeof pageAccess === 'string' ? [pageAccess] : []);
  const unique = new Set();
  source.forEach((entry) => {
    const normalized = normalizePageAccessKey(entry);
    if (normalized) unique.add(normalized);
  });
  return Array.from(unique);
}

function normalizePath(pathname) {
  return String(pathname || '').replace(/\/+$/, '') || '/';
}

function resolveRequiredPage(pathname) {
  const normalizedPath = normalizePath(pathname);
  return PATH_ACCESS_MAP.get(normalizedPath) || '';
}

function getToken() {
  return storageGet(TOKEN_KEY);
}

function setToken(token) {
  if (token) {
    storageSet(TOKEN_KEY, token);
  } else {
    storageRemove(TOKEN_KEY);
  }
}

function setUsername(username) {
  if (username) {
    storageSet(USERNAME_KEY, username);
  } else {
    storageRemove(USERNAME_KEY);
  }
}

function getUsername() {
  return storageGet(USERNAME_KEY);
}

function getUserId() {
  return storageGet(USERID_KEY);
}

function setUserId(id) {
  if (id) {
    storageSet(USERID_KEY, id);
  } else {
    storageRemove(USERID_KEY);
  }
}

function setUserRole(role) {
  if (role) {
    storageSet(USERROLE_KEY, role);
  } else {
    storageRemove(USERROLE_KEY);
  }
}

function getUserRole() {
  return storageGet(USERROLE_KEY);
}

function setUserTeam(team) {
  if (team) {
    storageSet(USERTEAM_KEY, team);
  } else {
    storageRemove(USERTEAM_KEY);
  }
}

function getUserTeam() {
  return storageGet(USERTEAM_KEY);
}

function setUserPermission(permission) {
  if (permission) {
    storageSet(USERPERMISSION_KEY, permission);
  } else {
    storageRemove(USERPERMISSION_KEY);
  }
}

function getUserPermission() {
  return storageGet(USERPERMISSION_KEY);
}

function setUserEditPermission(editPermission) {
  if (editPermission) {
    storageSet(USEREDITPERMISSION_KEY, editPermission);
  } else {
    storageRemove(USEREDITPERMISSION_KEY);
  }
}

function getUserEditPermission() {
  return storageGet(USEREDITPERMISSION_KEY);
}

function setUserContractPermission(permission) {
  if (permission) {
    storageSet(USERCONTRACTPERMISSION_KEY, permission);
  } else {
    storageRemove(USERCONTRACTPERMISSION_KEY);
  }
}

function getUserContractPermission() {
  return storageGet(USERCONTRACTPERMISSION_KEY);
}

function setUserContractEditPermission(editPermission) {
  if (editPermission) {
    storageSet(USERCONTRACTEDITPERMISSION_KEY, editPermission);
  } else {
    storageRemove(USERCONTRACTEDITPERMISSION_KEY);
  }
}

function getUserContractEditPermission() {
  return storageGet(USERCONTRACTEDITPERMISSION_KEY);
}

function setUserPageAccess(pageAccess) {
  if (Array.isArray(pageAccess)) {
    storageSet(USERPAGEACCESS_KEY, JSON.stringify(normalizePageAccessList(pageAccess)));
  } else {
    storageRemove(USERPAGEACCESS_KEY);
  }
}

function getUserPageAccess() {
  const raw = storageGet(USERPAGEACCESS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return normalizePageAccessList(parsed);
  } catch (_) {
    return normalizePageAccessList(raw);
  }
}

function setUserMeta({ role, team, permission, editPermission, contractPermission, contractEditPermission, pageAccess } = {}) {
  setUserRole(role);
  setUserTeam(team);
  setUserPermission(permission);
  setUserEditPermission(editPermission);
  setUserContractPermission(contractPermission);
  setUserContractEditPermission(contractEditPermission);
  setUserPageAccess(pageAccess);
}

async function refreshUserMeta() {
  const userId = getUserId();
  if (!userId) return null;
  const user = await apiService.user(`/info/${userId}`, { method: 'GET' });
  setUserMeta({
    role: user.role,
    team: user.team,
    permission: user.permission,
    editPermission: user.editPermission,
    contractPermission: user.contractPermission,
    contractEditPermission: user.contractEditPermission,
    pageAccess: user.pageAccess,
  });
  return user;
}

async function login(email, password) {
  if (!email || !password) {
    throw new Error('E necessario preencher o e-mail e a senha.');
  }

  try {
    const response = await apiService.user('/login', {
      method: 'POST',
      body: { email, password },
    });
    if (response.token) {
      setToken(response.token);
      setUsername(response.name);
      setUserId(response.id);
      setUserMeta({
        role: response.role,
        team: response.team,
        permission: response.permission,
        editPermission: response.editPermission,
        contractPermission: response.contractPermission,
        contractEditPermission: response.contractEditPermission,
        pageAccess: response.pageAccess,
      });
      return response;
    }
    throw new Error('Token nao recebido na resposta de login.');
  } catch (error) {
    console.error('[authService] Falha no login:', error);
    throw error;
  }
}

function logout() {
  setToken(null);
  setUsername(null);
  setUserId(null);
  setUserMeta({});
  window.location.href = '/public/login.html';
}

function isAuthenticated() {
  return !!getToken();
}

function isAdmin() {
  return getUserRole() === 'admin';
}

function hasPageAccess(pageKey) {
  if (isAdmin()) return true;
  const normalized = normalizePageAccessKey(pageKey);
  if (!normalized) return false;
  return getUserPageAccess().includes(normalized);
}

function canAccessPath(pathname) {
  const requiredPage = resolveRequiredPage(pathname);
  if (!requiredPage) return true;
  return hasPageAccess(requiredPage);
}

export const authService = {
  login,
  logout,
  getToken,
  setUsername,
  getUsername,
  getUserId,
  getUserRole,
  getUserTeam,
  getUserPermission,
  getUserEditPermission,
  getUserContractPermission,
  getUserContractEditPermission,
  getUserPageAccess,
  setUserMeta,
  refreshUserMeta,
  hasPageAccess,
  canAccessPath,
  isAuthenticated,
  isAdmin,
};
