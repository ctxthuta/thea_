import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronRight,
  CopyCheck,
  FileSpreadsheet,
  Layers,
  Lock,
  Percent,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Modal, StatusPill } from '@/components/ui/Primitives';
import { formatDecimalInput, formatMoney, parseDecimal } from '@/lib/format';
import type {
  AssociateDTO,
  BudgetAllocationMethod,
  BudgetPeriodType,
  BudgetVsActualReport,
  CoaAccountDTO,
  CoaCategory,
  CurrencyCode,
} from '@/types/hq';

export interface BudgetCardFormState {
  accountCode: string;
  currency: CurrencyCode;
  targetAmount: string;
  notes: string;
  budgetName: string;
  dimensionDepartment: string;
  dimensionCostCenter: string;
  dimensionProject: string;
  ownerName: string;
  allocationMethod: BudgetAllocationMethod;
}

export interface CoaCardFormState {
  code: string;
  name: string;
  category: CoaCategory;
  parentCode: string;
  description: string;
}

export const COA_CATEGORY_GROUPS: Array<{ code: string; label: string; category: CoaCategory }> = [
  { code: '1000', label: 'Assets', category: 'ASSET' },
  { code: '2000', label: 'Liabilities', category: 'LIABILITY' },
  { code: '3000', label: 'Equity', category: 'EQUITY' },
  { code: '4000', label: 'Revenue', category: 'REVENUE' },
  { code: '5000', label: 'Direct Costs (COGS)', category: 'COGS' },
  { code: '6000', label: 'Operating Expenses', category: 'OPEX' },
];

export const BUDGET_NAMES = [
  'FY2026-MASTER',
  'FY2026-OPS-REV',
  'FY2026-GROWTH',
  'Q4-REFORECAST',
] as const;

export const DEPARTMENT_DIMENSIONS = [
  'Engineering & Delivery',
  'AI & Automation',
  'Product & UI/UX',
  'Cloud & Security',
  'Growth & Sales',
  'General & Admin',
] as const;

export const COST_CENTER_DIMENSIONS = [
  'CC-GLOBAL',
  'CC-YGN',
  'CC-BKK',
  'CC-SG',
] as const;

export const ALLOCATION_METHOD_LABELS: Record<BudgetAllocationMethod, string> = {
  FIXED: 'Fixed Period Target',
  EQUAL_SPLIT: 'Equal Split (Annual / Periods)',
  PRIOR_ACTUAL: 'Prior Actual Baseline',
  MILESTONE: 'Project Milestone Linked',
  USAGE_CAP: 'Usage Ceiling Cap',
};

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function BcFastTab({
  title,
  summary,
  defaultOpen = true,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="rounded-xl border border-hq-borderDefault bg-hq-surface overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 border-b border-hq-borderSubtle bg-hq-subtle/80 px-4 py-2.5 text-left hover:bg-hq-elevated/60 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="h-4 w-4 text-hq-brandSoft shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-hq-textMuted shrink-0" />
          )}
          <span className="font-ds-display text-sm font-semibold text-hq-textPrimary">
            {title}
          </span>
        </div>
        {!open && summary && (
          <span className="font-ds-mono text-[11px] text-hq-textMuted truncate">{summary}</span>
        )}
      </button>
      {open && <div className="p-4 space-y-4">{children}</div>}
    </section>
  );
}

function convertBetweenCurrencies(
  amount: number,
  fromCurrency: CurrencyCode,
  targetCurrency: CurrencyCode,
  thbToMmkRate: number
): number {
  if (fromCurrency === targetCurrency) return amount;
  if (thbToMmkRate <= 0) return amount;
  return fromCurrency === 'THB' ? amount * thbToMmkRate : amount / thbToMmkRate;
}

