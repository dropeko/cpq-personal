import { apiService } from './apiService.js';

const VALID_TABS = ['comercial-entradas', 'comercial-saidas', 'operacoes-entradas', 'operacoes-saidas'];

function normalizeTab(tab) {
  const raw = String(tab || '').trim().toLowerCase();
  if (VALID_TABS.includes(raw)) return raw;
  if (raw === 'entradas') return 'comercial-entradas';
  if (raw === 'saidas') return 'comercial-saidas';
  return 'comercial-entradas';
}

export const operationProjectSharePointService = {
  async listFiles(projectId, tab, { folderId } = {}) {
    const safeTab = normalizeTab(tab);
    const query = new URLSearchParams();
    query.set('tab', safeTab);
    if (folderId) query.set('folderId', String(folderId));
    return apiService.operationProject(`/${projectId}/sharepoint/files?${query.toString()}`, { method: 'GET' });
  },

  async createUploadSession(projectId, payload) {
    const safePayload = {
      ...payload,
      tab: normalizeTab(payload?.tab),
    };
    if (!safePayload.parentFolderId) {
      delete safePayload.parentFolderId;
    }
    return apiService.operationProject(`/${projectId}/sharepoint/upload-session`, {
      method: 'POST',
      body: safePayload,
    });
  },

  async createFolder(projectId, payload) {
    const safePayload = {
      ...payload,
      tab: normalizeTab(payload?.tab),
    };
    if (!safePayload.parentFolderId) {
      delete safePayload.parentFolderId;
    }
    return apiService.operationProject(`/${projectId}/sharepoint/folders`, {
      method: 'POST',
      body: safePayload,
    });
  },

  async finalizeUpload(projectId, payload) {
    return apiService.operationProject(`/${projectId}/sharepoint/upload-finalize`, {
      method: 'POST',
      body: payload,
    });
  },

  async previewFile(projectId, itemId) {
    return apiService.operationProject(`/${projectId}/sharepoint/items/${itemId}/preview`, {
      method: 'POST',
      body: {},
    });
  },

  async downloadFile(projectId, itemId) {
    return apiService.operationProjectRaw(`/${projectId}/sharepoint/items/${itemId}/download`, {
      method: 'GET',
    });
  },

  async renameFile(projectId, itemId, name) {
    return apiService.operationProject(`/${projectId}/sharepoint/items/${itemId}`, {
      method: 'PATCH',
      body: { name },
    });
  },

  async deleteFile(projectId, itemId) {
    return apiService.operationProject(`/${projectId}/sharepoint/items/${itemId}`, {
      method: 'DELETE',
    });
  },
};
