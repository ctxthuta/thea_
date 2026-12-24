import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CreditCard,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { DocumentType, PaymentPresetDTO } from '@/types/hq';
import {
  computeInvoiceTotals,
  computeReceiptTotals,
  formatDocMoney,
  getCurrencyDisplayName,
  makeZeroComplimentaryRow,
  numberToEnglishWords,
  type AnyDocumentPayload,
  type ContractPayload,
  type DocumentIssuerHeader,
  type ExtraSectionBlock,
  type InvoicePayload,
  type KeyValueField,
  type ProposalPayload,
  type ReceiptPayload,
  type SalesQuotePayload,
} from './documentSchemas';

interface PayloadEditorProps {
  docType: DocumentType;
  currency: string;
  payload: AnyDocumentPayload;
  onChange: (next: AnyDocumentPayload) => void;
  onCurrencyChange?: (nextCurrency: string) => void;
  presets: PaymentPresetDTO[];
  onOpenPresetsModal: () => void;
  onSaveAsPreset?: (draft: {
    currency: string;
    paymentMethod: string;
    accountName: string;
    accountNumber: string;
  }) => void;
}

function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-ds-display text-sm font-semibold text-hq-textPrimary">{title}</h3>
        {subtitle && <p className="text-xs text-hq-textMuted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
      {children}
    </label>
  );
}

function PresetPickerBar({
  presets,
  selectedPresetId,
  onSelectPreset,
  onClearPreset,
  onOpenPresetsModal,
  onSaveCurrent,
  showSaveCurrent,
}: {
  presets: PaymentPresetDTO[];
  selectedPresetId: string;
  onSelectPreset: (preset: PaymentPresetDTO) => void;
  onClearPreset: () => void;
  onOpenPresetsModal: () => void;
  onSaveCurrent?: () => void;
  showSaveCurrent?: boolean;
}) {
  const activePresets = presets.filter((p) => p.isActive);
  return (
    <div className="mb-4 flex flex-wrap items-end gap-2 border-l-2 border-hq-brandVibrant pl-3">
      <div className="min-w-[220px] flex-1">
        <FieldLabel>Choose Saved Payment Preset</FieldLabel>
        <select
          value={selectedPresetId}
          onChange={(e) => {
            if (!e.target.value) {
              onClearPreset();
              return;
            }
            const match = activePresets.find((p) => p.id === e.target.value);
            if (match) onSelectPreset(match);
          }}
          className="hq-input h-9 w-full px-3 text-xs"
        >
          <option value="">-- Custom / Manual Entry --</option>
          {activePresets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label} ({preset.currency} · {preset.accountNumber})
              {preset.isDefault ? ' [Default]' : ''}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        onClick={onOpenPresetsModal}
        className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
      >
        <CreditCard className="h-3.5 w-3.5" />
        Manage Presets
      </button>
      {showSaveCurrent && onSaveCurrent && (
        <button
          type="button"
          onClick={onSaveCurrent}
          className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Save as Preset
        </button>
      )}
    </div>
  );
}

