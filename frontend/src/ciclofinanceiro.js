import { documentService } from './services/documentService.js';
import { businessService } from './services/businessService.js';
import { router, HOME_PATH } from './router.js';
import { state } from './state/ciclofinanceiro/index.js';
import { insertContent } from './utils/dom.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { HeaderView } from './views/shared/HeaderView.js';
import { ActionsView } from './views/shared/ActionsView.js';
import { SaveAsModalView } from './views/shared/SaveAsModalView.js';
import { NewVersionModalView } from './views/shared/NewVersionModalView.js';
import { DuplicateQuoteModalView } from './views/shared/DuplicateQuoteModalView.js';
import { InteractionNotesView } from './views/shared/InteractionNotesView.js';
import { CicloFinanceiroView } from './views/ciclofinanceiro/CicloFinanceiroView.js';
import { AccountControlMatrixView } from './views/business/AccountControlMatrixView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

async function boot() {
  router.initialize();

  const urlParams = new URLSearchParams(window.location.search);
  const documentId = urlParams.get('id');

  if (!documentId) {
    window.location.href = HOME_PATH;
    return;
  }

  const documentData = await documentService.getById(documentId);
  if (!documentData) {
    window.location.href = HOME_PATH;
    return;
  }

  const businessId = String(documentData?.business?._id || documentData?.business || '').trim();
  let business = null;
  let businessDocuments = [];
  if (businessId) {
    try {
      const businessResponse = await businessService.getById(businessId);
      if (businessResponse && businessResponse._id) {
        const { documents, ...businessData } = businessResponse;
        business = businessData;
        businessDocuments = Array.isArray(documents) ? documents : [];
      }
    } catch (error) {
      console.warn('[ciclofinanceiro] Falha ao carregar dados do negocio para matriz de contas', error);
    }
  }

  state.loadCicloFinanceiro(documentData);
  startPageActivityTracking({
    pageKey: 'ciclofinanceiro',
    pageLabel: 'Ciclo financeiro',
    documentId: documentData._id,
    documentType: documentData.type,
    getActivityContext: () => ({
      businessTitle: String(documentData?.business?.title || '').trim(),
    }),
    initialOthers: documentData.others,
    counterMode: 'admin',
  });

  SidebarView.initialize();
  HeaderView.initialize(state);
  ActionsView.initialize(state);
  CicloFinanceiroView.initialize(state);
  AccountControlMatrixView.initialize({
    businessId,
    business: business || documentData.business || null,
    documents: businessDocuments,
    onMatrixChange: (matrixSnapshot) => {
      state.setAccountControlMatrix({
        matrix: matrixSnapshot,
        referenceDate: business?.date || documentData?.date || '',
      });
    },
  });
  SaveAsModalView.initialize(state);
  NewVersionModalView.initialize(state);
  DuplicateQuoteModalView.initialize(state);
  InteractionNotesView.initialize(state);
  await state.initialize();
}

Promise.all([
  insertContent('sidebar-container', 'shared/sidebar.html'),
  insertContent('page-header', 'shared/header.html'),
  insertContent('actions-bar', 'shared/actionbar.html'),
  insertContent('saveAsModal', 'shared/saveAsModal.html'),
  insertContent('newVersionModal', 'shared/newVersionModal.html'),
  insertContent('duplicateQuoteModal', 'shared/duplicateQuoteModal.html'),
  insertContent('interactionNotesModal', 'shared/interactionNotesModal.html'),
]).then(() => {
  boot();
});
