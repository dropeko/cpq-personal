import OperationProject, {
  OPERATION_PROJECT_BILLING_STATUS_OPTIONS,
  OPERATION_PROJECT_STAGE_OPTIONS,
} from '../models/operationProjectModel.js';
import Business from '../models/businessModel.js';
import { Readable } from 'node:stream';
import logger from '../utils/logger.js';
import {
  buildBusinessScopeFilter,
  buildContractEditScopeFilter,
  buildContractScopeFilter,
  getContractTeamFromUser,
  isAdminUser,
  normalizeBusinessTeamOption,
} from '../utils/access.js';
import { graphConfig } from '../config/graphConfig.js';
import { mapGraphErrorToHttp } from '../utils/graphError.js';
import { assertValidItemName } from '../utils/fileNameValidation.js';
import { acquireApplicationAccessToken, acquireDelegatedAccessToken } from '../services/msGraphAuthService.js';
import { ensureDefaultRepository, ensureRepositoryRootFolderId, listRepositories } from '../services/repositoryService.js';
import {
  createViewLink,
  createFolder,
  createUploadSession,
  deleteItem,
  downloadItemContent,
  getDriveItem,
  listChildren,
  previewItem,
  renameItem,
} from '../services/graphApiService.js';

const ACCESS = process.env.ACCESS || 'unlimited';
const OPERATION_PROJECT_FILES_ROOT_FOLDER_NAME = process.env.OPERATION_PROJECT_FILES_ROOT_FOLDER_NAME || 'ProjetosOperacaoCPQ';
const SHAREPOINT_TAB_FOLDERS = {
  'comercial-entradas': ['Comercial', 'Entradas'],
  'comercial-saidas': ['Comercial', 'Saidas'],
  'operacoes-entradas': ['Operacoes', 'Entradas'],
  'operacoes-saidas': ['Operacoes', 'Saidas'],
};
const SHAREPOINT_TAB_ERROR_MESSAGE = 'Parametro tab invalido. Use: comercial-entradas, comercial-saidas, operacoes-entradas ou operacoes-saidas.';
const BILLING_STATUS_PENDING = 'pendente';
const BILLING_STATUS_COMPLETED = 'concluido';

