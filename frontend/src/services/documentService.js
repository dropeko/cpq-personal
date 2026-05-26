import { apiService } from './apiService.js';

/**
 * Busca todas as cotações do usuário autenticado.
 * @returns {Promise<Array<object>>} Uma lista de cotações.
 */
async function getAll(type) {
  try {
    const url = type ? `/?type=${encodeURIComponent(type)}` : '/';
    const documents = await apiService.document(url, { method: 'GET' });
    return documents;
  } catch (error) {
    console.error('[documentService] Falha ao buscar documentos:', error);
    // Retorna um array vazio em caso de erro para não quebrar a UI.
    return [];
  }
}

/**
 * Busca uma única cotação pelo seu ID.
 * @param {string} id - O ID da cotação.
 * @returns {Promise<object|null>} O objeto da cotação ou null se não for encontrada.
 */
async function getById(id) {
  if (!id) return null;

  try {
    const document = await apiService.document(`/${id}`, { method: 'GET' });
    return document;
  } catch (error) {
    console.error(`[documentService] Falha ao buscar documento com ID ${id}:`, error);
    return null;
  }
}
/**
 * Cria uma nova cotação com um título padrão.
 * @returns {Promise<object>} O documento criado.
 */
async function createDocument(type, data) {
  try {
    // O backend espera um body, mesmo que seja para criar com valores padrão.
    // Cria um id aleatório para evitar conflitos.
    const newDocument = await apiService.document(`/`, {
      method: 'POST',
      body: { type, ...data }
    });
    return newDocument;
  } catch (error) {
    console.error('[documentService] Falha ao criar novo documento:', error);
    throw error; // Re-lança o erro para a View poder tratar.
  }
}

async function createDocumentVersion(id, data) {
  try {
    const newVersion = await apiService.document(`/${id}`, {
      method: 'POST',
      body: { ...data }
    });
    return newVersion;
  } catch (error) {
    console.error(`[documentService] Falha ao criar nova versão do documento com ID ${id}:`, error);
    throw error;
  }
}

async function duplicateDocument(id, data) {
  try {
    // Cria uma nova cotação usando createDocument, passando os dados da versão inicial
    const duplicatedDocument = await apiService.document(`/`, {
      method: 'POST',
      body: { ...data }
    });
    return duplicatedDocument;
  } catch (error) {
    console.error(`[documentService] Falha ao duplicar documento com ID ${id}:`, error);
    throw error;
  }
}

async function updateDocument(id, updateData) {
  try {
    const updateDataFiltered = { ...updateData };
    delete updateDataFiltered.business;
    const updatedDocument = await apiService.document(`/${id}`, {
      method: 'PUT',
      body: updateDataFiltered,
    });
    return updatedDocument;
  } catch (error) {
    console.error(`[documentService] Falha ao atualizar documento com ID ${id}:`, error);
    throw error; // Re-lança o erro para a View poder tratar.
  }
}

async function updateVersion(id, updateData) {
  try {
    const updatedVersion = await apiService.document(`/version/${id}`, {
      method: 'PUT',
      body: updateData,
    });
    return updatedVersion;
  } catch (error) {
    console.error(`[documentService] Falha ao atualizar versão com ID ${id}:`, error);
    throw error;
  }
}

async function deleteDocument(id) {
  try {
    await apiService.document(`/${id}`, { method: 'DELETE' });
    return true;
  } catch (error) {
    console.error(`[documentService] Falha ao deletar documento com ID ${id}:`, error);
    return false;
  }
}

async function deleteVersion(id) {
  try {
    await apiService.document(`/version/${id}`, { method: 'DELETE' });
    return true;
  } catch (error) {
    console.error(`[documentService] Falha ao deletar versão com ID ${id}:`, error);
    return false;
  }
}

export const documentService = {
  getAll,
  getById,
  createDocument,
  createDocumentVersion,
  duplicateDocument,
  updateDocument,
  updateVersion,
  deleteDocument,
  deleteVersion
};