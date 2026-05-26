import { router } from './router.js';
import { businessService } from './services/businessService.js';
import { lessonService } from './services/lessonService.js';
import { apiService } from './services/apiService.js';
import { authService } from './services/authService.js';
import { isMine } from './utils/misc.js';
import { BUSINESS_SCOPE_EVENT, getBusinessScope, setBusinessScope } from './utils/businessScope.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { BusinessNotesView } from './views/business/BusinessNotesView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'lessons_learned',
  pageLabel: 'Licoes aprendidas',
  counterMode: 'admin',
});

const CATEGORY_OPTIONS = {
  'Proposta Técnica': [
    'Metodologia',
    'Premissas',
    'Fora de Escopo',
    'Histograma / Cronograma',
  ],
  'Proposta Comercial': [
    'Prazo de Pagamento',
    'Critério de Medição',
    'Planilha de Preços Unitários (PPU)',
    'Notas Comerciais',
  ],
  'PFP – Planilha de Formação de Preços': [
    'Mobilização',
    'Logística',
    'Rateio',
    'Mão de Obra',
    'Equipamentos / Ferramentas',
    'Benefícios',
    'EPIs',
    'Saúde e Segurança no Trabalho (SMS)',
    'Histograma / Cronograma',
  ],
  'Contrato': [
    'Multa',
    'Reajuste',
    'Responsabilidades / Obrigações',
  ],
  'Relacionamento com o cliente / Follow up': [
    'Não aplicável',
  ],
};

const CATEGORY_KEYS = Object.keys(CATEGORY_OPTIONS);

const els = {
  list: document.getElementById('lessonList'),
  search: document.getElementById('lessonSearch'),
  count: document.getElementById('lessonCount'),
  countInline: document.getElementById('lessonCountInline'),
  businessCount: document.getElementById('lessonBusinessCount'),
  scopeLabel: document.getElementById('scopeLabel'),
  greeting: document.getElementById('homeUsername'),
  scopeToggleInput: document.getElementById('lessonsScopeToggleInput'),
  scopeLabelAll: document.getElementById('lessonsScopeLabelAll'),
  scopeLabelMine: document.getElementById('lessonsScopeLabelMine'),
  createBtn: document.getElementById('lessonCreateBtn'),
  businessSelect: document.getElementById('lessonBusinessSelect'),
  assignmentInput: document.getElementById('lessonBusinessAssignInput'),
  assignmentList: document.getElementById('lessonBusinessAssignList'),
  editModal: document.getElementById('lessonEditModal'),
  editForm: document.getElementById('lessonEditForm'),
  editClose: document.getElementById('lessonEditClose'),
  editCancel: document.getElementById('lessonEditCancel'),
  editSave: document.getElementById('lessonEditSave'),
  editContent: document.getElementById('lessonEditContent'),
  editOwner: document.getElementById('lessonEditOwner'),
  editDate: document.getElementById('lessonEditDate'),
  editCategory: document.getElementById('lessonEditCategory'),
  editSubcategory: document.getElementById('lessonEditSubcategory'),
  editJustification: document.getElementById('lessonEditJustification'),
  editBusinessInput: document.getElementById('lessonEditBusinessInput'),
  editBusinessList: document.getElementById('lessonEditBusinessList'),
  editStatus: document.getElementById('lessonEditStatus'),
  editDelete: document.getElementById('lessonEditDelete'),
};

let allLessons = [];
let allBusinesses = [];
let standaloneLessons = [];
let allUsers = [];
let currentEdit = null;
const businessLabelById = new Map();
const businessIdByLabel = new Map();

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('pt-BR');
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function buildBusinessLabel(business) {
  if (!business) return 'Negocio sem titulo';
  const title = business?.title || 'Negocio sem titulo';
  const client = business?.client || business?.ploomesClientName || 'Cliente nao informado';
  return `${client} - ${title}`;
}

