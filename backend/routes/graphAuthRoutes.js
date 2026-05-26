import crypto from 'crypto';
import express from 'express';
import {
  buildMicrosoftLoginUrl,
  clearMicrosoftSession,
  completeMicrosoftLogin,
  getMicrosoftSessionProfile,
} from '../services/msGraphAuthService.js';
import { getMissingGraphAuthConfigKeys, hasGraphAuthConfig } from '../config/graphConfig.js';
import logger from '../utils/logger.js';

const router = express.Router();
const DEFAULT_RETURN_TO = '/public/repository-explorer.html';

function encodeState(payload) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeState(state) {
  try {
    return JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
  } catch (_) {
    return null;
  }
}

router.get('/login', async (req, res) => {
  if (!hasGraphAuthConfig()) {
    const missing = getMissingGraphAuthConfigKeys();
    return res.status(400).json({
      error: `Microsoft Graph auth is not configured. Missing env vars: ${missing.join(', ')}`,
      missing,
    });
  }

  const nonce = crypto.randomUUID();
  const returnTo = req.query.returnTo || DEFAULT_RETURN_TO;
  req.session.graphOauthNonce = nonce;
  req.session.graphReturnTo = returnTo;

  try {
    const state = encodeState({ nonce, returnTo });
    const loginUrl = await buildMicrosoftLoginUrl(req, { state });
    return res.redirect(loginUrl);
  } catch (error) {
    logger.error('Failed to create Microsoft login URL', { error: error.message });
    return res.status(500).json({
      error: 'Failed to initialize Microsoft login.',
    });
  }
});

router.get('/callback', async (req, res) => {
  const { code, state, error, error_description: errorDescription } = req.query;

  if (error) {
    logger.warn('Microsoft callback returned error', { error, errorDescription });
    return res.redirect(`${DEFAULT_RETURN_TO}?graphAuth=error`);
  }

  const decodedState = decodeState(state || '');
  const nonceMatches = decodedState?.nonce && decodedState.nonce === req.session.graphOauthNonce;
  if (!nonceMatches) {
    return res.status(400).json({ error: 'Invalid OAuth state.' });
  }

  if (!code) {
    return res.status(400).json({ error: 'Missing authorization code.' });
  }

  try {
    await completeMicrosoftLogin(req, code);
    delete req.session.graphOauthNonce;
    const returnTo = decodedState?.returnTo || req.session.graphReturnTo || DEFAULT_RETURN_TO;
    delete req.session.graphReturnTo;
    return res.redirect(returnTo);
  } catch (callbackError) {
    logger.error('Microsoft callback failed', { error: callbackError.message });
    return res.redirect(`${DEFAULT_RETURN_TO}?graphAuth=error`);
  }
});

router.post('/logout', async (req, res) => {
  try {
    await clearMicrosoftSession(req);
    return req.session.save(() => {
      res.status(200).json({ message: 'Microsoft session cleared.' });
    });
  } catch (error) {
    logger.error('Failed to clear Microsoft session', { error: error.message });
    return res.status(500).json({ error: 'Failed to clear Microsoft session.' });
  }
});

router.get('/me', (req, res) => {
  const profile = getMicrosoftSessionProfile(req);
  return res.status(200).json({
    authenticated: Boolean(profile),
    profile,
  });
});

export default router;
