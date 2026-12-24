import type {
  CrmAccountDTO,
  CrmDealDTO,
  DocumentRecordDTO,
  DocumentStatus,
  DocumentType,
  PaymentPresetDTO,
  ProjectDTO,
} from '@/types/hq';
import { getTodayIso, parseDecimal } from '@/lib/format';

export interface KeyValueField {
  label: string;
  value: string;
}

export interface ExtraSectionBlock {
  heading: string;
  rows: KeyValueField[];
}

export interface DocumentIssuerHeader {
  brandName: string;
  brandSub: string;
  rightTitle: string;
  rightContact: string;
}

export interface InvoiceLineItem {
  title: string;
  description: string;
  share: string;
  amount: string;
}

export interface InvoicePayload {
  issuer: DocumentIssuerHeader;
  statusLabel: string;
  clientSubtitle: string;
  clientAddress: string;
  clientEmail: string;
  clientTaxId: string;
  contractRef: string;
  milestoneStage: string;
  items: InvoiceLineItem[];
  discountAmount: string;
  taxLabel: string;
  taxAmount: string;
  paidAmount: string;
  showPaymentInstructions: boolean;
  presetId: string;
  currencyLabel: string;
  paymentMethod: string;
  accountName: string;
  accountNumber: string;
  transferNote: string;
  showTerms: boolean;
  terms: string[];
  showNotesSection: boolean;
  notesHeading: string;
  notesBody: string;
  showSignatures: boolean;
  leftSignerLabel: string;
  leftSignerSub: string;
  rightSignerLabel: string;
  rightSignerSub: string;
  extraMetaRows: KeyValueField[];
  extraSections: ExtraSectionBlock[];
}

export interface ReceiptAllocationRow {
  title: string;
  description: string;
  billedAmount: string;
  previouslyPaid: string;
  paidThisReceipt: string;
  balanceLeft: string;
  isComplimentary?: boolean;
}

export interface ReceiptPayload {
  issuer: DocumentIssuerHeader;
  statusLabel: string;
  clientSubtitle: string;
  clientAddress: string;
  clientEmail: string;
  paymentDate: string;
  invoiceRef: string;
  contractRef: string;
  amountInWords: string;
  customAmountInWords: boolean;
  rows: ReceiptAllocationRow[];
  presetId: string;
  currencyLabel: string;
  paymentMethod: string;
  accountName: string;
  accountNumber: string;
  showTransactionRef: boolean;
  transactionRef: string;
  acknowledgementNote: string;
  showSignatures: boolean;
  leftSignerLabel: string;
  leftSignerSub: string;
  rightSignerLabel: string;
  rightSignerSub: string;
  extraMetaRows: KeyValueField[];
  extraSections: ExtraSectionBlock[];
}

export interface ContractClause {
  title: string;
  body: string;
}

export interface ContractScheduleARow {
  workstream: string;
  specs: string;
  sourceRef: string;
}

export interface ContractScheduleBRow {
  phase: string;
  triggerScope: string;
  share: string;
  amount: string;
}

export interface ContractScheduleCRow {
  item: string;
  terms: string;
  valueNote: string;
}

export interface ContractPayload {
  issuer: DocumentIssuerHeader;
  headerBadge: string;
  documentHeading: string;
  projectSubtitle: string;
  preparedForLine: string;
  quoteRef: string;
  productName: string;
  totalPriceLabel: string;
  governingLaw: string;
  firstPartyRep: string;
  firstPartyTradeName: string;
  firstPartyRole: string;
  firstPartyIdNo: string;
  firstPartyContact: string;
  secondPartyLegalName: string;
  secondPartyRepTitle: string;
  secondPartyLicenseNo: string;
  secondPartyShortName: string;
  recitals: string[];
  clauses: ContractClause[];
  scheduleA: ContractScheduleARow[];
  scheduleB: ContractScheduleBRow[];
  scheduleC: ContractScheduleCRow[];
  showSignatures: boolean;
  leftSignerLabel: string;
  leftSignerSub: string;
  rightSignerLabel: string;
  rightSignerSub: string;
  extraMetaRows: KeyValueField[];
  extraSections: ExtraSectionBlock[];
}

export interface ProposalPhaseRow {
  phase: string;
  description: string;
  effortHours: string;
  rate: string;
  amount: string;
}

export interface ProposalScopeGroup {
  title: string;
  bullets: string[];
}

