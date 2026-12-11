import type { Db } from 'mongodb';
import { InMemoryMongoDb } from './memoryDb';
import { runMigrations } from './migrations';
import { runWithDbInstance, setStaticDemoDb } from './mongo';
import { seedDatabaseContent } from './seed';

let initPromise: Promise<Db> | null = null;
let initializedDb: Db | null = null;

export async function ensureStaticDemoDb(): Promise<Db> {
  if (initializedDb) {
    return initializedDb;
  }
  if (!initPromise) {
    initPromise = (async () => {
      const mem = new InMemoryMongoDb('thea_hq_static_demo').asDb();
      await runWithDbInstance(mem, async () => {
        await runMigrations(mem);
        await seedDatabaseContent(mem);
      });
      initializedDb = mem;
      setStaticDemoDb(mem);
      return mem;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return await initPromise;
}

export function resetStaticDemoDbForTests(): void {
  initPromise = null;
  initializedDb = null;
  setStaticDemoDb(null);
}
