import { authService } from './authService.js';

function resolveApiBaseUrls() {
  if (typeof window === 'undefined') return ['/api'];
  const { protocol, hostname, port } = window.location;
  const globalOverride = window.__CPQ_API_BASE_URL || window.__API_BASE_URL;

  if (typeof globalOverride === 'string' && globalOverride.trim()) {
    return [globalOverride.trim().replace(/\/+$/, '')];
  }

  const isLoopbackHost = hostname === 'localhost'
    || hostname === '127.0.0.1'
    || hostname === '[::1]';

  const uniqueUrls = (values) => Array.from(new Set(values.filter(Boolean)));

  function resolveLoopbackBackendUrls() {
    const candidates = [];

    if (hostname === 'localhost') {
      candidates.push(`${protocol}//localhost:3000`, `${protocol}//[::1]:3000`, `${protocol}//127.0.0.1:3000`);
    } else if (hostname === '127.0.0.1') {
      candidates.push(`${protocol}//localhost:3000`, `${protocol}//[::1]:3000`, `${protocol}//127.0.0.1:3000`);
    } else if (hostname === '[::1]') {
      candidates.push(`${protocol}//[::1]:3000`, `${protocol}//localhost:3000`, `${protocol}//127.0.0.1:3000`);
    } else {
      candidates.push(`${protocol}//${hostname}:3000`);
    }

    return uniqueUrls(candidates);
  }

  if (port === '3000') {
    return [''];
  }

  if (port === '8080') {
    return isLoopbackHost
      ? [...resolveLoopbackBackendUrls(), '/api']
      : ['/api'];
  }

  return ['/api'];
}

const API_BASE_URLS = resolveApiBaseUrls();
const RETRYABLE_GATEWAY_STATUSES = new Set([502, 503, 504]);

function shouldRetryWithNextBaseUrl(status, index) {
  return RETRYABLE_GATEWAY_STATUSES.has(status) && index < API_BASE_URLS.length - 1;
}

/**
 * Performs a request to the backend API with auth and error handling.
 * @param {string} endpoint - API endpoint (example: '/users/login').
 * @param {object} [options={}] - fetch options (method, headers, body, ...).
 * @returns {Promise<any>} parsed response payload.
 * @throws {Error} request or API errors.
 * Realiza uma requisicao para a API, tratando autenticacao e erros.
 * @param {string} endpoint - O endpoint da API (ex: '/user/login').
 * @param {object} [options={}] - Opcoes para a requisicao fetch (method, headers, body, etc.).
 * @returns {Promise<any>} O corpo da resposta em JSON.
 * @throws {Error} Lanca um erro em caso de falha na requisicao.
 */
async function request(endpoint, options = {}) {
  const token = authService.getToken();

  const body = options.body;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const isBlob = typeof Blob !== 'undefined' && body instanceof Blob;
  const isArrayBuffer = typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer;
  const isBinary = isFormData || isBlob || isArrayBuffer;

  const defaultHeaders = {
    Accept: 'application/json',
  };

  if (!isBinary) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    defaultHeaders.Authorization = `Bearer ${token}`;
  }

  const config = {
    ...options,
    // JWT endpoints do not rely on cookies. This avoids oversized cookie headers.
    credentials: options.credentials || 'omit',
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  if (config.body && !isBinary && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }

  let lastNetworkError = null;

  for (let index = 0; index < API_BASE_URLS.length; index += 1) {
    const baseUrl = API_BASE_URLS[index];
    const url = `${baseUrl}${endpoint}`;

    try {
      const response = await fetch(url, config);
      const contentType = response.headers.get('content-type') || '';
      const rawBody = response.status === 204 ? '' : await response.text();

      let responseData = null;
      if (rawBody) {
        if (contentType.includes('application/json')) {
          try {
            responseData = JSON.parse(rawBody);
          } catch (parseError) {
            responseData = { raw: rawBody };
          }
        } else {
          responseData = { raw: rawBody };
        }
      }

      if (!response.ok) {
        if (shouldRetryWithNextBaseUrl(response.status, index)) {
          console.warn(`[apiService] Gateway ${response.status} em ${url}; tentando proxima base URL.`);
          lastNetworkError = new Error(`HTTP ${response.status}: ${response.statusText}`);
          continue;
        }

        if (response.status === 413) {
          throw new Error('Arquivo muito grande para upload. Reduza o tamanho e tente novamente.');
        }

        const errorMessage = responseData?.error
          || responseData?.message
          || responseData?.raw
          || `HTTP ${response.status}: ${response.statusText}`;

        if (response.status === 431) {
          throw new Error('Erro 431: cabecalhos da requisicao estao muito grandes. Limpe cookies de 127.0.0.1/localhost e faca login novamente.');
        }

        if ((response.status === 401 || response.status === 403) && (
          errorMessage.includes('No token provided')
          || errorMessage.includes('Invalid token')
          || errorMessage.includes('User not found')
          || errorMessage.includes('Unauthorized')
        )) {
          authService.logout();
          throw new Error('Sua sessao expirou. Faca login novamente.');
        }

        throw new Error(errorMessage);
      }

      if (index > 0) {
        console.warn(`[apiService] Fallback de base URL aplicado para ${endpoint}: ${baseUrl || '(origem atual)'}`);
      }

      return responseData;
    } catch (error) {
      const canRetryWithFallback = error instanceof TypeError && index < API_BASE_URLS.length - 1;
      if (canRetryWithFallback) {
        lastNetworkError = error;
        continue;
      }

      console.error(`[apiService] Falha na requisicao para ${endpoint}:`, error);
      throw error;
    }
  }

  console.error(`[apiService] Falha na requisicao para ${endpoint}:`, lastNetworkError);
  throw lastNetworkError || new Error('Falha de rede ao acessar a API.');
}