export interface ProposalComplimentaryRow {
  item: string;
  details: string;
  chargeLabel: string;
}

export interface ProposalPayload {
  issuer: DocumentIssuerHeader;
  headingTitle: string;
  subtitle: string;
  statusLabel: string;
  preparedForAddress: string;
  preparedForAttention: string;
  validUntil: string;
  executiveSummary: string;
  showEffortColumns: boolean;
  phases: ProposalPhaseRow[];
  scopeGroups: ProposalScopeGroup[];
  showComplimentary: boolean;
  complimentaryHeading: string;
  complimentaryConditionNote: string;
  complimentaryItems: ProposalComplimentaryRow[];
  terms: string[];
  showPaymentInstructions: boolean;
  presetId: string;
  currencyLabel: string;
  paymentMethod: string;
  accountName: string;
  accountNumber: string;
  showSignatures: boolean;
  leftSignerLabel: string;
  leftSignerSub: string;
  rightSignerLabel: string;
  rightSignerSub: string;
  extraMetaRows: KeyValueField[];
  extraSections: ExtraSectionBlock[];
}

export type AnyDocumentPayload =
  | InvoicePayload
  | ReceiptPayload
  | ContractPayload
  | ProposalPayload;

export const CURRENCY_OPTIONS: Array<{ code: string; fullName: string; wordUnit: string }> = [
  { code: 'MMK', fullName: 'MMK (Myanmar Kyat)', wordUnit: 'Myanmar Kyats' },
  { code: 'THB', fullName: 'THB (Thai Baht)', wordUnit: 'Thai Baht' },
  { code: 'USD', fullName: 'USD (US Dollar)', wordUnit: 'US Dollars' },
];

export function getCurrencyDisplayName(currency: string): string {
  const found = CURRENCY_OPTIONS.find((c) => c.code === currency.toUpperCase());
  return found ? found.fullName : currency.toUpperCase();
}

export function formatDocMoney(amount: string | number, currency: string): string {
  const num = parseDecimal(amount);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  const cur = (currency || 'MMK').toUpperCase();
  const decimals = cur === 'MMK' ? (Math.abs(abs % 1) > 0.001 ? 2 : 0) : 2;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  return `${sign}${formatted} ${cur}`;
}

export function formatDocDateDisplay(dateStr: string | null | undefined): string {
  if (!dateStr) return '--';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }
  return dateStr;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

const SCALES = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];

