import { MongoServerError, ObjectId } from 'mongodb';
import { AppError } from '../../domain/errors';
import {
  buildKeysetFilter,
  clampLimit,
  decodeCursor,
  slicePaginated,
  type PaginatedResult,
} from '../../domain/pagination';
import { writeAuditLog, type AuditEntryInput } from '../../infrastructure/audit/auditLogger';

type ActorInput = Omit<
  AuditEntryInput,
  'action' | 'resourceType' | 'resourceId' | 'beforeSnapshot' | 'afterSnapshot'
>;
import {
  Collections,
  type DocumentRecordDoc,
  type DocumentStatus,
  type DocumentType,
  type PaymentPresetDoc,
} from '../../infrastructure/db/collections';
import { ensureDefaultPaymentPresets } from '../../infrastructure/db/migrations';
import { getDb } from '../../infrastructure/db/mongo';

export interface DocumentRecordDTO {
  id: string;
  docNumber: string;
  docType: DocumentType;
  title: string;
  status: DocumentStatus;
  currency: string;
  totalAmount: string;
  issueDate: string;
  dueDate: string | null;
  clientName: string;
  accountId: string | null;
  projectId: string | null;
  dealId: string | null;
  relatedDocId: string | null;
  payload: Record<string, unknown>;
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentPresetDTO {
  id: string;
  label: string;
  currency: string;
  paymentMethod: string;
  accountName: string;
  accountNumber: string;
  notes: string;
  isDefault: boolean;
  isActive: boolean;
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

function serializeDocument(doc: DocumentRecordDoc): DocumentRecordDTO {
  return {
    id: doc._id.toHexString(),
    docNumber: doc.docNumber,
    docType: doc.docType,
    title: doc.title,
    status: doc.status,
    currency: doc.currency,
    totalAmount: doc.totalAmount,
    issueDate: doc.issueDate,
    dueDate: doc.dueDate ?? null,
    clientName: doc.clientName,
    accountId: doc.accountId ? doc.accountId.toHexString() : null,
    projectId: doc.projectId ? doc.projectId.toHexString() : null,
    dealId: doc.dealId ? doc.dealId.toHexString() : null,
    relatedDocId: doc.relatedDocId ? doc.relatedDocId.toHexString() : null,
    payload: doc.payload || {},
    version: doc.version,
    createdBy: doc.createdBy,
    updatedBy: doc.updatedBy,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function serializePreset(doc: PaymentPresetDoc): PaymentPresetDTO {
  return {
    id: doc._id.toHexString(),
    label: doc.label,
    currency: doc.currency,
    paymentMethod: doc.paymentMethod,
    accountName: doc.accountName,
    accountNumber: doc.accountNumber,
    notes: doc.notes || '',
    isDefault: doc.isDefault,
    isActive: doc.isActive,
    version: doc.version,
    createdBy: doc.createdBy,
    updatedBy: doc.updatedBy,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function parseOptionalObjectId(raw: string | null | undefined, field: string): ObjectId | null {
  if (!raw) return null;
  if (!ObjectId.isValid(raw)) {
    throw AppError.badRequest(`Invalid ${field} identifier.`);
  }
  return new ObjectId(raw);
}

const DOC_PREFIX: Record<DocumentType, string> = {
  INVOICE: 'INV',
  RECEIPT: 'RCPT',
  CONTRACT: 'TS',
  PROPOSAL: 'PROP',
  SALES_QUOTE: 'QT',
};

async function nextDocumentNumber(docType: DocumentType, issueDate: string): Promise<string> {
  const year = issueDate.slice(0, 4) || String(new Date().getUTCFullYear());
  const prefix = DOC_PREFIX[docType];
  const counterId = `doc_seq_${docType}_${year}`;
  // Skip numbers already claimed manually so auto-numbering does not fail with 409.
  for (let attempt = 0; attempt < 25; attempt++) {
    const updated = await Collections.counters().findOneAndUpdate(
      { _id: counterId },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const seq = updated?.seq ?? 1;
    const candidate = `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
    const existing = await Collections.documents().findOne(
      { docNumber: candidate },
      { projection: { _id: 1 } }
    );
    if (!existing) {
      return candidate;
    }
  }
  throw AppError.conflict('Unable to allocate unique document number.');
}

export async function listPaymentPresets(includeInactive = false): Promise<{ items: PaymentPresetDTO[] }> {
  await ensureDefaultPaymentPresets(getDb());
  const filter = includeInactive ? {} : { isActive: true };
  const docs = await Collections.paymentPresets()
    .find(filter)
    .sort({ isDefault: -1, updatedAt: -1 })
    .toArray();
  return { items: docs.map(serializePreset) };
}

export async function createPaymentPreset(
  input: {
    label: string;
    currency: string;
    paymentMethod: string;
    accountName: string;
    accountNumber: string;
    notes?: string;
    isDefault?: boolean;
  },
  actor: ActorInput
): Promise<PaymentPresetDTO> {
  await ensureDefaultPaymentPresets(getDb());
  const now = new Date();
  const doc: PaymentPresetDoc = {
    _id: new ObjectId(),
    label: input.label.trim(),
    currency: input.currency.trim().toUpperCase(),
    paymentMethod: input.paymentMethod.trim(),
    accountName: input.accountName.trim(),
    accountNumber: input.accountNumber.trim(),
    notes: (input.notes ?? '').trim(),
    isDefault: Boolean(input.isDefault),
    isActive: true,
    version: 1,
    createdBy: actor.actorEmail,
    updatedBy: actor.actorEmail,
    createdAt: now,
    updatedAt: now,
  };

  await Collections.paymentPresets().insertOne(doc);
  if (doc.isDefault) {
    await Collections.paymentPresets().updateMany(
      { _id: { $ne: doc._id }, isDefault: true },
      { $set: { isDefault: false, updatedAt: now }, $inc: { version: 1 } }
    );
  }
  await writeAuditLog({
    ...actor,
    action: 'PAYMENT_PRESET_CREATED',
    resourceType: 'payment_preset',
    resourceId: doc._id.toHexString(),
    afterSnapshot: serializePreset(doc) as unknown as Record<string, unknown>,
  });
  return serializePreset(doc);
}

export async function updatePaymentPreset(
  id: string,
  input: {
    label?: string;
    currency?: string;
    paymentMethod?: string;
    accountName?: string;
    accountNumber?: string;
    notes?: string;
    isDefault?: boolean;
    isActive?: boolean;
    version?: number;
  },
  actor: ActorInput
): Promise<PaymentPresetDTO> {
  if (!ObjectId.isValid(id)) {
    throw AppError.badRequest('Invalid payment preset identifier.');
  }
  const _id = new ObjectId(id);
  const existing = await Collections.paymentPresets().findOne({ _id });
  if (!existing) {
    throw AppError.notFound('Payment preset not found.');
  }
  if (input.version !== undefined && input.version !== existing.version) {
    throw AppError.conflict('Payment preset was modified by another user.');
  }

  const now = new Date();
  const setFields = {
    label: input.label !== undefined ? input.label.trim() : existing.label,
    currency: input.currency !== undefined ? input.currency.trim().toUpperCase() : existing.currency,
    paymentMethod:
      input.paymentMethod !== undefined ? input.paymentMethod.trim() : existing.paymentMethod,
    accountName: input.accountName !== undefined ? input.accountName.trim() : existing.accountName,
    accountNumber:
      input.accountNumber !== undefined ? input.accountNumber.trim() : existing.accountNumber,
    notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
    isDefault: input.isDefault !== undefined ? input.isDefault : existing.isDefault,
    isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
    updatedBy: actor.actorEmail,
    updatedAt: now,
  };

  const filter: Record<string, unknown> = { _id };
  if (input.version !== undefined) {
    filter.version = input.version;
  }

  const updated = await Collections.paymentPresets().findOneAndUpdate(
    filter,
    { $set: setFields, $inc: { version: 1 } },
    { returnDocument: 'after' }
  );
  if (!updated) {
    throw AppError.conflict('Payment preset was modified by another user.');
  }

  if (setFields.isDefault) {
    await Collections.paymentPresets().updateMany(
      { _id: { $ne: _id }, isDefault: true },
      { $set: { isDefault: false, updatedAt: now }, $inc: { version: 1 } }
    );
  }

  await writeAuditLog({
    ...actor,
    action: 'PAYMENT_PRESET_UPDATED',
    resourceType: 'payment_preset',
    resourceId: id,
    beforeSnapshot: serializePreset(existing) as unknown as Record<string, unknown>,
    afterSnapshot: serializePreset(updated) as unknown as Record<string, unknown>,
  });
  return serializePreset(updated);
}

export async function deletePaymentPreset(id: string, actor: ActorInput): Promise<{ deleted: true }> {
  if (!ObjectId.isValid(id)) {
    throw AppError.badRequest('Invalid payment preset identifier.');
  }
  const _id = new ObjectId(id);
  const existing = await Collections.paymentPresets().findOne({ _id });
  if (!existing) {
    throw AppError.notFound('Payment preset not found.');
  }
  await Collections.paymentPresets().deleteOne({ _id });
  if (existing.isDefault) {
    const fallback = await Collections.paymentPresets()
      .find({ isActive: true })
      .sort({ updatedAt: -1 })
      .limit(1)
      .toArray();
    if (fallback[0]) {
      await Collections.paymentPresets().updateOne(
        { _id: fallback[0]._id },
        { $set: { isDefault: true, updatedAt: new Date() }, $inc: { version: 1 } }
      );
    }
  }
  await writeAuditLog({
    ...actor,
    action: 'PAYMENT_PRESET_DELETED',
    resourceType: 'payment_preset',
    resourceId: id,
    beforeSnapshot: serializePreset(existing) as unknown as Record<string, unknown>,
  });
  return { deleted: true };
}

export async function listDocuments(params: {
  docType?: DocumentType;
  status?: DocumentStatus;
  accountId?: string;
  search?: string;
  cursor?: string;
  limit?: string;
}): Promise<PaginatedResult<DocumentRecordDTO>> {
  const limit = clampLimit(params.limit, 25, 100);
  const cursor = decodeCursor(params.cursor);
  const baseFilter: Record<string, unknown> = {};
  if (params.docType) baseFilter.docType = params.docType;
  if (params.status) baseFilter.status = params.status;
  if (params.accountId) {
    baseFilter.accountId = parseOptionalObjectId(params.accountId, 'accountId');
  }

  if (params.search?.trim()) {
    const escaped = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: escaped, $options: 'i' };
    baseFilter.$or = [{ docNumber: regex }, { title: regex }, { clientName: regex }];
  }

  const keyset = buildKeysetFilter('updatedAt', cursor, { direction: 'desc', isDate: true });
  const query = keyset ? { $and: [baseFilter, keyset] } : baseFilter;

  const docs = await Collections.documents()
    .find(query)
    .sort({ updatedAt: -1, _id: -1 })
    .limit(limit + 1)
    .toArray();

  const page = slicePaginated(docs, limit, (doc) => ({
    sortValue: doc.updatedAt,
    id: doc._id,
  }));

  return {
    items: page.items.map(serializeDocument),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}

export async function getDocumentById(id: string): Promise<DocumentRecordDTO> {
  if (!ObjectId.isValid(id)) {
    throw AppError.badRequest('Invalid document identifier.');
  }
  const doc = await Collections.documents().findOne({ _id: new ObjectId(id) });
  if (!doc) {
    throw AppError.notFound('Document not found.');
  }
  return serializeDocument(doc);
}

export async function createDocument(
  input: {
    docNumber?: string;
    docType: DocumentType;
    title: string;
    status?: DocumentStatus;
    currency: string;
    totalAmount: string;
    issueDate: string;
    dueDate?: string | null;
    clientName: string;
    accountId?: string | null;
    projectId?: string | null;
    dealId?: string | null;
    relatedDocId?: string | null;
    payload: Record<string, unknown>;
  },
  actor: ActorInput
): Promise<DocumentRecordDTO> {
  const now = new Date();
  const docNumber = input.docNumber?.trim()
    ? input.docNumber.trim().toUpperCase()
    : await nextDocumentNumber(input.docType, input.issueDate);

  const duplicate = await Collections.documents().findOne(
    { docNumber },
    { projection: { _id: 1 } }
  );
  if (duplicate) {
    throw AppError.conflict(`Document number "${docNumber}" already exists.`);
  }

  const doc: DocumentRecordDoc = {
    _id: new ObjectId(),
    docNumber,
    docType: input.docType,
    title: input.title.trim(),
    status: input.status ?? (input.docType === 'RECEIPT' ? 'PAID' : 'DRAFT'),
    currency: input.currency.trim().toUpperCase(),
    totalAmount: input.totalAmount.trim(),
    issueDate: input.issueDate,
    dueDate: input.dueDate ?? null,
    clientName: input.clientName.trim(),
    accountId: parseOptionalObjectId(input.accountId, 'accountId'),
    projectId: parseOptionalObjectId(input.projectId, 'projectId'),
    dealId: parseOptionalObjectId(input.dealId, 'dealId'),
    relatedDocId: parseOptionalObjectId(input.relatedDocId, 'relatedDocId'),
    payload: input.payload,
    version: 1,
    createdBy: actor.actorEmail,
    updatedBy: actor.actorEmail,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await Collections.documents().insertOne(doc);
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) {
      throw AppError.conflict(`Document number "${docNumber}" already exists.`);
    }
    throw err;
  }

  await writeAuditLog({
    ...actor,
    action: 'DOCUMENT_CREATED',
    resourceType: 'document',
    resourceId: doc._id.toHexString(),
    afterSnapshot: serializeDocument(doc) as unknown as Record<string, unknown>,
  });
  return serializeDocument(doc);
}

export async function updateDocument(
  id: string,
  input: {
    docNumber?: string;
    title?: string;
    status?: DocumentStatus;
    currency?: string;
    totalAmount?: string;
    issueDate?: string;
    dueDate?: string | null;
    clientName?: string;
    accountId?: string | null;
    projectId?: string | null;
    dealId?: string | null;
    relatedDocId?: string | null;
    payload?: Record<string, unknown>;
    version?: number;
  },
  actor: ActorInput
): Promise<DocumentRecordDTO> {
  if (!ObjectId.isValid(id)) {
    throw AppError.badRequest('Invalid document identifier.');
  }
  const _id = new ObjectId(id);
  const existing = await Collections.documents().findOne({ _id });
  if (!existing) {
    throw AppError.notFound('Document not found.');
  }
  if (input.version !== undefined && input.version !== existing.version) {
    throw AppError.conflict('Document was updated by another user.');
  }

  const now = new Date();
  const normalizedDocNum =
    input.docNumber !== undefined ? input.docNumber.trim().toUpperCase() : existing.docNumber;
  if (!normalizedDocNum) {
    throw AppError.badRequest('Document number cannot be empty.');
  }

  const setFields = {
    docNumber: normalizedDocNum,
    title: input.title !== undefined ? input.title.trim() : existing.title,
    status: input.status ?? existing.status,
    currency: input.currency !== undefined ? input.currency.trim().toUpperCase() : existing.currency,
    totalAmount: input.totalAmount !== undefined ? input.totalAmount.trim() : existing.totalAmount,
    issueDate: input.issueDate ?? existing.issueDate,
    dueDate: input.dueDate !== undefined ? input.dueDate : existing.dueDate,
    clientName: input.clientName !== undefined ? input.clientName.trim() : existing.clientName,
    accountId:
      input.accountId !== undefined
        ? parseOptionalObjectId(input.accountId, 'accountId')
        : existing.accountId,
    projectId:
      input.projectId !== undefined
        ? parseOptionalObjectId(input.projectId, 'projectId')
        : existing.projectId,
    dealId:
      input.dealId !== undefined
        ? parseOptionalObjectId(input.dealId, 'dealId')
        : existing.dealId,
    relatedDocId:
      input.relatedDocId !== undefined
        ? parseOptionalObjectId(input.relatedDocId, 'relatedDocId')
        : existing.relatedDocId,
    payload: input.payload !== undefined ? input.payload : existing.payload,
    updatedBy: actor.actorEmail,
    updatedAt: now,
  };

  if (setFields.docNumber !== existing.docNumber) {
    const duplicate = await Collections.documents().findOne(
      { docNumber: setFields.docNumber, _id: { $ne: _id } },
      { projection: { _id: 1 } }
    );
    if (duplicate) {
      throw AppError.conflict(`Document number "${setFields.docNumber}" already exists.`);
    }
  }

  const filter: Record<string, unknown> = { _id };
  if (input.version !== undefined) {
    filter.version = input.version;
  }

  let updated: DocumentRecordDoc | null;
  try {
    updated = await Collections.documents().findOneAndUpdate(
      filter,
      { $set: setFields, $inc: { version: 1 } },
      { returnDocument: 'after' }
    );
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) {
      throw AppError.conflict(`Document number "${setFields.docNumber}" already exists.`);
    }
    throw err;
  }

  if (!updated) {
    throw AppError.conflict('Document was updated by another user.');
  }

  await writeAuditLog({
    ...actor,
    action: 'DOCUMENT_UPDATED',
    resourceType: 'document',
    resourceId: id,
    beforeSnapshot: serializeDocument(existing) as unknown as Record<string, unknown>,
    afterSnapshot: serializeDocument(updated) as unknown as Record<string, unknown>,
  });
  return serializeDocument(updated);
}

export async function deleteDocument(id: string, actor: ActorInput): Promise<{ deleted: true }> {
  if (!ObjectId.isValid(id)) {
    throw AppError.badRequest('Invalid document identifier.');
  }
  const _id = new ObjectId(id);
  const existing = await Collections.documents().findOne({ _id });
  if (!existing) {
    throw AppError.notFound('Document not found.');
  }
  await Collections.documents().deleteOne({ _id });
  await writeAuditLog({
    ...actor,
    action: 'DOCUMENT_DELETED',
    resourceType: 'document',
    resourceId: id,
    beforeSnapshot: serializeDocument(existing) as unknown as Record<string, unknown>,
  });
  return { deleted: true };
}