function refreshBusinessMaps() {
  businessLabelById.clear();
  businessIdByLabel.clear();
  allBusinesses.forEach((business) => {
    const id = String(business?._id || '').trim();
    if (!id) return;
    const label = buildBusinessLabel(business);
    businessLabelById.set(id, label);
    if (!businessIdByLabel.has(label)) {
      businessIdByLabel.set(label, id);
    }
  });
}

function populateBusinessDatalist(listEl) {
  if (!listEl) return;
  listEl.innerHTML = '';
  allBusinesses.forEach((business) => {
    const id = String(business?._id || '').trim();
    if (!id) return;
    const option = document.createElement('option');
    option.value = buildBusinessLabel(business);
    option.dataset.id = id;
    listEl.appendChild(option);
  });
}

function syncBusinessInputValue(input, listEl) {
  if (!input) return '';
  const value = String(input.value || '').trim();
  if (!value) {
    input.dataset.businessId = '';
    return '';
  }
  const options = Array.from(listEl?.options || []);
  const match = options.find((option) => option.value === value);
  const id = match?.dataset?.id || businessIdByLabel.get(value) || '';
  input.dataset.businessId = id;
  return id;
}

function resolveBusinessIdFromInput(input, listEl) {
  if (!input) return '';
  const dataId = String(input.dataset?.businessId || '').trim();
  if (dataId) return dataId;
  return syncBusinessInputValue(input, listEl);
}

function setBusinessInputValue(input, listEl, businessId) {
  if (!input) return;
  const id = String(businessId || '').trim();
  input.value = id ? (businessLabelById.get(id) || '') : '';
  input.dataset.businessId = id;
  if (listEl) {
    syncBusinessInputValue(input, listEl);
  }
}

function formatUserName(user) {
  if (!user) return '';
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.name || user.email || '';
}

async function loadUsers() {
  try {
    const users = await apiService.user('/info', { method: 'GET' });
    allUsers = Array.isArray(users) ? users : [];
  } catch (error) {
    console.error('[licoes-aprendidas] Falha ao carregar usuarios', error);
    allUsers = [];
  }
}

function populateOwnerSelect(currentValue = '') {
  if (!els.editOwner) return;
  const select = els.editOwner;
  const current = String(currentValue || '').trim();
  const options = allUsers.map((user) => formatUserName(user)).filter(Boolean);
  const unique = Array.from(new Set(options));
  if (current && !unique.includes(current)) unique.unshift(current);
  select.innerHTML = '';
  unique.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    if (name === current) option.selected = true;
    select.appendChild(option);
  });
  if (!unique.length) {
    const option = document.createElement('option');
    option.value = current || 'Usuario';
    option.textContent = current || 'Usuario';
    select.appendChild(option);
  }
}

function toInputDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (num) => String(num).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromInputDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
}

function resolveIsLesson(note) {
  if (!note || typeof note !== 'object') return false;
  if (note.isLesson === true) return true;
  if (note.lesson === true) return true;
  if (note.tag === 'lesson') return true;
  if (note.type === 'lesson') return true;
  return false;
}

function buildStableId(prefix, note, index, businessId) {
  const existing = String(note?.id || '').trim();
  if (existing) return existing;
  const rawDate = note?.createdAt || note?.date || note?.created_at;
  if (rawDate) {
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) {
      return `${prefix}_${businessId || 'biz'}_${parsed.getTime()}_${index + 1}`;
    }
  }
  return `${prefix}_${businessId || 'biz'}_${index + 1}`;
}

function resolveClassification(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = raw?.classification
    || (raw?.categoria || raw?.sub_categoria || raw?.justificativa
      ? {
        categoria: raw?.categoria || '',
        sub_categoria: raw?.sub_categoria || '',
        justificativa: raw?.justificativa || '',
      }
      : null);
  if (!base) return null;
  const categoria = String(base?.categoria || '').trim();
  const subCategoria = String(base?.sub_categoria || '').trim();
  const justificativa = String(base?.justificativa || '').trim();
  if (!categoria && !subCategoria && !justificativa) return null;
  return { categoria, sub_categoria: subCategoria, justificativa };
}

