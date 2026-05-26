import { apiService } from './apiService.js';

async function getAll() {
  try {
    const projects = await apiService.operationProject('/', { method: 'GET' });
    return Array.isArray(projects) ? projects : [];
  } catch (error) {
    console.error('[operationProjectService] Falha ao buscar projetos:', error);
    return [];
  }
}

async function getById(id) {
  if (!id) return null;

  try {
    return await apiService.operationProject(`/${id}`, { method: 'GET' });
  } catch (error) {
    console.error(`[operationProjectService] Falha ao buscar projeto ${id}:`, error);
    return null;
  }
}

async function createProject(payload = {}) {
  try {
    return await apiService.operationProject('/', {
      method: 'POST',
      body: payload,
    });
  } catch (error) {
    console.error('[operationProjectService] Falha ao criar projeto:', error);
    throw error;
  }
}

async function updateProject(id, payload = {}) {
  try {
    return await apiService.operationProject(`/${id}`, {
      method: 'PUT',
      body: payload,
    });
  } catch (error) {
    console.error(`[operationProjectService] Falha ao atualizar projeto ${id}:`, error);
    throw error;
  }
}

async function deleteProject(id) {
  try {
    await apiService.operationProject(`/${id}`, { method: 'DELETE' });
    return true;
  } catch (error) {
    console.error(`[operationProjectService] Falha ao deletar projeto ${id}:`, error);
    return false;
  }
}

async function listBillingTickets({ status = '', projectId = '' } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (projectId) params.set('projectId', projectId);
  const query = params.toString();
  const endpoint = `/billing/tickets${query ? `?${query}` : ''}`;

  try {
    const response = await apiService.operationProject(endpoint, { method: 'GET' });
    return {
      items: Array.isArray(response?.items) ? response.items : [],
      summary: response?.summary && typeof response.summary === 'object'
        ? response.summary
        : { total: 0, pending: 0, completed: 0 },
    };
  } catch (error) {
    console.error('[operationProjectService] Falha ao listar tickets de faturamento:', error);
    return { items: [], summary: { total: 0, pending: 0, completed: 0 } };
  }
}

async function createBillingTicket(projectId, payload = {}) {
  if (!projectId) {
    throw new Error('projectId e obrigatorio.');
  }
  try {
    return await apiService.operationProject(`/${projectId}/billing/tickets`, {
      method: 'POST',
      body: payload,
    });
  } catch (error) {
    console.error(`[operationProjectService] Falha ao criar ticket de faturamento para projeto ${projectId}:`, error);
    throw error;
  }
}

async function finalizeBillingTicket(projectId, ticketId, payload = {}) {
  if (!projectId || !ticketId) {
    throw new Error('projectId e ticketId sao obrigatorios.');
  }
  try {
    return await apiService.operationProject(`/${projectId}/billing/tickets/${ticketId}/finalize`, {
      method: 'PATCH',
      body: payload,
    });
  } catch (error) {
    console.error(`[operationProjectService] Falha ao finalizar ticket ${ticketId} do projeto ${projectId}:`, error);
    throw error;
  }
}

async function listMyOpeningMeetingSignatures() {
  try {
    const response = await apiService.operationProject('/signatures/opening-meeting/mine', { method: 'GET' });
    return Array.isArray(response) ? response : [];
  } catch (error) {
    console.error('[operationProjectService] Falha ao listar assinaturas pendentes:', error);
    return [];
  }
}

async function signOpeningMeeting(projectId) {
  if (!projectId) throw new Error('projectId e obrigatorio.');
  return apiService.operationProject(`/${projectId}/opening-meeting/sign`, {
    method: 'PATCH',
    body: {},
  });
}

export const operationProjectService = {
  getAll,
  getById,
  createProject,
  updateProject,
  deleteProject,
  listBillingTickets,
  createBillingTicket,
  finalizeBillingTicket,
  listMyOpeningMeetingSignatures,
  signOpeningMeeting,
};
