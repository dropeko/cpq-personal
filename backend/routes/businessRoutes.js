import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import businessController from '../controllers/businessController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MDS_DIR = path.resolve(__dirname, '../mds');
const MAX_MD_UPLOAD_BYTES = 30 * 1024 * 1024;

function sanitizePathSegment(value, fallback = 'sem-id') {
  const safe = String(value || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
  return safe || fallback;
}

function sanitizeMdBaseName(value, fallback = 'md') {
  const safe = String(value || '')
    .replace(/\.pdf$/i, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  return safe || fallback;
}

const mdUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const businessFolder = sanitizePathSegment(req.params?.id || 'sem-id');
      const folderPath = path.resolve(MDS_DIR, businessFolder);
      fs.mkdirSync(folderPath, { recursive: true });
      req.mdUploadFolder = businessFolder;
      cb(null, folderPath);
    },
    filename: (req, file, cb) => {
      const stamp = Date.now();
      const random = Math.random().toString(36).slice(2, 8);
      const base = sanitizeMdBaseName(file.originalname);
      cb(null, `${stamp}_${random}_${base}.pdf`);
    },
  }),
  limits: { fileSize: MAX_MD_UPLOAD_BYTES },
  fileFilter: (req, file, cb) => {
    const mimeType = String(file?.mimetype || '').toLowerCase();
    const name = String(file?.originalname || '').toLowerCase();
    const isPdf = mimeType === 'application/pdf' || name.endsWith('.pdf');
    if (!isPdf) {
      cb(new Error('Apenas arquivo PDF e permitido para MD.'));
      return;
    }
    cb(null, true);
  },
});

function mdUploadMiddleware(req, res, next) {
  mdUpload.single('mdFile')(req, res, (err) => {
    if (!err) return next();
    const status = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
      ? 413
      : 400;
    return res.status(status).json({ message: err.message || 'Falha no upload do MD.' });
  });
}

const router = express.Router();

router.get('/', requireAuth, businessController.getBusinesses);

router.get('/:id/sharepoint/files', requireAuth, businessController.listSharePointFiles);

router.post('/:id/sharepoint/upload-session', requireAuth, businessController.createSharePointUploadSession);

router.post('/:id/sharepoint/folders', requireAuth, businessController.createSharePointFolder);

router.post('/:id/sharepoint/upload-finalize', requireAuth, businessController.finalizeSharePointUpload);

router.post('/:id/sharepoint/items/:itemId/preview', requireAuth, businessController.previewSharePointItem);

router.get('/:id/sharepoint/items/:itemId/download', requireAuth, businessController.downloadSharePointItem);

router.patch('/:id/sharepoint/items/:itemId', requireAuth, businessController.renameSharePointItem);

router.delete('/:id/sharepoint/items/:itemId', requireAuth, businessController.deleteSharePointItem);

router.post('/:id/crosschecking/md/upload', requireAuth, mdUploadMiddleware, businessController.uploadCrosscheckingMd);

router.get('/:id', requireAuth, businessController.getBusiness);

router.post('/', requireAuth, businessController.createBusiness);

router.delete('/:id', requireAuth, businessController.deleteBusiness);

router.put('/:id', requireAuth, businessController.updateBusiness);

export default router;
