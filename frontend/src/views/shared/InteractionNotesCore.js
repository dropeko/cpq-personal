import { authService } from '../../services/authService.js';
import { apiService } from '../../services/apiService.js';

const DEFAULT_NOTE_PREFIX = 'note';
const ATTACHMENT_BASE_URL = resolveAttachmentBaseUrl();
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function resolveAttachmentBaseUrl() {
  if (typeof window === 'undefined') return '';
  const globalOverride = window.__CPQ_API_BASE_URL || window.__API_BASE_URL;
  if (typeof globalOverride === 'string' && globalOverride.trim()) {
    return globalOverride.trim().replace(/\/+$/, '');
  }

  const { protocol, hostname, port, origin } = window.location;
  const isLoopbackHost = hostname === 'localhost'
    || hostname === '127.0.0.1'
    || hostname === '[::1]';

  if (port === '8080') {
    return isLoopbackHost
      ? `${protocol}//${hostname}:3000`
      : `${origin}/api`;
  }

  if (port === '3000') {
    return origin;
  }

  return `${origin}/api`;
}

function resolveBadgeElements(selector) {
  if (!selector) return [];
  const selectors = Array.isArray(selector) ? selector : [selector];
  const elements = [];
  selectors.forEach((value) => {
    const raw = String(value || '').trim();
    if (!raw) return;
    if (raw.startsWith('.') || raw.startsWith('#') || raw.startsWith('[')) {
      elements.push(...document.querySelectorAll(raw));
      return;
    }
    const byId = document.getElementById(raw);
    if (byId) {
      elements.push(byId);
      return;
    }
    elements.push(...document.querySelectorAll(raw));
  });
  return elements;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR');
}

function buildStableId(prefix, note, index) {
  const existing = String(note?.id || '').trim();
  if (existing) return existing;
  const rawDate = note?.createdAt || note?.date || note?.created_at;
  if (rawDate) {
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) {
      return `${prefix}_${parsed.getTime()}_${index + 1}`;
    }
  }
  return `${prefix}_legacy_${index + 1}`;
}

function resolveIsLesson(note) {
  if (!note || typeof note !== 'object') return false;
  if (note.isLesson === true) return true;
  if (note.lesson === true) return true;
  if (note.tag === 'lesson') return true;
  if (note.type === 'lesson') return true;
  return false;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  const precision = size >= 10 || unitIndex === 0 ? 0 : 1;
  return `${size.toFixed(precision)} ${units[unitIndex]}`;
}

function normalizeAttachments(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((attachment) => {
    if (!attachment) return null;
    if (typeof attachment === 'string') {
      return { type: 'image', url: attachment };
    }
    const url = attachment.url || attachment.path || attachment.href || '';
    if (!url) return null;
    const mime = attachment.mime || attachment.mimetype || '';
    const type = attachment.type || (String(mime).startsWith('image/') ? 'image' : 'file');
    return {
      type,
      url,
      name: attachment.name || attachment.filename || '',
      size: attachment.size || 0,
      mime,
    };
  }).filter(Boolean);
}

function resolveAttachmentUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const normalizedUrl = url.startsWith('/') ? url : `/${url}`;
  if (ATTACHMENT_BASE_URL.endsWith('/api') && normalizedUrl.startsWith('/api/')) {
    return `${ATTACHMENT_BASE_URL}${normalizedUrl.slice(4)}`;
  }
  return `${ATTACHMENT_BASE_URL}${normalizedUrl}`;
}

function isImageAttachment(attachment) {
  if (!attachment) return false;
  if (attachment.type === 'image') return true;
  const mime = String(attachment.mime || '');
  if (mime.startsWith('image/')) return true;
  const url = String(attachment.url || '');
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(url);
}

function normalizeList(raw, prefix, forceLesson = false) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((note, index) => {
    const id = buildStableId(prefix, note, index);
    const isLesson = forceLesson || resolveIsLesson(note);
    const classification = note?.classification
      || (note?.categoria || note?.sub_categoria || note?.justificativa
        ? {
          categoria: note?.categoria || '',
          sub_categoria: note?.sub_categoria || '',
          justificativa: note?.justificativa || '',
        }
        : undefined);
    return {
      id,
      author: note?.author || note?.user || note?.createdBy || 'Usuario',
      content: note?.content || note?.text || '',
      createdAt: note?.createdAt || note?.date || note?.created_at || '',
      isLesson,
      attachments: normalizeAttachments(note?.attachments || note?.files || note?.images),
      ...(classification ? { classification } : {}),
    };
  });
}

