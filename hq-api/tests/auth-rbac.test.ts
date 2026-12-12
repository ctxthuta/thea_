import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createApp } from '../src/app';
import { getWorkspaceDb, setStaticDemoInMemoryEnabled } from '../src/infrastructure/db/mongo';
import { runSeed } from '../src/infrastructure/db/seed';
import { resetStaticDemoDbForTests } from '../src/infrastructure/db/staticDemo';
import { startTestDb, type TestDbHandle } from './testDb';

const app = createApp();

async function req(
  path: string,
  options: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> } = {}
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options.headers ?? {}),
  };
  return await app.fetch(
    new Request(`http://localhost:4000${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  );
}

describe('Auth, Static Super Admin & RBAC Integration', () => {
  let dbHandle: TestDbHandle;
  let superAdminToken = '';

  beforeAll(async () => {
    dbHandle = await startTestDb('thea_hq_test_auth');
  }, 60000);

  afterAll(async () => {
    await dbHandle.stop();
  }, 30000);

  test('Health endpoint reports connected DB', async () => {
    const res = await req('/api/v1/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; db: string };
    expect(body.status).toBe('ok');
    expect(body.db).toBe('connected');
  });

  test('Static Super Admin signs in via constant-time env check and receives wildcard permissions', async () => {
    const badRes = await req('/api/v1/auth/login', {
      method: 'POST',
      body: { email: process.env.SUPER_ADMIN_EMAIL, password: 'WrongPassword123!' },
    });
    expect(badRes.status).toBe(401);
    expect(badRes.headers.get('content-type')).toContain('application/problem+json');

    const res = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: process.env.SUPER_ADMIN_EMAIL,
        password: process.env.SUPER_ADMIN_PASSWORD,
      },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toContain('thea_hq_session=');

    const data = (await res.json()) as {
      token: string;
      user: { role: string; isStaticSuperAdmin: boolean; permissions: string[] };
    };
    expect(data.user.role).toBe('SUPER_ADMIN');
    expect(data.user.isStaticSuperAdmin).toBe(true);
    expect(data.user.permissions).toContain('*');
    superAdminToken = data.token;

    const meRes = await req('/api/v1/auth/me', { token: superAdminToken });
    expect(meRes.status).toBe(200);
    const meData = (await meRes.json()) as { user: { role: string; isStaticSuperAdmin: boolean } };
    expect(meData.user.role).toBe('SUPER_ADMIN');
    expect(meData.user.isStaticSuperAdmin).toBe(true);
  });

  test('Argon2id DB users enforce RBAC matrix and disabled user lockout', async () => {
    const createRes = await req('/api/v1/admin/users', {
      method: 'POST',
      token: superAdminToken,
      body: {
        email: 'finance.test@theasolutions.co',
        name: 'Finance Officer',
        password: 'FinanceStrongPassword#2026',
        role: 'FINANCE',
      },
    });
    expect(createRes.status).toBe(201);
    const createdUser = (await createRes.json()) as { id: string; version: number };

    const loginRes = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: 'finance.test@theasolutions.co',
        password: 'FinanceStrongPassword#2026',
      },
    });
    expect(loginRes.status).toBe(200);
    const { token: financeToken } = (await loginRes.json()) as { token: string };

    // FINANCE can read accounting COA
    const coaRes = await req('/api/v1/accounting/coa', { token: financeToken });
    expect(coaRes.status).toBe(200);

    // FINANCE cannot access CMS or Admin Users
    expect((await req('/api/v1/cms/sections', { token: financeToken })).status).toBe(403);
    expect((await req('/api/v1/admin/users', { token: financeToken })).status).toBe(403);

    // Disable FINANCE user as Super Admin
    const disableRes = await req(`/api/v1/admin/users/${createdUser.id}`, {
      method: 'PATCH',
      token: superAdminToken,
      body: { status: 'DISABLED', version: createdUser.version },
    });
    expect(disableRes.status).toBe(200);

    // Existing JWT is immediately rejected (403)
    expect((await req('/api/v1/accounting/coa', { token: financeToken })).status).toBe(403);

    // Wrong password on disabled user returns 401 (prevents disabled-account enumeration)
    const disabledWrongPw = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: 'finance.test@theasolutions.co',
        password: 'WrongPassword#2026',
      },
    });
    expect(disabledWrongPw.status).toBe(401);

    // Correct password on disabled user returns 403
    const reLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: 'finance.test@theasolutions.co',
        password: 'FinanceStrongPassword#2026',
      },
    });
    expect(reLogin.status).toBe(403);

    // Non-existent email returns 401 and invalid x-request-id is sanitized
    const missingUser = await req('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'x-request-id': 'bad<script>header value!' },
      body: {
        email: 'nobody.here@theasolutions.co',
        password: 'SomePassword#2026',
      },
    });
    expect(missingUser.status).toBe(401);
    const echoedReqId = missingUser.headers.get('x-request-id') ?? '';
    expect(echoedReqId).toMatch(/^[A-Za-z0-9._-]{1,64}$/);
    expect(echoedReqId).not.toContain('<script>');

    // Logout clears cookie
    const logoutRes = await req('/api/v1/auth/logout', { method: 'POST', token: superAdminToken });
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('set-cookie')).toContain('Max-Age=0');
  }, 15000);

  test('RBAC scopes /overview and /associates sensitive fields for CMS_EDITOR', async () => {
    const createCmsUser = await req('/api/v1/admin/users', {
      method: 'POST',
      token: superAdminToken,
      body: {
        email: 'cms.editor@theasolutions.co',
        name: 'CMS Editor',
        password: 'CmsStrongPassword#2026',
        role: 'CMS_EDITOR',
      },
    });
    expect(createCmsUser.status).toBe(201);

    const cmsLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: 'cms.editor@theasolutions.co',
        password: 'CmsStrongPassword#2026',
      },
    });
    expect(cmsLogin.status).toBe(200);
    const { token: cmsToken } = (await cmsLogin.json()) as { token: string };

    // Create associate with compensation & internal notes as Super Admin
    const assocRes = await req('/api/v1/associates', {
      method: 'POST',
      token: superAdminToken,
      body: {
        slug: 'rbac-scoped-contractor',
        associateType: 'contractor',
        name: 'Scoped Contractor',
        title: 'Engineer',
        department: 'Engineering',
        bio: 'Scoped bio',
        cardExpirationDate: '2028-12-31',
        compensation: {
          rateType: 'MONTHLY_RETAINER',
          rateAmount: '50000.00',
          currency: 'THB',
          payoutMethod: 'KBank',
          ndaSigned: true,
          msaSigned: true,
        },
        internalNotes: 'Top secret rate note',
      },
    });
    expect(assocRes.status).toBe(201);
    const assoc = (await assocRes.json()) as { id: string; compensation?: unknown; internalNotes?: string };
    expect(assoc.compensation).toBeDefined();
    expect(assoc.internalNotes).toBe('Top secret rate note');

    // CMS_EDITOR cannot see compensation or internalNotes on list or detail
    const cmsListRes = await req('/api/v1/associates', { token: cmsToken });
    expect(cmsListRes.status).toBe(200);
    const cmsList = (await cmsListRes.json()) as {
      items: Array<{ id: string; compensation?: unknown; internalNotes?: string }>;
    };
    const found = cmsList.items.find((i) => i.id === assoc.id);
    expect(found).toBeDefined();
    expect(found?.compensation).toBeUndefined();
    expect(found?.internalNotes).toBeUndefined();

    const cmsDetailRes = await req(`/api/v1/associates/${assoc.id}`, { token: cmsToken });
    expect(cmsDetailRes.status).toBe(200);
    const cmsDetail = (await cmsDetailRes.json()) as { compensation?: unknown; internalNotes?: string };
    expect(cmsDetail.compensation).toBeUndefined();
    expect(cmsDetail.internalNotes).toBeUndefined();

    // CMS_EDITOR calling /overview receives redacted financial and CRM fields
    const cmsOverviewRes = await req('/api/v1/overview', { token: cmsToken });
    expect(cmsOverviewRes.status).toBe(200);
    const cmsOverview = (await cmsOverviewRes.json()) as {
      kpis: Record<string, unknown>;
      moneyInVsOut: unknown[];
      moneyUsages: unknown[];
      budgetVsActual: unknown[];
      recentLeads: unknown[];
    };
    expect(cmsOverview.kpis.cashBalance).toBeUndefined();
    expect(cmsOverview.kpis.totalIncome).toBeUndefined();
    expect(cmsOverview.kpis.totalExpenses).toBeUndefined();
    expect(cmsOverview.kpis.openDealsPipelineValue).toBeUndefined();
    expect(cmsOverview.kpis.openLeadsCount).toBeUndefined();
    expect(cmsOverview.moneyInVsOut).toEqual([]);
    expect(cmsOverview.moneyUsages).toEqual([]);
    expect(cmsOverview.budgetVsActual).toEqual([]);
    expect(cmsOverview.recentLeads).toEqual([]);
  }, 15000);

  test('Micro-level per-user RBAC overrides grant and deny sub-module capabilities accurately', async () => {
    const catalogRes = await req('/api/v1/admin/rbac/catalog', { token: superAdminToken });
    expect(catalogRes.status).toBe(200);
    const catalog = (await catalogRes.json()) as {
      modules: Array<{ module: string; permissions: Array<{ key: string }> }>;
      roleDefaults: Record<string, string[]>;
    };
    expect(catalog.modules.length).toBeGreaterThanOrEqual(8);
    expect(catalog.roleDefaults.FINANCE).toContain('accounting:journals:post');

    // Create a junior accountant: FINANCE base role, denied posting/FX/salary, granted ticket replies
    const createJunior = await req('/api/v1/admin/users', {
      method: 'POST',
      token: superAdminToken,
      body: {
        email: 'junior.fin@theasolutions.co',
        name: 'Junior Accountant',
        password: 'JuniorStrongPassword#2026',
        role: 'FINANCE',
        permissionOverrides: {
          grants: ['tickets:reply'],
          denies: ['accounting:journals:post', 'associates:compensation:read'],
        },
      },
    });
    expect(createJunior.status).toBe(201);
    const juniorUser = (await createJunior.json()) as {
      id: string;
      version: number;
      permissions: string[];
      permissionOverrides: { grants: string[]; denies: string[] };
    };
    expect(juniorUser.permissions).toContain('accounting:journals:draft');
    expect(juniorUser.permissions).toContain('tickets:reply');
    expect(juniorUser.permissions).not.toContain('accounting:journals:post');
    expect(juniorUser.permissions).not.toContain('associates:compensation:read');

    const juniorLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: 'junior.fin@theasolutions.co',
        password: 'JuniorStrongPassword#2026',
      },
    });
    expect(juniorLogin.status).toBe(200);
    const { token: juniorToken } = (await juniorLogin.json()) as { token: string };

    // Allowed to create DRAFT journal, blocked from posting immediately or posting draft
    const draftRes = await req('/api/v1/accounting/journals', {
      method: 'POST',
      token: juniorToken,
      body: {
        entryType: 'EXPENSE',
        entryDate: '2026-12-01',
        currency: 'THB',
        description: 'Junior draft test',
        lines: [
          { accountCode: '6050', debitOrig: '500.00', creditOrig: '0.00' },
          { accountCode: '1030', debitOrig: '0.00', creditOrig: '500.00' },
        ],
        postImmediately: false,
      },
    });
    expect(draftRes.status).toBe(201);
    const createdDraft = (await draftRes.json()) as { id: string; version: number };

    const deniedPost = await req(`/api/v1/accounting/journals/${createdDraft.id}/post`, {
      method: 'POST',
      token: juniorToken,
      body: { version: createdDraft.version },
    });
    expect(deniedPost.status).toBe(403);

    // Denied associates:compensation:read overrides FINANCE default so compensation is stripped
    const assocList = await req('/api/v1/associates', { token: juniorToken });
    expect(assocList.status).toBe(200);
    const assocBody = (await assocList.json()) as { items: Array<{ compensation?: unknown }> };
    expect(assocBody.items.every((a) => a.compensation === undefined)).toBe(true);

    // Admin removes the deny on accounting:journals:post -> user can now post cleanly
    const patchUser = await req(`/api/v1/admin/users/${juniorUser.id}`, {
      method: 'PATCH',
      token: superAdminToken,
      body: {
        permissionOverrides: {
          grants: ['tickets:reply'],
          denies: ['associates:compensation:read'],
        },
        version: juniorUser.version,
      },
    });
    expect(patchUser.status).toBe(200);

    const allowedPost = await req(`/api/v1/accounting/journals/${createdDraft.id}/post`, {
      method: 'POST',
      token: juniorToken,
      body: { version: createdDraft.version },
    });
    expect(allowedPost.status).toBe(200);
  }, 15000);

  test('Dual-workspace isolation: Static Super Admin gets enriched demo DB while clean owner starts with published CMS only', async () => {
    await runSeed();

    // Verify Static Super Admin logs into enriched demo workspace
    const demoLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: process.env.SUPER_ADMIN_EMAIL ?? 'admin@theasolutions.co',
        password: process.env.SUPER_ADMIN_PASSWORD ?? 'TheaHQDevAdmin2026',
      },
    });
    expect(demoLogin.status).toBe(200);
    const demoAuth = (await demoLogin.json()) as {
      token: string;
      user: { workspace: string; isStaticSuperAdmin: boolean };
    };
    expect(demoAuth.user.workspace).toBe('demo');
    expect(demoAuth.user.isStaticSuperAdmin).toBe(true);

    const [demoJournals, demoTickets, demoProjects, demoAccounts, demoAssociates, demoUsers] =
      await Promise.all([
        req('/api/v1/accounting/journals?limit=50', { token: demoAuth.token }),
        req('/api/v1/tickets?limit=50', { token: demoAuth.token }),
        req('/api/v1/projects?limit=50', { token: demoAuth.token }),
        req('/api/v1/crm/accounts?limit=50', { token: demoAuth.token }),
        req('/api/v1/associates?limit=50', { token: demoAuth.token }),
        req('/api/v1/admin/users?limit=50', { token: demoAuth.token }),
      ]);
    expect(((await demoJournals.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(10);
    expect(((await demoTickets.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(15);
    expect(((await demoProjects.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(6);
    expect(((await demoAccounts.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(7);
    expect(((await demoAssociates.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(10);
    expect(((await demoUsers.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(5);

    // Demo Super Admin cannot create the reserved clean owner inside demo DB
    const conflictCleanEmail = await req('/api/v1/admin/users', {
      method: 'POST',
      token: demoAuth.token,
      body: {
        email: process.env.CLEAN_OWNER_EMAIL ?? 'clean-owner@example.test',
        name: 'Duplicate Owner',
        password: 'AnotherPassword123!',
        role: 'ADMIN',
      },
    });
    expect(conflictCleanEmail.status).toBe(409);

    // Clean owner logs into isolated empty workspace
    const cleanLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: process.env.CLEAN_OWNER_EMAIL ?? 'clean-owner@example.test',
        password: process.env.CLEAN_OWNER_PASSWORD ?? 'CleanOwnerTestPassword#2026',
      },
    });
    expect(cleanLogin.status).toBe(200);
    const cleanAuth = (await cleanLogin.json()) as {
      token: string;
      user: { workspace: string; role: string; isStaticSuperAdmin: boolean };
    };
    expect(cleanAuth.user.workspace).toBe('clean');
    expect(cleanAuth.user.role).toBe('ADMIN');
    expect(cleanAuth.user.isStaticSuperAdmin).toBe(false);

    // Confirm /auth/me preserves workspace claim
    const meRes = await req('/api/v1/auth/me', { token: cleanAuth.token });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { user: { workspace: string } };
    expect(meBody.user.workspace).toBe('clean');

    // Operational collections in clean workspace have zero mock records while foundational setup exists
    const [
      cJournals,
      cFx,
      cBudgets,
      cAssociates,
      cAccounts,
      cDeals,
      cLeads,
      cProjects,
      cTickets,
      cCms,
      cCoa,
      cSettings,
    ] = await Promise.all([
      req('/api/v1/accounting/journals', { token: cleanAuth.token }),
      req('/api/v1/accounting/fx-rates', { token: cleanAuth.token }),
      req('/api/v1/accounting/budgets', { token: cleanAuth.token }),
      req('/api/v1/associates', { token: cleanAuth.token }),
      req('/api/v1/crm/accounts', { token: cleanAuth.token }),
      req('/api/v1/crm/deals', { token: cleanAuth.token }),
      req('/api/v1/crm/leads', { token: cleanAuth.token }),
      req('/api/v1/projects', { token: cleanAuth.token }),
      req('/api/v1/tickets', { token: cleanAuth.token }),
      req('/api/v1/cms/sections/hero', { token: cleanAuth.token }),
      req('/api/v1/accounting/coa', { token: cleanAuth.token }),
      req('/api/v1/admin/settings', { token: cleanAuth.token }),
    ]);

    expect(((await cJournals.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cFx.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cBudgets.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cAssociates.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cAccounts.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cDeals.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cLeads.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cProjects.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(((await cTickets.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect(cCms.status).toBe(200);
    const cleanHero = (await cCms.json()) as {
      status: string;
      publishedVersion: number;
      hasUnpublishedChanges: boolean;
    };
    expect(cleanHero.status).toBe('published');
    expect(cleanHero.publishedVersion).toBe(1);
    expect(cleanHero.hasUnpublishedChanges).toBe(false);

    const cCmsList = await req('/api/v1/cms/sections', { token: cleanAuth.token });
    expect(cCmsList.status).toBe(200);
    expect(
      ((await cCmsList.json()) as { items: Array<{ status: string }> }).items.every(
        (s) => s.status === 'published'
      )
    ).toBe(true);
    expect(((await cCoa.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(25);
    expect(((await cSettings.json()) as { baseCurrency: string }).baseCurrency).toBe('THB');

    // Records created inside clean workspace stay invisible to demo workspace
    const createCleanAcct = await req('/api/v1/crm/accounts', {
      method: 'POST',
      token: cleanAuth.token,
      body: {
        name: 'Clean Production Client',
        industry: 'Software',
        country: 'TH',
        status: 'ACTIVE_CLIENT',
        portalSlug: 'clean-prod-client',
        portalAccessCode: 'CP-9999',
      },
    });
    expect(createCleanAcct.status).toBe(201);

    const demoSearch = await req('/api/v1/crm/accounts?limit=50', {
      token: demoAuth.token,
    });
    const demoAcctsBody = (await demoSearch.json()) as { items: Array<{ name: string }> };
    expect(demoAcctsBody.items.some((a) => a.name === 'Clean Production Client')).toBe(false);

    const cleanAccts = await req('/api/v1/crm/accounts?limit=50', {
      token: cleanAuth.token,
    });
    const cleanAcctsBody = (await cleanAccts.json()) as { items: Array<{ name: string }> };
    expect(cleanAcctsBody.items.some((a) => a.name === 'Clean Production Client')).toBe(true);

    const clientLogin = await req('/api/v1/client-portal/login', {
      method: 'POST',
      body: {
        portalSlug: 'clean-prod-client',
        accessCode: 'CP-9999',
      },
    });
    expect(clientLogin.status).toBe(200);
    const clientBody = (await clientLogin.json()) as { client: { workspace: string } };
    expect(clientBody.client.workspace).toBe('clean');
  }, 20000);

  test('Static in-memory demo mode serves showcase data without storing mock records in MongoDB', async () => {
    setStaticDemoInMemoryEnabled(true);
    resetStaticDemoDbForTests();

    const realDb = getWorkspaceDb('clean');
    await realDb.collection('users').deleteMany({
      email: { $ne: process.env.CLEAN_OWNER_EMAIL ?? 'clean-owner@example.test' },
    });
    await realDb.collection('journal_entries').deleteMany({});
    await realDb.collection('associates').deleteMany({});
    await realDb.collection('projects').deleteMany({});
    await realDb.collection('tickets').deleteMany({});

    try {
      const staticLogin = await req('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: process.env.SUPER_ADMIN_EMAIL ?? 'admin@theasolutions.co',
          password: process.env.SUPER_ADMIN_PASSWORD ?? 'TheaHQDevAdmin2026',
        },
      });
      expect(staticLogin.status).toBe(200);
      const { token: staticToken } = (await staticLogin.json()) as { token: string };

      const [overviewRes, pnlRes, budgetsRes, projectsRes, ticketsRes, associatesRes] =
        await Promise.all([
          req('/api/v1/overview?displayCurrency=MMK', { token: staticToken }),
          req('/api/v1/accounting/reports/pnl?displayCurrency=MMK', { token: staticToken }),
          req('/api/v1/accounting/reports/budget-vs-actual?periodType=MONTHLY&displayCurrency=THB', {
            token: staticToken,
          }),
          req('/api/v1/projects?limit=50', { token: staticToken }),
          req('/api/v1/tickets?limit=50', { token: staticToken }),
          req('/api/v1/associates?limit=50', { token: staticToken }),
        ]);

      expect(overviewRes.status).toBe(200);
      expect(pnlRes.status).toBe(200);
      expect(budgetsRes.status).toBe(200);
      expect(((await projectsRes.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(6);
      expect(((await ticketsRes.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(15);
      expect(((await associatesRes.json()) as { items: unknown[] }).items.length).toBeGreaterThanOrEqual(10);

      // Pyae Sone (Solutions Dept Head) logs into static mockdata with CRM, Projects, Tickets & Finance read access
      const pyaeSoneLogin = await req('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: 'pyaesone@theasolutions.co',
          password: process.env.PYAESONE_DEMO_PASSWORD ?? 'Thea@2026',
        },
      });
      expect(pyaeSoneLogin.status).toBe(200);
      const pyaeAuth = (await pyaeSoneLogin.json()) as {
        token: string;
        user: { role: string; workspace: string; permissions: string[] };
      };
      expect(pyaeAuth.user.role).toBe('CRM_MANAGER');
      expect(pyaeAuth.user.workspace).toBe('demo');
      expect(pyaeAuth.user.permissions).toContain('accounting:read');
      expect(pyaeAuth.user.permissions).toContain('accounting:reports:read');
      const tktBeforeResetRes = await req('/api/v1/tickets?limit=10', { token: pyaeAuth.token });
      expect(tktBeforeResetRes.status).toBe(200);
      const tktBeforeBody = (await tktBeforeResetRes.json()) as { items: Array<{ id: string }> };
      const sampleTicketId = tktBeforeBody.items[0]!.id;
      expect((await req('/api/v1/projects?limit=10', { token: pyaeAuth.token })).status).toBe(200);
      const pyaeOverviewRes = await req('/api/v1/overview?displayCurrency=THB', { token: pyaeAuth.token });
      expect(pyaeOverviewRes.status).toBe(200);
      const pyaeOverviewBody = (await pyaeOverviewRes.json()) as { kpis?: { cashBalance?: string } };
      expect(pyaeOverviewBody.kpis?.cashBalance).toBeDefined();
      expect((await req('/api/v1/accounting/journals', { token: pyaeAuth.token })).status).toBe(200);
      expect((await req('/api/v1/accounting/reports/pnl?displayCurrency=THB', { token: pyaeAuth.token })).status).toBe(200);
      expect((await req('/api/v1/accounting/reports/balance-sheet?displayCurrency=THB', { token: pyaeAuth.token })).status).toBe(200);
      expect(
        (
          await req('/api/v1/accounting/journals', {
            method: 'POST',
            token: pyaeAuth.token,
            body: {},
          })
        ).status
      ).toBe(403);

      // Simulate serverless cold-start in another region: existing token and entity IDs stay valid
      resetStaticDemoDbForTests();
      expect((await req('/api/v1/auth/me', { token: pyaeAuth.token })).status).toBe(200);
      expect((await req('/api/v1/crm/leads?limit=5', { token: pyaeAuth.token })).status).toBe(200);
      expect((await req('/api/v1/accounting/journals', { token: pyaeAuth.token })).status).toBe(200);
      expect((await req(`/api/v1/tickets/${sampleTicketId}`, { token: pyaeAuth.token })).status).toBe(200);

      // Confirm real MongoDB holds zero mock documents
      expect(await realDb.collection('journal_entries').countDocuments({})).toBe(0);
      expect(await realDb.collection('associates').countDocuments({})).toBe(0);
      expect(await realDb.collection('projects').countDocuments({})).toBe(0);
      expect(await realDb.collection('tickets').countDocuments({})).toBe(0);
    } finally {
      setStaticDemoInMemoryEnabled(false);
      resetStaticDemoDbForTests();
    }
  }, 20000);
});
