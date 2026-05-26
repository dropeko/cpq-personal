import Business from '../models/businessModel.js';
import User from '../models/userModel.js';
import logger from '../utils/logger.js';
import { getBusinessTeamFromUser } from '../utils/access.js';

const PLOOMES_BASE_URL = process.env.PLOOMES_BASE_URL || 'https://api2-s13-public.ploomes.com';
const PLOOMES_USER_KEY = process.env.PLOOMES_USER_KEY || '';
const PLOOMES_WEBHOOK_SECRET = process.env.PLOOMES_WEBHOOK_SECRET || '';
const PLOOMES_WEBHOOK_OWNER_ID = process.env.PLOOMES_WEBHOOK_OWNER_ID || '';
const PLOOMES_WEBHOOK_OWNER_EMAIL = process.env.PLOOMES_WEBHOOK_OWNER_EMAIL || '';
const DEFAULT_PIPELINE_IDS = [40001574, 40002741];

function parsePipelineIds(rawValue) {
  if (rawValue === undefined || rawValue === null) return [];
  const tokens = String(rawValue)
    .split(/[\s,;|]+/)
    .map((token) => Number(token.trim()))
    .filter((value) => Number.isFinite(value) && value > 0);
  return Array.from(new Set(tokens));
}

const TARGET_PIPELINE_IDS = (() => {
  const fromMultiEnv = parsePipelineIds(process.env.PLOOMES_TARGET_PIPELINE_IDS);
  if (fromMultiEnv.length) return fromMultiEnv;

  const fromLegacyEnv = parsePipelineIds(process.env.PLOOMES_TARGET_PIPELINE_ID);
  if (fromLegacyEnv.length) return fromLegacyEnv;

  return DEFAULT_PIPELINE_IDS;
})();
const CREATE_ACTIONS = new Set(['create', 'created', 'insert', 'inserted', 'new', 'added', 'add']);
const CREATE_ACTION_IDS = new Set([1]);

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseNumericId(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

function normalizeWebhookEvents(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.value)) return payload.value;
  if (payload && typeof payload === 'object') return [payload];
  return [];
}

function extractDealCandidate(event) {
  if (!event || typeof event !== 'object') return null;

  const action = normalizeToken(event.Action ?? event.action);
  const actionId = parseNumericId(event.ActionId ?? event.actionId);
  const entity = normalizeToken(event.Entity ?? event.entity);
  const oldData = event.Old ?? event.old;
  const newData = event.New ?? event.new ?? {};
  const dealId = parseNumericId(newData.Id ?? newData.id ?? event.Id ?? event.id);

  if (!dealId) return null;

  const isCreateAction = CREATE_ACTIONS.has(action) || (actionId !== null && CREATE_ACTION_IDS.has(actionId));
  const isInferredCreate = !isCreateAction && (!oldData || Object.keys(oldData).length === 0);
  const isDealEntity = entity.includes('deal') || entity.includes('negocio') || entity.includes('business');
  const isUnknownEntityButDealShaped = !entity
    && (newData.Title || newData.title || newData.ContactId || newData.contactId || newData.PipelineId || newData.pipelineId);

  if (!isCreateAction && !isInferredCreate) return null;
  if (!isDealEntity && !isUnknownEntityButDealShaped) return null;

  return {
    id: dealId,
    title: String(newData.Title ?? newData.title ?? '').trim(),
    contactId: parseNumericId(newData.ContactId ?? newData.contactId),
    amount: Number.isFinite(Number(newData.Amount ?? newData.amount)) ? Number(newData.Amount ?? newData.amount) : null,
    pipelineId: parseNumericId(newData.PipelineId ?? newData.pipelineId),
  };
}