function normalizeLesson(note, business, index, forceLesson = false, sourceList = 'interactionNotes') {
  if (!note) return null;
  const isLesson = forceLesson || resolveIsLesson(note);
  if (!isLesson) return null;
  const businessId = business?._id || '';
  const classification = resolveClassification(note);
  return {
    id: buildStableId('lesson', note, index, businessId),
    content: note?.content || note?.text || '',
    author: note?.author || note?.user || note?.createdBy || 'Usuario',
    createdAt: note?.createdAt || note?.date || note?.created_at || '',
    businessId,
    businessTitle: business?.title || 'Negocio sem titulo',
    client: business?.client || business?.ploomesClientName || 'Cliente nao informado',
    ownerName: business?.ownerName || business?.ownerFullName || '',
    business,
    source: 'business',
    sourceList,
    noteId: String(note?.id || note?._id || ''),
    attachments: Array.isArray(note?.attachments) ? note.attachments : [],
    lessonId: note?.lessonId || note?._id || '',
    ...(classification ? { classification } : {}),
  };
}

function normalizeStandaloneLesson(lesson, index) {
  if (!lesson) return null;
  const content = lesson?.content || lesson?.text || '';
  const createdAt = lesson?.createdAt || lesson?.date || lesson?.created_at || '';
  const author = lesson?.author || lesson?.user || lesson?.createdBy || '';
  const owner = lesson?.owner || {};
  const classification = resolveClassification(lesson);
  return {
    id: buildStableId('lesson', lesson, index, 'standalone'),
    lessonId: lesson?._id || lesson?.id || '',
    content,
    author: author || [owner.firstName, owner.lastName].filter(Boolean).join(' ') || 'Usuario',
    createdAt,
    businessId: '',
    businessTitle: 'Sem negocio',
    client: 'Nao informado',
    ownerName: [owner.firstName, owner.lastName].filter(Boolean).join(' ') || owner?.name || '',
    ownerId: owner?._id || owner || '',
    business: null,
    source: 'standalone',
    standalone: true,
    attachments: Array.isArray(lesson?.attachments) ? lesson.attachments : [],
    ...(classification ? { classification } : {}),
  };
}

function extractLessons(business) {
  if (!business) return [];
  const interactionNotes = Array.isArray(business.interactionNotes) ? business.interactionNotes : [];
  const legacyLessons = Array.isArray(business.lessonsLearned)
    ? business.lessonsLearned
    : (Array.isArray(business?.others?.lessonsLearned) ? business.others.lessonsLearned : []);

  const lessons = [];
  interactionNotes.forEach((note, index) => {
    const normalized = normalizeLesson(note, business, index, false, 'interactionNotes');
    if (normalized) lessons.push(normalized);
  });
  legacyLessons.forEach((note, index) => {
    const normalized = normalizeLesson(note, business, index, true, 'lessonsLearned');
    if (normalized) lessons.push(normalized);
  });
  return lessons;
}

function getOwnerName(business) {
  if (!business) return 'Nao informado';
  if (business.ownerFullName) return business.ownerFullName;
  if (business.ownerName) return business.ownerName;
  if (typeof business.owner === 'string') return business.owner;
  if (business.owner?.firstName || business.owner?.lastName) {
    return [business.owner.firstName, business.owner.lastName].filter(Boolean).join(' ');
  }
  return 'Nao informado';
}