function convertHundreds(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} Hundred`);
  }
  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const t = Math.floor(rem / 10);
      const o = rem % 10;
      parts.push(o > 0 ? `${TENS[t]}-${ONES[o]}` : TENS[t]);
    }
  }
  return parts.join(' ');
}

export function numberToEnglishWords(amount: string | number, currency: string): string {
  const num = Math.max(0, parseDecimal(amount));
  const whole = Math.floor(num);
  const cents = Math.round((num - whole) * 100);
  const cur = (currency || 'MMK').toUpperCase();
  const found = CURRENCY_OPTIONS.find((c) => c.code === cur);
  const unit = found ? found.wordUnit : cur;

  let words = '';
  if (whole === 0) {
    words = 'Zero';
  } else {
    const chunks: string[] = [];
    let remaining = whole;
    let scaleIdx = 0;
    while (remaining > 0) {
      const chunk = remaining % 1000;
      if (chunk > 0) {
        const prefix = convertHundreds(chunk);
        const scale = SCALES[scaleIdx];
        chunks.unshift(scale ? `${prefix} ${scale}` : prefix);
      }
      remaining = Math.floor(remaining / 1000);
      scaleIdx += 1;
    }
    words = chunks.join(' ');
  }

  if (cents > 0) {
    return `${words} and ${cents}/100 ${unit} Only`;
  }
  return `${words} ${unit} Only`;
}

export function defaultIssuerHeader(): DocumentIssuerHeader {
  return {
    brandName: 'Thea Solutions',
    brandSub: 'www.theasolutions.co',
    rightTitle: 'Thea Solutions Finance',
    rightContact: 'finance@theasolutions.co · business@theasolutions.co',
  };
}

export function makeZeroComplimentaryRow(): ReceiptAllocationRow {
  return {
    title: 'Complimentary Items (Included)',
    description:
      'Domain Registration (1 yr / 73,000 MMK cashback option), Development Hosting, and Business Email Setup (Zoho Mail, up to 5 accounts).',
    billedAmount: '0',
    previouslyPaid: '0',
    paidThisReceipt: '0',
    balanceLeft: '0',
    isComplimentary: true,
  };
}

export function createDefaultInvoicePayload(
  preset?: PaymentPresetDTO | null,
  docNumber = 'INV-2026-0001'
): InvoicePayload {
  const cur = preset?.currency || 'MMK';
  return {
    issuer: defaultIssuerHeader(),
    statusLabel: 'UNPAID · DUE ON RECEIPT',
    clientSubtitle: '',
    clientAddress: '',
    clientEmail: '',
    clientTaxId: '',
    contractRef: 'TS-2026-0001',
    milestoneStage: 'Project Kickoff (25%)',
    items: [
      {
        title: 'Project Kickoff',
        description:
          'Upon signing Agreement: Business Requirements Document (BRD) finalization, UI/UX design, database provisioning, and initial setup.',
        share: '25%',
        amount: '1247500',
      },
    ],
    discountAmount: '0',
    taxLabel: 'Commercial Tax',
    taxAmount: '0',
    paidAmount: '0',
    showPaymentInstructions: true,
    presetId: preset?.id || '',
    currencyLabel: getCurrencyDisplayName(cur),
    paymentMethod: preset?.paymentMethod || 'KBZPay / Mobile Transfer',
    accountName: preset?.accountName || 'Thiri Chan Nyein',
    accountNumber: preset?.accountNumber || '09457967705',
    transferNote: `Reference: ${docNumber}`,
    showTerms: true,
    terms: [
      'Please quote the invoice reference on transfer remarks and send the payment slip to finance@theasolutions.co or via Telegram/Viber.',
      'Official Payment Receipt will be issued upon cleared funds confirmation.',
    ],
    showNotesSection: false,
    notesHeading: 'Notes',
    notesBody: '',
    showSignatures: false,
    leftSignerLabel: 'Authorized Signature',
    leftSignerSub: 'Thea Solutions',
    rightSignerLabel: 'Client Acknowledgement',
    rightSignerSub: 'Authorized Representative',
    extraMetaRows: [],
    extraSections: [],
  };
}

export function createDefaultReceiptPayload(
  preset?: PaymentPresetDTO | null
): ReceiptPayload {
  const cur = preset?.currency || 'MMK';
  const today = getTodayIso();
  return {
    issuer: defaultIssuerHeader(),
    statusLabel: 'PAID · SETTLED',
    clientSubtitle: '',
    clientAddress: '',
    clientEmail: '',
    paymentDate: today,
    invoiceRef: 'INV-2026-0001',
    contractRef: 'TS-2026-0001',
    amountInWords: numberToEnglishWords('1247500', cur),
    customAmountInWords: false,
    rows: [
      {
        title: 'Project Kickoff (25%)',
        description:
          'INV-2026-0001 · BRD finalization, UI/UX design, database provisioning, and initial setup.',
        billedAmount: '1247500',
        previouslyPaid: '0',
        paidThisReceipt: '1247500',
        balanceLeft: '0',
      },
      makeZeroComplimentaryRow(),
    ],
    presetId: preset?.id || '',
    currencyLabel: getCurrencyDisplayName(cur),
    paymentMethod: preset?.paymentMethod || 'KBZPay / Mobile Transfer',
    accountName: preset?.accountName || 'Thiri Chan Nyein',
    accountNumber: preset?.accountNumber || '09457967705',
    showTransactionRef: false,
    transactionRef: '',
    acknowledgementNote:
      'This receipt confirms that Thea Solutions has received and credited the sum stated above toward the referenced invoice and agreement.',
    showSignatures: false,
    leftSignerLabel: 'Issued By',
    leftSignerSub: 'Thea Solutions Finance',
    rightSignerLabel: 'Received By / Stamp',
    rightSignerSub: 'Client Representative',
    extraMetaRows: [],
    extraSections: [],
  };
}

export function createDefaultContractPayload(): ContractPayload {
  return {
    issuer: {
      brandName: 'Thea Solutions',
      brandSub: 'www.theasolutions.co',
      rightTitle: 'Thea Solutions Legal & Delivery',
      rightContact: 'business@theasolutions.co · finance@theasolutions.co',
    },
    headerBadge: 'CLIENT AGREEMENT',
    documentHeading: 'SOFTWARE DEVELOPMENT, EXTENSION, LICENSING & SERVICES AGREEMENT',
    projectSubtitle: 'Custom Software System & Integration Agreement',
    preparedForLine: 'Prepared for Client Organization — Incorporating Quotation and Project Proposal',
    quoteRef: 'Quote #0001',
    productName: 'Custom Platform & Extension Modules',
    totalPriceLabel: '4,990,000 MMK (Source Code Excluded)',
    governingLaw: 'Laws of the Republic of the Union of Myanmar',
    firstPartyRep: 'Authorized Solutions Lead',
    firstPartyTradeName: 'Thea Solutions',
    firstPartyRole: 'Solutions Lead',
    firstPartyIdNo: '',
    firstPartyContact: 'www.theasolutions.co | business@theasolutions.co',
    secondPartyLegalName: 'Client Organization Name',
    secondPartyRepTitle: 'Authorized Representative & Title',
    secondPartyLicenseNo: '',
    secondPartyShortName: 'Client',
    recitals: [
      'Thea Solutions designs, develops, licenses, and deploys custom software systems, automation workflows, and enterprise extensions.',
      'The Client wishes to engage Thea Solutions to architect and deliver the Project Modules set forth in Schedule A under the milestone payment schedule in Schedule B.',
    ],
    clauses: [
      {
        title: '1. Scope of Services & Deliverables',
        body: 'Thea Solutions shall engineer, configure, test, and deploy the Project Modules specified in Schedule A. All technical architecture and acceptance criteria follow the signed Quotation and Project Proposal.',
      },
      {
        title: '2. Delivery Cadence & Acceptance (UAT)',
        body: 'Work is delivered across structured phases. Following delivery of each Phase to staging, the Client has five (5) business days to conduct User Acceptance Testing (UAT). If no material reproducible defect is reported within the review window, the Phase is deemed accepted.',
      },
      {
        title: '3. Fees & Payment Schedule',
        body: 'The Total Contract Price is payable strictly according to the milestones in Schedule B. Work on subsequent phases commences upon settlement of the corresponding milestone invoice and written/staging confirmation.',
      },
      {
        title: '4. Intellectual Property & Licensing',
        body: 'Unless explicitly acquired via a separate written buyout addendum, Thea Solutions retains underlying framework IP and custom source code ownership while granting the Client a perpetual, non-exclusive operational license to run the deployed system for its internal business operations upon full contract settlement.',
      },
      {
        title: '5. Client Data Ownership & Confidentiality',
        body: 'All operational records, transactional data, and client-uploaded assets remain the exclusive property of the Client. Both parties agree to maintain strict confidentiality over proprietary business logic, pricing, and credentials.',
      },
      {
        title: '6. Limited Warranty & Post-Launch Support',
        body: 'For thirty (30) days after production launch, Thea Solutions will remediate material, reproducible defects within agreed scope at no additional charge. Out-of-scope enhancements or third-party API changes are handled via Change Order.',
      },
    ],
    scheduleA: [
      {
        workstream: 'Project Kickoff & Foundation',
        specs: 'Finalize Business Requirements Document (BRD), UI/UX alignment, and database provisioning.',
        sourceRef: 'Kickoff Milestone',
      },
      {
        workstream: 'Phase 1: Core Modules',
        specs: 'Core domain workflows, role-based access control, and primary operational dashboards.',
        sourceRef: 'Phase 1 Spec',
      },
      {
        workstream: 'Phase 2: Reporting & Handover',
        specs: 'Printable reports, audit trail verification, production deployment, and staff onboarding.',
        sourceRef: 'Phase 2 Spec',
      },
    ],
    scheduleB: [
      {
        phase: 'Project Kickoff',
        triggerScope: 'Upon contract execution; BRD finalization and core setup.',
        share: '25%',
        amount: '1247500',
      },
      {
        phase: 'Phase 1 Delivery',
        triggerScope: 'Upon staging deployment of core workflows.',
        share: '35%',
        amount: '1746500',
      },
      {
        phase: 'Final Launch & Handover',
        triggerScope: 'Upon UAT acceptance and production go-live.',
        share: '40%',
        amount: '1996000',
      },
    ],
    scheduleC: [
      {
        item: 'Domain & Business Email Setup',
        terms: 'One-year domain registration or cashback option plus up to 5 Zoho Mail accounts.',
        valueNote: 'Included at no charge',
      },
    ],
    showSignatures: true,
    leftSignerLabel: 'For Thea Solutions (First Party)',
    leftSignerSub: 'Authorized Signatory & Date',
    rightSignerLabel: 'For Client (Second Party)',
    rightSignerSub: 'Authorized Signatory & Date',
    extraMetaRows: [],
    extraSections: [],
  };
}

export function createDefaultProposalPayload(
  preset?: PaymentPresetDTO | null
): ProposalPayload {
  const cur = preset?.currency || 'MMK';
  const today = getTodayIso();
  return {
    issuer: defaultIssuerHeader(),
    headingTitle: 'PROJECT PROPOSAL & QUOTATION',
    subtitle: 'Bespoke Software Architecture, Delivery Plan & Investment Schedule',
    statusLabel: 'PROPOSAL · VALID 30 DAYS',
    preparedForAddress: '',
    preparedForAttention: '',
    validUntil: today,
    executiveSummary:
      'This proposal outlines the technical architecture, phased delivery roadmap, and fixed-milestone investment schedule designed by Thea Solutions to modernize and automate client operations.',
    showEffortColumns: false,
    phases: [
      {
        phase: 'Phase 1: Discovery, Architecture & UI/UX',
        description: 'BRD finalization, system schema design, interactive wireframes, and environment setup.',
        effortHours: '40 hrs',
        rate: '-',
        amount: '1247500',
      },
      {
        phase: 'Phase 2: Core Engineering & Integrations',
        description: 'Full-stack workflow engineering, role-based security, reporting, and API integrations.',
        effortHours: '120 hrs',
        rate: '-',
        amount: '2495000',
      },
      {
        phase: 'Phase 3: QA, Deployment & Training',
        description: 'End-to-end verification, production rollout, documentation, and team handover.',
        effortHours: '40 hrs',
        rate: '-',
        amount: '1247500',
      },
    ],
    scopeGroups: [
      {
        title: 'Core Platform Capabilities',
        bullets: [
          'Dedicated cloud deployment with encrypted backups and role-based access control.',
          'Responsive web & mobile experience tailored to day-to-day operational workflows.',
        ],
      },
    ],
    showComplimentary: true,
    complimentaryHeading: 'Complimentary Items & Services',
    complimentaryConditionNote:
      'The Client receives these complimentary items and services when this quotation is accepted prior to the expiration date.',
    complimentaryItems: [
      {
        item: 'Domain Registration (1 Year)',
        details: 'One primary domain within USD 20 budget (or 73,000 MMK cashback if already owned).',
        chargeLabel: '0 (Included)',
      },
      {
        item: 'Development Hosting',
        details: 'Zero server hosting charges during the active development and staging period.',
        chargeLabel: '0 (Included)',
      },
      {
        item: 'Business Email Setup',
        details: 'Zoho Mail setup for up to five (5) organizational accounts.',
        chargeLabel: '0 (Included)',
      },
    ],
    terms: [
      'Delivery & Acceptance: Each Phase is delivered with 5–10 business days for Client acceptance testing.',
      'Warranty: 30-day post-launch warranty covers reproducible defects within the agreed quotation scope.',
      'Change Requests: Features outside the agreed scope are estimated and approved via written Change Order.',
    ],
    showPaymentInstructions: false,
    presetId: preset?.id || '',
    currencyLabel: getCurrencyDisplayName(cur),
    paymentMethod: preset?.paymentMethod || 'KBZPay / Mobile Transfer',
    accountName: preset?.accountName || 'Thiri Chan Nyein',
    accountNumber: preset?.accountNumber || '09457967705',
    showSignatures: false,
    leftSignerLabel: 'Prepared By',
    leftSignerSub: 'Thea Solutions',
    rightSignerLabel: 'Accepted By',
    rightSignerSub: 'Client Representative & Date',
    extraMetaRows: [],
    extraSections: [],
  };
}

export function computeInvoiceTotals(payload: InvoicePayload): {
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  paid: number;
  balanceDue: number;
} {
  const subtotal = payload.items.reduce((sum, item) => sum + parseDecimal(item.amount), 0);
  const discount = Math.max(0, parseDecimal(payload.discountAmount));
  const tax = Math.max(0, parseDecimal(payload.taxAmount));
  const grandTotal = Math.max(0, subtotal - discount + tax);
  const paid = Math.max(0, parseDecimal(payload.paidAmount));
  const balanceDue = Math.max(0, grandTotal - paid);
  return { subtotal, discount, tax, grandTotal, paid, balanceDue };
}

export function computeReceiptTotals(payload: ReceiptPayload): {
  billedTotal: number;
  previouslyPaidTotal: number;
  paidThisReceiptTotal: number;
  balanceLeftTotal: number;
} {
  return payload.rows.reduce(
    (acc, row) => ({
      billedTotal: acc.billedTotal + parseDecimal(row.billedAmount),
      previouslyPaidTotal: acc.previouslyPaidTotal + parseDecimal(row.previouslyPaid),
      paidThisReceiptTotal: acc.paidThisReceiptTotal + parseDecimal(row.paidThisReceipt),
      balanceLeftTotal: acc.balanceLeftTotal + parseDecimal(row.balanceLeft),
    }),
    { billedTotal: 0, previouslyPaidTotal: 0, paidThisReceiptTotal: 0, balanceLeftTotal: 0 }
  );
}

export function computeDocumentTotalAmount(
  docType: DocumentType,
  payload: AnyDocumentPayload
): string {
  if (docType === 'INVOICE') {
    return computeInvoiceTotals(payload as InvoicePayload).grandTotal.toFixed(2).replace(/\.00$/, '');
  }
  if (docType === 'RECEIPT') {
    return Math.max(0, computeReceiptTotals(payload as ReceiptPayload).paidThisReceiptTotal)
      .toFixed(2)
      .replace(/\.00$/, '');
  }
  if (docType === 'CONTRACT') {
    const sum = (payload as ContractPayload).scheduleB.reduce(
      (acc, r) => acc + parseDecimal(r.amount),
      0
    );
    return Math.max(0, sum).toFixed(2).replace(/\.00$/, '');
  }
  const sum = (payload as ProposalPayload).phases.reduce(
    (acc, r) => acc + parseDecimal(r.amount),
    0
  );
  return Math.max(0, sum).toFixed(2).replace(/\.00$/, '');
}

export function buildReceiptSeedFromInvoice(
  invoiceDoc: DocumentRecordDTO,
  preset?: PaymentPresetDTO | null
): {
  title: string;
  status: DocumentStatus;
  currency: string;
  issueDate: string;
  clientName: string;
  accountId: string | null;
  projectId: string | null;
  dealId: string | null;
  relatedDocId: string;
  payload: ReceiptPayload;
} {
  const inv = invoiceDoc.payload as unknown as Partial<InvoicePayload>;
  const items = Array.isArray(inv.items) && inv.items.length > 0 ? inv.items : [];
  const rows: ReceiptAllocationRow[] = items.map((it) => {
    const amt = String(parseDecimal(it.amount));
    return {
      title: it.share ? `${it.title} (${it.share})` : it.title,
      description: `${invoiceDoc.docNumber} · ${it.description}`,
      billedAmount: amt,
      previouslyPaid: '0',
      paidThisReceipt: amt,
      balanceLeft: '0',
    };
  });
  rows.push(makeZeroComplimentaryRow());

  const paidSum = rows.reduce((s, r) => s + parseDecimal(r.paidThisReceipt), 0);
  const currency = invoiceDoc.currency || 'MMK';
  const today = getTodayIso();

  const payload: ReceiptPayload = {
    issuer: inv.issuer ?? defaultIssuerHeader(),
    statusLabel: 'PAID · SETTLED',
    clientSubtitle: inv.clientSubtitle || '',
    clientAddress: inv.clientAddress || '',
    clientEmail: inv.clientEmail || '',
    paymentDate: today,
    invoiceRef: invoiceDoc.docNumber,
    contractRef: inv.contractRef || '',
    amountInWords: numberToEnglishWords(paidSum, currency),
    customAmountInWords: false,
    rows,
    presetId: inv.presetId || preset?.id || '',
    currencyLabel: inv.currencyLabel || getCurrencyDisplayName(currency),
    paymentMethod: inv.paymentMethod || preset?.paymentMethod || 'KBZPay / Mobile Transfer',
    accountName: inv.accountName || preset?.accountName || 'Thiri Chan Nyein',
    accountNumber: inv.accountNumber || preset?.accountNumber || '09457967705',
    showTransactionRef: false,
    transactionRef: '',
    acknowledgementNote: `This receipt confirms that Thea Solutions has received and credited the sum stated above toward Invoice ${invoiceDoc.docNumber}${inv.contractRef ? ` under Agreement ${inv.contractRef}` : ''}.`,
    showSignatures: false,
    leftSignerLabel: 'Issued By',
    leftSignerSub: 'Thea Solutions Finance',
    rightSignerLabel: 'Received By / Stamp',
    rightSignerSub: 'Client Representative',
    extraMetaRows: [],
    extraSections: [],
  };

  return {
    title: `Payment Receipt — ${invoiceDoc.clientName} (${invoiceDoc.docNumber})`,
    status: 'PAID',
    currency,
    issueDate: today,
    clientName: invoiceDoc.clientName,
    accountId: invoiceDoc.accountId,
    projectId: invoiceDoc.projectId,
    dealId: invoiceDoc.dealId,
    relatedDocId: invoiceDoc.id,
    payload,
  };
}

export function applyCrmEntitiesToPayload<T extends AnyDocumentPayload>(
  docType: DocumentType,
  payload: T,
  opts: {
    account?: CrmAccountDTO | null;
    project?: ProjectDTO | null;
    deal?: CrmDealDTO | null;
  }
): {
  payload: T;
  clientName?: string;
  currency?: string;
  titleSuggestion?: string;
} {
  const { account, project, deal } = opts;
  const clientName = account?.name || project?.accountName || undefined;
  const currency = project?.currency || deal?.currency || undefined;
  const cloned = JSON.parse(JSON.stringify(payload)) as AnyDocumentPayload;

  if (docType === 'INVOICE') {
    const p = cloned as InvoicePayload;
    if (account?.country && !p.clientAddress) p.clientAddress = account.country;
    if (project) {
      p.contractRef = project.code;
      p.milestoneStage = project.phases[0]?.name || p.milestoneStage;
    }
    if (currency) p.currencyLabel = getCurrencyDisplayName(currency);
  } else if (docType === 'RECEIPT') {
    const p = cloned as ReceiptPayload;
    if (account?.country && !p.clientAddress) p.clientAddress = account.country;
    if (project) p.contractRef = project.code;
    if (currency) p.currencyLabel = getCurrencyDisplayName(currency);
  } else if (docType === 'CONTRACT') {
    const p = cloned as ContractPayload;
    if (account?.name) {
      p.secondPartyLegalName = account.name;
      p.secondPartyShortName = account.name;
      p.preparedForLine = `Prepared for ${account.name} — Incorporating Quotation and Project Proposal`;
    }
    if (project) {
      p.productName = project.name;
      p.projectSubtitle = `${project.name} (${project.code})`;
      p.totalPriceLabel = `${formatDocMoney(project.budgetAmount, project.currency)} (Source Code Excluded)`;
      if (project.phases.length > 0) {
        p.scheduleA = project.phases.map((ph) => ({
          workstream: ph.name,
          specs: ph.summary || ph.milestones.map((m) => m.title).join('; ') || 'Phase deliverables',
          sourceRef: project.code,
        }));
      }
    } else if (deal) {
      p.productName = deal.title;
      p.projectSubtitle = deal.title;
      p.totalPriceLabel = `${formatDocMoney(deal.estimatedValue, deal.currency)} (Source Code Excluded)`;
    }
  } else if (docType === 'PROPOSAL') {
    const p = cloned as ProposalPayload;
    if (account?.name) {
      p.subtitle = `Prepared for ${account.name}`;
      if (account.country) p.preparedForAddress = account.country;
    }
    if (project && project.phases.length > 0) {
      const totalBudget = Math.max(0, parseDecimal(project.budgetAmount));
      const count = project.phases.length;
      const evenShare = Math.floor(totalBudget / count);
      let remaining = totalBudget - evenShare * count;
      p.phases = project.phases.map((ph, idx) => {
        const alloc = idx === count - 1 ? evenShare + remaining : evenShare;
        return {
          phase: ph.name,
          description: ph.summary || 'Agreed engineering deliverables',
          effortHours: '-',
          rate: '-',
          amount: String(alloc),
        };
      });
    } else if (deal) {
      p.phases = [
        {
          phase: deal.title,
          description: 'Full engagement delivery as scoped.',
          effortHours: '-',
          rate: '-',
          amount: String(parseDecimal(deal.estimatedValue)),
        },
      ];
    }
  }

  const labelTarget = project?.name || deal?.title || account?.name || '';
  return {
    payload: cloned as T,
    clientName,
    currency,
    titleSuggestion: labelTarget ? `${docType.charAt(0) + docType.slice(1).toLowerCase()} — ${labelTarget}` : undefined,
  };
}
