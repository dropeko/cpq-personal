import { storageGet, storageSet } from './storage.js';

const STORAGE_KEY = 'cpq_business_scope';
export const BUSINESS_SCOPE_EVENT = 'cpq:business-scope';

export function normalizeBusinessScope(value) {
  return value === 'mine' ? 'mine' : 'all';
}

export function getBusinessScope() {
  const stored = storageGet(STORAGE_KEY);
  return normalizeBusinessScope(stored);
}

export function setBusinessScope(scope) {
  const normalized = normalizeBusinessScope(scope);
  storageSet(STORAGE_KEY, normalized);
  window.dispatchEvent(new CustomEvent(BUSINESS_SCOPE_EVENT, { detail: { scope: normalized } }));
  return normalized;
}
