import { createInteractionNotesView } from './InteractionNotesCore.js';

function resolveNotesFromState(appState) {
  const snapshot = appState?.getState ? appState.getState() : appState;
  const version = snapshot?.versions?.[snapshot?.selectedVersionIndex ?? 0];
  if (Array.isArray(version?.interactionNotes)) return version.interactionNotes;
  const legacy = version?.others?.interactionNotes;
  return Array.isArray(legacy) ? legacy : [];
}

let view = null;
let delegateBound = false;
let refreshBound = false;

function bindOpenDelegate() {
  if (delegateBound) return;
  document.addEventListener('click', (event) => {
    const target = event.target?.closest?.('.js-open-notes');
    if (!target) return;
    event.preventDefault();
    view?.open();
  });
  delegateBound = true;
}

function bindRefreshListener() {
  if (refreshBound) return;
  window.addEventListener('interaction-notes-refresh', () => {
    view?.refreshBadges?.();
  });
  refreshBound = true;
}

function getView(appState) {
  if (view) return view;
  view = createInteractionNotesView({
    selectors: {
      modal: 'interactionNotesModal',
      feed: 'interactionNotesFeed',
      input: 'interactionNotesInput',
      addBtn: 'interactionNotesAdd',
      closeBtn: 'interactionNotesClose',
      closeFooterBtn: 'interactionNotesCloseFooter',
      count: 'interactionNotesCount',
      badge: '.interaction-notes-badge',
      lessonToggle: 'interactionNotesLessonToggle',
      micBtn: 'interactionNotesMicBtn',
      attachments: 'interactionNotesAttachments',
      uploadStatus: 'interactionNotesUploadStatus',
    },
    getSources: (stateRef) => ([
      { list: resolveNotesFromState(stateRef), prefix: 'interaction' },
    ]),
    persistNotes: (nextList, stateRef) => {
      if (stateRef?.setInteractionNotes) {
        stateRef.setInteractionNotes(nextList);
      }
      return { notes: nextList, context: stateRef };
    },
    subscribe: (listener) => {
      if (appState?.subscribe) {
        appState.subscribe(listener);
      }
    },
  });
  return view;
}

export const InteractionNotesView = {
  initialize(appState) {
    const resolvedState = appState || window.state;
    getView(resolvedState).initialize({ context: resolvedState, openButtons: [] });
    bindOpenDelegate();
    bindRefreshListener();
  },
  open() {
    view?.open();
  },
  close() {
    view?.close();
  },
};
