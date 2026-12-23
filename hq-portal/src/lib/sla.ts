import type { SlaCoverage, SlaPlan, SlaStatus, TicketSeverity } from '@/types/hq';

export interface SlaPlanCatalogItem {
  plan: SlaPlan;
  name: string;
  badge: string;
  monthlyFeeMmk: number | null;
  monthlyHours: number;
  coverage: string;
  summary: string;
  targets: Record<TicketSeverity, string> | null;
}

export const SLA_PLAN_CATALOG: SlaPlanCatalogItem[] = [
  {
    plan: 'NONE',
    name: 'No SLA Plan',
    badge: 'Best Effort',
    monthlyFeeMmk: null,
    monthlyHours: 0,
    coverage: 'Best effort (no response guarantee)',
    summary: 'Used for fixed-scope pilots or projects without a monthly support retainer.',
    targets: null,
  },
  {
    plan: 'BASIC',
    name: 'Basic',
    badge: '65,000 MMK/mo',
    monthlyFeeMmk: 65000,
    monthlyHours: 10,
    coverage: 'Mon-Fri 09:00-18:00',
    summary: '10 engineering hours/mo · Onsite visits by request.',
    targets: { P1: '1 covered hour', P2: '4 covered hours', P3: '1 business day' },
  },
  {
    plan: 'STANDARD',
    name: 'Standard',
    badge: '175,000 MMK/mo',
    monthlyFeeMmk: 175000,
    monthlyHours: 25,
    coverage: 'Mon-Fri 08:00-20:00',
    summary: '25 engineering hours/mo · P1 phone escalation · Priority onsite scheduling.',
    targets: { P1: '30 min', P2: '2 covered hours', P3: '8 covered hours' },
  },
  {
    plan: 'PREMIUM',
    name: 'Premium',
    badge: '400,000 MMK/mo',
    monthlyFeeMmk: 400000,
    monthlyHours: 50,
    coverage: '24/7 for P1 · P2/P3 Mon-Fri 08:00-20:00',
    summary: '50 engineering hours/mo · 24/7 P1 phone escalation · 1 onsite visit/mo included.',
    targets: { P1: '15 min', P2: '1 covered hour', P3: '4 covered hours' },
  },
  {
    plan: 'CUSTOM',
    name: 'Custom Plan',
    badge: 'Tailored SLA',
    monthlyFeeMmk: null,
    monthlyHours: 40,
    coverage: 'Configurable coverage window',
    summary: 'Custom monthly hours, response targets, and coverage windows.',
    targets: null,
  },
];

export const SEVERITY_META: Record<
  TicketSeverity,
  { label: string; shortLabel: string; description: string; tone: 'out' | 'warn' | 'neutral' }
> = {
  P1: {
    label: 'P1 Critical',
    shortLabel: 'P1 · Critical',
    description: 'Production outage stops a critical workflow without a workaround.',
    tone: 'out',
  },
  P2: {
    label: 'P2 Major',
    shortLabel: 'P2 · Major',
    description: 'A major function is impaired, but operations continue in some capacity.',
    tone: 'warn',
  },
  P3: {
    label: 'P3 Routine',
    shortLabel: 'P3 · Routine',
    description: 'A minor issue, support question, feature request, or maintenance task.',
    tone: 'neutral',
  },
};

export const SLA_COVERAGE_OPTIONS: Array<{ value: SlaCoverage; label: string }> = [
  { value: 'WEEKDAY_09_18', label: 'Mon-Fri 09:00-18:00 (Business Hours)' },
  { value: 'WEEKDAY_08_20', label: 'Mon-Fri 08:00-20:00 (Extended Weekday)' },
  { value: 'ALWAYS_24X7', label: '24/7 Continuous Coverage' },
];

export function slaStatusMeta(status: SlaStatus): {
  label: string;
  tone: 'in' | 'warn' | 'out' | 'neutral';
} {
  switch (status) {
    case 'ON_TRACK':
      return { label: 'On Track', tone: 'in' };
    case 'AT_RISK':
      return { label: 'At Risk', tone: 'warn' };
    case 'BREACHED':
      return { label: 'Breached', tone: 'out' };
    case 'MET':
      return { label: 'SLA Met', tone: 'in' };
    case 'MET_LATE':
      return { label: 'Met Late', tone: 'warn' };
    default:
      return { label: 'Best Effort', tone: 'neutral' };
  }
}

export function slaPlanTone(plan: SlaPlan, isActive: boolean): 'brand' | 'in' | 'warn' | 'neutral' {
  if (plan === 'NONE') return 'neutral';
  if (!isActive) return 'warn';
  if (plan === 'PREMIUM') return 'brand';
  return 'in';
}

export function formatSlaCountdown(
  dueAtIso: string | null,
  firstRespondedAtIso: string | null,
  slaStatus: SlaStatus
): string {
  if (slaStatus === 'NO_SLA' || !dueAtIso) return 'Best effort (no SLA clock)';
  const dueMs = new Date(dueAtIso).getTime();

  if (firstRespondedAtIso) {
    const respMs = new Date(firstRespondedAtIso).getTime();
    const diffMin = Math.round((dueMs - respMs) / 60000);
    if (diffMin >= 0) {
      return `Responded ${formatDurationMinutes(diffMin)} early`;
    }
    return `Responded ${formatDurationMinutes(Math.abs(diffMin))} late`;
  }

  const diffMin = Math.round((dueMs - Date.now()) / 60000);
  if (diffMin >= 0) {
    return `${formatDurationMinutes(diffMin)} remaining`;
  }
  return `Overdue by ${formatDurationMinutes(Math.abs(diffMin))}`;
}

export function formatDurationMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs < 24) return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
}
