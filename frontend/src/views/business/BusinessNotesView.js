import { businessService } from '../../services/businessService.js';
import { lessonService } from '../../services/lessonService.js';
import { createInteractionNotesView } from '../shared/InteractionNotesCore.js';

let standaloneCache = [];

function isStandaloneContext(context) {
  return Boolean(context?.standaloneLesson);
}

function resolveBusinessIdForUploads(context) {
  if (!context || typeof context !== 'object') return '';
  const resolvedAssignment = typeof context.assignmentResolver === 'function'
    ? String(context.assignmentResolver() || '').trim()
    : '';
  return String(
    context.businessId
    || context?.business?._id
    || context?._id
    || context.assignmentBusinessId
    || resolvedAssignment
    || ''
  ).trim();
}

function isLessonNote(note) {
  if (!note || typeof note !== 'object') return false;
  if (note.isLesson === true) return true;
  if (note.lesson === true) return true;
  if (note.tag === 'lesson') return true;
  if (note.type === 'lesson') return true;
  return false;
}

function hasClassification(note) {
  const classification = note?.classification;
  if (!classification || typeof classification !== 'object') return false;
  const categoria = String(classification.categoria || '').trim();
  const subCategoria = String(classification.sub_categoria || '').trim();
  return Boolean(categoria && subCategoria);
}

function shouldClassifyNotes(list = []) {
  const notes = Array.isArray(list) ? list : [];
  return notes.some((note) => {
    if (!isLessonNote(note)) return false;
    if (hasClassification(note)) return false;
    const content = String(note?.content || note?.text || '').trim();
    return Boolean(content);
  });
}

function buildEmptyClassificationReport() {
  return {
    status: 'skipped',
    attempts: 0,
    success: 0,
    failed: 0,
    errors: [],
    raw_responses: [],
    error_details: [],
  };
}

function mergeClassificationReport(target, source) {
  if (!source || typeof source !== 'object') return;
  if (source.status) {
    target.status = source.status;
  }
  target.attempts += Number(source.attempts || 0);
  target.success += Number(source.success || 0);
  target.failed += Number(source.failed || 0);
  const errors = Array.isArray(source.errors) ? source.errors.filter(Boolean) : [];
  errors.forEach((err) => target.errors.push(String(err)));
  if (!Array.isArray(target.error_details)) {
    target.error_details = [];
  }
  const errorDetails = Array.isArray(source.error_details) ? source.error_details : [];
  errorDetails.forEach((detail) => {
    if (!detail || typeof detail !== 'object') return;
    target.error_details.push({
      error: String(detail.error || ''),
      raw_response: String(detail.raw_response || ''),
    });
  });
  if (!Array.isArray(target.raw_responses)) {
    target.raw_responses = [];
  }
  const raw = source.raw_response || source.raw_responses;
  if (Array.isArray(raw)) {
    raw.filter(Boolean).forEach((item) => target.raw_responses.push(String(item)));
  } else if (raw) {
    target.raw_responses.push(String(raw));
  }
}

function resolveReportStatus(report) {
  if (report?.status) return report.status;
  const success = Number(report?.success || 0);
  const failed = Number(report?.failed || 0);
  const attempts = Number(report?.attempts || 0);
  if (success > 0 && failed > 0) return 'partial';
  if (success > 0) return 'success';
  if (failed > 0) return 'error';
  if (attempts === 0) return 'skipped';
  return 'unknown';
}

function notifyClassification(report) {
  return;
}

function getStandaloneId(note) {
  return String(note?.lessonId || note?._id || '').trim();
}

async function persistStandaloneNotes(nextList = [], context) {
  const previous = standaloneCache;
  const normalized = Array.isArray(nextList) ? nextList : [];
  const needsAi = shouldClassifyNotes(normalized.filter((note) => !getStandaloneId(note)));
  const classificationReport = buildEmptyClassificationReport();
  const isSimpleEntry = Boolean(context?.ui?.simpleLessonEntry);
  const assignmentBusinessId = typeof context?.assignmentResolver === 'function'
    ? String(context.assignmentResolver() || '').trim()
    : String(context?.assignmentBusinessId || '').trim();

  const prevIds = new Set(previous.map(getStandaloneId).filter(Boolean));
  const nextIds = new Set(normalized.map(getStandaloneId).filter(Boolean));
  const removed = previous.filter(note => {
    const id = getStandaloneId(note);
    return id && !nextIds.has(id);
  });

  for (const note of removed) {
    const id = getStandaloneId(note);
    if (id) {
      await lessonService.deleteLesson(id);
    }
  }

  const created = [];
  let aiStarted = false;
  try {
    if (needsAi) {
      view.setAiStatus('Interpretando licao pela IA...', 'loading');
      aiStarted = true;
    }
    if (assignmentBusinessId) {
      const newNotes = normalized.filter((note) => !getStandaloneId(note));
      if (newNotes.length) {
        const business = await businessService.getById(assignmentBusinessId);
        const interactionNotes = Array.isArray(business?.interactionNotes) ? business.interactionNotes : [];
        const appended = [
          ...interactionNotes,
          ...newNotes.map((note) => ({
            id: note?.id,
            author: note?.author || '',
            content: note?.content || '',
            createdAt: note?.createdAt || '',
            isLesson: true,
            attachments: Array.isArray(note?.attachments) ? note.attachments : [],
          })),
        ];
        await businessService.updateBusiness(assignmentBusinessId, { interactionNotes: appended });
      }
      created.push(...previous);
    } else {
      for (const note of normalized) {
        const id = getStandaloneId(note);
        if (id) {
          created.push(note);
          continue;
        }
        const payload = {
          content: note?.content || '',
          author: note?.author || '',
          createdAt: note?.createdAt || '',
          attachments: Array.isArray(note?.attachments) ? note.attachments : [],
        };
        const result = await lessonService.createLesson(payload);
        mergeClassificationReport(classificationReport, result?.classification_report);
        created.push({
          ...note,
          lessonId: result?._id || result?.id || id,
          createdAt: result?.createdAt || note?.createdAt,
          author: result?.author || note?.author,
          classification: result?.classification || note?.classification,
        });
      }
    }
  } finally {
    if (aiStarted) {
      view.setAiStatus('');
    }
  }

  if (isSimpleEntry) {
    view.setAiStatus('Licao registrada com sucesso.', 'success');
    setTimeout(() => {
      view.close();
      view.setAiStatus('');
    }, 900);
  }
  standaloneCache = created.map(item => ({ ...item }));
  return { notes: created, context: { ...context, lessons: created } };
}

