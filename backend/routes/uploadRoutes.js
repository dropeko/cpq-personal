import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from '../middleware/requireAuth.js';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const DEFAULT_FOLDER = 'sem-negocio';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveImagesDir() {
  const configuredDir = String(process.env.INTERACTION_NOTES_IMAGES_DIR || '').trim();
  if (!configuredDir) {
    return path.resolve(__dirname, '../images');
  }
  return path.isAbsolute(configuredDir)
    ? configuredDir
    : path.resolve(__dirname, configuredDir);
}

const IMAGES_DIR = resolveImagesDir();
fs.mkdirSync(IMAGES_DIR, { recursive: true });

function sanitizeBusinessFolder(value) {
  const raw = String(value || '').trim();
  const safe = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return safe || DEFAULT_FOLDER;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(String(value || ''));
  } catch (error) {
    return '';
  }
}

function isWithinDir(baseDir, targetPath) {
  const relative = path.relative(baseDir, targetPath);
  return Boolean(relative) && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function sanitizeBaseName(filename) {
  const original = String(filename || 'clipboard');
  const ext = path.extname(original);
  const base = path.basename(original, ext);
  const safeBase = base.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'image';
  const safeExt = ext && /^[.][a-zA-Z0-9]+$/.test(ext) ? ext.toLowerCase() : '.png';
  return { safeBase, safeExt };
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const folder = sanitizeBusinessFolder(req.query?.businessId || req.body?.businessId);
      const targetDir = path.resolve(IMAGES_DIR, folder);
      fs.mkdirSync(targetDir, { recursive: true });
      req.uploadBusinessFolder = folder;
      cb(null, targetDir);
    },
    filename: (req, file, cb) => {
      const { safeBase, safeExt } = sanitizeBaseName(file.originalname);
      const stamp = Date.now();
      const random = Math.random().toString(36).slice(2, 8);
      cb(null, `${stamp}_${random}_${safeBase}${safeExt}`);
    },
  }),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
      return;
    }
    cb(new Error('Apenas imagens sao permitidas.'));
  },
});

const router = express.Router();

router.post('/', requireAuth, (req, res, next) => {
  upload.single('image')(req, res, async (err) => {
    if (err) return next(err);
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhuma imagem recebida.' });
    }
    return res.status(201).json({
      id: String(req.file.filename),
      url: `/uploads/interaction-notes/${encodeURIComponent(req.uploadBusinessFolder || DEFAULT_FOLDER)}/${encodeURIComponent(req.file.filename)}`,
      name: req.file.originalname || req.file.filename,
      size: req.file.size || 0,
      mime: req.file.mimetype || 'application/octet-stream',
    });
  });
});

async function sendImagePathResponse(res, imagePath, filename) {
  const stats = await fs.promises.stat(imagePath);
  res.setHeader('Content-Length', String(stats.size || 0));
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  return res.sendFile(imagePath);
}

router.get('/:businessFolder/:filename', async (req, res, next) => {
  try {
    const folder = safeDecode(req.params.businessFolder);
    const decodedFilename = safeDecode(req.params.filename);
    const safeFilename = path.basename(decodedFilename);
    if (!/^[a-zA-Z0-9_-]+$/.test(folder)) {
      return res.status(404).json({ error: 'Imagem nao encontrada.' });
    }
    if (!safeFilename || safeFilename !== decodedFilename) {
      return res.status(404).json({ error: 'Imagem nao encontrada.' });
    }

    const imagePath = path.resolve(IMAGES_DIR, folder, safeFilename);
    if (!isWithinDir(IMAGES_DIR, imagePath)) {
      return res.status(404).json({ error: 'Imagem nao encontrada.' });
    }
    if (!fs.existsSync(imagePath)) {
      return res.status(404).json({ error: 'Imagem nao encontrada.' });
    }
    return sendImagePathResponse(res, imagePath, safeFilename);
  } catch (error) {
    return next(error);
  }
});

// Backward compatibility for old local uploads saved directly under backend/images.
router.get('/:filename', async (req, res, next) => {
  try {
    const decodedFilename = safeDecode(req.params.filename);
    const safeFilename = path.basename(decodedFilename);
    if (!safeFilename || safeFilename !== decodedFilename) {
      return res.status(404).json({ error: 'Imagem nao encontrada.' });
    }

    const imagePath = path.resolve(IMAGES_DIR, safeFilename);
    if (!isWithinDir(IMAGES_DIR, imagePath)) {
      return res.status(404).json({ error: 'Imagem nao encontrada.' });
    }
    if (!fs.existsSync(imagePath)) {
      return res.status(404).json({ error: 'Imagem nao encontrada.' });
    }
    return sendImagePathResponse(res, imagePath, safeFilename);
  } catch (error) {
    return next(error);
  }
});

router.use((req, res) => {
  res.status(404).json({ error: 'Imagem nao encontrada.' });
});

router.use((err, req, res, next) => {
  if (!err) return next();
  const status = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
    ? 413
    : 400;
  res.status(status).json({ error: err.message || 'Falha no upload.' });
});

export default router;
