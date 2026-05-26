const WEBHOOK_URL = 'https://isqbrasil.app.n8n.cloud/webhook/logisticacpq';

function normalizeQuery(query = {}) {
  return {
    origemCidade: (query.origemCidade || '').trim(),
    destinoCidade: (query.destinoCidade || '').trim(),
    dataIda: (query.dataIda || '').trim(),
    dataVolta: (query.dataVolta || '').trim(),
    origemAeroporto: (query.origemAeroporto || '').trim(),
    destinoAeroporto: (query.destinoAeroporto || '').trim(),
  };
}

async function readResponseText(response) {
  const buffer = await response.arrayBuffer();
  return new TextDecoder('utf-8').decode(buffer || new ArrayBuffer(0));
}

async function sendLogisticsWebhook(query) {
  const payload = { query: normalizeQuery(query) };
  const params = new URLSearchParams();
  Object.entries(payload.query).forEach(([key, value]) => {
    params.set(key, value);
  });
  const url = `${WEBHOOK_URL}?${params.toString()}`;
  const response = await fetch(url, {
    method: 'GET',
  });
  const text = await readResponseText(response);
  if (!response.ok) {
    const message = text || `Erro HTTP ${response.status}`;
    throw new Error(message);
  }
  const trimmed = (text || '').trim();
  if (!trimmed) return 'Resposta vazia.';
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

export const logisticsWebhookService = {
  sendLogisticsWebhook,
};
