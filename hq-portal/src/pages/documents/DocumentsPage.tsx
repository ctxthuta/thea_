import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Calculator,
  Copy,
  CreditCard,
  Eye,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Receipt,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/apiClient';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { canWriteDocuments } from '@/lib/rbac';
import { formatDateShort, getTodayIso } from '@/lib/format';
import {
  EmptyState,
  ErrorBanner,
  Modal,
  StatusPill,
  TableSkeleton,
} from '@/components/ui/Primitives';
import { PrintDocumentModal } from '@/components/ui/PrintDocumentModal';
import type {
  CrmAccountDTO,
  CrmDealDTO,
  CursorPage,
  DocumentRecordDTO,
  DocumentStatus,
  DocumentType,
  PaymentPresetDTO,
  ProjectDTO,
} from '@/types/hq';
import {
  applyCrmEntitiesToPayload,
  buildInvoiceSeedFromQuote,
  buildReceiptSeedFromInvoice,
  computeDocumentTotalAmount,
  createDefaultContractPayload,
  createDefaultInvoicePayload,
  createDefaultProposalPayload,
  createDefaultReceiptPayload,
  createDefaultSalesQuotePayload,
  formatDocMoney,
  getCurrencyDisplayName,
  type AnyDocumentPayload,
} from './documentSchemas';
import { DocumentPrintRenderer } from './DocumentPrintViews';
import DocumentPayloadEditor from './DocumentPayloadEditors';

const DOC_TYPES: DocumentType[] = ['INVOICE', 'RECEIPT', 'SALES_QUOTE', 'PROPOSAL', 'CONTRACT'];

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  INVOICE: 'Invoice',
  RECEIPT: 'Payment Receipt',
  SALES_QUOTE: 'Sales Quote',
  PROPOSAL: 'Proposal',
  CONTRACT: 'Contract',
};

const DOC_STATUSES: DocumentStatus[] = ['DRAFT', 'ISSUED', 'PAID', 'PARTIAL', 'VOID'];

function docStatusTone(status: DocumentStatus): 'in' | 'warn' | 'out' | 'brand' | 'neutral' {
  switch (status) {
    case 'PAID':
      return 'in';
    case 'ISSUED':
      return 'brand';
    case 'PARTIAL':
      return 'warn';
    case 'VOID':
      return 'out';
    default:
      return 'neutral';
  }
}

function docTypeIcon(docType: DocumentType) {
  switch (docType) {
    case 'INVOICE':
      return <FileSpreadsheet className="h-3.5 w-3.5 text-hq-brandSoft" />;
    case 'RECEIPT':
      return <Receipt className="h-3.5 w-3.5 text-hq-in" />;
    case 'CONTRACT':
      return <FileSignature className="h-3.5 w-3.5 text-hq-brandSoft" />;
    case 'SALES_QUOTE':
      return <Calculator className="h-3.5 w-3.5 text-hq-warn" />;
    case 'PROPOSAL':
      return <FileCheck2 className="h-3.5 w-3.5 text-hq-brandSoft" />;
  }
}

function buildDefaultPayloadForType(
  docType: DocumentType,
  preset?: PaymentPresetDTO | null,
  docNumber?: string
): AnyDocumentPayload {
  switch (docType) {
    case 'INVOICE':
      return createDefaultInvoicePayload(preset, docNumber || 'INV-2026-0001');
    case 'RECEIPT':
      return createDefaultReceiptPayload(preset);
    case 'CONTRACT':
      return createDefaultContractPayload();
    case 'SALES_QUOTE':
      return createDefaultSalesQuotePayload(preset);
    case 'PROPOSAL':
      return createDefaultProposalPayload();
  }
}

interface EditorDraft {
  id: string | null;
  version: number | null;
  docNumber: string;
  docType: DocumentType;
  title: string;
  status: DocumentStatus;
  currency: string;
  customCurrencyMode: boolean;
  issueDate: string;
  dueDate: string;
  clientName: string;
  accountId: string;
  projectId: string;
  dealId: string;
  relatedDocId: string;
  payload: AnyDocumentPayload;
}

