import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FilePlus2,
  FileText,
  History,
  Info,
  QrCode,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { PanchayatHeader } from '../../components/panchayat/PanchayatHeader';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { PortalContextBanner } from '../../components/services/PortalContextBanner';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import { clearSavedLocationStorage } from '../../hooks/useLocationSelection';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import {
  CERTIFICATE_STATUS_META,
  fetchPublicCertificateCatalog,
  submitPublicServiceRequest,
  trackCitizenApplication,
  verifyPublicCertificateNumber,
} from '../../services/certificateApiService';

const RECENT_REQUESTS_KEY = 'vms_citizen_recent_service_requests';

const SERVICE_WORKFLOW_STEPS = [
  'Service Requested',
  'Application Entered (Operator/Verifier)',
  'Verifier Level-1 Check',
  'Secretary Approval',
  'Ready at Sachivalayam',
];

function saveRecentServiceRequest(entry) {
  try {
    const existing = JSON.parse(window.localStorage.getItem(RECENT_REQUESTS_KEY) || '[]');
    const next = [
      entry,
      ...existing.filter((x) => x.referenceNumber !== entry.referenceNumber),
    ].slice(0, 6);
    window.localStorage.setItem(RECENT_REQUESTS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [entry];
  }
}

export function CertificatePortalPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ctx = useOptionalPanchayatContext();

  const initialVerifyParam = searchParams.get('verify') || '';
  const [activeTab, setActiveTab] = useState(initialVerifyParam ? 'verify' : 'services');

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);
  const [certTypes, setCertTypes] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Location options for raising service request
  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [panchayats, setPanchayats] = useState([]);

  // Citizen Service Request Form (public raises request only; Operator/Verifier enters full application)
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [reqForm, setReqForm] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    address: '',
    ward: '',
    districtId: '',
    mandalId: '',
    panchayatId: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [serviceReceipt, setServiceReceipt] = useState(null);

  // Track Service Request / Application State
  const [trackRef, setTrackRef] = useState('');
  const [trackMobile, setTrackMobile] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState(null);
  const [trackedData, setTrackedData] = useState(null);
  const [recentRefs, setRecentRefs] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem(RECENT_REQUESTS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Public Certificate Authenticity Verify
  const [verifyNumber, setVerifyNumber] = useState(initialVerifyParam);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState(null);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await fetchPublicCertificateCatalog();
      setCertTypes(data.types || []);
      if (data.types?.length > 0) {
        setSelectedTypeId((prev) => prev || data.types[0].typeId);
      }
    } catch (err) {
      setCatalogError(err.message || 'Unable to load certificate services.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
    getDistricts()
      .then((res) => setDistricts(res.items || []))
      .catch(() => setDistricts([]));
  }, [loadCatalog]);

  useEffect(() => {
    if (ctx.district?.districtId && ctx.mandal?.mandalId && ctx.panchayat?.panchayatId) {
      setReqForm((prev) => ({
        ...prev,
        districtId: ctx.district.districtId,
        mandalId: ctx.mandal.mandalId,
        panchayatId: ctx.panchayat.panchayatId,
      }));
    }
  }, [ctx.district?.districtId, ctx.mandal?.mandalId, ctx.panchayat?.panchayatId]);

  useEffect(() => {
    if (!reqForm.districtId) {
      setMandals([]);
      return;
    }
    getMandalsByDistrict(reqForm.districtId)
      .then((res) => setMandals(res.items || []))
      .catch(() => setMandals([]));
  }, [reqForm.districtId]);

  useEffect(() => {
    if (!reqForm.districtId || !reqForm.mandalId) {
      setPanchayats([]);
      return;
    }
    getPanchayatsByMandal(reqForm.districtId, reqForm.mandalId)
      .then((res) => setPanchayats(res.items || []))
      .catch(() => setPanchayats([]));
  }, [reqForm.districtId, reqForm.mandalId]);

  const handleVerifyCertificate = useCallback(async (certNo) => {
    const clean = String(certNo || '').trim();
    if (!clean) return;
    setVerifyLoading(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const data = await verifyPublicCertificateNumber(clean);
      setVerifyResult(data);
    } catch (err) {
      setVerifyError(err.message || 'Certificate verification failed.');
    } finally {
      setVerifyLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialVerifyParam) {
      setActiveTab('verify');
      handleVerifyCertificate(initialVerifyParam);
    }
  }, [initialVerifyParam, handleVerifyCertificate]);

  const categories = useMemo(() => {
    const set = new Set(['All']);
    certTypes.forEach((t) => t.category && set.add(t.category));
    return Array.from(set);
  }, [certTypes]);

  const filteredTypes = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return certTypes.filter((t) => {
      if (selectedCategory !== 'All' && t.category !== selectedCategory) return false;
      if (!q) return true;
      return `${t.name} ${t.category} ${t.description}`.toLowerCase().includes(q);
    });
  }, [certTypes, selectedCategory, searchText]);

  const handleRaiseServiceRequest = async (e) => {
    e.preventDefault();
    setSubmitError(null);
    if (!selectedTypeId) {
      setSubmitError('Please select the certificate service you want to request.');
      return;
    }
    setSubmitting(true);
    try {
      const receipt = await submitPublicServiceRequest({
        certificateTypeId: selectedTypeId,
        ...reqForm,
      });
      setServiceReceipt(receipt);
      const updatedRecent = saveRecentServiceRequest({
        referenceNumber: receipt.serviceRequestNumber,
        certificateName: receipt.certificateType?.name,
        panchayatName: receipt.panchayatDetails?.panchayatName,
      });
      setRecentRefs(updatedRecent);
      setTrackRef(receipt.serviceRequestNumber);
      setTrackMobile(reqForm.mobileNumber);
    } catch (err) {
      setSubmitError(err.message || 'Unable to raise service request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackSubmit = async (e) => {
    e?.preventDefault();
    setTrackingLoading(true);
    setTrackingError(null);
    try {
      const data = await trackCitizenApplication(trackRef, trackMobile);
      setTrackedData(data);
    } catch (err) {
      setTrackedData(null);
      setTrackingError(err.message || 'Unable to track service request.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleChangeLocation = () => {
    clearSavedLocationStorage();
    navigate('/public');
  };

  const statusMeta = trackedData
    ? CERTIFICATE_STATUS_META[trackedData.applicationStatus] || CERTIFICATE_STATUS_META.service_requested
    : null;

  const mainBody = (
    <>
      {ctx.hasRouteContext && (
        <PortalContextBanner
          district={ctx.district}
          mandal={ctx.mandal}
          panchayat={ctx.panchayat}
          portalBackUrl={ctx.portalBaseUrl}
        />
      )}

      <PageHeader
        eyebrow="Mana Ooru • Grama Sachivalayam Certificate Services"
        title="Citizen Certificate Service Requests"
        description="Raise an online service request for Gram Panchayat certificates, check required documents before visiting your Grama Sachivalayam, and track live Verifier & Secretary approval status."
      />

      <section className="py-8 sm:py-12">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-2xs">
            {[
              { id: 'services', label: 'Available Services', icon: Award },
              { id: 'request', label: 'Raise Service Request', icon: FilePlus2 },
              { id: 'track', label: 'Track Request Status', icon: Search },
              { id: 'verify', label: 'Verify Certificate QR', icon: QrCode },
            ].map((tab) => {
              const IconComp = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
                    isActive
                      ? 'bg-[#166534] text-white shadow-sm'
                      : 'text-[#475569] hover:bg-emerald-50 hover:text-[#166534]'
                  }`}
                >
                  <IconComp className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Workflow Info Banner */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-[#14532D]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <span>
              <strong>Citizen Service Process:</strong> 1. Citizen raises Service Request online &rarr; 2. Computer Operator / Verifier enters official application under <em>Issue Certificates</em> at Grama Sachivalayam &rarr; 3. Level-1 Verifier checks &amp; forwards &rarr; 4. Panchayat Secretary approves &amp; issues certificate for collection.
            </span>
          </div>

          {/* ================= TAB 1: AVAILABLE SERVICES ================= */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-[#166534] text-white'
                          : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#166534]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search certificate services..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {catalogLoading ? (
                <Loading label="Loading available certificate services..." />
              ) : catalogError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
                  {catalogError}
                </div>
              ) : filteredTypes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#64748B]">
                  No active certificate services matched your filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {filteredTypes.map((cert) => (
                    <article
                      key={cert.typeId}
                      className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs transition-all hover:border-[#166534]/40 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                            {cert.category}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B]">
                            <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                            ~{cert.processingDays || 7} Days
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-extrabold text-[#1E293B]">{cert.name}</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                          {cert.description}
                        </p>

                        {cert.eligibility?.length > 0 && (
                          <div className="mt-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                              Eligibility
                            </p>
                            <ul className="mt-1 space-y-1 text-xs text-[#475569]">
                              {cert.eligibility.map((e, idx) => (
                                <li key={idx} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" />
                                  <span>{e}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {cert.requiredDocuments?.length > 0 && (
                          <div className="mt-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                              Documents to Bring to Sachivalayam
                            </p>
                            <ul className="mt-1 space-y-1 text-xs text-[#475569]">
                              {cert.requiredDocuments.map((d, idx) => (
                                <li key={idx} className="flex items-start gap-1.5">
                                  <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B4EA2]" />
                                  <span>{d}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                        <Button
                          variant="primary"
                          size="sm"
                          className="w-full"
                          rightIcon={ArrowRight}
                          onClick={() => {
                            setSelectedTypeId(cert.typeId);
                            setServiceReceipt(null);
                            setActiveTab('request');
                          }}
                        >
                          Raise Service Request
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 2: RAISE CITIZEN SERVICE REQUEST ================= */}
          {activeTab === 'request' && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:p-8">
              {serviceReceipt ? (
                <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#166534]">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#1E293B]">
                    Service Request Raised Successfully
                  </h2>
                  <p className="text-sm text-[#475569]">
                    Your request has been sent to{' '}
                    <strong>{serviceReceipt.panchayatDetails?.panchayatName} Grama Sachivalayam</strong>.
                    Please visit the office with your original supporting documents so the{' '}
                    <strong>Computer Operator / Verifier</strong> can enter your official certificate application.
                  </p>

                  <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-left text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
                      <span className="font-semibold text-[#166534]">Service Request Number</span>
                      <span className="font-mono text-base font-extrabold text-[#0F172A]">
                        {serviceReceipt.serviceRequestNumber}
                      </span>
                    </div>
                    <p>
                      <strong>Requested Service:</strong> {serviceReceipt.certificateType?.name}
                    </p>
                    <p>
                      <strong>Panchayat:</strong> {serviceReceipt.panchayatDetails?.panchayatName},{' '}
                      {serviceReceipt.panchayatDetails?.mandalName},{' '}
                      {serviceReceipt.panchayatDetails?.districtName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Button
                      variant="primary"
                      leftIcon={Search}
                      onClick={() => {
                        setActiveTab('track');
                        setServiceReceipt(null);
                        setTimeout(() => handleTrackSubmit(), 50);
                      }}
                    >
                      Track Request Status
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setServiceReceipt(null);
                        setActiveTab('services');
                      }}
                    >
                      Back to Services
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRaiseServiceRequest} className="space-y-6">
                  <div className="border-b border-[#E2E8F0] pb-4">
                    <h2 className="text-xl font-extrabold text-[#1E293B]">
                      Raise a Citizen Certificate Service Request
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Submit your contact &amp; service request to your Grama Sachivalayam. Full application data entry &amp; document scanning is completed by the Computer Operator / Verifier in the Employee Portal.
                    </p>
                  </div>

                  {submitError && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-[#334155]">
                        Requested Certificate Service *
                      </label>
                      <select
                        required
                        value={selectedTypeId}
                        onChange={(e) => setSelectedTypeId(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
                      >
                        <option value="">-- Select Requested Certificate Service --</option>
                        {certTypes.map((c) => (
                          <option key={c.typeId} value={c.typeId}>
                            {c.name} ({c.category})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#334155]">
                        Citizen Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={reqForm.fullName}
                        onChange={(e) => setReqForm((s) => ({ ...s, fullName: e.target.value }))}
                        placeholder="Enter your full name"
                        className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#334155]">
                        Mobile Number (10 digits) *
                      </label>
                      <input
                        type="tel"
                        required
                        pattern="[6-9][0-9]{9}"
                        value={reqForm.mobileNumber}
                        onChange={(e) => setReqForm((s) => ({ ...s, mobileNumber: e.target.value }))}
                        placeholder="Used to track your request"
                        className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#334155]">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        value={reqForm.email}
                        onChange={(e) => setReqForm((s) => ({ ...s, email: e.target.value }))}
                        placeholder="citizen@example.com"
                        className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#334155]">
                        Ward / Habitation
                      </label>
                      <input
                        type="text"
                        value={reqForm.ward}
                        onChange={(e) => setReqForm((s) => ({ ...s, ward: e.target.value }))}
                        placeholder="e.g. Ward 3"
                        className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-[#334155]">
                        Residential Address &amp; Purpose of Certificate Request
                      </label>
                      <textarea
                        rows={2}
                        value={reqForm.address}
                        onChange={(e) => setReqForm((s) => ({ ...s, address: e.target.value }))}
                        placeholder="Door No, Street, Village & Purpose"
                        className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Panchayat Selection */}
                  <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                      Andhra Pradesh Gram Panchayat Jurisdiction
                    </p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-bold text-[#334155]">District *</label>
                        <select
                          required
                          value={reqForm.districtId}
                          onChange={(e) =>
                            setReqForm((s) => ({
                              ...s,
                              districtId: e.target.value,
                              mandalId: '',
                              panchayatId: '',
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium"
                        >
                          <option value="">-- Select District --</option>
                          {districts.map((d) => (
                            <option key={d.districtId} value={d.districtId}>
                              {d.districtName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#334155]">Mandal *</label>
                        <select
                          required
                          disabled={!reqForm.districtId}
                          value={reqForm.mandalId}
                          onChange={(e) =>
                            setReqForm((s) => ({
                              ...s,
                              mandalId: e.target.value,
                              panchayatId: '',
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium disabled:bg-slate-100"
                        >
                          <option value="">-- Select Mandal --</option>
                          {mandals.map((m) => (
                            <option key={m.mandalId} value={m.mandalId}>
                              {m.mandalName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#334155]">
                          Gram Panchayat *
                        </label>
                        <select
                          required
                          disabled={!reqForm.mandalId}
                          value={reqForm.panchayatId}
                          onChange={(e) =>
                            setReqForm((s) => ({ ...s, panchayatId: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium disabled:bg-slate-100"
                        >
                          <option value="">-- Select Panchayat --</option>
                          {panchayats.map((p) => (
                            <option key={p.panchayatId} value={p.panchayatId}>
                              {p.panchayatName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="submit" variant="primary" size="lg" leftIcon={Send} disabled={submitting}>
                      {submitting ? 'Submitting Service Request...' : 'Raise Service Request'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ================= TAB 3: TRACK REQUEST STATUS ================= */}
          {activeTab === 'track' && (
            <div className="space-y-6">
              <form
                onSubmit={handleTrackSubmit}
                className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs"
              >
                <h2 className="text-lg font-extrabold text-[#1E293B]">
                  Track Citizen Service Request &amp; Certificate Progress
                </h2>
                <p className="text-xs text-[#64748B]">
                  Enter your Service Request Number (<code>AP-SR-...</code>) or Application Reference Number (<code>AP-CERT-...</code>) and Registered Mobile Number.
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Service Request / Ref Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={trackRef}
                      onChange={(e) => setTrackRef(e.target.value)}
                      placeholder="AP-SR-2026-XXXXXX"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 font-mono text-sm uppercase focus:border-[#166534] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Registered Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={trackMobile}
                      onChange={(e) => setTrackMobile(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      leftIcon={Search}
                      disabled={trackingLoading}
                    >
                      {trackingLoading ? 'Checking...' : 'Track Status'}
                    </Button>
                  </div>
                </div>

                {recentRefs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] text-[#64748B]">
                    <span>Recent on this device:</span>
                    {recentRefs.map((r) => (
                      <button
                        key={r.referenceNumber}
                        type="button"
                        onClick={() => setTrackRef(r.referenceNumber)}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono font-bold text-[#166534] hover:bg-emerald-50 cursor-pointer"
                      >
                        {r.referenceNumber}
                      </button>
                    ))}
                  </div>
                )}
              </form>

              {trackingError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{trackingError}</span>
                </div>
              )}

              {trackedData && statusMeta && (
                <div className="space-y-6 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#64748B]">
                        {trackedData.serviceRequestNumber
                          ? `Service Request: ${trackedData.serviceRequestNumber}`
                          : ''}
                        {trackedData.referenceNumber &&
                        trackedData.referenceNumber !== trackedData.serviceRequestNumber
                          ? ` • Application Ref: ${trackedData.referenceNumber}`
                          : ''}
                      </p>
                      <h3 className="mt-1 text-xl font-extrabold text-[#1E293B]">
                        {trackedData.certificateType?.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#475569]">
                        Citizen: <strong>{trackedData.applicantDetails?.fullName}</strong> &bull;{' '}
                        {trackedData.panchayatDetails?.panchayatName},{' '}
                        {trackedData.panchayatDetails?.mandalName},{' '}
                        {trackedData.panchayatDetails?.districtName}
                      </p>
                    </div>

                    <span
                      className={`rounded-full border px-3.5 py-1 text-xs font-extrabold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  {/* Step Progress */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {SERVICE_WORKFLOW_STEPS.map((stepLabel, idx) => {
                      const stepNum = idx + 1;
                      const reached =
                        trackedData.applicationStatus === 'rejected'
                          ? stepNum <= 4
                          : statusMeta.stepIndex >= stepNum;
                      const isRejectedStep =
                        trackedData.applicationStatus === 'rejected' && stepNum === 4;
                      return (
                        <div
                          key={stepLabel}
                          className={`rounded-xl border p-3 text-center text-xs font-bold ${
                            isRejectedStep
                              ? 'border-red-300 bg-red-50 text-red-700'
                              : reached
                              ? 'border-emerald-300 bg-emerald-50 text-[#166534]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]'
                          }`}
                        >
                          <div className="text-[10px] uppercase opacity-75">Step {stepNum}</div>
                          <div className="mt-0.5">{isRejectedStep ? 'Rejected' : stepLabel}</div>
                        </div>
                      );
                    })}
                  </div>

                  {trackedData.applicationStatus === 'service_requested' && (
                    <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-950">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
                      <div>
                        <p className="font-bold">Next Step: Visit Grama Sachivalayam with Original Proofs</p>
                        <p className="mt-0.5">
                          Your request has been logged for {trackedData.panchayatDetails?.panchayatName}. The Computer Operator or Verifier will enter your official Certificate Application Form and forward it to Verifier &rarr; Panchayat Secretary.
                        </p>
                      </div>
                    </div>
                  )}

                  {trackedData.applicationStatus === 'certificate_issued' &&
                    trackedData.certificateDetails && (
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-5">
                        <div>
                          <p className="text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                            Certificate Approved &amp; Issued
                          </p>
                          <p className="mt-1 text-sm font-bold text-[#0F172A]">
                            Certificate No: {trackedData.certificateDetails.certificateNumber}
                          </p>
                          <p className="mt-0.5 text-xs text-[#334155]">
                            Available for download / printed collection through your Grama Sachivalayam{' '}
                            <strong>Computer Operator, Verifier, or Panchayat Secretary</strong>.
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2.5 text-xs font-bold text-white">
                          <Building2 className="h-4 w-4" />
                          <span>Ready at Sachivalayam</span>
                        </span>
                      </div>
                    )}

                  {/* Verifier & Secretary Summary */}
                  {!trackedData.isServiceRequestOnly && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
                        <p className="font-bold text-[#334155]">Level-1 Verifier Status</p>
                        {trackedData.verificationSummary ? (
                          <div className="mt-1.5 space-y-1 text-[#475569]">
                            <p>
                              Officer: <strong>{trackedData.verificationSummary.verifierName}</strong> (ID:{' '}
                              {trackedData.verificationSummary.verifierEmployeeId || '—'})
                            </p>
                            <p>Remarks: {trackedData.verificationSummary.remarks || '—'}</p>
                          </div>
                        ) : (
                          <p className="mt-1 text-[#64748B]">Awaiting Verifier Level-1 check.</p>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
                        <p className="font-bold text-[#334155]">Panchayat Secretary Decision</p>
                        {trackedData.approvalSummary ? (
                          <div className="mt-1.5 space-y-1 text-[#475569]">
                            <p>
                              Decision:{' '}
                              <strong className="uppercase">{trackedData.approvalSummary.decision}</strong> by{' '}
                              {trackedData.approvalSummary.secretaryName} (ID:{' '}
                              {trackedData.approvalSummary.secretaryEmployeeId || '—'})
                            </p>
                            <p>Remarks: {trackedData.approvalSummary.remarks || '—'}</p>
                          </div>
                        ) : (
                          <p className="mt-1 text-[#64748B]">Pending Panchayat Secretary review.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Notifications & Audit History */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#334155]">
                        <Bell className="h-3.5 w-3.5 text-[#D97706]" />
                        Updates &amp; Notifications
                      </h4>
                      <ul className="mt-2 space-y-2">
                        {(trackedData.notifications || []).map((n) => (
                          <li
                            key={n.notifId}
                            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                          >
                            <p className="font-bold text-[#1E293B]">{n.title}</p>
                            <p className="mt-0.5 text-[#475569]">{n.message}</p>
                            <p className="mt-1 text-[10px] text-[#94A3B8]">
                              {new Date(n.timestamp).toLocaleString('en-IN')}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#334155]">
                        <History className="h-3.5 w-3.5 text-[#166534]" />
                        Processing Timeline
                      </h4>
                      {!trackedData.history?.length ? (
                        <p className="mt-2 text-xs text-[#64748B]">
                          Official application history will appear once Computer Operator / Verifier enters the form.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {trackedData.history.map((h) => (
                            <li
                              key={h.historyId}
                              className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#166534]">{h.action}</span>
                                <span className="text-[10px] text-[#94A3B8]">
                                  {new Date(h.timestamp).toLocaleString('en-IN')}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[#475569]">{h.remarks}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 4: VERIFY CERTIFICATE QR ================= */}
          {activeTab === 'verify' && (
            <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
              <div>
                <h2 className="text-lg font-extrabold text-[#1E293B]">
                  Public Certificate Authenticity Verification
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Verify a Certificate Number printed on an issued Mana Ooru PDF or scanned via QR code.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={verifyNumber}
                  onChange={(e) => setVerifyNumber(e.target.value)}
                  placeholder="Enter Certificate No. (e.g. AP-PR-GP-2026-XXXXXX)"
                  className="flex-1 rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 font-mono text-sm uppercase focus:border-[#166534] focus:outline-none"
                />
                <Button
                  type="button"
                  variant="primary"
                  leftIcon={FileCheck2}
                  disabled={verifyLoading}
                  onClick={() => {
                    setSearchParams({ verify: verifyNumber }, { replace: true });
                    handleVerifyCertificate(verifyNumber);
                  }}
                >
                  {verifyLoading ? 'Verifying...' : 'Verify'}
                </Button>
              </div>

              {verifyError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                  {verifyError}
                </div>
              )}

              {verifyResult && (
                <div className="space-y-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-xs">
                  <p className="font-extrabold uppercase tracking-wider text-[#166534]">
                    Valid Issued Certificate Record
                  </p>
                  <p>
                    <strong>Certificate Number:</strong>{' '}
                    <span className="font-mono">{verifyResult.certificateNumber}</span>
                  </p>
                  <p>
                    <strong>Certificate Category:</strong> {verifyResult.certificateName}
                  </p>
                  <p>
                    <strong>Issued To:</strong> {verifyResult.applicantName}
                  </p>
                  <p>
                    <strong>Gram Panchayat:</strong> {verifyResult.panchayatName},{' '}
                    {verifyResult.mandalName}, {verifyResult.districtName}
                  </p>
                  <p>
                    <strong>Issued Date:</strong>{' '}
                    {new Date(verifyResult.issuedAt).toLocaleString('en-IN')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );

  if (!ctx.hasRouteContext || ctx.insidePortalLayout) {
    return mainBody;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <PanchayatHeader
        district={ctx.district}
        mandal={ctx.mandal}
        panchayat={ctx.panchayat}
        portalBaseUrl={ctx.portalBaseUrl}
        onChangeLocation={handleChangeLocation}
      />
      <main className="flex-1">{mainBody}</main>
      <PublicFooter />
    </div>
  );
}

export default CertificatePortalPage;