function createCell(text, className) {
  const cell = document.createElement('td');
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function createRow(item) {
  const row = document.createElement('tr');
  row.className = 'lessons-row';

  const rawContent = String(item?.content || '').trim();
  const content = rawContent || 'Sem conteudo';
  const preview = content.length > 240 ? `${content.slice(0, 237)}...` : content;

  const contentCell = createCell(preview, 'cell-content');
  contentCell.title = content;

  const category = String(item?.classification?.categoria || '').trim() || '-';
  const subcategory = String(item?.classification?.sub_categoria || '').trim() || '-';
  const categoryCell = createCell(category, 'cell-category');
  const subcategoryCell = createCell(subcategory, 'cell-subcategory');

  const businessCell = createCell(item?.businessTitle || 'Negocio sem titulo', 'cell-business');
  const clientCell = createCell(item?.client || 'Cliente nao informado');
  const authorCell = createCell(item?.author || getOwnerName(item?.business));
  const dateCell = createCell(formatDateTime(item?.createdAt));

  row.appendChild(contentCell);
  row.appendChild(categoryCell);
  row.appendChild(subcategoryCell);
  row.appendChild(businessCell);
  row.appendChild(clientCell);
  row.appendChild(authorCell);
  row.appendChild(dateCell);

  row.setAttribute('role', 'button');
  row.tabIndex = 0;
  row.addEventListener('click', () => openEditModal(item));
  row.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openEditModal(item);
    }
  });

  return row;
}

function populateBusinessSelect() {
  if (!els.businessSelect) return;
  const select = els.businessSelect;
  const currentValue = select.value;
  select.innerHTML = '<option value=\"\">Sem negocio (li\u00e7\u00e3o avulsa)</option>';
  allBusinesses.forEach((business) => {
    const option = document.createElement('option');
    option.value = business?._id || '';
    option.textContent = buildBusinessLabel(business);
    select.appendChild(option);
  });
  if (currentValue) select.value = currentValue;
}

function resolveLessonsForModal() {
  return standaloneLessons.map(lesson => ({
    id: lesson.id,
    lessonId: lesson.lessonId,
    content: lesson.content,
    author: lesson.author,
    createdAt: lesson.createdAt,
    isLesson: true,
    attachments: Array.isArray(lesson.attachments) ? lesson.attachments : [],
  }));
}

function setEditStatus(message, state = '') {
  if (!els.editStatus) return;
  const text = String(message || '').trim();
  els.editStatus.textContent = text;
  els.editStatus.hidden = !text;
  els.editStatus.classList.toggle('is-loading', state === 'loading');
  els.editStatus.classList.toggle('is-success', state === 'success');
  els.editStatus.classList.toggle('is-error', state === 'error');
}

function populateCategorySelect(currentValue = '') {
  if (!els.editCategory) return;
  const select = els.editCategory;
  select.innerHTML = '';
  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = 'Selecione';
  select.appendChild(empty);
  CATEGORY_KEYS.forEach((category) => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    if (category === currentValue) option.selected = true;
    select.appendChild(option);
  });
  if (currentValue && !CATEGORY_OPTIONS[currentValue]) {
    const option = document.createElement('option');
    option.value = currentValue;
    option.textContent = currentValue;
    option.selected = true;
    select.appendChild(option);
  }
}

function populateSubcategorySelect(category = '', currentValue = '') {
  if (!els.editSubcategory) return;
  const select = els.editSubcategory;
  select.innerHTML = '';
  if (!category) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Selecione a categoria';
    select.appendChild(option);
    select.disabled = true;
    return;
  }
  const options = CATEGORY_OPTIONS[category] || [];
  options.forEach((sub) => {
    const option = document.createElement('option');
    option.value = sub;
    option.textContent = sub;
    if (sub === currentValue) option.selected = true;
    select.appendChild(option);
  });
  if (currentValue && !options.includes(currentValue)) {
    const option = document.createElement('option');
    option.value = currentValue;
    option.textContent = currentValue;
    option.selected = true;
    select.appendChild(option);
  }
  if (category === 'Relacionamento com o cliente / Follow up') {
    select.value = 'Não aplicável';
    select.disabled = true;
  } else {
    select.disabled = false;
  }
}

function closeEditModal() {
  if (!els.editModal) return;
  els.editModal.hidden = true;
  currentEdit = null;
  setEditStatus('');
}

