import type { Db, ObjectId } from 'mongodb';
import { getEnv } from '../../config/env';
import { closeMongo, connectMongo, deterministicObjectId, isStaticDemoInMemoryEnabled } from './mongo';
import { ensureCleanWorkspaceSetup, ensurePublishedWebsiteCms, runMigrations } from './migrations';
import { Collections } from './collections';
import type { DbUserRole, MicroPermission } from '../../domain/auth/rbac';
import { fxMicroToDecimal128, parseFxMicro } from '../../domain/accounting/money';
import { createJournalEntry } from '../../application/accounting/journalService';
import { upsertBudget } from '../../application/accounting/budgetService';
import { hashPassword } from '../security/password';
import { DEFAULT_GOOGLE_DRIVE_SYNC } from '../../application/crm/sheetSyncService';
import { getSeedAssociates } from './seedData';
import { seedMyanmarCrmProjectsTickets } from './seedMyanmarOperations';

const SYSTEM_ACTOR = {
  actorId: 'seed-script',
  actorEmail: 'system@theasolutions.co',
  actorRole: 'SYSTEM' as const,
  isStaticSuperAdmin: false,
  requestId: 'seed',
  ipAddress: '127.0.0.1',
  userAgent: 'bun-seed',
};

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function getPreviousMonthKey(refDate: Date): string {
  const d = new Date(Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}

function getCurrentQuarterKey(refDate: Date): string {
  const q = Math.floor(refDate.getUTCMonth() / 3) + 1;
  return `${refDate.getUTCFullYear()}-Q${q}`;
}

export async function seedDatabaseContent(db: Db): Promise<void> {
  await runMigrations(db);
  const env = getEnv();

  const now = new Date();

  // Keep clean workspace owner exclusively isolated from the demo database
  if (env.cleanOwnerEmailNormalized) {
    await Collections.users().deleteOne({ email: env.cleanOwnerEmailNormalized });
  }

  // Ensure realistic demo internal staff accounts exist for RBAC & audit trail showcase
  const seedDemoUsers: Array<{
    email: string;
    name: string;
    role: DbUserRole;
    grants: MicroPermission[];
    denies: MicroPermission[];
    password?: string;
  }> = [
    {
      email: 'pyaesone@theasolutions.co',
      name: 'Pyae Sone (Solutions Dept Head)',
      role: 'CRM_MANAGER',
      grants: ['accounting:read', 'accounting:reports:read'],
      denies: [],
      password: process.env.PYAESONE_DEMO_PASSWORD ?? 'Thea@2026',
    },
    {
      email: 'finance@theasolutions.co',
      name: 'Chue Yamin Lwin (Finance)',
      role: 'FINANCE',
      grants: ['associates:compensation:read'],
      denies: [],
    },
    {
      email: 'cms@theasolutions.co',
      name: 'May Myat Noe Win (CMS)',
      role: 'CMS_EDITOR',
      grants: [],
      denies: [],
    },
    {
      email: 'crm@theasolutions.co',
      name: 'Thiri Chan Nyein (CRM)',
      role: 'CRM_MANAGER',
      grants: ['projects:write', 'tickets:write'],
      denies: [],
    },
    {
      email: 'viewer@theasolutions.co',
      name: 'Executive Observer',
      role: 'VIEWER',
      grants: ['overview:read'],
      denies: [],
    },
  ];
  const existingStaff = await Collections.users()
    .find(
      { email: { $in: seedDemoUsers.map((u) => u.email) } },
      { projection: { email: 1 } }
    )
    .toArray();
  const existingStaffEmails = new Set(existingStaff.map((u) => u.email));
  const missingStaff = seedDemoUsers.filter((u) => !existingStaffEmails.has(u.email));
  if (missingStaff.length > 0) {
    const hashByPassword = new Map<string, string>();
    for (const u of missingStaff) {
      const rawPwd = u.password ?? 'TheaStaff2026!';
      let hashed = hashByPassword.get(rawPwd);
      if (!hashed) {
        hashed = await hashPassword(rawPwd);
        hashByPassword.set(rawPwd, hashed);
      }
      await Collections.users().updateOne(
        { email: u.email },
        {
          $setOnInsert: {
            _id: deterministicObjectId(`seed-user:${u.email}`),
            email: u.email,
            name: u.name,
            passwordHash: hashed,
            role: u.role,
            permissionOverrides: { grants: u.grants, denies: u.denies },
            status: 'ACTIVE',
            version: 1,
            lastLoginAt: null,
            createdBy: 'seed-script',
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
    }
  }

  // Ensure existing seeded pyaesone account in persisted DBs also has read-only financial visibility
  const existingPyaeSone = await Collections.users().findOne({ email: 'pyaesone@theasolutions.co' });
  if (existingPyaeSone) {
    const currentGrants = existingPyaeSone.permissionOverrides?.grants ?? [];
    const requiredGrants: MicroPermission[] = ['accounting:read', 'accounting:reports:read'];
    const mergedGrants = Array.from(new Set([...currentGrants, ...requiredGrants]));
    if (mergedGrants.length !== currentGrants.length) {
      await Collections.users().updateOne(
        { _id: existingPyaeSone._id },
        {
          $set: {
            'permissionOverrides.grants': mergedGrants,
            updatedAt: now,
          },
        }
      );
    }
  }

  // Ensure default Google Drive / Sales Sheets CRM sync configuration is populated
  await Collections.systemSettings().updateOne(
    { _id: 'global', googleDriveSync: { $exists: false } },
    {
      $set: {
        googleDriveSync: DEFAULT_GOOGLE_DRIVE_SYNC,
        updatedAt: now,
      },
    }
  );

  // 1. Seed 60 daily THB -> MMK rates + historical 4-month & start-of-year anchors (132.50 - 136.00 MMK)
  const fxCol = Collections.exchangeRates();
  const currentYear = now.toISOString().slice(0, 4);
  const fxSeedEntries: Array<{ date: string; rate: string; notes: string }> = [
    { date: `${currentYear}-01-01`, rate: '132.500000', notes: 'Opening annual reference rate' },
    { date: isoDateDaysAgo(120), rate: '132.850000', notes: 'Historical monthly desk reference' },
    { date: isoDateDaysAgo(105), rate: '133.200000', notes: 'Historical bi-weekly desk reference' },
    { date: isoDateDaysAgo(90), rate: '133.600000', notes: 'Historical monthly desk reference' },
    { date: isoDateDaysAgo(75), rate: '134.100000', notes: 'Historical bi-weekly desk reference' },
  ];

  for (let d = 60; d >= 0; d--) {
    const wave = Math.sin((60 - d) / 6) * 1.15;
    const trend = ((60 - d) / 60) * 1.4;
    const rateNum = Math.min(136.0, Math.max(132.5, 133.6 + trend + wave));
    fxSeedEntries.push({
      date: isoDateDaysAgo(d),
      rate: d === 0 ? '135.000000' : rateNum.toFixed(6),
      notes: 'Daily market desk reference (THB to MMK)',
    });
  }

  for (const fx of fxSeedEntries) {
    await fxCol.updateOne(
      { date: fx.date, fromCurrency: 'THB', toCurrency: 'MMK' },
      {
        $setOnInsert: {
          _id: deterministicObjectId(`seed-fx:THB:MMK:${fx.date}`),
          date: fx.date,
          fromCurrency: 'THB',
          toCurrency: 'MMK',
          rate: fxMicroToDecimal128(parseFxMicro(fx.rate)),
          source: 'Market Reference / Bank Desk',
          notes: fx.notes,
          createdBy: 'seed-script',
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  }

  // 2. Remove Dr. Ohnmar Than, convert any legacy non-contractor/freelancer types, and seed diverse associates
  const assocCol = Collections.associates();
  await assocCol.deleteMany({
    $or: [{ slug: 'dr-ohnmar-than' }, { employeeId: 'THEA-XWUE' }],
  });
  await assocCol.updateMany(
    { associateType: { $nin: ['contractor', 'freelancer'] as unknown as never[] } },
    { $set: { associateType: 'contractor', updatedAt: now } }
  );
  await assocCol.updateOne(
    { employeeId: 'THEA-MKKO', 'compensation.rateType': 'ADVISORY' as unknown as never },
    {
      $set: {
        associateType: 'contractor',
        title: 'Senior Cloud Infrastructure & Security Engineer',
        'compensation.rateType': 'MONTHLY_RETAINER',
        updatedAt: now,
      },
    }
  );

  const seedAssociates = getSeedAssociates();
  for (const assoc of seedAssociates) {
    await assocCol.updateOne(
      { employeeId: assoc.employeeId },
      {
        $setOnInsert: {
          _id: deterministicObjectId(`seed-associate:${assoc.employeeId!}`),
          slug: assoc.slug,
          employeeId: assoc.employeeId!,
          associateType: assoc.associateType,
          name: assoc.name,
          title: assoc.title,
          department: assoc.department,
          status: assoc.status ?? 'ACTIVE',
          profileImage: assoc.profileImage ?? '',
          bio: assoc.bio,
          cardExpirationDate: assoc.cardExpirationDate,
          revokedAt: null,
          revocationReason: null,
          isPublicCardEnabled: assoc.isPublicCardEnabled ?? true,
          contact: assoc.contact ?? { email: '' },
          socialLinks: assoc.socialLinks ?? {},
          skills: assoc.skills ?? [],
          education: assoc.education ?? [],
          experience: assoc.experience ?? [],
          certifications: assoc.certifications ?? [],
          projects: assoc.projects ?? [],
          publications: assoc.publications ?? [],
          compensation: assoc.compensation,
          internalNotes: assoc.internalNotes ?? '',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  }

  // 3. Seed all 8 published CMS documents & v1 revisions
  await ensurePublishedWebsiteCms(db);

  // 4. Seed realistic Myanmar CRM Accounts, Contacts, Deals, Leads, Projects & Tickets
  await seedMyanmarCrmProjectsTickets();

  // 5. Seed current-month, previous-month, and quarterly budgets idempotently across Revenue, COGS, and OpEx accounts
  const periodKey = now.toISOString().slice(0, 7);
  const prevPeriodKey = getPreviousMonthKey(now);
  const quarterKey = getCurrentQuarterKey(now);
  const defaultBudgets: Array<{
    periodType: 'MONTHLY' | 'QUARTERLY';
    periodKey: string;
    accountCode: string;
    currency: 'MMK' | 'THB';
    targetAmount: string;
    notes: string;
    budgetName: string;
    dimensionDepartment: string;
    dimensionCostCenter: string;
    dimensionProject: string;
    ownerName: string;
    allocationMethod: 'FIXED' | 'EQUAL_SPLIT' | 'PRIOR_ACTUAL' | 'MILESTONE' | 'USAGE_CAP';
  }> = [
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '4010',
      currency: 'MMK',
      targetAmount: '35000000.00',
      notes: 'Custom software milestone revenue target (Shwe Taung, Yoma Fresh, Siam MedTech)',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'Engineering & Delivery',
      dimensionCostCenter: 'CC-GLOBAL',
      dimensionProject: 'Shwe Taung / Yoma Fresh',
      ownerName: 'Thiri Chan Nyein',
      allocationMethod: 'MILESTONE',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '4020',
      currency: 'MMK',
      targetAmount: '14000000.00',
      notes: 'AI & automation retainers target (Siam MedTech AI, Ayeyarwady Agro OCR)',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'AI & Automation',
      dimensionCostCenter: 'CC-BKK',
      dimensionProject: 'Ayeyarwady Agro OCR',
      ownerName: 'Su Myat Noe',
      allocationMethod: 'FIXED',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '5010',
      currency: 'THB',
      targetAmount: '145000.00',
      notes: 'Engineering contractor sprint allocation',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'Engineering & Delivery',
      dimensionCostCenter: 'CC-GLOBAL',
      dimensionProject: 'Cross-Pod Delivery',
      ownerName: 'Kyaw Zin Htet',
      allocationMethod: 'EQUAL_SPLIT',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '5020',
      currency: 'MMK',
      targetAmount: '2500000.00',
      notes: 'Product design & UX freelancer allocation',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'Product & UI/UX',
      dimensionCostCenter: 'CC-YGN',
      dimensionProject: 'Design System & Portals',
      ownerName: 'May Myat Noe Win',
      allocationMethod: 'EQUAL_SPLIT',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '5030',
      currency: 'THB',
      targetAmount: '22000.00',
      notes: 'Client LLM API tokens & project cloud environments',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'Cloud & Security',
      dimensionCostCenter: 'CC-SG',
      dimensionProject: 'Client Production Workloads',
      ownerName: 'Min Khant Ko',
      allocationMethod: 'USAGE_CAP',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '6010',
      currency: 'THB',
      targetAmount: '16000.00',
      notes: 'SaaS, GitLab, Figma, AI coding tooling',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'Engineering & Delivery',
      dimensionCostCenter: 'CC-GLOBAL',
      dimensionProject: 'Internal Platform Ops',
      ownerName: 'Farah Aisyah Rahman',
      allocationMethod: 'FIXED',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '6020',
      currency: 'THB',
      targetAmount: '12000.00',
      notes: 'Internal GCP, MongoDB Atlas, domains & SSL',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'Cloud & Security',
      dimensionCostCenter: 'CC-SG',
      dimensionProject: 'HQ Core Infrastructure',
      ownerName: 'Wei Lin Tan',
      allocationMethod: 'USAGE_CAP',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '6030',
      currency: 'MMK',
      targetAmount: '2000000.00',
      notes: 'Yangon B2B events & LinkedIn lead generation',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'Growth & Sales',
      dimensionCostCenter: 'CC-YGN',
      dimensionProject: 'APAC Pipeline',
      ownerName: 'Thiri Chan Nyein',
      allocationMethod: 'FIXED',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '6040',
      currency: 'MMK',
      targetAmount: '1200000.00',
      notes: 'Myanmar corporate tax & legal advisory',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'General & Admin',
      dimensionCostCenter: 'CC-YGN',
      dimensionProject: 'Statutory Compliance',
      ownerName: 'Chue Yamin Lwin',
      allocationMethod: 'PRIOR_ACTUAL',
    },
    {
      periodType: 'MONTHLY',
      periodKey,
      accountCode: '6050',
      currency: 'MMK',
      targetAmount: '1800000.00',
      notes: 'Yangon/Mandalay remote work & fiber stipends',
      budgetName: 'FY2026-MASTER',
      dimensionDepartment: 'General & Admin',
      dimensionCostCenter: 'CC-YGN',
      dimensionProject: 'Remote Stipends',
      ownerName: 'Chue Yamin Lwin',
      allocationMethod: 'EQUAL_SPLIT',
    },
    {
      periodType: 'MONTHLY',
      periodKey: prevPeriodKey,
      accountCode: '4010',
      currency: 'THB',
      targetAmount: '240000.00',
      notes: 'Prior month engineering milestone revenue baseline',
      budgetName: 'FY2026-PRIOR',
      dimensionDepartment: 'Engineering & Delivery',
      dimensionCostCenter: 'CC-GLOBAL',
      dimensionProject: 'Shwe Taung / Siam MedTech',
      ownerName: 'Thiri Chan Nyein',
      allocationMethod: 'PRIOR_ACTUAL',
    },
    {
      periodType: 'QUARTERLY',
      periodKey: quarterKey,
      accountCode: '4010',
      currency: 'THB',
      targetAmount: '950000.00',
      notes: 'Quarterly custom engineering & SaaS platform target',
      budgetName: 'FY2026-QUARTERLY',
      dimensionDepartment: 'Engineering & Delivery',
      dimensionCostCenter: 'CC-GLOBAL',
      dimensionProject: 'Regional Enterprise Delivery',
      ownerName: 'Thiri Chan Nyein',
      allocationMethod: 'MILESTONE',
    },
    {
      periodType: 'QUARTERLY',
      periodKey: quarterKey,
      accountCode: '5010',
      currency: 'THB',
      targetAmount: '420000.00',
      notes: 'Quarterly engineering contractor capacity envelope',
      budgetName: 'FY2026-QUARTERLY',
      dimensionDepartment: 'Engineering & Delivery',
      dimensionCostCenter: 'CC-GLOBAL',
      dimensionProject: 'Cross-Pod Delivery',
      ownerName: 'Kyaw Zin Htet',
      allocationMethod: 'EQUAL_SPLIT',
    },
  ];
  for (const b of defaultBudgets) {
    const existingBudget = await Collections.budgets().findOne({
      periodType: b.periodType,
      periodKey: b.periodKey,
      accountCode: b.accountCode,
    });
    if (existingBudget) continue;
    await upsertBudget(
      {
        periodType: b.periodType,
        periodKey: b.periodKey,
        accountCode: b.accountCode,
        currency: b.currency,
        targetAmount: b.targetAmount,
        notes: b.notes,
        budgetName: b.budgetName,
        dimensionDepartment: b.dimensionDepartment,
        dimensionCostCenter: b.dimensionCostCenter,
        dimensionProject: b.dimensionProject,
        ownerName: b.ownerName,
        allocationMethod: b.allocationMethod,
      },
      SYSTEM_ACTOR
    );
  }

  // 6. Seed realistic Myanmar + APAC double-entry ledger idempotently by reference
  const associates = await assocCol.find({}).toArray();
  const assocIdByCode = new Map(associates.map((a) => [a.employeeId, a._id.toHexString()]));

  const openingLedgerEntries: Array<{
    entryType: 'INCOME' | 'EXPENSE' | 'GENERAL';
    daysAgo: number;
    currency: 'MMK' | 'THB';
    description: string;
    reference: string;
    associateCode?: string;
    postImmediately: boolean;
    lines: Array<{ accountCode: string; memo: string; debitOrig: string; creditOrig: string }>;
  }> = [
      // Month -4: Opening Capital & Initial Client Retainer
      {
        entryType: 'GENERAL',
        daysAgo: 115,
        currency: 'MMK',
        description: 'Opening founder operating capital contribution (KBZ Operating Account)',
        reference: 'CAP-2026-001',
        postImmediately: true,
        lines: [
          { accountCode: '1020', memo: 'KBZ Bank MMK opening balance', debitOrig: '45000000.00', creditOrig: '0.00' },
          { accountCode: '3010', memo: 'Founder capital equity', debitOrig: '0.00', creditOrig: '45000000.00' },
        ],
      },
      {
        entryType: 'GENERAL',
        daysAgo: 112,
        currency: 'THB',
        description: 'Opening Bangkok operating reserve deposit (KBank THB)',
        reference: 'CAP-2026-002',
        postImmediately: true,
        lines: [
          { accountCode: '1030', memo: 'KBank THB working capital', debitOrig: '180000.00', creditOrig: '0.00' },
          { accountCode: '3010', memo: 'Founder capital equity (THB)', debitOrig: '0.00', creditOrig: '180000.00' },
        ],
      },
      {
        entryType: 'INCOME',
        daysAgo: 92,
        currency: 'THB',
        description: 'Apex Fintech Clearing — Treasury Ledger Phase 1 Discovery & Architecture Milestone',
        reference: 'INV-AF-2026-01',
        postImmediately: true,
        lines: [
          { accountCode: '1030', memo: 'KBank THB settlement', debitOrig: '95000.00', creditOrig: '0.00' },
          { accountCode: '4010', memo: 'Custom software engineering milestone', debitOrig: '0.00', creditOrig: '95000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 88,
        currency: 'THB',
        description: 'Monthly backend engineering contractor payout — Kyaw Zin Htet',
        reference: 'PAY-KZHT-M1',
        associateCode: 'THEA-KZHT',
        postImmediately: true,
        lines: [
          { accountCode: '5010', memo: 'Backend architecture & LIMS sprint delivery', debitOrig: '62000.00', creditOrig: '0.00' },
          { accountCode: '1030', memo: 'KBank THB transfer', debitOrig: '0.00', creditOrig: '62000.00' },
        ],
      },

      // Month -3: Shwe Taung Logistics & Yoma Fresh Kickoffs
      {
        entryType: 'INCOME',
        daysAgo: 60,
        currency: 'THB',
        description: 'Shwe Taung Logistics — Cold-Chain Telemetry & Driver App Milestone 1',
        reference: 'INV-ST-2026-01',
        postImmediately: true,
        lines: [
          { accountCode: '1030', memo: 'KBank THB wire receipt', debitOrig: '120000.00', creditOrig: '0.00' },
          { accountCode: '4010', memo: 'Cold-chain fleet software milestone', debitOrig: '0.00', creditOrig: '120000.00' },
        ],
      },
      {
        entryType: 'INCOME',
        daysAgo: 55,
        currency: 'MMK',
        description: 'Yoma Fresh Retail Group — Omnichannel POS HQ Phase 1 Settlement',
        reference: 'INV-YF-2026-01',
        postImmediately: true,
        lines: [
          { accountCode: '1020', memo: 'KBZ Bank MMK receipt', debitOrig: '12500000.00', creditOrig: '0.00' },
          { accountCode: '4010', memo: 'Retail HQ Phase 1 delivery', debitOrig: '0.00', creditOrig: '12500000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 52,
        currency: 'MMK',
        description: 'Monthly frontend & mobile contractor payouts — Htet Aung Lin & Nyi Nyi Zaw',
        reference: 'PAY-MM-M2',
        associateCode: 'THEA-HALN',
        postImmediately: true,
        lines: [
          { accountCode: '5010', memo: 'React HQ portal & Flutter offline POD sprints', debitOrig: '4100000.00', creditOrig: '0.00' },
          { accountCode: '1020', memo: 'KBZ Bank MMK disbursement', debitOrig: '0.00', creditOrig: '4100000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 48,
        currency: 'THB',
        description: 'Cloud infrastructure, LLM API tokens & developer SaaS (Month -2)',
        reference: 'BILL-CLD-M2',
        postImmediately: true,
        lines: [
          { accountCode: '5030', memo: 'OpenAI / Claude API & staging cloud costs', debitOrig: '14500.00', creditOrig: '0.00' },
          { accountCode: '6010', memo: 'GitLab, Figma, Linear subscriptions', debitOrig: '9800.00', creditOrig: '0.00' },
          { accountCode: '6020', memo: 'GCP & MongoDB Atlas production clusters', debitOrig: '7600.00', creditOrig: '0.00' },
          { accountCode: '1030', memo: 'Corporate card settlement (THB)', debitOrig: '0.00', creditOrig: '31900.00' },
        ],
      },

      // Month -2: Ayeyarwady Agro OCR & Siam MedTech Retainer
      {
        entryType: 'INCOME',
        daysAgo: 34,
        currency: 'MMK',
        description: 'Ayeyarwady Agro Trading — Export Documentation OCR Phase 1 & 2',
        reference: 'INV-AA-2026-01',
        postImmediately: true,
        lines: [
          { accountCode: '1020', memo: 'KBZ Bank MMK settlement', debitOrig: '14800000.00', creditOrig: '0.00' },
          { accountCode: '4020', memo: 'AI & OCR automation delivery', debitOrig: '0.00', creditOrig: '14800000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 30,
        currency: 'THB',
        description: 'AI & Automation contractor payout — Su Myat Noe',
        reference: 'PAY-SMNO-M3',
        associateCode: 'THEA-SMNO',
        postImmediately: true,
        lines: [
          { accountCode: '5010', memo: 'Export OCR & radiology triage AI models', debitOrig: '54000.00', creditOrig: '0.00' },
          { accountCode: '1030', memo: 'SCB/KBank THB transfer', debitOrig: '0.00', creditOrig: '54000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 28,
        currency: 'MMK',
        description: 'Lead Product Design retainer — May Myat Noe Win',
        reference: 'PAY-MMNW-M3',
        associateCode: 'THEA-MMNW',
        postImmediately: true,
        lines: [
          { accountCode: '5020', memo: 'Design systems & Figma prototypes', debitOrig: '1600000.00', creditOrig: '0.00' },
          { accountCode: '1020', memo: 'AYA/KBZ Bank MMK transfer', debitOrig: '0.00', creditOrig: '1600000.00' },
        ],
      },

      // Current Month: Live Revenue, Contractor Payouts, OpEx & 1 Draft
      {
        entryType: 'INCOME',
        daysAgo: 12,
        currency: 'THB',
        description: 'Siam MedTech Radiology — HL7 Worklist & AI Triage Retainer',
        reference: 'INV-SM-2026-03',
        postImmediately: true,
        lines: [
          { accountCode: '1030', memo: 'KBank THB receipt', debitOrig: '155000.00', creditOrig: '0.00' },
          { accountCode: '4010', memo: 'HL7 integration milestone', debitOrig: '0.00', creditOrig: '105000.00' },
          { accountCode: '4020', memo: 'AI radiology triage retainer', debitOrig: '0.00', creditOrig: '50000.00' },
        ],
      },
      {
        entryType: 'INCOME',
        daysAgo: 8,
        currency: 'MMK',
        description: 'Yoma Fresh Retail Group — Executive Analytics & Replenishment Milestone',
        reference: 'INV-YF-2026-02',
        postImmediately: true,
        lines: [
          { accountCode: '1020', memo: 'KBZ Bank MMK receipt', debitOrig: '11200000.00', creditOrig: '0.00' },
          { accountCode: '4010', memo: 'Omnichannel HQ Phase 2 milestone', debitOrig: '0.00', creditOrig: '11200000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 6,
        currency: 'THB',
        description: 'Current-month backend & AI contractor payouts — Kyaw Zin Htet & Su Myat Noe',
        reference: 'PAY-THB-CUR',
        associateCode: 'THEA-KZHT',
        postImmediately: true,
        lines: [
          { accountCode: '5010', memo: 'Sprint engineering & AI delivery payouts', debitOrig: '116000.00', creditOrig: '0.00' },
          { accountCode: '1030', memo: 'KBank THB disbursements', debitOrig: '0.00', creditOrig: '116000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 5,
        currency: 'MMK',
        description: 'Current-month mobile & product design contractor payouts — Nyi Nyi Zaw & May Myat Noe Win',
        reference: 'PAY-MMK-CUR',
        associateCode: 'THEA-NNZW',
        postImmediately: true,
        lines: [
          { accountCode: '5010', memo: 'Flutter cold-chain driver app sprint', debitOrig: '1950000.00', creditOrig: '0.00' },
          { accountCode: '5020', memo: 'Client portal & dashboard UX design', debitOrig: '1600000.00', creditOrig: '0.00' },
          { accountCode: '1020', memo: 'KBZ/CB Bank MMK transfers', debitOrig: '0.00', creditOrig: '3550000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 3,
        currency: 'THB',
        description: 'Current-month LLM API usage, SaaS tooling & cloud hosting',
        reference: 'BILL-CLD-CUR',
        postImmediately: true,
        lines: [
          { accountCode: '5030', memo: 'OCR & forecasting model API tokens', debitOrig: '16800.00', creditOrig: '0.00' },
          { accountCode: '6010', memo: 'Developer tooling & Figma seats', debitOrig: '11200.00', creditOrig: '0.00' },
          { accountCode: '6020', memo: 'GCP Yangon/Singapore nodes & Atlas', debitOrig: '8900.00', creditOrig: '0.00' },
          { accountCode: '6060', memo: 'Cross-border bank wire fees', debitOrig: '850.00', creditOrig: '0.00' },
          { accountCode: '1030', memo: 'THB corporate settlement', debitOrig: '0.00', creditOrig: '37750.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 2,
        currency: 'MMK',
        description: 'Yangon/Mandalay remote workspace stipends & corporate legal/accounting retainer',
        reference: 'OPEX-MM-CUR',
        postImmediately: true,
        lines: [
          { accountCode: '6050', memo: 'Team fiber, power backup & remote stipends', debitOrig: '1350000.00', creditOrig: '0.00' },
          { accountCode: '6040', memo: 'Myanmar tax filing & MSA legal review', debitOrig: '850000.00', creditOrig: '0.00' },
          { accountCode: '1020', memo: 'KBZ Bank MMK transfer', debitOrig: '0.00', creditOrig: '2200000.00' },
        ],
      },
      // 1 Realistic DRAFT journal awaiting CFO/Finance review & posting
      {
        entryType: 'EXPENSE',
        daysAgo: 1,
        currency: 'THB',
        description: 'Quarterly cloud security audit fee — Min Khant Ko (Pending Review)',
        reference: 'DRAFT-SEC-Q4',
        associateCode: 'THEA-MKKO',
        postImmediately: false,
        lines: [
          { accountCode: '6040', memo: 'SOC2 & Cloud Armor quarterly review', debitOrig: '18000.00', creditOrig: '0.00' },
          { accountCode: '2010', memo: 'Contractor payable accrual', debitOrig: '0.00', creditOrig: '18000.00' },
        ],
      },
      // Additional APAC showcase entries
      {
        entryType: 'INCOME',
        daysAgo: 14,
        currency: 'THB',
        description: 'Apex Fintech Singapore — Automated Ledger Reconciliation Retainer',
        reference: 'INV-SG-2026-01',
        postImmediately: true,
        lines: [
          { accountCode: '1030', memo: 'Cross-border THB settlement', debitOrig: '185000.00', creditOrig: '0.00' },
          { accountCode: '4020', memo: 'AI financial reconciliation retainer', debitOrig: '0.00', creditOrig: '185000.00' },
        ],
      },
      {
        entryType: 'INCOME',
        daysAgo: 4,
        currency: 'THB',
        description: 'Siam MedTech BKK — DICOM Radiology AI Triage Milestone 1',
        reference: 'INV-BK-2026-01',
        postImmediately: true,
        lines: [
          { accountCode: '1030', memo: 'KBank THB receipt', debitOrig: '142000.00', creditOrig: '0.00' },
          { accountCode: '4010', memo: 'Clinical imaging triage milestone', debitOrig: '0.00', creditOrig: '142000.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 7,
        currency: 'THB',
        description: 'Regional Kubernetes, GPU inference & MongoDB Atlas cluster reservation',
        reference: 'EXP-CLD-Q2',
        postImmediately: true,
        lines: [
          { accountCode: '5030', memo: 'Client radiology AI GPU runtime', debitOrig: '15500.00', creditOrig: '0.00' },
          { accountCode: '6020', memo: 'HQ platform staging clusters', debitOrig: '9000.00', creditOrig: '0.00' },
          { accountCode: '1030', memo: 'KBank corporate card settlement', debitOrig: '0.00', creditOrig: '24500.00' },
        ],
      },
      {
        entryType: 'EXPENSE',
        daysAgo: 0,
        currency: 'MMK',
        description: 'Channel partner referral commission accrual (Pending Sign-off)',
        reference: 'DRAFT-Q3-ACCR',
        postImmediately: false,
        lines: [
          { accountCode: '6030', memo: 'Enterprise referral incentive accrual', debitOrig: '4200000.00', creditOrig: '0.00' },
          { accountCode: '2100', memo: 'Accrued expenses payable', debitOrig: '0.00', creditOrig: '4200000.00' },
        ],
      },
    ];

  for (const je of openingLedgerEntries) {
    const existingEntry = await Collections.journalEntries().findOne({ reference: je.reference });
    if (existingEntry) continue;
    await createJournalEntry(
      {
        entryType: je.entryType,
        entryDate: isoDateDaysAgo(je.daysAgo),
        currency: je.currency,
        description: je.description,
        reference: je.reference,
        associateId: je.associateCode ? (assocIdByCode.get(je.associateCode) ?? null) : null,
        lines: je.lines,
        postImmediately: je.postImmediately,
      },
      SYSTEM_ACTOR
    );
  }
}

export async function runSeed(): Promise<void> {
  const db = await connectMongo();
  await runMigrations(db);

  if (isStaticDemoInMemoryEnabled() && process.env.ALLOW_DB_SEED !== 'true') {
    await ensureCleanWorkspaceSetup();
    console.log('[seed] Mock data runs statically in memory (MongoDB kept clean).');
    return;
  }

  await seedDatabaseContent(db);
  await ensureCleanWorkspaceSetup();
  console.log('[seed] Completed idempotent showcase seed (demo + clean workspace verified).');
}

if (import.meta.main) {
  runSeed()
    .then(async () => {
      await closeMongo();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[seed] Failed:', err);
      await closeMongo();
      process.exit(1);
    });
}
