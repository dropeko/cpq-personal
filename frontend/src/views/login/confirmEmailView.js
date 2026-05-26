import { apiService } from '../../services/apiService.js';
import { initializeI18n, t } from '../../i18n/index.js';

void initializeI18n();

const form = document.getElementById('confirm-email-form');
const errorMessage = document.getElementById('error-message');
const emailInput = document.getElementById('email');

const params = new URLSearchParams(window.location.search);
const emailFromUrl = params.get('email');
if (emailFromUrl) {
  emailInput.value = emailFromUrl;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorMessage.textContent = '';

  const email = emailInput.value.trim();
  const code = form.code.value.trim();

  try {
    const response = await apiService.user('/confirm-email', {
      method: 'POST',
      body: { email, code },
    });

    alert(response.message || t('auth.confirm_email.success'));
    window.location.href = '/public/login.html';
  } catch (err) {
    errorMessage.textContent = err.message || t('auth.confirm_email.invalid_code');
  }
});
