export const DB_USER_ROLES = [
  'ADMIN',
  'FINANCE',
  'CMS_EDITOR',
  'CRM_MANAGER',
  'VIEWER',
] as const;

export type DbUserRole = (typeof DB_USER_ROLES)[number];
export type UserRole = 'SUPER_ADMIN' | DbUserRole;

export const MICRO_PERMISSIONS = [
  'overview:read',
  'accounting:read',
  'accounting:coa:write',
  'accounting:journals:draft',
  'accounting:journals:post',
  'accounting:fx:write',
  'accounting:budgets:write',
  'accounting:reports:read',
  'associates:read',
  'associates:compensation:read',
  'associates:write',
  'associates:badges:manage',
  'cms:read',
  'cms:write',
  'cms:publish',
  'crm:read',
  'crm:leads:write',
  'crm:accounts:write',
  'crm:deals:write',
  'crm:sync:manage',
  'projects:read',
  'projects:write',
  'projects:sla:manage',
  'tickets:read',
  'tickets:write',
  'tickets:reply',
  'documents:read',
  'documents:write',
  'admin:users',
  'admin:settings',
  'admin:audit',
] as const;

export type MicroPermission = (typeof MICRO_PERMISSIONS)[number];
export type Permission = '*' | MicroPermission | 'accounting:write' | 'crm:write';

export interface PermissionOverrides {
  grants?: MicroPermission[];
  denies?: MicroPermission[];
}

export interface PermissionCatalogModule {
  module: string;
  label: string;
  permissions: Array<{
    key: MicroPermission;
    label: string;
    description: string;
    sensitive?: boolean;
  }>;
}

