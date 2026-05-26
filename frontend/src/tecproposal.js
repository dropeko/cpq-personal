import { documentService } from './services/documentService.js';
import { router, HOME_PATH } from './router.js';
import { state } from './state/tecproposal/index.js';
import { ActionsView } from './views/shared/ActionsView.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { AccessModalView } from './views/shared/AccessModalView.js';
import { NewVersionModalView } from './views/shared/NewVersionModalView.js';
import { SaveAsModalView } from './views/shared/SaveAsModalView.js';
import { DuplicateQuoteModalView } from './views/shared/DuplicateQuoteModalView.js';
import { ProposalView } from './views/proposal/ProposalView.js';
import { HeaderView } from './views/shared/HeaderView.js';
import { insertContent } from './utils/dom.js';
import { InteractionNotesView } from './views/shared/InteractionNotesView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

/**
 * Função principal que inicializa a aplicação v3.
 */
async function boot() {
  // A primeira coisa a fazer é verificar se o usuário tem permissão para estar aqui.
  router.initialize();

  // Verifica se há um ID de cotação na URL para carregar os dados
  const urlParams = new URLSearchParams(window.location.search);
  const documentId = urlParams.get('id');

  if (documentId) {
    console.log(`[boot] Tec Proposal ID found in URL: ${documentId}. Loading document data...`);
    const documentData = await documentService.getById(documentId);
    // console.log('[boot] Fetched document data:', documentData);
    if (documentData) {
      state.loadTecProposal(documentData);
      startPageActivityTracking({
        pageKey: 'tecproposal',
        pageLabel: 'Proposta técnica',
        documentId: documentData._id,
        documentType: documentData.type,
        getActivityContext: () => ({
          businessTitle: String(documentData?.business?.title || '').trim(),
        }),
        initialOthers: documentData.others,
        counterMode: 'admin',
      });
    } else {
      console.warn(`[boot] No document data found for ID: ${documentId}`);
      window.location.href = HOME_PATH;
    }
  } else {
    console.log('[boot] No Tec Proposal ID in URL. Redirecting to home.');
    window.location.href = HOME_PATH;
    return;
  }
  SidebarView.initialize();
  HeaderView.initialize(state);
  ActionsView.initialize(state);
  SaveAsModalView.initialize(state);
  NewVersionModalView.initialize(state);
  DuplicateQuoteModalView.initialize(state);
  AccessModalView.initialize(state);
  InteractionNotesView.initialize(state);
  ProposalView.initialize();
  await state.initialize(); // O estado é inicializado por último para disparar a primeira renderização
}

Promise.all([
  insertContent('page-header', 'shared/header.html'),
  insertContent('sidebar-container', 'shared/sidebar.html'),
  insertContent('actions-bar', 'shared/actionbar.html'),
  insertContent('ratesModal', 'shared/ratesModal.html'),
  insertContent('interactionNotesModal', 'shared/interactionNotesModal.html'),
  insertContent('accessModal', 'shared/accessModal.html'),
  insertContent('newVersionModal', 'shared/newVersionModal.html'),
  insertContent('saveAsModal', 'shared/saveAsModal.html'),
  insertContent('duplicateQuoteModal', 'shared/duplicateQuoteModal.html'),
]).then(() => {
  boot();
});



