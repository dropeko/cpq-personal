import { documentService } from './services/documentService.js';
import { startPageActivityTracking } from './services/pageActivityService.js';
import { router, HOME_PATH } from './router.js';
import { state } from './state/cronogram/index.js';
import { insertContent } from './utils/dom.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { HeaderView } from './views/shared/HeaderView.js';
import { CronogramControlsView } from './views/cronogram/CronogramControlsView.js'; // <-- cronogram.html only
import { CronogramView } from './views/cronogram/CronogramView.js'; // <-- cronogram.html only
import { ActionsView } from './views/shared/ActionsView.js';
import { LaborSummaryView } from './views/histogram/LaborSummaryView.js'; // <-- results.html only
import { LogisticsSummaryView } from './views/histogram/LogisticsSummaryView.js'; // <-- results.html only
import { OtherCostsView } from './views/histogram/OtherCostsView.js'; // <-- results.html only
import { GeneralLogisticsView } from './views/histogram/GeneralLogisticsView.js'; // <-- results.html only
import { FinalTotalsView } from './views/histogram/FinalTotalsView.js'; // <-- results.html only
import { SaleCostView } from './views/histogram/SaleCostView.js'; // <-- results.html only
import { MarginView } from './views/histogram/MarginView.js'; // <-- results.html only
import { LogisticsModalView } from './views/histogram/LogisticsModalView.js';
import { FunctionSearchModalView } from './views/histogram/FunctionSearchModalView.js';
import { RowSettingsModalView } from './views/histogram/RowSettingsModalView.js';
import { TaskModalView } from './views/cronogram/TaskModalView.js';
import { SaveAsModalView } from './views/shared/SaveAsModalView.js';
import { NewVersionModalView } from './views/shared/NewVersionModalView.js';
import { DuplicateQuoteModalView } from './views/shared/DuplicateQuoteModalView.js';
import { RatesModalView } from './views/shared/RatesModalView.js';
import { AccessModalView } from './views/shared/AccessModalView.js';
import { BdiModalView } from './views/histogram/BdiModalView.js';
import { LogisticsWebhookView } from './views/shared/LogisticsWebhookView.js';
import { InteractionNotesView } from './views/shared/InteractionNotesView.js';

function nowMs() {
  return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
}

function logSpan(label, start) {
  const elapsed = Math.round(nowMs() - start);
  console.info(`[boot] ${label}: ${elapsed}ms`);
}

/**
 * Função principal que inicializa a aplicação v3.
 */
async function boot() {
  const bootStart = nowMs();
  // A primeira coisa a fazer é verificar se o usuário tem permissão para estar aqui.
  const routerStart = nowMs();
  router.initialize();
  logSpan('router.initialize', routerStart);

  // Verifica se há um ID de cotação na URL para carregar os dados
  const urlParams = new URLSearchParams(window.location.search);
  const cronogramId = urlParams.get('id');

  if (cronogramId) {
    console.log(`[boot] Cronogram ID found in URL: ${cronogramId}. Loading cronogram data...`);
    const fetchStart = nowMs();
    const cronogramData = await documentService.getById(cronogramId);
    logSpan('documentService.getById', fetchStart);
    // console.log('[boot] Fetched cronogram data:', cronogramData);
    if (cronogramData) {
      const loadStart = nowMs();
      state.loadCronogram(cronogramData);
      logSpan('state.loadCronogram', loadStart);
      startPageActivityTracking({
        pageKey: 'cronogram',
        pageLabel: 'Cronograma',
        documentId: cronogramData._id,
        documentType: cronogramData.type,
        getActivityContext: () => ({
          businessTitle: String(cronogramData?.business?.title || '').trim(),
        }),
        initialOthers: cronogramData.others,
        counterMode: 'always',
      });
    } else {
      console.warn(`[boot] No cronogram data found for ID: ${cronogramId}`);
      window.location.href = HOME_PATH;
    }
  } else {
    console.log('[boot] No Cronogram ID in URL. Redirecting to home.');
    window.location.href = HOME_PATH;
    return;
  }
  const viewsStart = nowMs();
  SidebarView.initialize();
  HeaderView.initialize(state);
  CronogramControlsView.initialize(state);
  CronogramView.initialize(state);
  ActionsView.initialize(state);
  LaborSummaryView.initialize(state);
  LogisticsSummaryView.initialize(state);
  OtherCostsView.initialize(state);
  GeneralLogisticsView.initialize(state);
  FinalTotalsView.initialize(state);
  SaleCostView.initialize(state);
  MarginView.initialize(state);
  LogisticsModalView.initialize(state);
  FunctionSearchModalView.initialize(state);
  RowSettingsModalView.initialize(state);
  TaskModalView.initialize(state);
  SaveAsModalView.initialize(state);
  NewVersionModalView.initialize(state);
  DuplicateQuoteModalView.initialize(state);
  RatesModalView.initialize(state);
  InteractionNotesView.initialize(state);
  AccessModalView.initialize(state);
  BdiModalView.initialize(state);
  LogisticsWebhookView.initialize();
  logSpan('views.initialize', viewsStart);
  const firstRenderStart = nowMs();
  const unsubscribe = state.subscribe(() => {
    logSpan('first render notify', firstRenderStart);
    unsubscribe();
  });
  const stateInitStart = nowMs();
  await state.initialize();
  logSpan('state.initialize', stateInitStart);
  logSpan('boot.total', bootStart);
}

const insertsStart = nowMs();
Promise.all([
  insertContent('sidebar-container', 'shared/sidebar.html'),
  insertContent('page-header', 'shared/header.html'),
  insertContent('actions-bar', 'shared/actionbar.html'),
  insertContent('results', 'shared/results.html'),
  insertContent('functionSearchModal', 'shared/functionSearchModal.html'),
  insertContent('rowSettingsModal', 'shared/functionsSettingsModal.html'),
  insertContent('rowLogModal', 'shared/logisticsModal.html'),
  insertContent('logisticsWebhookModal', 'shared/logisticsWebhookModal.html'),
  insertContent('taskModal', 'shared/cronogramTaskModal.html'),
  insertContent('saveAsModal', 'shared/saveAsModal.html'),
  insertContent('newVersionModal', 'shared/newVersionModal.html'),
  insertContent('duplicateQuoteModal', 'shared/duplicateQuoteModal.html'),
  insertContent('accessModal', 'shared/accessModal.html'),
  insertContent('ratesModal', 'shared/ratesModal.html'),
  insertContent('interactionNotesModal', 'shared/interactionNotesModal.html'),
  insertContent('bdiModal', 'shared/bdiModal.html'),
  // insertContent('secondBrainModal', 'shared/secondBrainModal.html'),
]).then(() => {
  logSpan('insertContent(all)', insertsStart);
  boot();
});


