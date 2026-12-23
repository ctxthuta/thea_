import { Decimal128, ObjectId, type Db } from 'mongodb';

type AnyDoc = Record<string, unknown>;

function cloneValue<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (value instanceof ObjectId) {
    return new ObjectId(value.id) as unknown as T;
  }
  if (value instanceof Decimal128) {
    return Decimal128.fromString(value.toString()) as unknown as T;
  }
  if (value instanceof Date) {
    return new Date(value.getTime()) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item)) as unknown as T;
  }
  const copy: AnyDoc = {};
  for (const [k, v] of Object.entries(value as AnyDoc)) {
    copy[k] = cloneValue(v);
  }
  return copy as T;
}

function normalizeComparable(val: unknown): unknown {
  if (val instanceof ObjectId) return `oid:${val.toHexString()}`;
  if (val instanceof Decimal128) return Number.parseFloat(val.toString());
  if (val instanceof Date) return val.getTime();
  return val;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a instanceof ObjectId && b instanceof ObjectId) return a.equals(b);
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof Decimal128 && b instanceof Decimal128) return a.toString() === b.toString();
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, idx) => valuesEqual(v, b[idx]));
  }
  return false;
}

function compareValues(a: unknown, b: unknown): number {
  const na = normalizeComparable(a);
  const nb = normalizeComparable(b);
  if (na === nb) return 0;
  if (na === undefined || na === null) return -1;
  if (nb === undefined || nb === null) return 1;
  if (typeof na === 'number' && typeof nb === 'number') return na - nb;
  if (typeof na === 'string' && typeof nb === 'string') return na < nb ? -1 : 1;
  return String(na).localeCompare(String(nb));
}

function extractPathValues(obj: unknown, parts: string[], index = 0): { values: unknown[]; exists: boolean } {
  if (index >= parts.length) {
    return { values: [obj], exists: true };
  }
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return { values: [], exists: false };
  }
  if (Array.isArray(obj)) {
    const key = parts[index]!;
    if (/^\d+$/.test(key)) {
      const idx = Number(key);
      if (idx < obj.length) {
        return extractPathValues(obj[idx], parts, index + 1);
      }
      return { values: [], exists: false };
    }
    const aggregated: unknown[] = [];
    let anyExists = false;
    for (const item of obj) {
      const sub = extractPathValues(item, parts, index);
      if (sub.exists) {
        anyExists = true;
        aggregated.push(...sub.values);
      }
    }
    return { values: aggregated, exists: anyExists };
  }
  const record = obj as AnyDoc;
  const part = parts[index]!;
  if (!Object.prototype.hasOwnProperty.call(record, part)) {
    return { values: [], exists: false };
  }
  return extractPathValues(record[part], parts, index + 1);
}

function matchesCondition(actual: unknown, cond: unknown): boolean {
  if (
    cond !== null &&
    typeof cond === 'object' &&
    !(cond instanceof ObjectId) &&
    !(cond instanceof Date) &&
    !(cond instanceof Decimal128) &&
    !(cond instanceof RegExp) &&
    !Array.isArray(cond)
  ) {
    const ops = cond as AnyDoc;
    const keys = Object.keys(ops);
    if (keys.some((k) => k.startsWith('$'))) {
      for (const [op, target] of Object.entries(ops)) {
        if (op === '$eq' && !valuesEqual(actual, target)) return false;
        else if (op === '$ne' && valuesEqual(actual, target)) return false;
        else if (op === '$gt' && !(compareValues(actual, target) > 0)) return false;
        else if (op === '$gte' && !(compareValues(actual, target) >= 0)) return false;
        else if (op === '$lt' && !(compareValues(actual, target) < 0)) return false;
        else if (op === '$lte' && !(compareValues(actual, target) <= 0)) return false;
        else if (op === '$in') {
          const arr = Array.isArray(target) ? target : [];
          if (!arr.some((item) => valuesEqual(actual, item))) return false;
        } else if (op === '$nin') {
          const arr = Array.isArray(target) ? target : [];
          if (arr.some((item) => valuesEqual(actual, item))) return false;
        } else if (op === '$regex') {
          const pattern =
            target instanceof RegExp
              ? target
              : new RegExp(String(target), typeof ops.$options === 'string' ? ops.$options : '');
          if (typeof actual !== 'string' || !pattern.test(actual)) return false;
        } else if (op === '$options') {
          continue;
        } else if (op === '$exists') {
          // Checked at field level
          continue;
        }
      }
      return true;
    }
  }

  if (cond instanceof RegExp) {
    return typeof actual === 'string' && cond.test(actual);
  }
  return valuesEqual(actual, cond);
}

