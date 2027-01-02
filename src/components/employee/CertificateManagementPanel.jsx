import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileBadge2,
  FileCheck2,
  FilePlus2,
  FileText,
  History,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import { AdvertisementPermissionPanel } from './AdvertisementPermissionPanel';
import {
  CERTIFICATE_STATUS_META,
  fetchAdminCertificateConfig,
  fetchEmployeeApplicationDetail,
  fetchEmployeeCertificateApplications,
  fetchEmployeeServiceRequests,
  fetchProtectedDocumentObjectUrl,
  fetchPublicCertificateCatalog,
  saveAdminCertificateType,
  submitEmployeeCertificateForm,
  submitSecretaryDecision,
  submitVerifierDecision,
  updateAdminCertificateSettings,
} from '../../services/certificateApiService';

export function CertificateManagementPanel({
  employee,
  initialSubView = 'queue',
  initialStatusFilter = 'All',
  initialAdminTab = 'types',
  initialAdSubView = 'register',
}) {
  if (initialSubView === 'advertisements') {
    return (
      <AdvertisementPermissionPanel
        employee={employee}
        initialSubView={initialAdSubView}
        initialStatusFilter={initialStatusFilter}
      />
    );
  }

  const roleKey = employee?.role;
  const isOperator = roleKey === 'computer_operator';
  const isVerifier = roleKey === 'verifier';
  const isOperatorOrVerifier = isOperator || isVerifier;
  const isSecretary = roleKey === 'secretary';
  const isSuperAdmin = roleKey === 'super_admin';

  const [subView, setSubView] = useState(() =>
    isOperatorOrVerifier && ['service_requests', 'apply_form', 'queue'].includes(initialSubView)
      ? initialSubView
      : 'queue'
  );
  const [serviceRequests, setServiceRequests] = useState([]);
  const [certTypes, setCertTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [alert, setAlert] = useState(null);

  // Employee Official Application Form ("Issue Certificates")
  const [entryForm, setEntryForm] = useState({
    serviceRequestId: '',
    serviceRequestNumber: '',
    certificateTypeId: '',
    fullName: '',
    guardianRelation: '',
    guardianName: '',
    dateOfBirth: '',
    gender: '',
    mobileNumber: '',
    email: '',
    address: '',
    ward: '',
  });
  const [entryExtra, setEntryExtra] = useState({});
  const [entryDocs, setEntryDocs] = useState([]); // { id, file, label }
  const [entrySubmitting, setEntrySubmitting] = useState(false);

  const [queueData, setQueueData] = useState({
    counts: {},
    items: [],
    totalFiltered: 0,
    page: 1,
    pageSize: 12,
  });

  const [filters, setFilters] = useState({
    search: '',
    status: initialStatusFilter,
    certificateTypeId: 'All',
    fromDate: '',
    toDate: '',
    page: 1,
  });

  // Detail modal
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState(null); // { application, history }
  const [actionBusy, setActionBusy] = useState(false);
  const [remarksInput, setRemarksInput] = useState('');
  const [additionalDocsNote, setAdditionalDocsNote] = useState('');

  // Embedded Document Preview modal
  const [docPreview, setDocPreview] = useState(null); // { title, objectUrl, mimeType }

  // Super Admin Configuration State
  const [adminTab, setAdminTab] = useState(initialAdminTab);
  const [adminConfig, setAdminConfig] = useState({ types: [], settings: {} });
  const [typeEditor, setTypeEditor] = useState(null);
  const [settingsForm, setSettingsForm] = useState({
    issuingAuthorityPrefix: '',
    disclaimerText: '',
    defaultProcessingDays: 7,
  });

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [queueRes, catalogRes, srRes] = await Promise.all([
        fetchEmployeeCertificateApplications(filters),
        fetchPublicCertificateCatalog().catch(() => ({ types: [] })),
        isOperatorOrVerifier
          ? fetchEmployeeServiceRequests().catch(() => ({ items: [] }))
          : Promise.resolve({ items: [] }),
      ]);
      setQueueData(queueRes);
      setCertTypes(catalogRes.types || []);
      setServiceRequests(srRes.items || []);

      if (isSuperAdmin) {
        const cfg = await fetchAdminCertificateConfig();
        setAdminConfig(cfg);
        if (cfg.settings) {
          setSettingsForm({
            issuingAuthorityPrefix: cfg.settings.issuingAuthorityPrefix || '',
            disclaimerText: cfg.settings.disclaimerText || '',
            defaultProcessingDays: cfg.settings.defaultProcessingDays || 7,
          });
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to load Certificate Management queue.');
    } finally {
      setLoading(false);
    }
  }, [filters, isSuperAdmin, isOperatorOrVerifier]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    return () => {
      if (docPreview?.objectUrl) URL.revokeObjectURL(docPreview.objectUrl);
    };
  }, [docPreview]);

  const openApplicationDetail = async (applicationId) => {
    setDetailLoading(true);
    setAlert(null);
    setRemarksInput('');
    setAdditionalDocsNote('');
    try {
      const data = await fetchEmployeeApplicationDetail(applicationId);
      setSelectedDetail(data);
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenDocument = async (applicationId, docId, title, download = false) => {
    try {
      const { objectUrl, mimeType } = await fetchProtectedDocumentObjectUrl(
        applicationId,
        docId,
        download
      );
      if (download) {
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = title || 'document';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      } else {
        setDocPreview((prev) => {
          if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
          return { title, objectUrl, mimeType };
        });
      }
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    }
  };

  const handleVerifierSubmit = async (action) => {
    if (!selectedDetail?.application?.applicationId) return;
    const appId = selectedDetail.application.applicationId;

    if (action === 'request_additional_docs' && !additionalDocsNote.trim()) {
      setAlert({
        type: 'error',
        text: 'Please specify the required additional documents before requesting citizen resubmission.',
      });
      return;
    }
    if (action === 'verify_and_forward') {
      if (!remarksInput.trim()) {
        setAlert({
          type: 'error',
          text: 'Please enter verification remarks before forwarding to the Panchayat Secretary.',
        });
        return;
      }
      if (
        !window.confirm(
          `Confirm Level-1 Verification and forward ${selectedDetail.application.referenceNumber} to the Panchayat Secretary?`
        )
      ) {
        return;
      }
    }

    setActionBusy(true);
    setAlert(null);
    try {
      await submitVerifierDecision(appId, {
        action,
        remarks: remarksInput,
        requestedDocumentsNote: additionalDocsNote,
      });
      setAlert({
        type: 'success',
        text:
          action === 'verify_and_forward'
            ? 'Application verified and forwarded to Panchayat Secretary.'
            : action === 'request_additional_docs'
            ? 'Additional documents requested from citizen.'
            : 'Application marked Under Verification.',
      });
      await openApplicationDetail(appId);
      await loadQueue();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSecretarySubmit = async (action) => {
    if (!selectedDetail?.application?.applicationId) return;
    const appId = selectedDetail.application.applicationId;

    if (action === 'reject' && !remarksInput.trim()) {
      setAlert({
        type: 'error',
        text: 'A mandatory rejection reason is required when rejecting an application.',
      });
      return;
    }

    const confirmText =
      action === 'approve'
        ? `Confirm final Panchayat Secretary APPROVAL for ${selectedDetail.application.referenceNumber}?`
        : action === 'reject'
        ? `Confirm REJECTION of ${selectedDetail.application.referenceNumber}?`
        : `Generate official PDF certificate (with QR code) and archive in Google Drive for ${selectedDetail.application.referenceNumber}?`;

    if (!window.confirm(confirmText)) return;

    setActionBusy(true);
    setAlert(null);
    try {
      await submitSecretaryDecision(appId, {
        action,
        remarks: remarksInput,
      });
      setAlert({
        type: 'success',
        text:
          action === 'approve'
            ? 'Application approved by Panchayat Secretary. Click Issue Certificate to generate PDF.'
            : action === 'reject'
            ? 'Application rejected with mandatory reason recorded.'
            : 'Certificate PDF generated with QR verification, uploaded to Google Drive, and issued to citizen.',
      });
      await openApplicationDetail(appId);
      await loadQueue();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveCertType = async (e) => {
    e.preventDefault();
    if (!typeEditor) return;
    setActionBusy(true);
    try {
      await saveAdminCertificateType(typeEditor);
      setTypeEditor(null);
      setAlert({ type: 'success', text: 'Certificate category saved to Firebase RTDB.' });
      await loadQueue();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      await updateAdminCertificateSettings(settingsForm);
      setAlert({ type: 'success', text: 'Certificate settings updated in Firebase RTDB.' });
      await loadQueue();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handlePrefillFromServiceRequest = (sr) => {
    setEntryForm({
      serviceRequestId: sr.requestId,
      serviceRequestNumber: sr.serviceRequestNumber,
      certificateTypeId: sr.certificateType?.typeId || '',
      fullName: sr.citizenDetails?.fullName || '',
      guardianRelation: sr.citizenDetails?.guardianRelation || '',
      guardianName: sr.citizenDetails?.guardianName || '',
      dateOfBirth: '',
      gender: '',
      mobileNumber: sr.citizenDetails?.mobileNumber || '',
      email: sr.citizenDetails?.email || '',
      address: sr.citizenDetails?.address || '',
      ward: sr.citizenDetails?.ward || '',
    });
    setEntryExtra({});
    setEntryDocs([]);
    setAlert({
      type: 'success',
      text: `Pre-filled from Service Request ${sr.serviceRequestNumber}. Complete applicant particulars, upload proofs, and submit to Verifier.`,
    });
    setSubView('apply_form');
  };

  const handleAddEntryDocs = (fileList) => {
    const incoming = Array.from(fileList || []);
    setEntryDocs((prev) =>
      [
        ...prev,
        ...incoming.map((file, idx) => ({
          id: `${Date.now()}_${idx}_${file.name}`,
          file,
          label: file.name.replace(/\.[^.]+$/, ''),
        })),
      ].slice(0, 8)
    );
  };

  const handleSubmitEmployeeApplication = async (e) => {
    e.preventDefault();
    setAlert(null);
    if (!entryForm.certificateTypeId) {
      setAlert({ type: 'error', text: 'Please select a certificate category.' });
      return;
    }
    if (entryDocs.length === 0) {
      setAlert({ type: 'error', text: 'Upload at least one supporting document (PDF/JPG/PNG/WebP).' });
      return;
    }
    setEntrySubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(entryForm).forEach(([k, v]) => {
        if (v) fd.append(k, v);
      });
      fd.append('extraDetails', JSON.stringify(entryExtra));
      fd.append('documentLabels', JSON.stringify(entryDocs.map((d) => d.label || d.file.name)));
      entryDocs.forEach((d) => fd.append('documents', d.file));

      const created = await submitEmployeeCertificateForm(fd);
      setAlert({
        type: 'success',
        text: `Application ${created.referenceNumber} entered cleanly and routed to Level-1 Verifier queue.`,
      });
      setEntryForm({
        serviceRequestId: '',
        serviceRequestNumber: '',
        certificateTypeId: '',
        fullName: '',
        guardianRelation: '',
        guardianName: '',
        dateOfBirth: '',
        gender: '',
        mobileNumber: '',
        email: '',
        address: '',
        ward: '',
      });
      setEntryExtra({});
      setEntryDocs([]);
      setSubView('queue');
      await loadQueue();
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Unable to submit application.' });
    } finally {
      setEntrySubmitting(false);
    }
  };

  const counts = queueData.counts || {};
  const totalPages = Math.max(1, Math.ceil((queueData.totalFiltered || 0) / (queueData.pageSize || 12)));

  const statusCards = isOperatorOrVerifier
    ? [
        {
          label: 'Newly Submitted',
          value: counts.pending_verifier || 0,
          status: 'pending_verifier',
          accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
        },
        {
          label: 'Under Verification',
          value: counts.under_verification || 0,
          status: 'under_verification',
          accent: 'text-sky-700 bg-sky-50 border-sky-200',
        },
        {
          label: 'Additional Docs Needed',
          value: counts.additional_docs_required || 0,
          status: 'additional_docs_required',
          accent: 'text-amber-800 bg-amber-50 border-amber-200',
        },
        {
          label: 'Forwarded to Secretary',
          value: counts.verified_pending_secretary || 0,
          status: 'verified_pending_secretary',
          accent: 'text-cyan-800 bg-cyan-50 border-cyan-200',
        },
        {
          label: 'Issued (Download PDF)',
          value: counts.certificate_issued || 0,
          status: 'certificate_issued',
          accent: 'text-[#166534] bg-emerald-50 border-emerald-200',
        },
      ]
    : isSecretary
    ? [
        {
          label: 'Verified – Awaiting Approval',
          value: counts.verified_pending_secretary || 0,
          status: 'verified_pending_secretary',
          accent: 'text-cyan-800 bg-cyan-50 border-cyan-200',
        },
        {
          label: 'Approved – Ready to Issue',
          value: counts.approved || 0,
          status: 'approved',
          accent: 'text-emerald-800 bg-emerald-50 border-emerald-200',
        },
        {
          label: 'Certificates Issued',
          value: counts.certificate_issued || 0,
          status: 'certificate_issued',
          accent: 'text-white bg-[#166534] border-[#14532D]',
        },
        {
          label: 'Rejected Applications',
          value: counts.rejected || 0,
          status: 'rejected',
          accent: 'text-red-700 bg-red-50 border-red-200',
        },
      ]
    : [
        { label: 'Total Applications (AP)', value: counts.total || 0, status: 'All', accent: 'bg-slate-50 text-slate-800 border-slate-200' },
        { label: 'With Verifier Level-1', value: (counts.pending_verifier || 0) + (counts.under_verification || 0), status: 'pending_verifier', accent: 'bg-sky-50 text-sky-800 border-sky-200' },
        { label: 'With Panchayat Secretary', value: counts.verified_pending_secretary || 0, status: 'verified_pending_secretary', accent: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
        { label: 'Issued Certificates', value: counts.certificate_issued || 0, status: 'certificate_issued', accent: 'bg-emerald-50 text-[#166534] border-emerald-200' },
      ];

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#166534]">
              <FileBadge2 className="h-3.5 w-3.5" />
              <span>
                {isOperator
                  ? 'Computer Operator • Issue Certificates & Downloads'
                  : isVerifier
                  ? 'Level-1 • Verifier / Gumastha Desk'
                  : isSecretary
                  ? 'Level-2 • Panchayat Secretary Approval Authority'
                  : 'Super Admin • Certificate Configuration'}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-extrabold text-[#1E293B]">
              {isOperator
                ? 'Issue Certificates, Service Requests & Downloads'
                : isVerifier
                ? 'Issue Certificates, Verification Queue & Downloads'
                : isSecretary
                ? 'Verified Applications Approval & Certificate Issuance'
                : 'Certificate Categories & System Settings'}
            </h1>
            <p className="mt-1 text-xs text-[#64748B]">
              {isOperator
                ? `Enter official Certificate Applications for Gram Panchayat ${employee?.panchayatId || employee?.villageId}, route to Verifier, and download Secretary-issued PDFs.`
                : isVerifier
                ? `Enter applications under Issue Certificates or review Verifier Queue for ${employee?.panchayatId || employee?.villageId}, approve & forward to Secretary, and download issued PDFs.`
                : isSecretary
                ? `Review Verifier-checked applications for Gram Panchayat ${employee?.panchayatId || employee?.villageId}, approve or reject with mandatory reason, and issue QR-verified PDF certificates.`
                : 'Configure dynamic certificate types and system issuance settings. Super Admin cannot bypass Level-1 Verifier or Level-2 Panchayat Secretary approval.'}
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={loadQueue}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>

        {isOperatorOrVerifier && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4">
            {[
              { id: 'service_requests', label: `Citizen Service Requests (${serviceRequests.filter((r) => r.status === 'requested').length})`, icon: BellRing },
              { id: 'apply_form', label: 'Issue Certificates — Application Form', icon: FilePlus2 },
              { id: 'queue', label: 'Applications Queue & Issued PDFs', icon: FileCheck2 },
            ].map((t) => {
              const IconComp = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubView(t.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    subView === t.id
                      ? 'bg-[#166534] text-white'
                      : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#166534]/40'
                  }`}
                >
                  <IconComp className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {alert && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold ${
            alert.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Status Summary Cards (shown on Queue view) */}
      {(subView === 'queue' || isSecretary || isSuperAdmin) && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {statusCards.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  status: f.status === c.status ? 'All' : c.status,
                  page: 1,
                }))
              }
              className={`rounded-2xl border p-4 text-left transition-all hover:shadow-sm cursor-pointer ${c.accent} ${
                filters.status === c.status ? 'ring-2 ring-[#166534]' : ''
              }`}
            >
              <p className="text-2xl font-extrabold">{loading ? '—' : c.value}</p>
              <p className="mt-1 text-[11px] font-bold opacity-90">{c.label}</p>
            </button>
          ))}
        </div>
      )}

      {/* SUB-VIEW 1: CITIZEN SERVICE REQUESTS (For Computer Operator & Verifier) */}
      {isOperatorOrVerifier && subView === 'service_requests' && (
        <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-base font-extrabold text-[#1E293B]">
                Citizen Service Requests ({serviceRequests.length})
              </h2>
              <p className="text-xs text-[#64748B]">
                Public requests raised on Mana Ooru for your Gram Panchayat. Click &ldquo;Fill Application Form&rdquo; to enter official data and upload supporting proofs.
              </p>
            </div>
            <Button size="sm" variant="primary" leftIcon={FilePlus2} onClick={() => setSubView('apply_form')}>
              New Blank Application Form
            </Button>
          </div>

          {serviceRequests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] p-10 text-center text-xs text-[#64748B]">
              No citizen service requests found for your Gram Panchayat yet.
            </div>
          ) : (
            <div className="space-y-3">
              {serviceRequests.map((sr) => (
                <div
                  key={sr.requestId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-[#0F172A]">
                        {sr.serviceRequestNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          sr.status === 'requested'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-emerald-100 text-[#166534]'
                        }`}
                      >
                        {sr.status === 'requested'
                          ? 'Awaiting Operator Entry'
                          : `Application Entered (${sr.linkedReferenceNumber})`}
                      </span>
                    </div>
                    <p className="font-bold text-[#1E293B]">{sr.certificateType?.name}</p>
                    <p className="text-[#475569]">
                      Citizen: <strong>{sr.citizenDetails?.fullName}</strong> &bull; Mobile:{' '}
                      {sr.citizenDetails?.mobileNumber}
                      {sr.citizenDetails?.address ? ` • ${sr.citizenDetails.address}` : ''}
                    </p>
                  </div>

                  {sr.status === 'requested' ? (
                    <Button
                      size="sm"
                      variant="primary"
                      rightIcon={ArrowRight}
                      onClick={() => handlePrefillFromServiceRequest(sr)}
                    >
                      Fill Application Form
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={Eye}
                      onClick={() => {
                        setSubView('queue');
                        if (sr.linkedApplicationId) openApplicationDetail(sr.linkedApplicationId);
                      }}
                    >
                      View Linked Application
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: ISSUE CERTIFICATES — OFFICIAL APPLICATION FORM (For Computer Operator & Verifier) */}
      {isOperatorOrVerifier && subView === 'apply_form' && (
        <form
          onSubmit={handleSubmitEmployeeApplication}
          className="space-y-6 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#1E293B]">
                Issue Certificates — Official Application Form
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Enter verified citizen data for Gram Panchayat{' '}
                <strong>{employee?.panchayatId || employee?.villageId}</strong>. Submitted applications go directly to{' '}
                <strong>Verifier Login</strong> for approval, then to <strong>Panchayat Secretary Login</strong>.
              </p>
            </div>
            {entryForm.serviceRequestNumber && (
              <span className="rounded-full border border-purple-200 bg-purple-50 px-3 py-1 font-mono text-xs font-bold text-purple-800">
                Linked Request: {entryForm.serviceRequestNumber}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="md:col-span-2">
              <label className="block font-bold text-[#334155]">Certificate Category *</label>
              <select
                required
                value={entryForm.certificateTypeId}
                onChange={(e) => {
                  setEntryForm((p) => ({ ...p, certificateTypeId: e.target.value }));
                  setEntryExtra({});
                }}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium"
              >
                <option value="">-- Select Certificate Type --</option>
                {certTypes.map((c) => (
                  <option key={c.typeId} value={c.typeId}>
                    {c.name} ({c.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Applicant Full Name *</label>
              <input
                type="text"
                required
                value={entryForm.fullName}
                onChange={(e) => setEntryForm((p) => ({ ...p, fullName: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-[#334155]">Relation *</label>
                <select
                  required
                  value={entryForm.guardianRelation}
                  onChange={(e) => setEntryForm((p) => ({ ...p, guardianRelation: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-2 py-2 text-sm"
                >
                  <option value="">-- Select --</option>
                  <option value="Father">Father</option>
                  <option value="Husband">Husband</option>
                  <option value="Mother">Mother</option>
                  <option value="Guardian">Guardian</option>
                  <option value="Spouse">Spouse</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-[#334155]">Father / Mother / Spouse Name *</label>
                <input
                  type="text"
                  required
                  value={entryForm.guardianName}
                  onChange={(e) => setEntryForm((p) => ({ ...p, guardianName: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Date of Birth</label>
              <input
                type="date"
                value={entryForm.dateOfBirth}
                onChange={(e) => setEntryForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Gender *</label>
              <select
                required
                value={entryForm.gender}
                onChange={(e) => setEntryForm((p) => ({ ...p, gender: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="">-- Select --</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Mobile Number *</label>
              <input
                type="tel"
                required
                pattern="[6-9][0-9]{9}"
                value={entryForm.mobileNumber}
                onChange={(e) => setEntryForm((p) => ({ ...p, mobileNumber: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Ward / Habitation</label>
              <input
                type="text"
                value={entryForm.ward}
                onChange={(e) => setEntryForm((p) => ({ ...p, ward: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#334155]">Complete Residential Address *</label>
              <textarea
                rows={2}
                required
                value={entryForm.address}
                onChange={(e) => setEntryForm((p) => ({ ...p, address: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Dynamic Category Fields */}
          {(() => {
            const found = certTypes.find((c) => c.typeId === entryForm.certificateTypeId);
            const extraList = Array.isArray(found?.extraFields) ? found.extraFields : [];
            if (extraList.length === 0) return null;
            return (
              <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
                <p className="font-extrabold uppercase tracking-wider text-[#0B4EA2]">
                  Certificate-Specific Particulars
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {extraList.map((fld) => (
                    <div key={fld.key}>
                      <label className="block font-bold text-[#334155]">
                        {fld.label} {fld.required ? '*' : ''}
                      </label>
                      <input
                        type={fld.type || 'text'}
                        required={Boolean(fld.required)}
                        value={entryExtra[fld.key] || ''}
                        onChange={(e) =>
                          setEntryExtra((prev) => ({ ...prev, [fld.key]: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Supporting Docs Upload */}
          <div className="space-y-3 rounded-2xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[#1E293B]">Supporting Documents (Google Drive Upload) *</p>
                <p className="text-[#64748B]">PDF, JPG, PNG, WebP (Max 10 MB each)</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#166534] px-3.5 py-2 font-bold text-white hover:bg-[#14532D]">
                <UploadCloud className="h-4 w-4" />
                <span>Attach Scans</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => {
                    handleAddEntryDocs(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {entryDocs.length > 0 && (
              <div className="space-y-2">
                {entryDocs.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white p-2.5"
                  >
                    <input
                      type="text"
                      value={d.label}
                      onChange={(e) =>
                        setEntryDocs((prev) =>
                          prev.map((x) => (x.id === d.id ? { ...x, label: e.target.value } : x))
                        )
                      }
                      className="flex-1 rounded-lg border border-[#E2E8F0] px-2 py-1 font-semibold"
                    />
                    <span className="text-[11px] text-[#64748B]">{d.file.name}</span>
                    <button
                      type="button"
                      onClick={() => setEntryDocs((prev) => prev.filter((x) => x.id !== d.id))}
                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSubView('queue')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" leftIcon={Send} disabled={entrySubmitting}>
              {entrySubmitting ? 'Submitting to Verifier...' : 'Submit Application to Verifier'}
            </Button>
          </div>
        </form>
      )}

      {/* Super Admin Tabs */}
      {isSuperAdmin && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'types', label: 'Certificate Categories', icon: Award },
              { id: 'settings', label: 'Global Settings', icon: Settings },
              { id: 'overview', label: 'Application Summary (Read-Only)', icon: FileText },
            ].map((t) => {
              const IconComp = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminTab(t.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                    adminTab === t.id
                      ? 'bg-[#166534] text-white'
                      : 'border border-[#E2E8F0] bg-white text-[#475569]'
                  }`}
                >
                  <IconComp className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {adminTab === 'types' && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#1E293B]">
                  Configured Certificate Categories ({adminConfig.types?.length || 0})
                </h2>
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={FilePlus2}
                  onClick={() =>
                    setTypeEditor({
                      typeId: '',
                      name: '',
                      category: 'Residency & Local Verification',
                      description: '',
                      eligibility: '',
                      requiredDocuments: '',
                      instructions: '',
                      processingDays: 7,
                      validityNote: '',
                      status: 'active',
                    })
                  }
                >
                  Add Certificate Type
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {(adminConfig.types || []).map((t) => (
                  <div
                    key={t.typeId}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs"
                  >
                    <div>
                      <span className="font-mono text-[10px] text-[#64748B]">{t.typeId}</span>
                      <p className="font-bold text-[#1E293B]">{t.name}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {t.category} &bull; {t.processingDays} Days &bull;{' '}
                        <strong className={t.status === 'active' ? 'text-[#166534]' : 'text-red-600'}>
                          {t.status}
                        </strong>
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setTypeEditor({
                          ...t,
                          eligibility: Array.isArray(t.eligibility)
                            ? t.eligibility.join('\n')
                            : String(t.eligibility || ''),
                          requiredDocuments: Array.isArray(t.requiredDocuments)
                            ? t.requiredDocuments.join('\n')
                            : String(t.requiredDocuments || ''),
                          instructions: Array.isArray(t.instructions)
                            ? t.instructions.join('\n')
                            : String(t.instructions || ''),
                        })
                      }
                    >
                      Edit
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4 max-w-2xl"
            >
              <h2 className="text-sm font-extrabold text-[#1E293B]">
                Certificate Issuance &amp; Disclaimer Settings
              </h2>
              <div>
                <label className="block text-xs font-bold text-[#334155]">
                  Issuing Authority Prefix
                </label>
                <input
                  type="text"
                  value={settingsForm.issuingAuthorityPrefix}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, issuingAuthorityPrefix: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155]">
                  Certificate Statutory Disclaimer Text
                </label>
                <textarea
                  rows={3}
                  value={settingsForm.disclaimerText}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, disclaimerText: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
                />
              </div>
              <Button type="submit" variant="primary" size="sm" disabled={actionBusy}>
                Save Global Settings
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Queue Filters & Table (Shown on Queue view, Secretary, or Super Admin Overview tab) */}
      {(subView === 'queue' || isSecretary || isSuperAdmin) && (!isSuperAdmin || adminTab === 'overview') && (
        <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
                placeholder="Search Ref No, Applicant, Mobile, Certificate No..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={filters.certificateTypeId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, certificateTypeId: e.target.value, page: 1 }))
              }
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
            >
              <option value="All">All Certificate Types</option>
              {certTypes.map((c) => (
                <option key={c.typeId} value={c.typeId}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
            >
              <option value="All">All Allowed Statuses</option>
              {Object.entries(CERTIFICATE_STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.shortLabel}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value, page: 1 }))}
              title="From submission date"
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
            />
          </div>

          {loading ? (
            <Loading label="Loading certificate applications..." />
          ) : queueData.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] p-10 text-center text-xs text-[#64748B]">
              No certificate applications found in your queue matching the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
                  <tr>
                    <th className="px-3 py-3">Reference No.</th>
                    <th className="px-3 py-3">Certificate Type</th>
                    {!isSuperAdmin && <th className="px-3 py-3">Applicant</th>}
                    <th className="px-3 py-3">Gram Panchayat</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Updated</th>
                    {!isSuperAdmin && <th className="px-3 py-3 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {queueData.items.map((app) => {
                    const st =
                      CERTIFICATE_STATUS_META[app.applicationStatus] ||
                      CERTIFICATE_STATUS_META.pending_verifier;
                    return (
                      <tr key={app.applicationId} className="hover:bg-slate-50/80">
                        <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">
                          {app.referenceNumber}
                          {app.certificateDetails?.certificateNumber && (
                            <div className="text-[10px] font-normal text-[#166534]">
                              Cert: {app.certificateDetails.certificateNumber}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 font-semibold text-[#1E293B]">
                          {app.certificateType?.name}
                        </td>
                        {!isSuperAdmin && (
                          <td className="px-3 py-3">
                            <div className="font-bold text-[#1E293B]">
                              {app.applicantDetails?.fullName}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {app.applicantDetails?.mobileNumber}
                            </div>
                          </td>
                        )}
                        <td className="px-3 py-3 text-[#475569]">
                          {app.panchayatDetails?.panchayatName}
                          <div className="text-[10px] text-[#94A3B8]">
                            {app.panchayatDetails?.mandalName}, {app.panchayatDetails?.districtName}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${st.badgeClass}`}
                          >
                            {st.shortLabel}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[11px] text-[#64748B]">
                          {app.timestamps?.updatedAt
                            ? new Date(app.timestamps.updatedAt).toLocaleDateString('en-IN')
                            : '—'}
                        </td>
                        {!isSuperAdmin && (
                          <td className="px-3 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {app.applicationStatus === 'certificate_issued' && app.certificateDetails && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  leftIcon={Download}
                                  onClick={() =>
                                    handleOpenDocument(
                                      app.applicationId,
                                      'issued-certificate',
                                      app.certificateDetails.fileName,
                                      true
                                    )
                                  }
                                >
                                  Download
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="secondary"
                                leftIcon={Eye}
                                onClick={() => openApplicationDetail(app.applicationId)}
                              >
                                {isOperator ? 'View' : isVerifier ? 'Inspect & Verify' : 'Review & Decide'}
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
            <span>
              Showing {queueData.items.length} of {queueData.totalFiltered || 0} record(s)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={queueData.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                className="rounded-lg border border-[#E2E8F0] p-1.5 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-bold text-[#1E293B]">
                Page {queueData.page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={queueData.page >= totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: Math.min(totalPages, f.page + 1) }))}
                className="rounded-lg border border-[#E2E8F0] p-1.5 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= APPLICATION DETAIL & ACTION MODAL ================= */}
      {(detailLoading || selectedDetail) &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
          >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <div>
                <p className="font-mono text-xs font-bold text-[#166534]">
                  {selectedDetail?.application?.referenceNumber || 'Loading...'}
                </p>
                <h3 className="text-base font-extrabold text-[#1E293B]">
                  {selectedDetail?.application?.certificateType?.name || 'Application Review'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading ? (
              <Loading label="Loading application details & Drive document references..." />
            ) : (
              selectedDetail?.application && (
                <div className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
                  {/* Applicant & Jurisdiction Info */}
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">
                    <div className="space-y-1">
                      <p className="font-extrabold uppercase tracking-wider text-[#166534]">
                        Applicant Particulars
                      </p>
                      <p>
                        <strong>Name:</strong> {selectedDetail.application.applicantDetails?.fullName}
                      </p>
                      <p>
                        <strong>
                          {selectedDetail.application.applicantDetails?.guardianRelation || 'Guardian'}:
                        </strong>{' '}
                        {selectedDetail.application.applicantDetails?.guardianName || '—'}
                      </p>
                      <p>
                        <strong>DOB / Gender:</strong>{' '}
                        {selectedDetail.application.applicantDetails?.dateOfBirth || '—'} /{' '}
                        {selectedDetail.application.applicantDetails?.gender || '—'}
                      </p>
                      <p>
                        <strong>Mobile:</strong>{' '}
                        {selectedDetail.application.applicantDetails?.mobileNumber}
                      </p>
                      <p>
                        <strong>Address:</strong>{' '}
                        {selectedDetail.application.applicantDetails?.address}
                        {selectedDetail.application.applicantDetails?.ward
                          ? ` (${selectedDetail.application.applicantDetails.ward})`
                          : ''}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p className="font-extrabold uppercase tracking-wider text-[#0B4EA2]">
                        Panchayat Jurisdiction &amp; Specifics
                      </p>
                      <p>
                        <strong>Gram Panchayat:</strong>{' '}
                        {selectedDetail.application.panchayatDetails?.panchayatName}
                      </p>
                      <p>
                        <strong>Mandal / District:</strong>{' '}
                        {selectedDetail.application.panchayatDetails?.mandalName},{' '}
                        {selectedDetail.application.panchayatDetails?.districtName}
                      </p>
                      {employee?.role === 'super_admin' && selectedDetail.application.driveFolderPath && (
                        <p>
                          <strong>Drive Folder:</strong>{' '}
                          <span className="font-mono text-[11px]">
                            {selectedDetail.application.driveFolderPath}
                          </span>
                        </p>
                      )}
                      {Object.entries(
                        selectedDetail.application.applicantDetails?.extraDetails || {}
                      ).map(([k, v]) => (
                        <p key={k}>
                          <strong>{k}:</strong> {String(v)}
                        </p>
                      ))}
                    </div>
                  </div>

                  {/* Supporting Documents List with Preview & Download */}
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[#334155]">
                      <FileText className="h-4 w-4 text-[#166534]" />
                      Supporting Documents
                    </h4>
                    <div className="space-y-2">
                      {Object.values(selectedDetail.application.uploadedDocuments || {}).map(
                        (doc) => (
                          <div
                            key={doc.docId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3"
                          >
                            <div>
                              <p className="font-bold text-[#1E293B]">{doc.documentLabel}</p>
                              <p className="text-[11px] text-[#64748B]">
                                {doc.fileName} &bull; {(doc.fileSize / 1024).toFixed(1)} KB &bull;{' '}
                                <span className="uppercase font-semibold">{doc.submissionPhase}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                leftIcon={Eye}
                                onClick={() =>
                                  handleOpenDocument(
                                    selectedDetail.application.applicationId,
                                    doc.docId,
                                    doc.fileName,
                                    false
                                  )
                                }
                              >
                                Preview
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                leftIcon={Download}
                                onClick={() =>
                                  handleOpenDocument(
                                    selectedDetail.application.applicationId,
                                    doc.docId,
                                    doc.fileName,
                                    true
                                  )
                                }
                              >
                                Download
                              </Button>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </div>

                  {/* Level-1 Verifier Observations (Highlighted for Secretary & Verifier) */}
                  {selectedDetail.application.verificationDetails && (
                    <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 space-y-1">
                      <p className="font-extrabold uppercase tracking-wider text-cyan-900">
                        Level-1 Verifier / Gumastha Verification Record
                      </p>
                      <p>
                        <strong>Verifier:</strong>{' '}
                        {selectedDetail.application.verificationDetails.verifierName} (ID:{' '}
                        {selectedDetail.application.verificationDetails.verifierEmployeeId || '—'})
                      </p>
                      <p>
                        <strong>Remarks:</strong>{' '}
                        {selectedDetail.application.verificationDetails.remarks}
                      </p>
                      {selectedDetail.application.verificationDetails.requestedDocumentsNote && (
                        <p>
                          <strong>Docs Request Note:</strong>{' '}
                          {selectedDetail.application.verificationDetails.requestedDocumentsNote}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Level-1 VERIFIER OPERATIONAL CONTROLS (NO approve/reject/issue) */}
                  {isVerifier &&
                    ['pending_verifier', 'under_verification'].includes(
                      selectedDetail.application.applicationStatus
                    ) && (
                      <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                        <p className="font-extrabold uppercase tracking-wider text-[#166534]">
                          Level-1 Verifier Actions (Forward to Panchayat Secretary Only)
                        </p>

                        <textarea
                          rows={2}
                          value={remarksInput}
                          onChange={(e) => setRemarksInput(e.target.value)}
                          placeholder="Enter mandatory field/document verification remarks before forwarding to Secretary..."
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                        />

                        <div className="flex flex-wrap gap-2">
                          {selectedDetail.application.applicationStatus === 'pending_verifier' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              leftIcon={Clock}
                              disabled={actionBusy}
                              onClick={() => handleVerifierSubmit('start_verification')}
                            >
                              Mark Under Verification
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={ShieldCheck}
                            disabled={actionBusy}
                            onClick={() => handleVerifierSubmit('verify_and_forward')}
                          >
                            Verify &amp; Forward to Panchayat Secretary
                          </Button>
                        </div>

                        <div className="border-t border-emerald-200 pt-3 flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={additionalDocsNote}
                            onChange={(e) => setAdditionalDocsNote(e.target.value)}
                            placeholder="Specify additional document required from citizen..."
                            className="flex-1 min-w-[220px] rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={AlertCircle}
                            disabled={actionBusy}
                            onClick={() => handleVerifierSubmit('request_additional_docs')}
                          >
                            Request Additional Documents
                          </Button>
                        </div>
                      </div>
                    )}

                  {/* Level-2 PANCHAYAT SECRETARY DECISION & ISSUANCE CONTROLS */}
                  {isSecretary &&
                    selectedDetail.application.applicationStatus === 'verified_pending_secretary' && (
                      <div className="space-y-4 rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
                        <p className="font-extrabold uppercase tracking-wider text-[#0B4EA2]">
                          Panchayat Secretary Final Decision
                        </p>
                        <textarea
                          rows={2}
                          value={remarksInput}
                          onChange={(e) => setRemarksInput(e.target.value)}
                          placeholder="Enter approval notes or MANDATORY rejection reason..."
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={FileCheck2}
                            disabled={actionBusy}
                            onClick={() => handleSecretarySubmit('approve')}
                          >
                            Approve Application
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={XCircle}
                            disabled={actionBusy}
                            onClick={() => handleSecretarySubmit('reject')}
                          >
                            Reject Application
                          </Button>
                        </div>
                      </div>
                    )}

                  {isSecretary && selectedDetail.application.applicationStatus === 'approved' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
                      <div>
                        <p className="font-extrabold text-[#166534]">
                          Application Approved — Ready for Certificate Issuance
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          Generates PDF with embedded QR verification code and uploads to Panchayat Google Drive.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={Award}
                        disabled={actionBusy}
                        onClick={() => handleSecretarySubmit('issue_certificate')}
                      >
                        Generate &amp; Issue Certificate PDF
                      </Button>
                    </div>
                  )}

                  {selectedDetail.application.applicationStatus === 'certificate_issued' &&
                    selectedDetail.application.certificateDetails && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
                        <div>
                          <p className="font-extrabold text-[#166534]">
                            Certificate Issued:{' '}
                            <span className="font-mono">
                              {selectedDetail.application.certificateDetails.certificateNumber}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#475569]">
                            Issued by {selectedDetail.application.certificateDetails.issuedByName} on{' '}
                            {new Date(
                              selectedDetail.application.certificateDetails.issuedAt
                            ).toLocaleString('en-IN')}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={Eye}
                            onClick={() =>
                              handleOpenDocument(
                                selectedDetail.application.applicationId,
                                'issued-certificate',
                                selectedDetail.application.certificateDetails.fileName,
                                false
                              )
                            }
                          >
                            Preview PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={Download}
                            onClick={() =>
                              handleOpenDocument(
                                selectedDetail.application.applicationId,
                                'issued-certificate',
                                selectedDetail.application.certificateDetails.fileName,
                                true
                              )
                            }
                          >
                            Download PDF
                          </Button>
                        </div>
                      </div>
                    )}

                  {/* Audit History */}
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[#334155]">
                      <History className="h-4 w-4 text-[#166534]" />
                      Immutable Application Audit History
                    </h4>
                    <ul className="space-y-2">
                      {(selectedDetail.history || []).map((h) => (
                        <li
                          key={h.historyId}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="font-bold text-[#166534]">
                              {h.action} ({h.previousStatus || 'init'} &rarr; {h.newStatus})
                            </span>
                            <span className="text-[10px] text-[#64748B]">
                              {new Date(h.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[#334155]">{h.remarks}</p>
                          <p className="mt-0.5 text-[10px] text-[#64748B]">
                            By: {h.actorName} ({h.employeeRole})
                            {h.employeeId ? ` • ID: ${h.employeeId}` : ''}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )
            )}
          </div>
        </div>,
          document.body
        )}

      {/* Embedded Document / PDF Preview Modal */}
      {docPreview &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 p-4"
          >
          <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3">
              <span className="text-xs font-bold text-[#1E293B] truncate">{docPreview.title}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(docPreview.objectUrl);
                  setDocPreview(null);
                }}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100 p-2">
              {docPreview.mimeType.startsWith('image/') ? (
                <img
                  src={docPreview.objectUrl}
                  alt={docPreview.title}
                  className="mx-auto max-h-full w-auto object-contain"
                />
              ) : (
                <iframe
                  title={docPreview.title}
                  src={docPreview.objectUrl}
                  className="h-full w-full rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Super Admin Certificate Category Editor Modal */}
      {typeEditor &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
          >
          <form
            onSubmit={handleSaveCertType}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-base font-extrabold text-[#1E293B]">
                {typeEditor.typeId ? `Edit ${typeEditor.name}` : 'Create Certificate Type'}
              </h3>
              <button
                type="button"
                onClick={() => setTypeEditor(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-[#334155]">Certificate Name *</label>
                <input
                  type="text"
                  required
                  value={typeEditor.name}
                  onChange={(e) => setTypeEditor((p) => ({ ...p, name: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#334155]">Category *</label>
                <input
                  type="text"
                  required
                  value={typeEditor.category}
                  onChange={(e) => setTypeEditor((p) => ({ ...p, category: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#334155]">Processing Days</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={typeEditor.processingDays}
                  onChange={(e) =>
                    setTypeEditor((p) => ({ ...p, processingDays: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#334155]">Status</label>
                <select
                  value={typeEditor.status}
                  onChange={(e) => setTypeEditor((p) => ({ ...p, status: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-bold text-[#334155]">Description</label>
              <textarea
                rows={2}
                value={typeEditor.description}
                onChange={(e) => setTypeEditor((p) => ({ ...p, description: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
              />
            </div>

            <div>
              <label className="font-bold text-[#334155]">Eligibility (one line per bullet)</label>
              <textarea
                rows={2}
                value={typeEditor.eligibility}
                onChange={(e) => setTypeEditor((p) => ({ ...p, eligibility: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
              />
            </div>

            <div>
              <label className="font-bold text-[#334155]">
                Required Documents (one line per item)
              </label>
              <textarea
                rows={2}
                value={typeEditor.requiredDocuments}
                onChange={(e) =>
                  setTypeEditor((p) => ({ ...p, requiredDocuments: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setTypeEditor(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={actionBusy}>
                Save Certificate Category
              </Button>
            </div>
          </form>
        </div>,
          document.body
        )}
    </div>
  );
}
