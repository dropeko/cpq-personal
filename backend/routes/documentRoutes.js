import express from 'express';
import documentController from '../controllers/documentController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();

router.get('/', requireAuth, documentController.getDocuments);

router.get('/:id', requireAuth, documentController.getDocument);

router.post('/', requireAuth, documentController.createDocument);

router.post('/:id', requireAuth, documentController.createDocumentVersion);

router.delete('/:id', requireAuth, documentController.deleteDocument);

router.put('/:id', requireAuth, documentController.updateDocument);

router.put('/version/:versionId', requireAuth, documentController.updateVersion);

router.delete('/version/:versionId', requireAuth, documentController.deleteVersion);

export default router;