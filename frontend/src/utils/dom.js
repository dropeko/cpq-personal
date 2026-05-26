import { applyTranslations } from '../i18n/index.js';

/**
 * Utility helpers for DOM selection and async HTML insertion.
 */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function insertContent(containerId, htmlPath) {
  return fetch(htmlPath)
    .then((res) => res.text())
    .then((html) => {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.innerHTML = html;
      applyTranslations(container);
    });
}
