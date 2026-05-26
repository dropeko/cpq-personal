import express from 'express';
import mongoose from 'mongoose';
import FileMetadata from '../models/fileMetadataModel.js';
import Repository from '../models/repositoryModel.js';
import { graphConfig } from '../config/graphConfig.js';
import { requireAuth as requireUserAuth } from '../middleware/requireAuth.js';
import { requirePageAccess } from '../middleware/requirePageAccess.js';
import { acquireApplicationAccessToken } from '../services/msGraphAuthService.js';
import {
  createFolder,
  createUploadSession,
  deleteItem,
  discoverSiteIdByHostPath,
  getDriveItem,
  getDriveItemByPath,
  getDriveRootItem,
  listChildren,
  moveItem,
  previewItem,
  renameItem,
} from '../services/graphApiService.js';
import {
  ensureDefaultRepository,
  ensureRepositoryRootFolderId,
  getRepositoryByIdOrThrow,
  listRepositories,
} from '../services/repositoryService.js';
import { syncRepositoryDelta } from '../services/graphDeltaSyncService.js';
import { mapGraphErrorToHttp } from '../utils/graphError.js';
import { assertValidItemName } from '../utils/fileNameValidation.js';
import logger from '../utils/logger.js';

const router = express.Router();
const requireRepositoryAccess = requirePageAccess('onlineRepository');

router.use(requireUserAuth, requireRepositoryAccess);

function buildHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function getGraphAccessTokenForRepositoryRequest(req) {
  try {
    const appToken = await acquireApplicationAccessToken();
    if (!appToken) {
      throw new Error('Token de aplicacao do Microsoft Graph nao foi retornado.');
    }
    return appToken;
  } catch (error) {
    const message = error?.message || 'erro desconhecido.';
    const isConfigurationError = /not configured|Missing env vars/i.test(message);
    logger.error('Failed to acquire Microsoft Graph application token for repository request', {
      error: message,
      userId: req.user?.id || req.user?._id || null,
    });
    throw buildHttpError(
      isConfigurationError ? 503 : 500,
      `Falha ao obter token de aplicacao do Microsoft Graph: ${message}`
    );
  }
}

function toExplorerItem(item) {
  return {
    id: item.id,
    name: item.name,
    folder: Boolean(item.folder),
    size: item.size || 0,
    lastModifiedDateTime: item.lastModifiedDateTime || null,
    webUrl: item.webUrl || null,
    mimeType: item.file?.mimeType || null,
    thumbnails: item.thumbnails || [],
    parentId: item.parentReference?.id || null,
  };
}

function sortExplorerItems(items) {
  return items.slice().sort((a, b) => {
    if (a.folder !== b.folder) return a.folder ? -1 : 1;
    return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  });
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  return tags
    .map((tag) => String(tag || '').trim())
    .filter(Boolean)
    .slice(0, 50);
}

function assertObjectId(value, fieldName) {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    const error = new Error(`${fieldName} is invalid.`);
    error.status = 400;
    throw error;
  }
}

