import { authService } from '../services/authService.js';
import {
  calculateLaborChargesTotal,
  normalizeLaborChargesItems,
} from './laborCharges.js';


export function isMine(document) {
  const user = authService.getUserId();
  if (!user) return true;

  if (!document || !document.owner) {
    console.log('Documento ou proprietário inválido:', document);
    return false;
  }
  return document.owner._id === user || document.owner === user;
}

function normalizeTeamValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'object') {
    return String(value.name || value.label || '').trim();
  }
  return String(value).trim();
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const TEAM_ALIASES = new Map([
  ['comercial', 'analistas comerciais'],
  ['analista comercial', 'analistas comerciais'],
  ['analistas comerciais', 'analistas comerciais'],
  ['adm comercial', 'adm comercial'],
  ['admin comercial', 'adm comercial'],
  ['engenharia', 'analistas engenharia'],
  ['analista engenharia', 'analistas engenharia'],
  ['analistas engenharia', 'analistas engenharia'],
  ['analistas de engenharia', 'analistas engenharia'],
  ['adm engenharia', 'adm engenharia'],
  ['admin engenharia', 'adm engenharia'],
  ['operacao', 'analistas operacoes'],
  ['operacoes', 'analistas operacoes'],
  ['analista operacao', 'analistas operacoes'],
  ['analista operacoes', 'analistas operacoes'],
  ['analistas operacoes', 'analistas operacoes'],
  ['adm operacoes', 'adm operacoes'],
  ['admin operacoes', 'adm operacoes'],
  ['adm', 'adm'],
  ['admin', 'adm'],
  ['adm master', 'adm master'],
  ['admin master', 'adm master'],
  ['geral', 'geral'],
]);

function normalizeTeamKey(value) {
  const normalized = normalizeText(normalizeTeamValue(value));
  return TEAM_ALIASES.get(normalized) || normalized;
}

export function resolveBusinessTeam(business) {
  if (!business) return '';
  const directTeam = normalizeTeamValue(business.team || business.businessTeam);
  if (directTeam) return directTeam;
  const ownerTeam = normalizeTeamValue(business?.owner?.team || business?.ownerTeam);
  if (ownerTeam) return ownerTeam;
  return 'Geral';
}

export function isSameTeam(business) {
  if (authService.isAdmin()) return true;
  const userTeam = normalizeTeamKey(authService.getUserTeam());
  if (!userTeam) return false;
  const businessTeam = normalizeTeamKey(resolveBusinessTeam(business));
  if (!businessTeam) return false;
  return businessTeam === userTeam;
}

function isTeamBusinessVisible(business, userTeam) {
  const businessTeam = normalizeTeamKey(resolveBusinessTeam(business));
  if (!businessTeam) return false;
  return businessTeam === userTeam || businessTeam === 'geral';
}

export function canViewBusiness(business) {
  if (authService.isAdmin()) return true;

  const permission = String(authService.getUserPermission() || '').trim();
  if (!permission) return true;

  if (permission === 'Apenas seus negocios') {
    return isMine(business);
  }

  if (permission === 'Apenas negocios da sua equipe') {
    const userTeam = normalizeTeamKey(authService.getUserTeam());
    if (!userTeam) return false;
    return isTeamBusinessVisible(business, userTeam);
  }

  if (permission === 'Todos os negocios') {
    return true;
  }

  return true;
}

export function filterVisibleBusinesses(businesses = []) {
  if (!Array.isArray(businesses)) return [];
  return businesses.filter((business) => canViewBusiness(business));
}

export const getFullName = (owner) => {
  return [owner.firstName, owner.lastName].filter(Boolean).join(' ');
}


