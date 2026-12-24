import type { DocumentType } from '@/types/hq';
import {
  computeInvoiceTotals,
  computeReceiptTotals,
  formatDocDateDisplay,
  formatDocMoney,
  getCurrencyDisplayName,
  numberToEnglishWords,
  type ContractPayload,
  type DocumentIssuerHeader,
  type ExtraSectionBlock,
  type InvoicePayload,
  type KeyValueField,
  type ProposalPayload,
  type ReceiptPayload,
  type SalesQuotePayload,
} from './documentSchemas';

export interface PrintableDocumentProps {
  docType: DocumentType;
  docNumber: string;
  title: string;
  currency: string;
  issueDate: string;
  dueDate?: string | null;
  clientName: string;
  payload: unknown;
}

function PrintBrandHeader({ issuer }: { issuer: DocumentIssuerHeader }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <img
          src="/thea_icon_dark.png"
          alt={issuer.brandName || 'Thea Solutions'}
          className="mb-1.5 block h-12 w-12 object-contain"
        />
        <div className="text-[14px] font-bold tracking-tight text-[#1A1816]">
          {issuer.brandName || 'Thea Solutions'}
        </div>
        <div className="text-[10px] text-[#524B47]">{issuer.brandSub || 'www.theasolutions.co'}</div>
      </div>
      <div className="text-right text-[10px] leading-relaxed text-[#524B47]">
        <div className="font-semibold text-[#1A1816]">
          {issuer.rightTitle || 'Thea Solutions Finance'}
        </div>
        <div>{issuer.rightContact || 'finance@theasolutions.co · business@theasolutions.co'}</div>
      </div>
    </div>
  );
}