router.get('/', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    await ensureDefaultRepository(accessToken);
    const repositories = await listRepositories();
    return res.status(200).json(repositories);
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.post('/', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    const {
      name,
      siteId,
      driveId,
      rootFolderId = '',
      rootPath = '',
      hostname = '',
      sitePath = '',
    } = req.body || {};

    if (!name || !driveId) {
      return res.status(400).json({ error: 'name and driveId are required.' });
    }

    let resolvedSiteId = siteId;
    if (!resolvedSiteId) {
      const host = hostname || graphConfig.sharePoint.hostname;
      const path = sitePath || graphConfig.sharePoint.sitePath;
      if (!host || !path) {
        return res.status(400).json({
          error: 'siteId is required or provide hostname + sitePath for discovery.',
        });
      }
      resolvedSiteId = await discoverSiteIdByHostPath({
        accessToken,
        hostname: host,
        sitePath: path,
      });
    }

    let resolvedRootFolderId = rootFolderId;
    let resolvedRootPath = String(rootPath || '').trim().replace(/^\/+|\/+$/g, '');
    if (!resolvedRootFolderId) {
      const rootItem = resolvedRootPath
        ? await getDriveItemByPath({
          accessToken,
          driveId,
          path: resolvedRootPath,
        })
        : await getDriveRootItem({
          accessToken,
          driveId,
        });
      resolvedRootFolderId = rootItem?.id || '';
      if (!resolvedRootPath && rootItem?.parentReference?.path) {
        const pathPrefix = '/root:';
        const idx = rootItem.parentReference.path.indexOf(pathPrefix);
        if (idx >= 0) {
          resolvedRootPath = rootItem.parentReference.path.slice(idx + pathPrefix.length).replace(/^\/+/g, '');
        }
      }
    }

    const created = await Repository.create({
      name: String(name).trim(),
      siteId: resolvedSiteId,
      driveId: String(driveId).trim(),
      rootFolderId: resolvedRootFolderId,
      rootPath: resolvedRootPath,
    });

    return res.status(201).json(created);
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.get('/:repoId', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const rootFolderId = await ensureRepositoryRootFolderId(repository, accessToken);
    return res.status(200).json({
      ...repository.toObject(),
      rootFolderId,
    });
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.get('/:repoId/items', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const rootFolderId = await ensureRepositoryRootFolderId(repository, accessToken);
    const parentId = req.query.parentId || rootFolderId;

    const children = await listChildren({
      accessToken,
      driveId: repository.driveId,
      parentId,
    });

    const mappedChildren = sortExplorerItems(children.map(toExplorerItem));
    const ids = mappedChildren.map((item) => item.id);
    const metadataDocs = ids.length
      ? await FileMetadata.find({ repoId: repository._id, driveItemId: { $in: ids } })
      : [];
    const metadataMap = new Map(metadataDocs.map((meta) => [meta.driveItemId, meta]));

    const response = mappedChildren.map((item) => {
      const meta = metadataMap.get(item.id);
      return {
        ...item,
        tags: meta?.tags || [],
        starred: Boolean(meta?.starred),
        notes: meta?.notes || '',
      };
    });

    return res.status(200).json(response);
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.post('/:repoId/folders', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const rootFolderId = await ensureRepositoryRootFolderId(repository, accessToken);
    const parentId = req.body?.parentId || rootFolderId;
    const name = assertValidItemName(req.body?.name || '');

    const createdFolder = await createFolder({
      accessToken,
      driveId: repository.driveId,
      parentId,
      name,
    });

    return res.status(201).json(toExplorerItem(createdFolder));
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    const status = error.message?.includes('Name') ? 400 : (error.status || mapped.status);
    return res.status(status).json(status === 400 ? { error: error.message } : mapped.body);
  }
});

router.post('/:repoId/upload-session', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const rootFolderId = await ensureRepositoryRootFolderId(repository, accessToken);
    const parentId = req.body?.parentId || rootFolderId;
    const fileName = assertValidItemName(req.body?.fileName || '');
    const fileSize = Number(req.body?.fileSize || 0);

    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return res.status(400).json({ error: 'fileSize must be a positive number.' });
    }

    if (fileSize > graphConfig.upload.maxFileSizeBytes) {
      return res.status(413).json({
        error: `File exceeds maximum allowed size (${graphConfig.upload.maxFileSizeBytes} bytes).`,
      });
    }

    const uploadSession = await createUploadSession({
      accessToken,
      driveId: repository.driveId,
      parentId,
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
    const mapped = mapGraphErrorToHttp(error);
    const status = error.message?.includes('Name') ? 400 : (error.status || mapped.status);
    return res.status(status).json(status === 400 ? { error: error.message } : mapped.body);
  }
});

router.post('/:repoId/upload-finalize', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const { driveItemId, tags = [], starred = false, notes = '' } = req.body || {};

    if (!driveItemId) {
      return res.status(400).json({ error: 'driveItemId is required.' });
    }

    const driveItem = await getDriveItem({
      accessToken,
      driveId: repository.driveId,
      itemId: driveItemId,
    });

    const metadata = await FileMetadata.findOneAndUpdate(
      {
        repoId: repository._id,
        driveItemId,
      },
      {
        $set: {
          tags: normalizeTags(tags),
          starred: Boolean(starred),
          notes: String(notes || '').slice(0, 2000),
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      item: toExplorerItem(driveItem),
      metadata,
    });
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.post('/:repoId/move', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const { itemId, newParentId } = req.body || {};
    if (!itemId || !newParentId) {
      return res.status(400).json({ error: 'itemId and newParentId are required.' });
    }

    const moved = await moveItem({
      accessToken,
      driveId: repository.driveId,
      itemId,
      newParentId,
    });

    return res.status(200).json(toExplorerItem(moved));
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.patch('/:repoId/items/:itemId', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const newName = req.body?.name ? assertValidItemName(req.body.name) : '';
    if (!newName) {
      return res.status(400).json({ error: 'name is required to rename an item.' });
    }

    const renamed = await renameItem({
      accessToken,
      driveId: repository.driveId,
      itemId: req.params.itemId,
      name: newName,
    });

    return res.status(200).json(toExplorerItem(renamed));
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    const status = error.message?.includes('Name') ? 400 : (error.status || mapped.status);
    return res.status(status).json(status === 400 ? { error: error.message } : mapped.body);
  }
});

router.delete('/:repoId/items/:itemId', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    await deleteItem({
      accessToken,
      driveId: repository.driveId,
      itemId: req.params.itemId,
    });

    await FileMetadata.deleteOne({
      repoId: repository._id,
      driveItemId: req.params.itemId,
    });

    return res.status(204).send();
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.post('/:repoId/items/:itemId/preview', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const preview = await previewItem({
      accessToken,
      driveId: repository.driveId,
      itemId: req.params.itemId,
    });

    return res.status(200).json({
      previewUrl: preview?.getUrl || preview?.postUrl || null,
      postParameters: preview?.postParameters || null,
      expiration: preview?.expirationDateTime || null,
    });
  } catch (error) {
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

router.post('/:repoId/sync', async (req, res) => {
  try {
    const accessToken = await getGraphAccessTokenForRepositoryRequest(req);
    assertObjectId(req.params.repoId, 'repoId');
    const repository = await getRepositoryByIdOrThrow(req.params.repoId);
    const result = await syncRepositoryDelta(repository, accessToken);
    return res.status(200).json(result);
  } catch (error) {
    logger.error('Manual repository delta sync failed', {
      repoId: req.params.repoId,
      error: error.message,
    });
    const mapped = mapGraphErrorToHttp(error);
    return res.status(error.status || mapped.status).json(error.status ? { error: error.message } : mapped.body);
  }
});

export default router;



