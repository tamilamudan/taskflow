import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { initDatabase } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import { getJwtSecret } from './middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

const app = express();
app.set('trust proxy', 1);

function getAllowedOrigins() {
  const raw = process.env.CLIENT_URL;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }
  if (process.env.NODE_ENV !== 'production') {
    return ['http://localhost:5173'];
  }
  return [];
}

function getRequestSameOrigin(req) {
  const rawProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof rawProto === 'string' && rawProto.trim()
      ? rawProto.split(',')[0].trim()
      : req.protocol || 'http';

  const rawHost = req.headers['x-forwarded-host'];
  const host =
    typeof rawHost === 'string' && rawHost.trim()
      ? rawHost.split(',')[0].trim()
      : req.get('host');

  return host ? `${proto}://${host}` : null;
}

const apiCorsMiddleware = cors((req, callback) => {
  const origin = req.headers.origin;
  if (!origin) {
    return callback(null, { origin: true, credentials: true });
  }

  const sameOrigin = getRequestSameOrigin(req);
  if (sameOrigin && origin === sameOrigin) {
    return callback(null, { origin: true, credentials: true });
  }

  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.includes(origin)) {
    return callback(null, { origin: true, credentials: true });
  }

  const corsError = new Error(`CORS origin not allowed: ${origin}`);
  corsError.status = 403;
  return callback(corsError);
});

app.use('/api', apiCorsMiddleware);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'taskflow-backend',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api', notFoundHandler);

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDistDir = path.resolve(currentDir, '../frontend/dist');
const frontendIndexHtml = path.join(frontendDistDir, 'index.html');

if (process.env.NODE_ENV === 'production' && fs.existsSync(frontendIndexHtml)) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(frontendIndexHtml);
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

function isExecutedDirectly() {
  if (!process.argv[1]) {
    return false;
  }
  try {
    const currentFile = fs.realpathSync(fileURLToPath(import.meta.url));
    const entryFile = fs.realpathSync(path.resolve(process.argv[1]));
    return currentFile === entryFile;
  } catch {
    return false;
  }
}

async function startServer() {
  getJwtSecret();

  const port = Number(process.env.PORT) || 5000;

  try {
    await initDatabase();
    console.log('MySQL database initialized and ready.');
  } catch (err) {
    console.warn(
      `Warning: Could not initialize MySQL database (${err.message}). ` +
      'Verify DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, and DB_NAME in backend/.env before making database requests.'
    );
  }

  app.listen(port, () => {
    console.log(`TaskFlow backend listening on http://localhost:${port}`);
  });
}

if (isExecutedDirectly()) {
  startServer();
}

export { app };
export default app;
