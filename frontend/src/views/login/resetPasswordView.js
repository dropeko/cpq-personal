import { apiService } from '/src/services/apiService.js';
import { initializeI18n, t } from '/src/i18n/index.js';

void initializeI18n();

const form = document.getElementById('reset-password-form');
const messageDiv = document.getElementById('message');

const params = new URLSearchParams(window.location.search);
const token = params.get('token');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  messageDiv.textContent = '';

  const password = form.password.value;
  const confirmPassword = form.confirmPassword.value;

  if (!password || !confirmPassword) {
    messageDiv.textContent = t('auth.reset_password.missing_fields');
    return;
  }

  if (password !== confirmPassword) {
    messageDiv.textContent = t('auth.reset_password.mismatch_password');
    return;
  }

  if (!token) {
    messageDiv.textContent = t('auth.reset_password.invalid_token');
    return;
  }

  try {
    await apiService.user('/reset-password', {
      method: 'POST',
      body: { token, password },
    });
    messageDiv.textContent = t('auth.reset_password.success');
    setTimeout(() => {
      window.location.href = '/public/login.html';
    }, 2000);
  } catch (err) {
    messageDiv.textContent = err.message || t('auth.reset_password.generic_error');
  }
});
