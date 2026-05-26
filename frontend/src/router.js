import { authService } from './services/authService.js';
import { initializeI18n } from './i18n/index.js';

void initializeI18n();

const LOGIN_PATH = '/public/login.html';
const SIGNUP_PATH = '/public/signup.html';
const HOME_PATH = '/public/dashboard.html';
const ALL_CLIENTS_PATH = '/public/all-clients.html';
const ALL_BUSINESS_PATH = '/public/all-business.html';
const OPERATIONS_PATH = '/public/operations.html';
const BILLING_PATH = '/public/faturamento.html';
const LESSONS_PATH = '/public/licoes-aprendidas.html';
const REPOSITORY_PATH = '/public/repository-explorer.html';
const HISTOGRAM_PATH = '/public/histogram.html';
const AUTH_PAGES = [LOGIN_PATH, SIGNUP_PATH];
const APP_PATH_PRIORITY = [HOME_PATH, ALL_CLIENTS_PATH, ALL_BUSINESS_PATH, OPERATIONS_PATH, BILLING_PATH, LESSONS_PATH, REPOSITORY_PATH];
const PUBLIC_GUEST_PAGES = [
  LOGIN_PATH,
  SIGNUP_PATH,
  '/public/confirm_email.html',
  '/public/forgot_password.html',
  '/public/reset_password.html',
];

function getFirstAccessibleAppPath() {
  for (const path of APP_PATH_PRIORITY) {
    if (authService.canAccessPath(path)) return path;
  }
  return '';
}

function redirectToHomeIfBlocked(currentPath) {
  if (!authService.canAccessPath(currentPath)) {
    const fallbackPath = getFirstAccessibleAppPath();
    if (!fallbackPath) {
      console.warn(`[Router] Access denied for path ${currentPath} and no accessible app path was found. Redirecting to login.`);
      authService.logout();
      return true;
    }
    console.warn(`[Router] Access denied for path ${currentPath}. Redirecting to ${fallbackPath}.`);
    window.location.href = fallbackPath;
    return true;
  }
  return false;
}

function initialize() {
  const isAuthenticated = authService.isAuthenticated();
  const currentPath = window.location.pathname;

  console.log(`[Router] Initializing. Path: ${currentPath}, Authenticated: ${isAuthenticated}`);

  if (!isAuthenticated && !PUBLIC_GUEST_PAGES.includes(currentPath)) {
    console.log('[Router] User not authenticated. Redirecting to login.');
    window.location.href = LOGIN_PATH;
    return;
  }

  if (isAuthenticated && AUTH_PAGES.includes(currentPath)) {
    const fallbackPath = getFirstAccessibleAppPath() || HOME_PATH;
    console.log('[Router] User already authenticated. Redirecting to app.');
    window.location.href = fallbackPath;
    return;
  }

  if (!isAuthenticated) return;

  const blockedFromCache = !authService.canAccessPath(currentPath);
  if (blockedFromCache) {
    void authService.refreshUserMeta()
      .then(() => {
        redirectToHomeIfBlocked(currentPath);
      })
      .catch(() => {
        redirectToHomeIfBlocked(currentPath);
      });
    return;
  }

  void authService.refreshUserMeta()
    .then(() => {
      redirectToHomeIfBlocked(currentPath);
    })
    .catch((error) => {
      console.warn('[Router] Could not refresh user permissions from API', error);
    });
}

export { HOME_PATH, HISTOGRAM_PATH, LOGIN_PATH, SIGNUP_PATH };
export const router = { initialize };

