const memoryStore = new Map();

function resolveStorage() {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

export function storageGet(key) {
  if (!key) return null;
  const storage = resolveStorage();
  if (storage) {
    try {
      return storage.getItem(key);
    } catch (error) {
      // ignore and fallback to memory
    }
  }
  return memoryStore.has(key) ? memoryStore.get(key) : null;
}

export function storageSet(key, value) {
  if (!key) return;
  const normalized = value == null ? '' : String(value);
  const storage = resolveStorage();
  if (storage) {
    try {
      storage.setItem(key, normalized);
      return;
    } catch (error) {
      // ignore and fallback to memory
    }
  }
  memoryStore.set(key, normalized);
}

export function storageRemove(key) {
  if (!key) return;
  const storage = resolveStorage();
  if (storage) {
    try {
      storage.removeItem(key);
      return;
    } catch (error) {
      // ignore and fallback to memory
    }
  }
  memoryStore.delete(key);
}
