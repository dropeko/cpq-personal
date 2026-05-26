import express from 'express';
import multer from 'multer';
import dataController from '../controllers/dataController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();
const proposalDocumentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
});

function proposalDocumentUploadMiddleware(req, res, next) {
  proposalDocumentUpload.single('file')(req, res, (err) => {
    if (!err) return next();
    const status = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: err.message || 'Falha no upload do documento.' });
  });
}

router.get('/admin/catalogs', requireAuth, requireAdmin, dataController.getAdminCatalogs);

router.put('/admin/catalogs', requireAuth, requireAdmin, dataController.updateAdminCatalogs);
router.get('/admin/proposal-patterns', requireAuth, requireAdmin, dataController.getProposalPatterns);
router.put('/admin/proposal-patterns', requireAuth, requireAdmin, dataController.updateAdminProposalPatterns);
router.get('/admin/proposal-documents', requireAuth, requireAdmin, dataController.getProposalDocuments);
router.post('/admin/proposal-documents/:category', requireAuth, requireAdmin, proposalDocumentUploadMiddleware, dataController.uploadAdminProposalDocument);
router.delete('/admin/proposal-documents/:category/:filename', requireAuth, requireAdmin, dataController.deleteAdminProposalDocument);
router.get('/admin/assistant-settings', requireAuth, requireAdmin, dataController.getAssistantSettings);
router.put('/admin/assistant-settings', requireAuth, requireAdmin, dataController.updateAdminAssistantSettings);
router.get('/admin/histogram-jsons-export', requireAuth, requireAdmin, dataController.exportAdminHistogramJsons);

router.get('/salaries', requireAuth, dataController.getSalaries);

router.get('/other-costs', requireAuth, dataController.getOtherCosts);

router.get('/kits', requireAuth, dataController.getKits);
router.get('/proposal-covers', requireAuth, dataController.getProposalCovers);
router.get('/proposal-documents', requireAuth, dataController.getProposalDocuments);
router.get('/proposal-documents/:category/:filename', dataController.getProposalDocumentFile);
router.get('/resumees', requireAuth, dataController.getProposalResumees);
router.get('/resumees/:filename', dataController.getProposalResumeeFile);
router.get('/proposal-patterns', requireAuth, dataController.getProposalPatterns);
router.get('/assistant-settings', requireAuth, dataController.getAssistantSettings);

export default router;
