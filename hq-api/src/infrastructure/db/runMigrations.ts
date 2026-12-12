import { connectMongo, closeMongo } from './mongo';
import { ensureCleanWorkspaceSetup, runMigrations } from './migrations';

async function main(): Promise<void> {
  try {
    const db = await connectMongo();
    await runMigrations(db, { force: true });
    await ensureCleanWorkspaceSetup();
    console.log('[migrate] All collections, validators, indexes, settings, COA accounts, and clean workspace verified.');
  } finally {
    await closeMongo();
  }
}

main().catch((err) => {
  console.error('[migrate] Failed:', err);
  process.exit(1);
});
