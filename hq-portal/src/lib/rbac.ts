import type { AuthUser, UserRole } from '@/types/hq';

export type PortalModule =
  | 'overview'
  | 'cms'
  | 'associates'
  | 'finance'
  | 'documents'
  | 'crm'
  | 'projects'
  | 'tickets'
  | 'admin';

const ACCOUNTING_WRITE_PERMS = [
  'accounting:coa:write',
  'accounting:journals:draft',
  'accounting:journals:post',
  'accounting:fx:write',
  'accounting:budgets:write',
  'accounting:write',
] as const;

const CRM_WRITE_PERMS = [
  'crm:leads:write',
  'crm:accounts:write',
  'crm:deals:write',
  'crm:sync:manage',
  'crm:write',
] as const;

const FALLBACK_ROLE_DEFAULTS: Record<UserRole, readonly string[]> = {
  SUPER_ADMIN: ['*'],
  ADMIN: [
    'overview:read',
    'accounting:read',
    ...ACCOUNTING_WRITE_PERMS,
    'accounting:reports:read',
    'associates:read',
    'associates:compensation:read',
    'associates:write',
    'associates:badges:manage',
    'cms:read',
    'cms:write',
    'cms:publish',
    'crm:read',
    ...CRM_WRITE_PERMS,
    'projects:read',
    'projects:write',
    'projects:sla:manage',
    'documents:read',
    'documents:write',
    'tickets:read',
    'tickets:write',
    'tickets:reply',
    'admin:users',
    'admin:settings',
    'admin:audit',
  ],
  FINANCE: [
    'overview:read',
    'accounting:read',
    ...ACCOUNTING_WRITE_PERMS,
    'accounting:reports:read',
    'associates:read',
    'associates:compensation:read',
    'documents:read',
    'documents:write',
    'projects:read',
    'tickets:read',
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
    ...CRM_WRITE_PERMS,
    'projects:read',
    'projects:write',
    'projects:sla:manage',
    'documents:read',
    'documents:write',
    'tickets:read',
    'tickets:write',
    'tickets:reply',
  ],
  VIEWER: [
    'overview:read',
    'accounting:read',
    'accounting:reports:read',
    'associates:read',
    'cms:read',
    'crm:read',
    'documents:read',
    'projects:read',
    'tickets:read',
  ],
};

function getEffectivePermissions(user: AuthUser | null): readonly string[] {
  if (!user) return [];
  if (user.isStaticSuperAdmin || user.role === 'SUPER_ADMIN') return ['*'];
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions;
  }
  return FALLBACK_ROLE_DEFAULTS[user.role] ?? [];
}

export function hasPermission(user: AuthUser | null, required: string): boolean {
  if (!user) return false;
  if (user.isStaticSuperAdmin || user.role === 'SUPER_ADMIN') return true;
  const perms = getEffectivePermissions(user);
  if (perms.includes('*') || perms.includes(required)) return true;
  if (required === 'accounting:write') {
    return ACCOUNTING_WRITE_PERMS.some((p) => perms.includes(p));
  }
  if (required === 'crm:write') {
    return CRM_WRITE_PERMS.some((p) => perms.includes(p));
  }
  return false;
}

export function hasAnyPermission(user: AuthUser | null, candidates: readonly string[]): boolean {
  return candidates.some((p) => hasPermission(user, p));
}

export function canAccessModule(user: AuthUser | null, module: PortalModule): boolean {
  if (!user) return false;
  if (module === 'cms') return false;
  if (user.isStaticSuperAdmin || user.role === 'SUPER_ADMIN') return true;

  switch (module) {
    case 'overview':
      return hasPermission(user, 'overview:read');
    case 'associates':
      return hasAnyPermission(user, ['associates:read', 'associates:write']);
    case 'finance':
      return hasAnyPermission(user, [
        'accounting:read',
        'accounting:reports:read',
        ...ACCOUNTING_WRITE_PERMS,
      ]);
    case 'documents':
      return hasAnyPermission(user, ['documents:read', 'documents:write']);
    case 'crm':
      return hasAnyPermission(user, ['crm:read', ...CRM_WRITE_PERMS]);
    case 'projects':
      return hasAnyPermission(user, ['projects:read', 'projects:write', 'projects:sla:manage']);
    case 'tickets':
      return hasAnyPermission(user, ['tickets:read', 'tickets:write', 'tickets:reply']);
    case 'admin':
      return hasAnyPermission(user, [
        'admin:users',
        'admin:settings',
        'admin:audit',
        'accounting:fx:write',
      ]);
  }
}

export function canEditCms(_user: AuthUser | null): boolean {
  return false;
}

export function canPublishCms(_user: AuthUser | null): boolean {
  return false;
}

export function canEditAssociates(user: AuthUser | null): boolean {
  return hasPermission(user, 'associates:write');
}

export function canManageAssociateBadges(user: AuthUser | null): boolean {
  return hasPermission(user, 'associates:badges:manage');
}

export function canViewAssociateCompensation(user: AuthUser | null): boolean {
  return hasAnyPermission(user, ['associates:compensation:read', 'admin:users']);
}

export function canEditFinance(user: AuthUser | null): boolean {
  return hasAnyPermission(user, ACCOUNTING_WRITE_PERMS);
}

export function canDraftJournals(user: AuthUser | null): boolean {
  return hasPermission(user, 'accounting:journals:draft');
}

export function canPostJournals(user: AuthUser | null): boolean {
  return hasPermission(user, 'accounting:journals:post');
}

export function canEditFx(user: AuthUser | null): boolean {
  return hasPermission(user, 'accounting:fx:write');
}

export function canEditCoa(user: AuthUser | null): boolean {
  return hasPermission(user, 'accounting:coa:write');
}

export function canEditBudgets(user: AuthUser | null): boolean {
  return hasPermission(user, 'accounting:budgets:write');
}

export function canEditCrm(user: AuthUser | null): boolean {
  return hasAnyPermission(user, CRM_WRITE_PERMS);
}

export function canEditProjects(user: AuthUser | null): boolean {
  return hasPermission(user, 'projects:write');
}

export function canManageProjectSla(user: AuthUser | null): boolean {
  return hasPermission(user, 'projects:sla:manage');
}

export function canEditTickets(user: AuthUser | null): boolean {
  return hasPermission(user, 'tickets:write');
}

export function canReplyTickets(user: AuthUser | null): boolean {
  return hasPermission(user, 'tickets:reply');
}

export function canManageAdmin(user: AuthUser | null): boolean {
  return hasAnyPermission(user, ['admin:users', 'admin:settings', 'admin:audit']);
}

export function canManageAdminUsers(user: AuthUser | null): boolean {
  return hasPermission(user, 'admin:users');
}

export function canWriteDocuments(user: AuthUser | null): boolean {
  return hasPermission(user, 'documents:write');
}
