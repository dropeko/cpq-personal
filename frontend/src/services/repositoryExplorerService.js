import { authService } from './authService.js';

function resolveApiBases() {
  if (typeof window === 'undefined') return ['/api'];
  const { protocol, hostname, port } = window.location;
  const globalOverride = window.__CPQ_API_BASE_URL || window.__API_BASE_URL;

  if (typeof globalOverride === 'string' && globalOverride.trim()) {
    return [globalOverride.trim().replace(/\/+$/, '')];
  }

  const isLoopbackHost = hostname === 'localhost'
    || hostname === '127.0.0.1'
    || hostname === '[::1]';

  if (port === '3000') {
    return [''];
  }

  if (port === '8080') {
    const directBackendBase = `${protocol}//${hostname}:3000/api`;
    return isLoopbackHost
      ? [directBackendBase, '/api']
      : ['/api', directBackendBase];
  }

  return ['/api'];
}

const API_BASES = resolveApiBases();

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = authService.getToken();
  const config = {
    method,
    credentials: 'omit',
    headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (typeof body !== 'undefined') {
    headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(body);
  }

  let lastNetworkError = null;

  for (let index = 0; index < API_BASES.length; index += 1) {
    const base = API_BASES[index];

    try {
      const response = await fetch(`${base}${path}`, config);
      if (response.status === 204) return null;

      const text = await response.text();
      let payload = null;
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch (_) {
          payload = { error: text };
        }
      }

      if (!response.ok) {
        const message = payload?.error || payload?.message || `HTTP ${response.status}`;

        if ((response.status === 401 || response.status === 403) && (
          message.includes('No token provided')
          || message.includes('Invalid token')
          || message.includes('User not found')
          || message.includes('Unauthorized')
        )) {
          authService.logout();
          throw new Error('Sua sessao expirou. Faca login novamente.');
        }

        throw new Error(message);
      }

      return payload;
    } catch (error) {
      const canRetryWithFallback = error instanceof TypeError && index < API_BASES.length - 1;
      if (canRetryWithFallback) {
        lastNetworkError = error;
        continue;
      }
      throw error;
    }
  }

  throw lastNetworkError || new Error('Falha de rede ao acessar a API.');
}

export const repositoryExplorerService = {
  listRepositories: () => request('/repos'),
  createRepository: (payload) => request('/repos', { method: 'POST', body: payload }),
  getRepository: (repoId) => request(`/repos/${repoId}`),
  listItems: (repoId, parentId = '') => request(`/repos/${repoId}/items${parentId ? `?parentId=${encodeURIComponent(parentId)}` : ''}`),
  createFolder: (repoId, payload) => request(`/repos/${repoId}/folders`, { method: 'POST', body: payload }),
  createUploadSession: (repoId, payload) => request(`/repos/${repoId}/upload-session`, { method: 'POST', body: payload }),
  finalizeUpload: (repoId, payload) => request(`/repos/${repoId}/upload-finalize`, { method: 'POST', body: payload }),
  moveItem: (repoId, payload) => request(`/repos/${repoId}/move`, { method: 'POST', body: payload }),
  renameItem: (repoId, itemId, payload) => request(`/repos/${repoId}/items/${itemId}`, { method: 'PATCH', body: payload }),
  deleteItem: (repoId, itemId) => request(`/repos/${repoId}/items/${itemId}`, { method: 'DELETE' }),
  getPreview: (repoId, itemId) => request(`/repos/${repoId}/items/${itemId}/preview`, { method: 'POST' }),
  syncDelta: (repoId) => request(`/repos/${repoId}/sync`, { method: 'POST' }),
};
