import { GraphApiError } from '../utils/graphError.js';

const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0/';

function buildUrl(path, query = {}) {
  const safePath = String(path || '').replace(/^\/+/, '');
  const url = new URL(safePath, GRAPH_BASE_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function parseResponseBody(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (_) {
    return { raw: text };
  }
}

async function graphRequest({
  accessToken,
  method = 'GET',
  path = '',
  query = {},
  body = null,
  absoluteUrl = '',
  headers = {},
}) {
  const url = absoluteUrl || buildUrl(path, query);
  const requestHeaders = {
    Authorization: `Bearer ${accessToken}`,
    ...headers,
  };

  const hasBody = body !== null && typeof body !== 'undefined';
  if (hasBody && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method,
    headers: requestHeaders,
    body: hasBody && requestHeaders['Content-Type']?.includes('application/json')
      ? JSON.stringify(body)
      : body,
  });

  if (response.status === 204) {
    return null;
  }

  const payload = await parseResponseBody(response);
  if (!response.ok) {
    const graphMessage = payload?.error?.message || `Graph request failed (${response.status})`;
    const graphCode = payload?.error?.code || 'graph_error';
    const requestId = response.headers.get('request-id') || response.headers.get('x-ms-request-id');

    throw new GraphApiError(graphMessage, {
      status: response.status,
      code: graphCode,
      requestId,
      url,
      raw: payload,
    });
  }

  return payload;
}

function safeId(value) {
  return encodeURIComponent(String(value));
}

function normalizeRootPath(rootPath = '') {
  const trimmed = rootPath.trim().replace(/^\/+|\/+$/g, '');
  return trimmed;
}

export async function discoverSiteIdByHostPath({ accessToken, hostname, sitePath }) {
  const sanitizedPath = sitePath.startsWith('/') ? sitePath : `/${sitePath}`;
  const result = await graphRequest({
    accessToken,
    path: `/sites/${hostname}:${sanitizedPath}`,
  });
  return result?.id || '';
}

export async function listSiteDrives({ accessToken, siteId }) {
  const result = await graphRequest({
    accessToken,
    path: `/sites/${safeId(siteId)}/drives`,
  });
  return result?.value || [];
}

export async function getDriveRootItem({ accessToken, driveId }) {
  return graphRequest({
    accessToken,
    path: `/drives/${safeId(driveId)}/root`,
  });
}

export async function getDriveItemByPath({ accessToken, driveId, path }) {
  const normalized = normalizeRootPath(path);
  if (!normalized) {
    return getDriveRootItem({ accessToken, driveId });
  }
  return graphRequest({
    accessToken,
    path: `/drives/${safeId(driveId)}/root:/${normalized}`,
  });
}

export async function listChildren({ accessToken, driveId, parentId, top = 200 }) {
  const firstPage = await graphRequest({
    accessToken,
    path: `/drives/${safeId(driveId)}/items/${safeId(parentId)}/children`,
    query: {
      $top: top,
      $select: 'id,name,size,lastModifiedDateTime,webUrl,folder,file,thumbnails,parentReference',
    },
  });

  const items = Array.isArray(firstPage?.value) ? [...firstPage.value] : [];
  let nextLink = firstPage?.['@odata.nextLink'] || '';

  while (nextLink) {
    const page = await graphRequest({
      accessToken,
      absoluteUrl: nextLink,
    });
    if (Array.isArray(page?.value)) {
      items.push(...page.value);
    }
    nextLink = page?.['@odata.nextLink'] || '';
  }

  return items;
}

export async function createFolder({ accessToken, driveId, parentId, name }) {
  return graphRequest({
    accessToken,
    method: 'POST',
    path: `/drives/${safeId(driveId)}/items/${safeId(parentId)}/children`,
    body: {
      name,
      folder: {},
      '@microsoft.graph.conflictBehavior': 'fail',
    },
  });
}

export async function createUploadSession({
  accessToken,
  driveId,
  parentId,
  fileName,
  mimeType,
}) {
  const encodedName = encodeURIComponent(fileName);
  return graphRequest({
    accessToken,
    method: 'POST',
    path: `/drives/${safeId(driveId)}/items/${safeId(parentId)}:/${encodedName}:/createUploadSession`,
    body: {
      item: {
        '@microsoft.graph.conflictBehavior': 'rename',
        name: fileName,
        file: mimeType ? { mimeType } : {},
      },
    },
  });
}

export async function moveItem({ accessToken, driveId, itemId, newParentId }) {
  return graphRequest({
    accessToken,
    method: 'PATCH',
    path: `/drives/${safeId(driveId)}/items/${safeId(itemId)}`,
    body: {
      parentReference: { id: newParentId },
    },
  });
}

export async function renameItem({ accessToken, driveId, itemId, name }) {
  return graphRequest({
    accessToken,
    method: 'PATCH',
    path: `/drives/${safeId(driveId)}/items/${safeId(itemId)}`,
    body: { name },
  });
}

export async function deleteItem({ accessToken, driveId, itemId }) {
  return graphRequest({
    accessToken,
    method: 'DELETE',
    path: `/drives/${safeId(driveId)}/items/${safeId(itemId)}`,
  });
}

export async function previewItem({ accessToken, driveId, itemId }) {
  return graphRequest({
    accessToken,
    method: 'POST',
    path: `/drives/${safeId(driveId)}/items/${safeId(itemId)}/preview`,
    body: {},
  });
}

export async function createViewLink({ accessToken, driveId, itemId, scope = 'organization' }) {
  return graphRequest({
    accessToken,
    method: 'POST',
    path: `/drives/${safeId(driveId)}/items/${safeId(itemId)}/createLink`,
    body: {
      type: 'view',
      scope,
    },
  });
}

export async function downloadItemContent({ accessToken, driveId, itemId }) {
  const url = buildUrl(`/drives/${safeId(driveId)}/items/${safeId(itemId)}/content`);
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const payload = await parseResponseBody(response);
    const graphMessage = payload?.error?.message || `Graph request failed (${response.status})`;
    const graphCode = payload?.error?.code || 'graph_error';
    const requestId = response.headers.get('request-id') || response.headers.get('x-ms-request-id');

    throw new GraphApiError(graphMessage, {
      status: response.status,
      code: graphCode,
      requestId,
      url,
      raw: payload,
    });
  }

  return response;
}

export async function getDriveItem({ accessToken, driveId, itemId }) {
  return graphRequest({
    accessToken,
    path: `/drives/${safeId(driveId)}/items/${safeId(itemId)}`,
    query: {
      $select: 'id,name,size,lastModifiedDateTime,webUrl,folder,file,thumbnails,parentReference',
    },
  });
}

export async function fetchDeltaPage({ accessToken, driveId, rootFolderId, deltaLink = '' }) {
  if (deltaLink) {
    return graphRequest({
      accessToken,
      absoluteUrl: deltaLink,
    });
  }

  return graphRequest({
    accessToken,
    path: `/drives/${safeId(driveId)}/items/${safeId(rootFolderId)}/delta`,
  });
}
