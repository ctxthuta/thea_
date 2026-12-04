import { Hono } from 'hono';
import { createApp } from './src/app';
import { connectMongo } from './src/infrastructure/db/mongo';
import { runMigrations } from './src/infrastructure/db/migrations';
import type { AppEnv } from './src/middleware/context';

let initPromise: Promise<void> | null = null;

function ensureInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const db = await connectMongo();
      await runMigrations(db);
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

const serverApp = new Hono<AppEnv>();

serverApp.use('*', async (_c, next) => {
  await ensureInitialized();
  await next();
});

serverApp.route('/', createApp());

export default serverApp;
