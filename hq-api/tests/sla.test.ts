import { describe, expect, test } from 'bun:test';
import {
  addCoveredMinutes,
  computeSlaStatus,
  resolveSlaTerms,
  stampTicketSla,
  type ProjectSlaDoc,
} from '../src/domain/sla';

const standard: ProjectSlaDoc = {
  plan: 'STANDARD',
  startDate: '2026-01-01',
  endDate: null,
  monthlyHours: 25,
  custom: null,
};

describe('SLA coverage windows', () => {
  test('Basic window rolls an after-hours Friday request into Monday morning', () => {
    const due = addCoveredMinutes(new Date('2026-11-27T11:00:00.000Z'), 60, 'WEEKDAY_09_18');
    expect(due.toISOString()).toBe('2026-11-30T03:00:00.000Z');
  });

  test('Standard window starts the clock when coverage next opens', () => {
    const due = addCoveredMinutes(new Date('2026-11-28T03:30:00.000Z'), 30, 'WEEKDAY_08_20');
    expect(due.toISOString()).toBe('2026-11-30T02:00:00.000Z');
  });

  test('Premium P1 runs around the clock including weekends', () => {
    const due = addCoveredMinutes(new Date('2026-11-28T20:00:00.000Z'), 15, 'ALWAYS_24X7');
    expect(due.toISOString()).toBe('2026-11-28T20:15:00.000Z');
  });
});

describe('SLA stamping', () => {
  test('Basic P3 is one full business day of coverage', () => {
    const basic: ProjectSlaDoc = { ...standard, plan: 'BASIC', monthlyHours: 10 };
    const stamp = stampTicketSla(basic, 'P3', new Date('2026-11-30T02:30:00.000Z'));
    expect(stamp.slaTargetMinutes).toBe(540);
    expect(stamp.slaDueAt?.toISOString()).toBe('2026-11-30T11:30:00.000Z');
    expect(resolveSlaTerms(basic, 'P3', new Date('2026-11-30T02:30:00.000Z'))?.targetLabel).toBe('1 business day');
  });

  test('Premium keeps P2 and P3 inside weekday hours but P1 at 24/7', () => {
    const premium: ProjectSlaDoc = { ...standard, plan: 'PREMIUM', monthlyHours: 50 };
    const at = new Date('2026-11-28T20:00:00.000Z');
    expect(resolveSlaTerms(premium, 'P1', at)?.coverageLabel).toBe('24/7');
    expect(resolveSlaTerms(premium, 'P2', at)?.coverageLabel).toBe('Mon-Fri 08:00-20:00');
    expect(resolveSlaTerms(premium, 'P1', at)?.targetMinutes).toBe(15);
    expect(resolveSlaTerms(premium, 'P2', at)?.targetMinutes).toBe(60);
    expect(resolveSlaTerms(premium, 'P3', at)?.targetMinutes).toBe(240);
  });

  test('Projects without a plan or with an expired plan fall back to best effort', () => {
    const at = new Date('2026-11-30T02:30:00.000Z');
    expect(stampTicketSla(null, 'P1', at).slaPlan).toBe('NONE');
    expect(stampTicketSla({ ...standard, plan: 'NONE' }, 'P1', at).slaDueAt).toBeNull();
    expect(stampTicketSla({ ...standard, endDate: '2026-06-30' }, 'P1', at).slaPlan).toBe('NONE');
  });
});

describe('SLA status', () => {
  const createdAt = new Date('2026-11-30T02:00:00.000Z');
  const dueAt = new Date('2026-11-30T04:00:00.000Z');

  test('Open tickets move from on track to at risk to breached', () => {
    const base = { plan: 'STANDARD' as const, dueAt, firstRespondedAt: null, createdAt };
    expect(computeSlaStatus({ ...base, now: new Date('2026-11-30T02:30:00.000Z') })).toBe('ON_TRACK');
    expect(computeSlaStatus({ ...base, now: new Date('2026-11-30T03:45:00.000Z') })).toBe('AT_RISK');
    expect(computeSlaStatus({ ...base, now: new Date('2026-11-30T04:01:00.000Z') })).toBe('BREACHED');
  });

  test('Responded tickets are met or met late and plan NONE has no SLA', () => {
    const now = new Date('2026-11-30T09:00:00.000Z');
    expect(
      computeSlaStatus({ plan: 'STANDARD', dueAt, createdAt, now, firstRespondedAt: new Date('2026-11-30T03:00:00.000Z') })
    ).toBe('MET');
    expect(
      computeSlaStatus({ plan: 'STANDARD', dueAt, createdAt, now, firstRespondedAt: new Date('2026-11-30T05:00:00.000Z') })
    ).toBe('MET_LATE');
    expect(computeSlaStatus({ plan: 'NONE', dueAt: null, createdAt, now, firstRespondedAt: null })).toBe('NO_SLA');
  });
});
