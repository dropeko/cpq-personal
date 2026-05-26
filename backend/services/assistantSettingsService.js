import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');
const settingsPath = path.join(dataDir, 'assistant-settings.json');

const DEFAULT_MD_ITEMS = [
  { key: 'prazo_pagamento', label: 'Prazo de pagamento', group: '' },
  { key: 'duracao_contrato', label: 'Duracao do contrato', group: '' },
  { key: 'clausula_reajuste_multa_12m', label: 'Clausula reajuste/multa > 12m', group: '' },
  { key: 'clausula_multa', label: 'Clausula de multa', group: '' },
  { key: 'adicional_periculosidade_insalubridade', label: 'Adicional periculosidade/insalubridade', group: '' },
  { key: 'processo_integracao_documentos', label: 'Processo de integracao/documentos', group: '' },
  { key: 'necessidade_epi_extra', label: 'Necessidade de EPI extra', group: '' },
  { key: 'local_prestacao_servico', label: 'Local de prestacao de servico', group: '' },
  { key: 'mobilizacao_canteiro_obras', label: 'Mobilizacao de canteiro/obras', group: '' },
  { key: 'programa_saude_especifico', label: 'Programa de saude especifico', group: '' },
  { key: 'data_visita_obrigatoria', label: 'Data visita obrigatoria', group: 'datas_relevantes' },
  { key: 'data_entrega_proposta', label: 'Data entrega proposta', group: 'datas_relevantes' },
  { key: 'prazo_mobilizacao', label: 'Prazo mobilizacao', group: 'datas_relevantes' },
  { key: 'condicoes_subcontratacao', label: 'Condicoes de subcontratacao', group: '' },
  { key: 'qualificacoes_necessarias', label: 'Qualificacoes necessarias', group: '' },
  { key: 'moeda_cotada', label: 'Moeda cotada', group: '' },
  { key: 'horario_trabalho', label: 'Horario de trabalho', group: '' },
  { key: 'responsabilidade_reparo_manutencao', label: 'Responsabilidade de reparo/manutencao', group: '' },
];

const DEFAULT_SETTINGS = {
  schemaVersion: 'assistant-settings-v1',
  md: {
    briefingKey: 'briefing',
    statusValues: ['ok', 'x'],
    responseField: 'resposta',
    statusField: 'status',
    items: DEFAULT_MD_ITEMS,
  },
};

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function readJsonSafe(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function toSafeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeMdItems(inputItems = []) {
  if (!Array.isArray(inputItems)) return [...DEFAULT_MD_ITEMS];

  const normalized = [];
  const seen = new Set();
  inputItems.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const key = toSafeSlug(item.key);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const label = String(item.label || '').trim() || key;
    const group = toSafeSlug(item.group);
    normalized.push({
      key,
      label,
      group: group || '',
    });
  });

  return normalized.length ? normalized : [...DEFAULT_MD_ITEMS];
}

function normalizePayload(payload = {}) {
  const source = payload && typeof payload === 'object' && !Array.isArray(payload)
    ? payload
    : {};
  const mdRaw = source.md && typeof source.md === 'object' && !Array.isArray(source.md)
    ? source.md
    : {};
  const statusValuesRaw = Array.isArray(mdRaw.statusValues) ? mdRaw.statusValues : ['ok', 'x'];
  const statusValues = statusValuesRaw
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 5);

  return {
    schemaVersion: String(source.schemaVersion || DEFAULT_SETTINGS.schemaVersion).trim() || DEFAULT_SETTINGS.schemaVersion,
    md: {
      briefingKey: toSafeSlug(mdRaw.briefingKey) || DEFAULT_SETTINGS.md.briefingKey,
      responseField: toSafeSlug(mdRaw.responseField) || DEFAULT_SETTINGS.md.responseField,
      statusField: toSafeSlug(mdRaw.statusField) || DEFAULT_SETTINGS.md.statusField,
      statusValues: statusValues.length ? statusValues : [...DEFAULT_SETTINGS.md.statusValues],
      items: normalizeMdItems(mdRaw.items),
    },
  };
}

function readSettingsFile() {
  ensureDataDir();
  if (!fs.existsSync(settingsPath)) {
    writeSettingsFile(DEFAULT_SETTINGS);
  }
  const fromDisk = readJsonSafe(settingsPath);
  return normalizePayload(fromDisk);
}

function writeSettingsFile(payload = {}) {
  ensureDataDir();
  const normalized = normalizePayload(payload);
  fs.writeFileSync(settingsPath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
  return normalized;
}

export function readAssistantSettings() {
  return readSettingsFile();
}

export function writeAssistantSettings(payload = {}) {
  return writeSettingsFile(payload);
}

