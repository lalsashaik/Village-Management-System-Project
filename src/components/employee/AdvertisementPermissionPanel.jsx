import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  Flag,
  IndianRupee,
  MapPin,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import {
  AD_STATUS_META,
  fetchEmployeeAdvertisementList,
  openAuthenticatedAdPdf,
  saveAdvertisementRemovalStatus,
  submitAdvertisementSecretaryDecision,
  submitAdvertisementVerifierDecision,
  submitEmployeeAdvertisementApplication,
  translateAdTextsToTelugu,
} from '../../services/advertisementApiService';
import {
  AdvertisementFormFields,
  INITIAL_AD_DIRTY_TE,
  INITIAL_AD_FORM,
  useAdBilingualTranslation,
} from '../services/AdvertisementFormFields';

const AD_TYPE_LABELS = {
  commercial: 'Commercial Advertisement',
  personal: 'Personal / Greetings',
  social_service: 'Social Service (Free)',
};

const MATERIAL_LABELS = {
  cloth: 'Cloth Banner',
  biodegradable: 'Bio-Degradable Material',
  other: 'Other Material',
};

const REMOVAL_LABELS = {
  active: 'Active / Displayed',
  removed_on_time: 'Removed on Time',
  removed_late: 'Removed Late',
  removed_by_panchayat: 'Removed by Panchayat',
};

