import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { initDatabase } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '100kb' }));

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
const shouldServeFrontend =
  (process.env.NODE_ENV === 'production' || process.env.SERVE_FRONTEND === 'true') &&
  fs.existsSync(path.join(frontendDistDir, 'index.html'));

if (shouldServeFrontend) {
  app.use(
    '/assets',
    express.static(path.join(frontendDistDir, 'assets'), {
      immutable: true,
      maxAge: '1y'
    })
  );
  app.use(
    express.static(frontendDistDir, {
      maxAge: 0
    })
  );
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
} else {
  app.use(notFoundHandler);
}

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
