import User from '../models/userModel.js';
import TeamAccessPolicy from '../models/teamAccessPolicyModel.js';
import {
  BUSINESS_TEAM_OPTIONS,
  COMMERCIAL_ADMIN_TEAM,
  COMMERCIAL_ANALYSTS_TEAM,
  ENGINEERING_ADMIN_TEAM,
  ENGINEERING_ANALYSTS_TEAM,
  GENERAL_TEAM,
  getTeamStorageVariants,
  normalizeTeamOption,
  OPERATIONS_ADMIN_TEAM,
  OPERATIONS_ANALYSTS_TEAM,
  TEAM_OPTIONS,
} from './teamOptions.js';

export {
  BUSINESS_TEAM_OPTIONS,
  GENERAL_TEAM,
  normalizeTeamOption,
  TEAM_OPTIONS,
};
export const PERMISSION_OPTIONS = [
  'Apenas seus negocios',
  'Apenas negocios da sua equipe',
  'Todos os negocios',
];
export const EDIT_PERMISSION_OPTIONS = [...PERMISSION_OPTIONS];
export const CONTRACT_PERMISSION_OPTIONS = [
  'Apenas seus contratos',
  'Apenas contratos da sua equipe',
  'Todos os contratos',
];
export const CONTRACT_EDIT_PERMISSION_OPTIONS = [...CONTRACT_PERMISSION_OPTIONS];
export const PAGE_ACCESS_OPTIONS = ['dashboard', 'allBusinesses', 'operations', 'lessonsLearned', 'onlineRepository'];

const DEFAULT_TEAM = COMMERCIAL_ANALYSTS_TEAM;
const ALL_BUSINESSES_PERMISSION = 'Todos os negocios';
const OWN_BUSINESSES_PERMISSION = 'Apenas seus negocios';
const TEAM_BUSINESSES_PERMISSION = 'Apenas negocios da sua equipe';
const ALL_CONTRACTS_PERMISSION = 'Todos os contratos';
const OWN_CONTRACTS_PERMISSION = 'Apenas seus contratos';
const TEAM_CONTRACTS_PERMISSION = 'Apenas contratos da sua equipe';

export const TEAM_ACCESS_POLICIES = Object.freeze({
  Adm: Object.freeze({
    permission: ALL_BUSINESSES_PERMISSION,
    editPermission: ALL_BUSINESSES_PERMISSION,
    contractPermission: ALL_CONTRACTS_PERMISSION,
    contractEditPermission: ALL_CONTRACTS_PERMISSION,
    pageAccess: PAGE_ACCESS_OPTIONS,
  }),
  'Adm master': Object.freeze({
    permission: ALL_BUSINESSES_PERMISSION,
    editPermission: ALL_BUSINESSES_PERMISSION,
    contractPermission: ALL_CONTRACTS_PERMISSION,
    contractEditPermission: ALL_CONTRACTS_PERMISSION,
    pageAccess: PAGE_ACCESS_OPTIONS,
  }),
  [COMMERCIAL_ANALYSTS_TEAM]: Object.freeze({
    permission: TEAM_BUSINESSES_PERMISSION,
    editPermission: TEAM_BUSINESSES_PERMISSION,
    contractPermission: OWN_CONTRACTS_PERMISSION,
    contractEditPermission: OWN_CONTRACTS_PERMISSION,
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned'],
  }),
  [COMMERCIAL_ADMIN_TEAM]: Object.freeze({
    permission: ALL_BUSINESSES_PERMISSION,
    editPermission: ALL_BUSINESSES_PERMISSION,
    contractPermission: OWN_CONTRACTS_PERMISSION,
    contractEditPermission: OWN_CONTRACTS_PERMISSION,
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned'],
  }),
  [ENGINEERING_ANALYSTS_TEAM]: Object.freeze({
    permission: TEAM_BUSINESSES_PERMISSION,
    editPermission: TEAM_BUSINESSES_PERMISSION,
    contractPermission: OWN_CONTRACTS_PERMISSION,
    contractEditPermission: OWN_CONTRACTS_PERMISSION,
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned', 'onlineRepository'],
  }),
  [ENGINEERING_ADMIN_TEAM]: Object.freeze({
    permission: ALL_BUSINESSES_PERMISSION,
    editPermission: ALL_BUSINESSES_PERMISSION,
    contractPermission: OWN_CONTRACTS_PERMISSION,
    contractEditPermission: OWN_CONTRACTS_PERMISSION,
    pageAccess: ['dashboard', 'allBusinesses', 'lessonsLearned', 'onlineRepository'],
  }),
  [OPERATIONS_ANALYSTS_TEAM]: Object.freeze({
    permission: OWN_BUSINESSES_PERMISSION,
    editPermission: OWN_BUSINESSES_PERMISSION,
    contractPermission: TEAM_CONTRACTS_PERMISSION,
    contractEditPermission: TEAM_CONTRACTS_PERMISSION,
    pageAccess: ['operations'],
  }),
  [OPERATIONS_ADMIN_TEAM]: Object.freeze({
    permission: TEAM_BUSINESSES_PERMISSION,
    editPermission: TEAM_BUSINESSES_PERMISSION,
    contractPermission: ALL_CONTRACTS_PERMISSION,
    contractEditPermission: ALL_CONTRACTS_PERMISSION,
    pageAccess: ['operations'],
  }),
});

