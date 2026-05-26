import Repository from '../models/repositoryModel.js';
import { graphConfig, hasSharePointDiscoveryConfig } from '../config/graphConfig.js';
import {
  discoverSiteIdByHostPath,
  getDriveItemByPath,
  getDriveRootItem,
} from './graphApiService.js';

function normalizePath(path = '') {
  return path.trim().replace(/^\/+|\/+$/g, '');
}

async function resolveConfiguredSiteId(accessToken) {
  if (graphConfig.sharePoint.siteId) {
    return graphConfig.sharePoint.siteId;
  }

  if (!hasSharePointDiscoveryConfig()) {
    return '';
  }

  return discoverSiteIdByHostPath({
    accessToken,
    hostname: graphConfig.sharePoint.hostname,
    sitePath: graphConfig.sharePoint.sitePath,
  });
}

async function resolveConfiguredRootFolder({ accessToken, driveId }) {
  if (graphConfig.sharePoint.rootFolderId) {
    return {
      rootFolderId: graphConfig.sharePoint.rootFolderId,
      rootPath: normalizePath(graphConfig.sharePoint.rootFolderPath),
    };
  }

  const rootPath = normalizePath(graphConfig.sharePoint.rootFolderPath);
  if (rootPath) {
    const item = await getDriveItemByPath({ accessToken, driveId, path: rootPath });
    return {
      rootFolderId: item?.id || '',
      rootPath,
    };
  }

  const rootItem = await getDriveRootItem({ accessToken, driveId });
  return {
    rootFolderId: rootItem?.id || '',
    rootPath: '',
  };
}

export async function ensureDefaultRepository(accessToken) {
  const configuredRootPath = normalizePath(graphConfig.sharePoint.rootFolderPath);
  const lookupFilter = {
    driveId: graphConfig.sharePoint.driveId,
  };

  if (graphConfig.sharePoint.rootFolderId) {
    lookupFilter.rootFolderId = graphConfig.sharePoint.rootFolderId;
  } else if (configuredRootPath) {
    lookupFilter.rootPath = configuredRootPath;
  }

  const existing = await Repository.findOne(lookupFilter).sort({ createdAt: 1 });

  if (existing) return existing;
  if (!graphConfig.sharePoint.driveId || !accessToken) return null;

  const siteId = await resolveConfiguredSiteId(accessToken);
  if (!siteId) return null;

  const { rootFolderId, rootPath } = await resolveConfiguredRootFolder({
    accessToken,
    driveId: graphConfig.sharePoint.driveId,
  });

  const created = await Repository.create({
    name: graphConfig.sharePoint.defaultRepositoryName,
    siteId,
    driveId: graphConfig.sharePoint.driveId,
    rootFolderId,
    rootPath,
  });

  return created;
}

export async function getRepositoryByIdOrThrow(repoId) {
  const repository = await Repository.findById(repoId);
  if (!repository) {
    const error = new Error('Repository not found.');
    error.status = 404;
    throw error;
  }
  return repository;
}

export async function ensureRepositoryRootFolderId(repository, accessToken) {
  if (repository.rootFolderId) {
    return repository.rootFolderId;
  }

  const rootPath = normalizePath(repository.rootPath);
  const item = rootPath
    ? await getDriveItemByPath({ accessToken, driveId: repository.driveId, path: rootPath })
    : await getDriveRootItem({ accessToken, driveId: repository.driveId });

  repository.rootFolderId = item?.id || '';
  if (!repository.rootPath && rootPath) {
    repository.rootPath = rootPath;
  }
  await repository.save();
  return repository.rootFolderId;
}

export async function listRepositories() {
  return Repository.find().sort({ updatedAt: -1, createdAt: -1 });
}
