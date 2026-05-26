import { SalaryVersion, OtherCostVersion, KitVersion } from '../models/dataModel.js';
import Document from '../models/documentModel.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  buildActiveCatalogKeys,
  normalizeCatalogPayload,
  persistCatalogVersions,
  readCatalogFilesCached,
  writeCatalogFiles,
} from '../services/catalogService.js';
import {
  readProposalPatternsFiles,
  writeProposalPatternsFiles,
} from '../services/proposalPatternService.js';
import {
  readAssistantSettings,
  writeAssistantSettings,
} from '../services/assistantSettingsService.js';
import { buildHistogramAiExportPayload } from '../services/histogramAiExportService.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const COVER_ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
const RESUMEE_ALLOWED_EXTENSIONS = new Set(['.png']);
const PROPOSAL_DOCUMENT_ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf']);
const PROPOSAL_DOCUMENT_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const PROPOSAL_DOCUMENT_CATEGORIES = Object.freeze({
  curriculos: Object.freeze({ key: 'curriculos', label: 'Curriculos' }),
  atestados: Object.freeze({ key: 'atestados', label: 'Atestados de capacidade tecnica' }),
  declaracoes: Object.freeze({ key: 'declaracoes', label: 'Declaracoes' }),
});

function resolveCoverAssetsDir() {
  const fixedDir = path.resolve(__dirname, '../../frontend/public/assets/capas');
  if (!fs.existsSync(fixedDir)) return null;
  if (!fs.statSync(fixedDir).isDirectory()) return null;
  return fixedDir;
}

function resolveResumeeAssetsDir() {
  const fixedDir = path.resolve(__dirname, '../data/resumees');
  if (!fs.existsSync(fixedDir)) return null;
  if (!fs.statSync(fixedDir).isDirectory()) return null;
  return fixedDir;
}

function resolveProposalDocumentsRootDir(createIfMissing = false) {
  const fixedDir = path.resolve(__dirname, '../data/proposal-documents');
  if (!fs.existsSync(fixedDir)) {
    if (!createIfMissing) return null;
    fs.mkdirSync(fixedDir, { recursive: true });
  }
  if (!fs.statSync(fixedDir).isDirectory()) return null;
  return fixedDir;
}

function normalizeProposalDocumentCategory(value) {
  const key = String(value || '').trim().toLowerCase();
  return PROPOSAL_DOCUMENT_CATEGORIES[key] || null;
}

function resolveProposalDocumentCategoryDir(categoryKey, createIfMissing = false) {
  const category = normalizeProposalDocumentCategory(categoryKey);
  if (!category) return null;
  const rootDir = resolveProposalDocumentsRootDir(createIfMissing);
  if (!rootDir) return null;
  const categoryDir = path.join(rootDir, category.key);
  if (!fs.existsSync(categoryDir)) {
    if (!createIfMissing) return null;
    fs.mkdirSync(categoryDir, { recursive: true });
  }
  if (!fs.statSync(categoryDir).isDirectory()) return null;
  return categoryDir;
}

function normalizeAssetLabel(value, fallback) {
  const raw = String(value || '').trim().replace(/\.[^.]+$/, '');
  if (!raw) return fallback;
  return raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || fallback;
}

