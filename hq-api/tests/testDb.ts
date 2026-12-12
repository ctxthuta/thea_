import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server';
import { resetEnvCache } from '../src/config/env';
import {
  closeMongo,
  connectMongo,
  getWorkspaceDb,
  setStaticDemoInMemoryEnabled,
} from '../src/infrastructure/db/mongo';
import { ensureCleanWorkspaceSetup, runMigrations } from '../src/infrastructure/db/migrations';
import { resetStaticDemoDbForTests } from '../src/infrastructure/db/staticDemo';
import { clearRateLimitBuckets } from '../src/middleware/rateLimit';

export interface TestDbHandle {
  uri: string;
  dbName: string;
  stop: () => Promise<void>;
}

/**
 * Starts a hermetic real MongoDB instance (replica set when available for ACID transactions)
 * so integration tests verify real $jsonSchema validators, indexes, Decimal128, and transactions
 * without depending on external Atlas IP allowlists.
 */
export async function startTestDb(dbName: string): Promise<TestDbHandle> {
  let replSet: MongoMemoryReplSet | null = null;
  let standalone: MongoMemoryServer | null = null;
  let uri: string;
  const externalUri = process.env.TEST_MONGODB_URI?.trim();

  if (externalUri) {
    uri = externalUri;
  } else {
    try {
      replSet = await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: 'wiredTiger' },
      });
      uri = replSet.getUri(dbName);
    } catch {
      standalone = await MongoMemoryServer.create();
      uri = standalone.getUri(dbName);
    }
  }

  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DB_NAME = dbName;
  process.env.CLEAN_OWNER_EMAIL = 'clean-owner@example.test';
  process.env.CLEAN_OWNER_PASSWORD = 'CleanOwnerTestPassword#2026';
  process.env.CLEAN_OWNER_NAME = 'Workspace Owner';
  delete process.env.CLEAN_MONGODB_DB_NAME;
  resetEnvCache();
  clearRateLimitBuckets();
  setStaticDemoInMemoryEnabled(false);
  resetStaticDemoDbForTests();
  await closeMongo();
  const db = await connectMongo(uri, dbName, `${dbName}_clean`);
  await runMigrations(db, { force: true });
  await ensureCleanWorkspaceSetup();

  return {
    uri,
    dbName,
    stop: async () => {
      if (externalUri) {
        try {
          await getWorkspaceDb('demo').dropDatabase();
          await getWorkspaceDb('clean').dropDatabase();
        } catch {
          // Best-effort cleanup of ephemeral external test databases.
        }
      }
      await closeMongo();
      if (replSet) await replSet.stop();
      if (standalone) await standalone.stop();
    },
  };
}
