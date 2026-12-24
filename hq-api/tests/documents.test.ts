import { describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import type { Db } from 'mongodb';
import {
  createDocument,
  createPaymentPreset,
  deleteDocument,
  deletePaymentPreset,
  listDocuments,
  listPaymentPresets,
  updateDocument,
  updatePaymentPreset,
} from '../src/application/documents/documentService';
import { getPermissionsForRole, userHasPermission } from '../src/domain/auth/rbac';
import { AppError } from '../src/domain/errors';
import { InMemoryMongoDb } from '../src/infrastructure/db/memoryDb';
import { runMigrations } from '../src/infrastructure/db/migrations';
import { runWithDbInstance } from '../src/infrastructure/db/mongo';
import type { AppEnv } from '../src/middleware/context';
import { errorHandler } from '../src/middleware/errorHandler';
import { createDocumentsRoutes } from '../src/routes/documents';

const TEST_ACTOR = {
  actorId: 'test-admin',
  actorEmail: 'finance@theasolutions.co',
  actorRole: 'ADMIN' as const,
  isStaticSuperAdmin: false,
  requestId: 'req-doc-test',
  ipAddress: '127.0.0.1',
  userAgent: 'bun-test',
};

describe('Documents & Payment Presets Service', () => {
  test('seeds default payment presets including Thiri Chan Nyein and maintains single default invariant', async () => {
    const db = new InMemoryMongoDb('thea_hq_docs_test') as unknown as Db;
    await runWithDbInstance(db, async () => {
      await runMigrations(db, { force: true });

      const initial = await listPaymentPresets();
      expect(initial.items.length).toBeGreaterThanOrEqual(4);
      const thiriDefault = initial.items.find((p) => p.isDefault);
      expect(thiriDefault?.accountName).toBe('Thiri Chan Nyein');
      expect(thiriDefault?.accountNumber).toBe('09457967705');
      expect(thiriDefault?.currency).toBe('MMK');

      const created = await createPaymentPreset(
        {
          label: 'SCB Corporate Account',
          currency: 'thb',
          paymentMethod: 'Bank Transfer (SCB)',
          accountName: 'Thea Solutions Co., Ltd.',
          accountNumber: '408-999-1234',
          isDefault: true,
        },
        TEST_ACTOR
      );
      expect(created.currency).toBe('THB');
      expect(created.isDefault).toBe(true);

      const afterCreate = await listPaymentPresets();
      const defaults = afterCreate.items.filter((p) => p.isDefault);
      expect(defaults.length).toBe(1);
      expect(defaults[0]!.id).toBe(created.id);

      const updated = await updatePaymentPreset(
        created.id,
        { notes: 'Primary Bangkok settlement', version: created.version },
        TEST_ACTOR
      );
      expect(updated.version).toBe(2);
      expect(updated.notes).toBe('Primary Bangkok settlement');

      await expect(
        updatePaymentPreset(created.id, { notes: 'stale', version: 1 }, TEST_ACTOR)
      ).rejects.toThrow();

      await deletePaymentPreset(created.id, TEST_ACTOR);
      const afterDelete = await listPaymentPresets();
      expect(afterDelete.items.find((p) => p.id === created.id)).toBeUndefined();
      // Deleting the default preset promotes a remaining active preset to default.
      expect(afterDelete.items.some((p) => p.isDefault)).toBe(true);
    });
  });

  test('generates sequential document numbers, skips pre-claimed numbers, enforces uniqueness & optimistic lock', async () => {
    const db = new InMemoryMongoDb('thea_hq_docs_crud_test') as unknown as Db;
    await runWithDbInstance(db, async () => {
      await runMigrations(db, { force: true });

      const inv1 = await createDocument(
        {
          docType: 'INVOICE',
          title: 'MEDiTRUST Project Kickoff Invoice',
          status: 'ISSUED',
          currency: 'mmk',
          totalAmount: '1247500.00',
          issueDate: '2026-12-24',
          clientName: 'MEDiTRUST',
          payload: { items: [{ title: 'Project Kickoff', amount: '1247500.00' }] },
        },
        TEST_ACTOR
      );
      expect(inv1.docNumber).toBe('INV-2026-0001');
      expect(inv1.currency).toBe('MMK');

      // Pre-claim INV-2026-0002 manually, then ensure next auto-numbered invoice advances to 0003.
      await createDocument(
        {
          docNumber: 'INV-2026-0002',
          docType: 'INVOICE',
          title: 'Manual Sequence Invoice',
          currency: 'MMK',
          totalAmount: '50000',
          issueDate: '2026-12-24',
          clientName: 'Client B',
          payload: {},
        },
        TEST_ACTOR
      );
      const inv3 = await createDocument(
        {
          docType: 'INVOICE',
          title: 'Auto Skipped Invoice',
          currency: 'MMK',
          totalAmount: '75000',
          issueDate: '2026-12-24',
          clientName: 'Client C',
          payload: {},
        },
        TEST_ACTOR
      );
      expect(inv3.docNumber).toBe('INV-2026-0003');

      const rcpt1 = await createDocument(
        {
          docType: 'RECEIPT',
          title: 'MEDiTRUST Kickoff Settlement',
          currency: 'MMK',
          totalAmount: '1247500.00',
          issueDate: '2026-12-24',
          clientName: 'MEDiTRUST',
          relatedDocId: inv1.id,
          payload: { invoiceReference: inv1.docNumber },
        },
        TEST_ACTOR
      );
      expect(rcpt1.docNumber).toBe('RCPT-2026-0001');
      expect(rcpt1.status).toBe('PAID');

      await expect(
        createDocument(
          {
            docNumber: inv1.docNumber,
            docType: 'INVOICE',
            title: 'Duplicate number check',
            currency: 'MMK',
            totalAmount: '100.00',
            issueDate: '2026-12-24',
            clientName: 'Acme',
            payload: {},
          },
          TEST_ACTOR
        )
      ).rejects.toThrow();

      await expect(
        updateDocument(inv1.id, { docNumber: '   ', version: inv1.version }, TEST_ACTOR)
      ).rejects.toThrow(AppError);

      const filtered = await listDocuments({ docType: 'INVOICE', search: 'MEDiTRUST' });
      expect(filtered.items.length).toBe(1);
      expect(filtered.items[0]!.id).toBe(inv1.id);

      const updated = await updateDocument(
        inv1.id,
        { status: 'PAID', version: inv1.version },
        TEST_ACTOR
      );
      expect(updated.status).toBe('PAID');
      expect(updated.version).toBe(2);

      // Stale optimistic lock version must reject with conflict.
      await expect(
        updateDocument(inv1.id, { status: 'VOID', version: 1 }, TEST_ACTOR)
      ).rejects.toThrow();

      await deleteDocument(rcpt1.id, TEST_ACTOR);
      const remainingReceipts = await listDocuments({ docType: 'RECEIPT' });
      expect(remainingReceipts.items.length).toBe(0);

      const quote1 = await createDocument(
        {
          docType: 'SALES_QUOTE',
          title: 'MEDiTRUST LIS Extension Sales Quote',
          status: 'ISSUED',
          currency: 'MMK',
          totalAmount: '4990000',
          issueDate: '2026-12-24',
          dueDate: '2027-01-23',
          clientName: 'MEDiTRUST Laboratory',
          payload: { phases: [{ phase: 'Project Kickoff', amount: '1247500' }] },
        },
        TEST_ACTOR
      );
      expect(quote1.docNumber).toBe('QT-2026-0001');

      const proposal1 = await createDocument(
        {
          docType: 'PROPOSAL',
          title: 'MEDiTRUST LIS Extension Proposal',
          status: 'ISSUED',
          currency: 'MMK',
          totalAmount: '0',
          issueDate: '2026-12-24',
          clientName: 'MEDiTRUST Laboratory',
          payload: { overviewHeading: 'PROJECT OVERVIEW' },
        },
        TEST_ACTOR
      );
      expect(proposal1.docNumber).toBe('PROP-2026-0001');

      const quotesOnly = await listDocuments({ docType: 'SALES_QUOTE' });
      expect(quotesOnly.items.length).toBe(1);
      expect(quotesOnly.items[0]!.id).toBe(quote1.id);

      const proposalsOnly = await listDocuments({ docType: 'PROPOSAL' });
      expect(proposalsOnly.items.length).toBe(1);
      expect(proposalsOnly.items[0]!.id).toBe(proposal1.id);
    });
  });

  test('enforces unauthenticated rejection on routes and strict RBAC permissions per role', async () => {
    const app = new Hono<AppEnv>();
    app.onError(errorHandler);
    app.route('/api/v1/documents', createDocumentsRoutes());

    const resUnauth = await app.request('/api/v1/documents');
    expect(resUnauth.status).toBe(401);

    const resUnauthPost = await app.request('/api/v1/documents', { method: 'POST' });
    expect(resUnauthPost.status).toBe(401);

    expect(userHasPermission(getPermissionsForRole('ADMIN'), 'documents:write')).toBe(true);
    expect(userHasPermission(getPermissionsForRole('FINANCE'), 'documents:write')).toBe(true);
    expect(userHasPermission(getPermissionsForRole('CRM_MANAGER'), 'documents:write')).toBe(true);
    expect(userHasPermission(getPermissionsForRole('VIEWER'), 'documents:read')).toBe(true);
    expect(userHasPermission(getPermissionsForRole('VIEWER'), 'documents:write')).toBe(false);
    expect(userHasPermission(getPermissionsForRole('CMS_EDITOR'), 'documents:read')).toBe(false);
    expect(userHasPermission(getPermissionsForRole('CMS_EDITOR'), 'documents:write')).toBe(false);
  });
});
