import { PrintLetterhead, PrintSignatureBlock } from '@/components/ui/PrintDocumentModal';
import QrCode from '@/components/ui/QrCode';
import { formatDateShort, formatMoney, getTodayIso, parseDecimal } from '@/lib/format';
import { SLA_PLAN_CATALOG } from '@/lib/sla';
import type {
  AssociateDTO,
  CrmAccountDTO,
  CrmContactDTO,
  CrmDealDTO,
  CurrencyCode,
  JournalEntryDTO,
  ProjectDTO,
} from '@/types/hq';

const RATE_TYPE_LABELS: Record<string, string> = {
  MONTHLY_RETAINER: 'Monthly Retainer',
  DAILY: 'Daily Rate',
  HOURLY: 'Hourly Rate',
  MILESTONE: 'Per-Milestone Fixed Fee',
  NONE: 'Unpaid / Advisory',
};

export function AssociateContractPrintView({
  associate,
  variant = 'contract',
}: {
  associate: AssociateDTO;
  variant?: 'contract' | 'credential';
}) {
  const verifyUrl = `https://theasolutions.co/verify/${associate.slug}`;
  const isContractor = associate.associateType === 'contractor';
  const rateLabel = associate.compensation
    ? RATE_TYPE_LABELS[associate.compensation.rateType] || associate.compensation.rateType
    : 'Not Configured';

  if (variant === 'credential') {
    return (
      <>
        <PrintLetterhead
          title="Verified Associate Credential Certificate"
          subtitle="Official identity & engagement attestation issued by Thea Solutions"
          documentNumber={`CERT-${associate.employeeId}`}
          departmentLabel="Personnel Verification Registry · theasolutions.co/verify"
          metadataRows={[
            { label: 'Badge ID', value: associate.employeeId },
            { label: 'Credential Status', value: associate.status },
            { label: 'Valid Through', value: associate.cardExpirationDate },
            {
              label: 'Classification',
              value: isContractor ? 'Independent Contractor' : 'Specialist Freelancer',
            },
          ]}
        />

        <section className="grid grid-cols-1 gap-6 rounded-lg border border-stone-300 bg-stone-50/70 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="space-y-3">
            <div>
              <p className="font-ds-mono text-[10px] uppercase tracking-wider text-stone-500">
                Credential Holder
              </p>
              <h2 className="font-ds-display text-2xl font-bold text-[#1A1816]">
                {associate.name}
              </h2>
              <p className="text-sm font-medium text-[#5F1F2F]">{associate.title}</p>
              <p className="text-xs text-stone-600">Department: {associate.department}</p>
            </div>

            <p className="text-xs leading-relaxed text-stone-700">{associate.bio}</p>

            <div className="grid grid-cols-1 gap-2 pt-2 text-xs sm:grid-cols-2">
              <div>
                <span className="font-medium text-stone-500">Email: </span>
                <span className="font-ds-mono text-[#1A1816]">{associate.contact.email || '--'}</span>
              </div>
              <div>
                <span className="font-medium text-stone-500">Location: </span>
                <span className="text-[#1A1816]">{associate.contact.location || '--'}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="font-medium text-stone-500">Verification Endpoint: </span>
                <span className="font-ds-mono text-[#5F1F2F]">{verifyUrl}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 rounded-lg border border-stone-200 bg-white p-3">
            <QrCode value={verifyUrl} size={132} />
            <span className="font-ds-mono text-[10px] text-stone-500">Scan to Verify Live</span>
          </div>
        </section>

        {associate.skills.length > 0 && (
          <section className="hq-print-avoid-break space-y-2">
            <h2 className="font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
              Verified Technical Competencies
            </h2>
            <p className="text-xs leading-relaxed text-stone-700">
              {associate.skills.join(' · ')}
            </p>
          </section>
        )}

        <PrintSignatureBlock
          partyALabel="Credential Issuer"
          partyASignatory="Thuta Tun"
          partyATitle="Director, Thea Solutions"
          partyBLabel="Credential Holder Acknowledgement"
          partyBSignatory={associate.name}
          partyBTitle={associate.title}
        />
      </>
    );
  }

  return (
    <>
      <PrintLetterhead
        title={
          isContractor
            ? 'Independent Contractor Master Services Agreement'
            : 'Specialist Freelancer Services Agreement'
        }
        subtitle="Binding scope, compensation, confidentiality, and IP assignment schedule"
        documentNumber={`MSA-${associate.employeeId}`}
        metadataRows={[
          { label: 'Associate ID', value: associate.employeeId },
          { label: 'Department', value: associate.department },
          { label: 'Status', value: associate.status },
          { label: 'Badge Expiry', value: associate.cardExpirationDate },
        ]}
      />

      <section className="space-y-3 text-xs leading-relaxed text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          1. Contracting Parties
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-1">
            <p className="font-ds-mono text-[10px] uppercase text-stone-500">Client / Principal</p>
            <p className="font-semibold text-[#1A1816]">Thea Solutions</p>
            <p className="text-stone-600">Enterprise Software, AI &amp; Automation Engineering</p>
            <p className="font-ds-mono text-[11px] text-stone-500">https://theasolutions.co</p>
          </div>
          <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-1">
            <p className="font-ds-mono text-[10px] uppercase text-stone-500">
              {isContractor ? 'Independent Contractor' : 'Freelance Specialist'}
            </p>
            <p className="font-semibold text-[#1A1816]">{associate.name}</p>
            <p className="text-stone-600">{associate.title}</p>
            <p className="font-ds-mono text-[11px] text-stone-600">
              {associate.contact.email || '--'}
              {associate.contact.phone ? ` · ${associate.contact.phone}` : ''}
            </p>
            {associate.contact.location && (
              <p className="text-stone-500">{associate.contact.location}</p>
            )}
          </div>
        </div>
      </section>

      <section className="hq-print-avoid-break space-y-2 text-xs leading-relaxed text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          2. Scope of Services &amp; Engagement Role
        </h2>
        <p>
          The Associate is engaged as a <strong>{associate.title}</strong> within the{' '}
          <strong>{associate.department}</strong> practice to execute software engineering,
          systems architecture, technical delivery, or advisory tasks assigned by Thea Solutions
          project leads in two-week agile sprint cycles.
        </p>
        {associate.bio && (
          <p className="rounded border border-stone-200 bg-stone-50/70 px-3 py-2 text-stone-700">
            <strong>Role Summary: </strong>
            {associate.bio}
          </p>
        )}
        {associate.skills.length > 0 && (
          <p className="text-stone-700">
            <strong>Designated Competencies: </strong>
            {associate.skills.join(', ')}.
          </p>
        )}
      </section>

      <section className="hq-print-avoid-break space-y-2 text-xs text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          3. Compensation Schedule &amp; Settlement Terms
        </h2>
        <table className="w-full border-collapse border border-stone-300 text-xs">
          <tbody>
            <tr className="border-b border-stone-200">
              <td className="w-48 bg-stone-100 px-3 py-2 font-medium text-stone-600">
                Compensation Structure
              </td>
              <td className="px-3 py-2 font-semibold text-[#1A1816]">{rateLabel}</td>
            </tr>
            <tr className="border-b border-stone-200">
              <td className="bg-stone-100 px-3 py-2 font-medium text-stone-600">Agreed Rate</td>
              <td className="px-3 py-2 font-ds-mono font-semibold text-[#1A1816]">
                {associate.compensation
                  ? `${formatMoney(associate.compensation.rateAmount, associate.compensation.currency)} (${associate.compensation.currency})`
                  : 'Per written Statement of Work'}
              </td>
            </tr>
            <tr className="border-b border-stone-200">
              <td className="bg-stone-100 px-3 py-2 font-medium text-stone-600">
                Settlement Rail
              </td>
              <td className="px-3 py-2 text-[#1A1816]">
                {associate.compensation?.payoutMethod || 'Bank Transfer / Cross-Border Wire'}
              </td>
            </tr>
            <tr>
              <td className="bg-stone-100 px-3 py-2 font-medium text-stone-600">
                Execution Compliance
              </td>
              <td className="px-3 py-2 font-ds-mono text-[11px] text-[#1A1816]">
                Mutual NDA: {associate.compensation?.ndaSigned ? 'RECORDED' : 'PENDING'} · MSA/SOW:{' '}
                {associate.compensation?.msaSigned ? 'RECORDED' : 'PENDING'}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="hq-print-avoid-break space-y-2 text-xs leading-relaxed text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          4. Standard Covenants, Confidentiality &amp; Credential Control
        </h2>
        <ol className="list-decimal space-y-1.5 pl-4 text-stone-700">
          <li>
            <strong>Confidentiality (NDA):</strong> Associate shall hold all client source code,
            architectural diagrams, credentials, commercial rates, and customer data in strict
            confidence during the engagement and for three (3) years following termination.
          </li>
          <li>
            <strong>Intellectual Property Assignment:</strong> All deliverables, repositories, and
            documentation produced under compensated assignments constitute work made for hire and
            are irrevocably assigned to Thea Solutions upon payment.
          </li>
          <li>
            <strong>Independent Relationship:</strong> Associate operates as an independent
            contractor responsible for statutory filings and local tax obligations.
          </li>
          <li>
            <strong>Verification Credential:</strong> Thea Solutions issues badge{' '}
            <span className="font-ds-mono font-semibold">{associate.employeeId}</span> verifiable
            at <span className="font-ds-mono">{verifyUrl}</span> through{' '}
            <span className="font-ds-mono">{associate.cardExpirationDate}</span>, subject to
            immediate revocation upon conclusion or breach.
          </li>
        </ol>
      </section>

      <PrintSignatureBlock
        partyALabel="For and on behalf of Thea Solutions"
        partyASignatory="Thuta Tun"
        partyATitle="Managing Director, Thea Solutions"
        partyBLabel="Accepted and Agreed by Associate"
        partyBSignatory={associate.name}
        partyBTitle={`${associate.title} (${associate.employeeId})`}
      />
    </>
  );
}

