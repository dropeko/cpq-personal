import { documentService } from './services/documentService.js';
import { router, HOME_PATH } from './router.js';
import { state } from './state/qqpsimplificada/index.js';
import { insertContent } from './utils/dom.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { HeaderView } from './views/shared/HeaderView.js';
import { ActionsView } from './views/shared/ActionsView.js';
import { SaveAsModalView } from './views/shared/SaveAsModalView.js';
import { NewVersionModalView } from './views/shared/NewVersionModalView.js';
import { DuplicateQuoteModalView } from './views/shared/DuplicateQuoteModalView.js';
import { InteractionNotesView } from './views/shared/InteractionNotesView.js';
import { QqpSimplificadaView } from './views/qqpsimplificada/QqpSimplificadaView.js';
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

  state.loadQqpSimplificada(documentData);
  startPageActivityTracking({
    pageKey: 'qqpsimplificada',
    pageLabel: 'QQP simplificada',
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
  QqpSimplificadaView.initialize(state);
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
