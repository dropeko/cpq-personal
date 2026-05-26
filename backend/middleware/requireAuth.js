import User from '../models/userModel.js';
import jwt from 'jsonwebtoken';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(403).json({ error: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id);

    if (!req.user) {
      return res.status(403).json({ error: 'Unauthorized: User not found' });
    }

    next();

  } catch (error) {
    res.status(403).json({ error: 'Unauthorized: Invalid token' });
  }
};