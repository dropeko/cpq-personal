import { acquireDelegatedAccessToken, getMicrosoftSessionProfile } from '../services/msGraphAuthService.js';

export async function requireAuth(req, res, next) {
  try {
    const profile = getMicrosoftSessionProfile(req);
    if (!profile) {
      return res.status(401).json({
        error: 'Microsoft authentication required.',
        code: 'ms_login_required',
      });
    }

    const accessToken = await acquireDelegatedAccessToken(req);
    req.graphAccessToken = accessToken;
    req.graphUser = profile;
    return next();
  } catch (error) {
    return res.status(401).json({
      error: error.message || 'Microsoft authentication required.',
      code: 'ms_token_invalid',
    });
  }
}