function mergeAndSortNotes(notes) {
  const withIndex = notes.map((note, index) => ({ note, index }));
  return withIndex.sort((a, b) => {
    const ta = Date.parse(a.note?.createdAt || '');
    const tb = Date.parse(b.note?.createdAt || '');
    const hasA = Number.isFinite(ta);
    const hasB = Number.isFinite(tb);
    if (!hasA && !hasB) return a.index - b.index;
    if (!hasA) return 1;
    if (!hasB) return -1;
    if (ta === tb) return a.index - b.index;
    return ta - tb;
  }).map(item => item.note);
}

function buildEmptyState(text) {
  const empty = document.createElement('div');
  empty.className = 'muted interaction-notes-empty';
  empty.textContent = text;
  return empty;
}

function buildCard(note, onDelete) {
  const card = document.createElement('div');
  card.className = 'interaction-note-card';

  const meta = document.createElement('div');
  meta.className = 'interaction-note-meta';

  const author = document.createElement('span');
  author.className = 'interaction-note-author';
  author.textContent = note?.author || 'Usuario';

  meta.appendChild(author);

  if (note?.isLesson) {
    const tag = document.createElement('span');
    tag.className = 'note-tag';
    tag.textContent = 'Licao aprendida';
    meta.appendChild(tag);
  }

  const metaActions = document.createElement('div');
  metaActions.className = 'interaction-note-actions';

  const date = document.createElement('span');
  date.className = 'interaction-note-date muted';
  date.textContent = formatDate(note?.createdAt);

  if (date.textContent) metaActions.appendChild(date);

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'btn sm ghost danger-hover interaction-note-delete';
  deleteBtn.title = 'Excluir registro';
  deleteBtn.setAttribute('aria-label', 'Excluir registro');
  deleteBtn.innerHTML = '<img src="assets/icons/delete.svg" alt="" class="ico ico-14">';
  deleteBtn.addEventListener('click', () => {
    if (typeof onDelete === 'function') onDelete(note?.id);
  });
  metaActions.appendChild(deleteBtn);

  meta.appendChild(metaActions);

  const body = document.createElement('div');
  body.className = 'interaction-note-body';
  const content = String(note?.content || '').trim();
  body.textContent = content;

  card.appendChild(meta);
  if (content) {
    card.appendChild(body);
  }

  const attachments = Array.isArray(note?.attachments) ? note.attachments : [];
  const images = attachments.filter(isImageAttachment).filter(att => att?.url);
  if (images.length) {
    const attachmentsEl = document.createElement('div');
    attachmentsEl.className = 'interaction-note-attachments';
    images.forEach((attachment) => {
      const img = document.createElement('img');
      img.className = 'interaction-note-image';
      img.loading = 'lazy';
      img.src = resolveAttachmentUrl(attachment.url);
      img.alt = attachment.name ? `Imagem: ${attachment.name}` : 'Imagem anexada';
      attachmentsEl.appendChild(img);
    });
    card.appendChild(attachmentsEl);
  }

  return card;
}

function renderFeed(list, feedEl, emptyText, onDelete) {
  if (!feedEl) return;
  const notes = Array.isArray(list) ? list : [];
  feedEl.innerHTML = '';
  if (!notes.length) {
    feedEl.appendChild(buildEmptyState(emptyText));
    return;
  }
  notes.forEach((note) => {
    feedEl.appendChild(buildCard(note, onDelete));
  });
}

