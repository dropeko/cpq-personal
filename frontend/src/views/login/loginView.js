import { authService } from '/src/services/authService.js';
import { router, HOME_PATH } from '/src/router.js';
import { t } from '/src/i18n/index.js';

router.initialize();

const loginForm = document.getElementById('login-form');
const errorMessageDiv = document.getElementById('error-message');
const loginButton = loginForm.querySelector('button');

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorMessageDiv.textContent = '';

  const email = loginForm.email.value;
  const password = loginForm.password.value;

  try {
    loginButton.disabled = true;
    loginButton.textContent = t('auth.login.submit_loading');

    await authService.login(email, password);
    window.location.href = HOME_PATH;
  } catch (error) {
    const message = normalizeText(error?.message);
    if (message.includes('nao confirmado')) {
      window.location.href = `/public/confirm_email.html?email=${encodeURIComponent(email)}`;
    } else {
      errorMessageDiv.textContent = error.message || t('common.generic_error');
    }
    loginButton.disabled = false;
    loginButton.textContent = t('auth.login.submit');
  }
});