export const PERMISSION_MODULES: PermissionCatalogModule[] = [
  {
    module: 'overview',
    label: 'Executive Overview',
    permissions: [
      {
        key: 'overview:read',
        label: 'View Overview Dashboard',
        description: 'Access workspace KPIs and summary widgets (financial/CRM metrics still follow module read rights).',
      },
    ],
  },
  {
    module: 'accounting',
    label: 'Finance Suite',
    permissions: [
      {
        key: 'accounting:read',
        label: 'View COA, Journals & GL',
        description: 'Read Chart of Accounts, browse journal entries, inspect General Ledger, and resolve daily FX rates.',
      },
      {
        key: 'accounting:reports:read',
        label: 'View Financial Reports',
        description: 'View Trial Balance, P&L Income Statement, Balance Sheet, Cash Flow, and Budget vs. Actual.',
      },
      {
        key: 'accounting:coa:write',
        label: 'Manage Chart of Accounts',
        description: 'Create, rename, or archive COA accounts.',
      },
      {
        key: 'accounting:journals:draft',
        label: 'Create & Edit Draft Journals',
        description: 'Prepare double-entry drafts, update drafts, and void unposted drafts.',
      },
      {
        key: 'accounting:journals:post',
        label: 'Post & Reverse Journals',
        description: 'Lock drafts into the immutable General Ledger and issue reversing entries.',
        sensitive: true,
      },
      {
        key: 'accounting:fx:write',
        label: 'Manage Exchange Rates',
        description: 'Save new daily THB/MMK rates and update unlocked FX records.',
      },
      {
        key: 'accounting:budgets:write',
        label: 'Manage Budgets',
        description: 'Create and update monthly or quarterly COA budget targets.',
      },
    ],
  },
  {
    module: 'associates',
    label: 'Associates & Badges',
    permissions: [
      {
        key: 'associates:read',
        label: 'View Associate Directory',
        description: 'Browse staff/contractor profiles and public verification status.',
      },
      {
        key: 'associates:compensation:read',
        label: 'View Compensation & Notes',
        description: 'Access salary/retainer rates, NDA/MSA status, and confidential internal notes.',
        sensitive: true,
      },
      {
        key: 'associates:write',
        label: 'Create & Edit Associates',
        description: 'Add new associates and update profile details or skills.',
      },
      {
        key: 'associates:badges:manage',
        label: 'Revoke & Reinstate Badges',
        description: 'Instantly revoke or reinstate public digital verification credentials.',
        sensitive: true,
      },
    ],
  },
  {
    module: 'cms',
    label: 'Website CMS',
    permissions: [
      {
        key: 'cms:read',
        label: 'View CMS Sections & History',
        description: 'Read landing-page section copy, drafts, and revision history.',
      },
      {
        key: 'cms:write',
        label: 'Edit CMS Drafts',
        description: 'Modify website section draft content without pushing live.',
      },
      {
        key: 'cms:publish',
        label: 'Publish & Rollback Live Site',
        description: 'Publish CMS changes to production or roll back to prior revisions.',
        sensitive: true,
      },
    ],
  },
  {
    module: 'crm',
    label: 'CRM & Pipeline',
    permissions: [
      {
        key: 'crm:read',
        label: 'View Leads, Accounts & Deals',
        description: 'Read sales pipeline deals, inbound leads, client organizations, and contacts.',
      },
      {
        key: 'crm:leads:write',
        label: 'Manage & Convert Leads',
        description: 'Create/qualify inbound leads and convert them into client accounts & deals.',
      },
      {
        key: 'crm:accounts:write',
        label: 'Manage Accounts, Contacts & Portal Access',
        description: 'Edit client organizations, stakeholders, and Client Portal access codes.',
      },
      {
        key: 'crm:deals:write',
        label: 'Manage Pipeline Deals',
        description: 'Create deals and update estimated values, probability, or stages.',
      },
      {
        key: 'crm:sync:manage',
        label: 'Run Google Sheets & CSV Sync',
        description: 'Configure Google Drive sheet sources and run bulk lead imports.',
      },
    ],
  },
  {
    module: 'projects',
    label: 'Delivery Projects & SLA',
    permissions: [
      {
        key: 'projects:read',
        label: 'View Projects & Milestones',
        description: 'Inspect client delivery projects, phases, milestones, and active SLA coverage.',
      },
      {
        key: 'projects:write',
        label: 'Manage Projects & Roadmaps',
        description: 'Create projects and update phases, milestone deliverables, or dates.',
      },
      {
        key: 'projects:sla:manage',
        label: 'Assign & Configure SLA Plans',
        description: 'Change project Support SLA tiers, monthly hour allowances, or custom targets.',
        sensitive: true,
      },
    ],
  },
  {
    module: 'tickets',
    label: 'Support Helpdesk',
    permissions: [
      {
        key: 'tickets:read',
        label: 'View Support Queue',
        description: 'Read internal tickets, client threads, SLA status, and engineering hours.',
      },
      {
        key: 'tickets:write',
        label: 'Triage, Edit Severity & Log Hours',
        description: 'Create tickets, change P1/P2/P3 severity, assign engineers, and log hours.',
      },
      {
        key: 'tickets:reply',
        label: 'Reply & Post Internal Notes',
        description: 'Send public client replies and append internal engineering notes.',
      },
    ],
  },
  {
    module: 'documents',
    label: 'Documents & Billing',
    permissions: [
      {
        key: 'documents:read',
        label: 'View Generated Documents & Presets',
        description: 'Browse saved invoices, payment receipts, contracts, proposals, and payment presets.',
      },
      {
        key: 'documents:write',
        label: 'Create Documents & Manage Payment Presets',
        description: 'Generate and edit dynamic invoices, receipts, contracts, proposals, and bank presets.',
      },
    ],
  },
  {
    module: 'admin',
    label: 'Governance & Admin',
    permissions: [
      {
        key: 'admin:users',
        label: 'Manage Users & RBAC Matrix',
        description: 'Create staff accounts, assign roles, toggle access, and customize micro-permissions.',
        sensitive: true,
      },
      {
        key: 'admin:settings',
        label: 'Manage Organization & Ledger Settings',
        description: 'Update company legal name, LCY base currency, and fiscal year start month.',
        sensitive: true,
      },
      {
        key: 'admin:audit',
        label: 'Inspect Security Audit Logs',
        description: 'Read immutable security & financial audit logs and JSON snapshots.',
      },
    ],
  },
];

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  SUPER_ADMIN: ['*'],
  ADMIN: [...MICRO_PERMISSIONS],
  FINANCE: [
    'overview:read',
    'accounting:read',
    'accounting:coa:write',
    'accounting:journals:draft',
    'accounting:journals:post',
    'accounting:fx:write',
    'accounting:budgets:write',
    'accounting:reports:read',
    'associates:read',
    'associates:compensation:read',
    'projects:read',
    'tickets:read',
    'documents:read',
    'documents:write',
  ],
  CMS_EDITOR: [
    'overview:read',
    'associates:read',
    'associates:write',
    'associates:badges:manage',
    'cms:read',
    'cms:write',
    'cms:publish',
    'projects:read',
    'tickets:read',
  ],
  CRM_MANAGER: [
    'overview:read',
    'associates:read',
    'crm:read',
    'crm:leads:write',
    'crm:accounts:write',
    'crm:deals:write',
    'crm:sync:manage',
    'projects:read',
    'projects:write',
    'projects:sla:manage',
    'tickets:read',
    'tickets:write',
    'tickets:reply',
    'documents:read',
    'documents:write',
  ],
  VIEWER: [
    'overview:read',
    'accounting:read',
    'accounting:reports:read',
    'associates:read',
    'cms:read',
    'crm:read',
    'projects:read',
    'tickets:read',
    'documents:read',
  ],
};

