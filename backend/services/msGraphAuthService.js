import { ConfidentialClientApplication, InteractionRequiredAuthError } from '@azure/msal-node';
import {
  graphConfig,
  getMissingGraphApplicationConfigKeys,
  getMissingGraphAuthConfigKeys,
} from '../config/graphConfig.js';

function assertDelegatedGraphConfig() {
  const missing = getMissingGraphAuthConfigKeys();
  if (missing.length) {
    throw new Error(`Microsoft Graph delegated auth is not configured. Missing env vars: ${missing.join(', ')}`);
  }
}

function assertApplicationGraphConfig() {
  const missing = getMissingGraphApplicationConfigKeys();
  if (missing.length) {
    throw new Error(`Microsoft Graph application auth is not configured. Missing env vars: ${missing.join(', ')}`);
  }
}

function createMsalClient() {
  return new ConfidentialClientApplication({
    auth: {
      clientId: graphConfig.clientId,
      authority: `https://login.microsoftonline.com/${graphConfig.tenantId}`,
      clientSecret: graphConfig.clientSecret || undefined,
    },
  });
}

function getDelegatedScopes(scopes) {
  if (Array.isArray(scopes) && scopes.length) {
    return scopes;
  }
  return graphConfig.delegatedScopes;
}

async function withSessionTokenCache(req, action) {
  const client = createMsalClient();
  const tokenCache = client.getTokenCache();

  if (req.session?.graphTokenCache) {
    await tokenCache.deserialize(req.session.graphTokenCache);
  }

  const result = await action(client);

  if (req.session) {
    req.session.graphTokenCache = await tokenCache.serialize();
  }

  return result;
}

export async function buildMicrosoftLoginUrl(req, { state = '' } = {}) {
  assertDelegatedGraphConfig();
  const scopes = getDelegatedScopes();
  return withSessionTokenCache(req, async (client) => {
    return client.getAuthCodeUrl({
      scopes,
      redirectUri: graphConfig.redirectUri,
      state,
      prompt: 'select_account',
    });
  });
}

export async function completeMicrosoftLogin(req, code) {
  assertDelegatedGraphConfig();
  const scopes = getDelegatedScopes();
  const response = await withSessionTokenCache(req, async (client) => {
    return client.acquireTokenByCode({
      code,
      scopes,
      redirectUri: graphConfig.redirectUri,
    });
  });

  if (!response?.account) {
    throw new Error('Microsoft login succeeded but no account information was returned.');
  }

  req.session.graphAccount = response.account;
  req.session.graphProfile = {
    homeAccountId: response.account.homeAccountId,
    username: response.account.username,
    name: response.account.name,
    tenantId: response.account.tenantId,
    localAccountId: response.account.localAccountId,
  };
  req.session.graphAuthenticatedAt = new Date().toISOString();

  return req.session.graphProfile;
}

export async function acquireDelegatedAccessToken(req, scopes = null) {
  assertDelegatedGraphConfig();
  const account = req.session?.graphAccount;
  if (!account) {
    throw new Error('Microsoft session not found. Please login again.');
  }

  const delegatedScopes = getDelegatedScopes(scopes);
  try {
    const response = await withSessionTokenCache(req, async (client) => {
      return client.acquireTokenSilent({
        account,
        scopes: delegatedScopes,
      });
    });
    if (!response?.accessToken) {
      throw new Error('No access token returned by Microsoft Graph.');
    }
    return response.accessToken;
  } catch (error) {
    if (error instanceof InteractionRequiredAuthError) {
      throw new Error('Microsoft session expired. Please login again.');
    }
    throw error;
  }
}

export async function acquireApplicationAccessToken(scopes = null) {
  assertApplicationGraphConfig();
  const client = createMsalClient();
  const applicationScopes = Array.isArray(scopes) && scopes.length
    ? scopes
    : graphConfig.applicationScopes;

  const response = await client.acquireTokenByClientCredential({
    scopes: applicationScopes,
  });

  return response?.accessToken || '';
}

export function getMicrosoftSessionProfile(req) {
  return req.session?.graphProfile || null;
}

export async function clearMicrosoftSession(req) {
  if (!req.session) return;
  delete req.session.graphAccount;
  delete req.session.graphProfile;
  delete req.session.graphTokenCache;
  delete req.session.graphAuthenticatedAt;
}

