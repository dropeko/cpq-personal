import { apiService } from '/src/services/apiService.js';
import { initializeI18n, t } from '/src/i18n/index.js';

void initializeI18n();

const form = document.getElementById('forgot-password-form');
const messageDiv = document.getElementById('message');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = form.email.value.trim();
  messageDiv.textContent = '';

  try {
    await apiService.user('/forgot-password', {
      method: 'POST',
      body: { email },
    });
    messageDiv.textContent = t('auth.forgot_password.success');
  } catch (err) {
    messageDiv.textContent = err.message || t('auth.forgot_password.generic_error');
  }
});