const ACCOUNTING_WRITE_SUBS: readonly MicroPermission[] = [
  'accounting:coa:write',
  'accounting:journals:draft',
  'accounting:journals:post',
  'accounting:fx:write',
  'accounting:budgets:write',
];

const CRM_WRITE_SUBS: readonly MicroPermission[] = [
  'crm:leads:write',
  'crm:accounts:write',
  'crm:deals:write',
  'crm:sync:manage',
];

export function getPermissionsForRole(role: UserRole): Permission[] {
  return [...ROLE_PERMISSIONS[role]];
}

export function getRoleDefaultMap(): Record<DbUserRole, MicroPermission[]> {
  return {
    ADMIN: [...(ROLE_PERMISSIONS.ADMIN as readonly MicroPermission[])],
    FINANCE: [...(ROLE_PERMISSIONS.FINANCE as readonly MicroPermission[])],
    CMS_EDITOR: [...(ROLE_PERMISSIONS.CMS_EDITOR as readonly MicroPermission[])],
    CRM_MANAGER: [...(ROLE_PERMISSIONS.CRM_MANAGER as readonly MicroPermission[])],
    VIEWER: [...(ROLE_PERMISSIONS.VIEWER as readonly MicroPermission[])],
  };
}

export function resolveEffectivePermissions(
  role: UserRole,
  isStaticSuperAdmin: boolean,
  overrides?: PermissionOverrides | null
): Permission[] {
  if (isStaticSuperAdmin || role === 'SUPER_ADMIN') {
    return ['*'];
  }
  const resolved = new Set<Permission>(ROLE_PERMISSIONS[role]);
  for (const g of overrides?.grants ?? []) {
    resolved.add(g);
  }
  for (const d of overrides?.denies ?? []) {
    resolved.delete(d);
  }
  return [...resolved];
}

export function userHasPermission(
  permissions: readonly Permission[],
  required: Permission
): boolean {
  if (permissions.includes('*') || permissions.includes(required)) {
    return true;
  }
  if (required === 'accounting:write') {
    return ACCOUNTING_WRITE_SUBS.some((sub) => permissions.includes(sub));
  }
  if (required === 'crm:write') {
    return CRM_WRITE_SUBS.some((sub) => permissions.includes(sub));
  }
  return false;
}

export function hasPermission(
  role: UserRole,
  isStaticSuperAdmin: boolean,
  required: Permission,
  overrides?: PermissionOverrides | null
): boolean {
  const effective = resolveEffectivePermissions(role, isStaticSuperAdmin, overrides);
  return userHasPermission(effective, required);
}

export function hasAnyRole(
  role: UserRole,
  isStaticSuperAdmin: boolean,
  allowedRoles: readonly UserRole[]
): boolean {
  if (isStaticSuperAdmin || role === 'SUPER_ADMIN') {
    return true;
  }
  return allowedRoles.includes(role);
}
