import { Hono } from 'hono';
import { createApp } from './src/app';
import { connectMongo } from './src/infrastructure/db/mongo';
import { ensureCleanWorkspaceSetup, runMigrations } from './src/infrastructure/db/migrations';
import { errorHandler } from './src/middleware/errorHandler';
import { requestContextMiddleware } from './src/middleware/security';
import type { AppEnv } from './src/middleware/context';

let initPromise: Promise<void> | null = null;

function ensureInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const db = await connectMongo();
      await runMigrations(db);
      await ensureCleanWorkspaceSetup();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

const serverApp = new Hono<AppEnv>();

serverApp.onError(errorHandler);
serverApp.use('*', requestContextMiddleware());

serverApp.use('/api/*', async (c, next) => {
  try {
    await ensureInitialized();
  } catch (err) {
    if (c.req.path === '/api/v1/health') {
      await next();
      return;
    }
    throw err;
  }
  await next();
});

serverApp.route('/', createApp());

export default serverApp;