export function GlBudgetCardModal({
  open,
  onClose,
  onSubmit,
  saving,
  periodType,
  periodKey,
  form,
  setForm,
  accounts,
  associates,
  budgetReport,
  balanceByCode,
  displayCurrency,
  baseCurrency,
  acyCurrency,
  thbToMmkRate,
  fiscalYearStartMonth,
  onOpenLedger,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  saving: boolean;
  periodType: BudgetPeriodType;
  periodKey: string;
  form: BudgetCardFormState;
  setForm: React.Dispatch<React.SetStateAction<BudgetCardFormState>>;
  accounts: CoaAccountDTO[];
  associates: AssociateDTO[];
  budgetReport: BudgetVsActualReport | null;
  balanceByCode: Map<string, number>;
  displayCurrency: CurrencyCode;
  baseCurrency: CurrencyCode;
  acyCurrency: CurrencyCode;
  thbToMmkRate: number;
  fiscalYearStartMonth: number;
  onOpenLedger: (accountCode: string) => void;
}) {
  const budgetableAccounts = useMemo(
    () =>
      accounts
        .filter(
          (a) =>
            a.isActive &&
            ['REVENUE', 'COGS', 'OPEX'].includes(a.category) &&
            !a.code.endsWith('000')
        )
        .sort((a, b) => a.code.localeCompare(b.code)),
    [accounts]
  );

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.code === form.accountCode) ?? budgetableAccounts[0],
    [accounts, budgetableAccounts, form.accountCode]
  );

  const existingRow = useMemo(
    () => budgetReport?.rows.find((r) => r.accountCode === form.accountCode),
    [budgetReport, form.accountCode]
  );

  const numericTarget = Math.max(0, parseDecimal(form.targetAmount));
  const lcyAmount = convertBetweenCurrencies(
    numericTarget,
    form.currency,
    baseCurrency,
    thbToMmkRate
  );
  const acyAmount = convertBetweenCurrencies(
    numericTarget,
    form.currency,
    acyCurrency,
    thbToMmkRate
  );
  const targetInDisplay = convertBetweenCurrencies(
    numericTarget,
    form.currency,
    displayCurrency,
    thbToMmkRate
  );

  const actualDisplay = existingRow ? parseDecimal(existingRow.actualBase) : 0;
  const isRevenue = selectedAccount?.category === 'REVENUE';
  const liveVariance = isRevenue
    ? actualDisplay - targetInDisplay
    : targetInDisplay - actualDisplay;
  const utilizationPct =
    targetInDisplay > 0 ? (actualDisplay / targetInDisplay) * 100 : actualDisplay > 0 ? 100 : 0;
  const utilTone: 'in' | 'warn' | 'out' =
    utilizationPct > 100 ? 'out' : utilizationPct >= 80 ? 'warn' : 'in';

  const ytdBalanceDisplay = balanceByCode.get(form.accountCode) ?? 0;
  const ytdLcy = convertBetweenCurrencies(
    ytdBalanceDisplay,
    displayCurrency,
    baseCurrency,
    thbToMmkRate
  );
  const ytdAcy = convertBetweenCurrencies(
    ytdBalanceDisplay,
    displayCurrency,
    acyCurrency,
    thbToMmkRate
  );

  const fiscalStartName = MONTH_NAMES[(fiscalYearStartMonth - 1 + 12) % 12] || 'January';
  const ownerOptions = useMemo(() => {
    const names = new Set<string>(['Thuta Tun (Controller)', 'Finance Controller']);
    for (const assoc of associates) {
      if (assoc.status === 'ACTIVE') {
        names.add(assoc.name);
      }
    }
    if (form.ownerName.trim()) names.add(form.ownerName.trim());
    return Array.from(names);
  }, [associates, form.ownerName]);

  const handleMatchActual = () => {
    if (!existingRow) return;
    const actualInChosen = convertBetweenCurrencies(
      Math.max(0, parseDecimal(existingRow.actualBase)),
      displayCurrency,
      form.currency,
      thbToMmkRate
    );
    setForm((prev) => ({
      ...prev,
      targetAmount: formatDecimalInput(actualInChosen, 2),
      allocationMethod: 'PRIOR_ACTUAL',
    }));
  };

  const handleApplyBuffer = () => {
    const next = numericTarget * 1.1;
    setForm((prev) => ({
      ...prev,
      targetAmount: formatDecimalInput(next, 2),
    }));
  };

  const handleSplitAnnual = () => {
    const divisor = periodType === 'QUARTERLY' ? 4 : 12;
    const base = numericTarget > 0 ? numericTarget : 120000;
    setForm((prev) => ({
      ...prev,
      targetAmount: formatDecimalInput(base / divisor, 2),
      allocationMethod: 'EQUAL_SPLIT',
    }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`G/L Budget Card · ${form.accountCode || 'New'} (${periodKey})`}
      subtitle={`Business Central Finance Matrix · Fiscal Year Start: ${fiscalStartName} · LCY ${baseCurrency} / ACY ${acyCurrency}`}
      maxWidthClass="max-w-5xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="hq-btn-secondary h-9 px-4 text-xs"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="budget-form"
            disabled={saving}
            className="hq-btn-primary h-9 px-5 text-xs"
          >
            {saving ? 'Saving Entry...' : 'Save Budget Card'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Business Central Command Action Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hq-borderSubtle bg-hq-subtle/80 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleMatchActual}
              disabled={!existingRow}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hq-borderDefault bg-hq-surface px-2.5 text-xs font-medium text-hq-textPrimary hover:bg-hq-elevated disabled:opacity-45"
            >
              <CopyCheck className="h-3.5 w-3.5 text-hq-brandSoft" />
              <span>Match Period Actual</span>
            </button>
            <button
              type="button"
              onClick={handleApplyBuffer}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hq-borderDefault bg-hq-surface px-2.5 text-xs font-medium text-hq-textPrimary hover:bg-hq-elevated"
            >
              <Percent className="h-3.5 w-3.5 text-hq-brandSoft" />
              <span>+10% Buffer</span>
            </button>
            <button
              type="button"
              onClick={handleSplitAnnual}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hq-borderDefault bg-hq-surface px-2.5 text-xs font-medium text-hq-textPrimary hover:bg-hq-elevated"
            >
              <Calculator className="h-3.5 w-3.5 text-hq-brandSoft" />
              <span>Divide {periodType === 'QUARTERLY' ? '÷ 4 Qtrs' : '÷ 12 Mos'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  targetAmount: '0.00',
                  notes: '',
                }))
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hq-borderDefault bg-hq-surface px-2.5 text-xs font-medium text-hq-textSecondary hover:bg-hq-elevated hover:text-hq-textPrimary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLedger(form.accountCode);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hq-brand/40 bg-hq-brand/10 px-3 text-xs font-medium text-hq-brandSoft hover:bg-hq-brand hover:text-white transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Open G/L Entries</span>
          </button>
        </div>

        {/* Business Central Card + Right FactBox Grid */}
        <form
          id="budget-form"
          onSubmit={onSubmit}
          className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start"
        >
          <div className="lg:col-span-8 space-y-4">
            {/* FastTab 1: General */}
            <BcFastTab
              title="General"
              summary={`${form.budgetName} · ${form.accountCode} · ${periodType} ${periodKey}`}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Budget Matrix Name *
                  </label>
                  <select
                    value={form.budgetName}
                    onChange={(e) => setForm({ ...form, budgetName: e.target.value })}
                    className="hq-input h-10 w-full px-3 font-ds-mono text-xs"
                  >
                    {BUDGET_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Fiscal Period Scope
                  </label>
                  <div className="flex h-10 items-center justify-between rounded-lg border border-hq-borderSubtle bg-hq-subtle px-3 font-ds-mono text-xs text-hq-textPrimary">
                    <span>
                      {periodType} · {periodKey}
                    </span>
                    <span className="text-[11px] text-hq-textMuted">
                      {budgetReport?.dateFrom && budgetReport?.dateTo
                        ? `${budgetReport.dateFrom} .. ${budgetReport.dateTo}`
                        : `FY Start: ${fiscalStartName}`}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                  G/L Account No. & Name *
                </label>
                <select
                  value={form.accountCode}
                  onChange={(e) => setForm({ ...form, accountCode: e.target.value })}
                  className="hq-input h-10 w-full px-3 text-xs"
                >
                  {budgetableAccounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.name} ({a.category})
                    </option>
                  ))}
                </select>
              </div>

              {selectedAccount && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-hq-borderSubtle bg-hq-subtle/60 px-3 py-2 font-ds-mono text-[11px]">
                  <StatusPill tone="brand">{selectedAccount.category}</StatusPill>
                  <StatusPill tone="neutral">
                    Normal: {selectedAccount.normalBalance}
                  </StatusPill>
                  <StatusPill tone={selectedAccount.isActive ? 'in' : 'neutral'}>
                    {selectedAccount.isActive ? 'Direct Posting Enabled' : 'Blocked'}
                  </StatusPill>
                  {existingRow?.version && (
                    <span className="ml-auto text-hq-textMuted">
                      Rev v{existingRow.version}
                    </span>
                  )}
                </div>
              )}
            </BcFastTab>

            {/* FastTab 2: Amounts & Multi-Currency */}
            <BcFastTab
              title="Amounts & Currency (LCY / ACY)"
              summary={`${formatDecimalInput(numericTarget, 2)} ${form.currency} · ${ALLOCATION_METHOD_LABELS[form.allocationMethod]}`}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Target Amount *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.targetAmount}
                      onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
                      placeholder="0.00"
                      className="hq-input h-10 w-full pl-3 pr-14 text-right font-ds-mono text-sm font-semibold tabular-nums"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-ds-mono text-xs text-hq-brandSoft">
                      {form.currency}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Transaction Currency *
                  </label>
                  <select
                    value={form.currency}
                    onChange={(e) =>
                      setForm({ ...form, currency: e.target.value as CurrencyCode })
                    }
                    className="hq-input h-10 w-full px-3 font-ds-mono text-xs"
                  >
                    <option value="THB">THB (LCY — Baht)</option>
                    <option value="MMK">MMK (ACY — Kyat)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Budget Allocation Method
                  </label>
                  <select
                    value={form.allocationMethod}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        allocationMethod: e.target.value as BudgetAllocationMethod,
                      })
                    }
                    className="hq-input h-10 w-full px-3 text-xs"
                  >
                    {(
                      Object.entries(ALLOCATION_METHOD_LABELS) as Array<
                        [BudgetAllocationMethod, string]
                      >
                    ).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Active Reference Exchange Rate
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-lg border border-hq-borderSubtle bg-hq-subtle px-3 font-ds-mono text-xs tabular-nums text-hq-textSecondary">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-hq-brandSoft shrink-0" />
                    <span>
                      1 {baseCurrency} = {thbToMmkRate.toFixed(2)} {acyCurrency}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dual-Currency Translation Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-hq-borderSubtle bg-hq-subtle/70 px-3.5 py-2.5">
                  <p className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    System LCY Equivalent ({baseCurrency})
                  </p>
                  <p className="mt-0.5 font-ds-mono text-sm font-semibold tabular-nums text-hq-textPrimary">
                    {formatMoney(lcyAmount, baseCurrency)}
                  </p>
                </div>
                <div className="rounded-lg border border-hq-borderSubtle bg-hq-subtle/70 px-3.5 py-2.5">
                  <p className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Additional Reporting ACY ({acyCurrency})
                  </p>
                  <p className="mt-0.5 font-ds-mono text-sm font-semibold tabular-nums text-hq-textPrimary">
                    {formatMoney(acyAmount, acyCurrency)}
                  </p>
                </div>
              </div>
            </BcFastTab>

            {/* FastTab 3: Dimensions & Governance */}
            <BcFastTab
              title="Dimensions & Governance"
              summary={`${form.dimensionDepartment || 'No Dept'} · ${form.dimensionCostCenter || 'No CC'}`}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Global Dimension 1 (Department)
                  </label>
                  <select
                    value={form.dimensionDepartment}
                    onChange={(e) =>
                      setForm({ ...form, dimensionDepartment: e.target.value })
                    }
                    className="hq-input h-10 w-full px-3 text-xs"
                  >
                    <option value="">Unassigned Department</option>
                    {DEPARTMENT_DIMENSIONS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Global Dimension 2 (Cost Center)
                  </label>
                  <select
                    value={form.dimensionCostCenter}
                    onChange={(e) =>
                      setForm({ ...form, dimensionCostCenter: e.target.value })
                    }
                    className="hq-input h-10 w-full px-3 font-ds-mono text-xs"
                  >
                    <option value="">Unassigned Cost Center</option>
                    {COST_CENTER_DIMENSIONS.map((cc) => (
                      <option key={cc} value={cc}>
                        {cc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Shortcut Dimension (Project / Pod)
                  </label>
                  <input
                    type="text"
                    value={form.dimensionProject}
                    onChange={(e) =>
                      setForm({ ...form, dimensionProject: e.target.value })
                    }
                    placeholder="e.g. Siam MedTech AI / Cross-Pod Delivery"
                    className="hq-input h-10 w-full px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Budget Owner / Approver
                  </label>
                  <select
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    className="hq-input h-10 w-full px-3 text-xs"
                  >
                    <option value="">Finance Controller</option>
                    {ownerOptions.map((owner) => (
                      <option key={owner} value={owner}>
                        {owner}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                  Justification & Control Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Sprint capacity assumptions, client milestone schedule, or cap exception notes"
                  className="hq-input w-full px-3 py-2 text-xs"
                />
              </div>
            </BcFastTab>
          </div>

          {/* Right Pane: Business Central FactBox */}
          <aside className="lg:col-span-4 space-y-3 rounded-xl border border-hq-borderDefault bg-hq-elevated/40 p-4">
            <div className="flex items-center justify-between border-b border-hq-borderSubtle pb-2.5">
              <div>
                <p className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-brandSoft">
                  FactBox · G/L Statistics
                </p>
                <h3 className="mt-0.5 font-ds-display text-sm font-semibold text-hq-textPrimary">
                  {selectedAccount
                    ? `${selectedAccount.code} · ${selectedAccount.name}`
                    : form.accountCode}
                </h3>
              </div>
              <FileSpreadsheet className="h-4 w-4 text-hq-brandSoft shrink-0" />
            </div>

            <div className="rounded-lg border border-hq-borderSubtle bg-hq-surface p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-hq-textSecondary">Proposed Target ({displayCurrency})</span>
                <span className="font-ds-mono font-semibold tabular-nums text-hq-textPrimary">
                  {formatMoney(targetInDisplay, displayCurrency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-hq-textSecondary">Posted Actual ({periodKey})</span>
                <span className="font-ds-mono tabular-nums text-hq-textSecondary">
                  {formatMoney(actualDisplay, displayCurrency)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-hq-borderSubtle pt-2 text-xs">
                <span className="font-medium text-hq-textSecondary">Projected Variance</span>
                <span
                  className={`font-ds-mono font-semibold tabular-nums ${
                    liveVariance >= 0 ? 'text-hq-in' : 'text-hq-out'
                  }`}
                >
                  {liveVariance >= 0 ? '+' : ''}
                  {formatMoney(liveVariance, displayCurrency)}
                </span>
              </div>
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between font-ds-mono text-[10px] text-hq-textMuted">
                  <span>Period Utilization</span>
                  <span>{utilizationPct.toFixed(1)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-hq-elevated">
                  <div
                    className={`h-full rounded-full transition-all ${
                      utilTone === 'out'
                        ? 'bg-hq-out'
                        : utilTone === 'warn'
                          ? 'bg-hq-warn'
                          : 'bg-hq-in'
                    }`}
                    style={{ width: `${Math.min(utilizationPct, 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-hq-borderSubtle bg-hq-surface p-3 space-y-2">
              <p className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                G/L Account Running Balance (YTD)
              </p>
              <p className="font-ds-mono text-base font-semibold tabular-nums text-hq-textPrimary">
                {formatMoney(ytdBalanceDisplay, displayCurrency)}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 font-ds-mono text-[11px] text-hq-textSecondary tabular-nums">
                <div>
                  <span className="block text-[10px] text-hq-textMuted">LCY ({baseCurrency})</span>
                  <span>{formatMoney(ytdLcy, baseCurrency)}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-hq-textMuted">ACY ({acyCurrency})</span>
                  <span>{formatMoney(ytdAcy, acyCurrency)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-hq-borderSubtle bg-hq-surface p-3 space-y-1.5 text-[11px] text-hq-textSecondary">
              <div className="flex items-center gap-1.5 font-medium text-hq-textPrimary">
                <ShieldCheck className="h-3.5 w-3.5 text-hq-brandSoft" />
                <span>Variance Policy</span>
              </div>
              <p>
                {isRevenue
                  ? 'Revenue targets track positive achievement when posted credits meet or exceed plan.'
                  : 'Direct Cost and OPEX budgets track spending ceilings against immutable posting-date FX journals.'}
              </p>
            </div>
          </aside>
        </form>
      </div>
    </Modal>
  );
}

export function GlAccountCardModal({
  open,
  onClose,
  onSubmit,
  saving,
  editingAccount,
  form,
  setForm,
  balanceByCode,
  displayCurrency,
  baseCurrency,
  acyCurrency,
  thbToMmkRate,
  fiscalYearStartMonth,
  onOpenLedger,
  onOpenBudgetForAccount,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  saving: boolean;
  editingAccount: CoaAccountDTO | null;
  form: CoaCardFormState;
  setForm: React.Dispatch<React.SetStateAction<CoaCardFormState>>;
  balanceByCode: Map<string, number>;
  displayCurrency: CurrencyCode;
  baseCurrency: CurrencyCode;
  acyCurrency: CurrencyCode;
  thbToMmkRate: number;
  fiscalYearStartMonth: number;
  onOpenLedger: (accountCode: string) => void;
  onOpenBudgetForAccount?: (accountCode: string) => void;
}) {
  const isIncomeStatement = ['REVENUE', 'COGS', 'OPEX'].includes(form.category);
  const normalBalance =
    form.category === 'ASSET' || form.category === 'COGS' || form.category === 'OPEX'
      ? 'DEBIT'
      : 'CREDIT';
  const currentBalance = editingAccount ? balanceByCode.get(editingAccount.code) ?? 0 : 0;
  const lcyBalance = convertBetweenCurrencies(
    currentBalance,
    displayCurrency,
    baseCurrency,
    thbToMmkRate
  );
  const acyBalance = convertBetweenCurrencies(
    currentBalance,
    displayCurrency,
    acyCurrency,
    thbToMmkRate
  );
  const fiscalStartName = MONTH_NAMES[(fiscalYearStartMonth - 1 + 12) % 12] || 'January';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editingAccount
          ? `G/L Account Card · ${editingAccount.code} (${editingAccount.name})`
          : 'G/L Account Card · New Posting Account'
      }
      subtitle={`Business Central Chart of Accounts · LCY: ${baseCurrency} · ACY: ${acyCurrency}`}
      maxWidthClass="max-w-5xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="hq-btn-secondary h-9 px-4 text-xs"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="coa-form"
            disabled={saving}
            className="hq-btn-primary h-9 px-5 text-xs"
          >
            {saving ? 'Saving Card...' : 'Save Account Card'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {editingAccount && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hq-borderSubtle bg-hq-subtle/80 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLedger(editingAccount.code);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hq-brand/40 bg-hq-brand/10 px-3 text-xs font-medium text-hq-brandSoft hover:bg-hq-brand hover:text-white transition-colors"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Ledger Entries</span>
              </button>
              {isIncomeStatement && !editingAccount.code.endsWith('000') && onOpenBudgetForAccount && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBudgetForAccount(editingAccount.code);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hq-borderDefault bg-hq-surface px-3 text-xs font-medium text-hq-textPrimary hover:bg-hq-elevated"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-hq-brandSoft" />
                  <span>Set Budget Target</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {editingAccount.isSystem && (
                <StatusPill tone="brand">
                  <Lock className="h-3 w-3" /> System Protected
                </StatusPill>
              )}
              <StatusPill tone={editingAccount.isActive ? 'in' : 'neutral'}>
                {editingAccount.isActive ? 'Active' : 'Archived'}
              </StatusPill>
            </div>
          </div>
        )}

        <form
          id="coa-form"
          onSubmit={onSubmit}
          className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start"
        >
          <div className="lg:col-span-8 space-y-4">
            <BcFastTab
              title="General"
              summary={`${form.code || '----'} · ${form.category} · ${normalBalance}`}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    No. (4-Digit G/L Code) *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingAccount)}
                    pattern="^[1-6]\d{3}$"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="6080"
                    className="hq-input h-10 w-full px-3 font-ds-mono text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                    Account Category *
                  </label>
                  <select
                    disabled={Boolean(editingAccount)}
                    value={form.category}
                    onChange={(e) => {
                      const cat = e.target.value as CoaCategory;
                      const grp = COA_CATEGORY_GROUPS.find((g) => g.category === cat);
                      setForm({ ...form, category: cat, parentCode: grp?.code || '' });
                    }}
                    className="hq-input h-10 w-full px-3 text-xs"
                  >
                    {COA_CATEGORY_GROUPS.map((g) => (
                      <option key={g.category} value={g.category}>
                        {g.code} — {g.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                  Account Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="AI Compute & API Credits"
                  className="hq-input h-10 w-full px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-hq-borderSubtle bg-hq-subtle px-3 py-2">
                  <span className="block font-ds-mono text-[10px] uppercase text-hq-textMuted">
                    Income / Balance
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold text-hq-textPrimary">
                    {isIncomeStatement ? 'Income Statement' : 'Balance Sheet'}
                  </span>
                </div>
                <div className="rounded-lg border border-hq-borderSubtle bg-hq-subtle px-3 py-2">
                  <span className="block font-ds-mono text-[10px] uppercase text-hq-textMuted">
                    Normal Balance
                  </span>
                  <span className="mt-0.5 block font-ds-mono text-xs font-semibold text-hq-textPrimary">
                    {normalBalance}
                  </span>
                </div>
                <div className="rounded-lg border border-hq-borderSubtle bg-hq-subtle px-3 py-2">
                  <span className="block font-ds-mono text-[10px] uppercase text-hq-textMuted">
                    Parent Summary Group
                  </span>
                  <span className="mt-0.5 block font-ds-mono text-xs font-semibold text-hq-textPrimary">
                    {form.parentCode ||
                      COA_CATEGORY_GROUPS.find((g) => g.category === form.category)?.code ||
                      '----'}
                  </span>
                </div>
              </div>
            </BcFastTab>

            <BcFastTab title="Posting & Multi-Currency Governance">
              <div>
                <label className="mb-1 block text-xs font-medium text-hq-textSecondary">
                  Posting Description & Scope
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Specify allowed journal sources, tax/FX treatment, or contractor cost scope"
                  className="hq-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-hq-borderSubtle bg-hq-subtle/70 p-3">
                  <p className="font-ds-mono text-[10px] uppercase text-hq-textMuted">
                    Currency Translation Rule
                  </p>
                  <p className="mt-1 text-hq-textSecondary">
                    All posted vouchers lock exact posting-date FX between LCY ({baseCurrency}) and
                    ACY ({acyCurrency}).
                  </p>
                </div>
                <div className="rounded-lg border border-hq-borderSubtle bg-hq-subtle/70 p-3">
                  <p className="font-ds-mono text-[10px] uppercase text-hq-textMuted">
                    Fiscal Calendar Boundary
                  </p>
                  <p className="mt-1 text-hq-textSecondary">
                    Fiscal year starts every <strong className="text-hq-textPrimary">{fiscalStartName}</strong>{' '}
                    and aggregates P&amp;L balances continuously across all journals.
                  </p>
                </div>
              </div>
            </BcFastTab>
          </div>

          <aside className="lg:col-span-4 space-y-3 rounded-xl border border-hq-borderDefault bg-hq-elevated/40 p-4">
            <div className="flex items-center justify-between border-b border-hq-borderSubtle pb-2.5">
              <div>
                <p className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-brandSoft">
                  FactBox · Account Summary
                </p>
                <h3 className="mt-0.5 font-ds-display text-sm font-semibold text-hq-textPrimary">
                  {form.code || 'New Account'}
                </h3>
              </div>
              <Layers className="h-4 w-4 text-hq-brandSoft shrink-0" />
            </div>

            <div className="rounded-lg border border-hq-borderSubtle bg-hq-surface p-3 space-y-2">
              <p className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                Running Balance ({displayCurrency})
              </p>
              <p className="font-ds-mono text-lg font-semibold tabular-nums text-hq-textPrimary">
                {formatMoney(currentBalance, displayCurrency)}
              </p>
              <div className="grid grid-cols-2 gap-2 border-t border-hq-borderSubtle pt-2 font-ds-mono text-[11px] text-hq-textSecondary tabular-nums">
                <div>
                  <span className="block text-[10px] text-hq-textMuted">LCY ({baseCurrency})</span>
                  <span>{formatMoney(lcyBalance, baseCurrency)}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-hq-textMuted">ACY ({acyCurrency})</span>
                  <span>{formatMoney(acyBalance, acyCurrency)}</span>
                </div>
              </div>
            </div>

            {editingAccount && (
              <div className="rounded-lg border border-hq-borderSubtle bg-hq-surface p-3 space-y-1.5 font-ds-mono text-[11px] text-hq-textSecondary">
                <div className="flex items-center justify-between">
                  <span className="text-hq-textMuted">Version</span>
                  <span className="text-hq-textPrimary">v{editingAccount.version}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-hq-textMuted">Account Type</span>
                  <span className="text-hq-textPrimary">
                    {editingAccount.code.endsWith('000') ? 'Group Total' : 'Direct Posting'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-hq-textMuted">Last Modified</span>
                  <span className="text-hq-textPrimary">
                    {editingAccount.updatedAt.slice(0, 10)}
                  </span>
                </div>
              </div>
            )}
          </aside>
        </form>
      </div>
    </Modal>
  );
}