function openEditModal(item) {
  if (!els.editModal || !item) return;
  currentEdit = {
    ...item,
    originalBusinessId: item?.businessId || '',
  };

  const content = String(item?.content || '').trim();
  const author = String(item?.author || '').trim() || getOwnerName(item?.business) || 'Usuario';
  const category = String(item?.classification?.categoria || '').trim();
  const subcategory = String(item?.classification?.sub_categoria || '').trim();
  const justification = String(item?.classification?.justificativa || '').trim();

  if (els.editContent) els.editContent.value = content;
  populateOwnerSelect(author);
  if (els.editDate) els.editDate.value = toInputDateTime(item?.createdAt);
  populateCategorySelect(category);
  populateSubcategorySelect(category, subcategory);
  if (els.editJustification) els.editJustification.value = justification;

  populateBusinessDatalist(els.editBusinessList);
  setBusinessInputValue(els.editBusinessInput, els.editBusinessList, item?.businessId || '');

  if (els.editDelete) {
    els.editDelete.disabled = false;
    els.editDelete.hidden = false;
  }
  setEditStatus('');
  els.editModal.hidden = false;
  els.editContent?.focus();
}

function buildClassificationFromForm(category, subcategory, justification) {
  const categoria = String(category || '').trim();
  const sub_categoria = String(subcategory || '').trim();
  const justificativa = String(justification || '').trim();
  if (!categoria && !sub_categoria && !justificativa) return null;
  return { categoria, sub_categoria, justificativa };
}

function validateClassification(category, subcategory) {
  if (!category) return { ok: true };
  if (!CATEGORY_OPTIONS[category]) {
    return { ok: false, message: 'Categoria inválida.' };
  }
  if (category === 'Relacionamento com o cliente / Follow up') {
    if (subcategory !== 'Não aplicável') {
      return { ok: false, message: 'Subcategoria deve ser "Não aplicável".' };
    }
    return { ok: true };
  }
  const allowed = CATEGORY_OPTIONS[category] || [];
  if (!subcategory || !allowed.includes(subcategory)) {
    return { ok: false, message: 'Selecione uma subcategoria válida.' };
  }
  return { ok: true };
}