function matchesFilter(doc: AnyDoc, filter?: AnyDoc): boolean {
  if (!filter || Object.keys(filter).length === 0) return true;

  for (const [key, rawCond] of Object.entries(filter)) {
    if (key === '$and') {
      const clauses = Array.isArray(rawCond) ? (rawCond as AnyDoc[]) : [];
      if (!clauses.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (key === '$or') {
      const clauses = Array.isArray(rawCond) ? (rawCond as AnyDoc[]) : [];
      if (!clauses.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }

    const { values, exists } = extractPathValues(doc, key.split('.'));
    if (
      rawCond !== null &&
      typeof rawCond === 'object' &&
      !Array.isArray(rawCond) &&
      Object.prototype.hasOwnProperty.call(rawCond, '$exists')
    ) {
      const wantExists = Boolean((rawCond as AnyDoc).$exists);
      const nonUndefinedExists = exists && values.some((v) => v !== undefined);
      if (nonUndefinedExists !== wantExists) return false;
      const otherKeys = Object.keys(rawCond).filter((k) => k !== '$exists');
      if (otherKeys.length === 0) continue;
    }

    if (!exists || values.length === 0) {
      if (
        rawCond !== null &&
        typeof rawCond === 'object' &&
        !Array.isArray(rawCond) &&
        Object.keys(rawCond).every((k) => k === '$ne' || k === '$nin')
      ) {
        continue;
      }
      if (!matchesCondition(undefined, rawCond)) return false;
      continue;
    }

    const expandedValues: unknown[] = [];
    for (const v of values) {
      if (Array.isArray(v) && !Array.isArray(rawCond)) {
        expandedValues.push(...v);
      } else {
        expandedValues.push(v);
      }
    }
    if (!expandedValues.some((v) => matchesCondition(v, rawCond))) {
      return false;
    }
  }
  return true;
}

function setByPath(target: AnyDoc, dotPath: string, value: unknown): void {
  const parts = dotPath.split('.');
  let cur: unknown = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!;
    if (Array.isArray(cur)) {
      const idx = Number(key);
      if (cur[idx] === undefined || cur[idx] === null || typeof cur[idx] !== 'object') {
        cur[idx] = {};
      }
      cur = cur[idx];
    } else if (cur && typeof cur === 'object') {
      const rec = cur as AnyDoc;
      if (rec[key] === undefined || rec[key] === null || typeof rec[key] !== 'object') {
        const nextKey = parts[i + 1]!;
        rec[key] = /^\d+$/.test(nextKey) ? [] : {};
      }
      cur = rec[key];
    }
  }
  const leaf = parts[parts.length - 1]!;
  if (Array.isArray(cur) && /^\d+$/.test(leaf)) {
    cur[Number(leaf)] = cloneValue(value);
  } else if (cur && typeof cur === 'object') {
    (cur as AnyDoc)[leaf] = cloneValue(value);
  }
}

function getByPath(target: AnyDoc, dotPath: string): unknown {
  const parts = dotPath.split('.');
  let cur: unknown = target;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    if (Array.isArray(cur) && /^\d+$/.test(part)) {
      cur = cur[Number(part)];
    } else {
      cur = (cur as AnyDoc)[part];
    }
  }
  return cur;
}

function applyUpdateOperators(doc: AnyDoc, update: AnyDoc, isInsert: boolean): void {
  if (update.$set && typeof update.$set === 'object') {
    for (const [k, v] of Object.entries(update.$set as AnyDoc)) {
      setByPath(doc, k, v);
    }
  }
  if (isInsert && update.$setOnInsert && typeof update.$setOnInsert === 'object') {
    for (const [k, v] of Object.entries(update.$setOnInsert as AnyDoc)) {
      setByPath(doc, k, v);
    }
  }
  if (update.$inc && typeof update.$inc === 'object') {
    for (const [k, delta] of Object.entries(update.$inc as AnyDoc)) {
      const current = getByPath(doc, k);
      const curNum = typeof current === 'number' ? current : 0;
      setByPath(doc, k, curNum + Number(delta));
    }
  }
  if (update.$max && typeof update.$max === 'object') {
    for (const [k, candidate] of Object.entries(update.$max as AnyDoc)) {
      const current = getByPath(doc, k);
      if (current === undefined || compareValues(candidate, current) > 0) {
        setByPath(doc, k, candidate);
      }
    }
  }
  if (update.$push && typeof update.$push === 'object') {
    for (const [k, val] of Object.entries(update.$push as AnyDoc)) {
      const current = getByPath(doc, k);
      const arr = Array.isArray(current) ? [...current] : [];
      if (val && typeof val === 'object' && '$each' in (val as AnyDoc)) {
        const each = (val as AnyDoc).$each;
        if (Array.isArray(each)) {
          arr.push(...each.map((item) => cloneValue(item)));
        }
      } else {
        arr.push(cloneValue(val));
      }
      setByPath(doc, k, arr);
    }
  }
}

function applyProjection(doc: AnyDoc, projection?: AnyDoc): AnyDoc {
  const cloned = cloneValue(doc);
  if (!projection || Object.keys(projection).length === 0) return cloned;

  const entries = Object.entries(projection);
  const hasInclude = entries.some(([k, v]) => k !== '_id' && Boolean(v));
  const hasExclude = entries.some(([k, v]) => !v && k !== '_id');

  if (hasInclude) {
    const out: AnyDoc = {};
    if (projection._id !== 0 && '_id' in cloned) {
      out._id = cloned._id;
    }
    for (const [k, v] of entries) {
      if (k !== '_id' && v && k in cloned) {
        out[k] = cloned[k];
      }
    }
    return out;
  }

  if (hasExclude) {
    for (const [k, v] of entries) {
      if (!v) delete cloned[k];
    }
    return cloned;
  }

  if (projection._id === 0) {
    delete cloned._id;
  }
  return cloned;
}

class MemoryCursor<T extends AnyDoc> {
  private sortSpec: AnyDoc | null = null;
  private skipCount = 0;
  private limitCount = 0;
  private projectionSpec?: AnyDoc;

  constructor(
    private readonly docs: T[],
    projection?: AnyDoc
  ) {
    this.projectionSpec = projection;
  }

  sort(spec: AnyDoc): this {
    this.sortSpec = spec;
    return this;
  }

  skip(n: number): this {
    this.skipCount = Math.max(0, n);
    return this;
  }

  limit(n: number): this {
    this.limitCount = Math.max(0, n);
    return this;
  }

  project(spec: AnyDoc): this {
    this.projectionSpec = spec;
    return this;
  }

  async next(): Promise<T | null> {
    const items = await this.toArray();
    return items[0] ?? null;
  }

  async forEach(fn: (doc: T) => void | Promise<void>): Promise<void> {
    const items = await this.toArray();
    for (const item of items) {
      await fn(item);
    }
  }

  async toArray(): Promise<T[]> {
    let result = [...this.docs];
    if (this.sortSpec) {
      const sortEntries = Object.entries(this.sortSpec);
      result.sort((a, b) => {
        for (const [field, dir] of sortEntries) {
          const cmp = compareValues(getByPath(a, field), getByPath(b, field));
          if (cmp !== 0) return (Number(dir) >= 0 ? 1 : -1) * cmp;
        }
        return 0;
      });
    }
    if (this.skipCount > 0) {
      result = result.slice(this.skipCount);
    }
    if (this.limitCount > 0) {
      result = result.slice(0, this.limitCount);
    }
    return result.map((doc) => applyProjection(doc, this.projectionSpec) as T);
  }
}

class MemoryAggregationCursor<T extends AnyDoc> {
  constructor(private readonly docs: T[]) {}

  async toArray(): Promise<T[]> {
    return this.docs.map((d) => cloneValue(d));
  }
}

function resolveGroupKey(doc: AnyDoc, expr: unknown): unknown {
  if (typeof expr === 'string' && expr.startsWith('$')) {
    return getByPath(doc, expr.slice(1));
  }
  if (expr && typeof expr === 'object' && !Array.isArray(expr)) {
    const out: AnyDoc = {};
    for (const [k, v] of Object.entries(expr as AnyDoc)) {
      out[k] = resolveGroupKey(doc, v);
    }
    return out;
  }
  return expr;
}

function stableGroupKeyString(key: unknown): string {
  if (key instanceof ObjectId) return `oid:${key.toHexString()}`;
  if (key && typeof key === 'object') {
    return JSON.stringify(
      Object.entries(key as AnyDoc)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, v instanceof ObjectId ? v.toHexString() : v])
    );
  }
  return `${typeof key}:${String(key)}`;
}