export function ProjectContractPrintView({
  project,
  account,
  contact,
}: {
  project: ProjectDTO;
  account?: CrmAccountDTO | null;
  contact?: CrmContactDTO | null;
}) {
  const catalogMatch = SLA_PLAN_CATALOG.find((item) => item.plan === project.sla.plan);
  const effectiveMonthlyHours =
    project.sla.monthlyHours ?? catalogMatch?.monthlyHours ?? 0;

  return (
    <>
      <PrintLetterhead
        title="Statement of Work & Service Level Schedule"
        subtitle={project.name}
        documentNumber={`SOW-${project.code}`}
        metadataRows={[
          { label: 'Project Code', value: project.code },
          { label: 'Client Account', value: project.accountName },
          { label: 'Delivery Window', value: `${project.startDate} to ${project.targetEndDate}` },
          { label: 'Contract Budget', value: formatMoney(project.budgetAmount, project.currency) },
        ]}
      />

      <section className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
        <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-1">
          <p className="font-ds-mono text-[10px] uppercase text-stone-500">Client Organization</p>
          <p className="font-semibold text-[#1A1816]">{account?.name || project.accountName}</p>
          {account?.industry && <p className="text-stone-600">Industry: {account.industry}</p>}
          {account?.website && (
            <p className="font-ds-mono text-[11px] text-stone-500">{account.website}</p>
          )}
          {contact && (
            <p className="pt-1 text-stone-700">
              Primary Contact: <strong>{contact.fullName}</strong>
              {contact.roleTitle ? ` (${contact.roleTitle})` : ''} · {contact.email}
            </p>
          )}
        </div>

        <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-1">
          <p className="font-ds-mono text-[10px] uppercase text-stone-500">Delivery Governance</p>
          <p className="font-semibold text-[#1A1816]">
            Lead Architect: {project.leadAssociateName || 'Thea Engineering Pod'}
          </p>
          <p className="text-stone-600">
            Status: {project.status.replace('_', ' ')} ({project.overallProgressPct}% complete)
          </p>
          <p className="text-stone-600">
            SLA Retainer Plan: <strong>{project.sla.planLabel}</strong>
            {effectiveMonthlyHours > 0 ? ` (${effectiveMonthlyHours} hrs/month)` : ''}
          </p>
          {project.sla.startDate && project.sla.endDate && (
            <p className="font-ds-mono text-[11px] text-stone-500">
              SLA Term: {project.sla.startDate} to {project.sla.endDate}
            </p>
          )}
        </div>
      </section>

      <section className="hq-print-avoid-break space-y-2 text-xs leading-relaxed text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          1. Executive Scope &amp; Objectives
        </h2>
        <p className="text-stone-700">
          {project.summary || 'Custom enterprise software engineering, integration, and production deployment.'}
        </p>
      </section>

      <section className="space-y-2 text-xs text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          2. Delivery Phases &amp; Milestone Schedule
        </h2>
        <table className="w-full border-collapse border border-stone-300 text-xs">
          <thead>
            <tr className="bg-stone-100 text-left font-ds-mono text-[10px] uppercase text-stone-600">
              <th className="border border-stone-300 px-3 py-2">Phase / Milestone</th>
              <th className="border border-stone-300 px-3 py-2 whitespace-nowrap">Target Date</th>
              <th className="border border-stone-300 px-3 py-2 whitespace-nowrap">Status</th>
              <th className="border border-stone-300 px-3 py-2">Deliverable Acceptance</th>
            </tr>
          </thead>
          <tbody>
            {project.phases.length === 0 ? (
              <tr>
                <td colSpan={4} className="border border-stone-300 px-3 py-3 text-center text-stone-500">
                  No delivery phases have been added to this Statement of Work yet.
                </td>
              </tr>
            ) : (
              project.phases.flatMap((phase) => [
                <tr key={`ph-${phase.id}`} className="bg-stone-50 font-semibold text-[#1A1816]">
                  <td className="border border-stone-300 px-3 py-2" colSpan={2}>
                    Phase {phase.order}: {phase.name}
                  </td>
                  <td className="border border-stone-300 px-3 py-2 font-ds-mono text-[10px] whitespace-nowrap">
                    {phase.status.replace('_', ' ')} ({phase.progressPct}%)
                  </td>
                  <td className="border border-stone-300 px-3 py-2 font-normal text-stone-600">
                    {phase.summary || `${phase.startDate} to ${phase.targetDate}`}
                  </td>
                </tr>,
                ...phase.milestones.map((m) => (
                  <tr key={`ms-${m.id}`}>
                    <td className="border border-stone-300 py-1.5 pl-6 pr-3 text-stone-800">
                      • {m.title}
                    </td>
                    <td className="border border-stone-300 px-3 py-1.5 font-ds-mono text-[11px] whitespace-nowrap text-stone-700">
                      {m.deliveryDate}
                    </td>
                    <td className="border border-stone-300 px-3 py-1.5 font-ds-mono text-[10px] whitespace-nowrap text-stone-700">
                      {m.status}
                    </td>
                    <td className="border border-stone-300 px-3 py-1.5 text-stone-600">
                      {m.deliverableNote || '--'}
                    </td>
                  </tr>
                )),
              ])
            )}
          </tbody>
        </table>
      </section>

      <section className="hq-print-avoid-break space-y-2 text-xs text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          3. Support SLA &amp; Commercial Acceptance Terms
        </h2>
        <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-1.5 text-stone-700">
          <p>
            <strong>SLA Tier: </strong>
            {project.sla.planLabel} ({project.sla.coverageLabel})
          </p>
          <p>
            <strong>Monthly Engineering Allocation: </strong>
            {effectiveMonthlyHours} hours/month · Support portal tracking at{' '}
            <span className="font-ds-mono">
              {account?.portalSlug ? `hq.theasolutions.co/client/${account.portalSlug}` : 'Thea Client Portal'}
            </span>
          </p>
          <p>
            <strong>Acceptance Window: </strong>
            Client shall review milestone deliverables within five (5) business days of staging
            handover. Uncontested deliverables are deemed accepted for sprint billing progression.
          </p>
        </div>
      </section>

      <PrintSignatureBlock
        partyBSignatory={contact?.fullName || project.accountName}
        partyBTitle={contact?.roleTitle ? `${contact.roleTitle}, ${project.accountName}` : project.accountName}
      />
    </>
  );
}