function sanitizeUploadFilename(value) {
  const base = path.basename(String(value || '').trim());
  return base.replace(/[<>:"/\\|?*\x00-\x1F]+/g, '-').replace(/\s+/g, ' ').trim();
}

function getProposalDocumentKind(filename) {
  const extension = path.extname(String(filename || '')).toLowerCase();
  if (PROPOSAL_DOCUMENT_IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (extension === '.pdf') return 'pdf';
  return 'file';
}

function buildProposalDocumentEntry(categoryKey, filename, { source = 'managed' } = {}) {
  const category = normalizeProposalDocumentCategory(categoryKey);
  if (!category || !filename) return null;
  const encodedCategory = encodeURIComponent(category.key);
  const encodedFile = encodeURIComponent(filename).replace(/%2F/gi, '/');
  return {
    id: filename,
    name: normalizeAssetLabel(filename, category.label),
    filename,
    category: category.key,
    categoryLabel: category.label,
    kind: getProposalDocumentKind(filename),
    url: `/data/proposal-documents/${encodedCategory}/${encodedFile}`,
    source,
    deletable: source === 'managed',
  };
}

async function readProposalDocumentsForCategory(categoryKey) {
  const category = normalizeProposalDocumentCategory(categoryKey);
  if (!category) return [];

  const merged = new Map();
  const candidates = [];
  const categoryDir = resolveProposalDocumentCategoryDir(category.key, true);
  if (categoryDir) candidates.push({ dir: categoryDir, source: 'managed' });

  if (category.key === 'curriculos') {
    const legacyDir = resolveResumeeAssetsDir();
    if (legacyDir) candidates.push({ dir: legacyDir, source: 'legacy' });
  }

  for (const candidate of candidates) {
    const entries = await fs.promises.readdir(candidate.dir, { withFileTypes: true });
    entries
      .filter((entry) => entry.isFile())
      .forEach((entry) => {
        const filename = entry.name;
        const extension = path.extname(filename).toLowerCase();
        if (!PROPOSAL_DOCUMENT_ALLOWED_EXTENSIONS.has(extension)) return;
        const key = filename.toLowerCase();
        if (merged.has(key)) return;
        const payload = buildProposalDocumentEntry(category.key, filename, { source: candidate.source });
        if (payload) merged.set(key, payload);
      });
  }

  return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

async function buildProposalDocumentsPayload() {
  const categories = [];
  for (const category of Object.values(PROPOSAL_DOCUMENT_CATEGORIES)) {
    const documents = await readProposalDocumentsForCategory(category.key);
    categories.push({
      key: category.key,
      label: category.label,
      documents,
    });
  }
  return { categories };
}

function findProposalDocumentAbsolutePath(categoryKey, filename) {
  const category = normalizeProposalDocumentCategory(categoryKey);
  if (!category) return null;

  const safeFilename = path.basename(String(filename || '').trim());
  if (!safeFilename || safeFilename !== String(filename || '').trim()) return null;

  const managedDir = resolveProposalDocumentCategoryDir(category.key, false);
  const managedPath = managedDir ? path.join(managedDir, safeFilename) : null;
  if (managedPath && fs.existsSync(managedPath) && fs.statSync(managedPath).isFile()) {
    return managedPath;
  }

  if (category.key === 'curriculos') {
    const legacyDir = resolveResumeeAssetsDir();
    const legacyPath = legacyDir ? path.join(legacyDir, safeFilename) : null;
    if (legacyPath && fs.existsSync(legacyPath) && fs.statSync(legacyPath).isFile()) {
      return legacyPath;
    }
  }

  return null;
}

// Helper to get latest version by date for each logical item
function getLatestVersions(versions, groupKey = 'id', date = new Date()) {
  const grouped = {};
  versions.forEach(v => {
    const key = v[groupKey];
    if (
      (!grouped[key] || grouped[key].effectiveDate < v.effectiveDate) &&
      v.effectiveDate <= date
    ) {
      grouped[key] = v;
    }
  });
  return Object.values(grouped);
}

function getActiveKeysSafe() {
  try {
    const catalogs = readCatalogFilesCached();
    return buildActiveCatalogKeys(catalogs);
  } catch (error) {
    logger.warn('Failed to load active catalog keys from files', { error: error.message });
    return null;
  }
}

async function getKits(req, res) {
  try {
    const date = req.query.date ? new Date(req.query.date) : new Date();
    const versions = await KitVersion.find({ effectiveDate: { $lte: date } });
    let latest = getLatestVersions(versions, 'id', date);
    const active = getActiveKeysSafe();
    if (active?.kitIds instanceof Set) {
      latest = latest.filter((kit) => active.kitIds.has(String(kit.id)));
    }
    res.json(latest);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

async function getOtherCosts(req, res) {
  try {
    const date = req.query.date ? new Date(req.query.date) : new Date();
    const versions = await OtherCostVersion.find({ effectiveDate: { $lte: date } });
    let latest = getLatestVersions(versions, 'id', date);
    const active = getActiveKeysSafe();
    if (active?.otherCostIds instanceof Set) {
      latest = latest.filter((item) => active.otherCostIds.has(String(item.id)));
    }
    res.json(latest);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

async function getSalaries(req, res) {
  try {
    const date = req.query.date ? new Date(req.query.date) : new Date();
    const versions = await SalaryVersion.find({ effectiveDate: { $lte: date } });
    let latest = getLatestVersions(versions, 'role', date);
    const active = getActiveKeysSafe();
    if (active?.salaryRoles instanceof Set) {
      latest = latest.filter((item) => active.salaryRoles.has(String(item.role)));
    }
    res.json(latest);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

async function getAdminCatalogs(req, res) {
  try {
    const catalogs = readCatalogFilesCached();
    res.json(catalogs);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

async function updateAdminCatalogs(req, res) {
  try {
    const normalized = normalizeCatalogPayload(req.body || {});
    const persisted = await persistCatalogVersions(normalized, new Date());
    const written = writeCatalogFiles(normalized);
    res.status(200).json({
      message: 'Catalogos atualizados com sucesso.',
      persisted,
      catalogs: written,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

async function getProposalCovers(req, res) {
  try {
    const coversDir = resolveCoverAssetsDir();
    if (!coversDir) return res.json([]);

    const entries = await fs.promises.readdir(coversDir, { withFileTypes: true });
    const covers = entries
      .filter((entry) => entry.isFile())
      .filter((entry) => COVER_ALLOWED_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
      .map((entry) => {
        const filename = entry.name;
        const encoded = encodeURIComponent(filename).replace(/%2F/gi, '/');
        return {
          id: filename,
          name: filename.replace(/\.[^.]+$/, ''),
          filename,
          url: `/public/assets/capas/${encoded}`,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    return res.json(covers);
  } catch (error) {
    logger.warn('Failed to load proposal cover assets', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel carregar a lista de capas.' });
  }
}

async function getProposalResumees(req, res) {
  try {
    const documents = await readProposalDocumentsForCategory('curriculos');
    return res.json(documents.filter((item) => RESUMEE_ALLOWED_EXTENSIONS.has(path.extname(item.filename).toLowerCase())));
  } catch (error) {
    logger.warn('Failed to load proposal resume assets', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel carregar a lista de curriculos.' });
  }
}

async function getProposalResumeeFile(req, res) {
  try {
    const rawFilename = String(req.params.filename || '').trim();
    const safeFilename = path.basename(rawFilename);
    if (!safeFilename || safeFilename !== rawFilename) {
      return res.status(400).json({ error: 'Nome de arquivo invalido.' });
    }

    const absolutePath = findProposalDocumentAbsolutePath('curriculos', safeFilename);
    if (!absolutePath) {
      return res.status(404).json({ error: 'Curriculo nao encontrado.' });
    }

    return res.sendFile(absolutePath);
  } catch (error) {
    logger.warn('Failed to serve proposal resume asset', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel carregar o curriculo.' });
  }
}

async function getProposalPatterns(req, res) {
  try {
    const payload = readProposalPatternsFiles();
    return res.json(payload);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
}

async function getProposalDocuments(req, res) {
  try {
    const payload = await buildProposalDocumentsPayload();
    return res.json(payload);
  } catch (error) {
    logger.warn('Failed to load proposal documents', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel carregar os documentos da proposta.' });
  }
}

async function getProposalDocumentFile(req, res) {
  try {
    const category = normalizeProposalDocumentCategory(req.params.category);
    if (!category) return res.status(404).json({ error: 'Categoria invalida.' });

    const rawFilename = String(req.params.filename || '').trim();
    const safeFilename = path.basename(rawFilename);
    if (!safeFilename || safeFilename !== rawFilename) {
      return res.status(400).json({ error: 'Nome de arquivo invalido.' });
    }

    const extension = path.extname(safeFilename).toLowerCase();
    if (!PROPOSAL_DOCUMENT_ALLOWED_EXTENSIONS.has(extension)) {
      return res.status(404).json({ error: 'Documento nao encontrado.' });
    }

    const absolutePath = findProposalDocumentAbsolutePath(category.key, safeFilename);
    if (!absolutePath) {
      return res.status(404).json({ error: 'Documento nao encontrado.' });
    }

    return res.sendFile(absolutePath);
  } catch (error) {
    logger.warn('Failed to serve proposal document asset', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel carregar o documento.' });
  }
}

async function uploadAdminProposalDocument(req, res) {
  try {
    const category = normalizeProposalDocumentCategory(req.params.category);
    if (!category) return res.status(400).json({ error: 'Categoria invalida.' });
    if (!req.file?.buffer || !req.file.originalname) {
      return res.status(400).json({ error: 'Arquivo nao enviado.' });
    }

    const originalName = sanitizeUploadFilename(req.file.originalname);
    if (!originalName) return res.status(400).json({ error: 'Nome de arquivo invalido.' });

    const extension = path.extname(originalName).toLowerCase();
    if (!PROPOSAL_DOCUMENT_ALLOWED_EXTENSIONS.has(extension)) {
      return res.status(400).json({ error: 'Extensao nao permitida. Use PNG, JPG, WEBP ou PDF.' });
    }

    const categoryDir = resolveProposalDocumentCategoryDir(category.key, true);
    if (!categoryDir) return res.status(500).json({ error: 'Diretorio da categoria nao encontrado.' });

    const baseName = originalName.slice(0, originalName.length - extension.length) || category.key;
    let finalName = `${baseName}${extension}`;
    let sequence = 1;
    while (fs.existsSync(path.join(categoryDir, finalName))) {
      finalName = `${baseName}-${sequence}${extension}`;
      sequence += 1;
    }

    const absolutePath = path.join(categoryDir, finalName);
    await fs.promises.writeFile(absolutePath, req.file.buffer);

    return res.status(201).json({
      message: 'Documento enviado com sucesso.',
      document: buildProposalDocumentEntry(category.key, finalName, { source: 'managed' }),
    });
  } catch (error) {
    logger.warn('Failed to upload proposal document asset', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel salvar o documento.' });
  }
}

async function deleteAdminProposalDocument(req, res) {
  try {
    const category = normalizeProposalDocumentCategory(req.params.category);
    if (!category) return res.status(400).json({ error: 'Categoria invalida.' });

    const rawFilename = String(req.params.filename || '').trim();
    const safeFilename = path.basename(rawFilename);
    if (!safeFilename || safeFilename !== rawFilename) {
      return res.status(400).json({ error: 'Nome de arquivo invalido.' });
    }

    const categoryDir = resolveProposalDocumentCategoryDir(category.key, false);
    const absolutePath = categoryDir ? path.join(categoryDir, safeFilename) : null;
    if (!absolutePath || !fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) {
      return res.status(404).json({ error: 'Documento nao encontrado para exclusao.' });
    }

    await fs.promises.unlink(absolutePath);
    return res.json({ message: 'Documento removido com sucesso.' });
  } catch (error) {
    logger.warn('Failed to delete proposal document asset', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel remover o documento.' });
  }
}

async function updateAdminProposalPatterns(req, res) {
  try {
    const written = writeProposalPatternsFiles(req.body || {});
    return res.status(200).json({
      message: 'Padroes de proposta atualizados com sucesso.',
      proposalPatterns: written,
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
}

async function getAssistantSettings(req, res) {
  try {
    const payload = readAssistantSettings();
    return res.json(payload);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
}

async function updateAdminAssistantSettings(req, res) {
  try {
    const written = writeAssistantSettings(req.body || {});
    return res.status(200).json({
      message: 'Configuracoes do assistente atualizadas com sucesso.',
      assistantSettings: written,
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
}

async function exportAdminHistogramJsons(req, res) {
  try {
    const histograms = await Document.find({ type: 'histogram' })
      .sort({ updatedAt: -1, createdAt: -1 })
      .populate({ path: 'versions' })
      .populate({ path: 'owner', select: 'firstName lastName' })
      .populate({ path: 'business', select: 'title client serviceExecutionPlace' })
      .lean();

    const payload = buildHistogramAiExportPayload(histograms);
    const exportedAt = new Date();
    const fileDate = exportedAt.toISOString().slice(0, 10);
    const fileName = `formacoes-preco-histogramas-ia-${fileDate}.json`;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Export-Count', String(histograms.length));
    return res.status(200).send(`${JSON.stringify(payload, null, 2)}\n`);
  } catch (error) {
    logger.error('Failed to export histogram jsons', { error: error.message });
    return res.status(500).json({ error: 'Nao foi possivel exportar os JSONs das formacoes de preco.' });
  }
}

export default {
  getSalaries,
  getOtherCosts,
  getKits,
  getAdminCatalogs,
  updateAdminCatalogs,
  getProposalCovers,
  getProposalResumees,
  getProposalResumeeFile,
  getProposalDocuments,
  getProposalDocumentFile,
  uploadAdminProposalDocument,
  deleteAdminProposalDocument,
  getProposalPatterns,
  updateAdminProposalPatterns,
  getAssistantSettings,
  updateAdminAssistantSettings,
  exportAdminHistogramJsons,
};