export function AdvertisementPermissionPanel({
  employee,
  initialSubView = 'register',
  initialStatusFilter = 'All',
}) {
  const roleKey = employee?.role;
  const isVerifier = roleKey === 'verifier';
  const isSecretary = roleKey === 'secretary';
  const canEnterOfficeForm = ['computer_operator', 'verifier', 'secretary', 'super_admin'].includes(
    roleKey
  );

  const [subView, setSubView] = useState(initialSubView);
  const [data, setData] = useState({ counts: {}, items: [] });
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    status: initialStatusFilter,
    month: '',
  });

  // Panchayat Office Entry Form
  const [officeForm, setOfficeForm] = useState(INITIAL_AD_FORM);
  const [officeDirtyTe, setOfficeDirtyTe] = useState(INITIAL_AD_DIRTY_TE);
  const [submittingOffice, setSubmittingOffice] = useState(false);

  useAdBilingualTranslation(officeForm, setOfficeForm, officeDirtyTe);

  // Full-Body Application Review & Action State
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [verifyLocationDirtyTe, setVerifyLocationDirtyTe] = useState(false);
  const [verifyForm, setVerifyForm] = useState({
    feeAmount: '',
    paymentMode: '',
    locationVerified: false,
    locationStatus: '',
    approvedLocation: '',
    approvedLocationTe: '',
  });

  const [secLocationDirtyTe, setSecLocationDirtyTe] = useState(false);
  const [secRejectMode, setSecRejectMode] = useState(false);
  const [secForm, setSecForm] = useState({
    approvedLocation: '',
    approvedLocationTe: '',
    remarks: '',
  });

  const [removalModal, setRemovalModal] = useState(null);
  const [removalForm, setRemovalForm] = useState({
    removalStatus: '',
    removedDate: new Date().toISOString().slice(0, 10),
    fineAmount: '0',
    fineReceiptNumber: '',
    remarks: '',
  });

  const [busyAction, setBusyAction] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchEmployeeAdvertisementList(filters);
      setData(res);
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Unable to load advertisement permissions.' });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleOfficeSubmit = async (e) => {
    e.preventDefault();
    setSubmittingOffice(true);
    setAlert(null);
    try {
      const created = await submitEmployeeAdvertisementApplication(officeForm);
      setAlert({
        type: 'success',
        text: `Application ${created.referenceNumber} submitted from Panchayat Office and queued for Verifier fee collection.`,
      });
      setOfficeForm(INITIAL_AD_FORM);
      setOfficeDirtyTe(INITIAL_AD_DIRTY_TE);
      setSubView('register');
      await loadList();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSubmittingOffice(false);
    }
  };

  const openFullApplication = (item) => {
    const isFree = item.bannerDetails?.adType === 'social_service';
    setSelectedRecord(item);
    setSubView('register');
    setVerifyLocationDirtyTe(false);
    setSecLocationDirtyTe(false);
    setSecRejectMode(false);
    setVerifyForm({
      feeAmount: isFree ? '0' : '',
      paymentMode: isFree ? 'Exempt (Social Service Free)' : 'Cash',
      locationVerified: false,
      locationStatus: '',
      approvedLocation: '',
      approvedLocationTe: '',
    });
    setSecForm({
      approvedLocation: item.bannerDetails?.approvedLocation || item.bannerDetails?.proposedLocation || '',
      approvedLocationTe:
        item.bannerDetails?.approvedLocationTe || item.bannerDetails?.proposedLocationTe || '',
      remarks: '',
    });
  };

  useEffect(() => {
    if (
      !selectedRecord ||
      selectedRecord.applicationStatus !== 'pending_verifier' ||
      verifyForm.locationStatus !== 'need_change' ||
      verifyLocationDirtyTe
    ) {
      return undefined;
    }
    const text = String(verifyForm.approvedLocation || '').trim();
    if (text.length < 2) return undefined;
    const timer = window.setTimeout(async () => {
      const map = await translateAdTextsToTelugu([text], { [text]: 'location' });
      if (map[text]) {
        setVerifyForm((prev) => ({ ...prev, approvedLocationTe: map[text] }));
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [selectedRecord, verifyForm.locationStatus, verifyForm.approvedLocation, verifyLocationDirtyTe]);

  useEffect(() => {
    if (!selectedRecord || selectedRecord.applicationStatus !== 'verified_pending_secretary' || secLocationDirtyTe) {
      return undefined;
    }
    const text = String(secForm.approvedLocation || '').trim();
    if (text.length < 2) return undefined;
    const timer = window.setTimeout(async () => {
      const map = await translateAdTextsToTelugu([text], { [text]: 'location' });
      if (map[text]) {
        setSecForm((prev) => ({ ...prev, approvedLocationTe: map[text] }));
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [selectedRecord, secForm.approvedLocation, secLocationDirtyTe]);

  const handleVerifierSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setBusyAction(true);
    setAlert(null);
    try {
      const res = await submitAdvertisementVerifierDecision(selectedRecord.applicationId, verifyForm);
      setAlert({
        type: 'success',
        text: `Fee recorded (${res.application?.feeDetails?.receiptNumber || 'Verified'}) and application ${selectedRecord.referenceNumber} forwarded to Panchayat Secretary.`,
      });
      setSelectedRecord(res.application || null);
      await loadList();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSecretaryAction = async (action) => {
    if (!selectedRecord) return;
    setBusyAction(true);
    setAlert(null);
    try {
      const res = await submitAdvertisementSecretaryDecision(selectedRecord.applicationId, {
        action,
        approvedLocation: secForm.approvedLocation,
        approvedLocationTe: secForm.approvedLocationTe,
        remarks: secForm.remarks,
      });
      setAlert({
        type: 'success',
        text:
          action === 'issue_permission'
            ? `Permission Slip ${res.application?.permissionNumber} issued for ${selectedRecord.referenceNumber}.`
            : `Application ${selectedRecord.referenceNumber} rejected.`,
      });
      setSelectedRecord(res.application || null);
      await loadList();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemovalSubmit = async (e) => {
    e.preventDefault();
    if (!removalModal) return;
    setBusyAction(true);
    setAlert(null);
    try {
      await saveAdvertisementRemovalStatus(removalModal.applicationId, removalForm);
      setAlert({
        type: 'success',
        text: `Removal / fine register updated for ${removalModal.permissionNumber || removalModal.referenceNumber}.`,
      });
      setRemovalModal(null);
      await loadList();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownloadRegisterPdf = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.status && filters.status !== 'All') params.set('status', filters.status);
      if (filters.month) params.set('month', filters.month);
      if (filters.search) params.set('search', filters.search);
      await openAuthenticatedAdPdf(
        `/advertisements/employee/register-pdf?${params.toString()}`,
        `Banner_Permission_Register_${filters.month || 'All'}.pdf`,
        { kind: 'register', items: data.items || [], employee }
      );
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    }
  };

  const handleDownloadRegisterExcel = () => {
    const items = data.items || [];
    const firstP = items[0]?.panchayatDetails || {};
    const pName = firstP.panchayatNameTe || firstP.panchayatName || employee?.panchayatId || employee?.villageId || 'Gram Panchayat';
    const mName = firstP.mandalNameTe || firstP.mandalName || employee?.mandalId || '';
    const dName = firstP.districtNameTe || firstP.districtName || employee?.districtId || '';
    const esc = (v) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const headers = [
      'S.No (క్ర.సం.)',
      'App Date (తేదీ)',
      'Ref / GP Permission No. (అనుమతి సంఖ్య)',
      'Applicant / Organization Name',
      'Applicant Name (తెలుగు)',
      'Phone Number',
      'Ad Type',
      'Banner Material',
      'Size (W x H ft) & Count',
      'Total Sq.Ft',
      'Approved Location (Center)',
      'Valid From',
      'Valid To',
      'Fee Paid (Rs.)',
      'Receipt ID',
      'Removal Date & Status',
      'Fine Amount (Rs.)',
      'Status',
    ];

    const rowsHtml = items
      .map((item, idx) => {
        const appInfo = item.applicantDetails || {};
        const banner = item.bannerDetails || {};
        const fee = item.feeDetails || {};
        const rem = item.removalDetails || {};
        const cells = [
          idx + 1,
          item.timestamps?.createdAt ? new Date(item.timestamps.createdAt).toLocaleDateString('en-IN') : '',
          item.permissionNumber || item.referenceNumber || '',
          appInfo.applicantName || '',
          appInfo.applicantNameTe || '',
          appInfo.mobileNumber || '',
          AD_TYPE_LABELS[banner.adType] || banner.adType || '',
          MATERIAL_LABELS[banner.bannerMaterial] || banner.bannerMaterial || '',
          `${banner.widthFt || 0} x ${banner.heightFt || 0} (${banner.bannerCount || 1})`,
          banner.totalAreaSqFt || 0,
          banner.approvedLocationTe || banner.approvedLocation || banner.proposedLocation || '',
          banner.fromDate || '',
          banner.toDate || '',
          Number(fee.feeAmount || 0).toFixed(2),
          fee.receiptNumber || '',
          `${rem.removedDate || '-'} (${REMOVAL_LABELS[rem.removalStatus] || rem.removalStatus || 'Active'})`,
          Number(rem.fineAmount || 0).toFixed(2),
          AD_STATUS_META[item.applicationStatus]?.shortLabel || item.applicationStatus || '',
        ];
        return `<tr>${cells
          .map((c) => `<td style="border:1px solid #94A3B8;padding:4px 6px;">${esc(c)}</td>`)
          .join('')}</tr>`;
      })
      .join('');

    const htmlTable = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"/></head><body><table>
      <tr><th colspan="${headers.length}" style="font-size:15px;background:#166534;color:#fff;text-align:center;">గ్రామ పంచాయతీ కార్యాలయం, ${esc(pName)} (${esc(mName)}, ${esc(dName)}) — Public Advertisements / Banners Permission &amp; Fee Collection Register</th></tr>
      <tr><td colspan="${headers.length}"><b>Filter Month:</b> ${esc(filters.month || 'All Months')} | <b>Permissions Issued:</b> ${counts.permission_issued || 0} | <b>Total Fee Collected:</b> Rs. ${Number(counts.totalFeeCollected || 0).toFixed(2)} | <b>Total Fine:</b> Rs. ${Number(counts.totalFineCollected || 0).toFixed(2)} | <b>Total Deposit:</b> Rs. ${Number(counts.totalDeposit || 0).toFixed(2)}</td></tr>
      <tr>${headers.map((h) => `<th style="background:#F1F5F9;border:1px solid #475569;padding:5px;">${esc(h)}</th>`).join('')}</tr>
      ${rowsHtml}
    </table></body></html>`;

    const blob = new Blob([htmlTable], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Banner_Permission_Register_${filters.month || 'All'}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const counts = data.counts || {};

  return (
    <section className="space-y-5">
      {/* Header & Summary Strip */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <Flag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#1E293B]">
                Advertisement / Banner Display Permission &amp; Fee Register
              </h2>
              <p className="text-xs text-[#64748B]">
                Citizen &amp; Panchayat submissions &rarr; Verifier collects tax fee &amp; verifies &rarr; Panchayat Secretary issues GP Permission Slip.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={subView === 'register' ? 'primary' : 'secondary'}
              leftIcon={ClipboardCheck}
              onClick={() => {
                setSelectedRecord(null);
                setSubView('register');
              }}
            >
              Register &amp; Queue ({counts.all || 0})
            </Button>
            {canEnterOfficeForm && (
              <Button
                size="sm"
                variant={subView === 'office_apply' ? 'primary' : 'secondary'}
                leftIcon={FilePlus2}
                onClick={() => setSubView('office_apply')}
              >
                New Panchayat Entry
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              leftIcon={Download}
              onClick={handleDownloadRegisterPdf}
            >
              Export Register PDF
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={FileSpreadsheet}
              onClick={handleDownloadRegisterExcel}
            >
              Export Register Excel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={RefreshCw}
              onClick={loadList}
              disabled={loading}
            >
              Refresh
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Pending Verifier / Fee', val: counts.pending_verifier || 0, cls: 'bg-indigo-50 text-indigo-800' },
            { label: 'Pending Secretary', val: counts.verified_pending_secretary || 0, cls: 'bg-amber-50 text-amber-900' },
            { label: 'Permission Issued', val: counts.permission_issued || 0, cls: 'bg-emerald-50 text-[#166534]' },
            { label: 'Fee Collected', val: `Rs. ${Number(counts.totalFeeCollected || 0).toFixed(0)}`, cls: 'bg-slate-50 text-slate-800' },
            { label: 'Fine Collected', val: `Rs. ${Number(counts.totalFineCollected || 0).toFixed(0)}`, cls: 'bg-rose-50 text-rose-800' },
            { label: 'Total Deposit', val: `Rs. ${Number(counts.totalDeposit || 0).toFixed(0)}`, cls: 'bg-teal-50 text-teal-900' },
          ].map((stat) => (
            <div key={stat.label} className={`rounded-xl border border-[#E2E8F0] px-3 py-2.5 ${stat.cls}`}>
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">{stat.label}</p>
              <p className="mt-1 text-lg font-black">{stat.val}</p>
            </div>
          ))}
        </div>
      </div>

      {alert && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            alert.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {alert.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{alert.text}</span>
        </div>
      )}

      {/* VIEW 1: PANCHAYAT OFFICE DIRECT SUBMISSION FORM */}
      {subView === 'office_apply' && (
        <form
          onSubmit={handleOfficeSubmit}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5 text-xs"
        >
          <div className="border-b border-[#E2E8F0] pb-3.5">
            <h3 className="text-base font-extrabold text-[#1E293B]">
              Gram Panchayat Walk-In Application Entry — Banner / Advertisement Permission
            </h3>
            <p className="font-telugu text-xs font-bold text-[#166534] mt-0.5">
              గ్రామ పంచాయతీ కార్యాలయ దరఖాస్తు నమోదు ఫారం (ఇంగ్లీష్ &amp; తెలుగు)
            </p>
            <p className="text-[#64748B] mt-1">
              Submitted application routes directly to Level-1 Verifier for cash fee collection &amp; site verification, then to Panchayat Secretary.
            </p>
          </div>

          <AdvertisementFormFields
            form={officeForm}
            setForm={setOfficeForm}
            dirtyTe={officeDirtyTe}
            setDirtyTe={setOfficeDirtyTe}
          />

          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setSubView('register')}>
              Cancel / <span className="font-telugu">రద్దు</span>
            </Button>
            <Button type="submit" variant="primary" leftIcon={Send} disabled={submittingOffice}>
              {submittingOffice
                ? 'Submitting... / సమర్పిస్తోంది...'
                : 'Submit & Send to Verifier / వెరిఫైయర్‌కు పంపండి'}
            </Button>
          </div>
        </form>
      )}

      {/* VIEW 2A: FULL-BODY FILLED APPLICATION & ACTION WORKSPACE */}
      {subView === 'register' && selectedRecord && (
        <div className="space-y-5">
          {(() => {
            const rec = selectedRecord;
            const st = AD_STATUS_META[rec.applicationStatus] || AD_STATUS_META.pending_verifier;
            const appInfo = rec.applicantDetails || {};
            const p = rec.panchayatDetails || {};
            const banner = rec.bannerDetails || {};
            const fee = rec.feeDetails || {};
            const ver = rec.verificationDetails || {};
            const sec = rec.approvalDetails || {};
            const rem = rec.removalDetails || {};

            return (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-6">
                {/* Top Navigation & Title Strip */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setSelectedRecord(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534] hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to Register &amp; Queue
                    </button>
                    <h3 className="text-lg font-extrabold text-[#1E293B]">
                      Full Application Review &mdash; {rec.permissionNumber || rec.referenceNumber}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Ref No: <span className="font-mono font-bold text-[#334155]">{rec.referenceNumber}</span>
                      {rec.permissionNumber ? (
                        <>
                          {' '}
                          &bull; GP Permission No:{' '}
                          <span className="font-mono font-bold text-[#166534]">{rec.permissionNumber}</span>
                        </>
                      ) : null}{' '}
                      &bull; Source:{' '}
                      <strong>{rec.sourceChannel === 'panchayat_office' ? 'Gram Panchayat Office' : 'Mana Ooru Public Portal'}</strong>{' '}
                      &bull; Submitted:{' '}
                      <strong>{rec.timestamps?.createdAt ? new Date(rec.timestamps.createdAt).toLocaleString('en-IN') : '—'}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-block rounded-full border px-3 py-1 text-xs font-extrabold ${st.badgeClass}`}>
                      {st.shortLabel}
                    </span>

                    {fee.receiptNumber && (
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={IndianRupee}
                        onClick={() =>
                          openAuthenticatedAdPdf(
                            `/advertisements/employee/${encodeURIComponent(rec.applicationId)}/cash-receipt`,
                            `Cash_Receipt_${fee.receiptNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`,
                            { kind: 'cash_receipt', record: rec }
                          ).catch((err) => setAlert({ type: 'error', text: err.message }))
                        }
                      >
                        Cash Receipt PDF
                      </Button>
                    )}

                    {rec.applicationStatus === 'permission_issued' && (
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={FileCheck2}
                        onClick={() =>
                          openAuthenticatedAdPdf(
                            `/advertisements/employee/${encodeURIComponent(rec.applicationId)}/permission-slip`,
                            `${(rec.permissionNumber || rec.referenceNumber).replace(/\//g, '_')}_Permission_Slip.pdf`,
                            { kind: 'permission_slip', record: rec }
                          ).catch((err) => setAlert({ type: 'error', text: err.message }))
                        }
                      >
                        Permission Letter (Telugu + QR)
                      </Button>
                    )}
                  </div>
                </div>

                {/* Section 1 & 2: Applicant Full Details (Unmasked Aadhaar) + Panchayat Jurisdiction */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                    <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                      <User className="h-4 w-4" /> 1. Applicant &amp; Identity Details
                    </h4>
                    <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold text-[#64748B]">Applicant Category / విభాగం</dt>
                        <dd className="mt-0.5 font-bold text-[#166534]">
                          {appInfo.applicantCategory === 'organization'
                            ? 'Organization / Shop / Group (సంస్థ / దుకాణం)'
                            : 'Individual Citizen (వ్యక్తిగత దరఖాస్తు)'}
                        </dd>
                      </div>
                      {appInfo.applicantCategory === 'organization' && appInfo.organizationName ? (
                        <div>
                          <dt className="font-semibold text-[#64748B]">Organization Name (En / Te)</dt>
                          <dd className="mt-0.5 font-bold text-[#1E293B]">
                            {appInfo.organizationName}
                            {appInfo.organizationDesignation ? ` (${appInfo.organizationDesignation})` : ''}
                            <div className="font-telugu text-[#14532D]">{appInfo.organizationNameTe || '—'}</div>
                          </dd>
                        </div>
                      ) : null}
                      <div>
                        <dt className="font-semibold text-[#64748B]">
                          {appInfo.applicantCategory === 'organization'
                            ? 'Representative Name (English)'
                            : 'Applicant Full Name (English)'}
                        </dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">{appInfo.applicantName || '—'}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#64748B]">దరఖాస్తుదారుని / ప్రతినిధి పేరు (తెలుగు)</dt>
                        <dd className="font-telugu mt-0.5 font-bold text-[#14532D]">{appInfo.applicantNameTe || '—'}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#64748B]">Aadhaar Number (Full 12 Digits)</dt>
                        <dd className="mt-0.5 font-mono text-sm font-extrabold text-[#0F172A]">
                          {appInfo.aadhaarNumber || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#64748B]">Phone Number &amp; Email</dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">
                          {appInfo.mobileNumber || '—'}
                          {appInfo.email ? ` | ${appInfo.email}` : ''}
                        </dd>
                      </div>
                      {appInfo.guardianName ? (
                        <div className="sm:col-span-2">
                          <dt className="font-semibold text-[#64748B]">Guardian / Parent / Spouse (En &amp; Te)</dt>
                          <dd className="mt-0.5 font-bold text-[#1E293B]">
                            {appInfo.guardianRelation ? `${appInfo.guardianRelation} ` : ''}
                            {appInfo.guardianName}
                            {appInfo.guardianNameTe ? (
                              <span className="font-telugu ml-2 text-[#14532D]">({appInfo.guardianNameTe})</span>
                            ) : null}
                          </dd>
                        </div>
                      ) : null}
                      <div className="sm:col-span-2">
                        <dt className="font-semibold text-[#64748B]">Residential Address (English)</dt>
                        <dd className="mt-0.5 font-semibold text-[#1E293B]">{appInfo.address || '—'}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="font-semibold text-[#64748B]">చిరునామా (తెలుగు)</dt>
                        <dd className="font-telugu mt-0.5 font-bold text-[#14532D]">{appInfo.addressTe || '—'}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                    <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                      <MapPin className="h-4 w-4" /> 2. Banner Specifications &amp; Jurisdiction
                    </h4>
                    <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <dt className="font-semibold text-[#64748B]">Gram Panchayat / Mandal / District</dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">
                          {p.panchayatName || '—'}, {p.mandalName || '—'}, {p.districtName || '—'}
                          <div className="font-telugu mt-0.5 text-[#14532D]">
                            {p.panchayatNameTe || p.panchayatName} | {p.mandalNameTe || p.mandalName} | {p.districtNameTe || p.districtName}
                          </div>
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#64748B]">Advertisement Type</dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">
                          {AD_TYPE_LABELS[banner.adType] || banner.adType || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#64748B]">Banner Material</dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">
                          {MATERIAL_LABELS[banner.bannerMaterial] || banner.bannerMaterial || '—'}
                          {banner.otherMaterialNote ? ` (${banner.otherMaterialNote})` : ''}
                          {banner.otherMaterialNoteTe ? (
                            <span className="font-telugu block text-[#14532D]">{banner.otherMaterialNoteTe}</span>
                          ) : null}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#64748B]">Dimensions &amp; Quantity</dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">
                          {banner.widthFt} &times; {banner.heightFt} ft &times; {banner.bannerCount || 1} banner(s) ={' '}
                          <span className="text-[#166534]">{banner.totalAreaSqFt} Sq.Ft</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#64748B]">Display Period</dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">
                          {banner.fromDate} to {banner.toDate} ({banner.totalDays} day(s))
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="font-semibold text-[#64748B]">Proposed Display Center (En / Te)</dt>
                        <dd className="mt-0.5 font-bold text-[#1E293B]">
                          {banner.proposedLocation || '—'}
                          <div className="font-telugu text-[#14532D]">{banner.proposedLocationTe || '—'}</div>
                        </dd>
                      </div>
                      {banner.purposeNote ? (
                        <div className="sm:col-span-2">
                          <dt className="font-semibold text-[#64748B]">Banner Event / Purpose (En / Te)</dt>
                          <dd className="mt-0.5 font-bold text-[#1E293B]">
                            {banner.purposeNote}
                            {banner.purposeNoteTe ? (
                              <span className="font-telugu ml-2 text-[#14532D]">({banner.purposeNoteTe})</span>
                            ) : null}
                          </dd>
                        </div>
                      ) : null}
                      <div className="sm:col-span-2">
                        <dt className="font-semibold text-[#64748B]">Citizen Eco-Compliance Undertaking</dt>
                        <dd className="mt-0.5 font-bold text-[#166534]">
                          {banner.declarationAccepted ? 'Accepted (No plastic flex, 24h self-removal undertaking)' : '—'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Section 3: Fee, Verifier & Secretary Summary */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                    <ClipboardCheck className="h-4 w-4" /> 3. Fee Receipt, Verification &amp; Permission Status
                  </h4>
                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <dt className="font-semibold text-[#64748B]">Cash Fee &amp; Mode</dt>
                      <dd className="mt-0.5 font-extrabold text-[#166534]">
                        {fee.paymentStatus === 'pending'
                          ? 'Pending Collection'
                          : fee.paymentStatus === 'exempt_free'
                          ? 'Rs. 0 (Social Service Free)'
                          : `Rs. ${fee.feeAmount}/- (${fee.paymentMode || 'Cash'})`}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#64748B]">Receipt No. &amp; Payment Date</dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">
                        {fee.receiptNumber || '—'} {fee.paymentDate ? `| ${fee.paymentDate}` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#64748B]">Level-1 Verifier Status</dt>
                      <dd className="mt-0.5 font-semibold text-[#1E293B]">
                        {ver.verifierName ? `${ver.verifierName} (ID: ${ver.verifierEmployeeId})` : 'Awaiting Verifier'}
                        {ver.remarks ? <div className="text-[#475569]">Note: {ver.remarks}</div> : null}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#64748B]">Secretary Decision &amp; Removal</dt>
                      <dd className="mt-0.5 font-semibold text-[#1E293B]">
                        {sec.secretaryName ? `${sec.secretaryName} (${sec.decision})` : 'Awaiting Secretary'}
                        {sec.remarks ? <div className="text-[#475569]">Remarks: {sec.remarks}</div> : null}
                        {rec.applicationStatus === 'permission_issued' ? (
                          <div className="text-[#166534]">
                            Banner: {REMOVAL_LABELS[rem.removalStatus] || 'Active'}
                            {Number(rem.fineAmount || 0) > 0 ? ` | Fine: Rs. ${rem.fineAmount}/-` : ''}
                          </div>
                        ) : null}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Inline Full-Width Action Form for Verifier */}
                {isVerifier && rec.applicationStatus === 'pending_verifier' && (
                  <form
                    onSubmit={handleVerifierSubmit}
                    className="rounded-2xl border border-emerald-300 bg-emerald-50/40 p-5 space-y-4 text-xs"
                  >
                    <h4 className="text-sm font-extrabold text-[#166534]">
                      Level-1 Verifier Action — Record Cash Tax Fee &amp; Site Verification
                    </h4>

                    <div className="rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs text-[#1E293B]">
                      <span className="font-bold text-[#64748B]">Proposed Center / Display Location: </span>
                      <span className="font-extrabold text-[#0F172A]">{banner.proposedLocation || '—'}</span>
                      {banner.proposedLocationTe && (
                        <span className="font-telugu ml-2 font-bold text-[#166534]">
                          ({banner.proposedLocationTe})
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <label className="block font-bold text-[#334155]">Tax / Fee Collected (Rs.) *</label>
                        <input
                          type="number"
                          min={banner.adType === 'social_service' ? '0' : '1'}
                          step="0.01"
                          required
                          readOnly={banner.adType === 'social_service'}
                          value={verifyForm.feeAmount}
                          onChange={(e) => setVerifyForm((f) => ({ ...f, feeAmount: e.target.value }))}
                          placeholder="Enter Cash Fee"
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-[#334155]">Payment Mode *</label>
                        <select
                          required
                          value={verifyForm.paymentMode}
                          onChange={(e) => setVerifyForm((f) => ({ ...f, paymentMode: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        >
                          {banner.adType === 'social_service' ? (
                            <option value="Exempt (Social Service Free)">Exempt (Social Service Free)</option>
                          ) : (
                            <option value="Cash">Cash</option>
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-[#334155]">
                          Proposed Location Suitability *
                        </label>
                        <select
                          required
                          value={verifyForm.locationStatus}
                          onChange={(e) => {
                            const status = e.target.value;
                            setVerifyLocationDirtyTe(false);
                            setVerifyForm((f) => ({
                              ...f,
                              locationStatus: status,
                              ...(status !== 'need_change'
                                ? { approvedLocation: '', approvedLocationTe: '' }
                                : {}),
                            }));
                          }}
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        >
                          <option value="">-- Select / ఎంచుకోండి --</option>
                          <option value="acceptable">Acceptable (ప్రదర్శనకు అనుకూలమే)</option>
                          <option value="need_change">Need to Change Location (స్థలం మార్చవలెను)</option>
                        </select>
                      </div>
                    </div>

                    {verifyForm.locationStatus === 'need_change' && (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                        <div>
                          <label className="block font-bold text-[#334155]">New Display Location (English) *</label>
                          <input
                            type="text"
                            required
                            value={verifyForm.approvedLocation}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVerifyLocationDirtyTe(false);
                              setVerifyForm((f) => ({
                                ...f,
                                approvedLocation: val,
                                ...(val.trim() ? {} : { approvedLocationTe: '' }),
                              }));
                            }}
                            placeholder="Enter approved alternate center / location"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                          />
                        </div>

                        <div>
                          <label className="font-telugu block font-bold text-[#166534]">
                            కొత్త ప్రదేశం (తెలుగు - Edit spelling if needed)
                          </label>
                          <input
                            type="text"
                            value={verifyForm.approvedLocationTe}
                            onChange={(e) => {
                              setVerifyLocationDirtyTe(true);
                              setVerifyForm((f) => ({ ...f, approvedLocationTe: e.target.value }));
                            }}
                            placeholder="Auto-translates to Telugu"
                            className="font-telugu mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm text-[#14532D]"
                          />
                        </div>
                      </div>
                    )}

                    <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-bold text-[#1E293B] cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={verifyForm.locationVerified}
                        onChange={(e) => setVerifyForm((f) => ({ ...f, locationVerified: e.target.checked }))}
                        className="h-4 w-4 accent-[#166534]"
                      />
                      <span>
                        Location / Site Verified (స్థలం తనిఖీ చేయబడినది మరియు ప్రదర్శన వివరాలతో సరిపోలినది) *
                      </span>
                    </label>

                    <div className="flex flex-wrap justify-end gap-2">
                      <Button type="button" variant="secondary" onClick={() => setSelectedRecord(null)}>
                        Back to Register
                      </Button>
                      <Button type="submit" variant="primary" leftIcon={CheckCircle2} disabled={busyAction}>
                        {busyAction ? 'Saving...' : 'Verify, Record Cash Fee & Forward to Secretary'}
                      </Button>
                    </div>
                  </form>
                )}

                {/* Inline Full-Width Action Form for Secretary */}
                {isSecretary && rec.applicationStatus === 'verified_pending_secretary' && (
                  <div className="rounded-2xl border border-blue-300 bg-blue-50/40 p-5 space-y-4 text-xs">
                    <h4 className="text-sm font-extrabold text-[#0B4EA2]">
                      Panchayat Secretary Action — Final Approval &amp; GP Permission Issuance
                    </h4>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block font-bold text-[#334155]">Approved Center / Display Location (English)</label>
                        <input
                          type="text"
                          value={secForm.approvedLocation}
                          onChange={(e) => {
                            setSecLocationDirtyTe(false);
                            setSecForm((f) => ({ ...f, approvedLocation: e.target.value }));
                          }}
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="font-telugu block font-bold text-[#166534]">
                          అనుమతించబడిన ప్రదేశం (తెలుగు - Edit spelling for final letter)
                        </label>
                        <input
                          type="text"
                          value={secForm.approvedLocationTe}
                          onChange={(e) => {
                            setSecLocationDirtyTe(true);
                            setSecForm((f) => ({ ...f, approvedLocationTe: e.target.value }));
                          }}
                          className="font-telugu mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm text-[#14532D]"
                        />
                      </div>

                      {secRejectMode && (
                        <div className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50/60 p-4 space-y-2">
                          <label className="block font-bold text-red-900">
                            Mandatory Rejection Reason / Remarks *
                          </label>
                          <textarea
                            rows={2}
                            required
                            value={secForm.remarks}
                            onChange={(e) => setSecForm((f) => ({ ...f, remarks: e.target.value }))}
                            placeholder="Enter clear reason for rejecting this Banner Display Permission application"
                            className="mt-1 w-full rounded-xl border border-red-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
                      <Button type="button" variant="secondary" onClick={() => setSelectedRecord(null)}>
                        Back to Register
                      </Button>
                      {!secRejectMode ? (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            leftIcon={XCircle}
                            disabled={busyAction}
                            onClick={() => setSecRejectMode(true)}
                            className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                          >
                            Reject Application
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            leftIcon={ShieldCheck}
                            disabled={busyAction}
                            onClick={() => handleSecretaryAction('issue_permission')}
                          >
                            {busyAction ? 'Issuing...' : 'Approve & Issue Permission Slip'}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              setSecRejectMode(false);
                              setSecForm((f) => ({ ...f, remarks: '' }));
                            }}
                          >
                            Cancel Reject
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            leftIcon={XCircle}
                            disabled={busyAction || !secForm.remarks.trim()}
                            onClick={() => handleSecretaryAction('reject')}
                            className="border-red-300 bg-red-600 text-white hover:bg-red-700"
                          >
                            {busyAction ? 'Rejecting...' : 'Confirm Rejection'}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {['verifier', 'secretary'].includes(roleKey) && rec.applicationStatus === 'permission_issued' && (
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setRemovalModal(rec);
                        setRemovalForm({
                          removalStatus: rem.removalStatus || 'removed_on_time',
                          removedDate: rem.removedDate || new Date().toISOString().slice(0, 10),
                          fineAmount: String(rem.fineAmount || 0),
                          fineReceiptNumber: rem.fineReceiptNumber || '',
                          remarks: rem.remarks || '',
                        });
                      }}
                    >
                      Update Post-Display Removal / Fine
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* VIEW 2: REGISTER & APPROVAL WORKFLOW TABLE */}
      {subView === 'register' && !selectedRecord && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs text-xs">
            <div className="min-w-[200px] flex-1">
              <label className="block font-bold text-[#475569]">Search Register</label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="Ref No, GP No, Applicant, Center..."
                  className="w-full rounded-xl border border-[#CBD5E1] py-2 pl-8 pr-3"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#475569]">Status Filter</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                className="mt-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
              >
                <option value="All">All Statuses</option>
                <option value="pending_verifier">Pending Verifier (Fee)</option>
                <option value="verified_pending_secretary">Pending Secretary Permission</option>
                <option value="permission_issued">Permission Issued</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#475569]">Month</label>
              <input
                type="month"
                value={filters.month}
                onChange={(e) => setFilters((f) => ({ ...f, month: e.target.value }))}
                className="mt-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
              />
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <Loading label="Loading Advertisement Display Permission Register..." />
            </div>
          ) : data.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-xs text-[#64748B]">
              No Advertisement Display Permission applications found for the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
              <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                  <tr>
                    <th className="px-3.5 py-3">Ref / GP Permission No.</th>
                    <th className="px-3.5 py-3">Applicant &amp; Phone</th>
                    <th className="px-3.5 py-3">Type &amp; Material</th>
                    <th className="px-3.5 py-3">Size &amp; Center</th>
                    <th className="px-3.5 py-3">Valid Period</th>
                    <th className="px-3.5 py-3">Fee &amp; Receipt</th>
                    <th className="px-3.5 py-3">Removal / Fine</th>
                    <th className="px-3.5 py-3">Status &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {data.items.map((item) => {
                    const st = AD_STATUS_META[item.applicationStatus] || AD_STATUS_META.pending_verifier;
                    const banner = item.bannerDetails || {};
                    const fee = item.feeDetails || {};
                    const rem = item.removalDetails || {};

                    return (
                      <tr key={item.applicationId} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-3 align-top">
                          <p className="font-mono font-extrabold text-[#166534]">
                            {item.permissionNumber || item.referenceNumber}
                          </p>
                          {item.permissionNumber && (
                            <p className="font-mono text-[10px] text-[#64748B]">Ref: {item.referenceNumber}</p>
                          )}
                          <p className="mt-0.5 text-[10px] text-[#64748B]">
                            {item.sourceChannel === 'panchayat_office' ? 'Panchayat Entry' : 'Mana Ooru Portal'}
                          </p>
                        </td>

                        <td className="px-3.5 py-3 align-top">
                          {item.applicantDetails?.applicantCategory === 'organization' &&
                          item.applicantDetails?.organizationName ? (
                            <p className="font-extrabold text-[#166534]">
                              {item.applicantDetails.organizationName}
                            </p>
                          ) : null}
                          <p className="font-bold text-[#1E293B]">{item.applicantDetails?.applicantName}</p>
                          <p className="text-[#475569]">{item.applicantDetails?.mobileNumber}</p>
                        </td>

                        <td className="px-3.5 py-3 align-top">
                          <p className="font-semibold text-[#1E293B]">
                            {AD_TYPE_LABELS[banner.adType] || banner.adType}
                          </p>
                          <p className="text-[#64748B]">
                            {MATERIAL_LABELS[banner.bannerMaterial] || banner.bannerMaterial}
                            {banner.otherMaterialNote ? ` (${banner.otherMaterialNote})` : ''}
                          </p>
                        </td>

                        <td className="px-3.5 py-3 align-top">
                          <p className="font-semibold text-[#1E293B]">
                            {banner.widthFt}&times;{banner.heightFt} ft &times; {banner.bannerCount} ({banner.totalAreaSqFt} Sq.Ft)
                          </p>
                          <p className="text-[#475569]">Center: {banner.approvedLocation || banner.proposedLocation}</p>
                        </td>

                        <td className="px-3.5 py-3 align-top whitespace-nowrap">
                          <p className="font-semibold text-[#1E293B]">
                            {banner.fromDate} &rarr; {banner.toDate}
                          </p>
                          <p className="text-[#64748B]">{banner.totalDays} day(s)</p>
                        </td>

                        <td className="px-3.5 py-3 align-top">
                          {fee.paymentStatus === 'pending' ? (
                            <span className="font-bold text-amber-700">Fee Pending</span>
                          ) : fee.paymentStatus === 'exempt_free' ? (
                            <span className="font-bold text-[#166534]">Rs. 0 (Social Free)</span>
                          ) : (
                            <>
                              <p className="font-extrabold text-[#166534]">Rs. {fee.feeAmount}/-</p>
                              <p className="text-[10px] text-[#64748B]">Rec: {fee.receiptNumber}</p>
                            </>
                          )}
                        </td>

                        <td className="px-3.5 py-3 align-top">
                          <p className="font-medium text-[#334155]">
                            {REMOVAL_LABELS[rem.removalStatus] || 'Active'}
                          </p>
                          {Number(rem.fineAmount || 0) > 0 && (
                            <p className="font-bold text-red-700">Fine: Rs. {rem.fineAmount}/-</p>
                          )}
                          {['verifier', 'secretary'].includes(roleKey) &&
                            item.applicationStatus === 'permission_issued' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRemovalModal(item);
                                  setRemovalForm({
                                    removalStatus: rem.removalStatus || 'removed_on_time',
                                    removedDate: rem.removedDate || new Date().toISOString().slice(0, 10),
                                    fineAmount: String(rem.fineAmount || 0),
                                    fineReceiptNumber: rem.fineReceiptNumber || '',
                                    remarks: rem.remarks || '',
                                  });
                                }}
                                className="mt-1 text-[10px] font-bold text-[#0B4EA2] hover:underline cursor-pointer"
                              >
                                Update Removal / Fine
                              </button>
                            )}
                        </td>

                        <td className="px-3.5 py-3 align-top space-y-2">
                          <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${st.badgeClass}`}>
                            {st.shortLabel}
                          </span>

                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => openFullApplication(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#334155] hover:bg-slate-100 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" /> Open Full Application
                            </button>

                            {isVerifier && item.applicationStatus === 'pending_verifier' && (
                              <button
                                type="button"
                                onClick={() => openFullApplication(item)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#14532D] cursor-pointer"
                              >
                                <IndianRupee className="h-3 w-3" /> Collect Fee &amp; Verify
                              </button>
                            )}

                            {isSecretary && item.applicationStatus === 'verified_pending_secretary' && (
                              <button
                                type="button"
                                onClick={() => openFullApplication(item)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0B4EA2] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#083D80] cursor-pointer"
                              >
                                <ShieldCheck className="h-3 w-3" /> Review &amp; Issue Permission
                              </button>
                            )}

                            {fee.receiptNumber && (
                              <button
                                type="button"
                                  onClick={() =>
                                  openAuthenticatedAdPdf(
                                    `/advertisements/employee/${encodeURIComponent(item.applicationId)}/cash-receipt`,
                                    `Cash_Receipt_${fee.receiptNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`,
                                    { kind: 'cash_receipt', record: item }
                                  ).catch((err) => setAlert({ type: 'error', text: err.message }))
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                              >
                                <IndianRupee className="h-3 w-3" /> Cash Receipt PDF
                              </button>
                            )}

                            {item.applicationStatus === 'permission_issued' && (
                              <button
                                type="button"
                                onClick={() =>
                                  openAuthenticatedAdPdf(
                                    `/advertisements/employee/${encodeURIComponent(item.applicationId)}/permission-slip`,
                                    `${(item.permissionNumber || item.referenceNumber).replace(/\//g, '_')}_Permission_Slip.pdf`,
                                    { kind: 'permission_slip', record: item }
                                  ).catch((err) => setAlert({ type: 'error', text: err.message }))
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#166534] hover:bg-emerald-100 cursor-pointer"
                              >
                                <FileCheck2 className="h-3 w-3" /> Permission Letter (Telugu + QR)
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL 3: POST-PERMISSION REMOVAL & FINE REGISTER UPDATE */}
      {removalModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleRemovalSubmit}
            className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#1E293B]">
                  Update Banner Removal &amp; Fine Details
                </h3>
                <p className="text-[#64748B]">
                  {removalModal.permissionNumber || removalModal.referenceNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRemovalModal(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Banner Status *</label>
              <select
                required
                value={removalForm.removalStatus}
                onChange={(e) => setRemovalForm((f) => ({ ...f, removalStatus: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              >
                <option value="active">Active / Displayed</option>
                <option value="removed_on_time">Removed on Time (Within 24h)</option>
                <option value="removed_late">Removed Late</option>
                <option value="removed_by_panchayat">Removed by Panchayat Staff</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#334155]">Removal Date</label>
                <input
                  type="date"
                  value={removalForm.removedDate}
                  onChange={(e) => setRemovalForm((f) => ({ ...f, removedDate: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-[#334155]">Fine Amount (Rs.)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={removalForm.fineAmount}
                  onChange={(e) => setRemovalForm((f) => ({ ...f, fineAmount: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Fine Receipt No. (if any)</label>
              <input
                type="text"
                value={removalForm.fineReceiptNumber}
                onChange={(e) => setRemovalForm((f) => ({ ...f, fineReceiptNumber: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-[#334155]">Remarks</label>
              <textarea
                rows={2}
                value={removalForm.remarks}
                onChange={(e) => setRemovalForm((f) => ({ ...f, remarks: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setRemovalModal(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={busyAction}>
                {busyAction ? 'Saving...' : 'Save Register Entry'}
              </Button>
            </div>
          </form>
        </div>,
          document.body
        )}
    </section>
  );
}

export default AdvertisementPermissionPanel;
