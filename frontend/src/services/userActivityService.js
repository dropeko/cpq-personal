import { apiService } from './apiService.js';

async function updatePageActivity({
  pageKey,
  pageLabel,
  pageOpenDeltaMs = 0,
  mouseActiveDeltaMs = 0,
  lastPath = '',
  businessTitle = '',
} = {}) {
  const normalizedPageKey = String(pageKey || '').trim();
  if (!normalizedPageKey) return null;

  const payload = {
    pageKey: normalizedPageKey,
    pageLabel: String(pageLabel || normalizedPageKey).trim(),
    pageOpenDeltaMs: Number(pageOpenDeltaMs) || 0,
    mouseActiveDeltaMs: Number(mouseActiveDeltaMs) || 0,
    lastPath: String(lastPath || '').trim(),
    businessTitle: String(businessTitle || '').trim(),
  };

  return apiService.user('/activity/page', {
    method: 'PUT',
    body: payload,
  });
}

async function getAdminActivityReport() {
  return apiService.user('/admin/activity-report', { method: 'GET' });
}

async function getAdminActivityLog(limit = 500) {
  const safeLimit = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.round(Number(limit)) : 500;
  return apiService.user(`/admin/activity-log?limit=${safeLimit}`, { method: 'GET' });
}

export const userActivityService = {
  updatePageActivity,
  getAdminActivityReport,
  getAdminActivityLog,
};
