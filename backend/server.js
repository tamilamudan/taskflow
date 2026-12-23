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

const clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: clientOrigin,
    credentials: true
  })
);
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
