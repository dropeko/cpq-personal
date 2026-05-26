// server/controllers/secondBrainController.js
import secondBrainService from '../services/secondBrainService.js';

/**
 * Controlador para gerenciar requisições relacionadas ao Second Brain
 */
class SecondBrainController {
  /**
   * Processa uma requisição de prompt para o Second Brain
   * @param {Object} req - Objeto de requisição Express
   * @param {Object} res - Objeto de resposta Express
   */
  async processPrompt(req, res) {
    console.log('Recebida requisição Second Brain:', req.body);
    try {
      const { prompt, meta } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'Campo "prompt" é obrigatório.' });
      }

      const result = await secondBrainService.processPrompt(prompt, meta);
      return res.json(result);
    } catch (error) {
      console.error('Erro ao processar prompt:', error);
      return res.status(500).json({
        error: 'Erro ao processar prompt',
        message: error.message
      });
    }
  }
}

export default new SecondBrainController();