function ExtraSectionsPrint({ sections }: { sections: ExtraSectionBlock[] }) {
  if (!sections || sections.length === 0) return null;
  return (
    <>
      {sections.map((sec, idx) => (
        <div key={idx} className="hq-print-avoid-break mb-5">
          <div className="mb-2.5 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            {sec.heading}
          </div>
          <table className="w-full border-collapse text-[10.2px]">
            <tbody>
              {sec.rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  <td className="w-[28%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                    {r.label}
                  </td>
                  <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}

function SignatureRowPrint({
  leftLabel,
  leftSub,
  rightLabel,
  rightSub,
}: {
  leftLabel: string;
  leftSub: string;
  rightLabel: string;
  rightSub: string;
}) {
  return (
    <div className="hq-print-avoid-break mt-8 flex justify-between gap-10 border-t border-[#D6CFD1] pt-3">
      <div className="flex-1">
        <div className="mb-1.5 h-9 border-b border-[#B5ACB0]" />
        <div className="flex justify-between text-[8.5px] font-bold uppercase tracking-wider text-[#524B47]">
          <span>{leftLabel}</span>
          <span>{leftSub}</span>
        </div>
      </div>
      <div className="flex-1">
        <div className="mb-1.5 h-9 border-b border-[#B5ACB0]" />
        <div className="flex justify-between text-[8.5px] font-bold uppercase tracking-wider text-[#524B47]">
          <span>{rightLabel}</span>
          <span>{rightSub}</span>
        </div>
      </div>
    </div>
  );
}

function ExtraMetaPairs({ rows }: { rows?: KeyValueField[] }) {
  if (!rows || rows.length === 0) return null;
  return (
    <>
      {rows
        .filter((r) => r.label.trim() || r.value.trim())
        .map((r, idx) => (
          <div key={idx} className="mb-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
              {r.label}
            </div>
            <div className="text-[10.5px] font-medium text-[#1A1816]">{r.value}</div>
          </div>
        ))}
    </>
  );
}

export function DynamicInvoicePrintView({
  docNumber,
  currency,
  issueDate,
  dueDate,
  clientName,
  payload: rawPayload,
}: PrintableDocumentProps) {
  const p = rawPayload as InvoicePayload;
  const totals = computeInvoiceTotals(p);
  const isSettled = (p.statusLabel || '').toUpperCase().includes('PAID') && totals.balanceDue === 0;

  return (
    <div className="text-[11px] leading-[1.5] text-[#1A1816]">
      <PrintBrandHeader issuer={p.issuer} />

      <div className="mb-5 flex items-end justify-between border-b-[1.5px] border-[#E5DFE1] pb-3">
        <div>
          <h1 className="font-serif text-[28px] font-bold leading-none tracking-tight text-[#111111]">
            INVOICE
          </h1>
          <div className="mt-1 font-serif text-[13px] font-bold tracking-wider text-[#641B1E]">
            INVOICE #{docNumber}
          </div>
        </div>
        <span
          className={`text-[10px] font-bold uppercase tracking-[0.08em] ${
            isSettled ? 'text-[#166534]' : 'text-[#641B1E]'
          }`}
        >
          {p.statusLabel || 'UNPAID · DUE ON RECEIPT'}
        </span>
      </div>

      <div className="mb-5 flex justify-between gap-6">
        <div className="flex-[1.2]">
          <div className="mb-1 text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
            Billed To
          </div>
          <div className="text-[16px] font-bold text-[#1A1816]">{clientName || 'Client'}</div>
          {p.clientSubtitle && (
            <div className="mt-0.5 text-[10.5px] text-[#4A4440]">{p.clientSubtitle}</div>
          )}
          {p.clientAddress && (
            <div className="mt-0.5 whitespace-pre-line text-[10px] text-[#4A4440]">
              {p.clientAddress}
            </div>
          )}
          {p.clientEmail && (
            <div className="mt-0.5 text-[10px] text-[#524B47]">{p.clientEmail}</div>
          )}
          {p.clientTaxId && (
            <div className="mt-0.5 text-[9.5px] text-[#524B47]">Reg / Tax ID: {p.clientTaxId}</div>
          )}
        </div>

        <div className="flex-1 text-right">
          <div className="mb-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
              Invoice Date
            </div>
            <div className="text-[10.5px] font-medium text-[#1A1816]">
              {formatDocDateDisplay(issueDate)}
            </div>
          </div>
          <div className="mb-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
              Due Date
            </div>
            <div className="text-[10.5px] font-medium text-[#1A1816]">
              {dueDate ? formatDocDateDisplay(dueDate) : 'Upon Receipt'}
            </div>
          </div>
          {p.contractRef && (
            <div className="mb-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
                Contract / Quote Ref
              </div>
              <div className="text-[10.5px] font-medium text-[#1A1816]">{p.contractRef}</div>
            </div>
          )}
          {p.milestoneStage && (
            <div className="mb-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
                Milestone Stage
              </div>
              <div className="text-[10.5px] font-medium text-[#1A1816]">{p.milestoneStage}</div>
            </div>
          )}
          <ExtraMetaPairs rows={p.extraMetaRows} />
        </div>
      </div>

      <table className="mb-3.5 w-full border-collapse">
        <thead>
          <tr>
            <th className="w-[26%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
              Phase / Line Item
            </th>
            <th className="w-[48%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
              Description
            </th>
            <th className="w-[10%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
              Share
            </th>
            <th className="w-[16%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {p.items.map((item, idx) => (
            <tr key={idx}>
              <td className="border-b border-[#ECE6E8] px-2.5 py-2.5 align-top">
                <div className="font-bold text-[#1A1816]">{item.title}</div>
              </td>
              <td className="border-b border-[#ECE6E8] px-2.5 py-2.5 align-top text-[10px] leading-[1.45] text-[#4A4440]">
                {item.description}
              </td>
              <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top tabular-nums">
                {item.share || '-'}
              </td>
              <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top font-semibold tabular-nums">
                {formatDocMoney(item.amount, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="hq-print-avoid-break mb-6 mt-1 flex justify-end">
        <table className="w-[290px] border-collapse">
          <tbody>
            <tr>
              <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-left text-[#524B47]">
                Subtotal
              </td>
              <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#1A1816]">
                {formatDocMoney(totals.subtotal, currency)}
              </td>
            </tr>
            {totals.discount > 0 && (
              <tr>
                <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-left text-[#524B47]">
                  Discount
                </td>
                <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#1A1816]">
                  -{formatDocMoney(totals.discount, currency)}
                </td>
              </tr>
            )}
            {totals.tax > 0 && (
              <tr>
                <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-left text-[#524B47]">
                  {p.taxLabel || 'Tax'}
                </td>
                <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#1A1816]">
                  {formatDocMoney(totals.tax, currency)}
                </td>
              </tr>
            )}
            <tr>
              <td className="border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-left text-[12px] font-bold text-[#1A1816]">
                Invoice Total
              </td>
              <td className="border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[12px] font-bold tabular-nums text-[#1A1816]">
                {formatDocMoney(totals.grandTotal, currency)}
              </td>
            </tr>
            {totals.paid > 0 && (
              <tr>
                <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-left text-[#524B47]">
                  Paid to Date
                </td>
                <td className="border-b border-[#ECE6E8] px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#166534]">
                  -{formatDocMoney(totals.paid, currency)}
                </td>
              </tr>
            )}
            <tr>
              <td className="bg-[#641B1E] px-2.5 py-2 text-left text-[12px] font-bold text-white">
                BALANCE DUE
              </td>
              <td className="bg-[#641B1E] px-2.5 py-2 text-right text-[12px] font-bold tabular-nums text-white">
                {formatDocMoney(totals.balanceDue, currency)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {p.showPaymentInstructions && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-2.5 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            Payment &amp; Settlement Instructions
          </div>
          <table className="w-full border-collapse text-[10.2px]">
            <tbody>
              <tr>
                <td className="w-[26%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                  Currency
                </td>
                <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                  {p.currencyLabel || getCurrencyDisplayName(currency)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                  Payment Method
                </td>
                <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                  {p.paymentMethod}
                </td>
              </tr>
              <tr>
                <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                  Account Name
                </td>
                <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                  {p.accountName}
                </td>
              </tr>
              <tr>
                <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                  Account / Phone Number
                </td>
                <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                  {p.accountNumber}
                  {p.transferNote ? ` · ${p.transferNote}` : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {p.showNotesSection && p.notesBody && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            {p.notesHeading || 'Notes'}
          </div>
          <p className="whitespace-pre-line text-[10px] text-[#4A4440]">{p.notesBody}</p>
        </div>
      )}

      <ExtraSectionsPrint sections={p.extraSections} />

      {p.showTerms && p.terms.length > 0 && (
        <div className="hq-print-avoid-break mb-4">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            Invoice Terms
          </div>
          <ul className="list-disc space-y-1 pl-4 text-[10px] text-[#4A4440]">
            {p.terms.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {p.showSignatures && (
        <SignatureRowPrint
          leftLabel={p.leftSignerLabel}
          leftSub={p.leftSignerSub}
          rightLabel={p.rightSignerLabel}
          rightSub={p.rightSignerSub}
        />
      )}
    </div>
  );
}

export function DynamicReceiptPrintView({
  docNumber,
  currency,
  issueDate,
  clientName,
  payload: rawPayload,
}: PrintableDocumentProps) {
  const p = rawPayload as ReceiptPayload;
  const totals = computeReceiptTotals(p);
  const resolvedWords = p.customAmountInWords
    ? p.amountInWords
    : numberToEnglishWords(totals.paidThisReceiptTotal, currency);

  return (
    <div className="text-[11px] leading-[1.5] text-[#1A1816]">
      <PrintBrandHeader issuer={p.issuer} />

      <div className="mb-5 flex items-end justify-between border-b-[1.5px] border-[#E5DFE1] pb-3">
        <div>
          <h1 className="font-serif text-[28px] font-bold leading-none tracking-tight text-[#111111]">
            PAYMENT RECEIPT
          </h1>
          <div className="mt-1 font-serif text-[13px] font-bold tracking-wider text-[#641B1E]">
            RECEIPT #{docNumber}
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#166534]">
          {p.statusLabel || 'PAID · SETTLED'}
        </span>
      </div>

      <div className="mb-4 flex justify-between gap-6">
        <div className="flex-[1.2]">
          <div className="mb-1 text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
            Received From
          </div>
          <div className="text-[16px] font-bold text-[#1A1816]">{clientName || 'Client'}</div>
          {p.clientSubtitle && (
            <div className="mt-0.5 text-[10.5px] text-[#4A4440]">{p.clientSubtitle}</div>
          )}
          {p.clientAddress && (
            <div className="mt-0.5 whitespace-pre-line text-[10px] text-[#4A4440]">
              {p.clientAddress}
            </div>
          )}
          {p.clientEmail && (
            <div className="mt-0.5 text-[10px] text-[#524B47]">{p.clientEmail}</div>
          )}
        </div>

        <div className="flex-1 text-right">
          <div className="mb-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
              Payment Date
            </div>
            <div className="text-[10.5px] font-medium text-[#1A1816]">
              {formatDocDateDisplay(p.paymentDate || issueDate)}
            </div>
          </div>
          <div className="mb-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
              Receipt Issue Date
            </div>
            <div className="text-[10.5px] font-medium text-[#1A1816]">
              {formatDocDateDisplay(issueDate)}
            </div>
          </div>
          {p.invoiceRef && (
            <div className="mb-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
                Invoice Reference
              </div>
              <div className="text-[10.5px] font-medium text-[#1A1816]">{p.invoiceRef}</div>
            </div>
          )}
          {p.contractRef && (
            <div className="mb-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
                Contract / Quote Ref
              </div>
              <div className="text-[10.5px] font-medium text-[#1A1816]">{p.contractRef}</div>
            </div>
          )}
          <ExtraMetaPairs rows={p.extraMetaRows} />
        </div>
      </div>

      <div className="hq-print-avoid-break mb-5 flex items-center justify-between gap-4 border-l-[3.5px] border-[#641B1E] bg-[#F9F6F7] px-4 py-3">
        <div>
          <div className="text-[9px] font-bold uppercase tracking-[0.07em] text-[#641B1E]">
            Amount Received
          </div>
          <div className="mt-0.5 text-[22px] font-extrabold tracking-tight text-[#1A1816]">
            {formatDocMoney(totals.paidThisReceiptTotal, currency)}
          </div>
          <div className="mt-0.5 text-[10px] italic text-[#524B47]">{resolvedWords}</div>
        </div>
        <div className="text-right text-[10px] leading-relaxed text-[#4A4440]">
          <div>
            <strong className="text-[#1A1816]">Currency:</strong> {currency}
          </div>
          <div>
            <strong className="text-[#1A1816]">Payment Method:</strong> {p.paymentMethod}
          </div>
          <div>
            <strong className="text-[#1A1816]">Received Account:</strong> {p.accountName} (
            {p.accountNumber})
          </div>
        </div>
      </div>

      <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
        Payment Allocation Breakdown
      </div>
      <table className="mb-4 w-full border-collapse">
        <thead>
          <tr>
            <th className="w-[38%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
              Invoice / Milestone Item
            </th>
            <th className="w-[16%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
              Billed Amount
            </th>
            <th className="w-[15%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
              Previously Paid
            </th>
            <th className="w-[16%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
              Paid This Receipt
            </th>
            <th className="w-[15%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
              Balance Left
            </th>
          </tr>
        </thead>
        <tbody>
          {p.rows.map((row, idx) => (
            <tr key={idx}>
              <td className="border-b border-[#ECE6E8] px-2.5 py-2.5 align-top">
                <div className="font-bold text-[#1A1816]">{row.title}</div>
                {row.description && (
                  <div className="mt-0.5 text-[9.8px] text-[#4A4440]">{row.description}</div>
                )}
              </td>
              <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top tabular-nums">
                {formatDocMoney(row.billedAmount, currency)}
              </td>
              <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top tabular-nums">
                {formatDocMoney(row.previouslyPaid, currency)}
              </td>
              <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top font-semibold tabular-nums">
                {formatDocMoney(row.paidThisReceipt, currency)}
              </td>
              <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top tabular-nums">
                {formatDocMoney(row.balanceLeft, currency)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-[11px] font-bold text-[#1A1816]">
              TOTAL RECEIVED (THIS RECEIPT)
            </td>
            <td className="whitespace-nowrap border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[11px] font-bold tabular-nums text-[#1A1816]">
              {formatDocMoney(totals.billedTotal, currency)}
            </td>
            <td className="whitespace-nowrap border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[11px] font-bold tabular-nums text-[#1A1816]">
              {formatDocMoney(totals.previouslyPaidTotal, currency)}
            </td>
            <td className="whitespace-nowrap border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[11px] font-bold tabular-nums text-[#1A1816]">
              {formatDocMoney(totals.paidThisReceiptTotal, currency)}
            </td>
            <td className="whitespace-nowrap border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[11px] font-bold tabular-nums text-[#1A1816]">
              {formatDocMoney(totals.balanceLeftTotal, currency)}
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="hq-print-avoid-break mb-5">
        <div className="mb-2.5 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
          Settlement Details
        </div>
        <table className="w-full border-collapse text-[10.2px]">
          <tbody>
            <tr>
              <td className="w-[26%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                Currency
              </td>
              <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                {p.currencyLabel || getCurrencyDisplayName(currency)}
              </td>
            </tr>
            <tr>
              <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                Payment Method
              </td>
              <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                {p.paymentMethod}
              </td>
            </tr>
            <tr>
              <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                Account Name
              </td>
              <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                {p.accountName}
              </td>
            </tr>
            <tr>
              <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                Account / Phone Number
              </td>
              <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                {p.accountNumber}
              </td>
            </tr>
            {p.showTransactionRef && p.transactionRef && (
              <tr>
                <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                  Transaction Reference
                </td>
                <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#1A1816]">
                  {p.transactionRef}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ExtraSectionsPrint sections={p.extraSections} />

      {p.acknowledgementNote && (
        <p className="mb-4 text-[10px] text-[#4A4440]">{p.acknowledgementNote}</p>
      )}

      {p.showSignatures && (
        <SignatureRowPrint
          leftLabel={p.leftSignerLabel}
          leftSub={p.leftSignerSub}
          rightLabel={p.rightSignerLabel}
          rightSub={p.rightSignerSub}
        />
      )}
    </div>
  );
}

export function DynamicContractPrintView({
  docNumber,
  currency,
  issueDate,
  clientName,
  payload: rawPayload,
}: PrintableDocumentProps) {
  const p = rawPayload as ContractPayload;
  const scheduleBTotal = p.scheduleB.reduce(
    (s, r) => s + Number.parseFloat(String(r.amount).replace(/,/g, '') || '0') || 0,
    0
  );

  return (
    <div className="text-[11px] leading-[1.55] text-[#1A1816]">
      <PrintBrandHeader issuer={p.issuer} />

      <div className="mb-5 border-b-[1.5px] border-[#641B1E] pb-3">
        <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#641B1E]">
          {p.headerBadge || 'CLIENT AGREEMENT'}
        </div>
        <h1 className="mt-1 font-serif text-[20px] font-bold leading-snug text-[#111111]">
          {p.documentHeading}
        </h1>
        {p.projectSubtitle && (
          <div className="mt-1 text-[12px] font-semibold text-[#641B1E]">
            {p.projectSubtitle}
          </div>
        )}
        {p.preparedForLine && (
          <div className="mt-1 text-[10.5px] text-[#524B47]">{p.preparedForLine}</div>
        )}
      </div>

      <table className="mb-5 w-full border-collapse text-[10.2px]">
        <tbody>
          <tr>
            <td className="w-[24%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
              Contract Reference
            </td>
            <td className="w-[26%] border border-[#E5DFE1] px-2.5 py-1.5 font-semibold">
              {docNumber}
            </td>
            <td className="w-[24%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
              Effective Date
            </td>
            <td className="w-[26%] border border-[#E5DFE1] px-2.5 py-1.5">
              {formatDocDateDisplay(issueDate)}
            </td>
          </tr>
          <tr>
            <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
              Quotation Reference
            </td>
            <td className="border border-[#E5DFE1] px-2.5 py-1.5">{p.quoteRef || '-'}</td>
            <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
              Total Contract Price
            </td>
            <td className="border border-[#E5DFE1] px-2.5 py-1.5 font-semibold">
              {p.totalPriceLabel || formatDocMoney(scheduleBTotal, currency)}
            </td>
          </tr>
          <tr>
            <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
              Product / Solution
            </td>
            <td className="border border-[#E5DFE1] px-2.5 py-1.5">{p.productName}</td>
            <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
              Governing Law
            </td>
            <td className="border border-[#E5DFE1] px-2.5 py-1.5">{p.governingLaw}</td>
          </tr>
          {p.extraMetaRows.map((m, idx) => (
            <tr key={idx}>
              <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                {m.label}
              </td>
              <td colSpan={3} className="border border-[#E5DFE1] px-2.5 py-1.5">
                {m.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="hq-print-avoid-break mb-5 grid grid-cols-2 gap-4">
        <div className="border-l-[3px] border-[#641B1E] bg-[#FAF7F8] px-3 py-2.5">
          <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#641B1E]">
            Service Provider (First Party)
          </div>
          <div className="mt-1 font-bold text-[#1A1816]">
            {p.firstPartyRep} — {p.firstPartyTradeName}
          </div>
          <div className="text-[10px] text-[#4A4440]">Role: {p.firstPartyRole}</div>
          {p.firstPartyIdNo && (
            <div className="text-[10px] text-[#4A4440]">ID No.: {p.firstPartyIdNo}</div>
          )}
          <div className="text-[10px] text-[#4A4440]">{p.firstPartyContact}</div>
        </div>

        <div className="border-l-[3px] border-[#641B1E] bg-[#FAF7F8] px-3 py-2.5">
          <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#641B1E]">
            Client (Second Party)
          </div>
          <div className="mt-1 font-bold text-[#1A1816]">
            {p.secondPartyLegalName || clientName}
          </div>
          {p.secondPartyRepTitle && (
            <div className="text-[10px] text-[#4A4440]">
              Authorized Rep: {p.secondPartyRepTitle}
            </div>
          )}
          {p.secondPartyLicenseNo && (
            <div className="text-[10px] text-[#4A4440]">
              Reg / License No.: {p.secondPartyLicenseNo}
            </div>
          )}
          {p.secondPartyShortName && (
            <div className="text-[10px] text-[#4A4440]">
              Referred to as &ldquo;{p.secondPartyShortName}&rdquo;
            </div>
          )}
        </div>
      </div>

      {p.recitals.length > 0 && (
        <div className="mb-4">
          <div className="mb-1.5 border-b border-[#D6CFD1] pb-1 font-serif text-[12px] font-bold text-[#1A1816]">
            Recitals
          </div>
          <ul className="list-disc space-y-1 pl-4 text-[10px] text-[#4A4440]">
            {p.recitals.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-5 space-y-3">
        {p.clauses.map((c, idx) => (
          <div key={idx} className="hq-print-avoid-break">
            <div className="font-bold text-[#1A1816]">{c.title}</div>
            <p className="mt-0.5 whitespace-pre-line text-[10.2px] text-[#4A4440]">{c.body}</p>
          </div>
        ))}
      </div>

      {p.scheduleA.length > 0 && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            Schedule A — Scope of Work &amp; Feature Specifications
          </div>
          <table className="w-full border-collapse text-[10px]">
            <thead>
              <tr>
                <th className="w-[26%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Workstream / Module
                </th>
                <th className="w-[54%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Functional &amp; Technical Specifications
                </th>
                <th className="w-[20%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Reference
                </th>
              </tr>
            </thead>
            <tbody>
              {p.scheduleA.map((row, idx) => (
                <tr key={idx}>
                  <td className="border-b border-[#ECE6E8] px-2.5 py-2 align-top font-bold text-[#1A1816]">
                    {row.workstream}
                  </td>
                  <td className="whitespace-pre-line border-b border-[#ECE6E8] px-2.5 py-2 align-top text-[#4A4440]">
                    {row.specs}
                  </td>
                  <td className="border-b border-[#ECE6E8] px-2.5 py-2 align-top text-[#524B47]">
                    {row.sourceRef}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {p.scheduleB.length > 0 && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            Schedule B — Pricing &amp; Payment Milestones
          </div>
          <table className="w-full border-collapse text-[10px]">
            <thead>
              <tr>
                <th className="w-[24%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Phase / Deliverable
                </th>
                <th className="w-[46%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Milestone Trigger &amp; Scope
                </th>
                <th className="w-[12%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
                  Share
                </th>
                <th className="w-[18%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
                  Amount ({currency})
                </th>
              </tr>
            </thead>
            <tbody>
              {p.scheduleB.map((row, idx) => (
                <tr key={idx}>
                  <td className="border-b border-[#ECE6E8] px-2.5 py-2 align-top font-bold text-[#1A1816]">
                    {row.phase}
                  </td>
                  <td className="border-b border-[#ECE6E8] px-2.5 py-2 align-top text-[#4A4440]">
                    {row.triggerScope}
                  </td>
                  <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2 text-right align-top tabular-nums">
                    {row.share}
                  </td>
                  <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2 text-right align-top font-semibold tabular-nums">
                    {formatDocMoney(row.amount, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td
                  colSpan={3}
                  className="border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[11px] font-bold text-[#1A1816]"
                >
                  TOTAL CONTRACT PRICE
                </td>
                <td className="whitespace-nowrap border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[11px] font-bold tabular-nums text-[#1A1816]">
                  {formatDocMoney(scheduleBTotal, currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {p.scheduleC.length > 0 && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            Schedule C — Complimentary Inclusions
          </div>
          <table className="w-full border-collapse text-[10px]">
            <tbody>
              {p.scheduleC.map((row, idx) => (
                <tr key={idx}>
                  <td className="w-[26%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                    {row.item}
                  </td>
                  <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#4A4440]">
                    {row.terms}
                  </td>
                  <td className="w-[20%] whitespace-nowrap border border-[#E5DFE1] px-2.5 py-1.5 text-right font-semibold text-[#1A1816]">
                    {row.valueNote}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ExtraSectionsPrint sections={p.extraSections} />

      {p.showSignatures && (
        <SignatureRowPrint
          leftLabel={p.leftSignerLabel}
          leftSub={p.leftSignerSub}
          rightLabel={p.rightSignerLabel}
          rightSub={p.rightSignerSub}
        />
      )}
    </div>
  );
}

export function DynamicSalesQuotePrintView({
  docNumber,
  currency,
  issueDate,
  dueDate,
  clientName,
  payload: rawPayload,
}: PrintableDocumentProps) {
  const p = rawPayload as SalesQuotePayload;
  const totalQuoteAmount = p.phases.reduce(
    (s, r) => s + Number.parseFloat(String(r.amount).replace(/,/g, '') || '0') || 0,
    0
  );
  const expDate = dueDate || p.validUntil || '';

  return (
    <div className="text-[11px] leading-[1.5] text-[#1A1816]">
      <PrintBrandHeader issuer={p.issuer} />

      <div className="mb-5 flex items-end justify-between border-b-[1.5px] border-[#E5DFE1] pb-3">
        <div>
          <h1 className="font-serif text-[28px] font-bold leading-none tracking-tight text-[#111111]">
            {p.headingTitle || 'SALES QUOTE'}
          </h1>
          <div className="mt-1 font-serif text-[13px] font-bold tracking-wider text-[#641B1E]">
            QUOTE #{docNumber}
          </div>
        </div>
        {p.statusLabel && (
          <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#641B1E]">
            {p.statusLabel}
          </span>
        )}
      </div>

      <div className="mb-5 flex justify-between gap-6">
        <div className="flex-[1.2]">
          <div className="mb-1 text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
            Prepared For
          </div>
          <div className="text-[16px] font-bold text-[#1A1816]">{clientName || 'Client'}</div>
          {p.preparedForAttention && (
            <div className="mt-0.5 text-[10.5px] text-[#4A4440]">
              Attn: {p.preparedForAttention}
            </div>
          )}
          {p.preparedForAddress && (
            <div className="mt-0.5 whitespace-pre-line text-[10px] text-[#4A4440]">
              {p.preparedForAddress}
            </div>
          )}
        </div>
        <div className="flex-1 text-right">
          <div className="mb-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
              Prepared Date
            </div>
            <div className="text-[10.5px] font-medium text-[#1A1816]">
              {formatDocDateDisplay(issueDate)}
            </div>
          </div>
          {expDate && (
            <div className="mb-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
                Exp. Date
              </div>
              <div className="text-[10.5px] font-medium text-[#1A1816]">
                {formatDocDateDisplay(expDate)}
              </div>
            </div>
          )}
          {p.proposalRef && (
            <div className="mb-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
                Proposal Reference
              </div>
              <div className="text-[10.5px] font-medium text-[#1A1816]">{p.proposalRef}</div>
            </div>
          )}
          <ExtraMetaPairs rows={p.extraMetaRows} />
        </div>
      </div>

      <table className="mb-5 w-full border-collapse">
        <thead>
          <tr>
            <th className="w-[26%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
              Phase / Deliverable
            </th>
            {p.showEffortColumns ? (
              <>
                <th className="bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Description
                </th>
                <th className="w-[13%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
                  Effort
                </th>
                <th className="w-[12%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
                  Rate
                </th>
              </>
            ) : (
              <th className="w-[56%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                Description
              </th>
            )}
            <th className="w-[18%] bg-[#641B1E] px-2.5 py-2 text-right text-[9px] font-bold uppercase tracking-wider text-white">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {p.phases.map((row, idx) => (
            <tr key={idx}>
              <td className="border-b border-[#ECE6E8] px-2.5 py-2.5 align-top font-bold text-[#1A1816]">
                {row.phase}
              </td>
              <td className="border-b border-[#ECE6E8] px-2.5 py-2.5 align-top text-[10px] leading-[1.45] text-[#4A4440]">
                {row.description}
              </td>
              {p.showEffortColumns && (
                <>
                  <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top tabular-nums">
                    {row.effortHours || '-'}
                  </td>
                  <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top tabular-nums">
                    {row.rate || '-'}
                  </td>
                </>
              )}
              <td className="whitespace-nowrap border-b border-[#ECE6E8] px-2.5 py-2.5 text-right align-top font-semibold tabular-nums">
                {formatDocMoney(row.amount, currency)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td
              colSpan={p.showEffortColumns ? 4 : 2}
              className="border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[11px] font-bold text-[#1A1816]"
            >
              TOTAL
            </td>
            <td className="whitespace-nowrap border-y-[1.5px] border-[#641B1E] bg-[#F4EDEF] px-2.5 py-2 text-right text-[12px] font-bold tabular-nums text-[#641B1E]">
              {formatDocMoney(totalQuoteAmount, currency)}
            </td>
          </tr>
        </tfoot>
      </table>

      {p.showComplimentary && p.complimentaryItems.length > 0 && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-1 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            {p.complimentaryHeading || 'Complimentary Items and Services'}
          </div>
          {p.complimentaryConditionNote && (
            <p className="mb-2 text-[9.8px] font-medium text-[#524B47]">
              {p.complimentaryConditionNote}
            </p>
          )}
          <table className="w-full border-collapse text-[10px]">
            <tbody>
              {p.complimentaryItems.map((c, idx) => (
                <tr key={idx}>
                  <td className="w-[26%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                    {c.item}
                  </td>
                  <td className="border border-[#E5DFE1] px-2.5 py-1.5 text-[#4A4440]">
                    {c.details}
                  </td>
                </tr>
              ))}
              <tr>
                <td className="border border-[#E5DFE1] bg-[#F4EDEF] px-2.5 py-1.5 font-bold text-[#1A1816]">
                  {p.complimentaryFooterLabel || 'Charge:'}
                </td>
                <td className="border border-[#E5DFE1] bg-[#F4EDEF] px-2.5 py-1.5 font-bold text-[#166534]">
                  {p.complimentaryFooterValue || 'Included at no additional cost'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {p.showPaymentInstructions && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold text-[#1A1816]">
            Designated Settlement Account
          </div>
          <table className="w-full border-collapse text-[10.2px]">
            <tbody>
              <tr>
                <td className="w-[26%] border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                  Currency / Method
                </td>
                <td className="border border-[#E5DFE1] px-2.5 py-1.5">
                  {p.currencyLabel || getCurrencyDisplayName(currency)} · {p.paymentMethod}
                </td>
              </tr>
              <tr>
                <td className="border border-[#E5DFE1] bg-[#FAF7F8] px-2.5 py-1.5 font-bold text-[#641B1E]">
                  Account Name / Number
                </td>
                <td className="border border-[#E5DFE1] px-2.5 py-1.5">
                  {p.accountName} ({p.accountNumber})
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <ExtraSectionsPrint sections={p.extraSections} />

      {p.terms.length > 0 && (
        <div className="mb-5">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 text-[10px] font-bold uppercase tracking-wider text-[#1A1816]">
            {p.termsHeading || 'THIS QUOTATION IS SUBJECT TO THE FOLLOWING TERMS AND CONDITIONS:'}
          </div>
          <div className="space-y-2.5 text-[10px] text-[#4A4440]">
            {p.terms.map((t, idx) => (
              <div key={idx} className="hq-print-avoid-break">
                <div className="font-bold text-[#1A1816]">{t.title}</div>
                <div className="mt-0.5 whitespace-pre-line">{t.body}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {p.showAcceptanceBlock && (
        <div className="hq-print-avoid-break mt-6 border-t border-[#D6CFD1] pt-3">
          <div className="mb-3 text-[10px] font-bold uppercase tracking-wider text-[#1A1816]">
            AGREED AND ACCEPTED:
          </div>
          <div className="grid grid-cols-3 gap-6">
            <div>
              <div className="h-7 border-b border-[#B5ACB0]" />
              <div className="mt-1 text-[8.5px] font-bold uppercase tracking-wider text-[#524B47]">
                NAME
              </div>
            </div>
            <div>
              <div className="h-7 border-b border-[#B5ACB0]" />
              <div className="mt-1 text-[8.5px] font-bold uppercase tracking-wider text-[#524B47]">
                TITLE
              </div>
            </div>
            <div>
              <div className="h-7 border-b border-[#B5ACB0]" />
              <div className="mt-1 text-[8.5px] font-bold uppercase tracking-wider text-[#524B47]">
                DATE
              </div>
            </div>
          </div>
        </div>
      )}

      {p.showSignatures && (
        <SignatureRowPrint
          leftLabel={p.leftSignerLabel}
          leftSub={p.leftSignerSub}
          rightLabel={p.rightSignerLabel}
          rightSub={p.rightSignerSub}
        />
      )}
    </div>
  );
}

export function DynamicProposalPrintView({
  docNumber,
  issueDate,
  clientName,
  payload: rawPayload,
}: PrintableDocumentProps) {
  const p = rawPayload as ProposalPayload;

  return (
    <div className="text-[11px] leading-[1.55] text-[#1A1816]">
      <PrintBrandHeader issuer={p.issuer} />

      <div className="mb-5 flex items-end justify-between border-b-[1.5px] border-[#E5DFE1] pb-3">
        <div>
          <h1 className="font-serif text-[26px] font-bold leading-tight tracking-tight text-[#111111]">
            {p.headingTitle || 'PROJECT PROPOSAL'}
          </h1>
          {p.productSubtitle && (
            <div className="mt-1 font-serif text-[13px] font-bold uppercase tracking-wider text-[#641B1E]">
              {p.productSubtitle}
            </div>
          )}
          <div className="mt-0.5 text-[10px] font-semibold text-[#524B47]">REF #{docNumber}</div>
        </div>
        {p.statusLabel && (
          <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#641B1E]">
            {p.statusLabel}
          </span>
        )}
      </div>

      <div className="mb-5 flex justify-between gap-6">
        <div className="flex-[1.2]">
          <div className="mb-1 text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
            Prepared For
          </div>
          <div className="text-[16px] font-bold text-[#1A1816]">{clientName || 'Client'}</div>
          {p.preparedForAttention && (
            <div className="mt-0.5 text-[10.5px] text-[#4A4440]">
              Attn: {p.preparedForAttention}
            </div>
          )}
          {p.preparedForAddress && (
            <div className="mt-0.5 whitespace-pre-line text-[10px] text-[#4A4440]">
              {p.preparedForAddress}
            </div>
          )}
        </div>
        <div className="flex-1 text-right">
          <div className="mb-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
              Prepared Date
            </div>
            <div className="text-[10.5px] font-medium text-[#1A1816]">
              {formatDocDateDisplay(issueDate)}
            </div>
          </div>
          {p.preparedBy && (
            <div className="mb-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#1A1816]">
                Prepared By
              </div>
              <div className="text-[10.5px] font-medium text-[#1A1816]">{p.preparedBy}</div>
            </div>
          )}
          <ExtraMetaPairs rows={p.extraMetaRows} />
        </div>
      </div>

      {p.executiveSummary && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-1.5 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[12px] font-bold uppercase tracking-wider text-[#1A1816]">
            {p.overviewHeading || 'PROJECT OVERVIEW'}
          </div>
          <p className="border-l-[3.5px] border-[#641B1E] bg-[#F9F6F7] px-4 py-2.5 text-[10.5px] text-[#332E2B]">
            {p.executiveSummary}
          </p>
        </div>
      )}

      {p.deliveryPhases.length > 0 && (
        <div className="hq-print-avoid-break mb-5">
          <div className="mb-2 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[12px] font-bold uppercase tracking-wider text-[#1A1816]">
            {p.phasesHeading || 'DELIVERY PHASES'}
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="w-[26%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Phase
                </th>
                <th className="w-[74%] bg-[#641B1E] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-wider text-white">
                  Deliverables
                </th>
              </tr>
            </thead>
            <tbody>
              {p.deliveryPhases.map((row, idx) => (
                <tr key={idx}>
                  <td className="border-b border-[#ECE6E8] px-2.5 py-2.5 align-top font-bold text-[#1A1816]">
                    {row.phase}
                  </td>
                  <td className="whitespace-pre-line border-b border-[#ECE6E8] px-2.5 py-2.5 align-top text-[10.2px] text-[#4A4440]">
                    {row.deliverables}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {p.sectionGroups.map((group, gIdx) => (
        <div key={gIdx} className="mb-5">
          {group.groupHeading && (
            <div className="mb-2.5 border-b-[1.5px] border-[#641B1E] pb-1 font-serif text-[13px] font-bold uppercase tracking-wider text-[#641B1E]">
              {group.groupHeading}
            </div>
          )}
          <div className="space-y-3.5">
            {group.sections.map((sec, sIdx) => (
              <div key={sIdx} className="hq-print-avoid-break">
                <div className="mb-1.5 font-serif text-[12px] font-bold text-[#1A1816]">
                  {sec.sectionTitle}
                </div>
                <div className="space-y-1.5 pl-1">
                  {sec.items.map((item, iIdx) => (
                    <p key={iIdx} className="text-[10.2px] leading-[1.5] text-[#4A4440]">
                      {item.lead && (
                        <strong className="font-semibold text-[#1A1816]">{item.lead} </strong>
                      )}
                      {item.body}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      <ExtraSectionsPrint sections={p.extraSections} />

      {p.showSignatures && (
        <SignatureRowPrint
          leftLabel={p.leftSignerLabel}
          leftSub={p.leftSignerSub}
          rightLabel={p.rightSignerLabel}
          rightSub={p.rightSignerSub}
        />
      )}
    </div>
  );
}

export function DocumentPrintRenderer(props: PrintableDocumentProps) {
  switch (props.docType) {
    case 'INVOICE':
      return <DynamicInvoicePrintView {...props} />;
    case 'RECEIPT':
      return <DynamicReceiptPrintView {...props} />;
    case 'CONTRACT':
      return <DynamicContractPrintView {...props} />;
    case 'SALES_QUOTE':
      return <DynamicSalesQuotePrintView {...props} />;
    case 'PROPOSAL':
      return <DynamicProposalPrintView {...props} />;
  }
}
