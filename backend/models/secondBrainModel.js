// server/models/secondBrainModel.js

/**
 * Modelo para representar uma requisição ao Second Brain
 */
class SecondBrainRequest {
  /**
   * @param {string} prompt - O prompt enviado pelo usuário
   * @param {Object} meta - Metadados adicionais para contextualização
   */
  constructor(prompt, meta = {}) {
    this.prompt = prompt;
    this.meta = meta;
    this.timestamp = new Date();
  }

  /**
   * Valida se a requisição é válida
   * @returns {boolean} - Verdadeiro se a requisição for válida
   */
  isValid() {
    return this.prompt && typeof this.prompt === 'string' && this.prompt.trim().length > 0;
  }

  /**
   * Formata o conteúdo do usuário com metadados para envio à API
   * @returns {string} - Conteúdo formatado
   */
  formatUserContent() {
    return Object.keys(this.meta).length > 0
      ? `${this.prompt}\n\n[contexto]: ${JSON.stringify(this.meta)}`
      : this.prompt;
  }
}

/**
 * Modelo para representar uma resposta do Second Brain
 */
class SecondBrainResponse {
  /**
   * @param {string} text - Texto da resposta
   * @param {string} runStatus - Status da execução
   * @param {string} threadId - ID do thread
   * @param {string} runId - ID da execução
   */
  constructor(text, runStatus, threadId, runId) {
    this.text = text;
    this.runStatus = runStatus;
    this.threadId = threadId;
    this.runId = runId;
    this.timestamp = new Date();
  }

  /**
   * Formata a resposta para o cliente
   * @returns {Object} - Resposta formatada
   */
  toJSON() {
    return {
      text: this.text,
      run_status: this.runStatus,
      thread_id: this.threadId,
      run_id: this.runId
    };
  }
}

export { SecondBrainRequest, SecondBrainResponse };