function getBusinessSharePointFolderName(businessId, businessTitle) {
  const normalizedTitle = String(businessTitle || '')
    .trim()
    .replace(/\//g, '-')
    .replace(/\s+/g, ' ');

  if (normalizedTitle) return normalizedTitle;
  return String(businessId || '').trim();
}

function sanitizeText(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function normalizeProjectStageValue(value) {
  const raw = sanitizeText(value);
  if (!raw) return '';

  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (normalized === 'fechamento') return 'Contrato encerrado';
  if (normalized === 'contrato encerrado') return 'Contrato encerrado';
  if (normalized === 'contrato em andamento') return 'Contrato em andamento';
  if (normalized === 'abertura') return 'Abertura';

  return raw;
}

function parseNumericCurrencyValue(value, fallback = 0) {
  if (value === undefined || value === null) return fallback;
  const raw = String(value).trim();
  if (!raw) return fallback;

  let normalized = raw.replace(/\s+/g, '').replace(/R\$/gi, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }
  normalized = normalized.replace(/[^\d.-]/g, '');

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function sanitizeBillingMeasurementDate(value) {
  const raw = sanitizeText(value);
  if (!raw) return '';

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return raw;
}

function normalizeBillingStatusValue(value) {
  const raw = sanitizeText(value);
  if (!raw) return BILLING_STATUS_PENDING;

  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (['pendente', 'pending'].includes(normalized)) return BILLING_STATUS_PENDING;
  if (['concluido', 'concluida', 'completed', 'finalizado', 'finalizada'].includes(normalized)) {
    return BILLING_STATUS_COMPLETED;
  }

  return raw;
}

function mapBillingTicketToResponse(ticket, project) {
  const projectId = String(project?._id || '');
  const projectName = sanitizeText(project?.name) || 'Projeto sem nome';
  const projectClient = sanitizeText(project?.client);
  const ticketId = String(ticket?._id || '');
  const status = normalizeBillingStatusValue(ticket?.status);
  const isCompleted = status === BILLING_STATUS_COMPLETED;

  return {
    id: ticketId,
    ticketId,
    projectId,
    projectName,
    projectClient,
    measurementDate: sanitizeBillingMeasurementDate(ticket?.measurementDate),
    costCenter: sanitizeText(ticket?.costCenter),
    bmContact: sanitizeText(ticket?.bmContact),
    value: parseNumericCurrencyValue(ticket?.value, 0),
    comments: sanitizeText(ticket?.comments),
    invoiceNumber: sanitizeText(ticket?.invoiceNumber),
    status: isCompleted ? BILLING_STATUS_COMPLETED : BILLING_STATUS_PENDING,
    requestedAt: ticket?.requestedAt || null,
    finalizedAt: ticket?.finalizedAt || null,
    updatedAt: project?.updatedAt || null,
  };
}

function mapProjectBillingTickets(project) {
  const source = Array.isArray(project?.billingTickets) ? project.billingTickets : [];
  return source.map((ticket) => mapBillingTicketToResponse(ticket, project));
}

function resolveUserDisplayName(user) {
  if (!user) return '';
  const fullName = [user.firstName, user.lastName]
    .map((part) => sanitizeText(part))
    .filter(Boolean)
    .join(' ');
  if (fullName) return fullName;
  return sanitizeText(user.name);
}

function applyLinkedBusinessDataToOperationProject(target, linkedBusiness, { syncCoreFields = false } = {}) {
  target.linkedBusinessId = String(linkedBusiness?._id || '');
  target.linkedBusinessTitle = sanitizeText(linkedBusiness?.title);
  target.commercialResponsible = resolveUserDisplayName(linkedBusiness?.owner);

  if (syncCoreFields) {
    target.name = sanitizeText(linkedBusiness?.title);
    target.client = sanitizeText(linkedBusiness?.client);
    target.scope = sanitizeText(linkedBusiness?.description);
  }
}

function buildHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function isGraphNameConflict(error) {
  const conflictCode = String(error?.code || '').toLowerCase();
  const conflictMessage = String(error?.message || '').toLowerCase();
  return Number(error?.status) === 409
    && (
      conflictCode.includes('namealreadyexists')
      || conflictCode.includes('itemalreadyexists')
      || conflictMessage.includes('name already exists')
      || conflictMessage.includes('already exists')
    );
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeSharePointTab(tabValue) {
  const raw = String(tabValue || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!raw) return '';
  if (['entrada', 'entradas', 'comercial-entrada', 'comercial-entradas'].includes(raw)) return 'comercial-entradas';
  if (['saida', 'saidas', 'comercial-saida', 'comercial-saidas'].includes(raw)) return 'comercial-saidas';
  if (['operacao-entrada', 'operacao-entradas', 'operacoes-entrada', 'operacoes-entradas'].includes(raw)) return 'operacoes-entradas';
  if (['operacao-saida', 'operacao-saidas', 'operacoes-saida', 'operacoes-saidas', 'pedido-compras', 'pedido de compras', 'pedido_de_compras', 'pedidodecompras', 'pedidocompras'].includes(raw)) return 'operacoes-saidas';

  return '';
}

function mapDriveItemToOperationProjectFile(item) {
  return {
    id: item.id,
    name: item.name,
    folder: Boolean(item.folder),
    folderChildCount: Number(item?.folder?.childCount || 0),
    size: item.size || 0,
    lastModifiedDateTime: item.lastModifiedDateTime || null,
    webUrl: item.webUrl || null,
    mimeType: item.file?.mimeType || null,
    parentId: item.parentReference?.id || null,
  };
}

function sortDriveItems(items) {
  return items.slice().sort((a, b) => {
    if (a.folder !== b.folder) return a.folder ? -1 : 1;
    return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  });
}

function toSafeDownloadFileName(value, fallback = 'arquivo') {
  const safe = String(value || '')
    .replace(/[\r\n"]/g, '')
    .trim();
  return safe || fallback;
}

function resolveOperationProjectYear(value) {
  const date = value ? new Date(value) : null;
  if (date && !Number.isNaN(date.getTime())) {
    return String(date.getFullYear());
  }

  const text = String(value || '');
  const match = text.match(/^(\d{4})/);
  if (match?.[1]) return match[1];

  return String(new Date().getFullYear());
}

async function getGraphAccessTokenForOperationProjectRequest(req) {
  try {
    const appToken = await acquireApplicationAccessToken();
    if (appToken) return appToken;
  } catch (_) {
    // fallback to delegated token if app token is not available/configured
  }

  try {
    const delegatedToken = await acquireDelegatedAccessToken(req);
    if (delegatedToken) return delegatedToken;
  } catch (_) {
    // handled below
  }

  throw buildHttpError(
    401,
    'Microsoft Graph token indisponivel. Configure permissoes de aplicacao ou conecte uma sessao Microsoft.'
  );
}

async function getDefaultRepositoryOrThrow(accessToken) {
  await ensureDefaultRepository(accessToken);
  const repositories = await listRepositories();
  if (!repositories.length) {
    throw buildHttpError(
      400,
      'Nenhum repositorio SharePoint configurado. Defina DRIVE_ID/ROOT_FOLDER_ID no backend ou cadastre um repositorio.'
    );
  }
  return repositories[0];
}

async function ensureChildFolderByName({ accessToken, driveId, parentId, folderName }) {
  const findExistingFolder = async () => {
    const children = await listChildren({
      accessToken,
      driveId,
      parentId,
    });

    return children.find((item) => item.folder && String(item.name || '').toLowerCase() === folderName.toLowerCase());
  };

  const existing = await findExistingFolder();
  if (existing?.id) return existing.id;

  let created;
  try {
    created = await createFolder({
      accessToken,
      driveId,
      parentId,
      name: folderName,
    });
  } catch (error) {
    if (!isGraphNameConflict(error)) {
      throw error;
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (attempt > 0) await wait(150 * attempt);
      const folderCreatedByConcurrentRequest = await findExistingFolder();
      if (folderCreatedByConcurrentRequest?.id) return folderCreatedByConcurrentRequest.id;
    }

    throw error;
  }

  if (!created?.id) {
    throw buildHttpError(502, `Nao foi possivel criar pasta "${folderName}" no SharePoint.`);
  }

  return created.id;
}

async function ensureChildFolderByPreferredOrLegacyName({
  accessToken,
  driveId,
  parentId,
  preferredFolderName,
  legacyFolderName = '',
}) {
  const findExistingFolder = async () => {
    const children = await listChildren({
      accessToken,
      driveId,
      parentId,
    });

    const preferred = children.find((item) => {
      return item.folder && String(item.name || '').toLowerCase() === preferredFolderName.toLowerCase();
    });
    if (preferred?.id) return preferred;

    const normalizedLegacyName = String(legacyFolderName || '').trim();
    if (normalizedLegacyName && normalizedLegacyName.toLowerCase() !== preferredFolderName.toLowerCase()) {
      return children.find((item) => {
        return item.folder && String(item.name || '').toLowerCase() === normalizedLegacyName.toLowerCase();
      });
    }

    return null;
  };

  const existing = await findExistingFolder();
  if (existing?.id) return existing.id;

  let created;
  try {
    created = await createFolder({
      accessToken,
      driveId,
      parentId,
      name: preferredFolderName,
    });
  } catch (error) {
    if (!isGraphNameConflict(error)) {
      throw error;
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (attempt > 0) await wait(150 * attempt);
      const folderCreatedByConcurrentRequest = await findExistingFolder();
      if (folderCreatedByConcurrentRequest?.id) return folderCreatedByConcurrentRequest.id;
    }

    throw error;
  }

  if (!created?.id) {
    throw buildHttpError(502, `Nao foi possivel criar pasta "${preferredFolderName}" no SharePoint.`);
  }

  return created.id;
}

async function ensureOperationProjectTabFolder({
  accessToken,
  repository,
  operationProjectId,
  operationProjectCreatedAt = '',
  tab,
  linkedBusinessId = '',
  linkedBusinessTitle = '',
}) {
  const rootFolderId = await ensureRepositoryRootFolderId(repository, accessToken);
  const tabFolderPath = SHAREPOINT_TAB_FOLDERS[tab];

  if (!tabFolderPath) {
    throw buildHttpError(400, 'Aba SharePoint invalida.');
  }

  const safeLinkedBusinessId = String(linkedBusinessId || '').trim();
  if (safeLinkedBusinessId) {
    const businessRootFolderId = await ensureChildFolderByName({
      accessToken,
      driveId: repository.driveId,
      parentId: rootFolderId,
      folderName: graphConfig.sharePoint.businessFilesRootFolderName,
    });

    const businessFolderName = getBusinessSharePointFolderName(safeLinkedBusinessId, linkedBusinessTitle);
    const businessFolderId = await ensureChildFolderByPreferredOrLegacyName({
      accessToken,
      driveId: repository.driveId,
      parentId: businessRootFolderId,
      preferredFolderName: businessFolderName,
      legacyFolderName: safeLinkedBusinessId,
    });

    let tabFolderId = businessFolderId;
    for (const folderName of tabFolderPath) {
      tabFolderId = await ensureChildFolderByName({
        accessToken,
        driveId: repository.driveId,
        parentId: tabFolderId,
        folderName,
      });
    }

    return {
      rootFolderId,
      operationRootFolderId: businessRootFolderId,
      operationProjectFolderId: businessFolderId,
      tabFolderId,
      tabFolderName: tabFolderPath[tabFolderPath.length - 1],
      sharePointLinkMode: 'business',
    };
  }

  const operationRootFolderId = await ensureChildFolderByName({
    accessToken,
    driveId: repository.driveId,
    parentId: rootFolderId,
    folderName: OPERATION_PROJECT_FILES_ROOT_FOLDER_NAME,
  });

  const operationYearFolderId = await ensureChildFolderByName({
    accessToken,
    driveId: repository.driveId,
    parentId: operationRootFolderId,
    folderName: resolveOperationProjectYear(operationProjectCreatedAt),
  });

  const operationProjectFolderId = await ensureChildFolderByName({
    accessToken,
    driveId: repository.driveId,
    parentId: operationYearFolderId,
    folderName: String(operationProjectId),
  });

  let tabFolderId = operationProjectFolderId;
  for (const folderName of tabFolderPath) {
    tabFolderId = await ensureChildFolderByName({
      accessToken,
      driveId: repository.driveId,
      parentId: tabFolderId,
      folderName,
    });
  }

  return {
    rootFolderId,
    operationRootFolderId,
    operationYearFolderId,
    operationProjectFolderId,
    tabFolderId,
    tabFolderName: tabFolderPath[tabFolderPath.length - 1],
    sharePointLinkMode: 'operation',
  };
}

async function ensureAllOperationProjectTabFolders({
  accessToken,
  repository,
  operationProjectId,
  operationProjectCreatedAt = '',
  linkedBusinessId = '',
  linkedBusinessTitle = '',
}) {
  const entries = [];
  for (const tabKey of Object.keys(SHAREPOINT_TAB_FOLDERS)) {
    const ensured = await ensureOperationProjectTabFolder({
      accessToken,
      repository,
      operationProjectId,
      operationProjectCreatedAt,
      tab: tabKey,
      linkedBusinessId,
      linkedBusinessTitle,
    });
    entries.push([tabKey, ensured]);
  }

  return Object.fromEntries(entries);
}

async function resolveFolderContextInsideTab({
  accessToken,
  driveId,
  tabFolderId,
  tabFolderName,
  requestedFolderId = '',
}) {
  const targetFolderId = String(requestedFolderId || '').trim() || String(tabFolderId);

  if (targetFolderId === String(tabFolderId)) {
    return {
      currentFolderId: String(tabFolderId),
      parentFolderId: null,
      breadcrumbs: [{ id: String(tabFolderId), name: String(tabFolderName || 'Raiz') }],
    };
  }

  let cursor = await getDriveItem({
    accessToken,
    driveId,
    itemId: targetFolderId,
  });

  if (!cursor?.id || !cursor?.folder) {
    throw buildHttpError(400, 'folderId invalido. Informe uma pasta existente.');
  }

  const chain = [cursor];
  let foundTabRoot = false;

  for (let depth = 0; depth < 40; depth += 1) {
    if (String(cursor.id) === String(tabFolderId)) {
      foundTabRoot = true;
      break;
    }

    const parentId = String(cursor?.parentReference?.id || '').trim();
    if (!parentId) break;

    cursor = await getDriveItem({
      accessToken,
      driveId,
      itemId: parentId,
    });

    if (!cursor?.id) break;
    chain.push(cursor);
  }

  if (!foundTabRoot) {
    throw buildHttpError(400, 'folderId fora do diretorio permitido desta aba.');
  }

  const breadcrumbs = chain
    .reverse()
    .map((item, index) => ({
      id: String(item.id),
      name: index === 0
        ? String(tabFolderName || item.name || 'Raiz')
        : String(item.name || 'Pasta'),
    }));

  const parentFolderId = breadcrumbs.length > 1
    ? breadcrumbs[breadcrumbs.length - 2].id
    : null;

  return {
    currentFolderId: breadcrumbs[breadcrumbs.length - 1]?.id || String(tabFolderId),
    parentFolderId,
    breadcrumbs,
  };
}

async function buildSharePointTabStats({ accessToken, driveId, tabFolderByTab }) {
  const entries = await Promise.all(
    Object.entries(tabFolderByTab).map(async ([tabKey, folderInfo]) => {
      const children = await listChildren({
        accessToken,
        driveId,
        parentId: folderInfo.tabFolderId,
      });

      const files = children.filter((item) => !item.folder).length;
      const folders = children.filter((item) => Boolean(item.folder)).length;

      return [tabKey, { files, folders, items: children.length }];
    })
  );

  return Object.fromEntries(entries);
}

function sendOperationProjectSharePointError(res, error) {
  if (error?.status) {
    return res.status(error.status).json({ message: error.message });
  }

  const mapped = mapGraphErrorToHttp(error);
  const message = mapped?.body?.error || 'Erro ao acessar SharePoint.';
  return res.status(mapped.status || 500).json({ message });
}

const REQUIRED_ACTION_KEYS = [
  'openingMeeting',
  'riskMatrixValidation',
  'artRequest',
  'satisfactionSurveyProgress',
  'projectClosing',
  'satisfactionSurveyClosing',
];
const RISK_MATRIX_FACTORS = ['domain', 'effort', 'experience', 'impact', 'duration', 'value'];
const OPENING_MEETING_CHECKLIST_KEYS = ['serviceExecutionInfoClear', 'riskMatrixRevalidated'];
const REPORT_SHIFT_KEYS = ['morning', 'afternoon', 'night'];
const REPORT_SECTION_KEYS = ['labor', 'equipments', 'activities', 'occurrences', 'comments', 'photos', 'attachments'];
const REQUIRED_ACTION_LABEL_BY_KEY = {
  openingMeeting: 'Realizacao da reuniao de abertura',
  riskMatrixValidation: 'Validacao da matriz de risco',
  artRequest: 'Solicitacao de ART',
  satisfactionSurveyProgress: 'Pesquisa de satisfacao',
  projectClosing: 'Realizacao da reuniao de encerramento',
  satisfactionSurveyClosing: 'Pesquisa de satisfacao de encerramento',
};

function sanitizeInteractionNotes(rawNotes = []) {
  if (!Array.isArray(rawNotes)) return [];

  return rawNotes
    .map((note, index) => {
      if (typeof note === 'string') {
        const content = sanitizeText(note);
        if (!content) return null;
        return {
          id: `interaction_${index + 1}`,
          author: 'Usuario',
          content,
          createdAt: new Date().toISOString(),
        };
      }

      if (!note || typeof note !== 'object') return null;

      const content = sanitizeText(note.content ?? note.text ?? note.message ?? '');
      if (!content) return null;

      const author = sanitizeText(note.author ?? note.user ?? 'Usuario') || 'Usuario';
      const id = sanitizeText(note.id) || `interaction_${index + 1}`;
      const parsedDate = new Date(note.createdAt || note.date || Date.now());
      const createdAt = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();

      return {
        id,
        author,
        content,
        createdAt,
      };
    })
    .filter(Boolean);
}

function resolveInteractionAuthor(user) {
  const fullName = [sanitizeText(user?.firstName), sanitizeText(user?.lastName)]
    .filter(Boolean)
    .join(' ');
  if (fullName) return fullName;
  return sanitizeText(user?.name) || 'Usuario';
}

function buildInteractionNote(content, user) {
  return {
    id: `interaction_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    author: resolveInteractionAuthor(user),
    content: sanitizeText(content),
    createdAt: new Date().toISOString(),
  };
}

function buildRequiredActionExecutionNotes(previousActions, nextActions, user) {
  const previous = sanitizeRequiredActions(previousActions);
  const next = sanitizeRequiredActions(nextActions);
  const notes = [];

  REQUIRED_ACTION_KEYS.forEach((key) => {
    if (previous[key]) return;
    if (!next[key]) return;
    const actionLabel = REQUIRED_ACTION_LABEL_BY_KEY[key] || key;
    notes.push(buildInteractionNote(`Acao obrigatoria executada: ${actionLabel}.`, user));
  });

  return notes;
}

function sanitizeRequiredActions(rawActions = {}) {
  const source = (rawActions && typeof rawActions === 'object') ? rawActions : {};
  return REQUIRED_ACTION_KEYS.reduce((acc, key) => {
    acc[key] = Boolean(source[key]);
    return acc;
  }, {});
}

function sanitizeCrosscheckingPayload(rawCrosschecking) {
  if (!rawCrosschecking || typeof rawCrosschecking !== 'object' || Array.isArray(rawCrosschecking)) {
    return null;
  }
  try {
    return JSON.parse(JSON.stringify(rawCrosschecking));
  } catch (error) {
    return null;
  }
}

function sanitizeRiskMatrixScore(value) {
  const parsed = Number(value);
  if ([1, 2, 3].includes(parsed)) return parsed;
  return 0;
}

function classifyRiskMatrixScore(score) {
  if (!Number.isFinite(score)) return '';
  if (score <= 14) return 'Baixo';
  if (score <= 26) return 'Medio';
  return 'Alto';
}

function sanitizeRiskMatrixPayload(rawRiskMatrix) {
  if (!rawRiskMatrix || typeof rawRiskMatrix !== 'object' || Array.isArray(rawRiskMatrix)) {
    return null;
  }

  const severitySource = (rawRiskMatrix.severity && typeof rawRiskMatrix.severity === 'object')
    ? rawRiskMatrix.severity
    : {};
  const probabilitySource = (rawRiskMatrix.probability && typeof rawRiskMatrix.probability === 'object')
    ? rawRiskMatrix.probability
    : {};

  const severity = {};
  const probability = {};

  RISK_MATRIX_FACTORS.forEach((factor) => {
    severity[factor] = sanitizeRiskMatrixScore(severitySource[factor]);
    probability[factor] = sanitizeRiskMatrixScore(probabilitySource[factor]);
  });

  const complete = RISK_MATRIX_FACTORS.every((factor) => severity[factor] > 0 && probability[factor] > 0);
  const riskFinal = RISK_MATRIX_FACTORS.reduce((sum, factor) => (
    sum + (severity[factor] * probability[factor])
  ), 0);

  return {
    severity,
    probability,
    riskFinal,
    classification: complete ? classifyRiskMatrixScore(riskFinal) : '',
    completed: complete,
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeOpeningMeetingParticipants(rawParticipants) {
  if (!Array.isArray(rawParticipants)) return [];

  const participants = [];
  const seen = new Set();
  rawParticipants.forEach((participant) => {
    const source = (participant && typeof participant === 'object' && !Array.isArray(participant))
      ? participant
      : { name: participant };
    const userId = sanitizeText(source.userId || source.id || source._id).replace(/[^a-fA-F0-9]/g, '');
    const name = sanitizeText(source.name);
    const email = sanitizeText(source.email).toLowerCase();
    if (!userId && !name && !email) return;
    const key = (userId || email || name)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!key || seen.has(key)) return;
    seen.add(key);
    participants.push({
      userId,
      name: name || email || 'Usuario',
      email,
      signedAt: source.signedAt ? sanitizeText(source.signedAt) : null,
      signedBy: source.signedBy ? sanitizeText(source.signedBy).replace(/[^a-fA-F0-9]/g, '') : null,
    });
  });

  return participants.slice(0, 100);
}

function sanitizeOpeningMeetingPayload(rawOpeningMeeting) {
  if (!rawOpeningMeeting || typeof rawOpeningMeeting !== 'object' || Array.isArray(rawOpeningMeeting)) {
    return null;
  }

  const participants = sanitizeOpeningMeetingParticipants(rawOpeningMeeting.participants);
  const checklistSource = (rawOpeningMeeting.checklist && typeof rawOpeningMeeting.checklist === 'object')
    ? rawOpeningMeeting.checklist
    : {};
  const responsesSource = (rawOpeningMeeting.responses && typeof rawOpeningMeeting.responses === 'object' && !Array.isArray(rawOpeningMeeting.responses))
    ? rawOpeningMeeting.responses
    : {};
  const responses = {};

  Object.entries(responsesSource).forEach(([key, value]) => {
    const safeKey = sanitizeText(key).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeKey) return;
    if (Array.isArray(value)) {
      responses[safeKey] = value
        .map((item) => sanitizeText(item))
        .filter(Boolean)
        .slice(0, 100);
      return;
    }
    responses[safeKey] = sanitizeText(value);
  });

  const checklist = OPENING_MEETING_CHECKLIST_KEYS.reduce((acc, key) => {
    acc[key] = Boolean(checklistSource[key]);
    return acc;
  }, {});

  const completed = Boolean(rawOpeningMeeting.completed);

  let finalizedAt = null;
  if (completed) {
    const parsedFinalizedAt = new Date(rawOpeningMeeting.finalizedAt || Date.now());
    finalizedAt = Number.isNaN(parsedFinalizedAt.getTime())
      ? new Date().toISOString()
      : parsedFinalizedAt.toISOString();
  }

  return {
    participants,
    checklist,
    responses,
    completed,
    finalizedAt,
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeDateOnly(value) {
  const raw = sanitizeText(value);
  if (!raw) return '';
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function sanitizeTimeField(value) {
  const raw = sanitizeText(value);
  if (!raw) return '';
  const match = raw.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return '';
  return `${match[1]}:${match[2]}`;
}

function sanitizeReportNumber(value, fallback = 1) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(parsed, 999999);
  }
  return fallback;
}

function normalizeReportWeatherCondition(value) {
  const normalized = sanitizeText(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!normalized) return '';
  if (['claro', 'clear', 'sunny'].includes(normalized)) return 'claro';
  if (['nublado', 'cloudy'].includes(normalized)) return 'nublado';
  if (['chuvoso', 'rain', 'rainy'].includes(normalized)) return 'chuvoso';
  return '';
}

function normalizeReportWorkability(value) {
  const normalized = sanitizeText(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!normalized) return '';
  if (['praticavel', 'praticavel.', 'practicable'].includes(normalized)) return 'praticavel';
  if (['impraticavel', 'impracticable'].includes(normalized)) return 'impraticavel';
  return '';
}

function sanitizeReportRainIndex(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value)
    .trim()
    .replace(',', '.')
    .replace(/[^\d.-]/g, '');
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Number(parsed.toFixed(2));
}

function sanitizeReportListEntries(rawEntries = []) {
  if (!Array.isArray(rawEntries)) return [];

  const entries = rawEntries
    .map((entry, index) => {
      if (typeof entry === 'string') {
        const text = sanitizeText(entry);
        if (!text) return null;
        return {
          id: `entry_${index + 1}`,
          text,
          createdAt: new Date().toISOString(),
        };
      }

      if (!entry || typeof entry !== 'object') return null;
      const text = sanitizeText(entry.text ?? entry.description ?? entry.label ?? entry.name ?? entry.value ?? '');
      if (!text) return null;

      const rawCreatedAt = new Date(entry.createdAt || Date.now());
      const createdAt = Number.isNaN(rawCreatedAt.getTime())
        ? new Date().toISOString()
        : rawCreatedAt.toISOString();

      return {
        id: sanitizeText(entry.id) || `entry_${index + 1}`,
        text,
        createdAt,
      };
    })
    .filter(Boolean);

  return entries.slice(0, 500);
}

function sanitizeOperationReportPayload(rawReport, index = 0) {
  if (!rawReport || typeof rawReport !== 'object' || Array.isArray(rawReport)) {
    return null;
  }

  const today = new Date().toISOString().slice(0, 10);
  const date = sanitizeDateOnly(rawReport.date) || today;

  const workHoursSource = (rawReport.workHours && typeof rawReport.workHours === 'object')
    ? rawReport.workHours
    : {};
  const weatherSource = (rawReport.weather && typeof rawReport.weather === 'object')
    ? rawReport.weather
    : {};
  const sectionsSource = (rawReport.sections && typeof rawReport.sections === 'object')
    ? rawReport.sections
    : {};

  const shifts = REPORT_SHIFT_KEYS.reduce((acc, shiftKey) => {
    const shiftSource = (weatherSource[shiftKey] && typeof weatherSource[shiftKey] === 'object')
      ? weatherSource[shiftKey]
      : {};
    acc[shiftKey] = {
      enabled: Boolean(shiftSource.enabled),
      condition: normalizeReportWeatherCondition(shiftSource.condition),
      workability: normalizeReportWorkability(shiftSource.workability),
    };
    return acc;
  }, {});

  const sections = REPORT_SECTION_KEYS.reduce((acc, sectionKey) => {
    acc[sectionKey] = sanitizeReportListEntries(sectionsSource[sectionKey]);
    return acc;
  }, {});

  const parsedCreatedAt = new Date(rawReport.createdAt || Date.now());
  const createdAt = Number.isNaN(parsedCreatedAt.getTime())
    ? new Date().toISOString()
    : parsedCreatedAt.toISOString();

  return {
    id: sanitizeText(rawReport.id) || `report_${Date.now().toString(36)}_${index + 1}`,
    reportNumber: sanitizeReportNumber(rawReport.reportNumber, index + 1),
    date,
    weekday: sanitizeText(rawReport.weekday).slice(0, 40),
    projectCode: sanitizeText(rawReport.projectCode).slice(0, 140),
    workHours: {
      start: sanitizeTimeField(workHoursSource.start),
      end: sanitizeTimeField(workHoursSource.end),
      breakStart: sanitizeTimeField(workHoursSource.breakStart),
      breakEnd: sanitizeTimeField(workHoursSource.breakEnd),
    },
    weather: {
      ...shifts,
      rainIndexMm: sanitizeReportRainIndex(weatherSource.rainIndexMm),
    },
    sections,
    createdAt,
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeReportsPayload(rawReports) {
  if (!Array.isArray(rawReports)) return null;

  const reports = rawReports
    .map((report, index) => sanitizeOperationReportPayload(report, index))
    .filter(Boolean)
    .slice(0, 500);

  const seenIds = new Set();
  reports.forEach((report, index) => {
    let nextId = String(report.id || '').trim();
    if (!nextId) {
      nextId = `report_${index + 1}`;
    }

    if (!seenIds.has(nextId)) {
      seenIds.add(nextId);
      report.id = nextId;
      return;
    }

    let suffix = 2;
    let candidate = `${nextId}_${suffix}`;
    while (seenIds.has(candidate)) {
      suffix += 1;
      candidate = `${nextId}_${suffix}`;
    }
    seenIds.add(candidate);
    report.id = candidate;
  });

  return reports;
}

function buildOperationProjectPayload(payload = {}, { forCreate = false } = {}) {
  const update = {};
  const fields = [
    'name',
    'client',
    'scope',
    'linkedBusinessId',
    'linkedBusinessTitle',
    'operationsResponsible',
    'commercialResponsible',
    'costCenterNumber',
    'companyCnpj',
    'supplyContacts',
    'purchaseOrder',
    'expectedEquipment',
    'serviceConditions',
    'requiredEpis',
    'artIssuanceLocation',
    'adjustmentIndex',
    'integration',
    'trainingList',
    'requiredCertifications',
    'requiredAccessDocumentation',
    'badgeReleaseDeadline',
  ];

  fields.forEach((field) => {
    if (payload[field] !== undefined) {
      update[field] = sanitizeText(payload[field]);
    }
  });

  if (payload.projectStage !== undefined) {
    update.projectStage = normalizeProjectStageValue(payload.projectStage);
  }

  if (payload.totalValue !== undefined) {
    update.totalValue = parseNumericCurrencyValue(payload.totalValue, 0);
  }

  if (forCreate && update.badgeReleaseDeadline === undefined) {
    update.badgeReleaseDeadline = 'Apos integracao';
  }

  if (payload.interactionNotes !== undefined) {
    update.interactionNotes = sanitizeInteractionNotes(payload.interactionNotes);
  }
  if (payload.requiredActions !== undefined) {
    update.requiredActions = sanitizeRequiredActions(payload.requiredActions);
  } else if (forCreate) {
    update.requiredActions = sanitizeRequiredActions();
  }

  return update;
}

function validateProjectStage(stage) {
  if (stage === undefined) return null;
  if (OPERATION_PROJECT_STAGE_OPTIONS.includes(stage)) return null;
  return `projectStage invalido. Use: ${OPERATION_PROJECT_STAGE_OPTIONS.join(', ')}`;
}

async function getScopeFilter(user) {
  if (ACCESS === 'unlimited') return {};
  return buildContractScopeFilter(user);
}

async function getEditFilter(user) {
  if (ACCESS === 'unlimited') return {};
  return buildContractEditScopeFilter(user);
}

async function checkOperationProjectAccess(user, operationProjectId) {
  const scopeFilter = await getScopeFilter(user);
  return OperationProject.findOne({ _id: operationProjectId, ...scopeFilter })
    .populate({ path: 'owner', select: 'firstName lastName team permission role' });
}

async function checkOperationProjectEditAccess(user, operationProjectId) {
  const editFilter = await getEditFilter(user);
  return OperationProject.findOne({ _id: operationProjectId, ...editFilter });
}

async function resolveLinkedBusinessForOperationProject(user, businessId) {
  const safeBusinessId = sanitizeText(businessId);
  if (!safeBusinessId) return null;

  const scopeFilter = ACCESS === 'unlimited' ? {} : await buildBusinessScopeFilter(user);
  const business = await Business.findOne({ _id: safeBusinessId, ...scopeFilter })
    .select('_id title client description owner')
    .populate({ path: 'owner', select: 'firstName lastName name' });
  return business;
}

async function getOperationProjects(req, res) {
  try {
    const scopeFilter = await getScopeFilter(req.user);
    const filter = { ...scopeFilter };

    if (req.query.stage) {
      filter.projectStage = normalizeProjectStageValue(req.query.stage);
    }

    const projects = await OperationProject.find(filter)
      .select([
        'name',
        'client',
        'totalValue',
        'projectStage',
        'linkedBusinessTitle',
        'costCenterNumber',
        'commercialResponsible',
        'operationsResponsible',
        'createdAt',
        'updatedAt',
      ].join(' '))
      .sort({ updatedAt: -1 })
      .lean();

    res.json(projects);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function getOperationProject(req, res) {
  try {
    const project = await checkOperationProjectAccess(req.user, req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    res.json(project);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function listBillingTickets(req, res) {
  try {
    const scopeFilter = await getScopeFilter(req.user);
    const filter = { ...scopeFilter };
    const projectId = sanitizeText(req.query?.projectId);
    const statusQueryRaw = sanitizeText(req.query?.status);
    const statusQueryNormalized = normalizeBillingStatusValue(statusQueryRaw);
    const normalizedStatusText = statusQueryRaw
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const shouldFilterByStatus = Boolean(statusQueryRaw) && normalizedStatusText !== 'all';

    if (shouldFilterByStatus && !OPERATION_PROJECT_BILLING_STATUS_OPTIONS.includes(statusQueryNormalized)) {
      return res.status(400).json({
        message: `status invalido. Use: all, ${OPERATION_PROJECT_BILLING_STATUS_OPTIONS.join(', ')}`,
      });
    }

    if (projectId) {
      filter._id = projectId;
    }

    const projects = await OperationProject.find(filter)
      .select('name client billingTickets updatedAt')
      .sort({ updatedAt: -1 })
      .lean();

    const items = projects.flatMap((project) => {
      const tickets = Array.isArray(project?.billingTickets) ? project.billingTickets : [];
      return tickets
        .map((ticket) => mapBillingTicketToResponse(ticket, project))
        .filter((ticket) => {
          if (!shouldFilterByStatus) return true;
          return ticket.status === statusQueryNormalized;
        });
    });

    items.sort((a, b) => {
      const statusWeightA = a.status === BILLING_STATUS_PENDING ? 0 : 1;
      const statusWeightB = b.status === BILLING_STATUS_PENDING ? 0 : 1;
      if (statusWeightA !== statusWeightB) return statusWeightA - statusWeightB;

      const dateA = new Date(a.requestedAt || 0).getTime();
      const dateB = new Date(b.requestedAt || 0).getTime();
      return dateB - dateA;
    });

    const summary = items.reduce((acc, item) => {
      acc.total += 1;
      if (item.status === BILLING_STATUS_COMPLETED) {
        acc.completed += 1;
      } else {
        acc.pending += 1;
      }
      return acc;
    }, { total: 0, pending: 0, completed: 0 });

    return res.status(200).json({ items, summary });
  } catch (error) {
    logger.error('Failed to list operation project billing tickets', { error: error.message });
    return res.status(500).json({ message: 'Server error' });
  }
}

async function createBillingTicket(req, res) {
  try {
    const operationProjectId = req.params.id;
    const project = await checkOperationProjectEditAccess(req.user, operationProjectId);
    if (!project) {
      return res.status(404).json({ message: 'Operation project not found or not authorized' });
    }

    const measurementDate = sanitizeBillingMeasurementDate(req.body?.measurementDate);
    const costCenter = sanitizeText(req.body?.costCenter);
    const bmContact = sanitizeText(req.body?.bmContact);
    const comments = sanitizeText(req.body?.comments);
    const value = parseNumericCurrencyValue(req.body?.value, Number.NaN);

    if (!measurementDate) {
      return res.status(400).json({ message: 'measurementDate e obrigatorio.' });
    }
    if (!costCenter) {
      return res.status(400).json({ message: 'costCenter e obrigatorio.' });
    }
    if (!bmContact) {
      return res.status(400).json({ message: 'bmContact e obrigatorio.' });
    }
    if (!Number.isFinite(value) || value <= 0) {
      return res.status(400).json({ message: 'value deve ser um numero positivo.' });
    }

    const ticket = {
      measurementDate,
      costCenter,
      bmContact,
      value,
      comments,
      invoiceNumber: '',
      status: BILLING_STATUS_PENDING,
      requestedAt: new Date(),
      finalizedAt: null,
    };

    if (!Array.isArray(project.billingTickets)) {
      project.billingTickets = [];
    }
    project.billingTickets.push(ticket);
    await project.save();

    const createdTicket = project.billingTickets[project.billingTickets.length - 1];
    return res.status(201).json({
      ticket: mapBillingTicketToResponse(createdTicket, project),
      billingTickets: mapProjectBillingTickets(project),
    });
  } catch (error) {
    logger.error('Failed to create operation project billing ticket', {
      operationProjectId: req.params.id,
      error: error.message,
    });
    return res.status(500).json({ message: 'Server error' });
  }
}

async function finalizeBillingTicket(req, res) {
  try {
    const operationProjectId = req.params.id;
    const ticketId = sanitizeText(req.params.ticketId);
    if (!ticketId) {
      return res.status(400).json({ message: 'ticketId e obrigatorio.' });
    }

    const project = await checkOperationProjectEditAccess(req.user, operationProjectId);
    if (!project) {
      return res.status(404).json({ message: 'Operation project not found or not authorized' });
    }

    const invoiceNumber = sanitizeText(req.body?.invoiceNumber);
    if (!invoiceNumber) {
      return res.status(400).json({ message: 'invoiceNumber e obrigatorio para finalizar.' });
    }

    const tickets = Array.isArray(project.billingTickets) ? project.billingTickets : [];
    const ticket = tickets.find((item) => String(item?._id || '') === ticketId);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket de faturamento nao encontrado.' });
    }

    ticket.invoiceNumber = invoiceNumber;
    ticket.status = BILLING_STATUS_COMPLETED;
    ticket.finalizedAt = new Date();

    await project.save();

    return res.status(200).json({
      ticket: mapBillingTicketToResponse(ticket, project),
      billingTickets: mapProjectBillingTickets(project),
    });
  } catch (error) {
    logger.error('Failed to finalize operation project billing ticket', {
      operationProjectId: req.params.id,
      ticketId: req.params.ticketId,
      error: error.message,
    });
    return res.status(500).json({ message: 'Server error' });
  }
}

async function createOperationProject(req, res) {
  try {
    const rawReports = req.body?.reports ?? req.body?.others?.reports;
    const sanitizedReports = rawReports !== undefined
      ? sanitizeReportsPayload(rawReports)
      : undefined;
    const rawCrosschecking = req.body?.crosschecking;
    const sanitizedCrosschecking = rawCrosschecking !== undefined
      ? sanitizeCrosscheckingPayload(rawCrosschecking)
      : undefined;
    const rawRiskMatrix = req.body?.riskMatrix;
    const sanitizedRiskMatrix = rawRiskMatrix !== undefined
      ? sanitizeRiskMatrixPayload(rawRiskMatrix)
      : undefined;
    const rawOpeningMeeting = req.body?.openingMeeting;
    const sanitizedOpeningMeeting = rawOpeningMeeting !== undefined
      ? sanitizeOpeningMeetingPayload(rawOpeningMeeting)
      : undefined;
    if (rawCrosschecking !== undefined && !sanitizedCrosschecking) {
      return res.status(400).json({ message: 'Crosschecking invalido.' });
    }
    if (rawRiskMatrix !== undefined && !sanitizedRiskMatrix) {
      return res.status(400).json({ message: 'Matriz de risco invalida.' });
    }
    if (rawOpeningMeeting !== undefined && !sanitizedOpeningMeeting) {
      return res.status(400).json({ message: 'Reuniao de abertura invalida.' });
    }
    if (rawReports !== undefined && !sanitizedReports) {
      return res.status(400).json({ message: 'Relatorios invalidos.' });
    }

    const payload = buildOperationProjectPayload(req.body, { forCreate: true });

    if (!payload.name) {
      return res.status(400).json({ message: 'Nome do projeto e obrigatorio' });
    }
    if (sanitizedOpeningMeeting?.completed) {
      payload.requiredActions = sanitizeRequiredActions({
        ...payload.requiredActions,
        openingMeeting: true,
      });
      if (!payload.projectStage || normalizeProjectStageValue(payload.projectStage) === 'Abertura') {
        payload.projectStage = 'Contrato em andamento';
      }
    }

    const stageError = validateProjectStage(payload.projectStage);
    if (stageError) {
      return res.status(400).json({ message: stageError });
    }

    if (payload.linkedBusinessId) {
      const linkedBusiness = await resolveLinkedBusinessForOperationProject(req.user, payload.linkedBusinessId);
      if (!linkedBusiness) {
        return res.status(400).json({ message: 'Negocio vinculado invalido ou sem acesso.' });
      }
      applyLinkedBusinessDataToOperationProject(payload, linkedBusiness, { syncCoreFields: true });
      const manualCommercialResponsible = sanitizeText(req.body?.commercialResponsible);
      if (manualCommercialResponsible) {
        payload.commercialResponsible = manualCommercialResponsible;
      }
    } else if (payload.linkedBusinessTitle) {
      payload.linkedBusinessTitle = '';
    }

    const othersPayload = {};
    if (sanitizedCrosschecking !== undefined) {
      othersPayload.crosschecking = sanitizedCrosschecking;
    }
    if (sanitizedRiskMatrix !== undefined) {
      othersPayload.riskMatrix = sanitizedRiskMatrix;
    }
    if (sanitizedOpeningMeeting !== undefined) {
      othersPayload.openingMeeting = sanitizedOpeningMeeting;
    }
    if (sanitizedReports !== undefined) {
      othersPayload.reports = sanitizedReports;
    }

    const project = new OperationProject({
      ...payload,
      ...(Object.keys(othersPayload).length > 0
        ? { others: othersPayload }
        : {}),
      owner: req.user._id,
      team: getContractTeamFromUser(req.user),
    });

    await project.save();
    logger.info('Created operation project', { projectId: project._id, owner: req.user._id });

    const populatedProject = await OperationProject.findById(project._id)
      .populate({ path: 'owner', select: 'firstName lastName team permission role' });

    res.status(201).json(populatedProject || project);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function updateOperationProject(req, res) {
  try {
    const rawReports = req.body?.reports ?? req.body?.others?.reports;
    const sanitizedReports = rawReports !== undefined
      ? sanitizeReportsPayload(rawReports)
      : undefined;
    const rawCrosschecking = req.body?.crosschecking;
    const sanitizedCrosschecking = rawCrosschecking !== undefined
      ? sanitizeCrosscheckingPayload(rawCrosschecking)
      : undefined;
    const rawRiskMatrix = req.body?.riskMatrix;
    const sanitizedRiskMatrix = rawRiskMatrix !== undefined
      ? sanitizeRiskMatrixPayload(rawRiskMatrix)
      : undefined;
    const rawOpeningMeeting = req.body?.openingMeeting;
    const sanitizedOpeningMeeting = rawOpeningMeeting !== undefined
      ? sanitizeOpeningMeetingPayload(rawOpeningMeeting)
      : undefined;
    if (rawCrosschecking !== undefined && !sanitizedCrosschecking) {
      return res.status(400).json({ message: 'Crosschecking invalido.' });
    }
    if (rawRiskMatrix !== undefined && !sanitizedRiskMatrix) {
      return res.status(400).json({ message: 'Matriz de risco invalida.' });
    }
    if (rawOpeningMeeting !== undefined && !sanitizedOpeningMeeting) {
      return res.status(400).json({ message: 'Reuniao de abertura invalida.' });
    }
    if (rawReports !== undefined && !sanitizedReports) {
      return res.status(400).json({ message: 'Relatorios invalidos.' });
    }

    const payload = buildOperationProjectPayload(req.body);

    if (payload.projectStage !== undefined) {
      const stageError = validateProjectStage(payload.projectStage);
      if (stageError) {
        return res.status(400).json({ message: stageError });
      }
    }

    if (payload.name !== undefined && !payload.name) {
      return res.status(400).json({ message: 'Nome do projeto e obrigatorio' });
    }

    const updateData = { ...payload };
    if (sanitizedCrosschecking !== undefined) {
      updateData['others.crosschecking'] = sanitizedCrosschecking;
    }
    if (sanitizedRiskMatrix !== undefined) {
      updateData['others.riskMatrix'] = sanitizedRiskMatrix;
    }
    if (sanitizedOpeningMeeting !== undefined) {
      updateData['others.openingMeeting'] = sanitizedOpeningMeeting;
    }
    if (sanitizedReports !== undefined) {
      updateData['others.reports'] = sanitizedReports;
    }

    if (payload.linkedBusinessId !== undefined) {
      if (!payload.linkedBusinessId) {
        updateData.linkedBusinessId = '';
        updateData.linkedBusinessTitle = '';
      } else {
        const linkedBusiness = await resolveLinkedBusinessForOperationProject(req.user, payload.linkedBusinessId);
        if (!linkedBusiness) {
          return res.status(400).json({ message: 'Negocio vinculado invalido ou sem acesso.' });
        }
        applyLinkedBusinessDataToOperationProject(updateData, linkedBusiness, { syncCoreFields: true });
        if (req.body?.commercialResponsible !== undefined) {
          updateData.commercialResponsible = sanitizeText(req.body.commercialResponsible);
        }
      }
    }

    if (req.body.team !== undefined) {
      if (!isAdminUser(req.user)) {
        return res.status(403).json({ message: 'Only admin can update team' });
      }
      const normalizedTeam = normalizeBusinessTeamOption(req.body.team);
      if (!normalizedTeam) {
        return res.status(400).json({ message: 'Invalid team' });
      }
      updateData.team = normalizedTeam;
    }

    if (req.body.owner !== undefined) {
      if (!isAdminUser(req.user)) {
        return res.status(403).json({ message: 'Only admin can update owner' });
      }
      updateData.owner = req.body.owner;
    }

    const editFilter = await getEditFilter(req.user);
    const existingProject = await OperationProject.findOne({ _id: req.params.id, ...editFilter });
    if (!existingProject) {
      return res.status(404).json({ message: 'Operation project not found or not authorized' });
    }

    if (sanitizedOpeningMeeting?.completed) {
      const nextRequiredActions = sanitizeRequiredActions(
        updateData.requiredActions !== undefined
          ? updateData.requiredActions
          : existingProject.requiredActions
      );
      nextRequiredActions.openingMeeting = true;
      updateData.requiredActions = nextRequiredActions;
    }

    if (updateData.requiredActions !== undefined) {
      const previousRequiredActions = sanitizeRequiredActions(existingProject.requiredActions);
      const nextRequiredActions = sanitizeRequiredActions(updateData.requiredActions);
      const shouldMoveToOperationStage = !previousRequiredActions.openingMeeting
        && nextRequiredActions.openingMeeting
        && updateData.projectStage === undefined
        && normalizeProjectStageValue(existingProject.projectStage) === 'Abertura';
      if (shouldMoveToOperationStage) {
        updateData.projectStage = 'Contrato em andamento';
      }
    }

    if (updateData.requiredActions !== undefined) {
      const executionNotes = buildRequiredActionExecutionNotes(
        existingProject.requiredActions,
        updateData.requiredActions,
        req.user
      );
      if (executionNotes.length > 0) {
        const baseNotes = updateData.interactionNotes !== undefined
          ? sanitizeInteractionNotes(updateData.interactionNotes)
          : sanitizeInteractionNotes(existingProject.interactionNotes);
        updateData.interactionNotes = [...baseNotes, ...executionNotes];
      }
    }

    const project = await OperationProject.findOneAndUpdate(
      { _id: existingProject._id },
      updateData,
      { new: true, runValidators: true }
    );
    if (!project) {
      return res.status(404).json({ message: 'Operation project not found or not authorized' });
    }

    logger.info('Updated operation project', { projectId: project._id, owner: req.user._id });
    const populatedProject = await OperationProject.findById(project._id)
      .populate({ path: 'owner', select: 'firstName lastName team permission role' });
    res.json(populatedProject || project);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function getMyOpeningMeetingSignatures(req, res) {
  try {
    const scopeFilter = await getScopeFilter(req.user);
    const userId = String(req.user?._id || '');
    const projects = await OperationProject.find({ ...scopeFilter, 'others.openingMeeting.participants.userId': userId })
      .select('name client projectStage others.openingMeeting updatedAt');

    const signatures = [];
    projects.forEach((project) => {
      const participants = sanitizeOpeningMeetingParticipants(project?.others?.openingMeeting?.participants);
      participants
        .filter((participant) => participant.userId === userId)
        .forEach((participant) => {
          signatures.push({
            projectId: project._id,
            projectName: project.name,
            client: project.client,
            projectStage: project.projectStage,
            participant,
            pending: !participant.signedAt,
            updatedAt: project.updatedAt,
          });
        });
    });

    signatures.sort((a, b) => Number(b.pending) - Number(a.pending)
      || new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());

    res.json(signatures);
  } catch (error) {
    logger.error('Failed to list opening meeting signatures', { error: error.message, userId: req.user?._id });
    res.status(500).json({ message: 'Falha ao buscar pendencias de assinatura.' });
  }
}

async function signOpeningMeeting(req, res) {
  try {
    const operationProject = await checkOperationProjectAccess(req.user, req.params.id);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const userId = String(req.user?._id || '');
    const openingMeeting = sanitizeOpeningMeetingPayload(operationProject?.others?.openingMeeting || { responses: {} });
    const participants = sanitizeOpeningMeetingParticipants(openingMeeting.participants);
    const participantIndex = participants.findIndex((participant) => participant.userId === userId);
    if (participantIndex < 0) {
      return res.status(403).json({ message: 'Usuario nao esta listado como participante desta reuniao.' });
    }

    participants[participantIndex] = {
      ...participants[participantIndex],
      signedAt: new Date().toISOString(),
      signedBy: userId,
    };

    const nextOpeningMeeting = {
      ...openingMeeting,
      participants,
      completed: Boolean(openingMeeting.completed),
      finalizedAt: openingMeeting.finalizedAt || null,
      updatedAt: new Date().toISOString(),
    };

    const updated = await OperationProject.findByIdAndUpdate(
      operationProject._id,
      { 'others.openingMeeting': nextOpeningMeeting },
      { new: true }
    ).populate({ path: 'owner', select: 'firstName lastName team permission role' });

    res.json(updated || operationProject);
  } catch (error) {
    logger.error('Failed to sign opening meeting', { error: error.message, projectId: req.params.id, userId: req.user?._id });
    res.status(500).json({ message: 'Falha ao assinar reuniao de abertura.' });
  }
}

async function deleteOperationProject(req, res) {
  try {
    const editFilter = await getEditFilter(req.user);
    const project = await OperationProject.findOneAndDelete({ _id: req.params.id, ...editFilter });

    if (!project) {
      return res.status(404).json({ message: 'Operation project not found or not authorized' });
    }

    logger.info('Deleted operation project', { projectId: project._id, owner: req.user._id });
    res.json({ message: 'Operation project deleted successfully' });
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function listSharePointFiles(req, res) {
  try {
    const operationProjectId = req.params.id;
    const tab = normalizeSharePointTab(req.query.tab);
    const folderId = String(req.query.folderId || '').trim();
    if (!tab) {
      return res.status(400).json({ message: SHAREPOINT_TAB_ERROR_MESSAGE });
    }

    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const tabFolderByTab = await ensureAllOperationProjectTabFolders({
      accessToken,
      repository,
      operationProjectId,
      operationProjectCreatedAt: operationProject?.createdAt,
      linkedBusinessId: operationProject?.linkedBusinessId,
      linkedBusinessTitle: operationProject?.linkedBusinessTitle,
    });
    const activeTabFolder = tabFolderByTab[tab];
    const { tabFolderId, tabFolderName } = activeTabFolder;

    const folderContext = await resolveFolderContextInsideTab({
      accessToken,
      driveId: repository.driveId,
      tabFolderId,
      tabFolderName,
      requestedFolderId: folderId,
    });
    const currentFolder = await getDriveItem({
      accessToken,
      driveId: repository.driveId,
      itemId: folderContext.currentFolderId,
    });
    let currentFolderWebUrl = String(currentFolder?.webUrl || '').trim();
    if (!currentFolderWebUrl) {
      try {
        const sharedLink = await createViewLink({
          accessToken,
          driveId: repository.driveId,
          itemId: folderContext.currentFolderId,
        });
        currentFolderWebUrl = String(sharedLink?.link?.webUrl || '').trim();
      } catch (linkError) {
        logger.warn('Failed to create operation project sharepoint folder link', {
          operationProjectId: req.params.id,
          folderId: folderContext.currentFolderId,
          error: linkError.message,
        });
      }
    }

    const children = await listChildren({
      accessToken,
      driveId: repository.driveId,
      parentId: folderContext.currentFolderId,
    });

    const tabStats = await buildSharePointTabStats({
      accessToken,
      driveId: repository.driveId,
      tabFolderByTab,
    });

    const items = sortDriveItems(children.map(mapDriveItemToOperationProjectFile));
    return res.status(200).json({
      tab,
      tabFolderName,
      operationProjectId: String(operationProjectId),
      folderId: folderContext.currentFolderId,
      currentFolderWebUrl: currentFolderWebUrl || null,
      parentFolderId: folderContext.parentFolderId,
      breadcrumbs: folderContext.breadcrumbs,
      tabStats,
      items,
    });
  } catch (error) {
    logger.error('Failed to list operation project sharepoint files', {
      operationProjectId: req.params.id,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

async function createSharePointUploadSession(req, res) {
  try {
    const operationProjectId = req.params.id;
    const tab = normalizeSharePointTab(req.body?.tab);
    const parentFolderId = String(req.body?.parentFolderId || '').trim();
    if (!tab) {
      return res.status(400).json({ message: SHAREPOINT_TAB_ERROR_MESSAGE });
    }

    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const fileName = assertValidItemName(req.body?.fileName || '');
    const fileSize = Number(req.body?.fileSize || 0);
    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return res.status(400).json({ message: 'fileSize deve ser um numero positivo.' });
    }
    if (fileSize > graphConfig.upload.maxFileSizeBytes) {
      return res.status(413).json({
        message: `Arquivo excede limite maximo (${graphConfig.upload.maxFileSizeBytes} bytes).`,
      });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const { tabFolderId, tabFolderName } = await ensureOperationProjectTabFolder({
      accessToken,
      repository,
      operationProjectId,
      operationProjectCreatedAt: operationProject?.createdAt,
      tab,
      linkedBusinessId: operationProject?.linkedBusinessId,
      linkedBusinessTitle: operationProject?.linkedBusinessTitle,
    });
    const folderContext = await resolveFolderContextInsideTab({
      accessToken,
      driveId: repository.driveId,
      tabFolderId,
      tabFolderName,
      requestedFolderId: parentFolderId,
    });

    const uploadSession = await createUploadSession({
      accessToken,
      driveId: repository.driveId,
      parentId: folderContext.currentFolderId,
      fileName,
      mimeType: req.body?.mimeType || '',
    });

    return res.status(201).json({
      uploadUrl: uploadSession?.uploadUrl,
      expirationDateTime: uploadSession?.expirationDateTime || null,
      nextExpectedRanges: uploadSession?.nextExpectedRanges || [],
      itemId: uploadSession?.id || null,
      chunkSizeBytes: graphConfig.upload.chunkSizeBytes,
    });
  } catch (error) {
    logger.error('Failed to create operation project sharepoint upload session', {
      operationProjectId: req.params.id,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

async function createSharePointFolder(req, res) {
  try {
    const operationProjectId = req.params.id;
    const tab = normalizeSharePointTab(req.body?.tab);
    const parentFolderId = String(req.body?.parentFolderId || '').trim();
    if (!tab) {
      return res.status(400).json({ message: SHAREPOINT_TAB_ERROR_MESSAGE });
    }

    const folderName = assertValidItemName(req.body?.name || '');

    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const { tabFolderId, tabFolderName } = await ensureOperationProjectTabFolder({
      accessToken,
      repository,
      operationProjectId,
      operationProjectCreatedAt: operationProject?.createdAt,
      tab,
      linkedBusinessId: operationProject?.linkedBusinessId,
      linkedBusinessTitle: operationProject?.linkedBusinessTitle,
    });
    const folderContext = await resolveFolderContextInsideTab({
      accessToken,
      driveId: repository.driveId,
      tabFolderId,
      tabFolderName,
      requestedFolderId: parentFolderId,
    });

    const created = await createFolder({
      accessToken,
      driveId: repository.driveId,
      parentId: folderContext.currentFolderId,
      name: folderName,
    });

    return res.status(201).json({
      item: mapDriveItemToOperationProjectFile(created),
      folderId: folderContext.currentFolderId,
    });
  } catch (error) {
    logger.error('Failed to create operation project sharepoint folder', {
      operationProjectId: req.params.id,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

async function finalizeSharePointUpload(req, res) {
  try {
    const operationProjectId = req.params.id;
    const driveItemId = String(req.body?.driveItemId || '').trim();
    if (!driveItemId) {
      return res.status(400).json({ message: 'driveItemId e obrigatorio.' });
    }

    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const driveItem = await getDriveItem({
      accessToken,
      driveId: repository.driveId,
      itemId: driveItemId,
    });

    return res.status(200).json({
      item: mapDriveItemToOperationProjectFile(driveItem),
    });
  } catch (error) {
    logger.error('Failed to finalize operation project sharepoint upload', {
      operationProjectId: req.params.id,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

async function previewSharePointItem(req, res) {
  try {
    const operationProjectId = req.params.id;
    const itemId = req.params.itemId;
    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const preview = await previewItem({
      accessToken,
      driveId: repository.driveId,
      itemId,
    });

    return res.status(200).json({
      previewUrl: preview?.getUrl || preview?.postUrl || null,
      postParameters: preview?.postParameters || null,
      expiration: preview?.expirationDateTime || null,
    });
  } catch (error) {
    logger.error('Failed to preview operation project sharepoint item', {
      operationProjectId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

async function downloadSharePointItem(req, res) {
  try {
    const operationProjectId = req.params.id;
    const itemId = req.params.itemId;
    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const driveItem = await getDriveItem({
      accessToken,
      driveId: repository.driveId,
      itemId,
    });

    if (driveItem?.folder) {
      return res.status(400).json({ message: 'Apenas arquivos podem ser baixados.' });
    }

    const fileName = toSafeDownloadFileName(driveItem?.name, 'arquivo');
    const graphResponse = await downloadItemContent({
      accessToken,
      driveId: repository.driveId,
      itemId,
    });

    const contentType = graphResponse.headers.get('content-type') || driveItem?.file?.mimeType || 'application/octet-stream';
    const contentLength = graphResponse.headers.get('content-length');
    const cacheControl = graphResponse.headers.get('cache-control');

    res.setHeader('Content-Type', contentType);
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }
    if (cacheControl) {
      res.setHeader('Cache-Control', cacheControl);
    }
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);

    if (!graphResponse.body) {
      const buffer = Buffer.from(await graphResponse.arrayBuffer());
      return res.status(200).send(buffer);
    }

    const stream = Readable.fromWeb(graphResponse.body);
    stream.on('error', (streamError) => {
      logger.error('Failed to stream operation project sharepoint download', {
        operationProjectId,
        itemId,
        error: streamError.message,
      });
      if (!res.headersSent) {
        res.status(502).json({ message: 'Falha ao transmitir arquivo do SharePoint.' });
      } else {
        res.end();
      }
    });
    stream.pipe(res);
  } catch (error) {
    logger.error('Failed to download operation project sharepoint item', {
      operationProjectId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

async function renameSharePointItem(req, res) {
  try {
    const operationProjectId = req.params.id;
    const itemId = req.params.itemId;
    const newName = assertValidItemName(req.body?.name || '');
    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const renamed = await renameItem({
      accessToken,
      driveId: repository.driveId,
      itemId,
      name: newName,
    });

    return res.status(200).json(mapDriveItemToOperationProjectFile(renamed));
  } catch (error) {
    logger.error('Failed to rename operation project sharepoint item', {
      operationProjectId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

async function deleteSharePointItem(req, res) {
  try {
    const operationProjectId = req.params.id;
    const itemId = req.params.itemId;
    const operationProject = await checkOperationProjectAccess(req.user, operationProjectId);
    if (!operationProject) {
      return res.status(404).json({ message: 'Operation project not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForOperationProjectRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    await deleteItem({
      accessToken,
      driveId: repository.driveId,
      itemId,
    });

    return res.status(204).send();
  } catch (error) {
    logger.error('Failed to delete operation project sharepoint item', {
      operationProjectId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendOperationProjectSharePointError(res, error);
  }
}

export default {
  getOperationProjects,
  getOperationProject,
  listBillingTickets,
  getMyOpeningMeetingSignatures,
  signOpeningMeeting,
  createBillingTicket,
  finalizeBillingTicket,
  createOperationProject,
  updateOperationProject,
  deleteOperationProject,
  listSharePointFiles,
  createSharePointUploadSession,
  createSharePointFolder,
  finalizeSharePointUpload,
  previewSharePointItem,
  downloadSharePointItem,
  renameSharePointItem,
  deleteSharePointItem,
};
