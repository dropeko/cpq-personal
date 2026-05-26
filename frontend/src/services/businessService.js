import { apiService } from './apiService.js';

/**
 * Busca todas as cotações do usuário autenticado.
 * @returns {Promise<Array<object>>} Uma lista de cotações.
 */
async function getAll() {
  try {
    const businesses = await apiService.business('/', { method: 'GET' });
    return businesses;
  } catch (error) {
    console.error('[businessService] Falha ao buscar negócios:', error);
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
    const business = await apiService.business(`/${id}`, { method: 'GET' });
    return business;
  } catch (error) {
    console.error(`[businessService] Falha ao buscar negócio com ID ${id}:`, error);
    return null;
  }
}
/**
 * Cria uma nova cotação com um título padrão.
 * @returns {Promise<object>} O negócio criado.
 */
async function createBusiness(payload = {}) {
  try {
    // Envia o payload para o backend como body da requisição
    const newBusiness = await apiService.business(`/`, {
      method: 'POST',
      body: payload,
    });
    return newBusiness;
  } catch (error) {
    console.error('[businessService] Falha ao criar novo negócio:', error);
    throw error; // Re-lança o erro para a View poder tratar.
  }
}

// async function duplicateBusiness(id, data) {
//   try {
//     // Cria uma nova cotação usando createBusiness, passando os dados da versão inicial
//     const duplicatedBusiness = await apiService.business(`/`, {
//       method: 'POST',
//       body: { ...data }
//     });
//     return duplicatedBusiness;
//   } catch (error) {
//     console.error(`[businessService] Falha ao duplicar negócio com ID ${id}:`, error);
//     throw error;
//   }
// }

async function updateBusiness(id, updateData) {
  try {
    const updatedBusiness = await apiService.business(`/${id}`, {
      method: 'PUT',
      body: updateData,
    });
    return updatedBusiness;
  } catch (error) {
    console.error(`[businessService] Falha ao atualizar negócio com ID ${id}:`, error);
    throw error; // Re-lança o erro para a View poder tratar.
  }
}

async function getSharePointFiles(id, { tab, folderId } = {}) {
  if (!id || !tab) return null;
  try {
    const query = new URLSearchParams({ tab });
    if (folderId) query.set('folderId', folderId);
    const result = await apiService.business(`/${id}/sharepoint/files?${query.toString()}`, { method: 'GET' });
    return result;
  } catch (error) {
    console.warn(`[businessService] Falha ao listar arquivos SharePoint do negocio ${id} (${tab}):`, error?.message || error);
    return null;
  }
}

async function uploadCrosscheckingMd(id, file) {
  if (!id || !file) {
    throw new Error('Negocio e arquivo PDF sao obrigatorios para upload do MD.');
  }

  const formData = new FormData();
  formData.append('mdFile', file);

  const result = await apiService.business(`/${id}/crosschecking/md/upload`, {
    method: 'POST',
    body: formData,
  });

  return result;
}

async function deleteBusiness(id) {
  try {
    await apiService.business(`/${id}?confirm=true`, { method: 'DELETE' });
    return true;
  } catch (error) {
    console.error(`[businessService] Falha ao deletar negócio com ID ${id}:`, error);
    return false;
  }
}

export const businessService = {
  getAll,
  getById,
  createBusiness,
  // TODO: duplicateBusiness,
  updateBusiness,
  getSharePointFiles,
  uploadCrosscheckingMd,
  deleteBusiness,
};
