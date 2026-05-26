import logger from '../utils/logger.js';

const SERPAPI_URL = 'https://serpapi.com/search.json';
const DEFAULT_CURRENCY = 'BRL';
const DEFAULT_LOCALE = 'pt';
const DEFAULT_COUNTRY = 'br';

function resolveApiKey(req) {
  return (
    req.headers['serpapi-key'] ||
    req.headers['serpapi_key'] ||
    process.env.SERPAPI_KEY
  );
}

function ensureConfigured(req, res) {
  const key = resolveApiKey(req);
  if (!key) {
    res.status(500).json({ error: 'SerpAPI key not configured. Defina SERPAPI_KEY no .env.' });
    return false;
  }
  return true;
}

function normalizeDate(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

function toIsoDate(date) {
  return new Date(date).toISOString().split('T')[0];
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function resolveDates(checkInRaw, checkOutRaw, nightsRaw) {
  const checkIn = normalizeDate(checkInRaw);
  const checkOut = normalizeDate(checkOutRaw);
  const nights = Math.max(1, Number(nightsRaw) || 1);

  if (checkIn && checkOut) {
    if (new Date(checkOut) <= new Date(checkIn)) {
      return {
        checkIn,
        checkOut: toIsoDate(addDays(checkIn, 1)),
      };
    }
    return { checkIn, checkOut };
  }

  if (checkIn && !checkOut) {
    return {
      checkIn,
      checkOut: toIsoDate(addDays(checkIn, nights)),
    };
  }

  const base = addDays(new Date(), 1);
  const defaultCheckIn = toIsoDate(base);
  const defaultCheckOut = toIsoDate(addDays(base, nights));
  return { checkIn: defaultCheckIn, checkOut: defaultCheckOut };
}

function extractPrice(property) {
  const candidates = [
    property?.rate_per_night?.extracted,
    property?.rate_per_night?.lowest,
    property?.rate_per_night?.value,
    property?.total_rate?.extracted,
    property?.total_rate?.value,
    property?.price?.extracted,
    property?.price?.value,
    property?.price,
  ];
  const direct = extractNumberFromCandidates(candidates);
  if (direct) return direct;

  const prices = Array.isArray(property?.prices) ? property.prices : [];
  return extractFromPriceEntries(prices, [
    'rate_per_night',
    'total_rate',
    'price',
  ]);
}

function parsePriceValue(value) {
  if (value === null || value === undefined) return null;
  const numValue = Number(value);
  if (Number.isFinite(numValue) && numValue > 0) return numValue;
  if (typeof value !== 'string') return null;
  const digits = value.replace(/[^\d.,]/g, '');
  if (!digits) return null;
  const lastComma = digits.lastIndexOf(',');
  const lastDot = digits.lastIndexOf('.');
  let cleaned = digits;
  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    cleaned = cleaned.replace(',', '.');
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function extractNumberFromCandidates(candidates = []) {
  for (const value of candidates) {
    const parsed = parsePriceValue(value);
    if (parsed) return parsed;
  }
  return null;
}

function extractFromPriceEntries(entries = [], keys = []) {
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const nested = [];
    keys.forEach((key) => {
      const bucket = entry?.[key];
      if (bucket && typeof bucket === 'object') {
        nested.push(bucket.extracted, bucket.lowest, bucket.value, bucket.amount);
      } else {
        nested.push(bucket);
      }
    });
    const parsed = extractNumberFromCandidates(nested);
    if (parsed) return parsed;
  }
  return null;
}

function extractNightly(property) {
  const candidates = [
    property?.rate_per_night?.extracted,
    property?.rate_per_night?.lowest,
    property?.rate_per_night?.value,
    property?.price_per_night,
    property?.nightly_rate,
  ];
  const direct = extractNumberFromCandidates(candidates);
  if (direct) return direct;
  const prices = Array.isArray(property?.prices) ? property.prices : [];
  return extractFromPriceEntries(prices, ['rate_per_night', 'price_per_night', 'nightly_rate']);
}

function extractTotal(property) {
  const candidates = [
    property?.total_rate?.extracted,
    property?.total_rate?.value,
    property?.total_rate?.amount,
    property?.total_price,
  ];
  const direct = extractNumberFromCandidates(candidates);
  if (direct) return direct;
  const prices = Array.isArray(property?.prices) ? property.prices : [];
  return extractFromPriceEntries(prices, ['total_rate', 'total_price']);
}

function normalizeAmenities(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
  if (typeof raw === 'string') return [raw];
  return [];
}

function normalizeHotels(payload) {
  const lists = [
    payload?.properties,
    payload?.hotels,
    payload?.hotel_results,
    payload?.properties_results,
    payload?.places_results,
  ];
  const list = lists.find((entry) => Array.isArray(entry)) || [];
  return list.map((property) => ({
    nome: property?.name || property?.title || property?.hotel_name || 'Hotel',
    diaria: extractNightly(property),
    total: extractTotal(property),
    preco: extractPrice(property),
    avaliacao: property?.overall_rating ?? property?.rating ?? property?.rating_score ?? null,
    amenidades: normalizeAmenities(property?.amenities || property?.hotel_amenities),
    link: property?.link || property?.booking_link || property?.serpapi_link || property?.url || '',
  }));
}

export async function searchHotels(req, res) {
  if (!ensureConfigured(req, res)) return;
  const destination = String(req.query.destination || req.query.q || '').trim();
  if (!destination) {
    return res.status(400).json({ error: 'Destino obrigatorio para pesquisar hoteis.' });
  }

  const apiKey = resolveApiKey(req);
  const adults = Math.max(1, Number(req.query.adults) || 1);
  const nights = Number(req.query.nights) || 1;
  const { checkIn, checkOut } = resolveDates(req.query.checkIn, req.query.checkOut, nights);
  const currency = String(req.query.currency || DEFAULT_CURRENCY).trim();
  const locale = String(req.query.locale || DEFAULT_LOCALE).trim();
  const country = String(req.query.country || DEFAULT_COUNTRY).trim();
  const max = Math.max(1, Math.min(Number(req.query.max) || 12, 50));

  const params = new URLSearchParams({
    engine: 'google_hotels',
    q: destination,
    check_in_date: checkIn,
    check_out_date: checkOut,
    adults: String(adults),
    currency,
    hl: locale,
    gl: country,
    api_key: apiKey,
  });

  const url = `${SERPAPI_URL}?${params.toString()}`;

  try {
    const response = await fetch(url, { method: 'GET' });
    const json = await response.json().catch(() => null);

    if (!response.ok) {
      const message = json?.error || json?.message || `Erro ao consultar SerpAPI (${response.status}).`;
      logger.warn('[serpapi] erro na API', { status: response.status, message });
      return res.status(response.status).json({ error: message });
    }

    if (json?.error) {
      return res.status(502).json({ error: json.error });
    }

    const hotels = normalizeHotels(json).slice(0, max);
    const dailyValues = hotels
      .map((hotel) => Number(hotel.diaria))
      .filter((value) => Number.isFinite(value) && value > 0);
    const priceValues = dailyValues.length
      ? dailyValues
      : hotels
        .map((hotel) => Number(hotel.preco))
        .filter((value) => Number.isFinite(value) && value > 0);
    const avgDaily = dailyValues.length
      ? dailyValues.reduce((sum, value) => sum + value, 0) / dailyValues.length
      : null;
    const avgPrice = priceValues.length
      ? priceValues.reduce((sum, value) => sum + value, 0) / priceValues.length
      : null;
    return res.json({
      query: { destination, checkIn, checkOut, adults },
      total: hotels.length,
      avgDaily,
      avgPrice,
      data: hotels,
      source: 'serpapi',
    });
  } catch (error) {
    logger.error('[serpapi] falha ao chamar API', { error: error.message });
    return res.status(502).json({ error: 'Falha ao contactar SerpAPI' });
  }
}

export default {
  searchHotels,
};