const DEFAULT_TEAM_ACCESS_POLICY = TEAM_ACCESS_POLICIES[DEFAULT_TEAM];
const TEAM_POLICY_CACHE_TTL_MS = 30 * 1000;

const BUSINESS_PERMISSION_ALIASES = new Map([
  ['apenas seus negocios', OWN_BUSINESSES_PERMISSION],
  ['seus negocios', OWN_BUSINESSES_PERMISSION],
  ['somente seus negocios', OWN_BUSINESSES_PERMISSION],
  ['apenas negocios da sua equipe', TEAM_BUSINESSES_PERMISSION],
  ['negocios da sua equipe', TEAM_BUSINESSES_PERMISSION],
  ['todos os negocios', ALL_BUSINESSES_PERMISSION],
]);

const CONTRACT_PERMISSION_ALIASES = new Map([
  ['apenas seus contratos', OWN_CONTRACTS_PERMISSION],
  ['seus contratos', OWN_CONTRACTS_PERMISSION],
  ['somente seus contratos', OWN_CONTRACTS_PERMISSION],
  ['apenas contratos da sua equipe', TEAM_CONTRACTS_PERMISSION],
  ['contratos da sua equipe', TEAM_CONTRACTS_PERMISSION],
  ['todos os contratos', ALL_CONTRACTS_PERMISSION],
  ['apenas seus negocios', OWN_CONTRACTS_PERMISSION],
  ['apenas negocios da sua equipe', TEAM_CONTRACTS_PERMISSION],
  ['todos os negocios', ALL_CONTRACTS_PERMISSION],
]);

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

let teamPoliciesCache = null;
let teamPoliciesCacheExpiresAt = 0;

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeBusinessPermissionOption(value) {
  if (!value) return '';
  if (PERMISSION_OPTIONS.includes(value)) return value;
  return BUSINESS_PERMISSION_ALIASES.get(normalizeText(value)) || '';
}

export function normalizeContractPermissionOption(value) {
  if (!value) return '';
  if (CONTRACT_PERMISSION_OPTIONS.includes(value)) return value;
  return CONTRACT_PERMISSION_ALIASES.get(normalizeText(value)) || '';
}

export function normalizePageAccessKey(value) {
  if (!value) return '';
  if (PAGE_ACCESS_OPTIONS.includes(value)) return value;
  return PAGE_ACCESS_ALIASES.get(normalizeText(value)) || '';
}