export default function DocumentsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const canWrite = canWriteDocuments(user);

  const [viewMode, setViewMode] = useState<'list' | 'editor'>('list');
  const [error, setError] = useState<string | null>(null);

  const [docs, setDocs] = useState<DocumentRecordDTO[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [filterType, setFilterType] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [searchInput, setSearchInput] = useState('');

  const [presets, setPresets] = useState<PaymentPresetDTO[]>([]);
  const [presetsModalOpen, setPresetsModalOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<PaymentPresetDTO | null>(null);
  const [presetForm, setPresetForm] = useState({
    label: '',
    currency: 'MMK',
    paymentMethod: 'KBZPay / Mobile Transfer',
    accountName: '',
    accountNumber: '',
    notes: '',
    isDefault: false,
    isActive: true,
  });
  const [savingPreset, setSavingPreset] = useState(false);

  const [accounts, setAccounts] = useState<CrmAccountDTO[]>([]);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [deals, setDeals] = useState<CrmDealDTO[]>([]);

  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printingDoc, setPrintingDoc] = useState<DocumentRecordDTO | null>(null);
  const [showLivePreviewPane, setShowLivePreviewPane] = useState(true);
  const [savingDoc, setSavingDoc] = useState(false);

  const defaultPreset = useMemo(
    () => presets.find((p) => p.isDefault && p.isActive) || presets.find((p) => p.isActive) || null,
    [presets]
  );

  const createEmptyDraft = useCallback(
    (docType: DocumentType, presetOverride?: PaymentPresetDTO | null): EditorDraft => {
      const p = presetOverride ?? defaultPreset;
      const cur = p?.currency || 'MMK';
      const payload = buildDefaultPayloadForType(docType, p);
      const quoteValidUntil =
        docType === 'SALES_QUOTE' ? ((payload as { validUntil?: string }).validUntil ?? '') : '';
      return {
        id: null,
        version: null,
        docNumber: '',
        docType,
        title: `${DOC_TYPE_LABELS[docType]} Draft`,
        status: docType === 'RECEIPT' ? 'PAID' : 'DRAFT',
        currency: cur,
        customCurrencyMode: !['MMK', 'THB', 'USD'].includes(cur),
        issueDate: getTodayIso(),
        dueDate: quoteValidUntil,
        clientName: '',
        accountId: '',
        projectId: '',
        dealId: '',
        relatedDocId: '',
        payload,
      };
    },
    [defaultPreset]
  );

  const [draft, setDraft] = useState<EditorDraft>(() => createEmptyDraft('INVOICE', null));

  const fetchPresets = useCallback(async () => {
    try {
      const res = await apiRequest<{ items: PaymentPresetDTO[] }>(
        '/api/v1/documents/presets?includeInactive=true'
      );
      const items = res.items || [];
      setPresets(items);
      const def = items.find((p) => p.isDefault && p.isActive) || items.find((p) => p.isActive);
      if (def) {
        setDraft((prev) => {
          const prevPayload = prev.payload as unknown as Record<string, unknown>;
          if (
            prev.id !== null ||
            (prevPayload.presetId && String(prevPayload.presetId).length > 0)
          ) {
            return prev;
          }
          const upper = def.currency.toUpperCase();
          return {
            ...prev,
            currency: upper,
            customCurrencyMode: !['MMK', 'THB', 'USD'].includes(upper),
            payload: buildDefaultPayloadForType(prev.docType, def, prev.docNumber || undefined),
          };
        });
      }
    } catch (err) {
      pushToast({
        title: err instanceof ApiError ? err.message : 'Unable to load payment presets.',
        variant: 'error',
      });
    }
  }, [pushToast]);

  const fetchDocuments = useCallback(
    async (cursor?: string | null) => {
      setLoadingDocs(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('limit', '25');
        if (filterType) params.set('docType', filterType);
        if (filterStatus) params.set('status', filterStatus);
        if (searchInput.trim()) params.set('search', searchInput.trim());
        if (cursor) params.set('cursor', cursor);

        const res = await apiRequest<CursorPage<DocumentRecordDTO>>(
          `/api/v1/documents?${params.toString()}`
        );
        if (cursor) {
          setDocs((prev) => [...prev, ...res.items]);
        } else {
          setDocs(res.items);
        }
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to load saved documents.');
      } finally {
        setLoadingDocs(false);
      }
    },
    [filterType, filterStatus, searchInput]
  );

  const fetchCrmLookups = useCallback(async () => {
    try {
      const [accRes, projRes, dealRes] = await Promise.allSettled([
        apiRequest<CursorPage<CrmAccountDTO>>('/api/v1/crm/accounts?limit=50'),
        apiRequest<CursorPage<ProjectDTO>>('/api/v1/projects?limit=50'),
        apiRequest<CursorPage<CrmDealDTO>>('/api/v1/crm/deals?limit=50'),
      ]);
      if (accRes.status === 'fulfilled') setAccounts(accRes.value.items || []);
      if (projRes.status === 'fulfilled') setProjects(projRes.value.items || []);
      if (dealRes.status === 'fulfilled') setDeals(dealRes.value.items || []);
    } catch {
      // Optional enrichment lookups
    }
  }, []);

  useEffect(() => {
    fetchPresets();
    fetchCrmLookups();
  }, [fetchPresets, fetchCrmLookups]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const openNewDocument = (docType: DocumentType) => {
    setDraft(createEmptyDraft(docType, defaultPreset));
    setViewMode('editor');
  };

  const openExistingDocument = (doc: DocumentRecordDTO) => {
    const baseDefault = buildDefaultPayloadForType(doc.docType, defaultPreset, doc.docNumber);
    const mergedPayload = {
      ...baseDefault,
      ...(doc.payload as Record<string, unknown>),
    } as AnyDocumentPayload;

    setDraft({
      id: doc.id,
      version: doc.version,
      docNumber: doc.docNumber,
      docType: doc.docType,
      title: doc.title,
      status: doc.status,
      currency: doc.currency,
      customCurrencyMode: !['MMK', 'THB', 'USD'].includes(doc.currency.toUpperCase()),
      issueDate: doc.issueDate,
      dueDate: doc.dueDate || '',
      clientName: doc.clientName,
      accountId: doc.accountId || '',
      projectId: doc.projectId || '',
      dealId: doc.dealId || '',
      relatedDocId: doc.relatedDocId || '',
      payload: mergedPayload,
    });
    setViewMode('editor');
  };

  const handleDuplicateDoc = (doc: DocumentRecordDTO) => {
    const baseDefault = buildDefaultPayloadForType(doc.docType, defaultPreset);
    const mergedPayload = {
      ...baseDefault,
      ...(doc.payload as Record<string, unknown>),
    } as AnyDocumentPayload;

    setDraft({
      id: null,
      version: null,
      docNumber: '',
      docType: doc.docType,
      title: `${doc.title} (Copy)`,
      status: 'DRAFT',
      currency: doc.currency,
      customCurrencyMode: !['MMK', 'THB', 'USD'].includes(doc.currency.toUpperCase()),
      issueDate: getTodayIso(),
      dueDate: doc.dueDate || '',
      clientName: doc.clientName,
      accountId: doc.accountId || '',
      projectId: doc.projectId || '',
      dealId: doc.dealId || '',
      relatedDocId: '',
      payload: mergedPayload,
    });
    setViewMode('editor');
    pushToast({ title: 'Document duplicated into editor', variant: 'info' });
  };

  const handleIssueReceiptFromInvoice = (invoiceDoc: DocumentRecordDTO) => {
    const seed = buildReceiptSeedFromInvoice(invoiceDoc, defaultPreset);
    setDraft({
      id: null,
      version: null,
      docNumber: '',
      docType: 'RECEIPT',
      title: seed.title,
      status: seed.status,
      currency: seed.currency,
      customCurrencyMode: !['MMK', 'THB', 'USD'].includes(seed.currency.toUpperCase()),
      issueDate: seed.issueDate,
      dueDate: '',
      clientName: seed.clientName,
      accountId: seed.accountId || '',
      projectId: seed.projectId || '',
      dealId: seed.dealId || '',
      relatedDocId: seed.relatedDocId,
      payload: seed.payload,
    });
    setViewMode('editor');
    pushToast({
      title: `Receipt prefilled from ${invoiceDoc.docNumber}`,
      variant: 'success',
    });
  };

  const handleIssueInvoiceFromQuote = (quoteDoc: DocumentRecordDTO) => {
    const seed = buildInvoiceSeedFromQuote(quoteDoc, defaultPreset);
    setDraft({
      id: null,
      version: null,
      docNumber: '',
      docType: 'INVOICE',
      title: seed.title,
      status: seed.status,
      currency: seed.currency,
      customCurrencyMode: !['MMK', 'THB', 'USD'].includes(seed.currency.toUpperCase()),
      issueDate: seed.issueDate,
      dueDate: '',
      clientName: seed.clientName,
      accountId: seed.accountId || '',
      projectId: seed.projectId || '',
      dealId: seed.dealId || '',
      relatedDocId: seed.relatedDocId,
      payload: seed.payload,
    });
    setViewMode('editor');
    pushToast({
      title: `Invoice prefilled from ${quoteDoc.docNumber}`,
      variant: 'success',
    });
  };

  const handleSwitchDraftType = (nextType: DocumentType) => {
    if (draft.id) return;
    setDraft((prev) => ({
      ...prev,
      docType: nextType,
      status: nextType === 'RECEIPT' ? 'PAID' : 'DRAFT',
      title: `${DOC_TYPE_LABELS[nextType]}${prev.clientName ? ` — ${prev.clientName}` : ''}`,
      payload: buildDefaultPayloadForType(nextType, defaultPreset, prev.docNumber || undefined),
    }));
  };

  const handleApplyCrmPrefill = () => {
    const account = accounts.find((a) => a.id === draft.accountId) || null;
    const project = projects.find((p) => p.id === draft.projectId) || null;
    const deal = deals.find((d) => d.id === draft.dealId) || null;
    if (!account && !project && !deal) {
      pushToast({ title: 'Select an Account, Project, or Deal first', variant: 'info' });
      return;
    }
    const result = applyCrmEntitiesToPayload(draft.docType, draft.payload, {
      account,
      project,
      deal,
    });
    setDraft((prev) => {
      const nextCur = (result.currency || prev.currency).toUpperCase();
      return {
        ...prev,
        clientName: result.clientName || prev.clientName,
        currency: nextCur,
        customCurrencyMode: !['MMK', 'THB', 'USD'].includes(nextCur),
        title: result.titleSuggestion || prev.title,
        payload: result.payload,
      };
    });
    pushToast({ title: 'Prefilled document fields from HQ record', variant: 'success' });
  };

  const handleSaveDocument = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canWrite) return;
    if (!draft.title.trim() || !draft.clientName.trim()) {
      setError('Document title and Client Name are required.');
      return;
    }

    setSavingDoc(true);
    setError(null);
    const totalAmount = computeDocumentTotalAmount(draft.docType, draft.payload);

    try {
      let saved: DocumentRecordDTO;
      if (draft.id) {
        saved = await apiRequest<DocumentRecordDTO>(`/api/v1/documents/${draft.id}`, {
          method: 'PUT',
          body: {
            docNumber: draft.docNumber.trim() || undefined,
            title: draft.title.trim(),
            status: draft.status,
            currency: draft.currency.trim().toUpperCase(),
            totalAmount,
            issueDate: draft.issueDate,
            dueDate: draft.dueDate.trim() || null,
            clientName: draft.clientName.trim(),
            accountId: draft.accountId || null,
            projectId: draft.projectId || null,
            dealId: draft.dealId || null,
            relatedDocId: draft.relatedDocId || null,
            payload: draft.payload,
            version: draft.version ?? undefined,
          },
        });
        pushToast({ title: `Updated ${saved.docNumber}`, variant: 'success' });
      } else {
        saved = await apiRequest<DocumentRecordDTO>('/api/v1/documents', {
          method: 'POST',
          idempotent: true,
          body: {
            docNumber: draft.docNumber.trim() || undefined,
            docType: draft.docType,
            title: draft.title.trim(),
            status: draft.status,
            currency: draft.currency.trim().toUpperCase(),
            totalAmount,
            issueDate: draft.issueDate,
            dueDate: draft.dueDate.trim() || null,
            clientName: draft.clientName.trim(),
            accountId: draft.accountId || null,
            projectId: draft.projectId || null,
            dealId: draft.dealId || null,
            relatedDocId: draft.relatedDocId || null,
            payload: draft.payload,
          },
        });
        pushToast({ title: `Saved ${saved.docNumber}`, variant: 'success' });
      }

      setDraft((prev) => ({
        ...prev,
        id: saved.id,
        version: saved.version,
        docNumber: saved.docNumber,
      }));
      await fetchDocuments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save document.');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleDeleteDocument = async (doc: DocumentRecordDTO) => {
    if (!canWrite) return;
    if (!window.confirm(`Delete ${doc.docNumber} (${doc.title}) permanently?`)) return;
    try {
      await apiRequest(`/api/v1/documents/${doc.id}`, { method: 'DELETE' });
      pushToast({ title: `Deleted ${doc.docNumber}`, variant: 'success' });
      if (draft.id === doc.id) {
        setDraft(createEmptyDraft('INVOICE', defaultPreset));
      }
      await fetchDocuments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete document.');
    }
  };

  const openCreatePreset = (prefill?: {
    currency: string;
    paymentMethod: string;
    accountName: string;
    accountNumber: string;
  }) => {
    setEditingPreset(null);
    setPresetForm({
      label: prefill ? `${prefill.accountName} (${prefill.paymentMethod})` : '',
      currency: prefill?.currency || draft.currency || 'MMK',
      paymentMethod: prefill?.paymentMethod || 'KBZPay / Mobile Transfer',
      accountName: prefill?.accountName || '',
      accountNumber: prefill?.accountNumber || '',
      notes: '',
      isDefault: false,
      isActive: true,
    });
    setPresetsModalOpen(true);
  };

  const openEditPreset = (preset: PaymentPresetDTO) => {
    setEditingPreset(preset);
    setPresetForm({
      label: preset.label,
      currency: preset.currency,
      paymentMethod: preset.paymentMethod,
      accountName: preset.accountName,
      accountNumber: preset.accountNumber,
      notes: preset.notes || '',
      isDefault: preset.isDefault,
      isActive: preset.isActive,
    });
    setPresetsModalOpen(true);
  };

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setSavingPreset(true);
    try {
      if (editingPreset) {
        await apiRequest(`/api/v1/documents/presets/${editingPreset.id}`, {
          method: 'PUT',
          body: {
            ...presetForm,
            currency: presetForm.currency.trim().toUpperCase(),
            version: editingPreset.version,
          },
        });
        pushToast({ title: `Updated preset "${presetForm.label}"`, variant: 'success' });
      } else {
        await apiRequest('/api/v1/documents/presets', {
          method: 'POST',
          idempotent: true,
          body: {
            label: presetForm.label.trim(),
            currency: presetForm.currency.trim().toUpperCase(),
            paymentMethod: presetForm.paymentMethod.trim(),
            accountName: presetForm.accountName.trim(),
            accountNumber: presetForm.accountNumber.trim(),
            notes: presetForm.notes.trim(),
            isDefault: presetForm.isDefault,
          },
        });
        pushToast({ title: `Created preset "${presetForm.label}"`, variant: 'success' });
      }
      setEditingPreset(null);
      setPresetForm({
        label: '',
        currency: 'MMK',
        paymentMethod: 'KBZPay / Mobile Transfer',
        accountName: '',
        accountNumber: '',
        notes: '',
        isDefault: false,
        isActive: true,
      });
      await fetchPresets();
    } catch (err) {
      pushToast({
        title: err instanceof ApiError ? err.message : 'Unable to save payment preset.',
        variant: 'error',
      });
    } finally {
      setSavingPreset(false);
    }
  };

  const handleDeletePreset = async (preset: PaymentPresetDTO) => {
    if (!canWrite) return;
    if (!window.confirm(`Delete payment preset "${preset.label}"?`)) return;
    try {
      await apiRequest(`/api/v1/documents/presets/${preset.id}`, { method: 'DELETE' });
      pushToast({ title: `Removed preset "${preset.label}"`, variant: 'success' });
      await fetchPresets();
    } catch (err) {
      pushToast({
        title: err instanceof ApiError ? err.message : 'Unable to delete preset.',
        variant: 'error',
      });
    }
  };

  const activePrintTarget = printingDoc
    ? {
        docType: printingDoc.docType,
        docNumber: printingDoc.docNumber,
        title: printingDoc.title,
        currency: printingDoc.currency,
        issueDate: printingDoc.issueDate,
        dueDate: printingDoc.dueDate,
        clientName: printingDoc.clientName,
        payload: printingDoc.payload,
      }
    : {
        docType: draft.docType,
        docNumber: draft.docNumber || `${draft.docType}-DRAFT`,
        title: draft.title || DOC_TYPE_LABELS[draft.docType],
        currency: draft.currency,
        issueDate: draft.issueDate,
        dueDate: draft.dueDate || null,
        clientName: draft.clientName || 'Client',
        payload: draft.payload,
      };

  const handleCurrencyChange = (nextCurrency: string) => {
    const upper = nextCurrency.trim().toUpperCase();
    setDraft((prev) => {
      const p = { ...(prev.payload as unknown as Record<string, unknown>) };
      if ('currencyLabel' in p) {
        p.currencyLabel = getCurrencyDisplayName(upper);
      }
      return {
        ...prev,
        currency: upper,
        customCurrencyMode: !['MMK', 'THB', 'USD'].includes(upper),
        payload: p as unknown as AnyDocumentPayload,
      };
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hq-borderSubtle pb-4">
        <div>
          <p className="font-ds-mono text-[10px] uppercase tracking-[0.18em] text-hq-brandSoft">
            Client Billing, Commercial &amp; Legal Studio
          </p>
          <h1 className="mt-1 font-ds-display text-2xl font-bold tracking-tight text-hq-textPrimary">
            Documents Studio
          </h1>
          <p className="mt-1 text-xs text-hq-textSecondary">
            Generate, customize, save, and export A4 PDF Invoices, Payment Receipts, Sales Quotes,
            Project Proposals, and Client Contracts with saved settlement presets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingPreset(null);
              setPresetsModalOpen(true);
            }}
            className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Payment Presets ({presets.filter((p) => p.isActive).length})
          </button>
          {canWrite && (
            <>
              <button
                type="button"
                onClick={() => openNewDocument('INVOICE')}
                className="hq-btn-primary h-9 gap-1.5 px-3 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                New Invoice
              </button>
              <button
                type="button"
                onClick={() => openNewDocument('RECEIPT')}
                className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
              >
                <Receipt className="h-3.5 w-3.5" />
                New Receipt
              </button>
              <button
                type="button"
                onClick={() => openNewDocument('SALES_QUOTE')}
                className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
              >
                <Calculator className="h-3.5 w-3.5" />
                New Sales Quote
              </button>
              <button
                type="button"
                onClick={() => openNewDocument('PROPOSAL')}
                className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                New Proposal
              </button>
              <button
                type="button"
                onClick={() => openNewDocument('CONTRACT')}
                className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
              >
                <FileSignature className="h-3.5 w-3.5" />
                New Contract
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-6 border-b border-hq-borderSubtle">
        <button
          type="button"
          onClick={() => setViewMode('list')}
          className={`border-b-2 pb-2.5 text-xs font-medium transition-colors ${
            viewMode === 'list'
              ? 'border-hq-brandVibrant text-hq-textPrimary'
              : 'border-transparent text-hq-textMuted hover:text-hq-textPrimary'
          }`}
        >
          Saved Documents ({docs.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('editor')}
          className={`border-b-2 pb-2.5 text-xs font-medium transition-colors ${
            viewMode === 'editor'
              ? 'border-hq-brandVibrant text-hq-textPrimary'
              : 'border-transparent text-hq-textMuted hover:text-hq-textPrimary'
          }`}
        >
          {draft.id ? `Editing ${draft.docNumber}` : `Composer · ${DOC_TYPE_LABELS[draft.docType]}`}
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

      {viewMode === 'list' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-hq-textMuted" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search doc number, title, or client..."
                className="hq-input h-9 w-full pl-8 pr-3 text-xs"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="hq-input h-9 px-3 text-xs"
            >
              <option value="">All Types</option>
              <option value="INVOICE">Invoices</option>
              <option value="RECEIPT">Receipts</option>
              <option value="SALES_QUOTE">Sales Quotes</option>
              <option value="PROPOSAL">Proposals</option>
              <option value="CONTRACT">Contracts</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="hq-input h-9 px-3 text-xs"
            >
              <option value="">All Statuses</option>
              {DOC_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {loadingDocs && docs.length === 0 ? (
            <TableSkeleton rows={6} cols={6} />
          ) : docs.length === 0 ? (
            <div className="py-6">
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="No Saved Documents Yet"
                description="Create an Invoice, Payment Receipt, Sales Quote, Project Proposal, or Client Contract to store, edit, and export A4 PDF copies."
              />
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-hq-borderSubtle">
              <table className="w-full min-w-[800px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-hq-borderSubtle font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    <th className="py-3 pr-3">Reference</th>
                    <th className="py-3 px-3">Title &amp; Client</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-3">Dates</th>
                    <th className="py-3 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hq-borderSubtle">
                  {docs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-[#5F1F2F]/5">
                      <td className="py-3 pr-3 align-top">
                        <div className="flex items-center gap-1.5 font-ds-mono font-semibold text-hq-textPrimary">
                          {docTypeIcon(doc.docType)}
                          {doc.docNumber}
                        </div>
                        <div className="mt-0.5 font-ds-mono text-[10px] uppercase text-hq-textMuted">
                          {DOC_TYPE_LABELS[doc.docType]}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-medium text-hq-textPrimary">{doc.title}</div>
                        <div className="mt-0.5 text-[11px] text-hq-textSecondary">
                          {doc.clientName}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <StatusPill tone={docStatusTone(doc.status)}>{doc.status}</StatusPill>
                      </td>
                      <td className="whitespace-nowrap py-3 px-3 text-right align-top font-ds-mono font-semibold tabular-nums text-hq-textPrimary">
                        {doc.docType === 'PROPOSAL' && doc.totalAmount === '0'
                          ? 'Scope / Specs'
                          : formatDocMoney(doc.totalAmount, doc.currency)}
                      </td>
                      <td className="whitespace-nowrap py-3 px-3 align-top font-ds-mono text-[11px] text-hq-textSecondary">
                        <div>Issued: {formatDateShort(doc.issueDate)}</div>
                        {doc.dueDate && (
                          <div className="text-hq-textMuted">
                            {doc.docType === 'SALES_QUOTE' ? 'Exp:' : 'Due:'}{' '}
                            {formatDateShort(doc.dueDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right align-top">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {doc.docType === 'INVOICE' && canWrite && (
                            <button
                              type="button"
                              onClick={() => handleIssueReceiptFromInvoice(doc)}
                              className="hq-btn-secondary h-7 gap-1 px-2 text-[11px]"
                              title="Convert Invoice to Receipt with complimentary 0 row"
                            >
                              <ArrowRightLeft className="h-3 w-3" />
                              Issue Receipt
                            </button>
                          )}
                          {doc.docType === 'SALES_QUOTE' && canWrite && (
                            <button
                              type="button"
                              onClick={() => handleIssueInvoiceFromQuote(doc)}
                              className="hq-btn-secondary h-7 gap-1 px-2 text-[11px]"
                              title="Create Invoice from this Sales Quote"
                            >
                              <ArrowRightLeft className="h-3 w-3" />
                              Issue Invoice
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setPrintingDoc(doc);
                              setPrintPreviewOpen(true);
                            }}
                            className="hq-btn-secondary h-7 gap-1 px-2 text-[11px]"
                          >
                            <Printer className="h-3 w-3" />
                            Print / PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => openExistingDocument(doc)}
                            className="hq-btn-secondary h-7 px-2 text-[11px]"
                          >
                            {canWrite ? 'Edit' : 'View'}
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDuplicateDoc(doc)}
                                className="inline-flex h-7 w-7 items-center justify-center text-hq-textMuted hover:text-hq-textPrimary"
                                title="Duplicate"
                                aria-label="Duplicate document"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDocument(doc)}
                                className="inline-flex h-7 w-7 items-center justify-center text-hq-textMuted hover:text-hq-out"
                                title="Delete"
                                aria-label="Delete document"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {hasMore && nextCursor && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => fetchDocuments(nextCursor)}
                disabled={loadingDocs}
                className="hq-btn-secondary h-8 px-4 text-xs"
              >
                {loadingDocs ? 'Loading...' : 'Load Older Documents'}
              </button>
            </div>
          )}
        </div>
      )}

      {viewMode === 'editor' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hq-borderSubtle pb-3">
            <div className="flex flex-wrap items-center gap-2">
              {!draft.id && (
                <div className="flex flex-wrap items-center gap-1 border-r border-hq-borderSubtle pr-3">
                  {DOC_TYPES.map((typeOpt) => (
                    <button
                      key={typeOpt}
                      type="button"
                      onClick={() => handleSwitchDraftType(typeOpt)}
                      className={`px-2.5 py-1.5 font-ds-mono text-[11px] uppercase tracking-wider transition-colors ${
                        draft.docType === typeOpt
                          ? 'border-b-2 border-hq-brandVibrant font-bold text-hq-textPrimary'
                          : 'text-hq-textMuted hover:text-hq-textPrimary'
                      }`}
                    >
                      {DOC_TYPE_LABELS[typeOpt]}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowLivePreviewPane((v) => !v)}
                className="hq-btn-secondary h-8 gap-1.5 px-3 text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                {showLivePreviewPane ? 'Hide Live A4' : 'Show Live A4'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPrintingDoc(null);
                  setPrintPreviewOpen(true);
                }}
                className="hq-btn-secondary h-9 gap-1.5 px-3 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Export PDF
              </button>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => handleSaveDocument()}
                  disabled={savingDoc}
                  className="hq-btn-primary h-9 gap-1.5 px-4 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingDoc ? 'Saving...' : draft.id ? 'Update Document' : 'Save Document'}
                </button>
              )}
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-8 ${
              showLivePreviewPane ? 'xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]' : ''
            }`}
          >
            <form onSubmit={handleSaveDocument} className="space-y-5">
              <div className="border-l-2 border-hq-brandVibrant pl-3">
                <div className="mb-2 flex items-center gap-1.5 font-ds-mono text-[10px] uppercase tracking-wider text-hq-brandSoft">
                  <Sparkles className="h-3.5 w-3.5" />
                  Prefill from HQ Account, Project, or Deal
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    value={draft.accountId}
                    onChange={(e) => setDraft((prev) => ({ ...prev, accountId: e.target.value }))}
                    className="hq-input h-8 px-2 text-xs"
                  >
                    <option value="">-- CRM Account --</option>
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={draft.projectId}
                    onChange={(e) => setDraft((prev) => ({ ...prev, projectId: e.target.value }))}
                    className="hq-input h-8 px-2 text-xs"
                  >
                    <option value="">-- Project --</option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.code} · {proj.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={draft.dealId}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dealId: e.target.value }))}
                    className="hq-input h-8 px-2 text-xs"
                  >
                    <option value="">-- CRM Deal --</option>
                    {deals.map((deal) => (
                      <option key={deal.id} value={deal.id}>
                        {deal.title}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleApplyCrmPrefill}
                  className="hq-btn-secondary mt-2 h-7 px-3 text-[11px]"
                >
                  Apply Selected Prefill
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-hq-borderSubtle pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Doc Reference # (blank = auto)
                  </label>
                  <input
                    type="text"
                    value={draft.docNumber}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, docNumber: e.target.value.toUpperCase() }))
                    }
                    placeholder="Auto-generated on save"
                    className="hq-input h-9 w-full px-3 font-ds-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Status
                  </label>
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, status: e.target.value as DocumentStatus }))
                    }
                    className="hq-input h-9 w-full px-3 text-xs"
                  >
                    {DOC_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Currency
                  </label>
                  <div className="flex gap-1.5">
                    {!draft.customCurrencyMode ? (
                      <select
                        value={draft.currency}
                        onChange={(e) => {
                          if (e.target.value === '__CUSTOM__') {
                            setDraft((prev) => ({ ...prev, customCurrencyMode: true }));
                          } else {
                            handleCurrencyChange(e.target.value);
                          }
                        }}
                        className="hq-input h-9 w-full px-3 font-ds-mono text-xs"
                      >
                        <option value="MMK">MMK</option>
                        <option value="THB">THB</option>
                        <option value="USD">USD</option>
                        <option value="__CUSTOM__">Custom...</option>
                      </select>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={draft.currency}
                          onChange={(e) => handleCurrencyChange(e.target.value)}
                          placeholder="SGD"
                          maxLength={6}
                          className="hq-input h-9 w-full px-3 font-ds-mono text-xs uppercase"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              customCurrencyMode: false,
                              currency: 'MMK',
                            }))
                          }
                          className="hq-btn-secondary h-9 px-2 text-[11px]"
                        >
                          List
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Document Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.title}
                    onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. MEDiTRUST LIS Extension — Sales Quote"
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Client Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.clientName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, clientName: e.target.value }))}
                    placeholder="e.g. MEDiTRUST"
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Issue Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={draft.issueDate}
                    onChange={(e) => setDraft((prev) => ({ ...prev, issueDate: e.target.value }))}
                    className="hq-input h-9 w-full px-3 font-ds-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    {draft.docType === 'SALES_QUOTE'
                      ? 'Expiry Date (optional)'
                      : 'Due Date (blank = Upon Receipt)'}
                  </label>
                  <input
                    type="date"
                    value={draft.dueDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        dueDate: val,
                        payload:
                          prev.docType === 'SALES_QUOTE'
                            ? ({ ...prev.payload, validUntil: val } as AnyDocumentPayload)
                            : prev.payload,
                      }));
                    }}
                    className="hq-input h-9 w-full px-3 font-ds-mono text-xs"
                  />
                </div>
              </div>

              <DocumentPayloadEditor
                docType={draft.docType}
                currency={draft.currency}
                payload={draft.payload}
                onChange={(payload) =>
                  setDraft((prev) => ({
                    ...prev,
                    dueDate:
                      prev.docType === 'SALES_QUOTE'
                        ? ((payload as { validUntil?: string }).validUntil ?? prev.dueDate)
                        : prev.dueDate,
                    payload,
                  }))
                }
                onCurrencyChange={handleCurrencyChange}
                presets={presets}
                onOpenPresetsModal={() => setPresetsModalOpen(true)}
                onSaveAsPreset={(prefill) => openCreatePreset(prefill)}
              />
            </form>

            {showLivePreviewPane && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Live A4 Print Sheet Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintingDoc(null);
                      setPrintPreviewOpen(true);
                    }}
                    className="text-xs font-medium text-hq-brandSoft hover:underline"
                  >
                    Open Fullscreen Print / PDF
                  </button>
                </div>
                <div className="overflow-x-auto border-t border-hq-borderSubtle pt-3">
                  <div className="mx-auto min-w-[600px] max-w-[794px] bg-white p-8 text-[#1A1816] shadow-md">
                    <DocumentPrintRenderer
                      docType={draft.docType}
                      docNumber={draft.docNumber || 'PREVIEW-0001'}
                      title={draft.title}
                      currency={draft.currency}
                      issueDate={draft.issueDate}
                      dueDate={draft.dueDate || null}
                      clientName={draft.clientName || 'Client Name'}
                      payload={draft.payload}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={presetsModalOpen}
        onClose={() => setPresetsModalOpen(false)}
        title="Payment Method & Bank Account Presets"
        subtitle="Reusable settlement presets selectable inside Invoices, Receipts, and Sales Quotes"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-6">
          <div className="divide-y divide-hq-borderSubtle border-t border-hq-borderSubtle">
            {presets.map((preset) => (
              <div
                key={preset.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2 font-semibold text-hq-textPrimary">
                    <span>{preset.label}</span>
                    {preset.isDefault && <StatusPill tone="in">Default</StatusPill>}
                    {!preset.isActive && <StatusPill tone="neutral">Inactive</StatusPill>}
                  </div>
                  <div className="mt-0.5 text-[11px] text-hq-textSecondary">
                    {preset.currency} · {preset.paymentMethod} · {preset.accountName} (
                    <span className="font-ds-mono">{preset.accountNumber}</span>)
                  </div>
                  {preset.notes && (
                    <div className="mt-0.5 text-[11px] text-hq-textMuted">{preset.notes}</div>
                  )}
                </div>
                {canWrite && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditPreset(preset)}
                      className="hq-btn-secondary h-7 px-2.5 text-[11px]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(preset)}
                      className="inline-flex h-7 w-7 items-center justify-center text-hq-textMuted hover:text-hq-out"
                      aria-label={`Delete preset ${preset.label}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {canWrite && (
            <form
              onSubmit={handleSavePreset}
              className="space-y-3 border-t border-hq-borderSubtle pt-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-ds-display text-sm font-semibold text-hq-textPrimary">
                  {editingPreset ? `Edit Preset: ${editingPreset.label}` : 'Add New Payment Preset'}
                </h4>
                {editingPreset && (
                  <button
                    type="button"
                    onClick={() => openCreatePreset()}
                    className="text-xs text-hq-brandSoft hover:underline"
                  >
                    + Create New Instead
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Preset Label *
                  </label>
                  <input
                    type="text"
                    required
                    value={presetForm.label}
                    onChange={(e) => setPresetForm((p) => ({ ...p, label: e.target.value }))}
                    placeholder="e.g. Thiri Chan Nyein — KBZPay"
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Currency *
                  </label>
                  <input
                    type="text"
                    required
                    value={presetForm.currency}
                    onChange={(e) =>
                      setPresetForm((p) => ({ ...p, currency: e.target.value.toUpperCase() }))
                    }
                    placeholder="MMK / THB / USD"
                    className="hq-input h-9 w-full px-3 font-ds-mono text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Payment Method *
                  </label>
                  <input
                    type="text"
                    required
                    value={presetForm.paymentMethod}
                    onChange={(e) =>
                      setPresetForm((p) => ({ ...p, paymentMethod: e.target.value }))
                    }
                    placeholder="KBZPay / Bank Transfer"
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Account Holder Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={presetForm.accountName}
                    onChange={(e) => setPresetForm((p) => ({ ...p, accountName: e.target.value }))}
                    placeholder="Thiri Chan Nyein"
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Account / Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={presetForm.accountNumber}
                    onChange={(e) =>
                      setPresetForm((p) => ({ ...p, accountNumber: e.target.value }))
                    }
                    placeholder="09457967705"
                    className="hq-input h-9 w-full px-3 font-ds-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-ds-mono text-[10px] uppercase tracking-wider text-hq-textMuted">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={presetForm.notes}
                    onChange={(e) => setPresetForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Branch or routing note"
                    className="hq-input h-9 w-full px-3 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-hq-textPrimary">
                  <input
                    type="checkbox"
                    checked={presetForm.isDefault}
                    onChange={(e) => setPresetForm((p) => ({ ...p, isDefault: e.target.checked }))}
                    className="h-4 w-4 accent-hq-brandVibrant"
                  />
                  Set as Default Settlement Preset
                </label>
                {editingPreset && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-hq-textPrimary">
                    <input
                      type="checkbox"
                      checked={presetForm.isActive}
                      onChange={(e) => setPresetForm((p) => ({ ...p, isActive: e.target.checked }))}
                      className="h-4 w-4 accent-hq-brandVibrant"
                    />
                    Active
                  </label>
                )}
                <button
                  type="submit"
                  disabled={savingPreset}
                  className="hq-btn-primary ml-auto h-9 px-4 text-xs"
                >
                  {savingPreset ? 'Saving...' : editingPreset ? 'Update Preset' : 'Create Preset'}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      <PrintDocumentModal
        open={printPreviewOpen}
        onClose={() => {
          setPrintPreviewOpen(false);
          setPrintingDoc(null);
        }}
        documentTitle={activePrintTarget.title}
        documentNumber={activePrintTarget.docNumber}
      >
        <DocumentPrintRenderer
          docType={activePrintTarget.docType}
          docNumber={activePrintTarget.docNumber}
          title={activePrintTarget.title}
          currency={activePrintTarget.currency}
          issueDate={activePrintTarget.issueDate}
          dueDate={activePrintTarget.dueDate}
          clientName={activePrintTarget.clientName}
          payload={activePrintTarget.payload}
        />
      </PrintDocumentModal>
    </div>
  );
}
