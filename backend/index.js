import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import userRoutes from './routes/userRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import businessRoutes from './routes/businessRoutes.js';
import operationProjectRoutes from './routes/operationProjectRoutes.js';
import dataRoutes from './routes/dataRoutes.js';
import ploomesRoutes from './routes/ploomesRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import lessonRoutes from './routes/lessonRoutes.js';
import graphAuthRoutes from './routes/graphAuthRoutes.js';
import repositoryRoutes from './routes/repositoryRoutes.js';
import graphWebhookRoutes from './routes/graphWebhookRoutes.js';
import ploomesWebhookRoutes from './routes/ploomesWebhookRoutes.js';
import mongoose from 'mongoose';
import upsertData from './data/importData.js';
import logger from './utils/logger.js';
import { createBasicRateLimit } from './middleware/basicRateLimit.js';
import { graphConfig } from './config/graphConfig.js';
import { startGraphDeltaPolling } from './services/graphDeltaSyncService.js';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';

function resolveFrontendPublicDir() {
  const candidates = [
    process.env.FRONTEND_PUBLIC_DIR,
    path.resolve(__dirname, '../frontend/public'),
    path.resolve(__dirname, 'public'),
  ].filter(Boolean);

  const withDashboard = candidates.find((dir) => fs.existsSync(path.join(dir, 'dashboard.html')));
  if (withDashboard) return withDashboard;

  const existingDir = candidates.find((dir) => fs.existsSync(dir));
  if (existingDir) return existingDir;

  // Last resort keeps previous behavior while avoiding an undefined path.
  return path.resolve(__dirname, 'public');
}

function resolveFrontendSrcDir() {
  const candidates = [
    process.env.FRONTEND_SRC_DIR,
    path.resolve(__dirname, '../frontend/src'),
    path.resolve(__dirname, 'src'),
  ].filter(Boolean);

  const existingDir = candidates.find((dir) => fs.existsSync(dir));
  if (existingDir) return existingDir;

  return path.resolve(__dirname, '../frontend/src');
}

const frontendPublicDir = resolveFrontendPublicDir();
const frontendSrcDir = resolveFrontendSrcDir();
const mdsDir = path.resolve(__dirname, 'mds');
fs.mkdirSync(mdsDir, { recursive: true });

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

function normalizeCorsOrigin(value) {
  const trimmed = String(value || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed === '*') return '*';

  try {
    return new URL(trimmed).origin;
  } catch (_) {
    return trimmed;
  }
}

function buildAllowedOrigins() {
  const configuredOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '')
    .split(',')
    .map(normalizeCorsOrigin)
    .filter(Boolean);

  const origins = new Set(configuredOrigins);

  configuredOrigins.forEach((origin) => {
    if (origin === '*') return;

    try {
      const url = new URL(origin);
      const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if (!isLoopback) return;

      ['localhost', '127.0.0.1', '[::1]'].forEach((host) => {
        origins.add(`${url.protocol}//${host}${url.port ? `:${url.port}` : ''}`);
      });
    } catch (_) {
      // Keep non-URL entries as-is; they may be exact origins from older configs.
    }
  });

  return Array.from(origins);
}

const allowedOrigins = buildAllowedOrigins();

// initialize app
const app = express();
app.set('trust proxy', 1);
app.use(cors({
  credentials: true,
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const requestOrigin = normalizeCorsOrigin(origin);
    if (!allowedOrigins.length || allowedOrigins.includes('*') || allowedOrigins.includes(requestOrigin)) {
      return callback(null, true);
    }
    logger.warn('Blocked by CORS', { origin: requestOrigin, allowedOrigins });
    return callback(new Error('Not allowed by CORS'));
  },
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  name: graphConfig.session.name,
  secret: graphConfig.session.secret,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'sessions',
    ttl: graphConfig.session.ttlSeconds,
  }),
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/api',
    maxAge: graphConfig.session.ttlSeconds * 1000,
  },
}));

const apiRateLimit = createBasicRateLimit({
  windowMs: parsePositiveInt(process.env.API_RATE_LIMIT_WINDOW_MS, 60000),
  maxRequests: parsePositiveInt(process.env.API_RATE_LIMIT_MAX_REQUESTS, 180),
});

// Interaction notes images are stored on local disk (configurable via INTERACTION_NOTES_IMAGES_DIR).
app.use('/uploads/interaction-notes', uploadRoutes);
app.use('/uploads/mds', express.static(mdsDir));

// Serve static files from frontend/public for both /public/* and root routes.
// Frontend HTML files import ES modules directly from /src.
app.use('/src', express.static(frontendSrcDir));
app.use('/public', express.static(frontendPublicDir));
app.use(express.static(frontendPublicDir));

// API routes
app.use("/users", userRoutes);
app.use("/businesses", businessRoutes);
app.use("/operation-projects", operationProjectRoutes);
app.use("/documents", documentRoutes);
app.use("/data", dataRoutes);
app.use("/crm", ploomesRoutes);
app.use("/ai", aiRoutes);
app.use("/lessons", lessonRoutes);
app.use('/api/graph/auth', apiRateLimit, graphAuthRoutes);
app.use('/api/repos', apiRateLimit, repositoryRoutes);
app.use('/api/webhooks', graphWebhookRoutes);
app.use('/api/webhooks', ploomesWebhookRoutes);
// app.use('/api', secondBrainRoutes);

// SPA fallback: serve the new home (dashboard.html) for all non-API routes
app.get(/^\/(?!api).*/, (req, res) => {
  if (path.extname(req.path || '')) {
    return res.status(404).send('Not found.');
  }
  const dashboardPath = path.join(frontendPublicDir, 'dashboard.html');
  if (!fs.existsSync(dashboardPath)) {
    logger.error('dashboard.html not found for SPA fallback', { dashboardPath });
    return res.status(500).send('Frontend entrypoint not found.');
  }
  return res.sendFile(dashboardPath);
});

// connect to MongoDB and upsert data
mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    logger.info("Connected to MongoDB");
    await upsertData();
    startGraphDeltaPolling();
  }).catch((error) => {
    logger.error("MongoDB connection error:", { error: error.message });
  });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger.info(`Server running at http://localhost:${PORT}`);
});