class MemoryCollection<T extends AnyDoc> {
  constructor(private readonly store: T[]) {}

  find(filter: AnyDoc = {}, options?: { projection?: AnyDoc; sort?: AnyDoc; limit?: number }): MemoryCursor<T> {
    const matched = this.store.filter((doc) => matchesFilter(doc, filter));
    const cursor = new MemoryCursor(matched, options?.projection);
    if (options?.sort) cursor.sort(options.sort);
    if (options?.limit) cursor.limit(options.limit);
    return cursor;
  }

  async findOne(filter: AnyDoc = {}, options?: { projection?: AnyDoc; sort?: AnyDoc }): Promise<T | null> {
    let matched = this.store.filter((doc) => matchesFilter(doc, filter));
    if (matched.length === 0) return null;
    if (options?.sort) {
      matched = await new MemoryCursor(matched).sort(options.sort).toArray();
    }
    return applyProjection(matched[0]!, options?.projection) as T;
  }

  async countDocuments(filter: AnyDoc = {}): Promise<number> {
    let count = 0;
    for (const doc of this.store) {
      if (matchesFilter(doc, filter)) count++;
    }
    return count;
  }

  async insertOne(doc: T): Promise<{ acknowledged: true; insertedId: unknown }> {
    const stored = cloneValue(doc);
    if (stored._id === undefined) {
      (stored as AnyDoc)._id = new ObjectId();
    }
    this.store.push(stored);
    return { acknowledged: true, insertedId: stored._id };
  }

