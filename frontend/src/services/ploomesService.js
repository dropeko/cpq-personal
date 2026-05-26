import { apiService } from './apiService.js';

const DEFAULT_PAGE_SIZE = 100;
let cachedContacts = null;
let cachedDeals = null;
const BRIEFING_FIELD_KEY = 'deal_B37F298B-B06D-43CF-9C5D-919CA2FA12F5';

function resolveOtherProperties(deal) {
  if (!deal) return [];
  const direct = deal.OtherProperties ?? deal.otherProperties;
  if (Array.isArray(direct)) return direct;
  if (Array.isArray(direct?.value)) return direct.value;
  if (Array.isArray(direct?.items)) return direct.items;
  return [];
}

function resolveBriefing(deal) {
  const list = resolveOtherProperties(deal);
  if (!list.length) return '';
  const match = list.find((item) => (
    item?.FieldKey === BRIEFING_FIELD_KEY ||
    item?.fieldKey === BRIEFING_FIELD_KEY
  ));
  if (!match) return '';
  const value = match.BigStringValue ?? match.bigStringValue ?? match.StringValue ?? match.stringValue ?? '';
  return typeof value === 'string' ? value.trim() : '';
}

async function getContacts({ search = '', top = DEFAULT_PAGE_SIZE, all = false } = {}) {
  const safeTop = Math.min(Math.max(Number(top) || 300, 1), 300);
  const params = new URLSearchParams();
  if (all) {
    params.set('all', 'true');
  } else {
    params.set('top', String(safeTop));
  }
  if (search) params.set('search', search);

  const result = await apiService.crm(`/contacts?${params.toString()}`, { method: 'GET' });
  const list = Array.isArray(result) ? result : [];

  return list.map((contact) => ({
    id: contact.Id ?? contact.id,
    name: contact.Name ?? contact.name ?? 'Contato sem nome',
  }));
}

function mapDeal(deal) {
  const briefingAi = resolveBriefing(deal);
  return {
    id: deal.Id ?? deal.id,
    title: deal.Title ?? deal.title ?? 'Negocio sem titulo',
    amount: Number.isFinite(deal.Amount) ? deal.Amount : (Number.isFinite(deal.amount) ? deal.amount : null),
    contactId: deal.ContactId ?? deal.contactId,
    contactName: deal.Contact?.Name ?? deal.contactName ?? deal.ContactName ?? '',
    status: deal.Status?.Name ?? deal.status ?? deal.StatusName ?? deal.statusName ?? '',
    statusId: deal.StatusId ?? deal.statusId,
    stage: deal.Stage?.Name ?? deal.StageName ?? deal.stageName ?? '',
    stageId: deal.StageId ?? deal.stageId,
    briefingAi,
  };
}

async function getDeals({ search = '', top = DEFAULT_PAGE_SIZE, all = false } = {}) {
  const safeTop = Math.min(Math.max(Number(top) || DEFAULT_PAGE_SIZE, 1), 300);
  const params = new URLSearchParams();
  if (all) {
    params.set('all', 'true');
  } else {
    params.set('top', String(safeTop));
  }
  if (search) params.set('search', search);

  const result = await apiService.crm(`/deals?${params.toString()}`, { method: 'GET' });
  const list = Array.isArray(result) ? result : [];

  return list.map(mapDeal);
}

async function getCachedContacts(options = {}) {
  if (cachedContacts && !options.force) return cachedContacts;
  cachedContacts = await getContacts(options);
  return cachedContacts;
}

async function getCachedDeals(options = {}) {
  if (cachedDeals && !options.force) return cachedDeals;
  cachedDeals = await getDeals(options);
  return cachedDeals;
}

async function getDealById(id) {
  if (!id && id !== 0) return null;
  const result = await apiService.crm(`/deals?id=${id}`, { method: 'GET' });
  const list = Array.isArray(result) ? result : (result ? [result] : []);
  const mapped = list.map(mapDeal);
  return mapped[0] || null;
}

export const ploomesService = {
  getContacts,
  getDeals,
  getCachedContacts,
  getCachedDeals,
  getDealById,
};
