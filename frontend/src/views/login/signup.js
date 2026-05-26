import { apiService } from '/src/services/apiService.js';
import { router } from '../../router.js';
import { t } from '../../i18n/index.js';

const signupForm = document.getElementById('signup-form');
const errorMessageDiv = document.getElementById('error-message');
const confirmPasswordInput = document.getElementById('confirmPassword');

// Redirect authenticated users away from signup page.
router.initialize();

// Block paste in confirm password for validation consistency.
confirmPasswordInput.addEventListener('paste', (e) => e.preventDefault());
confirmPasswordInput.addEventListener('contextmenu', (e) => e.preventDefault());
confirmPasswordInput.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
    e.preventDefault();
  }
});

signupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorMessageDiv.textContent = '';

  const firstName = signupForm.firstName.value.trim();
  const lastName = signupForm.lastName.value.trim();
  const email = signupForm.email.value.trim();
  const password = signupForm.password.value;
  const confirmPassword = signupForm.confirmPassword.value;
  const signupButton = signupForm.querySelector('button');

  if (!firstName || !lastName || !email || !password) {
    errorMessageDiv.textContent = t('auth.signup.missing_fields');
    return;
  }

  if (password !== confirmPassword) {
    errorMessageDiv.textContent = t('auth.signup.mismatch_password');
    return;
  }

  try {
    signupButton.disabled = true;
    signupButton.textContent = t('auth.signup.submit_loading');

    const response = await apiService.user('/signup', {
      method: 'POST',
      body: { firstName, lastName, email, password },
    });

    if (response.isConfirmed) {
      alert(t('auth.signup.success_confirmed'));
      window.location.href = '/public/login.html';
    } else {
      alert(t('auth.signup.success_unconfirmed'));
      window.location.href = `/public/confirm_email.html?email=${encodeURIComponent(email)}`;
    }
  } catch (error) {
    console.error('Erro no cadastro:', error);
    errorMessageDiv.textContent = error.message || t('auth.signup.generic_error');
    signupButton.disabled = false;
    signupButton.textContent = t('auth.signup.submit');
  }
});