export function normalizeVersion(version = {}) {
  const grid = version.grid || {};
  const costs = version.costs || {};
  const pricing = version.pricing || {};
  const rawDaily = Number(pricing.dailyCount);
  return {
    pricing: {
      mode: pricing.mode === 'daily' ? 'daily' : 'fixed',
      dailyCount: Number.isFinite(rawDaily) && rawDaily > 0 ? rawDaily : 1,
    },
    interactionNotes: Array.isArray(version.interactionNotes) ? version.interactionNotes : [],
    grid: {
      baseDate: grid.baseDate || new Date().toISOString().split('T')[0],
      shiftMode: grid.shiftMode || 'both',
      additional: grid.additional || 'none',
      extrasVisibility: grid.extrasVisibility,
      columns: Array.isArray(grid.columns) ? grid.columns : [],
      nextColId: grid.nextColId || 1,
      rows: grid.rows || {},
    },
    costs: {
      laborChargesItems: normalizeLaborChargesItems(
        costs.laborChargesItems,
        { legacyTotalPercent: costs.laborChargesPct }
      ),
      laborChargesPct: Number.isFinite(Number(costs.laborChargesPct))
        ? Number(costs.laborChargesPct)
        : calculateLaborChargesTotal(
          normalizeLaborChargesItems(costs.laborChargesItems, { legacyTotalPercent: costs.laborChargesPct })
        ),
      rates: costs.rates || {},
      otherCosts: Array.isArray(costs.otherCosts) ? costs.otherCosts : [],
      bdi: {
        isq: costs.bdi?.isq || [],
        ter: costs.bdi?.ter || [],
      },
      pis_tax: costs.pis_tax ?? 9.5,
      portal_tax: costs.portal_tax ?? 0,
      rowLog: costs.rowLog || {},
      generalLog: costs.generalLog || { items: [] },
    },
  };
}

function calcHistogramWorkers(row = {}, columns = [], shiftMode = 'both') {
  const showDay = shiftMode === 'day' || shiftMode === 'both';
  const showNight = shiftMode === 'night' || shiftMode === 'both';
  let max = 0;
  for (const col of columns) {
    let sum = 0;
    if (showDay) sum += Number(row.data?.[`${col.id}_D`]) || 0;
    if (showNight) sum += Number(row.data?.[`${col.id}_N`]) || 0;
    if (sum > max) max = sum;
  }
  return max;
}

function calcHistogramDays(row = {}, columns = [], shiftMode = 'both', extrasVisibility = {}) {
  const showDay = shiftMode === 'day' || shiftMode === 'both';
  const showNight = shiftMode === 'night' || shiftMode === 'both';
  let days = 0;
  for (const col of columns) {
    let hasValue = false;
    if (showDay && (Number(row.data?.[`${col.id}_D`]) || 0) > 0) hasValue = true;
    if (showNight && (Number(row.data?.[`${col.id}_N`]) || 0) > 0) hasValue = true;
    if (hasValue) days += 1;
  }

  const extras = row.extras || {};
  if (extrasVisibility.integracao !== false && (Number(extras.integracao) || 0) > 0) days += 1;
  if (extrasVisibility.mobilizacao !== false && (Number(extras.mobilizacao) || 0) > 0) days += 1;
  if (extrasVisibility.desmobilizacao !== false && (Number(extras.desmobilizacao) || 0) > 0) days += 1;

  return days;
}

export function hydrateHistogramVersionsForCalc(versions = []) {
  if (!Array.isArray(versions) || versions.length === 0) return [];
  return versions.map((version) => {
    const grid = version?.grid || {};
    const columns = Array.isArray(grid.columns) ? grid.columns : [];
    const shiftMode = grid.shiftMode || 'both';
    const extrasVisibility = {
      integracao: true,
      mobilizacao: true,
      desmobilizacao: true,
      ...(grid.extrasVisibility || {}),
    };
    const rows = grid.rows;
    if (!rows || Array.isArray(rows)) return version;

    const nextRows = {};
    Object.entries(rows).forEach(([key, value]) => {
      const row = value && typeof value === 'object' ? value : {};
      const data = row.data || {};
      const extras = row.extras || {};
      const workers = calcHistogramWorkers({ ...row, data }, columns, shiftMode);
      const days = calcHistogramDays({ ...row, data, extras }, columns, shiftMode, extrasVisibility);
      const next = { ...row, data, extras, workers, days };
      if (!next.role) next.role = key;
      if (!next.label) next.label = key;
      nextRows[key] = next;
    });

    return {
      ...version,
      grid: {
        ...grid,
        columns,
        shiftMode,
        extrasVisibility,
        rows: nextRows,
      },
    };
  });
}

// Função auxiliar para buscar e parsear um arquivo JSON de forma segura.
export async function fetchJSON(url, errorContext = 'dados') {
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status} - ${response.statusText}`);
    }
    return await response.json();
  } catch (e) {
    console.warn(`Falha ao carregar ${errorContext} de '${url}':`, e);
    return null;
  }
}