export function normalizePageAccessList(pageAccess) {
  const source = Array.isArray(pageAccess)
    ? pageAccess
    : (typeof pageAccess === 'string' ? [pageAccess] : []);
  const set = new Set();
  source.forEach((entry) => {
    const normalized = normalizePageAccessKey(entry);
    if (normalized) set.add(normalized);
  });
  return Array.from(set);
}

export function normalizeBusinessTeamOption(value) {
  const normalized = normalizeTeamOption(value, { allowGeneral: true });
  if (!BUSINESS_TEAM_OPTIONS.includes(normalized)) return '';
  return normalized;
}

function clonePolicy(policy) {
  return {
    permission: normalizeBusinessPermissionOption(policy?.permission) || DEFAULT_TEAM_ACCESS_POLICY.permission,
    editPermission: normalizeBusinessPermissionOption(policy?.editPermission) || DEFAULT_TEAM_ACCESS_POLICY.editPermission,
    contractPermission: normalizeContractPermissionOption(policy?.contractPermission) || DEFAULT_TEAM_ACCESS_POLICY.contractPermission,
    contractEditPermission: normalizeContractPermissionOption(policy?.contractEditPermission) || DEFAULT_TEAM_ACCESS_POLICY.contractEditPermission,
    pageAccess: normalizePageAccessList(policy?.pageAccess),
  };
}

function buildDefaultTeamPolicies() {
  const result = {};
  TEAM_OPTIONS.forEach((team) => {
    const policy = TEAM_ACCESS_POLICIES[team] || DEFAULT_TEAM_ACCESS_POLICY;
    result[team] = clonePolicy(policy);
  });
  return result;
}

function cloneTeamPoliciesMap(source) {
  const result = {};
  TEAM_OPTIONS.forEach((team) => {
    const policy = source?.[team] || TEAM_ACCESS_POLICIES[team] || DEFAULT_TEAM_ACCESS_POLICY;
    result[team] = clonePolicy(policy);
  });
  return result;
}

function mergePersistedPolicies(rawPolicies) {
  const merged = buildDefaultTeamPolicies();
  (Array.isArray(rawPolicies) ? rawPolicies : []).forEach((entry) => {
    const team = normalizeTeamOption(entry?.team);
    if (!team) return;
    const fallback = merged[team] || DEFAULT_TEAM_ACCESS_POLICY;
    const hasPageAccess = entry?.pageAccess !== undefined && entry?.pageAccess !== null;
    merged[team] = {
      permission: normalizeBusinessPermissionOption(entry?.permission) || fallback.permission,
      editPermission: normalizeBusinessPermissionOption(entry?.editPermission) || fallback.editPermission,
      contractPermission: normalizeContractPermissionOption(entry?.contractPermission) || fallback.contractPermission,
      contractEditPermission: normalizeContractPermissionOption(entry?.contractEditPermission) || fallback.contractEditPermission,
      pageAccess: hasPageAccess ? normalizePageAccessList(entry.pageAccess) : [...fallback.pageAccess],
    };
  });
  return merged;
}

async function loadTeamPolicies(forceReload = false) {
  const now = Date.now();
  if (!forceReload && teamPoliciesCache && teamPoliciesCacheExpiresAt > now) {
    return cloneTeamPoliciesMap(teamPoliciesCache);
  }

  const persisted = await TeamAccessPolicy.find().select('team permission editPermission contractPermission contractEditPermission pageAccess').lean();
  const merged = mergePersistedPolicies(persisted);
  teamPoliciesCache = merged;
  teamPoliciesCacheExpiresAt = now + TEAM_POLICY_CACHE_TTL_MS;
  return cloneTeamPoliciesMap(merged);
}

export async function getTeamPolicies() {
  return loadTeamPolicies(false);
}

export async function getTeamPoliciesList() {
  const policies = await getTeamPolicies();
  return TEAM_OPTIONS.map((team) => ({
    team,
    ...clonePolicy(policies[team]),
  }));
}

