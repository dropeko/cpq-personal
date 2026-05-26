import { isAdminUser } from '../utils/access.js';

export function requireAdmin(req, res, next) {
  if (!req.user || !isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Unauthorized: Admin access required' });
  }
  next();
}
