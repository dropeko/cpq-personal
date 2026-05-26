import { documentService } from './documentService.js';
import { userActivityService } from './userActivityService.js';

const TRACKING_KEY = 'documentActivity';
const DEFAULT_TICK_MS = 1000;
const DEFAULT_FLUSH_MS = 30000;
const DEFAULT_MOUSE_ACTIVE_WINDOW_MS = 5000;

function toNonNegativeNumber(value, fallback = 0) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return fallback;
  return numeric;
}

function isObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

export function startDocumentActivityTracker({
  documentId,
  documentType,
  pageKey = '',
  pageLabel = '',
  persistUserActivity = false,
  getUserActivityContext = null,
  initialOthers = {},
  tickMs = DEFAULT_TICK_MS,
  flushMs = DEFAULT_FLUSH_MS,
  mouseActiveWindowMs = DEFAULT_MOUSE_ACTIVE_WINDOW_MS,
  onUpdate = null,
} = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  const shouldTrackDocument = Boolean(documentId);
  const normalizedPageKey = String(pageKey || '').trim();
  const shouldTrackUserPage = Boolean(persistUserActivity && normalizedPageKey);
  if (!shouldTrackDocument && !shouldTrackUserPage) {
    return () => {};
  }

  const othersBase = isObject(initialOthers) ? { ...initialOthers } : {};
  const initialTracking = isObject(othersBase[TRACKING_KEY]) ? { ...othersBase[TRACKING_KEY] } : {};
  let lastTickAt = Date.now();
  let lastMouseActivityAt = 0;
  let openMs = toNonNegativeNumber(initialTracking.pageOpenMs, 0);
  let mouseActiveMs = toNonNegativeNumber(initialTracking.mouseActiveMs, 0);
  let lastSentDocumentOpenMs = openMs;
  let lastSentDocumentMouseActiveMs = mouseActiveMs;
  let lastSentUserOpenMs = openMs;
  let lastSentUserMouseActiveMs = mouseActiveMs;
  let lastEmittedOpenMs = -1;
  let lastEmittedMouseActiveMs = -1;
  let isFlushing = false;
  let isStopped = false;

  function isPageVisible() {
    return document.visibilityState === 'visible';
  }

  function trackElapsedTime() {
    const now = Date.now();
    const elapsed = now - lastTickAt;
    lastTickAt = now;
    if (elapsed <= 0) return;

    if (!isPageVisible()) return;

    openMs += elapsed;
    if (now - lastMouseActivityAt <= mouseActiveWindowMs) {
      mouseActiveMs += elapsed;
    }
    emitUpdate();
  }

  function emitUpdate(force = false) {
    if (typeof onUpdate !== 'function') return;
    const nextOpenMs = Math.round(openMs);
    const nextMouseActiveMs = Math.round(mouseActiveMs);
    if (!force && nextOpenMs === lastEmittedOpenMs && nextMouseActiveMs === lastEmittedMouseActiveMs) {
      return;
    }
    lastEmittedOpenMs = nextOpenMs;
    lastEmittedMouseActiveMs = nextMouseActiveMs;
    onUpdate({
      pageOpenMs: nextOpenMs,
      mouseActiveMs: nextMouseActiveMs,
    });
  }

  async function flush() {
    trackElapsedTime();
    if (isFlushing || isStopped) return;

    const nextOpenMs = Math.round(openMs);
    const nextMouseActiveMs = Math.round(mouseActiveMs);
    const hasDocumentDelta = shouldTrackDocument && (
      nextOpenMs > lastSentDocumentOpenMs || nextMouseActiveMs > lastSentDocumentMouseActiveMs
    );
    const hasUserDelta = shouldTrackUserPage && (
      nextOpenMs > lastSentUserOpenMs || nextMouseActiveMs > lastSentUserMouseActiveMs
    );
    const hasNewData = hasDocumentDelta || hasUserDelta;
    if (!hasNewData) return;

    isFlushing = true;
    try {
      if (hasDocumentDelta) {
        const trackingPayload = {
          ...initialTracking,
          documentType: documentType || initialTracking.documentType || null,
          pageOpenMs: nextOpenMs,
          mouseActiveMs: nextMouseActiveMs,
          updatedAt: new Date().toISOString(),
        };
        const payload = {
          others: {
            ...othersBase,
            [TRACKING_KEY]: trackingPayload,
          },
        };

        await documentService.updateDocument(documentId, payload);
        lastSentDocumentOpenMs = nextOpenMs;
        lastSentDocumentMouseActiveMs = nextMouseActiveMs;
        Object.assign(initialTracking, trackingPayload);
        othersBase[TRACKING_KEY] = { ...trackingPayload };
      }

      if (hasUserDelta) {
        const deltaOpenMs = Math.max(0, nextOpenMs - lastSentUserOpenMs);
        const deltaMouseActiveMs = Math.max(0, nextMouseActiveMs - lastSentUserMouseActiveMs);
        const dynamicContext = typeof getUserActivityContext === 'function'
          ? (getUserActivityContext() || {})
          : {};

        if (deltaOpenMs > 0 || deltaMouseActiveMs > 0) {
          await userActivityService.updatePageActivity({
            pageKey: normalizedPageKey,
            pageLabel: String(pageLabel || normalizedPageKey),
            pageOpenDeltaMs: deltaOpenMs,
            mouseActiveDeltaMs: deltaMouseActiveMs,
            lastPath: window.location.pathname || '',
            businessTitle: String(dynamicContext.businessTitle || '').trim(),
          });
        }

        lastSentUserOpenMs = nextOpenMs;
        lastSentUserMouseActiveMs = nextMouseActiveMs;
      }
    } catch (error) {
      console.warn('[activityTracker] Failed to flush activity metrics', {
        documentId,
        pageKey: normalizedPageKey || null,
        error: error?.message,
      });
    } finally {
      isFlushing = false;
    }
  }

  const onMouseActivity = () => {
    lastMouseActivityAt = Date.now();
  };

  const onVisibilityChange = () => {
    trackElapsedTime();
    if (document.visibilityState === 'hidden') {
      void flush();
    }
  };

  const onPageExit = () => {
    trackElapsedTime();
    void flush();
  };

  const tickInterval = window.setInterval(trackElapsedTime, tickMs);
  const flushInterval = window.setInterval(() => {
    void flush();
  }, flushMs);
  emitUpdate(true);

  window.addEventListener('mousemove', onMouseActivity, { passive: true });
  window.addEventListener('mousedown', onMouseActivity, { passive: true });
  window.addEventListener('wheel', onMouseActivity, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageExit);
  window.addEventListener('beforeunload', onPageExit);

  return function stop() {
    if (isStopped) return;
    window.clearInterval(tickInterval);
    window.clearInterval(flushInterval);
    window.removeEventListener('mousemove', onMouseActivity);
    window.removeEventListener('mousedown', onMouseActivity);
    window.removeEventListener('wheel', onMouseActivity);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageExit);
    window.removeEventListener('beforeunload', onPageExit);
    trackElapsedTime();
    void flush();
    isStopped = true;
  };
}