  async updateOne(
    filter: AnyDoc,
    update: AnyDoc,
    options?: { upsert?: boolean }
  ): Promise<{ acknowledged: true; matchedCount: number; modifiedCount: number; upsertedCount: number }> {
    const idx = this.store.findIndex((doc) => matchesFilter(doc, filter));
    if (idx === -1) {
      if (!options?.upsert) {
        return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
      }
      const seeded: AnyDoc = {};
      for (const [k, v] of Object.entries(filter)) {
        if (!k.startsWith('$') && (typeof v !== 'object' || v instanceof ObjectId)) {
          setByPath(seeded, k, v);
        }
      }
      applyUpdateOperators(seeded, update, true);
      if (seeded._id === undefined) {
        seeded._id = new ObjectId();
      }
      this.store.push(seeded as T);
      return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    }

    applyUpdateOperators(this.store[idx]!, update, false);
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
  }

  async updateMany(
    filter: AnyDoc,
    update: AnyDoc
  ): Promise<{ acknowledged: true; matchedCount: number; modifiedCount: number }> {
    let count = 0;
    for (const doc of this.store) {
      if (matchesFilter(doc, filter)) {
        applyUpdateOperators(doc, update, false);
        count++;
      }
    }
    return { acknowledged: true, matchedCount: count, modifiedCount: count };
  }

  async findOneAndUpdate(
    filter: AnyDoc,
    update: AnyDoc,
    options?: { upsert?: boolean; returnDocument?: 'before' | 'after'; projection?: AnyDoc }
  ): Promise<T | null> {
    const idx = this.store.findIndex((doc) => matchesFilter(doc, filter));
    if (idx === -1) {
      if (!options?.upsert) return null;
      const seeded: AnyDoc = {};
      for (const [k, v] of Object.entries(filter)) {
        if (!k.startsWith('$') && (typeof v !== 'object' || v instanceof ObjectId)) {
          setByPath(seeded, k, v);
        }
      }
      applyUpdateOperators(seeded, update, true);
      if (seeded._id === undefined) {
        seeded._id = new ObjectId();
      }
      this.store.push(seeded as T);
      if (options.returnDocument === 'before') return null;
      return applyProjection(seeded, options?.projection) as T;
    }

    const before = applyProjection(this.store[idx]!, options?.projection) as T;
    applyUpdateOperators(this.store[idx]!, update, false);
    if (options?.returnDocument === 'before') return before;
    return applyProjection(this.store[idx]!, options?.projection) as T;
  }