function IssuerHeaderEditor({
  issuer,
  onChange,
}: {
  issuer: DocumentIssuerHeader;
  onChange: (next: DocumentIssuerHeader) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-hq-borderSubtle pt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 font-ds-mono text-[11px] uppercase tracking-wider text-hq-textSecondary hover:text-hq-textPrimary"
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        Customize Issuer Header ({issuer.brandName} · {issuer.rightContact})
      </button>
      {open && (
        <div className="mt-3 grid grid-cols-1 gap-3 border-l-2 border-hq-borderSubtle pl-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Brand Name</FieldLabel>
            <input
              type="text"
              value={issuer.brandName}
              onChange={(e) => onChange({ ...issuer, brandName: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Website Subtitle</FieldLabel>
            <input
              type="text"
              value={issuer.brandSub}
              onChange={(e) => onChange({ ...issuer, brandSub: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Right Header Title</FieldLabel>
            <input
              type="text"
              value={issuer.rightTitle}
              onChange={(e) => onChange({ ...issuer, rightTitle: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Contact Email Line</FieldLabel>
            <input
              type="text"
              value={issuer.rightContact}
              onChange={(e) => onChange({ ...issuer, rightContact: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function CustomFieldsEditor({
  extraMetaRows,
  extraSections,
  onChangeMetaRows,
  onChangeSections,
}: {
  extraMetaRows: KeyValueField[];
  extraSections: ExtraSectionBlock[];
  onChangeMetaRows: (next: KeyValueField[]) => void;
  onChangeSections: (next: ExtraSectionBlock[]) => void;
}) {
  return (
    <div className="space-y-5 border-t border-hq-borderSubtle pt-5">
      <div>
        <SectionHeading
          title="Custom Header Fields"
          subtitle="Add any custom key-value fields into the document header metadata"
          action={
            <button
              type="button"
              onClick={() => onChangeMetaRows([...extraMetaRows, { label: '', value: '' }])}
              className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Field
            </button>
          }
        />
        {extraMetaRows.length > 0 && (
          <div className="space-y-2 border-l-2 border-hq-borderSubtle pl-3">
            {extraMetaRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                <input
                  type="text"
                  placeholder="Field label (e.g. PO Number)"
                  value={row.label}
                  onChange={(e) => {
                    const next = [...extraMetaRows];
                    next[idx] = { ...row, label: e.target.value };
                    onChangeMetaRows(next);
                  }}
                  className="hq-input h-8 px-2.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Value"
                  value={row.value}
                  onChange={(e) => {
                    const next = [...extraMetaRows];
                    next[idx] = { ...row, value: e.target.value };
                    onChangeMetaRows(next);
                  }}
                  className="hq-input h-8 px-2.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onChangeMetaRows(extraMetaRows.filter((_, i) => i !== idx))}
                  className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                  aria-label="Remove custom field"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <SectionHeading
          title="Custom Additional Sections"
          subtitle="Append custom titled tables (deliverables, bank notes, regulatory specs)"
          action={
            <button
              type="button"
              onClick={() =>
                onChangeSections([
                  ...extraSections,
                  { heading: 'Additional Details', rows: [{ label: 'Item', value: '' }] },
                ])
              }
              className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Section
            </button>
          }
        />
        {extraSections.length > 0 && (
          <div className="space-y-4">
            {extraSections.map((sec, sIdx) => (
              <div key={sIdx} className="space-y-2 border-l-2 border-hq-brandVibrant pl-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) => {
                      const next = [...extraSections];
                      next[sIdx] = { ...sec, heading: e.target.value };
                      onChangeSections(next);
                    }}
                    placeholder="Section heading"
                    className="hq-input h-8 flex-1 px-2.5 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...extraSections];
                      next[sIdx] = { ...sec, rows: [...sec.rows, { label: '', value: '' }] };
                      onChangeSections(next);
                    }}
                    className="hq-btn-secondary h-8 gap-1 px-2 text-xs"
                  >
                    <Plus className="h-3 w-3" />
                    Row
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSections(extraSections.filter((_, i) => i !== sIdx))}
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                    aria-label="Remove section"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {sec.rows.map((r, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
                    <input
                      type="text"
                      placeholder="Row label"
                      value={r.label}
                      onChange={(e) => {
                        const next = [...extraSections];
                        const rows = [...sec.rows];
                        rows[rIdx] = { ...r, label: e.target.value };
                        next[sIdx] = { ...sec, rows };
                        onChangeSections(next);
                      }}
                      className="hq-input h-8 px-2.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Row value"
                      value={r.value}
                      onChange={(e) => {
                        const next = [...extraSections];
                        const rows = [...sec.rows];
                        rows[rIdx] = { ...r, value: e.target.value };
                        next[sIdx] = { ...sec, rows };
                        onChangeSections(next);
                      }}
                      className="hq-input h-8 px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...extraSections];
                        next[sIdx] = {
                          ...sec,
                          rows: sec.rows.filter((_, idx) => idx !== rIdx),
                        };
                        onChangeSections(next);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                      aria-label="Remove section row"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SignatureToggleEditor({
  showSignatures,
  leftSignerLabel,
  leftSignerSub,
  rightSignerLabel,
  rightSignerSub,
  onPatch,
}: {
  showSignatures: boolean;
  leftSignerLabel: string;
  leftSignerSub: string;
  rightSignerLabel: string;
  rightSignerSub: string;
  onPatch: (patch: {
    showSignatures?: boolean;
    leftSignerLabel?: string;
    leftSignerSub?: string;
    rightSignerLabel?: string;
    rightSignerSub?: string;
  }) => void;
}) {
  return (
    <div className="border-t border-hq-borderSubtle pt-4">
      <label className="flex cursor-pointer items-center gap-2 text-xs text-hq-textPrimary">
        <input
          type="checkbox"
          checked={showSignatures}
          onChange={(e) => onPatch({ showSignatures: e.target.checked })}
          className="h-4 w-4 accent-hq-brandVibrant"
        />
        Include Dual Signature Blocks on Print / PDF
      </label>
      {showSignatures && (
        <div className="mt-3 grid grid-cols-1 gap-3 border-l-2 border-hq-borderSubtle pl-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Left Signatory Title</FieldLabel>
            <input
              type="text"
              value={leftSignerLabel}
              onChange={(e) => onPatch({ leftSignerLabel: e.target.value })}
              className="hq-input h-8 w-full px-2.5 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Left Signatory Subtitle</FieldLabel>
            <input
              type="text"
              value={leftSignerSub}
              onChange={(e) => onPatch({ leftSignerSub: e.target.value })}
              className="hq-input h-8 w-full px-2.5 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Right Signatory Title</FieldLabel>
            <input
              type="text"
              value={rightSignerLabel}
              onChange={(e) => onPatch({ rightSignerLabel: e.target.value })}
              className="hq-input h-8 w-full px-2.5 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Right Signatory Subtitle</FieldLabel>
            <input
              type="text"
              value={rightSignerSub}
              onChange={(e) => onPatch({ rightSignerSub: e.target.value })}
              className="hq-input h-8 w-full px-2.5 text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function DocumentPayloadEditor({
  docType,
  currency,
  payload,
  onChange,
  onCurrencyChange,
  presets,
  onOpenPresetsModal,
  onSaveAsPreset,
}: PayloadEditorProps) {
  if (docType === 'INVOICE') {
    const p = payload as InvoicePayload;
    const totals = computeInvoiceTotals(p);
    const update = (patch: Partial<InvoicePayload>) => onChange({ ...p, ...patch });

    return (
      <div className="space-y-5">
        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading title="Invoice References & Status" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel>Header Status Text (Plain Text)</FieldLabel>
              <input
                type="text"
                value={p.statusLabel}
                onChange={(e) => update({ statusLabel: e.target.value })}
                placeholder="UNPAID · DUE ON RECEIPT"
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Contract / Quote Ref</FieldLabel>
              <input
                type="text"
                value={p.contractRef}
                onChange={(e) => update({ contractRef: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Milestone Stage</FieldLabel>
              <input
                type="text"
                value={p.milestoneStage}
                onChange={(e) => update({ milestoneStage: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Client Subtitle / Attention (Optional)</FieldLabel>
              <input
                type="text"
                value={p.clientSubtitle}
                onChange={(e) => update({ clientSubtitle: e.target.value })}
                placeholder="Leave blank to keep Billed To clean"
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Client Email / Contact (Optional)</FieldLabel>
              <input
                type="text"
                value={p.clientEmail}
                onChange={(e) => update({ clientEmail: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Client Address (Optional)</FieldLabel>
              <input
                type="text"
                value={p.clientAddress}
                onChange={(e) => update({ clientAddress: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Client Reg / Tax ID (Optional)</FieldLabel>
              <input
                type="text"
                value={p.clientTaxId}
                onChange={(e) => update({ clientTaxId: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Line Items"
            subtitle={`Calculated Total: ${formatDocMoney(totals.grandTotal, currency)}`}
            action={
              <button
                type="button"
                onClick={() =>
                  update({
                    items: [...p.items, { title: '', description: '', share: '', amount: '0' }],
                  })
                }
                className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line Item
              </button>
            }
          />
          <div className="space-y-3">
            {p.items.map((item, idx) => (
              <div key={idx} className="space-y-2 border-l-2 border-hq-brandVibrant pl-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.4fr_0.6fr_0.9fr_auto]">
                  <input
                    type="text"
                    placeholder="Line item title"
                    value={item.title}
                    onChange={(e) => {
                      const items = [...p.items];
                      items[idx] = { ...item, title: e.target.value };
                      update({ items });
                    }}
                    className="hq-input h-8 px-2.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    placeholder="Share (e.g. 25%)"
                    value={item.share}
                    onChange={(e) => {
                      const items = [...p.items];
                      items[idx] = { ...item, share: e.target.value };
                      update({ items });
                    }}
                    className="hq-input h-8 px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Amount"
                    value={item.amount}
                    onChange={(e) => {
                      const items = [...p.items];
                      items[idx] = { ...item, amount: e.target.value };
                      update({ items });
                    }}
                    className="hq-input h-8 px-2.5 font-ds-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (p.items.length <= 1) return;
                      update({ items: p.items.filter((_, i) => i !== idx) });
                    }}
                    disabled={p.items.length <= 1}
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out disabled:opacity-30"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  placeholder="Detailed deliverables / milestone description"
                  value={item.description}
                  onChange={(e) => {
                    const items = [...p.items];
                    items[idx] = { ...item, description: e.target.value };
                    update({ items });
                  }}
                  className="hq-input w-full px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <FieldLabel>Discount</FieldLabel>
              <input
                type="text"
                value={p.discountAmount}
                onChange={(e) => update({ discountAmount: e.target.value })}
                className="hq-input h-8 w-full px-2.5 font-ds-mono text-xs"
              />
            </div>
            <div>
              <FieldLabel>Tax Label</FieldLabel>
              <input
                type="text"
                value={p.taxLabel}
                onChange={(e) => update({ taxLabel: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Tax Amount</FieldLabel>
              <input
                type="text"
                value={p.taxAmount}
                onChange={(e) => update({ taxAmount: e.target.value })}
                className="hq-input h-8 w-full px-2.5 font-ds-mono text-xs"
              />
            </div>
            <div>
              <FieldLabel>Already Paid</FieldLabel>
              <input
                type="text"
                value={p.paidAmount}
                onChange={(e) => update({ paidAmount: e.target.value })}
                className="hq-input h-8 w-full px-2.5 font-ds-mono text-xs"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-ds-display text-sm font-semibold text-hq-textPrimary">
              Payment &amp; Settlement Instructions
            </h3>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-hq-textSecondary">
              <input
                type="checkbox"
                checked={p.showPaymentInstructions}
                onChange={(e) => update({ showPaymentInstructions: e.target.checked })}
                className="h-4 w-4 accent-hq-brandVibrant"
              />
              Show Section
            </label>
          </div>
          {p.showPaymentInstructions && (
            <>
              <PresetPickerBar
                presets={presets}
                selectedPresetId={p.presetId}
                onSelectPreset={(preset) => {
                  onCurrencyChange?.(preset.currency);
                  update({
                    presetId: preset.id,
                    currencyLabel: getCurrencyDisplayName(preset.currency),
                    paymentMethod: preset.paymentMethod,
                    accountName: preset.accountName,
                    accountNumber: preset.accountNumber,
                  });
                }}
                onClearPreset={() => update({ presetId: '' })}
                onOpenPresetsModal={onOpenPresetsModal}
                showSaveCurrent={Boolean(onSaveAsPreset)}
                onSaveCurrent={() =>
                  onSaveAsPreset?.({
                    currency,
                    paymentMethod: p.paymentMethod,
                    accountName: p.accountName,
                    accountNumber: p.accountNumber,
                  })
                }
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel>Currency Display Label</FieldLabel>
                  <input
                    type="text"
                    value={p.currencyLabel}
                    onChange={(e) => update({ currencyLabel: e.target.value })}
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <FieldLabel>Payment Method</FieldLabel>
                  <input
                    type="text"
                    value={p.paymentMethod}
                    onChange={(e) => update({ paymentMethod: e.target.value, presetId: '' })}
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <FieldLabel>Account Name</FieldLabel>
                  <input
                    type="text"
                    value={p.accountName}
                    onChange={(e) => update({ accountName: e.target.value, presetId: '' })}
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <FieldLabel>Account / Phone Number</FieldLabel>
                  <input
                    type="text"
                    value={p.accountNumber}
                    onChange={(e) => update({ accountNumber: e.target.value, presetId: '' })}
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel>Transfer Remark / Suffix Note (Optional)</FieldLabel>
                  <input
                    type="text"
                    value={p.transferNote}
                    onChange={(e) => update({ transferNote: e.target.value })}
                    placeholder="e.g. Reference: INV-2026-0135"
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Invoice Terms"
            action={
              <button
                type="button"
                onClick={() => update({ terms: [...p.terms, ''] })}
                className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Term
              </button>
            }
          />
          <div className="space-y-2">
            {p.terms.map((t, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={t}
                  onChange={(e) => {
                    const terms = [...p.terms];
                    terms[idx] = e.target.value;
                    update({ terms });
                  }}
                  className="hq-input h-8 flex-1 px-2.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => update({ terms: p.terms.filter((_, i) => i !== idx) })}
                  className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                  aria-label="Remove term"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-hq-textPrimary">
            <input
              type="checkbox"
              checked={p.showNotesSection}
              onChange={(e) => update({ showNotesSection: e.target.checked })}
              className="h-4 w-4 accent-hq-brandVibrant"
            />
            Include Optional Notes Section
          </label>
          {p.showNotesSection && (
            <div className="mt-2 space-y-2 border-l-2 border-hq-borderSubtle pl-3">
              <input
                type="text"
                value={p.notesHeading}
                onChange={(e) => update({ notesHeading: e.target.value })}
                placeholder="Notes Heading"
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <textarea
                rows={2}
                value={p.notesBody}
                onChange={(e) => update({ notesBody: e.target.value })}
                placeholder="Notes content"
                className="hq-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>
          )}
        </div>

        <SignatureToggleEditor
          showSignatures={p.showSignatures}
          leftSignerLabel={p.leftSignerLabel}
          leftSignerSub={p.leftSignerSub}
          rightSignerLabel={p.rightSignerLabel}
          rightSignerSub={p.rightSignerSub}
          onPatch={(patch) => update(patch)}
        />

        <CustomFieldsEditor
          extraMetaRows={p.extraMetaRows}
          extraSections={p.extraSections}
          onChangeMetaRows={(extraMetaRows) => update({ extraMetaRows })}
          onChangeSections={(extraSections) => update({ extraSections })}
        />

        <IssuerHeaderEditor issuer={p.issuer} onChange={(issuer) => update({ issuer })} />
      </div>
    );
  }

  if (docType === 'RECEIPT') {
    const p = payload as ReceiptPayload;
    const totals = computeReceiptTotals(p);
    const update = (patch: Partial<ReceiptPayload>) => onChange({ ...p, ...patch });

    return (
      <div className="space-y-5">
        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading title="Receipt References & Dates" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <FieldLabel>Status Text (Plain Text)</FieldLabel>
              <input
                type="text"
                value={p.statusLabel}
                onChange={(e) => update({ statusLabel: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Payment Date</FieldLabel>
              <input
                type="date"
                value={p.paymentDate}
                onChange={(e) => update({ paymentDate: e.target.value })}
                className="hq-input h-9 w-full px-3 font-ds-mono text-xs"
              />
            </div>
            <div>
              <FieldLabel>Invoice Reference</FieldLabel>
              <input
                type="text"
                value={p.invoiceRef}
                onChange={(e) => update({ invoiceRef: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Contract / Quote Ref</FieldLabel>
              <input
                type="text"
                value={p.contractRef}
                onChange={(e) => update({ contractRef: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-hq-textPrimary">
              <input
                type="checkbox"
                checked={p.customAmountInWords}
                onChange={(e) =>
                  update({
                    customAmountInWords: e.target.checked,
                    amountInWords: e.target.checked
                      ? p.amountInWords || numberToEnglishWords(totals.paidThisReceiptTotal, currency)
                      : '',
                  })
                }
                className="h-4 w-4 accent-hq-brandVibrant"
              />
              Override auto-generated Amount in Words
            </label>
            {p.customAmountInWords && (
              <input
                type="text"
                value={p.amountInWords}
                onChange={(e) => update({ amountInWords: e.target.value })}
                className="hq-input mt-2 h-9 w-full px-3 text-xs"
              />
            )}
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Payment Allocation Rows"
            subtitle={`Paid This Receipt: ${formatDocMoney(totals.paidThisReceiptTotal, currency)}`}
            action={
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => update({ rows: [...p.rows, makeZeroComplimentaryRow()] })}
                  className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  + 0 Complimentary Row
                </button>
                <button
                  type="button"
                  onClick={() =>
                    update({
                      rows: [
                        ...p.rows,
                        {
                          title: '',
                          description: '',
                          billedAmount: '0',
                          previouslyPaid: '0',
                          paidThisReceipt: '0',
                          balanceLeft: '0',
                        },
                      ],
                    })
                  }
                  className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Row
                </button>
              </div>
            }
          />
          <div className="space-y-3">
            {p.rows.map((row, idx) => (
              <div key={idx} className="space-y-2 border-l-2 border-hq-brandVibrant pl-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Item / Milestone title"
                    value={row.title}
                    onChange={(e) => {
                      const rows = [...p.rows];
                      rows[idx] = { ...row, title: e.target.value };
                      update({ rows });
                    }}
                    className="hq-input h-8 flex-1 px-2.5 text-xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (p.rows.length <= 1) return;
                      update({ rows: p.rows.filter((_, i) => i !== idx) });
                    }}
                    disabled={p.rows.length <= 1}
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out disabled:opacity-30"
                    aria-label="Remove row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Description"
                  value={row.description}
                  onChange={(e) => {
                    const rows = [...p.rows];
                    rows[idx] = { ...row, description: e.target.value };
                    update({ rows });
                  }}
                  className="hq-input h-8 w-full px-2.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <FieldLabel>Billed</FieldLabel>
                    <input
                      type="text"
                      value={row.billedAmount}
                      onChange={(e) => {
                        const rows = [...p.rows];
                        rows[idx] = { ...row, billedAmount: e.target.value };
                        update({ rows });
                      }}
                      className="hq-input h-8 w-full px-2 font-ds-mono text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel>Prev. Paid</FieldLabel>
                    <input
                      type="text"
                      value={row.previouslyPaid}
                      onChange={(e) => {
                        const rows = [...p.rows];
                        rows[idx] = { ...row, previouslyPaid: e.target.value };
                        update({ rows });
                      }}
                      className="hq-input h-8 w-full px-2 font-ds-mono text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel>Paid Now</FieldLabel>
                    <input
                      type="text"
                      value={row.paidThisReceipt}
                      onChange={(e) => {
                        const rows = [...p.rows];
                        rows[idx] = { ...row, paidThisReceipt: e.target.value };
                        update({ rows });
                      }}
                      className="hq-input h-8 w-full px-2 font-ds-mono text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel>Balance Left</FieldLabel>
                    <input
                      type="text"
                      value={row.balanceLeft}
                      onChange={(e) => {
                        const rows = [...p.rows];
                        rows[idx] = { ...row, balanceLeft: e.target.value };
                        update({ rows });
                      }}
                      className="hq-input h-8 w-full px-2 font-ds-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading title="Settlement Details" />
          <PresetPickerBar
            presets={presets}
            selectedPresetId={p.presetId}
            onSelectPreset={(preset) => {
              onCurrencyChange?.(preset.currency);
              update({
                presetId: preset.id,
                currencyLabel: getCurrencyDisplayName(preset.currency),
                paymentMethod: preset.paymentMethod,
                accountName: preset.accountName,
                accountNumber: preset.accountNumber,
              });
            }}
            onClearPreset={() => update({ presetId: '' })}
            onOpenPresetsModal={onOpenPresetsModal}
            showSaveCurrent={Boolean(onSaveAsPreset)}
            onSaveCurrent={() =>
              onSaveAsPreset?.({
                currency,
                paymentMethod: p.paymentMethod,
                accountName: p.accountName,
                accountNumber: p.accountNumber,
              })
            }
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Currency Label</FieldLabel>
              <input
                type="text"
                value={p.currencyLabel}
                onChange={(e) => update({ currencyLabel: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Payment Method</FieldLabel>
              <input
                type="text"
                value={p.paymentMethod}
                onChange={(e) => update({ paymentMethod: e.target.value, presetId: '' })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Account Name</FieldLabel>
              <input
                type="text"
                value={p.accountName}
                onChange={(e) => update({ accountName: e.target.value, presetId: '' })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Account / Phone Number</FieldLabel>
              <input
                type="text"
                value={p.accountNumber}
                onChange={(e) => update({ accountNumber: e.target.value, presetId: '' })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
          </div>

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-hq-textSecondary">
            <input
              type="checkbox"
              checked={p.showTransactionRef}
              onChange={(e) => update({ showTransactionRef: e.target.checked })}
              className="h-4 w-4 accent-hq-brandVibrant"
            />
            Include Optional Transaction Reference Row
          </label>
          {p.showTransactionRef && (
            <input
              type="text"
              value={p.transactionRef}
              onChange={(e) => update({ transactionRef: e.target.value })}
              placeholder="Transaction Reference / Slip ID"
              className="hq-input mt-2 h-8 w-full px-3 text-xs"
            />
          )}

          <div className="mt-3">
            <FieldLabel>Acknowledgement Note</FieldLabel>
            <textarea
              rows={2}
              value={p.acknowledgementNote}
              onChange={(e) => update({ acknowledgementNote: e.target.value })}
              className="hq-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>

        <SignatureToggleEditor
          showSignatures={p.showSignatures}
          leftSignerLabel={p.leftSignerLabel}
          leftSignerSub={p.leftSignerSub}
          rightSignerLabel={p.rightSignerLabel}
          rightSignerSub={p.rightSignerSub}
          onPatch={(patch) => update(patch)}
        />

        <CustomFieldsEditor
          extraMetaRows={p.extraMetaRows}
          extraSections={p.extraSections}
          onChangeMetaRows={(extraMetaRows) => update({ extraMetaRows })}
          onChangeSections={(extraSections) => update({ extraSections })}
        />

        <IssuerHeaderEditor issuer={p.issuer} onChange={(issuer) => update({ issuer })} />
      </div>
    );
  }

  if (docType === 'CONTRACT') {
    const p = payload as ContractPayload;
    const update = (patch: Partial<ContractPayload>) => onChange({ ...p, ...patch });

    return (
      <div className="space-y-5">
        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading title="Agreement Header & Summary Metadata" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Header Eyebrow</FieldLabel>
              <input
                type="text"
                value={p.headerBadge}
                onChange={(e) => update({ headerBadge: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Quotation Reference</FieldLabel>
              <input
                type="text"
                value={p.quoteRef}
                onChange={(e) => update({ quoteRef: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Document Main Heading</FieldLabel>
              <input
                type="text"
                value={p.documentHeading}
                onChange={(e) => update({ documentHeading: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Project Subtitle</FieldLabel>
              <input
                type="text"
                value={p.projectSubtitle}
                onChange={(e) => update({ projectSubtitle: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Product / Solution Name</FieldLabel>
              <input
                type="text"
                value={p.productName}
                onChange={(e) => update({ productName: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Total Contract Price Label</FieldLabel>
              <input
                type="text"
                value={p.totalPriceLabel}
                onChange={(e) => update({ totalPriceLabel: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Governing Law</FieldLabel>
              <input
                type="text"
                value={p.governingLaw}
                onChange={(e) => update({ governingLaw: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Prepared For Summary Line</FieldLabel>
              <input
                type="text"
                value={p.preparedForLine}
                onChange={(e) => update({ preparedForLine: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading title="Contracting Parties" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 border-l-2 border-hq-brandVibrant pl-3">
              <div className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-brandSoft">
                First Party (Service Provider)
              </div>
              <input
                type="text"
                placeholder="Authorized Representative"
                value={p.firstPartyRep}
                onChange={(e) => update({ firstPartyRep: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Trade Name"
                value={p.firstPartyTradeName}
                onChange={(e) => update({ firstPartyTradeName: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Role"
                value={p.firstPartyRole}
                onChange={(e) => update({ firstPartyRole: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="NRC / ID No. (Optional)"
                value={p.firstPartyIdNo}
                onChange={(e) => update({ firstPartyIdNo: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Contact Line"
                value={p.firstPartyContact}
                onChange={(e) => update({ firstPartyContact: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
            </div>

            <div className="space-y-2 border-l-2 border-hq-borderSubtle pl-3">
              <div className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                Second Party (Client)
              </div>
              <input
                type="text"
                placeholder="Client Legal Name"
                value={p.secondPartyLegalName}
                onChange={(e) => update({ secondPartyLegalName: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Authorized Rep & Title"
                value={p.secondPartyRepTitle}
                onChange={(e) => update({ secondPartyRepTitle: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Business / License No. (Optional)"
                value={p.secondPartyLicenseNo}
                onChange={(e) => update({ secondPartyLicenseNo: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Client Short Name"
                value={p.secondPartyShortName}
                onChange={(e) => update({ secondPartyShortName: e.target.value })}
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Contract Clauses"
            action={
              <button
                type="button"
                onClick={() => update({ clauses: [...p.clauses, { title: '', body: '' }] })}
                className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Clause
              </button>
            }
          />
          <div className="space-y-3">
            {p.clauses.map((c, idx) => (
              <div key={idx} className="space-y-2 border-l-2 border-hq-borderSubtle pl-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={c.title}
                    onChange={(e) => {
                      const clauses = [...p.clauses];
                      clauses[idx] = { ...c, title: e.target.value };
                      update({ clauses });
                    }}
                    placeholder="Clause heading"
                    className="hq-input h-8 flex-1 px-2.5 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => update({ clauses: p.clauses.filter((_, i) => i !== idx) })}
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                    aria-label="Remove clause"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={c.body}
                  onChange={(e) => {
                    const clauses = [...p.clauses];
                    clauses[idx] = { ...c, body: e.target.value };
                    update({ clauses });
                  }}
                  className="hq-input w-full px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Schedule A — Workstreams & Specs"
            action={
              <button
                type="button"
                onClick={() =>
                  update({
                    scheduleA: [...p.scheduleA, { workstream: '', specs: '', sourceRef: '' }],
                  })
                }
                className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Workstream
              </button>
            }
          />
          <div className="space-y-2">
            {p.scheduleA.map((row, idx) => (
              <div key={idx} className="space-y-2 border-l-2 border-hq-brandVibrant pl-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Workstream / Module"
                    value={row.workstream}
                    onChange={(e) => {
                      const scheduleA = [...p.scheduleA];
                      scheduleA[idx] = { ...row, workstream: e.target.value };
                      update({ scheduleA });
                    }}
                    className="hq-input h-8 flex-1 px-2.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    placeholder="Source Ref"
                    value={row.sourceRef}
                    onChange={(e) => {
                      const scheduleA = [...p.scheduleA];
                      scheduleA[idx] = { ...row, sourceRef: e.target.value };
                      update({ scheduleA });
                    }}
                    className="hq-input h-8 w-36 px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => update({ scheduleA: p.scheduleA.filter((_, i) => i !== idx) })}
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                    aria-label="Remove Schedule A row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  placeholder="Functional & Technical Specifications"
                  value={row.specs}
                  onChange={(e) => {
                    const scheduleA = [...p.scheduleA];
                    scheduleA[idx] = { ...row, specs: e.target.value };
                    update({ scheduleA });
                  }}
                  className="hq-input w-full px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Schedule B — Payment Milestones"
            action={
              <button
                type="button"
                onClick={() =>
                  update({
                    scheduleB: [
                      ...p.scheduleB,
                      { phase: '', triggerScope: '', share: '', amount: '0' },
                    ],
                  })
                }
                className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Milestone
              </button>
            }
          />
          <div className="space-y-2">
            {p.scheduleB.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 border-l-2 border-hq-brandVibrant pl-3 sm:grid-cols-[1fr_1.4fr_0.5fr_0.8fr_auto]"
              >
                <input
                  type="text"
                  placeholder="Phase"
                  value={row.phase}
                  onChange={(e) => {
                    const scheduleB = [...p.scheduleB];
                    scheduleB[idx] = { ...row, phase: e.target.value };
                    update({ scheduleB });
                  }}
                  className="hq-input h-8 px-2.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Milestone Trigger & Scope"
                  value={row.triggerScope}
                  onChange={(e) => {
                    const scheduleB = [...p.scheduleB];
                    scheduleB[idx] = { ...row, triggerScope: e.target.value };
                    update({ scheduleB });
                  }}
                  className="hq-input h-8 px-2.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Share"
                  value={row.share}
                  onChange={(e) => {
                    const scheduleB = [...p.scheduleB];
                    scheduleB[idx] = { ...row, share: e.target.value };
                    update({ scheduleB });
                  }}
                  className="hq-input h-8 px-2.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Amount"
                  value={row.amount}
                  onChange={(e) => {
                    const scheduleB = [...p.scheduleB];
                    scheduleB[idx] = { ...row, amount: e.target.value };
                    update({ scheduleB });
                  }}
                  className="hq-input h-8 px-2.5 font-ds-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => update({ scheduleB: p.scheduleB.filter((_, i) => i !== idx) })}
                  className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                  aria-label="Remove Schedule B row"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <SignatureToggleEditor
          showSignatures={p.showSignatures}
          leftSignerLabel={p.leftSignerLabel}
          leftSignerSub={p.leftSignerSub}
          rightSignerLabel={p.rightSignerLabel}
          rightSignerSub={p.rightSignerSub}
          onPatch={(patch) => update(patch)}
        />

        <CustomFieldsEditor
          extraMetaRows={p.extraMetaRows}
          extraSections={p.extraSections}
          onChangeMetaRows={(extraMetaRows) => update({ extraMetaRows })}
          onChangeSections={(extraSections) => update({ extraSections })}
        />

        <IssuerHeaderEditor issuer={p.issuer} onChange={(issuer) => update({ issuer })} />
      </div>
    );
  }

  if (docType === 'SALES_QUOTE') {
    const p = payload as SalesQuotePayload;
    const totalQuote = p.phases.reduce(
      (s, r) => s + (Number.parseFloat(String(r.amount).replace(/,/g, '') || '0') || 0),
      0
    );
    const update = (patch: Partial<SalesQuotePayload>) => onChange({ ...p, ...patch });

    return (
      <div className="space-y-5">
        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading title="Sales Quote Header & Expiry" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Document Heading</FieldLabel>
              <input
                type="text"
                value={p.headingTitle}
                onChange={(e) => update({ headingTitle: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Status Text (Plain Text)</FieldLabel>
              <input
                type="text"
                value={p.statusLabel}
                onChange={(e) => update({ statusLabel: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Expiry Date (EXP. DATE)</FieldLabel>
              <input
                type="date"
                value={p.validUntil}
                onChange={(e) => update({ validUntil: e.target.value })}
                className="hq-input h-9 w-full px-3 font-ds-mono text-xs"
              />
            </div>
            <div>
              <FieldLabel>Linked Proposal Reference (Optional)</FieldLabel>
              <input
                type="text"
                value={p.proposalRef}
                onChange={(e) => update({ proposalRef: e.target.value })}
                placeholder="e.g. PROP-2026-0001"
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Prepared For Attention (Optional)</FieldLabel>
              <input
                type="text"
                value={p.preparedForAttention}
                onChange={(e) => update({ preparedForAttention: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
            <div>
              <FieldLabel>Client Address (Optional)</FieldLabel>
              <input
                type="text"
                value={p.preparedForAddress}
                onChange={(e) => update({ preparedForAddress: e.target.value })}
                className="hq-input h-9 w-full px-3 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Quotation Phases & Pricing Table"
            subtitle={`Quote Total: ${formatDocMoney(totalQuote, currency)}`}
            action={
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-hq-textSecondary">
                  <input
                    type="checkbox"
                    checked={p.showEffortColumns}
                    onChange={(e) => update({ showEffortColumns: e.target.checked })}
                    className="h-3.5 w-3.5 accent-hq-brandVibrant"
                  />
                  Show Effort &amp; Rate Columns
                </label>
                <button
                  type="button"
                  onClick={() =>
                    update({
                      phases: [
                        ...p.phases,
                        { phase: '', description: '', effortHours: '-', rate: '-', amount: '0' },
                      ],
                    })
                  }
                  className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Phase
                </button>
              </div>
            }
          />
          <div className="space-y-3">
            {p.phases.map((row, idx) => (
              <div key={idx} className="space-y-2 border-l-2 border-hq-brandVibrant pl-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.5fr_0.7fr_0.7fr_0.9fr_auto]">
                  <input
                    type="text"
                    placeholder="Phase / Deliverable"
                    value={row.phase}
                    onChange={(e) => {
                      const phases = [...p.phases];
                      phases[idx] = { ...row, phase: e.target.value };
                      update({ phases });
                    }}
                    className="hq-input h-8 px-2.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    placeholder="Effort (e.g. 40 hrs)"
                    value={row.effortHours}
                    onChange={(e) => {
                      const phases = [...p.phases];
                      phases[idx] = { ...row, effortHours: e.target.value };
                      update({ phases });
                    }}
                    className="hq-input h-8 px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Rate (e.g. $25)"
                    value={row.rate}
                    onChange={(e) => {
                      const phases = [...p.phases];
                      phases[idx] = { ...row, rate: e.target.value };
                      update({ phases });
                    }}
                    className="hq-input h-8 px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Total Amount"
                    value={row.amount}
                    onChange={(e) => {
                      const phases = [...p.phases];
                      phases[idx] = { ...row, amount: e.target.value };
                      update({ phases });
                    }}
                    className="hq-input h-8 px-2.5 font-ds-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => update({ phases: p.phases.filter((_, i) => i !== idx) })}
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                    aria-label="Remove phase"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  placeholder="Phase scope / deliverables description"
                  value={row.description}
                  onChange={(e) => {
                    const phases = [...p.phases];
                    phases[idx] = { ...row, description: e.target.value };
                    update({ phases });
                  }}
                  className="hq-input w-full px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <div className="mb-3 flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-hq-textPrimary">
              <input
                type="checkbox"
                checked={p.showComplimentary}
                onChange={(e) => update({ showComplimentary: e.target.checked })}
                className="h-4 w-4 accent-hq-brandVibrant"
              />
              Include Complimentary Items &amp; Services Section
            </label>
            {p.showComplimentary && (
              <button
                type="button"
                onClick={() =>
                  update({
                    complimentaryItems: [...p.complimentaryItems, { item: '', details: '' }],
                  })
                }
                className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Complimentary Item
              </button>
            )}
          </div>
          {p.showComplimentary && (
            <div className="space-y-2 border-l-2 border-hq-borderSubtle pl-3">
              <input
                type="text"
                value={p.complimentaryConditionNote}
                onChange={(e) => update({ complimentaryConditionNote: e.target.value })}
                placeholder="Condition note (before expiry date)"
                className="hq-input h-8 w-full px-2.5 text-xs"
              />
              {p.complimentaryItems.map((c, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[0.8fr_1.8fr_auto]">
                  <input
                    type="text"
                    placeholder="Item"
                    value={c.item}
                    onChange={(e) => {
                      const complimentaryItems = [...p.complimentaryItems];
                      complimentaryItems[idx] = { ...c, item: e.target.value };
                      update({ complimentaryItems });
                    }}
                    className="hq-input h-8 px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Details"
                    value={c.details}
                    onChange={(e) => {
                      const complimentaryItems = [...p.complimentaryItems];
                      complimentaryItems[idx] = { ...c, details: e.target.value };
                      update({ complimentaryItems });
                    }}
                    className="hq-input h-8 px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        complimentaryItems: p.complimentaryItems.filter((_, i) => i !== idx),
                      })
                    }
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                    aria-label="Remove complimentary item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <SectionHeading
            title="Quotation Terms & Conditions"
            action={
              <button
                type="button"
                onClick={() => update({ terms: [...p.terms, { title: '', body: '' }] })}
                className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Clause
              </button>
            }
          />
          <div className="space-y-2.5">
            {p.terms.map((t, idx) => (
              <div key={idx} className="space-y-1.5 border-l-2 border-hq-borderSubtle pl-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={t.title}
                    onChange={(e) => {
                      const terms = [...p.terms];
                      terms[idx] = { ...t, title: e.target.value };
                      update({ terms });
                    }}
                    placeholder="Clause heading (e.g. 1. Delivery Timeline)"
                    className="hq-input h-8 flex-1 px-2.5 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => update({ terms: p.terms.filter((_, i) => i !== idx) })}
                    className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                    aria-label="Remove quote term"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={t.body}
                  onChange={(e) => {
                    const terms = [...p.terms];
                    terms[idx] = { ...t, body: e.target.value };
                    update({ terms });
                  }}
                  className="hq-input w-full px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-hq-textPrimary">
            <input
              type="checkbox"
              checked={p.showAcceptanceBlock}
              onChange={(e) => update({ showAcceptanceBlock: e.target.checked })}
              className="h-4 w-4 accent-hq-brandVibrant"
            />
            Include &ldquo;AGREED AND ACCEPTED: NAME / TITLE / DATE&rdquo; Sign-Off Row
          </label>
        </div>

        <div className="border-t border-hq-borderSubtle pt-5">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-hq-textPrimary">
            <input
              type="checkbox"
              checked={p.showPaymentInstructions}
              onChange={(e) => update({ showPaymentInstructions: e.target.checked })}
              className="h-4 w-4 accent-hq-brandVibrant"
            />
            Include Payment Preset Details on Sales Quote
          </label>
          {p.showPaymentInstructions && (
            <div className="mt-3">
              <PresetPickerBar
                presets={presets}
                selectedPresetId={p.presetId}
                onSelectPreset={(preset) => {
                  onCurrencyChange?.(preset.currency);
                  update({
                    presetId: preset.id,
                    currencyLabel: getCurrencyDisplayName(preset.currency),
                    paymentMethod: preset.paymentMethod,
                    accountName: preset.accountName,
                    accountNumber: preset.accountNumber,
                  });
                }}
                onClearPreset={() => update({ presetId: '' })}
                onOpenPresetsModal={onOpenPresetsModal}
              />
            </div>
          )}
        </div>

        <SignatureToggleEditor
          showSignatures={p.showSignatures}
          leftSignerLabel={p.leftSignerLabel}
          leftSignerSub={p.leftSignerSub}
          rightSignerLabel={p.rightSignerLabel}
          rightSignerSub={p.rightSignerSub}
          onPatch={(patch) => update(patch)}
        />

        <CustomFieldsEditor
          extraMetaRows={p.extraMetaRows}
          extraSections={p.extraSections}
          onChangeMetaRows={(extraMetaRows) => update({ extraMetaRows })}
          onChangeSections={(extraSections) => update({ extraSections })}
        />

        <IssuerHeaderEditor issuer={p.issuer} onChange={(issuer) => update({ issuer })} />
      </div>
    );
  }

  // TECHNICAL PROPOSAL (separate from commercial Sales Quote pricing)
  const p = payload as ProposalPayload;
  const update = (patch: Partial<ProposalPayload>) => onChange({ ...p, ...patch });

  return (
    <div className="space-y-5">
      <div className="border-t border-hq-borderSubtle pt-5">
        <SectionHeading title="Project Proposal Header & Overview" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Proposal Heading</FieldLabel>
            <input
              type="text"
              value={p.headingTitle}
              onChange={(e) => update({ headingTitle: e.target.value })}
              placeholder="e.g. LIS EXTENSION PROPOSAL"
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Product / System Name</FieldLabel>
            <input
              type="text"
              value={p.productSubtitle}
              onChange={(e) => update({ productSubtitle: e.target.value })}
              placeholder="e.g. SPECIMENX"
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Prepared By</FieldLabel>
            <input
              type="text"
              value={p.preparedBy}
              onChange={(e) => update({ preparedBy: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Header Status Text (Optional)</FieldLabel>
            <input
              type="text"
              value={p.statusLabel}
              onChange={(e) => update({ statusLabel: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Prepared For Attention (Optional)</FieldLabel>
            <input
              type="text"
              value={p.preparedForAttention}
              onChange={(e) => update({ preparedForAttention: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div>
            <FieldLabel>Client Address / Facility (Optional)</FieldLabel>
            <input
              type="text"
              value={p.preparedForAddress}
              onChange={(e) => update({ preparedForAddress: e.target.value })}
              className="hq-input h-9 w-full px-3 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>Project Overview Narrative</FieldLabel>
            <textarea
              rows={3}
              value={p.executiveSummary}
              onChange={(e) => update({ executiveSummary: e.target.value })}
              className="hq-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-hq-borderSubtle pt-5">
        <SectionHeading
          title="Delivery Phases (Technical Scope Overview)"
          subtitle="Matches technical Proposal format (pricing stays separate inside Sales Quote)"
          action={
            <button
              type="button"
              onClick={() =>
                update({
                  deliveryPhases: [...p.deliveryPhases, { phase: '', deliverables: '' }],
                })
              }
              className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Phase
            </button>
          }
        />
        <div className="space-y-2.5">
          {p.deliveryPhases.map((row, idx) => (
            <div key={idx} className="space-y-1.5 border-l-2 border-hq-brandVibrant pl-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Phase (e.g. Phase 1)"
                  value={row.phase}
                  onChange={(e) => {
                    const deliveryPhases = [...p.deliveryPhases];
                    deliveryPhases[idx] = { ...row, phase: e.target.value };
                    update({ deliveryPhases });
                  }}
                  className="hq-input h-8 flex-1 px-2.5 text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() =>
                    update({ deliveryPhases: p.deliveryPhases.filter((_, i) => i !== idx) })
                  }
                  className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                  aria-label="Remove delivery phase"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                placeholder="Deliverables summary"
                value={row.deliverables}
                onChange={(e) => {
                  const deliveryPhases = [...p.deliveryPhases];
                  deliveryPhases[idx] = { ...row, deliverables: e.target.value };
                  update({ deliveryPhases });
                }}
                className="hq-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-hq-borderSubtle pt-5">
        <SectionHeading
          title="Scope of Work & Delivery Sections"
          action={
            <button
              type="button"
              onClick={() =>
                update({
                  sectionGroups: [
                    ...p.sectionGroups,
                    {
                      groupHeading: 'ADDITIONAL SCOPE',
                      sections: [
                        { sectionTitle: 'New Section', items: [{ lead: '', body: '' }] },
                      ],
                    },
                  ],
                })
              }
              className="hq-btn-secondary h-8 gap-1 px-2.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Group
            </button>
          }
        />

        <div className="space-y-5">
          {p.sectionGroups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-3 border-l-2 border-hq-brandVibrant pl-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={group.groupHeading}
                  onChange={(e) => {
                    const sectionGroups = [...p.sectionGroups];
                    sectionGroups[gIdx] = { ...group, groupHeading: e.target.value };
                    update({ sectionGroups });
                  }}
                  placeholder="Group heading (e.g. SCOPE OF WORK)"
                  className="hq-input h-8 flex-1 px-2.5 font-ds-mono text-xs uppercase"
                />
                <button
                  type="button"
                  onClick={() => {
                    const sectionGroups = [...p.sectionGroups];
                    sectionGroups[gIdx] = {
                      ...group,
                      sections: [
                        ...group.sections,
                        { sectionTitle: '', items: [{ lead: '', body: '' }] },
                      ],
                    };
                    update({ sectionGroups });
                  }}
                  className="hq-btn-secondary h-8 gap-1 px-2 text-xs"
                >
                  <Plus className="h-3 w-3" />
                  Section
                </button>
                <button
                  type="button"
                  onClick={() =>
                    update({ sectionGroups: p.sectionGroups.filter((_, i) => i !== gIdx) })
                  }
                  className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                  aria-label="Remove group"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {group.sections.map((sec, sIdx) => (
                <div key={sIdx} className="space-y-2 border-l-2 border-hq-borderSubtle pl-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={sec.sectionTitle}
                      onChange={(e) => {
                        const sectionGroups = [...p.sectionGroups];
                        const sections = [...group.sections];
                        sections[sIdx] = { ...sec, sectionTitle: e.target.value };
                        sectionGroups[gIdx] = { ...group, sections };
                        update({ sectionGroups });
                      }}
                      placeholder="Section title (e.g. 1. Catalog and voucher workflows)"
                      className="hq-input h-8 flex-1 px-2.5 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const sectionGroups = [...p.sectionGroups];
                        const sections = [...group.sections];
                        sections[sIdx] = {
                          ...sec,
                          items: [...sec.items, { lead: '', body: '' }],
                        };
                        sectionGroups[gIdx] = { ...group, sections };
                        update({ sectionGroups });
                      }}
                      className="hq-btn-secondary h-8 gap-1 px-2 text-xs"
                    >
                      <Plus className="h-3 w-3" />
                      Item
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const sectionGroups = [...p.sectionGroups];
                        sectionGroups[gIdx] = {
                          ...group,
                          sections: group.sections.filter((_, i) => i !== sIdx),
                        };
                        update({ sectionGroups });
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                      aria-label="Remove section"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {sec.items.map((item, iIdx) => (
                    <div key={iIdx} className="grid grid-cols-1 gap-2 sm:grid-cols-[0.8fr_1.8fr_auto]">
                      <input
                        type="text"
                        placeholder="Bold lead (e.g. Audit trail.)"
                        value={item.lead}
                        onChange={(e) => {
                          const sectionGroups = [...p.sectionGroups];
                          const sections = [...group.sections];
                          const items = [...sec.items];
                          items[iIdx] = { ...item, lead: e.target.value };
                          sections[sIdx] = { ...sec, items };
                          sectionGroups[gIdx] = { ...group, sections };
                          update({ sectionGroups });
                        }}
                        className="hq-input h-8 px-2.5 text-xs font-medium"
                      />
                      <input
                        type="text"
                        placeholder="Detail description"
                        value={item.body}
                        onChange={(e) => {
                          const sectionGroups = [...p.sectionGroups];
                          const sections = [...group.sections];
                          const items = [...sec.items];
                          items[iIdx] = { ...item, body: e.target.value };
                          sections[sIdx] = { ...sec, items };
                          sectionGroups[gIdx] = { ...group, sections };
                          update({ sectionGroups });
                        }}
                        className="hq-input h-8 px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const sectionGroups = [...p.sectionGroups];
                          const sections = [...group.sections];
                          sections[sIdx] = {
                            ...sec,
                            items: sec.items.filter((_, idx) => idx !== iIdx),
                          };
                          sectionGroups[gIdx] = { ...group, sections };
                          update({ sectionGroups });
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center text-hq-textMuted hover:text-hq-out"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <SignatureToggleEditor
        showSignatures={p.showSignatures}
        leftSignerLabel={p.leftSignerLabel}
        leftSignerSub={p.leftSignerSub}
        rightSignerLabel={p.rightSignerLabel}
        rightSignerSub={p.rightSignerSub}
        onPatch={(patch) => update(patch)}
      />

      <CustomFieldsEditor
        extraMetaRows={p.extraMetaRows}
        extraSections={p.extraSections}
        onChangeMetaRows={(extraMetaRows) => update({ extraMetaRows })}
        onChangeSections={(extraSections) => update({ extraSections })}
      />

      <IssuerHeaderEditor issuer={p.issuer} onChange={(issuer) => update({ issuer })} />
    </div>
  );
}
