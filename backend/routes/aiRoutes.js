import express from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { searchHotels } from '../controllers/serpApiController.js';

const router = express.Router();

router.get('/hotels', requireAuth, searchHotels);

export default router;
