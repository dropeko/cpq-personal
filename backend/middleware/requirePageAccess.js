import { hasPageAccess } from '../utils/access.js';

export function requirePageAccess(pageKey) {
  return async function checkPageAccess(req, res, next) {
    try {
      if (await hasPageAccess(req.user, pageKey)) {
        return next();
      }
      return res.status(403).json({
        error: 'Unauthorized: page access denied',
        page: pageKey,
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Falha ao validar acesso a pagina.',
      });
    }
  };
}

