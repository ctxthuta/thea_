import { Hono } from 'hono';
import { z } from 'zod';
import { NON_NEGATIVE_AMOUNT_REGEX } from '../domain/accounting/money';
import { AppError } from '../domain/errors';
import {
  createDocument,
  createPaymentPreset,
  deleteDocument,
  deletePaymentPreset,
  getDocumentById,
  listDocuments,
  listPaymentPresets,
  updateDocument,
  updatePaymentPreset,
} from '../application/documents/documentService';
import { requireAuth, requirePermission } from '../middleware/auth';
import { getActorMeta, parseJsonBody, type AppEnv } from '../middleware/context';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const createPresetSchema = z.strictObject({
  label: z.string().trim().min(1).max(160),
  currency: z.string().trim().min(1).max(12),
  paymentMethod: z.string().trim().min(1).max(120),
  accountName: z.string().trim().min(1).max(160),
  accountNumber: z.string().trim().min(1).max(160),
  notes: z.string().trim().max(400).optional(),
  isDefault: z.boolean().optional(),
});

const updatePresetSchema = createPresetSchema.partial().extend({
  isActive: z.boolean().optional(),
  version: z.number().int().min(1).optional(),
});

const DOC_TYPES = ['INVOICE', 'RECEIPT', 'CONTRACT', 'PROPOSAL', 'SALES_QUOTE'] as const;
const DOC_STATUSES = ['DRAFT', 'ISSUED', 'PAID', 'PARTIAL', 'VOID'] as const;

const createDocumentSchema = z.strictObject({
  docNumber: z.string().trim().min(1).max(80).optional(),
  docType: z.enum(DOC_TYPES),
  title: z.string().trim().min(1).max(240),
  status: z.enum(DOC_STATUSES).optional(),
  currency: z.string().trim().min(1).max(12),
  totalAmount: z.string().trim().regex(NON_NEGATIVE_AMOUNT_REGEX),
  issueDate: z.string().regex(ISO_DATE_REGEX),
  dueDate: z.string().regex(ISO_DATE_REGEX).nullable().optional(),
  clientName: z.string().trim().min(1).max(240),
  accountId: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  dealId: z.string().nullable().optional(),
  relatedDocId: z.string().nullable().optional(),
  payload: z.record(z.unknown()),
});

const updateDocumentSchema = createDocumentSchema
  .omit({ docType: true })
  .partial()
  .extend({
    version: z.number().int().min(1).optional(),
  });

const listDocumentsQuerySchema = z.object({
  docType: z.enum(DOC_TYPES).optional(),
  status: z.enum(DOC_STATUSES).optional(),
  accountId: z.string().optional(),
  search: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.string().optional(),
});

export function createDocumentsRoutes(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use('*', requireAuth());

  app.get('/presets', requirePermission('documents:read'), async (c) => {
    const includeInactive = c.req.query('includeInactive') === 'true';
    return c.json(await listPaymentPresets(includeInactive));
  });

  app.post('/presets', requirePermission('documents:write'), async (c) => {
    const body = await parseJsonBody(c, createPresetSchema);
    return c.json(await createPaymentPreset(body, getActorMeta(c)), 201);
  });

  app.put('/presets/:id', requirePermission('documents:write'), async (c) => {
    const body = await parseJsonBody(c, updatePresetSchema);
    return c.json(await updatePaymentPreset(c.req.param('id'), body, getActorMeta(c)));
  });

  app.delete('/presets/:id', requirePermission('documents:write'), async (c) => {
    return c.json(await deletePaymentPreset(c.req.param('id'), getActorMeta(c)));
  });

  app.get('/', requirePermission('documents:read'), async (c) => {
    const parsedQuery = listDocumentsQuerySchema.safeParse({
      docType: c.req.query('docType') || undefined,
      status: c.req.query('status') || undefined,
      accountId: c.req.query('accountId') || undefined,
      search: c.req.query('search') || undefined,
      cursor: c.req.query('cursor') || undefined,
      limit: c.req.query('limit') || undefined,
    });
    if (!parsedQuery.success) {
      throw AppError.badRequest(
        'Invalid document query parameters.',
        parsedQuery.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }))
      );
    }
    return c.json(await listDocuments(parsedQuery.data));
  });

  app.get('/:id', requirePermission('documents:read'), async (c) => {
    return c.json(await getDocumentById(c.req.param('id')));
  });

  app.post('/', requirePermission('documents:write'), async (c) => {
    const body = await parseJsonBody(c, createDocumentSchema);
    return c.json(await createDocument(body, getActorMeta(c)), 201);
  });

  app.put('/:id', requirePermission('documents:write'), async (c) => {
    const body = await parseJsonBody(c, updateDocumentSchema);
    return c.json(await updateDocument(c.req.param('id'), body, getActorMeta(c)));
  });

  app.delete('/:id', requirePermission('documents:write'), async (c) => {
    return c.json(await deleteDocument(c.req.param('id'), getActorMeta(c)));
  });

  return app;
}
