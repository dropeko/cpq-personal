import logger from '../utils/logger.js';

const PLOOMES_BASE_URL = process.env.PLOOMES_BASE_URL || 'https://api2-s13-public.ploomes.com';
const PLOOMES_USER_KEY = process.env.PLOOMES_USER_KEY;
// Contacts podem retornar ate 300; Deals serao paginados manualmente para obter tudo.
const DEFAULT_TOP = 300;
const MAX_CONTACTS_TOTAL = 10000; // guarda-chuva para evitar loops infinitos
const MAX_DEALS_TOTAL = 10000;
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

function resolveUserKey(req) {
  return (
    req.headers['user-key'] ||
    req.headers.userkey ||
    PLOOMES_USER_KEY
  );
}

function ensureConfigured(req, res) {
  const key = resolveUserKey(req);
  if (!key) {
    res.status(500).json({ error: 'Ploomes user key not configured. Defina PLOOMES_USER_KEY no .env ou envie no header User-Key.' });
    return false;
  }
  return true;
}

function resolveNextLink(json) {
  const raw = json?.['@odata.nextLink'] || json?.['odata.nextLink'];
  if (!raw || typeof raw !== 'string') return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${PLOOMES_BASE_URL}${raw}`;
  return `${PLOOMES_BASE_URL}/${raw}`;
}

async function forwardRequest(req, res, path) {
  const url = `${PLOOMES_BASE_URL}${path}`;
  try {
    const key = resolveUserKey(req);
    const headers = {
      Accept: 'application/json',
      // Apenas os headers essenciais; Ploomes exige User-Key.
      'User-Key': key,
    };

    const response = await fetch(url, { headers, method: 'GET' });
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (parseErr) {
      logger.warn('[ploomes] resposta nao JSON', { status: response.status, text });
    }

    if (!response.ok) {
      const reason = json?.value || json?.Message || json?.error || text || 'Erro na API Ploomes';
      logger.warn('[ploomes] erro na API', { status: response.status, url, body: json || text });
      return res.status(response.status).json({ error: reason, status: response.status, upstream: url });
    }
    return res.json(json?.value ?? json ?? []);
  } catch (error) {
    logger.error('[ploomes] falha ao chamar API', { error: error.message });
    return res.status(502).json({ error: 'Falha ao contactar Ploomes' });
  }
}

export async function getContacts(req, res) {
  if (!ensureConfigured(req, res)) return;
  const key = resolveUserKey(req);
  const all = String(req.query.all || '').toLowerCase() === 'true';
  const top = Math.min(Math.max(Number(req.query.top) || DEFAULT_TOP, 1), 300);
  const search = req.query.search ? String(req.query.search) : '';

  const params = new URLSearchParams({
    $select: 'Id,Name',
    $orderby: 'Name asc',
  });

  // Filtra apenas empresas (TypeId eq 1)
  params.set('$filter', 'TypeId eq 1');

  if (search) {
    const safe = search.replace(/'/g, "''");
    const searchFilter = `contains(Name,'${safe}')`;
    const existing = params.get('$filter');
    params.set('$filter', `${existing} and ${searchFilter}`);
  }

  // Se all=true, pagina até a API não retornar mais resultados ou atingir o limite de segurança.
  if (all) {
    const aggregated = [];
    const pageSize = 300;
    let skip = 0;
    let nextUrl = '';
    while (aggregated.length < MAX_CONTACTS_TOTAL) {
      params.set('$top', String(pageSize));
      if (skip) {
        params.set('$skip', String(skip));
      } else {
        params.delete('$skip');
      }
      const url = nextUrl || `${PLOOMES_BASE_URL}/Contacts?${params.toString()}`;
      const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Key': key } });
      const json = await response.json();
      if (!response.ok) {
        const reason = json?.value || json?.Message || json?.error || 'Erro na API Ploomes';
        return res.status(response.status).json({ error: reason, status: response.status, upstream: url });
      }
      const page = Array.isArray(json?.value) ? json.value : [];
      aggregated.push(...page);
      const nextLink = resolveNextLink(json);
      if (nextLink) {
        nextUrl = nextLink;
        continue;
      }
      if (page.length < pageSize) break;
      skip += pageSize;
      nextUrl = '';
    }
    return res.json(aggregated);
  }

  params.set('$top', String(top));
  return forwardRequest(req, res, `/Contacts?${params.toString()}`);
}

export async function getDeals(req, res) {
  if (!ensureConfigured(req, res)) return;
  const key = resolveUserKey(req);
  const all = String(req.query.all || '').toLowerCase() === 'true';
  const top = Math.min(Math.max(Number(req.query.top) || DEFAULT_TOP, 1), DEFAULT_TOP);
  const search = req.query.search ? String(req.query.search) : '';
  const idFilter = req.query.id ? Number(req.query.id) : null;

  const params = new URLSearchParams({
    $orderby: 'CreateDate desc',
  });

  // Expande Stage e Status para obter nomes diretamente.
  const expand = ['Stage($select=Id,Name)', 'Status($select=Id,Name)'];
  if (Number.isFinite(idFilter)) {
    expand.push('OtherProperties($select=FieldId,FieldKey,StringValue,BigStringValue,IntegerValue,DecimalValue,DateTimeValue,BoolValue,ObjectValueId,ObjectValueName)');
  }
  params.set('$expand', expand.join(','));
  const selectFields = ['Id', 'Title', 'ContactId', 'StageId', 'StatusId'];
  if (Number.isFinite(idFilter)) {
    selectFields.push('OtherProperties');
  }
  params.set('$select', selectFields.join(','));

  const filters = [];
  if (search) {
    const safe = search.replace(/'/g, "''");
    filters.push(`contains(Title,'${safe}')`);
  }

  // Restricao para os funis configurados
  if (TARGET_PIPELINE_IDS.length === 1) {
    filters.push(`PipelineId eq ${TARGET_PIPELINE_IDS[0]}`);
  } else if (TARGET_PIPELINE_IDS.length > 1) {
    filters.push(`(${TARGET_PIPELINE_IDS.map((pipelineId) => `PipelineId eq ${pipelineId}`).join(' or ')})`);
  }

  if (Number.isFinite(idFilter)) {
    filters.push(`Id eq ${idFilter}`);
  }

  if (filters.length) {
    params.set('$filter', filters.join(' and '));
  }

  if (all) {
    const aggregated = [];
    const pageSize = 300;
    let skip = 0;
    let nextUrl = '';
    while (aggregated.length < MAX_DEALS_TOTAL) {
      params.set('$top', String(pageSize));
      if (skip) {
        params.set('$skip', String(skip));
      } else {
        params.delete('$skip');
      }
      const url = nextUrl || `${PLOOMES_BASE_URL}/Deals?${params.toString()}`;
      const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Key': key } });
      const json = await response.json();
      if (!response.ok) {
        const reason = json?.value || json?.Message || json?.error || 'Erro na API Ploomes';
        return res.status(response.status).json({ error: reason, status: response.status, upstream: url });
      }
      const page = Array.isArray(json?.value) ? json.value : [];
      aggregated.push(...page);
      const nextLink = resolveNextLink(json);
      if (nextLink) {
        nextUrl = nextLink;
        continue;
      }
      if (page.length < pageSize) break;
      skip += pageSize;
      nextUrl = '';
    }
    return res.json(aggregated);
  }

  params.set('$top', String(top));
  return forwardRequest(req, res, `/Deals?${params.toString()}`);
}
export default {
  getContacts,
  getDeals,
};

