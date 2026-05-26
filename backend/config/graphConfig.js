import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendEnvPath = path.resolve(__dirname, '../.env');

if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}
dotenv.config();

const DEFAULT_DELEGATED_SCOPES = [
  'openid',
  'profile',
  'offline_access',
  'Files.ReadWrite',
  'Sites.Read.All',
];

function parseCsv(value) {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

function parseBoolean(value, fallback = false) {
  if (typeof value === 'undefined') return fallback;
  if (typeof value === 'boolean') return value;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

export const graphConfig = {
  tenantId: process.env.TENANT_ID || '',
  clientId: process.env.CLIENT_ID || '',
  clientSecret: process.env.CLIENT_SECRET || '',
  redirectUri: process.env.REDIRECT_URI || '',
  delegatedScopes: (() => {
    const parsed = parseCsv(process.env.GRAPH_DELEGATED_SCOPES);
    return parsed.length ? parsed : DEFAULT_DELEGATED_SCOPES;
  })(),
  applicationScopes: (() => {
    const parsed = parseCsv(process.env.GRAPH_APPLICATION_SCOPES);
    return parsed.length ? parsed : ['https://graph.microsoft.com/.default'];
  })(),
  sharePoint: {
    siteId: process.env.SHAREPOINT_SITE_ID || '',
    hostname: process.env.SHAREPOINT_HOSTNAME || '',
    sitePath: process.env.SHAREPOINT_SITE_PATH || '',
    driveId: process.env.DRIVE_ID || '',
    rootFolderId: process.env.ROOT_FOLDER_ID || '',
    rootFolderPath: process.env.ROOT_FOLDER_PATH || '',
    defaultRepositoryName: process.env.REPOSITORY_NAME || 'SharePoint Repository',
    businessFilesRootFolderName: process.env.BUSINESS_FILES_ROOT_FOLDER_NAME || 'NegociosCPQ',
  },
  upload: {
    maxFileSizeBytes: parsePositiveInt(process.env.MAX_UPLOAD_FILE_SIZE_BYTES, 262144000),
    chunkSizeBytes: parsePositiveInt(process.env.UPLOAD_CHUNK_SIZE_BYTES, 5242880),
  },
  sync: {
    enableDeltaPolling: parseBoolean(process.env.GRAPH_DELTA_POLLING_ENABLED, true),
    pollIntervalMinutes: parsePositiveInt(process.env.GRAPH_DELTA_POLL_INTERVAL_MINUTES, 10),
    maxPagesPerPoll: parsePositiveInt(process.env.GRAPH_DELTA_MAX_PAGES_PER_POLL, 5),
  },
  session: {
    secret: process.env.SESSION_SECRET || process.env.JWT_SECRET || 'change-me',
    name: process.env.SESSION_COOKIE_NAME || 'cpq.sid',
    ttlSeconds: parsePositiveInt(process.env.SESSION_TTL_SECONDS, 86400),
  },
};

export function hasGraphAuthConfig() {
  return getMissingGraphDelegatedConfigKeys().length === 0;
}

export function getMissingGraphAuthConfigKeys() {
  return getMissingGraphDelegatedConfigKeys();
}

export function getMissingGraphDelegatedConfigKeys() {
  const missing = [];
  if (!graphConfig.tenantId) missing.push('TENANT_ID');
  if (!graphConfig.clientId) missing.push('CLIENT_ID');
  if (!graphConfig.clientSecret) missing.push('CLIENT_SECRET');
  if (!graphConfig.redirectUri) missing.push('REDIRECT_URI');
  return missing;
}

export function getMissingGraphApplicationConfigKeys() {
  const missing = [];
  if (!graphConfig.tenantId) missing.push('TENANT_ID');
  if (!graphConfig.clientId) missing.push('CLIENT_ID');
  if (!graphConfig.clientSecret) missing.push('CLIENT_SECRET');
  return missing;
}

export function hasGraphApplicationAuthConfig() {
  return getMissingGraphApplicationConfigKeys().length === 0;
}

export function hasSharePointDiscoveryConfig() {
  return Boolean(
    graphConfig.sharePoint.siteId ||
      (graphConfig.sharePoint.hostname && graphConfig.sharePoint.sitePath)
  );
}
