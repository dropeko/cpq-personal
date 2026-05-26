import ptBR from './locales/pt-BR.js';
import enUS from './locales/en-US.js';
import esES from './locales/es-ES.js';

const DEFAULT_LOCALE = 'pt-BR';
const SUPPORTED_LOCALES = Object.freeze(['pt-BR', 'en-US', 'es-ES']);
const STORAGE_KEY = 'smartcpq.locale';
const SWITCHER_SELECTOR = '[data-locale-switcher]';
const I18N_SELECTOR = [
  '[data-i18n]',
  '[data-i18n-html]',
  '[data-i18n-placeholder]',
  '[data-i18n-title]',
  '[data-i18n-aria-label]',
  '[data-i18n-alt]',
  '[data-i18n-value]',
].join(',');

const dictionaries = {
  'pt-BR': ptBR,
  'en-US': enUS,
  'es-ES': esES,
};

let currentLocale = DEFAULT_LOCALE;
let initialized = false;
let observer = null;
const AUTO_KEY_PREFIX = 'auto.';
const AUTO_TRANSLATABLE_ATTRS = Object.freeze(['placeholder', 'title', 'aria-label', 'alt']);
const AUTO_SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']);
const autoTextSourceByNode = new WeakMap();
const autoAttrSourceByElement = new WeakMap();
let autoKeyBySourceText = new Map();

function canUseDOM() {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function normalizeLocale(locale) {
  const value = String(locale || '').trim();
  if (!value) return DEFAULT_LOCALE;

  const direct = SUPPORTED_LOCALES.find((item) => item.toLowerCase() === value.toLowerCase());
  if (direct) return direct;

  const languagePart = value.split('-')[0]?.toLowerCase();
  if (languagePart === 'en') return 'en-US';
  if (languagePart === 'pt') return 'pt-BR';
  if (languagePart === 'es') return 'es-ES';
  return DEFAULT_LOCALE;
}

function readStoredLocale() {
  if (!canUseDOM()) return DEFAULT_LOCALE;
  try {
    return normalizeLocale(window.localStorage.getItem(STORAGE_KEY));
  } catch (_) {
    return DEFAULT_LOCALE;
  }
}

function persistLocale(locale) {
  if (!canUseDOM()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch (_) {
    // Ignore storage write errors in restricted environments.
  }
}

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  if (Object.prototype.hasOwnProperty.call(obj, path)) return obj[path];
  return path.split('.').reduce((acc, part) => {
    if (acc && Object.prototype.hasOwnProperty.call(acc, part)) return acc[part];
    return undefined;
  }, obj);
}

function applyTemplateParams(message, params) {
  if (!params || typeof params !== 'object') return message;
  return String(message).replace(/\{([a-zA-Z0-9_]+)\}/g, (_, name) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) return String(params[name]);
    return `{${name}}`;
  });
}

function resolveTranslation(locale, key, params) {
  if (!key) return '';
  const fromLocale = getByPath(dictionaries[locale], key);
  const fromDefault = getByPath(dictionaries[DEFAULT_LOCALE], key);
  const raw = fromLocale ?? fromDefault ?? key;
  return applyTemplateParams(raw, params);
}

