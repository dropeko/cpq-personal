import Business from '../models/businessModel.js';
import Document from '../models/documentModel.js';
import { Readable } from 'node:stream';
import logger from '../utils/logger.js';
import { buildBusinessEditScopeFilter, buildBusinessScopeFilter, getBusinessTeamFromUser, isAdminUser, normalizeBusinessTeamOption } from '../utils/access.js';
import lessonClassificationService from '../services/lessonClassificationService.js';
import crosscheckingMdService from '../services/crosscheckingMdService.js';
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
const SHAREPOINT_TAB_FOLDERS = {
  'comercial-entradas': ['Comercial', 'Entradas'],
  'comercial-saidas': ['Comercial', 'Saidas'],
  'operacoes-entradas': ['Operacoes', 'Entradas'],
  'operacoes-saidas': ['Operacoes', 'Saidas'],
};
const SHAREPOINT_TAB_ERROR_MESSAGE = 'Parametro tab invalido. Use: comercial-entradas, comercial-saidas, operacoes-entradas ou operacoes-saidas.';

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

function mapDriveItemToBusinessFile(item) {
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

async function getGraphAccessTokenForBusinessRequest(req) {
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

    return children.find((item) => {
      return item.folder && String(item.name || '').toLowerCase() === folderName.toLowerCase();
    });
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

function getBusinessSharePointFolderName(businessId, businessTitle) {
  const normalizedTitle = String(businessTitle || '')
    .trim()
    .replace(/\//g, '-')
    .replace(/\s+/g, ' ');

  if (normalizedTitle) return normalizedTitle;
  return String(businessId || '').trim();
}

async function ensureBusinessTabFolder({ accessToken, repository, businessId, businessTitle, tab }) {
  const rootFolderId = await ensureRepositoryRootFolderId(repository, accessToken);
  const businessRootFolderName = graphConfig.sharePoint.businessFilesRootFolderName;
  const businessFolderName = getBusinessSharePointFolderName(businessId, businessTitle);
  const tabFolderPath = SHAREPOINT_TAB_FOLDERS[tab];

  if (!tabFolderPath) {
    throw buildHttpError(400, 'Aba SharePoint invalida.');
  }

  const businessRootFolderId = await ensureChildFolderByName({
    accessToken,
    driveId: repository.driveId,
    parentId: rootFolderId,
    folderName: businessRootFolderName,
  });

  const businessFolderId = await ensureChildFolderByPreferredOrLegacyName({
    accessToken,
    driveId: repository.driveId,
    parentId: businessRootFolderId,
    preferredFolderName: businessFolderName,
    legacyFolderName: String(businessId),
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
    businessRootFolderId,
    businessFolderId,
    tabFolderId,
    tabFolderName: tabFolderPath[tabFolderPath.length - 1],
  };
}

async function ensureAllBusinessTabFolders({
  accessToken,
  repository,
  businessId,
  businessTitle,
}) {
  const entries = [];
  for (const tabKey of Object.keys(SHAREPOINT_TAB_FOLDERS)) {
    const ensured = await ensureBusinessTabFolder({
      accessToken,
      repository,
      businessId,
      businessTitle,
      tab: tabKey,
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

function sendBusinessSharePointError(res, error) {
  if (error?.status) {
    return res.status(error.status).json({ message: error.message });
  }

  const mapped = mapGraphErrorToHttp(error);
  const message = mapped?.body?.error || 'Erro ao acessar SharePoint.';
  return res.status(mapped.status || 500).json({ message });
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

function clipAiResponse(text, limit = 600) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  if (raw.length <= limit) return raw;
  return `${raw.slice(0, limit - 3)}...`;
}

function sanitizeMdStoredPath(value) {
  const normalized = String(value || '').replace(/\\/g, '/');
  if (!normalized) return '';
  const marker = '/mds/';
  const markerIndex = normalized.lastIndexOf(marker);
  if (markerIndex >= 0) {
    return normalized.slice(markerIndex + marker.length);
  }
  return normalized.split('/').slice(-2).join('/');
}

function normalizeSingleOrganogramPayload(payload, index = 0) {
  if (!payload || typeof payload !== 'object') return null;

  const maxLevels = 12;
  const maxBoxesPerLevel = 12;
  const maxTitleLength = 120;
  const maxIdLength = 80;

  const organogramIdRaw = String(payload.id || `og_${index + 1}`)
    .trim()
    .slice(0, maxIdLength);
  const id = organogramIdRaw || `og_${index + 1}`;
  const nameRaw = String(payload.name || `Organograma ${index + 1}`)
    .trim()
    .slice(0, maxTitleLength);
  const name = nameRaw || `Organograma ${index + 1}`;

  const rawLevels = Array.isArray(payload.levels) ? payload.levels : [];
  const safeLevels = (rawLevels.length ? rawLevels : [{}])
    .slice(0, maxLevels)
    .map((rawLevel, levelIndex) => {
      const levelData = rawLevel && typeof rawLevel === 'object' ? rawLevel : {};
      const rawBoxes = Array.isArray(levelData.boxes) ? levelData.boxes : [];
      const safeBoxes = (rawBoxes.length ? rawBoxes : [{}])
        .slice(0, maxBoxesPerLevel)
        .map((rawBox, boxIndex) => {
          const boxData = rawBox && typeof rawBox === 'object' ? rawBox : {};
          const boxIdRaw = String(boxData.id || `l${levelIndex}b${boxIndex}`)
            .trim()
            .slice(0, maxIdLength);
          const boxId = boxIdRaw || `l${levelIndex}b${boxIndex}`;
          const title = String(boxData.title || '').trim().slice(0, maxTitleLength);
          const parentIdRaw = boxData.parentId === null || boxData.parentId === undefined
            ? ''
            : String(boxData.parentId).trim().slice(0, maxIdLength);
          return {
            id: boxId,
            title,
            parentId: parentIdRaw || null,
          };
        });
      return { boxes: safeBoxes };
    });

  for (let levelIndex = 1; levelIndex < safeLevels.length; levelIndex += 1) {
    const parentIds = new Set(safeLevels[levelIndex - 1].boxes.map((box) => box.id));
    safeLevels[levelIndex].boxes.forEach((box) => {
      if (!box.parentId || !parentIds.has(box.parentId)) {
        box.parentId = null;
      }
    });
  }

  return {
    id,
    name,
    levels: safeLevels,
    updatedAt: new Date().toISOString(),
  };
}

function normalizeOrganogramsPayload(payload) {
  if (payload === undefined) return undefined;
  if (!payload || typeof payload !== 'object') return null;

  const maxItems = 40;
  const sourceItems = Array.isArray(payload)
    ? payload
    : (Array.isArray(payload.items) ? payload.items : (Array.isArray(payload.organograms) ? payload.organograms : []));

  const normalizedItems = sourceItems
    .slice(0, maxItems)
    .map((item, index) => normalizeSingleOrganogramPayload(item, index))
    .filter(Boolean);

  const uniqueItems = [];
  const seenIds = new Set();
  normalizedItems.forEach((item) => {
    let nextId = String(item.id || '').trim();
    if (!nextId) {
      nextId = `og_${uniqueItems.length + 1}`;
    }
    while (seenIds.has(nextId)) {
      nextId = `${nextId}_1`;
    }
    seenIds.add(nextId);
    uniqueItems.push({ ...item, id: nextId });
  });

  const requestedSelectedId = String(payload.selectedId || '').trim();
  const selectedId = requestedSelectedId && uniqueItems.some((item) => item.id === requestedSelectedId)
    ? requestedSelectedId
    : (uniqueItems[0]?.id || null);

  return {
    items: uniqueItems,
    selectedId,
    updatedAt: new Date().toISOString(),
  };
}

async function enrichInteractionNotesWithClassification(list = []) {
  const notes = Array.isArray(list) ? list : [];
  const enriched = [];
  const report = buildEmptyClassificationReport();

  for (const note of notes) {
    if (!note || typeof note !== 'object') {
      enriched.push(note);
      continue;
    }

    if (!isLessonNote(note) || hasClassification(note)) {
      enriched.push(note);
      continue;
    }

    const content = String(note.content || note.text || '').trim();
    if (!content) {
      if (!report.errors.includes('Sem conteudo para classificar.')) {
        report.errors.push('Sem conteudo para classificar.');
      }
      enriched.push(note);
      continue;
    }

    const result = await lessonClassificationService.classifyLesson(content);
    if (result?.status === 'success' && result.classification) {
      report.attempts += 1;
      report.success += 1;
      enriched.push({ ...note, classification: result.classification });
      const clipped = clipAiResponse(result.raw_response);
      if (clipped) report.raw_responses.push(clipped);
      continue;
    }

    if (result?.status === 'error') {
      report.attempts += 1;
      report.failed += 1;
      report.status = 'error';
      if (result.error) {
        report.errors.push(String(result.error));
      }
      const clipped = clipAiResponse(result.raw_response);
      if (clipped) report.raw_responses.push(clipped);
      if (result.error || clipped) {
        report.error_details.push({
          error: result.error ? String(result.error) : '',
          raw_response: clipped || '',
        });
      }
      enriched.push(note);
      continue;
    }

    if (result?.status === 'skipped') {
      if (result.error) {
        report.errors.push(String(result.error));
      }
      const clipped = clipAiResponse(result.raw_response);
      if (clipped) report.raw_responses.push(clipped);
      enriched.push(note);
      continue;
    } else {
      enriched.push(note);
    }
  }

  if (report.success > 0 && report.failed === 0) {
    report.status = 'success';
  } else if (report.success > 0 && report.failed > 0) {
    report.status = 'partial';
  } else if (report.failed > 0) {
    report.status = 'error';
  }

  return { notes: enriched, report };
}

async function getBusinesses(req, res) {
  try {
    const filter = ACCESS === 'unlimited'
      ? {}
      : await buildBusinessScopeFilter(req.user);

    const businesses = await Business.find(filter)
      .populate({ path: 'owner', select: 'firstName lastName team permission role' });

    res.json(businesses);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function checkBusinessAccess(user, businessId) {
  if (ACCESS === 'unlimited') {
    return await Business.findById(businessId)
      .populate({ path: 'owner', select: 'firstName lastName team permission role' });
  }

  const filter = await buildBusinessScopeFilter(user);
  const business = await Business.findOne({ _id: businessId, ...filter })
    .populate({ path: 'owner', select: 'firstName lastName team permission role' });

  return business;
}

async function getDocumentAccess(userId, businessId) {
  let documents;

  // Get all documents for this business that the user has access to
  if (ACCESS === 'unlimited') {
    documents = await Document.find({ business: businessId })
      .populate({ path: 'versions' })
      .populate({ path: 'owner', select: 'firstName lastName' });

  } else {
    documents = await Document.find({ business: businessId, access: userId })
      .populate({ path: 'versions', select: 'title description' })
      .populate({ path: 'owner', select: 'firstName lastName' });
  }

  return documents;
}

async function getBusiness(req, res) {
  try {
    const businessId = req.params.id;

    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    // Get all documents for this business that the user has access to
    const documents = await getDocumentAccess(req.user._id, businessId);

    res.json({
      ...business.toObject(),
      documents
    });
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function createBusiness(req, res) {
  try {
    const {
      title,
      description,
      serviceExecutionPlace,
      client,
      date,
      ploomesClientId,
      ploomesClientName,
      ploomesClientDocument,
      ploomesDealId,
      ploomesDealTitle,
      ploomesDealAmount,
      ploomesDealContact,
      accountControlMatrix,
    } = req.body;
    const business = new Business({
      title,
      description,
      serviceExecutionPlace,
      owner: req.user._id,
      client,
      date,
      team: getBusinessTeamFromUser(req.user),
      ploomesClientId,
      ploomesClientName,
      ploomesClientDocument,
      ploomesDealId,
      ploomesDealTitle,
      ploomesDealAmount,
      ploomesDealContact,
    });
    await business.save();
    logger.info('Created business', { businessId: business._id, owner: req.user._id });
    res.status(201).json(business);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function deleteBusiness(req, res) {
  try {
    const confirmed = req.query.confirm === 'true'
      || req.body?.confirm === true
      || req.headers['x-confirm-delete'] === 'business';
    if (!confirmed) {
      logger.warn('Blocked business delete without confirmation', {
        businessId: req.params.id,
        owner: req.user?._id
      });
      return res.status(400).json({ message: 'Delete not confirmed' });
    }
    const business = await Business.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!business) {
      return res.status(404).json({ message: 'Business not found or not authorized' });
    }
    await Document.deleteMany({ business: business._id });

    logger.info('Deleted business and its documents', { businessId: business._id, owner: req.user._id });
    res.json({ message: 'Business deleted successfully' });
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function updateBusiness(req, res) {
  try {
    const {
      title,
      description,
      serviceExecutionPlace,
      client,
      date,
      ploomesClientId,
      ploomesClientName,
      ploomesClientDocument,
      ploomesDealId,
      ploomesDealTitle,
      ploomesDealAmount,
      ploomesDealContact,
      accountControlMatrix,
      interactionNotes,
      team,
      owner,
      skipClassification,
      organogram,
      organograms,
      crosschecking,
    } = req.body;
    if (title !== undefined) {
      return res.status(400).json({ message: 'Business title cannot be updated' });
    }
    if (team !== undefined && !isAdminUser(req.user)) {
      return res.status(403).json({ message: 'Only admin can update team' });
    }
    const normalizedTeam = team !== undefined ? normalizeBusinessTeamOption(team) : undefined;
    if (team !== undefined && !normalizedTeam) {
      return res.status(400).json({ message: 'Invalid team' });
    }
    const hasNonTeamChanges = [
      description,
      serviceExecutionPlace,
      client,
      date,
      ploomesClientId,
      ploomesClientName,
      ploomesClientDocument,
      ploomesDealId,
      ploomesDealTitle,
      ploomesDealAmount,
      ploomesDealContact,
      accountControlMatrix,
      interactionNotes,
      organogram,
      organograms,
      crosschecking,
    ].some((value) => value !== undefined);
    const normalizedOrganograms = organograms !== undefined
      ? normalizeOrganogramsPayload(organograms)
      : (organogram !== undefined
        ? normalizeOrganogramsPayload({
          items: [organogram],
          selectedId: String(organogram?.id || '').trim() || null,
        })
        : undefined);
    if ((organograms !== undefined || organogram !== undefined) && !normalizedOrganograms) {
      return res.status(400).json({ message: 'Invalid organogram payload' });
    }
    if (interactionNotes !== undefined && !Array.isArray(interactionNotes)) {
      return res.status(400).json({ message: 'Invalid interaction notes' });
    }
    if (crosschecking !== undefined && (crosschecking === null || typeof crosschecking !== 'object' || Array.isArray(crosschecking))) {
      return res.status(400).json({ message: 'Invalid crosschecking payload' });
    }
    const shouldSkipClassification = skipClassification === true;
    const classificationResult = interactionNotes !== undefined && !shouldSkipClassification
      ? await enrichInteractionNotesWithClassification(interactionNotes)
      : null;
    const resolvedInteractionNotes = classificationResult ? classificationResult.notes : interactionNotes;
    const classificationReport = classificationResult?.report || null;
    const editFilter = ACCESS === 'unlimited'
      ? {}
      : await buildBusinessEditScopeFilter(req.user);
    const query = (isAdminUser(req.user) && team !== undefined && !hasNonTeamChanges)
      ? { _id: req.params.id }
      : { _id: req.params.id, ...editFilter };
    const business = await Business.findOneAndUpdate(
      query,
      (() => {
        const updateData = {};
        if (description !== undefined) updateData.description = description;
        if (serviceExecutionPlace !== undefined) updateData.serviceExecutionPlace = serviceExecutionPlace;
        if (client !== undefined) updateData.client = client;
        if (date !== undefined) updateData.date = date;
        if (ploomesClientId !== undefined) updateData.ploomesClientId = ploomesClientId;
        if (ploomesClientName !== undefined) updateData.ploomesClientName = ploomesClientName;
        if (ploomesClientDocument !== undefined) updateData.ploomesClientDocument = ploomesClientDocument;
        if (ploomesDealId !== undefined) updateData.ploomesDealId = ploomesDealId;
        if (ploomesDealTitle !== undefined) updateData.ploomesDealTitle = ploomesDealTitle;
        if (ploomesDealAmount !== undefined) updateData.ploomesDealAmount = ploomesDealAmount;
        if (ploomesDealContact !== undefined) updateData.ploomesDealContact = ploomesDealContact;
        if (accountControlMatrix !== undefined) updateData['others.accountControlMatrix'] = accountControlMatrix;
        if (normalizedOrganograms !== undefined) {
          updateData['others.organograms'] = normalizedOrganograms;
          const selectedItem = normalizedOrganograms.items.find((item) => item.id === normalizedOrganograms.selectedId) || normalizedOrganograms.items[0] || null;
          updateData['others.organogram'] = selectedItem
            ? { levels: selectedItem.levels, updatedAt: selectedItem.updatedAt }
            : null;
        }
        if (crosschecking !== undefined) updateData['others.crosschecking'] = crosschecking;
        if (resolvedInteractionNotes !== undefined) updateData.interactionNotes = resolvedInteractionNotes;
        if (normalizedTeam !== undefined) updateData.team = normalizedTeam;
        if (owner !== undefined) updateData.owner = owner;
        return updateData;
      })(),
      { new: true }
    );
    if (!business) {
      return res.status(404).json({ message: 'Business not found or not authorized' });
    }
    logger.info('Updated business', { businessId: business._id, owner: req.user._id });
    const response = business.toObject();
    if (classificationReport && (classificationReport.success || classificationReport.failed || classificationReport.errors?.length || classificationReport.raw_responses?.length)) {
      response.classification_report = classificationReport;
    }
    res.json(response);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function listSharePointFiles(req, res) {
  try {
    const businessId = req.params.id;
    const tab = normalizeSharePointTab(req.query.tab);
    const folderId = String(req.query.folderId || '').trim();
    if (!tab) {
      return res.status(400).json({ message: SHAREPOINT_TAB_ERROR_MESSAGE });
    }

    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const tabFolderByTab = await ensureAllBusinessTabFolders({
      accessToken,
      repository,
      businessId,
      businessTitle: business.title,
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
        logger.warn('Failed to create business sharepoint folder link', {
          businessId: req.params.id,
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

    const items = sortDriveItems(children.map(mapDriveItemToBusinessFile));
    return res.status(200).json({
      tab,
      tabFolderName,
      businessId: String(businessId),
      folderId: folderContext.currentFolderId,
      currentFolderWebUrl: currentFolderWebUrl || null,
      parentFolderId: folderContext.parentFolderId,
      breadcrumbs: folderContext.breadcrumbs,
      tabStats,
      items,
    });
  } catch (error) {
    logger.error('Failed to list business sharepoint files', {
      businessId: req.params.id,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

async function createSharePointUploadSession(req, res) {
  try {
    const businessId = req.params.id;
    const tab = normalizeSharePointTab(req.body?.tab);
    const parentFolderId = String(req.body?.parentFolderId || '').trim();
    if (!tab) {
      return res.status(400).json({ message: SHAREPOINT_TAB_ERROR_MESSAGE });
    }

    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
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

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const { tabFolderId, tabFolderName } = await ensureBusinessTabFolder({
      accessToken,
      repository,
      businessId,
      businessTitle: business.title,
      tab,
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
    logger.error('Failed to create business sharepoint upload session', {
      businessId: req.params.id,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

function toPositiveNumberOrNull(value) {
  const direct = Number(value);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const match = String(value || '').replace(',', '.').match(/\d+(?:\.\d+)?/);
  const parsed = match ? Number(match[0]) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function normalizeTextList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean);
  }
  const text = String(value || '').trim();
  return text ? [text] : [];
}

function normalizeBoolean(value) {
  if (typeof value === 'boolean') return value;
  const text = String(value || '').trim().toLowerCase();
  if (['true', 'sim', 'yes', '1'].includes(text)) return true;
  if (['false', 'nao', 'não', 'no', '0'].includes(text)) return false;
  return false;
}

function isOutsideBeloHorizonte(destinationCity = '', explicitOutsideBh = false) {
  if (explicitOutsideBh) return true;
  const normalized = String(destinationCity || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!normalized || normalized === 'nao identificado') return false;
  return !['belo horizonte', 'bh', 'belo horizonte-mg', 'belo horizonte/mg'].includes(normalized);
}

function normalizeQuoteModelType(value = '') {
  const text = String(value || '').trim();
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (normalized.includes('avulsa')) return 'Diária avulsa';
  if (normalized.includes('longa')) return 'Longa duração';
  if (normalized.includes('fechado') || normalized.includes('pacote')) return 'Escopo fechado';
  return text;
}

function buildExpectedPricingFromMd(segmentedAnalysis = null, recordedAt = new Date().toISOString()) {
  const parsed = segmentedAnalysis?.parsedResponse && typeof segmentedAnalysis.parsedResponse === 'object' && !Array.isArray(segmentedAnalysis.parsedResponse)
    ? segmentedAnalysis.parsedResponse
    : null;
  if (!parsed) return null;

  const labor = parsed.mao_de_obra && typeof parsed.mao_de_obra === 'object' && !Array.isArray(parsed.mao_de_obra)
    ? parsed.mao_de_obra
    : {};
  const prazo = parsed.prazo_execucao && typeof parsed.prazo_execucao === 'object' && !Array.isArray(parsed.prazo_execucao)
    ? parsed.prazo_execucao
    : {};
  const parsedLogistics = parsed.logistica && typeof parsed.logistica === 'object' && !Array.isArray(parsed.logistica)
    ? parsed.logistica
    : {};
  const destinationCity = String(parsed.local_execucao || parsed.cidade_destino || '').trim() || 'Não identificado';
  const outsideBh = isOutsideBeloHorizonte(destinationCity, normalizeBoolean(parsedLogistics.fora_bh));
  const mobilizationDays = outsideBh ? 1 : (toPositiveNumberOrNull(parsedLogistics.dias_mobilizacao) || 0);
  const demobilizationDays = outsideBh ? 1 : (toPositiveNumberOrNull(parsedLogistics.dias_desmobilizacao) || 0);
  const additionalDays = mobilizationDays + demobilizationDays;
  const explicitTotalDays = toPositiveNumberOrNull(prazo.dias_totais);
  const serviceDays = toPositiveNumberOrNull(labor.prazo_execucao_dias)
    || toPositiveNumberOrNull(prazo.dias_servico)
    || toPositiveNumberOrNull(prazo.dias)
    || toPositiveNumberOrNull(parsed.diarias)
    || (explicitTotalDays && outsideBh ? Math.max(explicitTotalDays - additionalDays, 1) : explicitTotalDays);
  const totalDays = outsideBh
    ? (explicitTotalDays || ((serviceDays || 1) + additionalDays))
    : (explicitTotalDays || serviceDays || 1);
  const fallbackDays = totalDays;

  const functions = Array.isArray(labor.funcoes) ? labor.funcoes : [];
  const normalizedFunctions = functions
    .map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const role = String(item.funcao || item.role || item.cargo || '').trim();
      if (!role) return null;
      const explicitFunctionServiceDays = toPositiveNumberOrNull(item.dias_servico);
      const explicitFunctionDays = toPositiveNumberOrNull(item.dias);
      const expectedFunctionTotalDays = (explicitFunctionServiceDays || serviceDays || 1) + additionalDays;
      const functionServiceDays = explicitFunctionServiceDays
        || (explicitFunctionDays && explicitFunctionDays >= expectedFunctionTotalDays ? explicitFunctionDays - additionalDays : explicitFunctionDays)
        || serviceDays
        || 1;
      const functionTotalDays = explicitFunctionDays && explicitFunctionDays >= expectedFunctionTotalDays
        ? explicitFunctionDays
        : functionServiceDays + additionalDays;
      return {
        role,
        workers: toPositiveNumberOrNull(item.quantidade_colaboradores ?? item.workers ?? item.quantidade) || 1,
        serviceDays: functionServiceDays,
        mobilizationDays,
        demobilizationDays,
        additionalDays,
        days: functionTotalDays || fallbackDays || 1,
        quantitySource: String(item.fonte_quantidade || 'inferencia').trim() || 'inferencia',
        daysSource: String(item.fonte_dias || prazo.fonte || 'inferencia').trim() || 'inferencia',
        notes: String(item.justificativa || '').trim(),
      };
    })
    .filter(Boolean);

  return {
    source: 'md-assistant',
    updatedAt: recordedAt,
    scope: String(parsed.escopo_servico || '').trim(),
    executionLocation: destinationCity,
    complexity: String(parsed.complexidade || '').trim(),
    quoteModel: parsed.modelo_cotacao && typeof parsed.modelo_cotacao === 'object' && !Array.isArray(parsed.modelo_cotacao)
      ? {
        type: normalizeQuoteModelType(parsed.modelo_cotacao.tipo),
        notes: String(parsed.modelo_cotacao.justificativa || '').trim(),
      }
      : { type: normalizeQuoteModelType(parsed.modelo_cotacao), notes: '' },
    serviceType: String(parsed.tipo_servico || '').trim() || 'Não identificado',
    techniques: Array.isArray(parsed.tecnicas_servico)
      ? parsed.tecnicas_servico.map((item) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return {
            name: String(item.nome || item.name || '').trim() || 'Não identificado',
            source: String(item.fonte || item.source || 'inferencia').trim() || 'inferencia',
            notes: String(item.justificativa || item.notes || '').trim(),
          };
        }
        return { name: String(item || '').trim(), source: 'md', notes: '' };
      }).filter((item) => item.name)
      : normalizeTextList(parsed.tecnicas_citadas_md).map((name) => ({ name, source: 'md', notes: '' })),
    labor: {
      summary: String(labor.resumo || parsed.colaboradores || '').trim() || 'Não identificado',
      functions: normalizedFunctions,
      workConditions: labor.condicoes_trabalho && typeof labor.condicoes_trabalho === 'object' && !Array.isArray(labor.condicoes_trabalho)
        ? {
          dailyWorkHours: toPositiveNumberOrNull(labor.condicoes_trabalho.carga_horaria_trabalho_horas) || 8,
          hazardousDuty: normalizeBoolean(labor.condicoes_trabalho.periculosidade),
          unhealthyDuty: normalizeBoolean(labor.condicoes_trabalho.insalubridade),
          embarkationAdditional: normalizeBoolean(labor.condicoes_trabalho.adicional_embarque),
          embarkedWork: normalizeBoolean(labor.condicoes_trabalho.trabalho_embarcado),
          notes: String(labor.condicoes_trabalho.justificativa || '').trim(),
        }
        : {
          dailyWorkHours: 8,
          hazardousDuty: false,
          unhealthyDuty: false,
          embarkationAdditional: false,
          embarkedWork: false,
          notes: 'Carga horária padrão aplicada por ausência de informação estruturada no MD.',
        },
      estimatedFields: normalizeTextList(labor.campos_estimados),
    },
    schedule: {
      serviceDays: serviceDays || 1,
      additionalDays,
      totalDays,
      days: totalDays,
      source: String(prazo.fonte || 'inferencia').trim() || 'inferencia',
      executionDate: String(parsed.data_execucao || '').trim() || 'Não identificado',
      notes: String(prazo.justificativa || '').trim(),
    },
    logistics: {
      originCity: String(parsed.cidade_origem || 'Belo Horizonte').trim() || 'Belo Horizonte',
      destinationCity,
      outsideBh,
      mobilizationDaily: outsideBh || normalizeBoolean(parsedLogistics.diaria_mobilizacao),
      demobilizationDaily: outsideBh || normalizeBoolean(parsedLogistics.diaria_desmobilizacao),
      mobilizationDays,
      demobilizationDays,
      additionalDays,
      foodResponsible: String(parsedLogistics.responsavel_alimentacao || 'Não identificado').trim() || 'Não identificado',
      notes: String(parsedLogistics.justificativa || '').trim(),
    },
  };
}

async function uploadCrosscheckingMd(req, res) {
  try {
    const businessId = req.params.id;
    if (!req.file) {
      return res.status(400).json({ message: 'Arquivo PDF do MD nao enviado.' });
    }

    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const nowIso = new Date().toISOString();
    const relativeStoredPath = sanitizeMdStoredPath(req.file.path);
    const encodedRelativePath = relativeStoredPath
      .split('/')
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    const fileMetadata = {
      originalName: String(req.file.originalname || req.file.filename || 'md.pdf'),
      storedName: String(req.file.filename || ''),
      relativePath: relativeStoredPath,
      url: `/uploads/mds/${encodedRelativePath}`,
      size: Number(req.file.size || 0),
      mimeType: String(req.file.mimetype || 'application/pdf'),
      uploadedAt: nowIso,
      uploadedBy: String(req.user?._id || ''),
    };

    const assistantAnalysis = await crosscheckingMdService.analyzeMdPdf({
      filePath: req.file.path,
      originalName: fileMetadata.originalName,
      businessTitle: String(business.title || ''),
      client: String(business.client || ''),
    });
    const assistantPayload = assistantAnalysis && typeof assistantAnalysis === 'object'
      ? { ...assistantAnalysis }
      : {};
    const segmentedAnalysis = assistantPayload?.segmentedAnalysis && typeof assistantPayload.segmentedAnalysis === 'object'
      ? { ...assistantPayload.segmentedAnalysis }
      : null;
    if (Object.prototype.hasOwnProperty.call(assistantPayload, 'segmentedAnalysis')) {
      delete assistantPayload.segmentedAnalysis;
    }
    if (Object.prototype.hasOwnProperty.call(assistantPayload, 'extractedText')) {
      delete assistantPayload.extractedText;
    }
    const extractedText = String(assistantAnalysis?.extractedText || '').trim();
    const extractedMeta = {
      pages: Number(assistantAnalysis?.extractedPages || 0),
      chars: Number(assistantAnalysis?.extractedTextChars || 0),
      updatedAt: nowIso,
    };

    const currentCrosschecking = (business?.others?.crosschecking && typeof business.others.crosschecking === 'object' && !Array.isArray(business.others.crosschecking))
      ? business.others.crosschecking
      : {};
    const currentPipeline = (currentCrosschecking.pipeline && typeof currentCrosschecking.pipeline === 'object' && !Array.isArray(currentCrosschecking.pipeline))
      ? currentCrosschecking.pipeline
      : {};
    const currentMd = (currentPipeline.md && typeof currentPipeline.md === 'object' && !Array.isArray(currentPipeline.md))
      ? currentPipeline.md
      : {};
    const currentHistory = Array.isArray(currentMd.history)
      ? currentMd.history.filter((item) => item && typeof item === 'object')
      : [];
    const historyEntry = {
      file: fileMetadata,
      assistant: assistantPayload,
      segmentedAnalysis,
      extractedText,
      extractedMeta,
      recordedAt: nowIso,
    };
    const mdHistory = [...currentHistory, historyEntry].slice(-30);
    const currentPricing = (currentPipeline.pricing && typeof currentPipeline.pricing === 'object' && !Array.isArray(currentPipeline.pricing))
      ? currentPipeline.pricing
      : {};
    const expectedFromMd = buildExpectedPricingFromMd(segmentedAnalysis, nowIso);

    const nextCrosschecking = {
      ...currentCrosschecking,
      pipeline: {
        ...currentPipeline,
        md: {
          ...currentMd,
          file: fileMetadata,
          assistant: assistantPayload,
          segmentedAnalysis,
          extractedText,
          extractedMeta,
          history: mdHistory,
          completed: true,
          updatedAt: nowIso,
        },
        pricing: {
          ...currentPricing,
          ...(expectedFromMd ? { expectedFromMd } : {}),
        },
      },
    };

    const editFilter = ACCESS === 'unlimited'
      ? {}
      : await buildBusinessEditScopeFilter(req.user);
    const updatedBusiness = await Business.findOneAndUpdate(
      { _id: businessId, ...editFilter },
      { $set: { 'others.crosschecking': nextCrosschecking } },
      { new: true }
    );

    if (!updatedBusiness) {
      return res.status(404).json({ message: 'Business not found or not authorized' });
    }

    return res.status(201).json({
      message: 'MD enviado com sucesso.',
      crosschecking: nextCrosschecking,
      business: updatedBusiness,
    });
  } catch (error) {
    logger.error('Failed to upload crosschecking MD', {
      businessId: req.params.id,
      error: error?.message || String(error),
    });
    return res.status(500).json({ message: 'Falha ao processar upload do MD.' });
  }
}

async function createSharePointFolder(req, res) {
  try {
    const businessId = req.params.id;
    const tab = normalizeSharePointTab(req.body?.tab);
    const parentFolderId = String(req.body?.parentFolderId || '').trim();
    if (!tab) {
      return res.status(400).json({ message: SHAREPOINT_TAB_ERROR_MESSAGE });
    }

    const folderName = assertValidItemName(req.body?.name || '');

    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const { tabFolderId, tabFolderName } = await ensureBusinessTabFolder({
      accessToken,
      repository,
      businessId,
      businessTitle: business.title,
      tab,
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
      item: mapDriveItemToBusinessFile(created),
      folderId: folderContext.currentFolderId,
    });
  } catch (error) {
    logger.error('Failed to create business sharepoint folder', {
      businessId: req.params.id,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

async function finalizeSharePointUpload(req, res) {
  try {
    const businessId = req.params.id;
    const driveItemId = String(req.body?.driveItemId || '').trim();
    if (!driveItemId) {
      return res.status(400).json({ message: 'driveItemId e obrigatorio.' });
    }

    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const driveItem = await getDriveItem({
      accessToken,
      driveId: repository.driveId,
      itemId: driveItemId,
    });

    return res.status(200).json({
      item: mapDriveItemToBusinessFile(driveItem),
    });
  } catch (error) {
    logger.error('Failed to finalize business sharepoint upload', {
      businessId: req.params.id,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

async function previewSharePointItem(req, res) {
  try {
    const businessId = req.params.id;
    const itemId = req.params.itemId;
    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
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
    logger.error('Failed to preview business sharepoint item', {
      businessId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

async function downloadSharePointItem(req, res) {
  try {
    const businessId = req.params.id;
    const itemId = req.params.itemId;
    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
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
      logger.error('Failed to stream business sharepoint download', {
        businessId,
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
    logger.error('Failed to download business sharepoint item', {
      businessId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

async function renameSharePointItem(req, res) {
  try {
    const businessId = req.params.id;
    const itemId = req.params.itemId;
    const newName = assertValidItemName(req.body?.name || '');
    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    const renamed = await renameItem({
      accessToken,
      driveId: repository.driveId,
      itemId,
      name: newName,
    });

    return res.status(200).json(mapDriveItemToBusinessFile(renamed));
  } catch (error) {
    logger.error('Failed to rename business sharepoint item', {
      businessId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

async function deleteSharePointItem(req, res) {
  try {
    const businessId = req.params.id;
    const itemId = req.params.itemId;
    const business = await checkBusinessAccess(req.user, businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found or access denied' });
    }

    const accessToken = await getGraphAccessTokenForBusinessRequest(req);
    const repository = await getDefaultRepositoryOrThrow(accessToken);
    await deleteItem({
      accessToken,
      driveId: repository.driveId,
      itemId,
    });

    return res.status(204).send();
  } catch (error) {
    logger.error('Failed to delete business sharepoint item', {
      businessId: req.params.id,
      itemId: req.params.itemId,
      error: error.message,
    });
    return sendBusinessSharePointError(res, error);
  }
}

export default {
  getBusiness,
  getBusinesses,
  createBusiness,
  deleteBusiness,
  updateBusiness,
  uploadCrosscheckingMd,
  listSharePointFiles,
  createSharePointUploadSession,
  createSharePointFolder,
  finalizeSharePointUpload,
  previewSharePointItem,
  downloadSharePointItem,
  renameSharePointItem,
  deleteSharePointItem,
};