  async deleteOne(filter: AnyDoc): Promise<{ acknowledged: true; deletedCount: number }> {
    const idx = this.store.findIndex((doc) => matchesFilter(doc, filter));
    if (idx === -1) return { acknowledged: true, deletedCount: 0 };
    this.store.splice(idx, 1);
    return { acknowledged: true, deletedCount: 1 };
  }

  async deleteMany(filter: AnyDoc = {}): Promise<{ acknowledged: true; deletedCount: number }> {
    let removed = 0;
    for (let i = this.store.length - 1; i >= 0; i--) {
      if (matchesFilter(this.store[i]!, filter)) {
        this.store.splice(i, 1);
        removed++;
      }
    }
    return { acknowledged: true, deletedCount: removed };
  }

  async createIndexes(): Promise<string[]> {
    return [];
  }

  aggregate<R extends AnyDoc = AnyDoc>(pipeline: AnyDoc[]): MemoryAggregationCursor<R> {
    let docs: AnyDoc[] = this.store.map((d) => cloneValue(d));
    for (const stage of pipeline) {
      if (stage.$match && typeof stage.$match === 'object') {
        docs = docs.filter((d) => matchesFilter(d, stage.$match as AnyDoc));
      } else if (stage.$group && typeof stage.$group === 'object') {
        const spec = stage.$group as AnyDoc;
        const groups = new Map<string, AnyDoc>();
        for (const doc of docs) {
          const idVal = resolveGroupKey(doc, spec._id);
          const idStr = stableGroupKeyString(idVal);
          let acc = groups.get(idStr);
          if (!acc) {
            acc = { _id: cloneValue(idVal) };
            for (const field of Object.keys(spec)) {
              if (field !== '_id') acc[field] = 0;
            }
            groups.set(idStr, acc);
          }
          for (const [field, expr] of Object.entries(spec)) {
            if (field === '_id') continue;
            if (expr && typeof expr === 'object' && '$sum' in (expr as AnyDoc)) {
              const sumExpr = (expr as AnyDoc).$sum;
              if (typeof sumExpr === 'number') {
                acc[field] = (Number(acc[field]) || 0) + sumExpr;
              } else if (typeof sumExpr === 'string' && sumExpr.startsWith('$')) {
                const raw = getByPath(doc, sumExpr.slice(1));
                acc[field] = (Number(acc[field]) || 0) + (typeof raw === 'number' ? raw : 0);
              }
            }
          }
        }
        docs = [...groups.values()];
      }
    }
    return new MemoryAggregationCursor<R>(docs as R[]);
  }
}

export class InMemoryMongoDb {
  public readonly databaseName: string;
  private readonly collections = new Map<string, AnyDoc[]>();

  constructor(databaseName = 'thea_hq_static_demo') {
    this.databaseName = databaseName;
  }

  collection<T extends AnyDoc = AnyDoc>(name: string): MemoryCollection<T> {
    let arr = this.collections.get(name);
    if (!arr) {
      arr = [];
      this.collections.set(name, arr);
    }
    return new MemoryCollection<T>(arr as T[]);
  }

  listCollections(filter?: { name?: string }) {
    const names = [...this.collections.keys()].filter(
      (n) => !filter?.name || n === filter.name
    );
    return {
      toArray: async () => names.map((name) => ({ name })),
    };
  }

  async createCollection(name: string): Promise<MemoryCollection<AnyDoc>> {
    return this.collection(name);
  }

  async command(cmd: AnyDoc): Promise<AnyDoc> {
    if ('ping' in cmd) return { ok: 1 };
    return { ok: 1 };
  }

  asDb(): Db {
    return this as unknown as Db;
  }
}
