import Repository from '../models/repositoryModel.js';
import RepoSyncState from '../models/repoSyncStateModel.js';
import { graphConfig } from '../config/graphConfig.js';
import { fetchDeltaPage } from './graphApiService.js';
import { acquireApplicationAccessToken } from './msGraphAuthService.js';
import { ensureRepositoryRootFolderId } from './repositoryService.js';
import logger from '../utils/logger.js';

function extractDeltaLinks(payload) {
  return {
    nextLink: payload?.['@odata.nextLink'] || '',
    deltaLink: payload?.['@odata.deltaLink'] || '',
    items: Array.isArray(payload?.value) ? payload.value : [],
  };
}

export async function recordGraphWebhookNotification(repoId) {
  await RepoSyncState.findOneAndUpdate(
    { repoId },
    {
      $set: {
        lastNotificationAt: new Date(),
      },
      $setOnInsert: {
        repoId,
      },
    },
    { upsert: true, new: true }
  );
}

export async function syncRepositoryDelta(repo, accessToken, maxPages = graphConfig.sync.maxPagesPerPoll) {
  const rootFolderId = await ensureRepositoryRootFolderId(repo, accessToken);
  if (!rootFolderId) {
    throw new Error(`Repository ${repo._id} has no rootFolderId and no rootPath to resolve.`);
  }

  let state = await RepoSyncState.findOne({ repoId: repo._id });
  if (!state) {
    state = await RepoSyncState.create({ repoId: repo._id });
  }

  let pages = 0;
  let cursor = state.deltaLink || '';
  let latestDeltaLink = state.deltaLink || '';
  let totalChanges = 0;

  while (pages < maxPages) {
    const payload = await fetchDeltaPage({
      accessToken,
      driveId: repo.driveId,
      rootFolderId,
      deltaLink: cursor,
    });
    const { nextLink, deltaLink, items } = extractDeltaLinks(payload);
    totalChanges += items.length;
    pages += 1;

    if (deltaLink) {
      latestDeltaLink = deltaLink;
    }

    if (!nextLink) {
      break;
    }

    cursor = nextLink;
  }

  state.deltaLink = latestDeltaLink || state.deltaLink;
  state.lastPolledAt = new Date();
  state.lastSyncedAt = new Date();
  state.lastError = '';
  await state.save();

  return {
    repoId: String(repo._id),
    pages,
    totalChanges,
    deltaLinkUpdated: Boolean(latestDeltaLink),
  };
}

let pollingTimer = null;
let pollingInProgress = false;

export function startGraphDeltaPolling() {
  if (!graphConfig.sync.enableDeltaPolling) {
    logger.info('Graph delta polling is disabled.');
    return;
  }

  const intervalMs = graphConfig.sync.pollIntervalMinutes * 60 * 1000;
  if (pollingTimer) {
    clearInterval(pollingTimer);
  }

  pollingTimer = setInterval(async () => {
    if (pollingInProgress) return;
    pollingInProgress = true;

    try {
      const accessToken = await acquireApplicationAccessToken();
      if (!accessToken) {
        logger.warn('Skipping Graph delta polling: application token not available.');
        return;
      }

      const repositories = await Repository.find();
      for (const repo of repositories) {
        try {
          const result = await syncRepositoryDelta(repo, accessToken);
          logger.info('Graph delta polling completed for repository', result);
        } catch (error) {
          await RepoSyncState.findOneAndUpdate(
            { repoId: repo._id },
            {
              $set: {
                lastError: error.message,
                lastPolledAt: new Date(),
              },
              $setOnInsert: { repoId: repo._id },
            },
            { upsert: true }
          );
          logger.error('Graph delta polling failed for repository', {
            repoId: String(repo._id),
            error: error.message,
          });
        }
      }
    } catch (error) {
      logger.error('Graph delta polling cycle failed', { error: error.message });
    } finally {
      pollingInProgress = false;
    }
  }, intervalMs);

  pollingTimer.unref();
  logger.info('Graph delta polling started', {
    intervalMinutes: graphConfig.sync.pollIntervalMinutes,
  });
}

