import { authService } from './authService.js';
import { startDocumentActivityTracker } from './documentActivityTracker.js';
import { createActivityCounterUpdater } from '../utils/activityCounter.js';

const FLOATING_COUNTER_ID = 'globalActivityCounter';

function createFloatingCounterElement() {
  if (typeof document === 'undefined') return null;
  const existing = document.getElementById(FLOATING_COUNTER_ID);
  if (existing) return existing;

  const element = document.createElement('div');
  element.id = FLOATING_COUNTER_ID;
  element.className = 'activity-counter activity-counter-floating';
  element.setAttribute('aria-live', 'polite');
  document.body.appendChild(element);
  return element;
}

function resolveCounterElement(counterElementId, showCounter) {
  if (!showCounter || typeof document === 'undefined') return null;
  const elementId = String(counterElementId || '').trim();
  if (elementId) {
    const existing = document.getElementById(elementId);
    if (existing) return existing;
  }
  return createFloatingCounterElement();
}

export function startPageActivityTracking({
  pageKey,
  pageLabel,
  documentId,
  documentType,
  getActivityContext = null,
  initialOthers = {},
  counterMode = 'admin',
  counterElementId = 'activityCounter',
} = {}) {
  const normalizedPageKey = String(pageKey || '').trim();
  if (!normalizedPageKey) return () => {};

  const isAdmin = authService.isAdmin();
  const showCounter = counterMode === 'always' || (counterMode === 'admin' && isAdmin);
  const counterElement = resolveCounterElement(counterElementId, showCounter);
  const onUpdate = showCounter ? createActivityCounterUpdater(counterElement) : null;

  return startDocumentActivityTracker({
    documentId,
    documentType,
    pageKey: normalizedPageKey,
    pageLabel: String(pageLabel || normalizedPageKey),
    persistUserActivity: true,
    getUserActivityContext: getActivityContext,
    initialOthers,
    onUpdate,
  });
}