export function CrmProposalPrintView({
  deal,
  account,
  contact,
  displayCurrency,
  displayEquivalent,
}: {
  deal: CrmDealDTO;
  account?: CrmAccountDTO | null;
  contact?: CrmContactDTO | null;
  displayCurrency?: CurrencyCode;
  displayEquivalent?: string;
}) {
  const quoteNumber = `QUO-${deal.id.slice(-6).toUpperCase()}`;

  return (
    <>
      <PrintLetterhead
        title="Commercial Proposal & Service Quotation"
        subtitle={deal.title}
        documentNumber={quoteNumber}
        departmentLabel="Client Solutions & Commercial Desk · theasolutions.co"
        metadataRows={[
          { label: 'Client Account', value: account?.name || 'Prospective Client' },
          { label: 'Pipeline Stage', value: deal.stage },
          { label: 'Expected Close', value: deal.expectedCloseDate || 'Per Mutual Schedule' },
          { label: 'Quote Validity', value: '30 Calendar Days from Issue' },
        ]}
      />

      <section className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
        <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-1">
          <p className="font-ds-mono text-[10px] uppercase text-stone-500">Prepared For</p>
          <p className="font-semibold text-[#1A1816]">{account?.name || 'Client Organization'}</p>
          {contact && (
            <>
              <p className="text-stone-700">
                Attn: {contact.fullName}
                {contact.roleTitle ? ` — ${contact.roleTitle}` : ''}
              </p>
              <p className="font-ds-mono text-[11px] text-stone-600">
                {contact.email}
                {contact.phone ? ` · ${contact.phone}` : ''}
              </p>
            </>
          )}
          {account?.country && <p className="text-stone-500">Jurisdiction: {account.country}</p>}
        </div>

        <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-1">
          <p className="font-ds-mono text-[10px] uppercase text-stone-500">Prepared By</p>
          <p className="font-semibold text-[#1A1816]">Thea Solutions</p>
          <p className="text-stone-600">Bespoke Software, AI Agents &amp; Cloud Modernization</p>
          <p className="font-ds-mono text-[11px] text-stone-500">hello@theasolutions.co</p>
        </div>
      </section>

      <section className="space-y-2 text-xs text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          1. Proposed Commercial Summary
        </h2>
        <table className="w-full border-collapse border border-stone-300 text-xs">
          <thead>
            <tr className="bg-stone-100 text-left font-ds-mono text-[10px] uppercase text-stone-600">
              <th className="border border-stone-300 px-3 py-2">Engagement Description</th>
              <th className="border border-stone-300 px-3 py-2 whitespace-nowrap">Currency</th>
              <th className="border border-stone-300 px-3 py-2 text-right whitespace-nowrap">
                Estimated Investment
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-stone-300 px-3 py-3">
                <p className="font-semibold text-[#1A1816]">{deal.title}</p>
                <p className="mt-1 text-stone-600">
                  Includes architecture blueprint, bi-weekly agile sprint demos, QA verification,
                  deployment runbooks, and 30-day post-launch warranty support.
                </p>
              </td>
              <td className="border border-stone-300 px-3 py-3 font-ds-mono">{deal.currency}</td>
              <td className="border border-stone-300 px-3 py-3 text-right font-ds-mono font-bold text-[#1A1816] whitespace-nowrap">
                {formatMoney(deal.estimatedValue, deal.currency)}
              </td>
            </tr>
            {displayCurrency && displayCurrency !== deal.currency && displayEquivalent && (
              <tr className="bg-stone-50">
                <td colSpan={2} className="border border-stone-300 px-3 py-2 text-right text-stone-600">
                  Indicative Reporting Equivalent ({displayCurrency})
                </td>
                <td className="border border-stone-300 px-3 py-2 text-right font-ds-mono font-semibold text-stone-700 whitespace-nowrap">
                  {displayEquivalent}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="hq-print-avoid-break space-y-2 text-xs leading-relaxed text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          2. Milestone Billing &amp; Engagement Terms
        </h2>
        <ul className="list-disc space-y-1 pl-4 text-stone-700">
          <li>
            <strong>Payment Schedule:</strong> 40% upon SOW execution &amp; kickoff, 40% upon
            User Acceptance Testing (UAT) sign-off, and 20% upon production cutover.
          </li>
          <li>
            <strong>Settlement Terms:</strong> Invoices are payable within 14 calendar days via
            designated THB or MMK corporate settlement accounts.
          </li>
          <li>
            <strong>Scope Governance:</strong> Upon acceptance of this quotation, both parties
            execute a detailed Statement of Work (SOW) governing milestones and post-launch SLA.
          </li>
        </ul>
      </section>

      <PrintSignatureBlock
        partyBLabel="Client Commercial Approval"
        partyBSignatory={contact?.fullName || account?.name || 'Authorized Client Signatory'}
        partyBTitle={
          contact?.roleTitle && account?.name
            ? `${contact.roleTitle}, ${account.name}`
            : account?.name || 'Client Representative'
        }
      />
    </>
  );
}

export function JournalVoucherPrintView({ entry }: { entry: JournalEntryDTO }) {
  const displayCurr = entry.displayCurrency || entry.baseCurrency;
  const isBaseEntry = entry.currency === entry.baseCurrency;
  const fxVal = parseDecimal(entry.fxRateUsed);

  return (
    <>
      <PrintLetterhead
        title="Official Accounting Journal Voucher"
        subtitle={entry.description}
        documentNumber={entry.entryNumber}
        departmentLabel="Corporate Treasury & Multi-Currency Ledger (THB / MMK)"
        metadataRows={[
          { label: 'Entry Date', value: entry.entryDate },
          { label: 'Type / Status', value: `${entry.entryType} · ${entry.status}` },
          { label: 'Source Reference', value: entry.reference || '--' },
          {
            label: 'FX Rate Applied',
            value: isBaseEntry
              ? `1.0000 (${entry.baseCurrency} Base)`
              : `${fxVal.toFixed(6)} (${entry.fxRateDate})`,
          },
        ]}
      />

      <section className="space-y-2 text-xs text-stone-800">
        <h2 className="border-b border-stone-200 pb-1 font-ds-mono text-xs font-semibold uppercase tracking-wider text-[#5F1F2F]">
          Balanced Double-Entry Ledger Lines
        </h2>
        <table className="w-full border-collapse border border-stone-300 text-xs">
          <thead>
            <tr className="bg-stone-100 text-left font-ds-mono text-[10px] uppercase text-stone-600">
              <th className="border border-stone-300 px-3 py-2">#</th>
              <th className="border border-stone-300 px-3 py-2">Account</th>
              <th className="border border-stone-300 px-3 py-2">Memo</th>
              <th className="border border-stone-300 px-3 py-2 text-right whitespace-nowrap">
                Debit ({entry.currency})
              </th>
              <th className="border border-stone-300 px-3 py-2 text-right whitespace-nowrap">
                Credit ({entry.currency})
              </th>
              <th className="border border-stone-300 px-3 py-2 text-right whitespace-nowrap">
                Base ({entry.baseCurrency})
              </th>
            </tr>
          </thead>
          <tbody>
            {entry.lines.map((line) => {
              const deb = parseDecimal(line.debitOrig);
              const cred = parseDecimal(line.creditOrig);
              const baseVal =
                parseDecimal(line.debitBase) > 0
                  ? formatMoney(line.debitBase || line.debitOrig, entry.baseCurrency)
                  : formatMoney(line.creditBase || line.creditOrig, entry.baseCurrency);
              return (
                <tr key={line.lineNo}>
                  <td className="border border-stone-300 px-3 py-2 font-ds-mono text-stone-600">
                    {line.lineNo}
                  </td>
                  <td className="border border-stone-300 px-3 py-2 font-medium text-[#1A1816]">
                    <span className="font-ds-mono">{line.accountCode}</span>{' '}
                    {line.accountNameSnapshot || ''}
                  </td>
                  <td className="border border-stone-300 px-3 py-2 text-stone-600">
                    {line.memo || '--'}
                  </td>
                  <td className="border border-stone-300 px-3 py-2 text-right font-ds-mono tabular-nums whitespace-nowrap">
                    {deb > 0 ? formatMoney(line.debitOrig, entry.currency) : '--'}
                  </td>
                  <td className="border border-stone-300 px-3 py-2 text-right font-ds-mono tabular-nums whitespace-nowrap">
                    {cred > 0 ? formatMoney(line.creditOrig, entry.currency) : '--'}
                  </td>
                  <td className="border border-stone-300 px-3 py-2 text-right font-ds-mono tabular-nums whitespace-nowrap text-stone-700">
                    {baseVal}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-stone-100 font-semibold text-[#1A1816]">
              <td colSpan={3} className="border border-stone-300 px-3 py-2 text-right uppercase font-ds-mono text-[10px]">
                Voucher Totals ({displayCurr} Display Equivalent:{' '}
                {formatMoney(entry.totalDebitDisplay || entry.totalDebitBase, displayCurr)})
              </td>
              <td className="border border-stone-300 px-3 py-2 text-right font-ds-mono tabular-nums whitespace-nowrap">
                {formatMoney(entry.totalDebitOrig, entry.currency)}
              </td>
              <td className="border border-stone-300 px-3 py-2 text-right font-ds-mono tabular-nums whitespace-nowrap">
                {formatMoney(entry.totalCreditOrig, entry.currency)}
              </td>
              <td className="border border-stone-300 px-3 py-2 text-right font-ds-mono tabular-nums whitespace-nowrap">
                {formatMoney(entry.totalDebitBase, entry.baseCurrency)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section className="hq-print-avoid-break rounded border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-700">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
            <span className="text-stone-500">Created By: </span>
            <span className="font-ds-mono text-[#1A1816]">{entry.createdBy}</span>
          </div>
          <div>
            <span className="text-stone-500">Posted By: </span>
            <span className="font-ds-mono text-[#1A1816]">{entry.postedBy || 'Pending Post'}</span>
          </div>
          <div>
            <span className="text-stone-500">Posted At: </span>
            <span className="font-ds-mono text-[#1A1816]">
              {entry.postedAt ? formatDateShort(entry.postedAt) : getTodayIso()}
            </span>
          </div>
        </div>
      </section>

      <PrintSignatureBlock
        partyALabel="Prepared By / Bookkeeper"
        partyASignatory={entry.createdBy}
        partyATitle="Treasury Operations"
        partyBLabel="Approved By / Finance Authority"
        partyBSignatory={entry.postedBy || 'Finance Controller'}
        partyBTitle="Authorized Finance Sign-Off"
      />
    </>
  );
}
