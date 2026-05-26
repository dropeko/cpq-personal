import { businessService } from '../../services/businessService.js';

export const NewBusinessModalView = {
  initialize() {
    const wizard = document.getElementById('createWizard');
    const openBtn = document.getElementById('newBusinessBtn');
    const cancelBtn = document.getElementById('wizardCancelBtn');
    const form = document.getElementById('simpleWizardForm');
    const yearInput = document.getElementById('wizardYear');

    // Set default date to today
    if (yearInput) {
      yearInput.value = new Date().toISOString().split('T')[0];
    }

    // Show wizard
    if (openBtn && wizard) {
      openBtn.addEventListener('click', () => {
        wizard.classList.remove('wizard-hide');
        // Reset date to today when opening
        if (yearInput) {
          yearInput.value = new Date().toISOString().split('T')[0];
        }
      });
    }

    // Hide wizard on cancel
    if (cancelBtn && wizard) {
      cancelBtn.addEventListener('click', () => {
        wizard.classList.add('wizard-hide');
        form?.reset();
      });
    }

    // Hide wizard when clicking outside the panel
    if (wizard) {
      wizard.addEventListener('click', (e) => {
        if (e.target === wizard) {
          wizard.classList.add('wizard-hide');
          form?.reset();
        }
      });
    }

    // Handle form submit
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const client = document.getElementById('wizardClient').value.trim();
        const title = document.getElementById('wizardTitleInput').value.trim();
        const year = document.getElementById('wizardYear').value.trim();
        const description = document.getElementById('wizardDescription').value.trim();

        try {
          const payload = { client, title, year, description };
          const newBusiness = await businessService.createBusiness(payload);
          alert('Negócio criado com sucesso!');
          wizard.classList.add('wizard-hide');
          form.reset();
          window.location.href = `/public/business.html?id=${newBusiness._id}`;
        } catch (error) {
          alert('Não foi possível criar a nova proposta. Tente novamente.');
          console.error(error);
        }
      });
    }
  }
};