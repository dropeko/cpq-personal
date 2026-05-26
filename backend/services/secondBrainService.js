import OpenAI from 'openai';
import { SecondBrainRequest, SecondBrainResponse } from '../models/secondBrainModel.js';


class SecondBrainService {
  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY não configurada');
    }
    this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  /**
   * Processa um prompt e retorna a resposta da IA
   * @param {string} prompt - O prompt do usuário
   * @param {Object} meta - Metadados adicionais
   * @returns {Promise<Object>} - Resposta processada
   */
  async processPrompt(prompt, meta = {}) {
    const request = new SecondBrainRequest(prompt, meta);

    if (!request.isValid()) {
      throw new Error('Prompt inválido ou vazio');
    }

    try {
      // 1) Criar thread
      const thread = await this.openai.beta.threads.create();

      // 2) Adicionar mensagem do usuário
      await this.openai.beta.threads.messages.create(thread.id, {
        role: 'user',
        content: request.formatUserContent()
      });

      // 3) Executar o assistente
      const run = await this.openai.beta.threads.runs.createAndPoll(thread.id, {
        assistant_id: process.env.SECONDBRAIN_ASSISTANT_ID
      });

      // 4) Obter a resposta
      const msgs = await this.openai.beta.threads.messages.list(thread.id, {
        order: 'desc',
        limit: 1
      });

      const last = msgs.data?.[0];
      const parts = (last?.content || []).filter(p => p.type === 'text');
      const text = parts.length
        ? parts.map(p => p.text?.value || '').join('\n')
        : JSON.stringify(last ?? {});

      // 5) Criar e retornar resposta formatada
      const response = new SecondBrainResponse(
        text,
        run.status,
        thread.id,
        run.id
      );

      return response.toJSON();
    } catch (error) {
      console.error('Erro ao processar prompt:', error);
      throw error;
    }
  }
}

export default new SecondBrainService();