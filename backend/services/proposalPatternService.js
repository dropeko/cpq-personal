import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');
const proposalPatternsDir = path.join(dataDir, 'proposal-patterns');
const manifestPath = path.join(proposalPatternsDir, 'manifest.json');
const legacyPatternsPath = path.resolve(__dirname, '../../frontend/public/data/PADRAO_PROPOSTAS.json');

function ensurePatternsDir() {
  if (!fs.existsSync(proposalPatternsDir)) {
    fs.mkdirSync(proposalPatternsDir, { recursive: true });
  }
}

function readJsonFile(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Arquivo nao encontrado: ${label}`);
  }
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`JSON invalido em ${label}: ${error.message}`);
  }
}

function toPatternFilename(id) {
  const safeId = String(id || '').trim();
  if (!safeId) {
    throw new Error('Cada padrao deve ter um "id" valido.');
  }
  const sanitized = safeId.replace(/[\\/:*?"<>|]+/g, '-');
  return `${sanitized}.json`;
}

function normalizePattern(patternRaw, index) {
  if (!patternRaw || typeof patternRaw !== 'object' || Array.isArray(patternRaw)) {
    throw new Error(`Padrao invalido no indice ${index}.`);
  }
  const pattern = JSON.parse(JSON.stringify(patternRaw));
  const id = String(pattern.id || '').trim();
  const nome = String(pattern.nome || '').trim();
  if (!id) throw new Error(`Padrao sem "id" no indice ${index}.`);
  if (!nome) throw new Error(`Padrao sem "nome" no indice ${index}.`);
  pattern.id = id;
  pattern.nome = nome;
  return pattern;
}

export function normalizeProposalPatternsPayload(payload = {}) {
  const schemaVersion = String(payload.schemaVersion || '').trim();
  if (!schemaVersion) {
    throw new Error('schemaVersion e obrigatorio.');
  }

  const outputTemplate = payload.outputTemplate;
  if (!outputTemplate || typeof outputTemplate !== 'object' || Array.isArray(outputTemplate)) {
    throw new Error('outputTemplate deve ser um objeto.');
  }

  if (!Array.isArray(payload.patterns)) {
    throw new Error('patterns deve ser uma lista.');
  }

  const seenIds = new Set();
  const patterns = payload.patterns.map((item, index) => {
    const pattern = normalizePattern(item, index);
    const key = pattern.id.toLowerCase();
    if (seenIds.has(key)) {
      throw new Error(`ID de padrao duplicado: "${pattern.id}".`);
    }
    seenIds.add(key);
    return pattern;
  });

  return {
    schemaVersion,
    outputTemplate: JSON.parse(JSON.stringify(outputTemplate)),
    patterns,
  };
}

function readManifestSafe() {
  if (!fs.existsSync(manifestPath)) return null;
  return readJsonFile(manifestPath, 'manifest.json');
}

function readPatternsFromDirectory() {
  ensurePatternsDir();
  const manifest = readManifestSafe();
  if (!manifest) return null;

  const entries = fs.readdirSync(proposalPatternsDir, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => name.toLowerCase().endsWith('.json') && name !== 'manifest.json')
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const skippedFiles = [];
  const patterns = [];
  files.forEach((fileName, index) => {
    try {
      const filePath = path.join(proposalPatternsDir, fileName);
      const payload = readJsonFile(filePath, fileName);
      patterns.push(normalizePattern(payload, index));
    } catch (error) {
      skippedFiles.push({ fileName, reason: error.message });
    }
  });

  if (skippedFiles.length) {
    logger.warn('Ignoring invalid proposal pattern files while loading patterns.', {
      skippedFiles,
    });
  }

  if (files.length > 0 && patterns.length === 0) {
    throw new Error('Nenhum padrao de proposta valido encontrado no diretorio.');
  }

  return normalizeProposalPatternsPayload({
    schemaVersion: manifest.schemaVersion,
    outputTemplate: manifest.outputTemplate,
    patterns,
  });
}

export function readProposalPatternsFiles() {
  const fromDirectory = readPatternsFromDirectory();
  if (fromDirectory) return fromDirectory;

  if (fs.existsSync(legacyPatternsPath)) {
    const legacy = readJsonFile(legacyPatternsPath, 'PADRAO_PROPOSTAS.json');
    return normalizeProposalPatternsPayload(legacy);
  }

  throw new Error('Nenhum arquivo de padrao de proposta foi encontrado.');
}

export function writeProposalPatternsFiles(payload) {
  const normalized = normalizeProposalPatternsPayload(payload);
  ensurePatternsDir();

  const manifest = {
    schemaVersion: normalized.schemaVersion,
    outputTemplate: normalized.outputTemplate,
  };

  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  const nextPatternFiles = new Set();
  normalized.patterns.forEach((pattern) => {
    const filename = toPatternFilename(pattern.id);
    if (nextPatternFiles.has(filename)) {
      throw new Error(`IDs de padrao geram o mesmo nome de arquivo: "${filename}".`);
    }
    nextPatternFiles.add(filename);
    const filePath = path.join(proposalPatternsDir, filename);
    fs.writeFileSync(filePath, `${JSON.stringify(pattern, null, 2)}\n`, 'utf8');
  });

  const currentEntries = fs.readdirSync(proposalPatternsDir, { withFileTypes: true });
  currentEntries.forEach((entry) => {
    if (!entry.isFile()) return;
    const name = entry.name;
    if (!name.toLowerCase().endsWith('.json')) return;
    if (name === 'manifest.json') return;
    if (nextPatternFiles.has(name)) return;
    fs.unlinkSync(path.join(proposalPatternsDir, name));
  });

  return normalized;
}