const view = createInteractionNotesView({
  selectors: {
    modal: 'businessNotesModal',
    feed: 'businessInteractionFeed',
    input: 'businessInteractionInput',
    addBtn: 'businessInteractionAdd',
    closeBtn: 'businessNotesClose',
    closeFooterBtn: 'businessNotesCloseFooter',
    count: 'businessNotesCount',
    badge: 'businessInteractionBadge',
    lessonToggle: 'businessInteractionLessonToggle',
    micBtn: 'businessInteractionMicBtn',
    attachments: 'businessInteractionAttachments',
    uploadStatus: 'businessInteractionUploadStatus',
  },
  getSources: (context) => {
    if (isStandaloneContext(context)) {
      const list = Array.isArray(context?.lessons) ? context.lessons : [];
      return [{ list, prefix: 'lesson', forceLesson: true }];
    }
    const business = context?.business || context || {};
    return [
      { list: business?.interactionNotes || business?.others?.interactionNotes, prefix: 'interaction' },
      { list: business?.lessonsLearned || business?.others?.lessonsLearned, prefix: 'lesson', forceLesson: true },
    ];
  },
  persistNotes: async (nextList, context) => {
    if (isStandaloneContext(context)) {
      return persistStandaloneNotes(nextList, context);
    }
    const businessId = context?.businessId || context?.business?._id || context?._id;
    if (!businessId) {
      return { notes: nextList, context };
    }
    const isSimpleEntry = Boolean(context?.ui?.simpleLessonEntry);
    const needsAi = shouldClassifyNotes(nextList);
    let aiStarted = false;
    try {
      if (needsAi) {
        view.setAiStatus('Interpretando licao pela IA...', 'loading');
        aiStarted = true;
      }
      const updated = await businessService.updateBusiness(businessId, { interactionNotes: nextList });
      if (isSimpleEntry) {
        view.setAiStatus('Licao registrada com sucesso.', 'success');
        setTimeout(() => {
          view.close();
          view.setAiStatus('');
        }, 900);
      }
      return {
        notes: updated?.interactionNotes || nextList,
        context: { businessId, business: updated },
      };
    } finally {
      if (aiStarted) {
        view.setAiStatus('');
      }
    }
  },
  onSaved: ({ context }) => {
    const businessId = context?.businessId || context?.business?._id || context?._id;
    if (!businessId && !isStandaloneContext(context)) return;
    window.dispatchEvent(new CustomEvent('interaction-notes-updated', {
      detail: { businessId: businessId || null, standalone: isStandaloneContext(context) }
    }));
  },
  getUploadContext: (context) => ({
    businessId: resolveBusinessIdForUploads(context),
  }),
});

export const BusinessNotesView = {
  initialize({ businessId, business, context } = {}) {
    const openBtn = document.getElementById('businessNotesBtn');
    const resolvedContext = context || { businessId, business };
    if (isStandaloneContext(resolvedContext)) {
      const lessons = Array.isArray(resolvedContext.lessons) ? resolvedContext.lessons : [];
      standaloneCache = lessons.map(item => ({ ...item }));
    }
    view.initialize({
      context: resolvedContext,
      openButtons: openBtn ? [openBtn] : [],
    });
  },
  setBusiness({ businessId, business } = {}) {
    view.setContext({ businessId, business });
  },
  setContext(context = {}) {
    if (isStandaloneContext(context)) {
      const lessons = Array.isArray(context.lessons) ? context.lessons : [];
      standaloneCache = lessons.map(item => ({ ...item }));
    }
    view.setContext(context);
  },
  setLessonFlag(isLesson) {
    view.setLessonFlag(isLesson);
  },
  open() {
    view.open();
  },
  close() {
    view.close();
  },
};
