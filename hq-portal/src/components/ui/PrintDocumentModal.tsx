import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { getTodayIso } from '@/lib/format';

interface PrintDocumentModalProps {
  open: boolean;
  onClose: () => void;
  documentTitle: string;
  documentNumber?: string;
  extraControls?: ReactNode;
  children: ReactNode;
}

export function PrintDocumentModal({
  open,
  onClose,
  documentTitle,
  documentNumber,
  extraControls,
  children,
}: PrintDocumentModalProps) {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('hq-printing-document');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.classList.remove('hq-printing-document');
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div id="hq-print-portal" className="fixed inset-0 z-[90] overflow-y-auto">
      <div
        id="hq-print-portal-backdrop"
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm no-print"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-[920px] px-3 py-5 sm:px-6 sm:py-8">
        <div className="no-print sticky top-3 z-20 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hq-borderDefault bg-hq-surface/95 px-4 py-3 shadow-lg backdrop-blur-md">
          <div className="min-w-0">
            <p className="font-ds-display text-sm font-semibold text-hq-textPrimary truncate">
              {documentTitle}
            </p>
            {documentNumber && (
              <p className="font-ds-mono text-[11px] text-hq-textMuted truncate">
                {documentNumber} · Formatted for A4 Portrait Print / Save as PDF
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extraControls}
            <button
              type="button"
              onClick={() => window.print()}
              className="hq-btn-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="hq-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          </div>
        </div>

        <article className="hq-print-sheet rounded-lg border border-stone-300 bg-white p-6 text-[#1A1816] shadow-xl sm:p-10 space-y-6">
          {children}
        </article>
      </div>
    </div>,
    document.body
  );
}

interface PrintLetterheadProps {
  title: string;
  subtitle: string;
  documentNumber: string;
  departmentLabel?: string;
  entityName?: string;
  metadataRows: Array<{ label: string; value: string }>;
}

export function PrintLetterhead({
  title,
  subtitle,
  documentNumber,
  departmentLabel = 'Corporate Operations & Legal Execution · theasolutions.co',
  entityName = 'Thea Solutions',
  metadataRows,
}: PrintLetterheadProps) {
  return (
    <header className="flex flex-col gap-5 border-b-2 border-[#5F1F2F] pb-5 md:flex-row md:items-start md:justify-between">
      <div className="space-y-3.5 min-w-0 flex-1">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 p-2">
            <img
              src="/thea_icon_dark.png"
              alt="Thea Solutions Emblem"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="font-ds-display text-lg font-bold uppercase tracking-tight text-[#1A1816]">
              {entityName}
            </p>
            <p className="text-xs font-medium text-stone-600">
              Enterprise Software, AI &amp; Systems Engineering
            </p>
            <p className="mt-0.5 font-ds-mono text-[11px] text-stone-500">{departmentLabel}</p>
          </div>
        </div>

        <div className="border-t border-stone-200 pt-3">
          <h1 className="font-ds-display text-xl sm:text-2xl font-bold tracking-tight text-[#1A1816]">
            {title}
          </h1>
          <p className="mt-0.5 text-xs font-medium text-stone-600">{subtitle}</p>
        </div>
      </div>

      <table className="w-full md:w-auto min-w-[270px] border border-stone-300 text-xs border-collapse shrink-0">
        <tbody>
          <tr className="border-b border-stone-200">
            <td className="bg-stone-100 px-3 py-1.5 font-medium text-stone-600 whitespace-nowrap">
              Document No.
            </td>
            <td className="px-3 py-1.5 font-ds-mono font-semibold text-[#1A1816] whitespace-nowrap">
              {documentNumber}
            </td>
          </tr>
          <tr className="border-b border-stone-200">
            <td className="bg-stone-100 px-3 py-1.5 font-medium text-stone-600 whitespace-nowrap">
              Issued Date
            </td>
            <td className="px-3 py-1.5 font-ds-mono text-[#1A1816] whitespace-nowrap">
              {getTodayIso()}
            </td>
          </tr>
          {metadataRows.map((row) => (
            <tr key={row.label} className="border-b border-stone-200 last:border-b-0">
              <td className="bg-stone-100 px-3 py-1.5 font-medium text-stone-600 whitespace-nowrap">
                {row.label}
              </td>
              <td className="px-3 py-1.5 text-[#1A1816]">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </header>
  );
}

interface PrintSignatureBlockProps {
  partyALabel?: string;
  partyASignatory?: string;
  partyATitle?: string;
  partyBLabel?: string;
  partyBSignatory: string;
  partyBTitle?: string;
}

export function PrintSignatureBlock({
  partyALabel = 'For and on behalf of Thea Solutions',
  partyASignatory = 'Authorized Signatory',
  partyATitle = 'Managing Partner / Director',
  partyBLabel = 'Counterparty Acceptance & Execution',
  partyBSignatory,
  partyBTitle = 'Authorized Representative',
}: PrintSignatureBlockProps) {
  return (
    <section className="hq-print-avoid-break border-t border-stone-300 pt-6">
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
        <div className="space-y-6">
          <p className="font-ds-mono text-[10px] font-semibold uppercase tracking-wider text-stone-500">
            {partyALabel}
          </p>
          <div className="h-12 border-b border-stone-400" />
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-[#1A1816]">{partyASignatory}</p>
            <p className="text-stone-600">{partyATitle}</p>
            <p className="font-ds-mono text-[11px] text-stone-500">Date: ______________________</p>
          </div>
        </div>

        <div className="space-y-6">
          <p className="font-ds-mono text-[10px] font-semibold uppercase tracking-wider text-stone-500">
            {partyBLabel}
          </p>
          <div className="h-12 border-b border-stone-400" />
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-[#1A1816]">{partyBSignatory}</p>
            <p className="text-stone-600">{partyBTitle}</p>
            <p className="font-ds-mono text-[11px] text-stone-500">Date: ______________________</p>
          </div>
        </div>
      </div>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3 font-ds-mono text-[10px] text-stone-500">
        <span>CONFIDENTIAL · THEA SOLUTIONS OPERATING PORTAL</span>
        <span>Generated {getTodayIso()} · Verify online at theasolutions.co</span>
      </footer>
    </section>
  );
}
