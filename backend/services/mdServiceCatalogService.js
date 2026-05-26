import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');
const catalogPath = path.join(dataDir, 'md-service-catalog.json');

let cachedCatalog = null;
let cachedMtimeMs = 0;

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function getMtimeMs(filePath) {
  try {
    return fs.statSync(filePath).mtimeMs || 0;
  } catch (_) {
    return 0;
  }
}

function normalizeServiceEntry(entry = {}, index = 0) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error(`Servico invalido no indice ${index}.`);
  }

  const code = String(entry.code || '').trim();
  const name = String(entry.name || '').trim();
  const segmentCategory = String(entry.segmentCategory || 'Outros').trim() || 'Outros';
  if (!code) throw new Error(`Servico sem code no indice ${index}.`);
  if (!name) throw new Error(`Servico sem name no indice ${index}.`);

  const normalizeList = (value) => (Array.isArray(value) ? value : [])
    .map((item) => String(item || '').trim())
    .filter(Boolean);

  return {
    code,
    name,
    segmentCategory,
    aliases: normalizeList(entry.aliases),
    keywords: normalizeList(entry.keywords),
    description: String(entry.description || '').trim(),
    socialCharges: String(entry.socialCharges || entry.socialChargesNotes || '').trim(),
    laborNotes: String(entry.laborNotes || '').trim(),
    logisticsNotes: String(entry.logisticsNotes || '').trim(),
    otherCostNotes: String(entry.otherCostNotes || '').trim(),
    notes: String(entry.notes || '').trim(),
  };
}

function normalizeCatalog(raw = {}) {
  const servicesRaw = Array.isArray(raw?.services) ? raw.services : [];
  return {
    version: Number(raw?.version || 1) || 1,
    services: servicesRaw.map((entry, index) => normalizeServiceEntry(entry, index)),
  };
}

export function readMdServiceCatalog() {
  return normalizeCatalog(readJsonFile(catalogPath));
}

export function readMdServiceCatalogCached() {
  const nextMtimeMs = getMtimeMs(catalogPath);
  if (cachedCatalog && cachedMtimeMs === nextMtimeMs) {
    return cachedCatalog;
  }

  cachedCatalog = readMdServiceCatalog();
  cachedMtimeMs = nextMtimeMs;
  return cachedCatalog;
}

export function formatMdServiceCatalogForPrompt(catalog = {}) {
  const services = Array.isArray(catalog?.services) ? catalog.services : [];
  if (!services.length) return '';

  return services.map((service) => {
    const parts = [
      `- ${service.code} | ${service.name} | categoria sugerida: ${service.segmentCategory}`,
    ];

    if (service.aliases.length) {
      parts.push(`aliases: ${service.aliases.join(', ')}`);
    }
    if (service.keywords.length) {
      parts.push(`keywords: ${service.keywords.join(', ')}`);
    }
    if (service.description) {
      parts.push(`descricao: ${service.description}`);
    }
    if (service.socialCharges) {
      parts.push(`encargos sociais: ${service.socialCharges}`);
    }
    if (service.laborNotes) {
      parts.push(`mao de obra: ${service.laborNotes}`);
    }
    if (service.logisticsNotes) {
      parts.push(`logistica: ${service.logisticsNotes}`);
    }
    if (service.otherCostNotes) {
      parts.push(`outros custos: ${service.otherCostNotes}`);
    }
    if (service.notes) {
      parts.push(`observacoes: ${service.notes}`);
    }

    return parts.join(' | ');
  }).join('\n');
}

export const mdServiceCatalogPath = catalogPath;