function getParams(node) {
  const raw = node?.dataset?.i18nParams;
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function isTranslatableElement(node) {
  return Boolean(node?.nodeType === Node.ELEMENT_NODE && node.matches?.(I18N_SELECTOR));
}

function setElementText(el, value) {
  el.textContent = value;
}

function setElementHtml(el, value) {
  el.innerHTML = value;
}

function normalizeAutoText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function rebuildAutoKeyBySourceText() {
  const dictionary = dictionaries[DEFAULT_LOCALE];
  const nextMap = new Map();
  if (!dictionary || typeof dictionary !== 'object') {
    autoKeyBySourceText = nextMap;
    return;
  }

  Object.entries(dictionary).forEach(([key, value]) => {
    if (!key.startsWith(AUTO_KEY_PREFIX) || typeof value !== 'string') return;
    const normalized = normalizeAutoText(value);
    if (!normalized || nextMap.has(normalized)) return;
    nextMap.set(normalized, key);
  });

  autoKeyBySourceText = nextMap;
}

function resolveAutoTranslation(sourceText) {
  if (currentLocale === DEFAULT_LOCALE) return sourceText;
  const normalized = normalizeAutoText(sourceText);
  if (!normalized) return sourceText;
  const key = autoKeyBySourceText.get(normalized);
  if (!key) return sourceText;
  const translated = resolveTranslation(currentLocale, key);
  return normalizeAutoText(translated) ? translated : sourceText;
}

function shouldSkipAutoElement(el) {
  if (!el || !el.tagName) return true;
  if (AUTO_SKIP_TAGS.has(el.tagName.toUpperCase())) return true;
  if (el.closest?.('[data-i18n-ignore-auto="true"]')) return true;
  return el.matches?.(I18N_SELECTOR) ?? false;
}

function getAutoSourceMapForElement(el) {
  const existing = autoAttrSourceByElement.get(el);
  if (existing) return existing;
  const created = Object.create(null);
  autoAttrSourceByElement.set(el, created);
  return created;
}

function applyAutoAttributeTranslations(root) {
  if (!root) return;

  const candidates = [];
  if (root.nodeType === Node.ELEMENT_NODE) candidates.push(root);
  if (root.querySelectorAll) {
    root.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach((el) => candidates.push(el));
  }

  candidates.forEach((el) => {
    if (shouldSkipAutoElement(el)) return;
    const sourceMap = getAutoSourceMapForElement(el);

    AUTO_TRANSLATABLE_ATTRS.forEach((attr) => {
      const currentValue = el.getAttribute(attr);
      if (!normalizeAutoText(currentValue)) return;

      if (currentLocale === DEFAULT_LOCALE || !normalizeAutoText(sourceMap[attr])) {
        sourceMap[attr] = currentValue;
      }

      const sourceValue = sourceMap[attr] || currentValue;
      const translatedValue = resolveAutoTranslation(sourceValue);
      if (translatedValue !== currentValue) {
        el.setAttribute(attr, translatedValue);
      }
    });
  });
}

function applyAutoTextTranslations(root) {
  const startNode = root?.nodeType === Node.DOCUMENT_NODE ? root.documentElement : root;
  if (!startNode || !document.createTreeWalker) return;

  const walker = document.createTreeWalker(startNode, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!normalizeAutoText(node?.textContent)) return NodeFilter.FILTER_REJECT;
      const parent = node.parentElement;
      if (!parent || shouldSkipAutoElement(parent)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  textNodes.forEach((node) => {
    const currentText = node.textContent || '';
    if (currentLocale === DEFAULT_LOCALE || !autoTextSourceByNode.has(node)) {
      autoTextSourceByNode.set(node, currentText);
    }

    const sourceText = autoTextSourceByNode.get(node) || currentText;
    const translated = resolveAutoTranslation(sourceText);
    if (translated !== currentText) {
      node.textContent = translated;
    }
  });
}

function applyAutoTranslations(root) {
  if (!canUseDOM() || !root || !autoKeyBySourceText.size) return;
  applyAutoAttributeTranslations(root);
  applyAutoTextTranslations(root);
}

function translateNode(el) {
  if (!el || !canUseDOM()) return;
  const params = getParams(el);

  if (el.dataset.i18n) {
    setElementText(el, resolveTranslation(currentLocale, el.dataset.i18n, params));
  }
  if (el.dataset.i18nHtml) {
    setElementHtml(el, resolveTranslation(currentLocale, el.dataset.i18nHtml, params));
  }
  if (el.dataset.i18nPlaceholder) {
    el.setAttribute('placeholder', resolveTranslation(currentLocale, el.dataset.i18nPlaceholder, params));
  }
  if (el.dataset.i18nTitle) {
    el.setAttribute('title', resolveTranslation(currentLocale, el.dataset.i18nTitle, params));
  }
  if (el.dataset.i18nAriaLabel) {
    el.setAttribute('aria-label', resolveTranslation(currentLocale, el.dataset.i18nAriaLabel, params));
  }
  if (el.dataset.i18nAlt) {
    el.setAttribute('alt', resolveTranslation(currentLocale, el.dataset.i18nAlt, params));
  }
  if (el.dataset.i18nValue) {
    el.setAttribute('value', resolveTranslation(currentLocale, el.dataset.i18nValue, params));
  }
}

function bindLocaleSwitchers(root = document) {
  if (!canUseDOM() || !root?.querySelectorAll) return;
  const switchers = root.querySelectorAll(SWITCHER_SELECTOR);
  switchers.forEach((switcher) => {
    switcher.value = currentLocale;
    if (switcher.dataset.i18nBound === '1') return;
    switcher.addEventListener('change', (event) => {
      const selected = event?.target?.value;
      setLocale(selected);
    });
    switcher.dataset.i18nBound = '1';
  });
}

export function applyTranslations(root = document) {
  if (!canUseDOM() || !root) return;

  if (isTranslatableElement(root)) translateNode(root);
  if (root.querySelectorAll) {
    root.querySelectorAll(I18N_SELECTOR).forEach((el) => translateNode(el));
  }
  applyAutoTranslations(root);
  bindLocaleSwitchers(root);
}

function startObserver() {
  if (!canUseDOM() || observer) return;
  observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return;
        applyTranslations(node);
      });
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

function resolveInitialLocale() {
  if (!canUseDOM()) return DEFAULT_LOCALE;
  const langParam = new URLSearchParams(window.location.search).get('lang');
  if (langParam) return normalizeLocale(langParam);
  return normalizeLocale(readStoredLocale() || document.documentElement.lang || window.navigator.language);
}

function applyDocumentLanguage(locale) {
  if (!canUseDOM()) return;
  document.documentElement.setAttribute('lang', locale);
}

function notifyLocaleChanged(locale) {
  if (!canUseDOM()) return;
  window.dispatchEvent(new CustomEvent('i18n:locale-changed', { detail: { locale } }));
}

export function getLocale() {
  return currentLocale;
}

export function t(key, params) {
  return resolveTranslation(currentLocale, key, params);
}

export function setLocale(locale, options = {}) {
  const next = normalizeLocale(locale);
  const shouldPersist = options.persist !== false;
  const changed = currentLocale !== next;

  currentLocale = next;
  applyDocumentLanguage(currentLocale);
  if (shouldPersist) persistLocale(currentLocale);
  applyTranslations(canUseDOM() ? document : null);
  if (changed) notifyLocaleChanged(currentLocale);

  return currentLocale;
}

async function loadAutoLocaleFile(locale) {
  if (!canUseDOM()) return;
  const path = `/public/locales/${locale}.auto.json`;
  try {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) return;
    const json = await response.json();
    const source = json?.translations && typeof json.translations === 'object'
      ? json.translations
      : (json && typeof json === 'object' ? json : null);
    if (!source) return;
    dictionaries[locale] = { ...dictionaries[locale], ...source };
  } catch (_) {
    // Auto files are optional. Ignore if not found.
  }
}

let initPromise = null;

export function initializeI18n() {
  if (!canUseDOM()) return Promise.resolve(DEFAULT_LOCALE);
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!initialized) {
      initialized = true;
      currentLocale = resolveInitialLocale();
      applyDocumentLanguage(currentLocale);
      persistLocale(currentLocale);
      startObserver();
    }

    await Promise.all(SUPPORTED_LOCALES.map((locale) => loadAutoLocaleFile(locale)));
    rebuildAutoKeyBySourceText();
    applyTranslations(document);
    notifyLocaleChanged(currentLocale);
    return currentLocale;
  })();

  return initPromise;
}

export { DEFAULT_LOCALE, SUPPORTED_LOCALES };
