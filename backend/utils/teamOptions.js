const COMMERCIAL_ANALYSTS_TEAM = 'Analistas comerciais';
const COMMERCIAL_ADMIN_TEAM = 'Adm comercial';
const ENGINEERING_ANALYSTS_TEAM = 'Analistas Engenharia';
const ENGINEERING_ADMIN_TEAM = 'Adm Engenharia';
const OPERATIONS_ANALYSTS_TEAM = 'Analistas Operacoes';
const OPERATIONS_ADMIN_TEAM = 'Adm Operacoes';
const GENERAL_TEAM = 'Geral';

export const TEAM_OPTIONS = Object.freeze([
  COMMERCIAL_ANALYSTS_TEAM,
  COMMERCIAL_ADMIN_TEAM,
  ENGINEERING_ANALYSTS_TEAM,
  ENGINEERING_ADMIN_TEAM,
  OPERATIONS_ANALYSTS_TEAM,
  OPERATIONS_ADMIN_TEAM,
  'Adm',
  'Adm master',
]);

export const BUSINESS_TEAM_OPTIONS = Object.freeze([
  COMMERCIAL_ANALYSTS_TEAM,
  COMMERCIAL_ADMIN_TEAM,
  ENGINEERING_ANALYSTS_TEAM,
  ENGINEERING_ADMIN_TEAM,
  OPERATIONS_ANALYSTS_TEAM,
  OPERATIONS_ADMIN_TEAM,
  GENERAL_TEAM,
]);

export const LESSON_TEAM_OPTIONS = Object.freeze([
  COMMERCIAL_ANALYSTS_TEAM,
  COMMERCIAL_ADMIN_TEAM,
  ENGINEERING_ANALYSTS_TEAM,
  ENGINEERING_ADMIN_TEAM,
  OPERATIONS_ANALYSTS_TEAM,
  OPERATIONS_ADMIN_TEAM,
  GENERAL_TEAM,
]);

const TEAM_VARIANTS = new Map([
  ['Adm', ['Adm', 'Admin', 'Administracao', 'Administra\u00e7\u00e3o', 'Administra\u00c3\u00a7\u00c3\u00a3o']],
  ['Adm master', ['Adm master', 'Admin master', 'Master']],
  [COMMERCIAL_ANALYSTS_TEAM, ['Analistas comerciais', 'Analista comercial', 'Comercial']],
  [COMMERCIAL_ADMIN_TEAM, ['Adm comercial', 'Admin comercial', 'Administrador comercial']],
  [ENGINEERING_ANALYSTS_TEAM, ['Analistas Engenharia', 'Analistas de Engenharia', 'Analista Engenharia', 'Engenharia']],
  [ENGINEERING_ADMIN_TEAM, ['Adm Engenharia', 'Admin Engenharia', 'Administrador Engenharia']],
  [OPERATIONS_ANALYSTS_TEAM, [
    OPERATIONS_ANALYSTS_TEAM,
    'Analistas Operacoes',
    'Analistas Operações',
    'Analistas Operções',
    'Analista Operacoes',
    'Analista Operacao',
    'Operacoes',
    'Operacao',
    'Opera\u00e7\u00e3o',
    'Opera\u00e7\u00f5es',
    'Opera\u00c3\u00a7\u00c3\u00a3o',
    'Opera\u00c3\u00a7\u00c3\u00b5es',
  ]],
  [OPERATIONS_ADMIN_TEAM, ['Adm Operacoes', 'Adm Operações', 'Admin Operacoes', 'Admin Operações', 'Administrador Operacoes']],
  [GENERAL_TEAM, [GENERAL_TEAM]],
]);

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const NORMALIZED_TEAM_ALIASES = (() => {
  const map = new Map();
  TEAM_VARIANTS.forEach((variants, canonical) => {
    variants.forEach((variant) => {
      map.set(normalizeText(variant), canonical);
    });
  });
  return map;
})();

export function normalizeTeamOption(value, options = {}) {
  const { allowGeneral = false } = options;
  const canonical = NORMALIZED_TEAM_ALIASES.get(normalizeText(value)) || '';
  if (!canonical) return '';
  if (!allowGeneral && canonical === GENERAL_TEAM) return '';
  return canonical;
}

export function getTeamStorageVariants(value, options = {}) {
  const canonical = normalizeTeamOption(value, options);
  if (!canonical) return [];
  const variants = TEAM_VARIANTS.get(canonical) || [canonical];
  return Array.from(new Set([canonical, ...variants]));
}

export {
  COMMERCIAL_ADMIN_TEAM,
  COMMERCIAL_ANALYSTS_TEAM,
  ENGINEERING_ADMIN_TEAM,
  ENGINEERING_ANALYSTS_TEAM,
  GENERAL_TEAM,
  OPERATIONS_ADMIN_TEAM,
  OPERATIONS_ANALYSTS_TEAM,
};