async function ploomesGet(path) {
  if (!PLOOMES_USER_KEY) {
    throw new Error('PLOOMES_USER_KEY not configured');
  }

  const response = await fetch(`${PLOOMES_BASE_URL}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Key': PLOOMES_USER_KEY,
    },
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (_) {
    json = null;
  }

  if (!response.ok) {
    const reason = json?.value || json?.Message || json?.error || text || `HTTP ${response.status}`;
    throw new Error(`Ploomes API error: ${reason}`);
  }

  return json;
}

async function fetchDealSnapshot(dealId) {
  const params = new URLSearchParams({
    $top: '1',
    $select: 'Id,Title,ContactId,Amount,PipelineId',
    $expand: 'Contact($select=Id,Name,Register)',
    $filter: `Id eq ${dealId}`,
  });

  const payload = await ploomesGet(`/Deals?${params.toString()}`);
  const row = Array.isArray(payload?.value) ? payload.value[0] : null;
  if (!row) return null;

  return {
    id: parseNumericId(row.Id ?? row.id),
    title: String(row.Title ?? row.title ?? '').trim(),
    contactId: parseNumericId(row.ContactId ?? row.contactId),
    amount: Number.isFinite(Number(row.Amount ?? row.amount)) ? Number(row.Amount ?? row.amount) : null,
    pipelineId: parseNumericId(row.PipelineId ?? row.pipelineId),
    contact: row.Contact
      ? {
        id: parseNumericId(row.Contact.Id ?? row.Contact.id),
        name: String(row.Contact.Name ?? row.Contact.name ?? '').trim(),
        document: String(row.Contact.Register ?? row.Contact.register ?? '').trim(),
      }
      : null,
  };
}

async function fetchContactSnapshot(contactId) {
  const params = new URLSearchParams({
    $top: '1',
    $select: 'Id,Name,Register',
    $filter: `Id eq ${contactId}`,
  });

  const payload = await ploomesGet(`/Contacts?${params.toString()}`);
  const row = Array.isArray(payload?.value) ? payload.value[0] : null;
  if (!row) return null;

  return {
    id: parseNumericId(row.Id ?? row.id),
    name: String(row.Name ?? row.name ?? '').trim(),
    document: String(row.Register ?? row.register ?? '').trim(),
  };
}

async function resolveOwnerUser() {
  if (PLOOMES_WEBHOOK_OWNER_ID) {
    const byId = await User.findById(PLOOMES_WEBHOOK_OWNER_ID);
    if (byId) return byId;
  }

  if (PLOOMES_WEBHOOK_OWNER_EMAIL) {
    const safe = escapeRegex(PLOOMES_WEBHOOK_OWNER_EMAIL);
    const byEmail = await User.findOne({ email: new RegExp(`^${safe}$`, 'i') });
    if (byEmail) return byEmail;
  }

  const admin = await User.findOne({ role: 'admin' }).sort({ createdAt: 1 });
  if (admin) return admin;

  return await User.findOne().sort({ createdAt: 1 });
}

function shouldSkipByPipeline(deal) {
  if (!TARGET_PIPELINE_IDS.length) return false;
  const pipelineId = parseNumericId(deal?.pipelineId);
  if (!pipelineId) return false;
  return !TARGET_PIPELINE_IDS.includes(pipelineId);
}

function buildBusinessData({ owner, deal, contact }) {
  const title = String(deal?.title || '').trim() || `Negocio Ploomes #${deal.id}`;
  const resolvedContactId = parseNumericId(contact?.id ?? deal?.contactId);
  const resolvedClientName = String(contact?.name || '').trim();
  const resolvedDocument = String(contact?.document || '').trim();
  const amount = Number.isFinite(Number(deal?.amount)) ? Number(deal.amount) : undefined;

  return {
    owner: owner._id,
    team: getBusinessTeamFromUser(owner),
    title,
    client: resolvedClientName || title,
    ploomesClientId: resolvedContactId ?? undefined,
    ploomesClientName: resolvedClientName || undefined,
    ploomesClientDocument: resolvedDocument || undefined,
    ploomesDealId: deal.id,
    ploomesDealTitle: title,
    ploomesDealAmount: amount,
    ploomesDealContact: resolvedClientName || undefined,
  };
}

export function isPloomesWebhookAuthorized(req) {
  if (!PLOOMES_WEBHOOK_SECRET) return true;
  const provided = String(
    req.headers['x-ploomes-webhook-token']
    || req.headers['x-webhook-token']
    || req.query?.token
    || req.body?.token
    || ''
  ).trim();
  return Boolean(provided && provided === PLOOMES_WEBHOOK_SECRET);
}

export async function processPloomesWebhookPayload(payload) {
  const events = normalizeWebhookEvents(payload);
  const candidates = events
    .map(extractDealCandidate)
    .filter(Boolean);

  if (!candidates.length) {
    return {
      received: events.length,
      candidates: 0,
      created: 0,
      skipped: 0,
      failed: 0,
      errors: [],
    };
  }

  const owner = await resolveOwnerUser();
  if (!owner?._id) {
    throw new Error('No user available to own auto-created businesses.');
  }

  const uniqueById = new Map();
  for (const candidate of candidates) {
    if (!uniqueById.has(candidate.id)) {
      uniqueById.set(candidate.id, candidate);
    }
  }
  const dealCandidates = Array.from(uniqueById.values());

  let created = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];

  for (const candidate of dealCandidates) {
    try {
      const existing = await Business.findOne({ ploomesDealId: candidate.id }).select('_id');
      if (existing) {
        skipped += 1;
        continue;
      }

      let deal = null;
      try {
        deal = await fetchDealSnapshot(candidate.id);
      } catch (error) {
        logger.warn('Failed to fetch deal details from Ploomes. Falling back to webhook payload.', {
          dealId: candidate.id,
          error: error.message,
        });
      }

      const resolvedDeal = {
        id: candidate.id,
        title: String(deal?.title || candidate.title || '').trim(),
        contactId: parseNumericId(deal?.contactId ?? candidate.contactId),
        amount: Number.isFinite(Number(deal?.amount ?? candidate.amount))
          ? Number(deal?.amount ?? candidate.amount)
          : null,
        pipelineId: parseNumericId(deal?.pipelineId ?? candidate.pipelineId),
      };

      if (shouldSkipByPipeline(resolvedDeal)) {
        skipped += 1;
        continue;
      }

      let contact = deal?.contact || null;
      if (!contact && resolvedDeal.contactId) {
        try {
          contact = await fetchContactSnapshot(resolvedDeal.contactId);
        } catch (error) {
          logger.warn('Failed to fetch contact details from Ploomes for deal webhook.', {
            dealId: candidate.id,
            contactId: resolvedDeal.contactId,
            error: error.message,
          });
        }
      }

      const businessData = buildBusinessData({
        owner,
        deal: resolvedDeal,
        contact,
      });

      const business = new Business(businessData);
      await business.save();
      created += 1;

      logger.info('Auto-created business from Ploomes webhook', {
        businessId: business._id,
        ownerId: owner._id,
        ploomesDealId: candidate.id,
      });
    } catch (error) {
      failed += 1;
      errors.push({
        dealId: candidate.id,
        error: error.message,
      });
      logger.error('Failed to auto-create business from Ploomes webhook', {
        dealId: candidate.id,
        error: error.message,
      });
    }
  }

  return {
    received: events.length,
    candidates: dealCandidates.length,
    created,
    skipped,
    failed,
    errors,
  };
}