function generateNoteId() {
  return `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function updateBusinessInteractionNotes(businessId, notes) {
  if (!businessId) return;
  await businessService.updateBusiness(businessId, {
    interactionNotes: notes,
    skipClassification: true,
  });
}

function findNoteIndex(list, target) {
  if (!Array.isArray(list)) return -1;
  const noteId = String(target?.noteId || '').trim();
  if (noteId) {
    const idx = list.findIndex((note) => String(note?.id || '') === noteId);
    if (idx >= 0) return idx;
  }
  const createdAt = String(target?.createdAt || '').trim();
  const author = String(target?.author || '').trim();
  const content = String(target?.content || '').trim();
  let idx = list.findIndex((note) => {
    if (createdAt && String(note?.createdAt || '') !== createdAt) return false;
    if (author && String(note?.author || '') !== author) return false;
    const noteContent = String(note?.content || note?.text || '').trim();
    return content && noteContent === content;
  });
  if (idx >= 0) return idx;
  idx = list.findIndex((note) => {
    const noteContent = String(note?.content || note?.text || '').trim();
    return content && noteContent === content;
  });
  return idx;
}

async function saveEdit() {
  if (!currentEdit || !els.editSave) return;
  const content = String(els.editContent?.value || '').trim();
  const author = String(els.editOwner?.value || '').trim();
  const createdAt = fromInputDateTime(els.editDate?.value || '');
  const category = String(els.editCategory?.value || '').trim();
  const subcategory = String(els.editSubcategory?.value || '').trim();
  const justification = String(els.editJustification?.value || '').trim();
  const businessId = resolveBusinessIdFromInput(els.editBusinessInput, els.editBusinessList);

  if (!content) {
    setEditStatus('Preencha a lição aprendida.', 'error');
    return;
  }

  if (!category && (subcategory || justification)) {
    setEditStatus('Selecione uma categoria para justificar a classificação.', 'error');
    return;
  }

  const validation = validateClassification(category, subcategory);
  if (!validation.ok) {
    setEditStatus(validation.message || 'Classificação inválida.', 'error');
    return;
  }

  const classification = buildClassificationFromForm(category, subcategory, justification);
  const payload = {
    content,
    author,
    createdAt,
    ...(classification ? { classification } : { classification: null }),
  };

  els.editSave.disabled = true;
  setEditStatus('Salvando alterações...', 'loading');

  try {
    if (currentEdit.source === 'standalone') {
      if (!businessId) {
        await lessonService.updateLesson(currentEdit.lessonId, payload);
      } else {
        const business = await businessService.getById(businessId);
        const interactionNotes = Array.isArray(business?.interactionNotes) ? business.interactionNotes : [];
        interactionNotes.push({
          id: currentEdit.noteId || generateNoteId(),
          author,
          content,
          createdAt,
          isLesson: true,
          attachments: Array.isArray(currentEdit.attachments) ? currentEdit.attachments : [],
          ...(classification ? { classification } : {}),
        });
        await updateBusinessInteractionNotes(businessId, interactionNotes);
        if (currentEdit.lessonId) {
          await lessonService.deleteLesson(currentEdit.lessonId);
        }
      }
    } else if (currentEdit.source === 'business') {
      const originBusinessId = String(currentEdit.businessId || '');
      if (!originBusinessId) {
        await lessonService.updateLesson(currentEdit.lessonId, payload);
      } else {
        const originBusiness = await businessService.getById(originBusinessId);
        const originNotes = Array.isArray(originBusiness?.interactionNotes) ? originBusiness.interactionNotes : [];
        const originIdx = findNoteIndex(originNotes, currentEdit);
        const updatedNote = {
          id: currentEdit.noteId || generateNoteId(),
          author,
          content,
          createdAt,
          isLesson: true,
          attachments: Array.isArray(currentEdit.attachments) ? currentEdit.attachments : [],
          classification: classification || null,
        };

        if (!businessId) {
          const filteredOrigin = originIdx >= 0
            ? originNotes.filter((_, index) => index !== originIdx)
            : originNotes;
          await updateBusinessInteractionNotes(originBusinessId, filteredOrigin);
          await lessonService.createLesson({
            content,
            author,
            createdAt,
            attachments: Array.isArray(currentEdit.attachments) ? currentEdit.attachments : [],
            ...(classification ? { classification } : {}),
            skipClassification: true,
          });
        } else if (businessId === originBusinessId) {
          if (originIdx >= 0) {
            const existing = originNotes[originIdx] || {};
            originNotes[originIdx] = {
              ...existing,
              ...updatedNote,
              attachments: Array.isArray(existing?.attachments) ? existing.attachments : updatedNote.attachments,
            };
          } else {
            originNotes.push(updatedNote);
          }
          await updateBusinessInteractionNotes(originBusinessId, originNotes);
        } else {
          const filteredOrigin = originIdx >= 0
            ? originNotes.filter((_, index) => index !== originIdx)
            : originNotes;
          await updateBusinessInteractionNotes(originBusinessId, filteredOrigin);
          const targetBusiness = await businessService.getById(businessId);
          const targetNotes = Array.isArray(targetBusiness?.interactionNotes) ? targetBusiness.interactionNotes : [];
          targetNotes.push(updatedNote);
          await updateBusinessInteractionNotes(businessId, targetNotes);
        }
      }
    }

    setEditStatus('Alterações salvas.', 'success');
    setTimeout(() => {
      closeEditModal();
    }, 600);
    window.dispatchEvent(new CustomEvent('interaction-notes-updated'));
  } catch (error) {
    console.error('[licoes-aprendidas] Falha ao salvar lição', error);
    setEditStatus(error?.message || 'Erro ao salvar alterações.', 'error');
  } finally {
    els.editSave.disabled = false;
  }
}

async function deleteEdit() {
  if (!currentEdit) return;
  const confirmDelete = window.confirm('Excluir esta lição aprendida?');
  if (!confirmDelete) return;

  if (els.editDelete) els.editDelete.disabled = true;
  setEditStatus('Excluindo lição...', 'loading');

  try {
    if (currentEdit.source === 'standalone') {
      if (currentEdit.lessonId) {
        await lessonService.deleteLesson(currentEdit.lessonId);
      }
    } else if (currentEdit.source === 'business') {
      const originBusinessId = String(currentEdit.businessId || '');
      if (originBusinessId) {
        const originBusiness = await businessService.getById(originBusinessId);
        const originNotes = Array.isArray(originBusiness?.interactionNotes) ? originBusiness.interactionNotes : [];
        const originIdx = findNoteIndex(originNotes, currentEdit);
        if (originIdx >= 0) {
          const filtered = originNotes.filter((_, index) => index !== originIdx);
          await updateBusinessInteractionNotes(originBusinessId, filtered);
        }
      } else if (currentEdit.lessonId) {
        await lessonService.deleteLesson(currentEdit.lessonId);
      }
    }

    setEditStatus('Lição excluída.', 'success');
    setTimeout(() => {
      closeEditModal();
    }, 400);
    window.dispatchEvent(new CustomEvent('interaction-notes-updated'));
  } catch (error) {
    console.error('[licoes-aprendidas] Falha ao excluir lição', error);
    setEditStatus(error?.message || 'Erro ao excluir lição.', 'error');
  } finally {
    if (els.editDelete) els.editDelete.disabled = false;
  }
}

async function handleOpenLesson() {
  const context = {
    standaloneLesson: true,
    lessons: resolveLessonsForModal(),
    ui: { simpleLessonEntry: true, forceLesson: true },
    assignmentResolver: () => resolveBusinessIdFromInput(els.assignmentInput, els.assignmentList),
  };
  BusinessNotesView.initialize({ context });
  BusinessNotesView.setLessonFlag(true);
  BusinessNotesView.open();
}

function setCounts(list) {
  const total = list.length;
  const businessCount = new Set(list.map((item) => item.businessId).filter(Boolean)).size;
  if (els.count) els.count.textContent = total.toString();
  if (els.countInline) els.countInline.textContent = total.toString();
  if (els.businessCount) els.businessCount.textContent = businessCount.toString();
}

function updateScopeLabel(scope) {
  if (!els.scopeLabel) return;
  const scopeLabels = {
    all: 'Todos',
    mine: 'Meus negocios',
  };
  els.scopeLabel.textContent = scopeLabels[scope] || 'Todos';
}

function updateScopeToggle(scope) {
  if (els.scopeToggleInput) {
    els.scopeToggleInput.checked = scope === 'mine';
  }
  els.scopeLabelAll?.classList.toggle('is-active', scope !== 'mine');
  els.scopeLabelMine?.classList.toggle('is-active', scope === 'mine');
}

function renderList(list) {
  if (!els.list) return;
  if (!list.length) {
    els.list.innerHTML = '<tr class="empty-row"><td colspan="7">Nenhuma lição encontrada.</td></tr>';
    return;
  }
  const fragment = document.createDocumentFragment();
  list.forEach(item => fragment.appendChild(createRow(item)));
  els.list.innerHTML = '';
  els.list.appendChild(fragment);
}

function applyFilters() {
  if (!els.list) return;
  const scope = getBusinessScope();
  updateScopeLabel(scope);

  const term = normalizeText(els.search?.value || '');
  let filtered = allLessons.slice();

  filtered = filtered.filter(item => {
    if (scope === 'mine') {
      if (item?.business) return isMine(item?.business);
      const ownerId = String(item?.ownerId || item?.owner?._id || '');
      const userId = String(authService.getUserId() || '');
      if (!userId) return true;
      if (!ownerId) return true;
      return ownerId === userId;
    }
    return true;
  });

  if (term) {
    filtered = filtered.filter(item => {
      const haystack = [
        item.content,
        item.author,
        item.businessTitle,
        item.client,
        item?.classification?.categoria,
        item?.classification?.sub_categoria,
      ].map(normalizeText);
      return haystack.some(value => value.includes(term));
    });
  }

  filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  setCounts(filtered);
  renderList(filtered);
}

async function loadAll() {
  if (!els.list) return;
  els.list.innerHTML = '<tr class="empty-row"><td colspan="7">Carregando licoes...</td></tr>';
  const fetched = await businessService.getAll();
  const rawList = Array.isArray(fetched) ? fetched : (fetched?.items || []);
  allBusinesses = rawList;
  refreshBusinessMaps();
  populateBusinessSelect();
  populateBusinessDatalist(els.assignmentList);
  populateBusinessDatalist(els.editBusinessList);

  await loadUsers();

  const lessonsFetched = await lessonService.getAll();
  const rawStandalone = Array.isArray(lessonsFetched) ? lessonsFetched : (lessonsFetched?.items || []);
  standaloneLessons = rawStandalone.map(normalizeStandaloneLesson).filter(Boolean);
  allLessons = allBusinesses.flatMap(extractLessons).concat(standaloneLessons);
  applyFilters();
}

function setupFilters() {
  els.search?.addEventListener('input', applyFilters);
  els.scopeToggleInput?.addEventListener('change', () => {
    const next = els.scopeToggleInput.checked ? 'mine' : 'all';
    setBusinessScope(next);
  });
  window.addEventListener(BUSINESS_SCOPE_EVENT, (event) => {
    const scope = event?.detail?.scope || 'all';
    updateScopeToggle(scope);
    applyFilters();
  });
}

function setupAssignmentInputs() {
  if (els.assignmentInput) {
    els.assignmentInput.addEventListener('focus', () => populateBusinessDatalist(els.assignmentList));
    els.assignmentInput.addEventListener('input', () => syncBusinessInputValue(els.assignmentInput, els.assignmentList));
  }
  if (els.editBusinessInput) {
    els.editBusinessInput.addEventListener('focus', () => populateBusinessDatalist(els.editBusinessList));
    els.editBusinessInput.addEventListener('input', () => syncBusinessInputValue(els.editBusinessInput, els.editBusinessList));
  }
}

function setupEditModal() {
  if (els.editCategory) {
    els.editCategory.addEventListener('change', () => {
      const category = String(els.editCategory.value || '').trim();
      populateSubcategorySelect(category, '');
    });
  }
  if (els.editForm) {
    els.editForm.addEventListener('submit', (event) => {
      event.preventDefault();
      saveEdit();
    });
  }
  els.editDelete?.addEventListener('click', deleteEdit);
  els.editClose?.addEventListener('click', closeEditModal);
  els.editCancel?.addEventListener('click', closeEditModal);
  els.editSave?.addEventListener('click', saveEdit);
  if (els.editModal) {
    els.editModal.addEventListener('click', (event) => {
      if (event.target === els.editModal) closeEditModal();
    });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !els.editModal.hidden) {
        closeEditModal();
      }
    });
  }
}

function setupGreeting() {
  const name = authService.getUsername();
  if (name && els.greeting) {
    els.greeting.textContent = name;
  }
}

fetch('shared/sidebar.html')
  .then(res => res.text())
  .then(html => {
    document.getElementById('sidebar-container').innerHTML = html;
    SidebarView.initialize();

    BusinessNotesView.initialize();
    if (els.createBtn) els.createBtn.addEventListener('click', handleOpenLesson);
    window.addEventListener('interaction-notes-updated', () => {
      loadAll();
    });

    setupFilters();
    setupAssignmentInputs();
    setupEditModal();
    setupGreeting();
    loadAll();
    const scope = getBusinessScope();
    updateScopeToggle(scope);
    updateScopeLabel(scope);
  })
  .catch(err => {
    console.error('[licoes-aprendidas] Falha ao carregar sidebar ou negocios', err);
  });

