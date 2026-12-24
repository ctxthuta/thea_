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

export interface SalesQuotePhaseRow {
  phase: string;
  description: string;
  effortHours: string;
  rate: string;
  amount: string;
}

export interface SalesQuoteComplimentaryRow {
  item: string;
  details: string;
}

export interface SalesQuoteTermItem {
  title: string;
  body: string;
}

export interface SalesQuotePayload {
  issuer: DocumentIssuerHeader;
  headingTitle: string;
  statusLabel: string;
  preparedForAttention: string;
  preparedForAddress: string;
  validUntil: string;
  proposalRef: string;
  showEffortColumns: boolean;
  phases: SalesQuotePhaseRow[];
  showComplimentary: boolean;
  complimentaryHeading: string;
  complimentaryConditionNote: string;
  complimentaryItems: SalesQuoteComplimentaryRow[];
  complimentaryFooterLabel: string;
  complimentaryFooterValue: string;
  termsHeading: string;
  terms: SalesQuoteTermItem[];
  showAcceptanceBlock: boolean;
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

export interface ProposalDeliveryPhaseRow {
  phase: string;
  deliverables: string;
}

export interface ProposalSectionItem {
  lead: string;
  body: string;
}

export interface ProposalSection {
  sectionTitle: string;
  items: ProposalSectionItem[];
}

export interface ProposalSectionGroup {
  groupHeading: string;
  sections: ProposalSection[];
}

export interface ProposalPayload {
  issuer: DocumentIssuerHeader;
  headingTitle: string;
  productSubtitle: string;
  statusLabel: string;
  preparedForAttention: string;
  preparedForAddress: string;
  preparedBy: string;
  overviewHeading: string;
  executiveSummary: string;
  phasesHeading: string;
  deliveryPhases: ProposalDeliveryPhaseRow[];
  sectionGroups: ProposalSectionGroup[];
  estimatedBudget: string;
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
  | SalesQuotePayload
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

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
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
    preparedForLine:
      'Prepared for Client Organization — Incorporating Sales Quotation and Project Proposal',
    quoteRef: 'Quote #0001',
    productName: 'Custom Platform & Extension Modules',
    totalPriceLabel: '4,990,000 MMK (Source Code Excluded)',
    governingLaw: 'Laws of the Republic of the Union of Myanmar',
    firstPartyRep: 'Thiri Chan Nyein',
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
      'The Client operates facilities/operations and wishes to adopt and extend the Software System incorporating the Project Proposal and Sales Quotation under the terms set forth herein.',
    ],
    clauses: [
      {
        title: '1. Definitions and Interpretation',
        body: '"Project Modules" means the custom features, workflows, and enhancements specified in Schedule A. "Contract Price" means the aggregate fee specified in Schedule B. "Source Code" means the human-readable programming code, database migration scripts, repositories, build configurations, and proprietary modules of the platform.',
      },
      {
        title: '2. Scope of Services & Deliverables',
        body: 'Thea Solutions shall engineer, configure, test, and deploy the Project Modules specified in Schedule A. Authorized users may access the system concurrently without arbitrary per-user license penalties unless separately scoped.',
      },
      {
        title: '3. Timeline, Weekly UAT Releases & Acceptance',
        body: 'Work is delivered in incremental staging releases. Following delivery notice of each Phase, the Client has ten (10) Business Days (the UAT Period) to inspect deliverables and report material reproducible defects in writing.',
      },
      {
        title: '4. Fees and Payment Schedule',
        body: 'The Total Contract Price is payable strictly according to the milestones in Schedule B. Each Phase payment is due prior to or upon initiation of that Phase via official invoice.',
      },
      {
        title: '5. Complementary Items, Hosting & Post-Launch Support',
        body: 'Complementary items listed in Schedule C take effect upon execution and Kickoff settlement. Cloud hosting infrastructure is provisioned and managed by Thea Solutions, with optional post-launch support plans discussed separately prior to production handover.',
      },
      {
        title: '6. Client Responsibilities & Change Management',
        body: 'Within five (5) Business Days of execution, the Client shall supply required operational inputs, domain assets, and review feedback. Requests outside Schedule A require a mutually signed written Change Request.',
      },
      {
        title: '7. Intellectual Property Rights & Source Code Exclusion',
        body: 'Thea Solutions retains exclusive ownership of the core platform and all Extension Module Source Code. Conditioned upon full payment of the Contract Price, Thea Solutions grants the Client a perpetual, non-exclusive license to operate the deployed application for internal business operations. Source Code is excluded from this Contract Price and is not provided or sold.',
      },
      {
        title: '8. Client Data Ownership & Confidentiality',
        body: 'The Client retains full and exclusive ownership of all Client Data entered into the system. Both Parties agree to hold all pricing, technical details, and proprietary operational records in strict confidence.',
      },
      {
        title: '9. Limited 30-Day Warranty & Limitation of Liability',
        body: 'For thirty (30) calendar days following final acceptance, Thea Solutions will remediate material reproducible defects within agreed scope at no charge. Aggregate cumulative liability of Thea Solutions under this Agreement shall not exceed the total Contract Price actually paid.',
      },
      {
        title: '10. Governing Law & Dispute Resolution',
        body: 'This Agreement is governed by the laws stated in the Agreement Summary above. Both Parties shall first attempt good-faith executive resolution for any dispute before formal proceedings.',
      },
    ],
    scheduleA: [
      {
        workstream: 'Project Kickoff & Foundation',
        specs: 'Finalize Business Requirements Document (BRD), UI/UX alignment, and database provisioning.',
        sourceRef: 'Quote (Kickoff)',
      },
      {
        workstream: 'Phase 1: Core Modules',
        specs: 'Core domain workflows, immutable configuration snapshots, and role-based access controls.',
        sourceRef: 'Quote (Phase 1)',
      },
      {
        workstream: 'Phase 2: Reporting & Handover',
        specs: 'Printable A4 operational templates, audit logging, production launch, and team handover.',
        sourceRef: 'Quote (Phase 2)',
      },
    ],
    scheduleB: [
      {
        phase: 'Project Kickoff',
        triggerScope: 'Upon signing Agreement; BRD finalization, UI/UX & database setup.',
        share: '25%',
        amount: '1247500',
      },
      {
        phase: 'Phase 1 Delivery',
        triggerScope: 'Upon staging deployment of core workflows and verification.',
        share: '25%',
        amount: '1247500',
      },
      {
        phase: 'Phase 2 Delivery',
        triggerScope: 'Upon reporting, automation, and integration delivery.',
        share: '25%',
        amount: '1247500',
      },
      {
        phase: 'Phase 3 & Production Launch',
        triggerScope: 'Upon final UAT acceptance and production handover.',
        share: '25%',
        amount: '1247500',
      },
    ],
    scheduleC: [
      {
        item: 'Domain Registration',
        terms: 'One-year domain registration (USD 20 budget) or 73,000 MMK cashback if already owned.',
        valueNote: 'Included at no charge',
      },
      {
        item: 'Development Hosting',
        terms: 'Server hosting charges waived during the active development period.',
        valueNote: 'Included at no charge',
      },
      {
        item: 'Business Email Setup',
        terms: 'Zoho Mail setup for up to five (5) organizational accounts.',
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

export function createDefaultSalesQuotePayload(
  preset?: PaymentPresetDTO | null
): SalesQuotePayload {
  const cur = preset?.currency || 'MMK';
  const today = getTodayIso();
  const expDate = addDaysIso(today, 30);
  return {
    issuer: defaultIssuerHeader(),
    headingTitle: 'SALES QUOTE',
    statusLabel: 'VALID · OPEN QUOTE',
    preparedForAttention: '',
    preparedForAddress: '',
    validUntil: expDate,
    proposalRef: '',
    showEffortColumns: false,
    phases: [
      {
        phase: 'Project Kickoff',
        description:
          'Finalization of the Business Requirements Document (BRD) to accurately map all requested workflows, UI/UX adjustments, and initial database provisioning.',
        effortHours: '40 hrs',
        rate: '-',
        amount: '1247500',
      },
      {
        phase: 'Phase 1: Core Architecture & Workflows',
        description:
          'Implementation of core operational modules, audit trail history, and role-based access workflows across desktop and mobile interfaces.',
        effortHours: '120 hrs',
        rate: '-',
        amount: '1247500',
      },
      {
        phase: 'Phase 2: Reporting & Automation',
        description:
          'Development of printable A4 operational reports, automated verification checklists, and scheduled notification workflows.',
        effortHours: '80 hrs',
        rate: '-',
        amount: '1247500',
      },
      {
        phase: 'Phase 3: Integration, Financial & Launch',
        description:
          'Partner pricing & financial reporting, alerts/reconciliation, and full production deployment with training handover.',
        effortHours: '80 hrs',
        rate: '-',
        amount: '1247500',
      },
    ],
    showComplimentary: true,
    complimentaryHeading: 'Complimentary Items and Services',
    complimentaryConditionNote:
      'The Client will receive these complimentary items and services only if the Client accepts this quotation before the expiry date stated above.',
    complimentaryItems: [
      {
        item: 'Domain Registration',
        details:
          'The Client will receive one domain registration for one year, within a USD 20 budget. The Client will pay renewal fees from the second year onward. If the Client already owns a domain, the Client will receive 73,000 MMK cashback, calculated at 3,650 MMK per USD for USD 20.',
      },
      {
        item: 'Development Hosting',
        details: 'The Client will not incur server hosting charges during the development period.',
      },
      {
        item: 'Business Email Setup',
        details:
          'Thea Solutions will set up basic business email for the Client using Zoho Mail, including up to five user accounts.',
      },
    ],
    complimentaryFooterLabel: 'Charge:',
    complimentaryFooterValue: 'Included at no additional cost',
    termsHeading: 'THIS QUOTATION IS SUBJECT TO THE FOLLOWING TERMS AND CONDITIONS:',
    terms: [
      {
        title: '1. Delivery Timeline',
        body: 'Delivery of each Phase will follow the agreed milestone schedule upon receipt of the signed Quotation and the applicable Phase payment. The Client shall have 10 business days to test and accept each deliverable. If no material bugs are reported in writing within this period, the deliverable is deemed accepted.',
      },
      {
        title: '2. Warranty',
        body: 'For 30 days after final acceptance, Thea Solutions will fix material, reproducible bugs at no additional cost. This warranty does not cover errors from Client modifications, third-party API changes, or new feature requests. This is the sole warranty provided.',
      },
      {
        title: '3. Client Responsibilities',
        body: 'The Client must provide all required content, access credentials, and assets within 5 business days of signing. Delays caused by the Client or by third-party services (e.g., hosting providers, APIs) are not the responsibility of Thea Solutions.',
      },
      {
        title: '4. Limitation of Liability',
        body: "Thea Solutions' total liability to the Client for any claim arising from this quotation shall not exceed the total amount paid by the Client under this Quotation. In no event shall Thea Solutions be liable for lost profits, data loss, or business interruption.",
      },
      {
        title: '5. Governing Law',
        body: 'This Quotation and resulting agreement shall be governed by and construed in accordance with the laws of the Republic of the Union of Myanmar.',
      },
      {
        title: '6. Acceptance',
        body: 'This Quotation may be accepted by signing below and making the applicable Phase payment (or issuing a Purchase Order referencing this Quote number). By signing below, the Client agrees to the terms above.',
      },
    ],
    showAcceptanceBlock: true,
    showPaymentInstructions: false,
    presetId: preset?.id || '',
    currencyLabel: getCurrencyDisplayName(cur),
    paymentMethod: preset?.paymentMethod || 'KBZPay / Mobile Transfer',
    accountName: preset?.accountName || 'Thiri Chan Nyein',
    accountNumber: preset?.accountNumber || '09457967705',
    showSignatures: false,
    leftSignerLabel: 'For Thea Solutions',
    leftSignerSub: 'Authorized Representative & Date',
    rightSignerLabel: 'Client Signatory',
    rightSignerSub: 'Authorized Representative & Date',
    extraMetaRows: [],
    extraSections: [],
  };
}

export function createDefaultProposalPayload(): ProposalPayload {
  return {
    issuer: {
      brandName: 'Thea Solutions',
      brandSub: 'www.theasolutions.co',
      rightTitle: 'Technical & Solution Proposal',
      rightContact: 'business@theasolutions.co · finance@theasolutions.co',
    },
    headingTitle: 'PROJECT PROPOSAL',
    productSubtitle: 'SYSTEM EXTENSION & WORKFLOW ARCHITECTURE',
    statusLabel: 'PROPOSAL',
    preparedForAttention: '',
    preparedForAddress: '',
    preparedBy: 'Thea Solutions',
    overviewHeading: 'PROJECT OVERVIEW',
    executiveSummary:
      'Thea Solutions proposes a phased software architecture and extension roadmap designed to eliminate manual transcription errors, protect historical operational records, automate partner reporting, and enable multi-branch mobile access.',
    phasesHeading: 'DELIVERY PHASES',
    deliveryPhases: [
      {
        phase: 'Project Kickoff',
        deliverables:
          'Finalize the Business Requirements Document (BRD), design core mobile/web workflows, and provision the cloud database.',
      },
      {
        phase: 'Phase 1',
        deliverables:
          'Immutable configuration snapshots, structured change request & audit trail workflows, and multi-branch access.',
      },
      {
        phase: 'Phase 2',
        deliverables:
          'Printable A4 operational checklists, split/partial official PDF reports, and authorized digital signatory workflows.',
      },
      {
        phase: 'Phase 3',
        deliverables:
          'Automated partner pricing tiers & commissions, inventory variance alerts, and scheduled end-of-day financial close reports.',
      },
    ],
    sectionGroups: [
      {
        groupHeading: 'SCOPE OF WORK',
        sections: [
          {
            sectionTitle: '1. Core Data & Workflow Integrity',
            items: [
              {
                lead: 'Immutable record snapshots.',
                body: 'When staff create operational records, the system preserves active configurations as an immutable snapshot so historical transactions remain intact when items or packages are later updated or archived.',
              },
              {
                lead: 'Controlled revisions & audit trail.',
                body: 'Every edit records the user account, field delta, and timestamp in an immutable audit log for full operational accountability.',
              },
            ],
          },
          {
            sectionTitle: '2. Reporting & Automated Verification',
            items: [
              {
                lead: 'A4 operational printouts.',
                body: 'Generate structured pre-verification checklists and official A4 PDF deliverables formatted cleanly for branch and partner distribution.',
              },
              {
                lead: 'End-of-day summaries.',
                body: 'Compile daily settlement balances and departmental counts on schedule with optional automated email delivery to management.',
              },
            ],
          },
        ],
      },
      {
        groupHeading: 'ACCESS, DELIVERY & SUPPORT',
        sections: [
          {
            sectionTitle: '3. Multi-Branch Access & Delivery Cadence',
            items: [
              {
                lead: 'Role-based branch permissions.',
                body: 'Staff operate concurrently across offices and mobile devices under scoped roles for reception, operations, branch managers, and administrators without per-device licensing caps.',
              },
              {
                lead: 'Weekly staging releases.',
                body: 'Core development spans an estimated 1.5 to 3 months with incremental weekly staging releases so client teams can validate workflows continuously during UAT.',
              },
            ],
          },
          {
            sectionTitle: '4. Post-Launch Support & Hosting',
            items: [
              {
                lead: 'First-month transition care.',
                body: 'Thea Solutions provides one month of post-launch stabilization support covering staff onboarding, operational tuning, and bug remediation.',
              },
              {
                lead: 'Managed cloud hosting.',
                body: 'Production infrastructure is provisioned and managed cleanly by Thea Solutions on dedicated cloud servers.',
              },
            ],
          },
        ],
      },
    ],
    estimatedBudget: '0',
    showSignatures: false,
    leftSignerLabel: 'Prepared By',
    leftSignerSub: 'Thea Solutions',
    rightSignerLabel: 'Acknowledged By',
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
  if (docType === 'SALES_QUOTE') {
    const sum = (payload as SalesQuotePayload).phases.reduce(
      (acc, r) => acc + parseDecimal(r.amount),
      0
    );
    return Math.max(0, sum).toFixed(2).replace(/\.00$/, '');
  }
  const budget = parseDecimal((payload as ProposalPayload).estimatedBudget);
  return Math.max(0, budget).toFixed(2).replace(/\.00$/, '');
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

export function buildInvoiceSeedFromQuote(
  quoteDoc: DocumentRecordDTO,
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
  payload: InvoicePayload;
} {
  const qt = quoteDoc.payload as unknown as Partial<SalesQuotePayload>;
  const phases = Array.isArray(qt.phases) && qt.phases.length > 0 ? qt.phases : [];
  const totalSum = phases.reduce((s, r) => s + parseDecimal(r.amount), 0);
  const firstPhase = phases[0];
  const basePayload = createDefaultInvoicePayload(preset);

  const items: InvoiceLineItem[] =
    phases.length > 0
      ? phases.map((ph) => {
          const amt = parseDecimal(ph.amount);
          const pct = totalSum > 0 ? `${Math.round((amt / totalSum) * 100)}%` : '-';
          return {
            title: ph.phase,
            description: ph.description,
            share: pct,
            amount: String(amt),
          };
        })
      : basePayload.items;

  return {
    title: `Invoice — ${quoteDoc.clientName} (${quoteDoc.docNumber})`,
    status: 'ISSUED',
    currency: quoteDoc.currency || preset?.currency || 'MMK',
    issueDate: getTodayIso(),
    clientName: quoteDoc.clientName,
    accountId: quoteDoc.accountId,
    projectId: quoteDoc.projectId,
    dealId: quoteDoc.dealId,
    relatedDocId: quoteDoc.id,
    payload: {
      ...basePayload,
      clientAddress: qt.preparedForAddress || '',
      clientSubtitle: qt.preparedForAttention || '',
      contractRef: quoteDoc.docNumber,
      milestoneStage: firstPhase?.phase || 'Project Kickoff',
      items,
      currencyLabel: getCurrencyDisplayName(quoteDoc.currency || preset?.currency || 'MMK'),
    },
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
      p.preparedForLine = `Prepared for ${account.name} — Incorporating Sales Quotation and Project Proposal`;
    }
    if (project) {
      p.productName = project.name;
      p.projectSubtitle = `${project.name} (${project.code})`;
      p.totalPriceLabel = `${formatDocMoney(project.budgetAmount, project.currency)} (Source Code Excluded)`;
      if (project.phases.length > 0) {
        p.scheduleA = project.phases.map((ph) => ({
          workstream: ph.name,
          specs:
            ph.summary || ph.milestones.map((m) => m.title).join('; ') || 'Phase deliverables',
          sourceRef: project.code,
        }));
      }
    } else if (deal) {
      p.productName = deal.title;
      p.projectSubtitle = deal.title;
      p.totalPriceLabel = `${formatDocMoney(deal.estimatedValue, deal.currency)} (Source Code Excluded)`;
    }
  } else if (docType === 'SALES_QUOTE') {
    const p = cloned as SalesQuotePayload;
    if (account?.country && !p.preparedForAddress) p.preparedForAddress = account.country;
    if (currency) p.currencyLabel = getCurrencyDisplayName(currency);
    if (project && project.phases.length > 0) {
      const totalBudget = Math.max(0, parseDecimal(project.budgetAmount));
      const count = project.phases.length;
      const evenShare = Math.floor(totalBudget / count);
      const remaining = totalBudget - evenShare * count;
      p.phases = project.phases.map((ph, idx) => ({
        phase: ph.name,
        description: ph.summary || 'Agreed engineering deliverables',
        effortHours: '-',
        rate: '-',
        amount: String(idx === count - 1 ? evenShare + remaining : evenShare),
      }));
    } else if (deal) {
      p.phases = [
        {
          phase: deal.title,
          description: 'Full engagement delivery as scoped.',
          effortHours: '-',
          rate: '-',
          amount: String(Math.max(0, parseDecimal(deal.estimatedValue))),
        },
      ];
    }
  } else if (docType === 'PROPOSAL') {
    const p = cloned as ProposalPayload;
    if (account?.country && !p.preparedForAddress) p.preparedForAddress = account.country;
    if (project) {
      p.headingTitle = `${project.name} Proposal`.toUpperCase();
      p.productSubtitle = project.code;
      if (project.summary) p.executiveSummary = project.summary;
      if (project.phases.length > 0) {
        p.deliveryPhases = project.phases.map((ph) => ({
          phase: ph.name,
          deliverables:
            ph.summary || ph.milestones.map((m) => m.title).join('; ') || 'Phase deliverables',
        }));
      }
    } else if (deal) {
      p.headingTitle = `${deal.title} Proposal`.toUpperCase();
    }
  }

  const labelTarget = project?.name || deal?.title || account?.name || '';
  const typeLabelMap: Record<DocumentType, string> = {
    INVOICE: 'Invoice',
    RECEIPT: 'Receipt',
    CONTRACT: 'Contract',
    SALES_QUOTE: 'Sales Quote',
    PROPOSAL: 'Proposal',
  };
  return {
    payload: cloned as T,
    clientName,
    currency,
    titleSuggestion: labelTarget ? `${typeLabelMap[docType]} — ${labelTarget}` : undefined,
  };
}
