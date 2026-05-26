import { apiService } from './apiService.js';

const VALID_TABS = ['comercial-entradas', 'comercial-saidas', 'operacoes-entradas', 'operacoes-saidas'];

function normalizeTab(tab) {
  const raw = String(tab || '').trim().toLowerCase();
  if (VALID_TABS.includes(raw)) return raw;
  if (raw === 'entradas') return 'comercial-entradas';
  if (raw === 'saidas') return 'comercial-saidas';
  return 'comercial-entradas';
}

export const businessSharePointService = {
  async listFiles(businessId, tab, { folderId } = {}) {
    const safeTab = normalizeTab(tab);
    const query = new URLSearchParams();
    query.set('tab', safeTab);
    if (folderId) query.set('folderId', String(folderId));
    return apiService.business(`/${businessId}/sharepoint/files?${query.toString()}`, { method: 'GET' });
  },

  async createUploadSession(businessId, payload) {
    const safePayload = {
      ...payload,
      tab: normalizeTab(payload?.tab),
    };
    if (!safePayload.parentFolderId) {
      delete safePayload.parentFolderId;
    }
    return apiService.business(`/${businessId}/sharepoint/upload-session`, {
      method: 'POST',
      body: safePayload,
    });
  },

  async createFolder(businessId, payload) {
    const safePayload = {
      ...payload,
      tab: normalizeTab(payload?.tab),
    };
    if (!safePayload.parentFolderId) {
      delete safePayload.parentFolderId;
    }
    return apiService.business(`/${businessId}/sharepoint/folders`, {
      method: 'POST',
      body: safePayload,
    });
  },

  async finalizeUpload(businessId, payload) {
    return apiService.business(`/${businessId}/sharepoint/upload-finalize`, {
      method: 'POST',
      body: payload,
    });
  },

  async previewFile(businessId, itemId) {
    return apiService.business(`/${businessId}/sharepoint/items/${itemId}/preview`, {
      method: 'POST',
      body: {},
    });
  },

  async downloadFile(businessId, itemId) {
    return apiService.businessRaw(`/${businessId}/sharepoint/items/${itemId}/download`, {
      method: 'GET',
    });
  },

  async renameFile(businessId, itemId, name) {
    return apiService.business(`/${businessId}/sharepoint/items/${itemId}`, {
      method: 'PATCH',
      body: { name },
    });
  },

  async deleteFile(businessId, itemId) {
    return apiService.business(`/${businessId}/sharepoint/items/${itemId}`, {
      method: 'DELETE',
    });
  },
};