export async function setTeamPolicy(teamInput, nextPolicyInput) {
  const team = normalizeTeamOption(teamInput);
  if (!team) {
    throw new Error('Equipe invalida.');
  }

  const currentPolicies = await loadTeamPolicies(false);
  const currentPolicy = currentPolicies[team] || DEFAULT_TEAM_ACCESS_POLICY;
  const payload = { ...nextPolicyInput };

  const permission = normalizeBusinessPermissionOption(payload.permission);
  const editPermission = normalizeBusinessPermissionOption(payload.editPermission);
  const contractPermission = normalizeContractPermissionOption(payload.contractPermission);
  const contractEditPermission = normalizeContractPermissionOption(payload.contractEditPermission);
  const hasPageAccess = payload.pageAccess !== undefined && payload.pageAccess !== null;
  const pageAccess = hasPageAccess ? normalizePageAccessList(payload.pageAccess) : null;

  const normalized = {
    permission: permission || currentPolicy.permission,
    editPermission: editPermission || currentPolicy.editPermission,
    contractPermission: contractPermission || currentPolicy.contractPermission,
    contractEditPermission: contractEditPermission || currentPolicy.contractEditPermission,
    pageAccess: hasPageAccess ? pageAccess : [...currentPolicy.pageAccess],
  };

  await TeamAccessPolicy.findOneAndUpdate(
    { team: { $in: getTeamStorageVariants(team) } },
    {
      $set: {
        team,
        permission: normalized.permission,
        editPermission: normalized.editPermission,
        contractPermission: normalized.contractPermission,
        contractEditPermission: normalized.contractEditPermission,
        pageAccess: normalized.pageAccess,
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    }
  );

  await loadTeamPolicies(true);
  return {
    team,
    ...normalized,
  };
}

export function isAdminUser(user) {
  return user?.role === 'admin';
}

export function getEffectiveTeam(user) {
  const resolved = normalizeTeamOption(user?.team);
  if (resolved) return resolved;
  if (user?.role === 'admin') return 'Adm';
  return DEFAULT_TEAM;
}

export async function getTeamAccessPolicy(userOrTeam, preloadedPolicies = null) {
  const team = typeof userOrTeam === 'string'
    ? (normalizeTeamOption(userOrTeam) || DEFAULT_TEAM)
    : getEffectiveTeam(userOrTeam);
  const policies = preloadedPolicies || await getTeamPolicies();
  const policy = policies[team] || DEFAULT_TEAM_ACCESS_POLICY;
  return clonePolicy(policy);
}

export async function getEffectivePermission(user, preloadedPolicies = null) {
  if (isAdminUser(user)) return ALL_BUSINESSES_PERMISSION;
  const override = normalizeBusinessPermissionOption(user?.permission);
  if (override) return override;
  const policy = await getTeamAccessPolicy(user, preloadedPolicies);
  return policy.permission;
}

export async function getEffectiveEditPermission(user, preloadedPolicies = null) {
  if (isAdminUser(user)) return ALL_BUSINESSES_PERMISSION;
  const override = normalizeBusinessPermissionOption(user?.editPermission);
  if (override) return override;
  const policy = await getTeamAccessPolicy(user, preloadedPolicies);
  return policy.editPermission;
}

export async function getEffectiveContractPermission(user, preloadedPolicies = null) {
  if (isAdminUser(user)) return ALL_CONTRACTS_PERMISSION;
  const override = normalizeContractPermissionOption(user?.contractPermission);
  if (override) return override;
  const policy = await getTeamAccessPolicy(user, preloadedPolicies);
  return policy.contractPermission;
}

export async function getEffectiveContractEditPermission(user, preloadedPolicies = null) {
  if (isAdminUser(user)) return ALL_CONTRACTS_PERMISSION;
  const override = normalizeContractPermissionOption(user?.contractEditPermission);
  if (override) return override;
  const policy = await getTeamAccessPolicy(user, preloadedPolicies);
  return policy.contractEditPermission;
}

export async function getEffectivePageAccess(user, preloadedPolicies = null) {
  if (isAdminUser(user)) return [...PAGE_ACCESS_OPTIONS];
  if (user?.pageAccess !== undefined && user?.pageAccess !== null) {
    const normalizedUserPageAccess = normalizePageAccessList(user.pageAccess);
    if (normalizedUserPageAccess.length > 0) {
      return normalizedUserPageAccess;
    }
  }
  const policy = await getTeamAccessPolicy(user, preloadedPolicies);
  return [...policy.pageAccess];
}

export async function hasPageAccess(user, pageKey, preloadedPolicies = null) {
  if (isAdminUser(user)) return true;
  const normalizedKey = normalizePageAccessKey(pageKey);
  if (!normalizedKey) return false;
  const pageAccess = await getEffectivePageAccess(user, preloadedPolicies);
  return pageAccess.includes(normalizedKey);
}

export function getBusinessTeamFromUser(user) {
  const team = getEffectiveTeam(user);
  if (BUSINESS_TEAM_OPTIONS.includes(team) && team !== GENERAL_TEAM) {
    return team;
  }
  return GENERAL_TEAM;
}

async function buildTeamScopeFilter(teamInput) {
  const team = normalizeTeamOption(teamInput, { allowGeneral: true });
  const teamVariants = getTeamStorageVariants(team, { allowGeneral: true });
  const generalTeamVariants = getTeamStorageVariants(GENERAL_TEAM, { allowGeneral: true });
  const visibleTeams = Array.from(new Set([...teamVariants, ...generalTeamVariants]));

  const users = await User.find({ team: { $in: teamVariants } }).select('_id');
  const ids = users.map((item) => item._id);
  const legacyTeam = ids.length ? { owner: { $in: ids } } : null;
  const orFilters = [
    { team: { $in: visibleTeams } },
  ];
  if (legacyTeam) {
    orFilters.push({ team: { $exists: false }, ...legacyTeam });
    orFilters.push({ team: null, ...legacyTeam });
  }
  return { $or: orFilters };
}

export async function buildBusinessScopeFilter(user) {
  if (isAdminUser(user)) {
    return {};
  }

  const permission = await getEffectivePermission(user);
  if (permission === OWN_BUSINESSES_PERMISSION) {
    return { owner: user._id };
  }
  if (permission === ALL_BUSINESSES_PERMISSION) {
    return {};
  }

  const team = getBusinessTeamFromUser(user);
  return buildTeamScopeFilter(team);
}

export async function buildBusinessEditScopeFilter(user) {
  if (isAdminUser(user)) {
    return {};
  }

  const permission = await getEffectiveEditPermission(user);
  if (permission === OWN_BUSINESSES_PERMISSION) {
    return { owner: user._id };
  }
  if (permission === ALL_BUSINESSES_PERMISSION) {
    return {};
  }

  const team = getBusinessTeamFromUser(user);
  return buildTeamScopeFilter(team);
}

export function getContractTeamFromUser(user) {
  const team = getEffectiveTeam(user);
  if (BUSINESS_TEAM_OPTIONS.includes(team) && team !== GENERAL_TEAM) {
    return team;
  }
  return GENERAL_TEAM;
}

export async function buildContractScopeFilter(user) {
  if (isAdminUser(user)) {
    return {};
  }

  const permission = await getEffectiveContractPermission(user);
  if (permission === OWN_CONTRACTS_PERMISSION) {
    return { owner: user._id };
  }
  if (permission === ALL_CONTRACTS_PERMISSION) {
    return {};
  }

  const team = getContractTeamFromUser(user);
  return buildTeamScopeFilter(team);
}

export async function buildContractEditScopeFilter(user) {
  if (isAdminUser(user)) {
    return {};
  }

  const permission = await getEffectiveContractEditPermission(user);
  if (permission === OWN_CONTRACTS_PERMISSION) {
    return { owner: user._id };
  }
  if (permission === ALL_CONTRACTS_PERMISSION) {
    return {};
  }

  const team = getContractTeamFromUser(user);
  return buildTeamScopeFilter(team);
}
