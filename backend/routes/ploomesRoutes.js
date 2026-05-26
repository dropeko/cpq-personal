import express from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import ploomesController from '../controllers/ploomesController.js';

const router = express.Router();

router.get('/Contacts', requireAuth, ploomesController.getContacts);
router.get('/Deals', requireAuth, ploomesController.getDeals);

export default router;
