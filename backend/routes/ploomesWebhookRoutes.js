import express from 'express';
import logger from '../utils/logger.js';
import { isPloomesWebhookAuthorized, processPloomesWebhookPayload } from '../services/ploomesWebhookService.js';

const router = express.Router();

router.post('/ploomes', async (req, res) => {
  if (!isPloomesWebhookAuthorized(req)) {
    return res.status(401).json({ error: 'Unauthorized webhook request.' });
  }

  try {
    const report = await processPloomesWebhookPayload(req.body);
    return res.status(202).json(report);
  } catch (error) {
    logger.error('Failed to process Ploomes webhook', { error: error.message });
    return res.status(500).json({ error: 'Failed to process Ploomes webhook.' });
  }
});

export default router;
