import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { ClientSession, Db, MongoClient, MongoServerError, ObjectId } from 'mongodb';
import { getEnv } from '../../config/env';
import { InMemoryMongoDb } from './memoryDb';

export function deterministicObjectId(seedKey: string): ObjectId {
  const hex = createHash('sha256').update(seedKey).digest('hex').slice(0, 24);
  return new ObjectId(hex);
}

export type WorkspaceId = 'demo' | 'clean';

let client: MongoClient | null = null;
let database: Db | null = null;
let cleanDatabase: Db | null = null;
let staticDemoDatabase: Db | null = null;
let staticDemoInMemoryEnabled = process.env.STATIC_DEMO_IN_MEMORY !== 'false';
const dbScopeStorage = new AsyncLocalStorage<Db>();

export function isStaticDemoInMemoryEnabled(): boolean {
  return staticDemoInMemoryEnabled;
}

export function setStaticDemoInMemoryEnabled(enabled: boolean): void {
  staticDemoInMemoryEnabled = enabled;
}

export function setStaticDemoDb(db: Db | null): void {
  staticDemoDatabase = db;
}

export async function connectMongo(
  uri?: string,
  dbName?: string,
  cleanDbName?: string
): Promise<Db> {
  if (database && client) {
    return database;
  }

  const env = getEnv();
  const targetUri = uri ?? env.MONGODB_URI;
  const targetDb = dbName ?? env.MONGODB_DB_NAME;
  const targetCleanDb = cleanDbName ?? (dbName ? `${targetDb}_clean` : env.cleanDbName);

  const mongoClient = new MongoClient(targetUri, {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
    socketTimeoutMS: 30000,
    retryWrites: true,
    w: 'majority',
  });

  await mongoClient.connect();
  const db = mongoClient.db(targetDb);
  await db.command({ ping: 1 });

  client = mongoClient;
  database = db;
  cleanDatabase = staticDemoInMemoryEnabled ? db : mongoClient.db(targetCleanDb);
  return db;
}

export function getWorkspaceDb(workspace: WorkspaceId): Db {
  if (workspace === 'demo' && staticDemoInMemoryEnabled) {
    if (!staticDemoDatabase) {
      throw new Error('Static in-memory demo store not initialized. Call ensureStaticDemoDb() first.');
    }
    return staticDemoDatabase;
  }
  if (!database || !cleanDatabase) {
    throw new Error('MongoDB not connected. Call connectMongo() first.');
  }
  return workspace === 'clean' ? (staticDemoInMemoryEnabled ? database : cleanDatabase) : database;
}

export function runWithDbInstance<T>(db: Db, fn: () => T): T {
  return dbScopeStorage.run(db, fn);
}

export function runWithWorkspace<T>(workspace: WorkspaceId, fn: () => T): T {
  return dbScopeStorage.run(getWorkspaceDb(workspace), fn);
}

export function isScopedMemoryDb(): boolean {
  return dbScopeStorage.getStore() instanceof InMemoryMongoDb;
}

export function getDb(): Db {
  const scoped = dbScopeStorage.getStore();
  if (scoped) {
    return scoped;
  }
  if (!database) {
    throw new Error('MongoDB not connected. Call connectMongo() first.');
  }
  return database;
}

export function getMongoClient(): MongoClient {
  if (!client) {
    throw new Error('MongoDB client not initialized. Call connectMongo() first.');
  }
  return client;
}

export async function pingMongo(): Promise<boolean> {
  if (!database) return false;
  try {
    await database.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

export async function closeMongo(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    database = null;
    cleanDatabase = null;
  }
}

/**
 * Executes work inside a MongoDB multi-document ACID transaction (snapshot read, majority write).
 * Falls back to non-transactional execution only if targeting a standalone dev instance without replica set support.
 */
export async function withTransaction<T>(
  work: (session: ClientSession | undefined) => Promise<T>
): Promise<T> {
  if (isScopedMemoryDb()) {
    return await work(undefined);
  }
  const mongoClient = getMongoClient();
  const session = mongoClient.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(
      async () => {
        result = await work(session);
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary',
      }
    );
    return result as T;
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 20 && getEnv().NODE_ENV !== 'production') {
      return await work(undefined);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
