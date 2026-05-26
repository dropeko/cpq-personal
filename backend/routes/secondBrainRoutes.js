// server/routes/secondBrainRoutes.js
import express from 'express';
import secondBrainController from '../controllers/secondBrainController.js';

const router = express.Router();

// Rota para processar prompts do Second Brain
router.post('/secondbrain', secondBrainController.processPrompt);

export default router;