export function createInteractionNotesView(config = {}) {
  let elements = {};
  let context = null;
  let notes = [];
  let pendingAttachments = [];
  let uploadingCount = 0;
  let uploadSession = 0;
  let saving = false;
  let aiStatus = { message: '', state: '' };
  let initialized = false;
  let speech = {
    recognition: null,
    isRecording: false,
    baseText: '',
    finalText: '',
  };

  const {
    selectors = {},
    getSources,
    persistNotes,
    onSaved,
    subscribe,
    getUploadContext,
  } = config;
  const badgeSelector = selectors.badge || selectors.badges;

  function updateCount() {
    if (!elements.count) return;
    const count = notes.length;
    if (count === 1) {
      elements.count.textContent = '1 registro';
      return;
    }
    elements.count.textContent = `${count} registros`;
  }

  function updateBadge() {
    const badges = resolveBadgeElements(badgeSelector);
    if (!badges.length) return;
    const count = notes.length;
    const label = count === 1 ? 'registro' : 'registros';
    const title = `${count} ${label} de interacao`;
    badges.forEach((badge) => {
      if (!badge) return;
      badge.textContent = String(count);
      badge.dataset.count = String(count);
      badge.setAttribute('aria-label', title);
      badge.title = title;
      if (badge.classList.contains('hide-zero')) {
        badge.hidden = count === 0;
      }
    });
  }

  function updateUploadStatus() {
    if (elements.addBtn) {
      elements.addBtn.disabled = saving || uploadingCount > 0;
    }
    if (!elements.uploadStatus) return;
    const setStatus = (message, state = '') => {
      elements.uploadStatus.textContent = message;
      elements.uploadStatus.hidden = !message;
      elements.uploadStatus.classList.toggle('is-loading', state === 'loading');
      elements.uploadStatus.classList.toggle('is-success', state === 'success');
    };
    if (uploadingCount > 0) {
      const label = uploadingCount === 1 ? 'imagem' : 'imagens';
      setStatus(`Enviando ${uploadingCount} ${label}...`);
      return;
    }
    if (aiStatus.message) {
      setStatus(aiStatus.message, aiStatus.state);
      return;
    }
    if (pendingAttachments.length > 0) {
      const label = pendingAttachments.length === 1 ? 'imagem' : 'imagens';
      setStatus(`${pendingAttachments.length} ${label} anexada${pendingAttachments.length === 1 ? '' : 's'}.`);
      return;
    }
    setStatus('');
  }

  function renderPendingAttachments() {
    if (!elements.attachments) return;
    elements.attachments.innerHTML = '';
    if (!pendingAttachments.length) {
      elements.attachments.hidden = true;
      return;
    }
    elements.attachments.hidden = false;
    pendingAttachments.forEach((attachment, index) => {
      const item = document.createElement('div');
      item.className = 'interaction-attachment-item';

      if (isImageAttachment(attachment) && attachment.url) {
        const preview = document.createElement('img');
        preview.className = 'interaction-attachment-thumb';
        preview.src = resolveAttachmentUrl(attachment.url);
        preview.alt = attachment.name ? `Preview ${attachment.name}` : 'Preview da imagem';
        item.appendChild(preview);
      }

      const meta = document.createElement('div');
      meta.className = 'interaction-attachment-meta';

      const name = document.createElement('div');
      name.className = 'interaction-attachment-name';
      name.textContent = attachment.name || 'Imagem';
      meta.appendChild(name);

      const size = document.createElement('div');
      size.className = 'interaction-attachment-size';
      size.textContent = formatBytes(attachment.size);
      if (size.textContent) meta.appendChild(size);

      item.appendChild(meta);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn sm ghost interaction-attachment-remove';
      removeBtn.textContent = 'Remover';
      removeBtn.addEventListener('click', () => {
        pendingAttachments = pendingAttachments.filter((_, idx) => idx !== index);
        renderPendingAttachments();
        updateUploadStatus();
      });
      item.appendChild(removeBtn);

      elements.attachments.appendChild(item);
    });
  }

  function render() {
    renderFeed(notes, elements.feed, 'Nenhum registro ainda. Adicione o primeiro abaixo.', removeInteractionNote);
    updateCount();
    updateBadge();
    renderPendingAttachments();
    updateUploadStatus();
  }

  function resolveSources(ctx) {
    if (typeof getSources === 'function') {
      return getSources(ctx) || [];
    }
    return [];
  }

  function syncFromContext() {
    const sources = resolveSources(context);
    const normalized = Array.isArray(sources)
      ? sources.flatMap((source, index) => {
        if (!source) return [];
        if (Array.isArray(source)) {
          return normalizeList(source, `${DEFAULT_NOTE_PREFIX}_${index + 1}`);
        }
        const prefix = source.prefix || DEFAULT_NOTE_PREFIX;
        return normalizeList(source.list, prefix, source.forceLesson);
      })
      : [];
    notes = mergeAndSortNotes(normalized);
    render();
  }

  function resetPendingAttachments() {
    uploadSession += 1;
    pendingAttachments = [];
    renderPendingAttachments();
    updateUploadStatus();
  }

  function setContext(nextContext) {
    context = nextContext || null;
    resetPendingAttachments();
    syncFromContext();
  }

  function open() {
    if (!elements.modal) return;
    syncFromContext();
    elements.modal.hidden = false;
    elements.input?.focus();
  }

  function stopRecording() {
    if (!speech.recognition || !speech.isRecording) return;
    updateMicState(false);
    try {
      speech.recognition.stop();
    } catch (error) {
      // noop
    }
  }

  function close() {
    stopRecording();
    resetPendingAttachments();
    if (elements.modal) elements.modal.hidden = true;
  }

  function buildNewRecord(content, isLesson, attachments = []) {
    return {
      id: `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      author: authService.getUsername() || 'Usuario',
      content,
      createdAt: new Date().toISOString(),
      isLesson: Boolean(isLesson),
      attachments: Array.isArray(attachments) ? attachments : [],
    };
  }

  function setSaving(isSaving) {
    saving = isSaving;
    updateUploadStatus();
  }

  async function persistInteractionNotes(nextList, errorMessage) {
    const previous = notes;
    notes = nextList;
    render();
    setSaving(true);
    let success = true;
    try {
      let result = null;
      if (typeof persistNotes === 'function') {
        result = await persistNotes(nextList, context);
      }
      if (Array.isArray(result)) {
        notes = mergeAndSortNotes(normalizeList(result, DEFAULT_NOTE_PREFIX));
      } else if (result && Array.isArray(result.notes)) {
        notes = mergeAndSortNotes(normalizeList(result.notes, DEFAULT_NOTE_PREFIX));
        if (result.context !== undefined) {
          context = result.context;
        }
      } else if (result) {
        context = result;
        syncFromContext();
      }
      render();
      if (typeof onSaved === 'function') {
        onSaved({ context, notes });
      }
    } catch (error) {
      success = false;
      notes = previous;
      render();
      alert(errorMessage);
    } finally {
      setSaving(false);
    }
    return success;
  }

  async function addInteractionNote() {
    if (!elements.input || saving || uploadingCount > 0) return;
    const content = String(elements.input.value || '').trim();
    const hasAttachments = pendingAttachments.length > 0;
    if (!content && !hasAttachments) return;
    stopRecording();
    const forcedLesson = Boolean(context?.ui?.forceLesson);
    const isLesson = forcedLesson || Boolean(elements.lessonToggle?.checked);
    const attachmentsSnapshot = pendingAttachments.map(att => ({ ...att }));
    const nextList = [...notes, buildNewRecord(content, isLesson, attachmentsSnapshot)];
    elements.input.value = '';
    if (elements.lessonToggle) elements.lessonToggle.checked = false;
    resetPendingAttachments();
    const success = await persistInteractionNotes(nextList, 'Erro ao salvar registro de interacao.');
    if (!success) {
      pendingAttachments = attachmentsSnapshot;
      renderPendingAttachments();
      updateUploadStatus();
    }
  }

  function buildAttachmentFromUpload(response, file) {
    const url = response?.url || '';
    if (!url) return null;
    return {
      type: 'image',
      url,
      name: response?.name || file?.name || 'Imagem',
      size: response?.size || file?.size || 0,
      mime: response?.mime || file?.type || 'image/png',
    };
  }

  async function uploadImageFile(file) {
    if (!file) return null;
    if (file.size && file.size > MAX_UPLOAD_BYTES) {
      alert('Imagem muito grande para upload.');
      return null;
    }
    const uploadContext = typeof getUploadContext === 'function'
      ? (getUploadContext(context) || {})
      : {};
    const businessId = String(uploadContext.businessId || '').trim();
    const query = businessId ? `?businessId=${encodeURIComponent(businessId)}` : '';
    const formData = new FormData();
    const filename = file.name || `clipboard_${Date.now()}.png`;
    formData.append('image', file, filename);
    const response = await apiService.uploads(`/interaction-notes${query}`, {
      method: 'POST',
      body: formData,
    });
    return buildAttachmentFromUpload(response, file);
  }

  async function queueUpload(file) {
    const session = uploadSession;
    uploadingCount += 1;
    updateUploadStatus();
    try {
      const attachment = await uploadImageFile(file);
      if (attachment && session === uploadSession) {
        pendingAttachments = [...pendingAttachments, attachment];
        renderPendingAttachments();
      }
    } catch (error) {
      alert(error?.message || 'Erro ao enviar imagem.');
    } finally {
      uploadingCount = Math.max(0, uploadingCount - 1);
      updateUploadStatus();
    }
  }

  function handlePaste(event) {
    const items = Array.from(event.clipboardData?.items || []);
    const images = items.filter(item => item?.type && item.type.startsWith('image/'));
    if (!images.length) return;
    event.preventDefault();
    images.forEach((item) => {
      const file = item.getAsFile();
      if (file) {
        queueUpload(file);
      }
    });
  }

  function removeInteractionNote(noteId) {
    const id = String(noteId || '').trim();
    if (!id || saving) return;
    const confirmed = confirm('Excluir este registro de interacao?');
    if (!confirmed) return;
    const nextList = notes.filter(note => String(note?.id) !== id);
    persistInteractionNotes(nextList, 'Erro ao excluir registro de interacao.');
  }

  function updateMicState(isRecording) {
    speech.isRecording = isRecording;
    if (!elements.micBtn) return;
    elements.micBtn.classList.toggle('is-recording', isRecording);
    elements.micBtn.setAttribute('aria-pressed', isRecording ? 'true' : 'false');
    elements.micBtn.title = isRecording ? 'Parar transcricao' : 'Transcrever audio';
  }

  function handleSpeechResult(event) {
    if (!elements.input) return;
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result?.[0]?.transcript || '';
      if (!transcript) continue;
      if (result.isFinal) {
        speech.finalText += transcript;
      } else {
        interim += transcript;
      }
    }

    const base = speech.baseText ? `${speech.baseText} ` : '';
    const combined = `${base}${(speech.finalText + interim).trim()}`.trim();
    elements.input.value = combined;
  }

  function startRecording() {
    if (!speech.recognition || speech.isRecording || !elements.input) return;
    speech.baseText = String(elements.input.value || '').trim();
    speech.finalText = '';
    updateMicState(true);
    try {
      speech.recognition.start();
    } catch (error) {
      updateMicState(false);
    }
  }

  function setupSpeechRecognition() {
    if (!elements.micBtn || speech.recognition) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      elements.micBtn.disabled = true;
      elements.micBtn.title = 'Transcricao indisponivel neste navegador';
      elements.micBtn.setAttribute('aria-disabled', 'true');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = handleSpeechResult;
    recognition.onerror = () => {
      stopRecording();
    };
    recognition.onend = () => {
      updateMicState(false);
    };

    speech.recognition = recognition;
    elements.micBtn.addEventListener('click', () => {
      if (speech.isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
    });
  }

  function setLessonFlag(isLesson) {
    if (!elements.lessonToggle) return;
    elements.lessonToggle.checked = Boolean(isLesson);
  }

  function setAiStatus(message, state = 'loading') {
    const text = String(message || '').trim();
    aiStatus = {
      message: text,
      state: text ? state : '',
    };
    updateUploadStatus();
  }

  function initialize({ context: initialContext, openButtons = [] } = {}) {
    elements = {
      modal: selectors.modal ? document.getElementById(selectors.modal) : null,
      feed: selectors.feed ? document.getElementById(selectors.feed) : null,
      input: selectors.input ? document.getElementById(selectors.input) : null,
      addBtn: selectors.addBtn ? document.getElementById(selectors.addBtn) : null,
      closeBtn: selectors.closeBtn ? document.getElementById(selectors.closeBtn) : null,
      closeBtnFooter: selectors.closeFooterBtn ? document.getElementById(selectors.closeFooterBtn) : null,
      count: selectors.count ? document.getElementById(selectors.count) : null,
      lessonToggle: selectors.lessonToggle ? document.getElementById(selectors.lessonToggle) : null,
      micBtn: selectors.micBtn ? document.getElementById(selectors.micBtn) : null,
      attachments: selectors.attachments ? document.getElementById(selectors.attachments) : null,
      uploadStatus: selectors.uploadStatus ? document.getElementById(selectors.uploadStatus) : null,
    };

    if (!elements.modal) return;

    if (initialized) {
      setContext(initialContext);
      return;
    }

    setContext(initialContext);

    const buttons = Array.isArray(openButtons) ? openButtons : [openButtons];
    buttons.filter(Boolean).forEach((btn) => {
      btn.addEventListener('click', open);
    });

    elements.closeBtn?.addEventListener('click', close);
    elements.closeBtnFooter?.addEventListener('click', close);
    elements.modal.addEventListener('click', (event) => {
      if (event.target === elements.modal) close();
    });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !elements.modal.hidden) close();
    });

    elements.addBtn?.addEventListener('click', addInteractionNote);

    elements.input?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        addInteractionNote();
      }
    });
    elements.input?.addEventListener('paste', handlePaste);

    setupSpeechRecognition();

    if (typeof subscribe === 'function') {
      subscribe(() => {
        if (!elements.modal || elements.modal.hidden) return;
        syncFromContext();
      });
    }

    initialized = true;
  }

  return {
    initialize,
    setContext,
    setLessonFlag,
    open,
    close,
    refreshBadges: updateBadge,
    setAiStatus,
  };
}
