import express from 'express';
import Repository from '../models/repositoryModel.js';
import { recordGraphWebhookNotification } from '../services/graphDeltaSyncService.js';
import logger from '../utils/logger.js';

const router = express.Router();

function extractDriveId(notification) {
  const direct = notification?.resourceData?.driveId;
  if (direct) return direct;

  const resource = notification?.resource || '';
  const match = resource.match(/drives\/([^/]+)/i);
  return match ? match[1] : '';
}

async function handleValidation(req, res) {
  const token = req.query.validationToken;
  if (!token) return false;
  res.setHeader('Content-Type', 'text/plain');
  res.status(200).send(token);
  return true;
}

router.get('/graph', async (req, res) => {
  const handled = await handleValidation(req, res);
  if (!handled) {
    res.status(200).json({ ok: true });
  }
});

router.post('/graph', async (req, res) => {
  const handled = await handleValidation(req, res);
  if (handled) return;

  const notifications = Array.isArray(req.body?.value) ? req.body.value : [];
  if (!notifications.length) {
    return res.status(202).json({ received: 0 });
  }

  try {
    let processed = 0;
    for (const notification of notifications) {
      const driveId = extractDriveId(notification);
      if (!driveId) continue;

      const repositories = await Repository.find({ driveId }).select('_id driveId');
      for (const repo of repositories) {
        await recordGraphWebhookNotification(repo._id);
        processed += 1;
      }
    }

    logger.info('Graph webhook notifications received', {
      totalNotifications: notifications.length,
      processed,
    });

    return res.status(202).json({ received: notifications.length, processed });
  } catch (error) {
    logger.error('Failed to process Graph webhook notifications', { error: error.message });
    return res.status(500).json({ error: 'Failed to process notifications.' });
  }
});

export default router;

