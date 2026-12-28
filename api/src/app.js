import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { createDb } from './db.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createUsersRouter } from './routes/users.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEV_JWT_FALLBACK = 'smart-pump-dev-secret-change-in-production';

/**
 * Create and configure the SMART Pump Express application.
 * @param {{ dbPath?: string, jwtSecret?: string, staticDir?: string }} [options]
 */
export async function createApp({ dbPath, jwtSecret, staticDir } = {}) {
  const db = await createDb(dbPath);
  const secret = jwtSecret || process.env.JWT_SECRET || DEV_JWT_FALLBACK;

  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || true,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    return res.status(200).json({ status: 'ok' });
  });

  const authMiddleware = createAuthMiddleware({ db, jwtSecret: secret });
  app.use('/api/auth', createAuthRouter({ db, jwtSecret: secret }));
  app.use('/api/users', createUsersRouter({ db, authMiddleware }));

  const resolvedStaticDir =
    staticDir ||
    (process.env.SERVE_STATIC === 'true'
      ? path.resolve(__dirname, '../../client/dist')
      : null);

  if (resolvedStaticDir && fs.existsSync(resolvedStaticDir)) {
    app.use(express.static(resolvedStaticDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(resolvedStaticDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
