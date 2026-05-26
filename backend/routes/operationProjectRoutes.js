import express from 'express';
import operationProjectController from '../controllers/operationProjectController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requirePageAccess } from '../middleware/requirePageAccess.js';

const router = express.Router();
const requireOperationsAccess = requirePageAccess('operations');

router.get('/', requireAuth, requireOperationsAccess, operationProjectController.getOperationProjects);
router.get('/billing/tickets', requireAuth, requireOperationsAccess, operationProjectController.listBillingTickets);
router.get('/signatures/opening-meeting/mine', requireAuth, requireOperationsAccess, operationProjectController.getMyOpeningMeetingSignatures);

router.get('/:id/sharepoint/files', requireAuth, requireOperationsAccess, operationProjectController.listSharePointFiles);

router.post('/:id/sharepoint/upload-session', requireAuth, requireOperationsAccess, operationProjectController.createSharePointUploadSession);

router.post('/:id/sharepoint/folders', requireAuth, requireOperationsAccess, operationProjectController.createSharePointFolder);

router.post('/:id/sharepoint/upload-finalize', requireAuth, requireOperationsAccess, operationProjectController.finalizeSharePointUpload);

router.post('/:id/sharepoint/items/:itemId/preview', requireAuth, requireOperationsAccess, operationProjectController.previewSharePointItem);

router.get('/:id/sharepoint/items/:itemId/download', requireAuth, requireOperationsAccess, operationProjectController.downloadSharePointItem);

router.patch('/:id/sharepoint/items/:itemId', requireAuth, requireOperationsAccess, operationProjectController.renameSharePointItem);

router.delete('/:id/sharepoint/items/:itemId', requireAuth, requireOperationsAccess, operationProjectController.deleteSharePointItem);

router.patch('/:id/opening-meeting/sign', requireAuth, requireOperationsAccess, operationProjectController.signOpeningMeeting);
router.get('/:id', requireAuth, requireOperationsAccess, operationProjectController.getOperationProject);
router.post('/:id/billing/tickets', requireAuth, requireOperationsAccess, operationProjectController.createBillingTicket);
router.patch('/:id/billing/tickets/:ticketId/finalize', requireAuth, requireOperationsAccess, operationProjectController.finalizeBillingTicket);
router.post('/', requireAuth, requireOperationsAccess, operationProjectController.createOperationProject);
router.put('/:id', requireAuth, requireOperationsAccess, operationProjectController.updateOperationProject);
router.delete('/:id', requireAuth, requireOperationsAccess, operationProjectController.deleteOperationProject);

export default router;