async function requestRaw(endpoint, options = {}) {
  const token = authService.getToken();

  const body = options.body;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const isBlob = typeof Blob !== 'undefined' && body instanceof Blob;
  const isArrayBuffer = typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer;
  const isBinary = isFormData || isBlob || isArrayBuffer;

  const defaultHeaders = {
    Accept: '*/*',
  };

  if (!isBinary) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    defaultHeaders.Authorization = `Bearer ${token}`;
  }

  const config = {
    ...options,
    credentials: options.credentials || 'omit',
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  if (config.body && !isBinary && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }

  let lastNetworkError = null;

  for (let index = 0; index < API_BASE_URLS.length; index += 1) {
    const baseUrl = API_BASE_URLS[index];
    const url = `${baseUrl}${endpoint}`;

    try {
      const response = await fetch(url, config);
      if (!response.ok) {
        if (shouldRetryWithNextBaseUrl(response.status, index)) {
          console.warn(`[apiService] Gateway ${response.status} em ${url}; tentando proxima base URL.`);
          lastNetworkError = new Error(`HTTP ${response.status}: ${response.statusText}`);
          continue;
        }

        const contentType = response.headers.get('content-type') || '';
        const rawBody = await response.text();
        let responseData = null;
        if (rawBody) {
          if (contentType.includes('application/json')) {
            try {
              responseData = JSON.parse(rawBody);
            } catch (_) {
              responseData = { raw: rawBody };
            }
          } else {
            responseData = { raw: rawBody };
          }
        }

        const errorMessage = responseData?.error
          || responseData?.message
          || responseData?.raw
          || `HTTP ${response.status}: ${response.statusText}`;

        if ((response.status === 401 || response.status === 403) && (
          errorMessage.includes('No token provided')
          || errorMessage.includes('Invalid token')
          || errorMessage.includes('User not found')
          || errorMessage.includes('Unauthorized')
        )) {
          authService.logout();
          throw new Error('Sua sessao expirou. Faca login novamente.');
        }

        throw new Error(errorMessage);
      }

      if (index > 0) {
        console.warn(`[apiService] Fallback de base URL aplicado para ${endpoint}: ${baseUrl || '(origem atual)'}`);
      }

      return response;
    } catch (error) {
      const canRetryWithFallback = error instanceof TypeError && index < API_BASE_URLS.length - 1;
      if (canRetryWithFallback) {
        lastNetworkError = error;
        continue;
      }

      console.error(`[apiService] Falha na requisicao raw para ${endpoint}:`, error);
      throw error;
    }
  }

  console.error(`[apiService] Falha na requisicao raw para ${endpoint}:`, lastNetworkError);
  throw lastNetworkError || new Error('Falha de rede ao acessar a API.');
}

export const apiService = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
  raw: (endpoint, options) => requestRaw(endpoint, options),
  // Adicione metodos especificos para cada rota para evitar inconsistencias
  user: (subpath, options) => request(`/users${subpath}`, options),
  document: (subpath, options) => request(`/documents${subpath}`, options),
  business: (subpath, options) => request(`/businesses${subpath}`, options),
  businessRaw: (subpath, options) => requestRaw(`/businesses${subpath}`, options),
  operationProject: (subpath, options) => request(`/operation-projects${subpath}`, options),
  operationProjectRaw: (subpath, options) => requestRaw(`/operation-projects${subpath}`, options),
  data: (subpath, options) => request(`/data${subpath}`, options),
  crm: (subpath, options) => request(`/crm${subpath}`, options),
  uploads: (subpath, options) => request(`/uploads${subpath}`, options),
  lessons: (subpath, options) => request(`/lessons${subpath}`, options),
};

