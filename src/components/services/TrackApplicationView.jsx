import {
  AlertCircle,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Flag,
  History,
  IndianRupee,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { buildCitizenAcknowledgementDownloadUrl } from '../../services/certificateApiService';
import {
  buildPublicAdAckPdfUrl,
  buildPublicAdCashReceiptUrl,
} from '../../services/advertisementApiService';
import { canUseApiBackend } from '../../services/employeeRtdbFallback';
import {
  openAdvertisementAckPrint,
  openAdvertisementCashReceiptPrint,
  openGenericCitizenAckPrint,
} from '../../utils/citizenReceiptPrint';

function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildStepsModel(trackedData) {
  const kind = trackedData?.recordKind || 'certificate';
  const status = trackedData?.applicationStatus;

  if (kind === 'advertisement') {
    const raw = trackedData.adRawStatus || 'pending_verifier';
    const verDone = raw !== 'pending_verifier';
    const secDone = raw === 'permission_issued';
    const rejected = raw === 'rejected';

    return [
      {
        key: 'submitted',
        titleEn: 'Application Submitted',
        titleTe: 'దరఖాస్తు దాఖలైంది',
        sub: trackedData.timestamps?.createdAt ? fmtDateTime(trackedData.timestamps.createdAt) : 'Recorded',
        state: 'done',
      },
      {
        key: 'verifier',
        titleEn: 'Cash Fee & Verification',
        titleTe: 'నగదు రుసుము & లెవెల్-1 తనిఖీ',
        sub: verDone
          ? trackedData.feeDetails?.receiptNumber
            ? `Receipt: ${trackedData.feeDetails.receiptNumber}`
            : 'Verified'
          : 'Awaiting Verifier Counter',
        state: verDone ? 'done' : 'active',
      },
      {
        key: 'secretary',
        titleEn: 'Secretary Review',
        titleTe: 'పంచాయతీ కార్యదర్శి పరిశీలన',
        sub: rejected
          ? 'Rejected by Secretary'
          : secDone
          ? 'Approved'
          : verDone
          ? 'Pending Final Decision'
          : 'Queued after Verifier',
        state: rejected ? 'rejected' : secDone ? 'done' : verDone ? 'active' : 'pending',
      },
      {
        key: 'issued',
        titleEn: rejected ? 'Application Closed' : 'GP Permission Issued',
        titleTe: rejected ? 'దరఖాస్తు తిరస్కరణ' : 'అనుమతి పత్రం జారీ',
        sub: rejected
          ? 'See remarks below'
          : secDone
          ? trackedData.permissionNumber || 'GP Slip Ready'
          : 'QR Permission PDF',
        state: rejected ? 'rejected' : secDone ? 'done' : 'pending',
      },
    ];
  }

  if (kind === 'complaint') {
    const isResolved = status === 'certificate_issued' || /resolved|closed/i.test(trackedData.complaintStatusText || '');
    return [
      {
        key: 'cmp_sub',
        titleEn: 'Complaint Registered',
        titleTe: 'ఫిర్యాదు నమోదైంది',
        sub: trackedData.timestamps?.createdAt ? fmtDateTime(trackedData.timestamps.createdAt) : 'Submitted',
        state: 'done',
      },
      {
        key: 'cmp_rev',
        titleEn: 'Officer Review',
        titleTe: 'అధికారి పరిశీలన',
        sub: isResolved ? 'Completed' : trackedData.complaintStatusText || 'Under Review',
        state: isResolved ? 'done' : 'active',
      },
      {
        key: 'cmp_res',
        titleEn: 'Grievance Resolution',
        titleTe: 'ఫిర్యాదు పరిష్కారం',
        sub: isResolved ? 'Resolved' : 'Pending Resolution',
        state: isResolved ? 'done' : 'pending',
      },
    ];
  }

  if (kind === 'appointment') {
    return [
      {
        key: 'apt_1',
        titleEn: 'Request Submitted',
        titleTe: 'అపాయింట్‌మెంట్ అభ్యర్థన',
        sub: trackedData.timestamps?.createdAt ? fmtDateTime(trackedData.timestamps.createdAt) : 'Submitted',
        state: 'done',
      },
      {
        key: 'apt_2',
        titleEn: 'Schedule Confirmed',
        titleTe: 'సమయం నిర్ధారించబడింది',
        sub: `${trackedData.appointmentDetails?.preferredDate || ''} • ${trackedData.appointmentDetails?.timeSlot || ''}`,
        state: 'done',
      },
    ];
  }

  // Standard Certificate / Service Request workflow
  const idxMap = {
    service_requested: 1,
    pending_verifier: 2,
    under_verification: 2,
    additional_docs_required: 2,
    verified_pending_secretary: 3,
    approved: 4,
    certificate_issued: 5,
    rejected: 4,
  };
  const stepNum = idxMap[status] || 1;
  const rejected = status === 'rejected';

  return [
    {
      key: 'sr',
      titleEn: 'Service Requested',
      titleTe: 'సేవా అభ్యర్థన',
      sub: 'Online / Citizen Request',
      state: 'done',
    },
    {
      key: 'entry',
      titleEn: 'Office Entry',
      titleTe: 'కార్యాలయ నమోదు',
      sub: stepNum >= 2 ? 'Entered' : 'Pending Operator',
      state: stepNum >= 2 ? 'done' : 'active',
    },
    {
      key: 'l1',
      titleEn: 'Level-1 Verifier',
      titleTe: 'లెవెల్-1 పరిశీలన',
      sub: stepNum >= 3 ? 'Verified' : stepNum === 2 ? 'Under Check' : 'Queued',
      state: stepNum >= 3 ? 'done' : stepNum === 2 ? 'active' : 'pending',
    },
    {
      key: 'sec',
      titleEn: 'Secretary Decision',
      titleTe: 'కార్యదర్శి ఆమోదం',
      sub: rejected ? 'Rejected' : stepNum >= 4 ? 'Approved' : stepNum === 3 ? 'Pending Secretary' : 'Queued',
      state: rejected ? 'rejected' : stepNum >= 4 ? 'done' : stepNum === 3 ? 'active' : 'pending',
    },
    {
      key: 'done',
      titleEn: rejected ? 'Closed' : 'Issued',
      titleTe: rejected ? 'తిరస్కరణ' : 'జారీ చేయబడింది',
      sub: rejected ? 'Rejected' : stepNum === 5 ? trackedData.certificateDetails?.certificateNumber || 'Issued' : 'Final Certificate',
      state: rejected ? 'rejected' : stepNum === 5 ? 'done' : 'pending',
    },
  ];
}

function getHeroTheme(trackedData) {
  const rawAd = trackedData?.adRawStatus;
  const st = trackedData?.applicationStatus;

  if (rawAd === 'rejected' || st === 'rejected') {
    return {
      gradient: 'from-rose-600 via-red-600 to-rose-700',
      pill: 'bg-white/20 text-white border-white/30',
      nextBg: 'border-red-200 bg-red-50/80 text-red-900',
      statusTe: 'తిరస్కరించబడింది (Rejected)',
    };
  }
  if (rawAd === 'permission_issued' || st === 'certificate_issued') {
    return {
      gradient: 'from-emerald-600 via-emerald-700 to-teal-800',
      pill: 'bg-white/20 text-white border-white/30',
      nextBg: 'border-emerald-300 bg-emerald-50/90 text-[#14532D]',
      statusTe: rawAd === 'permission_issued' ? 'అనుమతి మంజూరు చేయబడింది' : 'పూర్తయినది / జారీ చేయబడింది',
    };
  }
  if (rawAd === 'verified_pending_secretary' || st === 'verified_pending_secretary') {
    return {
      gradient: 'from-sky-600 via-blue-700 to-indigo-700',
      pill: 'bg-white/20 text-white border-white/30',
      nextBg: 'border-blue-200 bg-blue-50/80 text-blue-950',
      statusTe: 'రుసుము వసూలైంది — కార్యదర్శి ఆమోదానికి పెండింగ్',
    };
  }
  return {
    gradient: 'from-amber-600 via-orange-600 to-amber-700',
    pill: 'bg-white/20 text-white border-white/30',
    nextBg: 'border-amber-200 bg-amber-50/80 text-amber-950',
    statusTe: 'పరిశీలన / రుసుము దశలో ఉంది (In Progress)',
  };
}

function getNextStepGuidance(trackedData) {
  const kind = trackedData?.recordKind;
  if (kind === 'advertisement') {
    const raw = trackedData.adRawStatus;
    if (raw === 'pending_verifier') {
      return {
        en: 'Visit your Gram Panchayat Level-1 Verifier counter with this Reference Number to verify the banner site and pay the applicable Cash Tax Fee (or complete free Social Service check).',
        te: 'మీ దరఖాస్తు సంఖ్యతో గ్రామ పంచాయతీ లెవెల్-1 వెరిఫైయర్ కౌంటర్‌ను సంప్రదించి, ప్రదేశం పరిశీలన & నగదు రుసుము చెల్లించండి. వెంటనే రసీదు జారీ చేయబడుతుంది.',
      };
    }
    if (raw === 'verified_pending_secretary') {
      return {
        en: 'Cash fee and Level-1 verification are complete! Your application is currently awaiting Panchayat Secretary final permission issuance.',
        te: 'నగదు రుసుము & లెవెల్-1 తనిఖీ పూర్తయింది! ప్రస్తుతం పంచాయతీ కార్యదర్శి తుది అనుమతి కోసం వేచి ఉంది.',
      };
    }
    if (raw === 'permission_issued') {
      return {
        en: 'Permission Approved! All permission details are verified on the Mana Ooru Portal. Note: Public Portal slip download is disabled—please collect the printed Permission Slip with the Panchayat Secretary Physical Signature & Office Seal (mandatory for ground-level validation) from your Gram Panchayat office.',
        te: 'మీ బ్యానర్ ప్రదర్శన అనుమతి మంజూరు చేయబడింది! వివరాలు మన ఊరు పోర్టల్‌లో ఆన్‌లైన్‌లో ధృవీకరించబడినవి. పబ్లిక్ పోర్టల్ నుండి స్లిప్ డౌన్‌లోడ్ అనుమతి లేదు—క్షేత్రస్థాయి తనిఖీకి (Ground-Level Validation) పంచాయతీ కార్యదర్శి భౌతిక సంతకం & ముద్ర తప్పనిసరి కావున గ్రామ పంచాయతీ కార్యాలయం నుండి ముద్రిత కాపీని పొందగలరు.',
      };
    }
    if (raw === 'rejected') {
      return {
        en: `Application was rejected by Panchayat Secretary. Reason: ${trackedData.approvalSummary?.remarks || 'Contact Panchayat office'}`,
        te: `మీ దరఖాస్తు పంచాయతీ కార్యదర్శిచే తిరస్కరించబడింది. కారణం: ${trackedData.approvalSummary?.remarks || 'పంచాయతీ కార్యాలయాన్ని సంప్రదించండి'}`,
      };
    }
  }

  const st = trackedData?.applicationStatus;
  if (st === 'certificate_issued') {
    return {
      en: 'Your certificate/request is completed and issued.',
      te: 'మీ సేవా అభ్యర్థన / ధృవీకరణ పత్రం పూర్తిగా జారీ చేయబడింది.',
    };
  }
  if (st === 'rejected') {
    return {
      en: `Application was rejected. Reason: ${trackedData?.approvalSummary?.remarks || 'Contact office'}`,
      te: `దరఖాస్తు తిరస్కరించబడింది. కారణం: ${trackedData?.approvalSummary?.remarks || 'కార్యాలయాన్ని సంప్రదించండి'}`,
    };
  }
  return {
    en: 'Your application is actively progressing through your Grama Sachivalayam workflow. Check back anytime with your reference number.',
    te: 'మీ దరఖాస్తు గ్రామ సచివాలయ అధికారుల పరిశీలనలో ఉంది. ఎప్పుడైనా దరఖాస్తు సంఖ్యతో స్టేటస్ తనిఖీ చేసుకోవచ్చు.',
  };
}

export function TrackApplicationView({ trackedData, statusMeta, trackMobile }) {
  if (!trackedData || !statusMeta) return null;

  const theme = getHeroTheme(trackedData);
  const steps = buildStepsModel(trackedData);
  const guidance = getNextStepGuidance(trackedData);
  const app = trackedData.applicantDetails || {};
  const p = trackedData.panchayatDetails || {};
  const banner = trackedData.bannerDetails || {};
  const fee = trackedData.feeDetails || {};
  const mobileForUrl = trackMobile || app.mobileNumber || '';

  const statusHeadingEn =
    trackedData.complaintStatusText ||
    (trackedData.recordKind === 'appointment'
      ? `Appointment Confirmed (${trackedData.appointmentDetails?.preferredDate || ''} • ${trackedData.appointmentDetails?.timeSlot || ''})`
      : trackedData.recordKind === 'advertisement' && trackedData.adRawStatus === 'verified_pending_secretary'
      ? 'Fee Collected & Verified — Pending Secretary Approval'
      : trackedData.recordKind === 'advertisement' && trackedData.adRawStatus === 'permission_issued'
      ? `Permission Issued (${trackedData.permissionNumber || ''})`
      : statusMeta.label);

  const partyDisplayEn =
    app.applicantCategory === 'organization' && app.organizationName
      ? `${app.organizationName} (Rep: ${app.fullName || '—'})`
      : app.fullName || '—';
  const partyDisplayTe =
    app.applicantCategory === 'organization' && (app.organizationNameTe || app.organizationName)
      ? `${app.organizationNameTe || app.organizationName} (ప్రతినిధి: ${app.fullNameTe || app.fullName || '—'})`
      : app.fullNameTe || '';

  return (
    <div className="space-y-6">
      {/* 1. HERO GRADIENT STATUS HEADER */}
      <div className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className={`bg-gradient-to-r ${theme.gradient} p-6 text-white`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold ${theme.pill}`}>
                  <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                  LIVE STATUS
                </span>
                <span className="rounded-lg bg-black/20 px-2.5 py-1 font-mono text-xs font-extrabold tracking-wide">
                  REF: {trackedData.referenceNumber}
                </span>
                {trackedData.permissionNumber && (
                  <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-[#166534]">
                    GP NO: {trackedData.permissionNumber}
                  </span>
                )}
              </div>
              <h3 className="text-xl font-extrabold sm:text-2xl">{statusHeadingEn}</h3>
              <p className="font-telugu text-sm font-semibold text-white/95">{theme.statusTe}</p>
            </div>

            <div className="rounded-2xl bg-white/15 px-4 py-3 text-right backdrop-blur-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                Service / సేవ
              </p>
              <p className="text-xs font-extrabold">{trackedData.certificateType?.name || 'Application'}</p>
              <p className="mt-0.5 text-[10px] text-white/85">
                {p.panchayatName || ''}{p.mandalName ? `, ${p.mandalName}` : ''}
              </p>
            </div>
          </div>
        </div>

        {/* 2. VISUAL MULTI-STAGE PROGRESS STEPPER */}
        <div className="p-6 border-b border-[#E2E8F0] bg-[#F8FAFC]/70">
          <p className="mb-4 text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
            Application Progress Stages <span className="font-telugu text-[#166534]">/ దరఖాస్తు దశలు</span>
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            {steps.map((step, idx) => {
              const isDone = step.state === 'done';
              const isActive = step.state === 'active';
              const isRej = step.state === 'rejected';
              return (
                <div
                  key={step.key}
                  className={`relative rounded-2xl border p-3.5 transition-all ${
                    isDone
                      ? 'border-emerald-300 bg-emerald-50/70'
                      : isActive
                      ? 'border-amber-400 bg-amber-50/80 shadow-xs ring-2 ring-amber-200/70'
                      : isRej
                      ? 'border-red-300 bg-red-50/80'
                      : 'border-[#E2E8F0] bg-white opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                        isDone
                          ? 'bg-[#166534] text-white'
                          : isActive
                          ? 'bg-amber-600 text-white animate-pulse'
                          : isRej
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : isRej ? (
                        <XCircle className="h-4 w-4" />
                      ) : isActive ? (
                        <Clock className="h-4 w-4" />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        isDone
                          ? 'bg-emerald-100 text-[#166534]'
                          : isActive
                          ? 'bg-amber-200 text-amber-950'
                          : isRej
                          ? 'bg-red-100 text-red-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isDone ? 'Done' : isActive ? 'Current' : isRej ? 'Rejected' : 'Waiting'}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs font-extrabold text-[#1E293B]">{step.titleEn}</p>
                  <p className="font-telugu text-[11px] font-bold text-[#166534]">{step.titleTe}</p>
                  <p className="mt-1 text-[10.5px] font-medium text-[#475569]">{step.sub}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. NEXT STEP BILINGUAL CALLOUT */}
        <div className="p-6 space-y-5">
          <div className={`rounded-2xl border p-4 text-xs space-y-1.5 ${theme.nextBg}`}>
            <p className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide">
              <Sparkles className="h-4 w-4 shrink-0" /> What Happens Next /{' '}
              <span className="font-telugu">తదుపరి దశ వివరాలు</span>
            </p>
            <p className="font-medium leading-relaxed">{guidance.en}</p>
            <p className="font-telugu text-[12px] font-semibold leading-relaxed">{guidance.te}</p>
          </div>

          {/* 4. OFFICIAL DOCUMENTS DOCK */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="mb-3 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#334155]">
              <FileText className="h-3.5 w-3.5 text-[#166534]" /> Official Downloads /{' '}
              <span className="font-telugu text-[#166534]">అధికారిక పత్రాలు డౌన్‌లోడ్</span>
            </p>
            <div className="flex flex-wrap gap-3">
              {canUseApiBackend() ? (
                <a
                  href={
                    trackedData.recordKind === 'advertisement'
                      ? buildPublicAdAckPdfUrl(trackedData.referenceNumber, mobileForUrl)
                      : buildCitizenAcknowledgementDownloadUrl(trackedData.referenceNumber, mobileForUrl)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-extrabold text-[#1E293B] shadow-2xs transition hover:border-[#166534] hover:bg-emerald-50 hover:text-[#166534]"
                >
                  <Download className="h-4 w-4 text-[#166534]" />
                  <span>
                    Acknowledgement Letter <span className="font-telugu">/ దరఖాస్తు రసీదు (PDF)</span>
                  </span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    trackedData.recordKind === 'advertisement'
                      ? openAdvertisementAckPrint(trackedData)
                      : openGenericCitizenAckPrint({
                          kind: trackedData.certificateType?.name || 'Application',
                          receipt: trackedData,
                        })
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-extrabold text-[#1E293B] shadow-2xs transition hover:border-[#166534] hover:bg-emerald-50 hover:text-[#166534] cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#166534]" />
                  <span>
                    Acknowledgement Letter <span className="font-telugu">/ దరఖాస్తు రసీదు</span>
                  </span>
                </button>
              )}

              {trackedData.recordKind === 'advertisement' && fee.receiptNumber && (
                canUseApiBackend() ? (
                  <a
                    href={buildPublicAdCashReceiptUrl(trackedData.referenceNumber, mobileForUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-950 shadow-2xs transition hover:bg-amber-100"
                  >
                    <IndianRupee className="h-4 w-4 text-amber-700" />
                    <span>
                      Cash Receipt ({fee.receiptNumber}) <span className="font-telugu">/ నగదు రసీదు</span>
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAdvertisementCashReceiptPrint(trackedData)}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-950 shadow-2xs transition hover:bg-amber-100 cursor-pointer"
                  >
                    <IndianRupee className="h-4 w-4 text-amber-700" />
                    <span>
                      Cash Receipt ({fee.receiptNumber}) <span className="font-telugu">/ నగదు రసీదు</span>
                    </span>
                  </button>
                )
              )}

              {trackedData.recordKind === 'advertisement' && trackedData.adRawStatus === 'permission_issued' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-[#14532D]">
                  <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                  <div>
                    <p className="font-extrabold">
                      GP Permission Issued ({trackedData.permissionNumber}) &mdash; Collect at Panchayat Office
                    </p>
                    <p className="text-[11px] font-medium">
                      Details verified in Mana Ooru Portal. Physical signature of Panchayat Secretary is required for ground-level validation (Public download restricted).
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 5. APPLICATION SNAPSHOT DETAILS GRID */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
              <p className="flex items-center gap-1.5 font-extrabold uppercase text-[#64748B]">
                {app.applicantCategory === 'organization' ? (
                  <Building2 className="h-3.5 w-3.5 text-[#166534]" />
                ) : (
                  <User className="h-3.5 w-3.5 text-[#166534]" />
                )}
                Applicant / <span className="font-telugu">దరఖాస్తుదారు</span>
              </p>
              <p className="font-bold text-[#1E293B]">{partyDisplayEn}</p>
              {partyDisplayTe && <p className="font-telugu font-bold text-[#166534]">{partyDisplayTe}</p>}
              {app.guardianName && (
                <p className="text-[#475569]">
                  {app.guardianRelation} {app.guardianName}
                </p>
              )}
              <p className="text-[#64748B]">{app.address || '—'}</p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
              <p className="flex items-center gap-1.5 font-extrabold uppercase text-[#64748B]">
                <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                Gram Panchayat / <span className="font-telugu">గ్రామ పంచాయతీ</span>
              </p>
              <p className="font-bold text-[#1E293B]">
                {p.panchayatName || '—'}, {p.mandalName || '—'}
              </p>
              <p className="text-[#475569]">{p.districtName || '—'}, Andhra Pradesh</p>
              {(p.panchayatNameTe || p.mandalNameTe || p.districtNameTe) && (
                <p className="font-telugu font-semibold text-[#166534]">
                  {p.panchayatNameTe || p.panchayatName}, {p.mandalNameTe || p.mandalName}, {p.districtNameTe || p.districtName}
                </p>
              )}
            </div>

            {trackedData.recordKind === 'advertisement' ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
                <p className="flex items-center gap-1.5 font-extrabold uppercase text-[#64748B]">
                  <Flag className="h-3.5 w-3.5 text-[#166534]" />
                  Banner &amp; Fee / <span className="font-telugu">బ్యానర్ &amp; రుసుము</span>
                </p>
                <p className="font-bold text-[#1E293B]">
                  {banner.widthFt}&times;{banner.heightFt} ft &times; {banner.bannerCount || 1} ({banner.totalAreaSqFt} Sq.Ft)
                </p>
                <p className="text-[#475569]">
                  Center: <strong>{banner.approvedLocation || banner.proposedLocation}</strong>
                </p>
                <p className="flex items-center gap-1 text-[#475569]">
                  <CalendarDays className="h-3 w-3 text-[#166534]" />
                  {banner.fromDate} &rarr; {banner.toDate} ({banner.totalDays} days)
                </p>
                <p className="font-bold text-[#166534]">
                  {fee.paymentStatus === 'pending'
                    ? 'Cash Fee Pending / నగదు రుసుము పెండింగ్'
                    : fee.paymentStatus === 'exempt_free'
                    ? 'Rs. 0 (Social Service Free)'
                    : `Paid Rs. ${fee.feeAmount}/- (${fee.receiptNumber})`}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
                <p className="flex items-center gap-1.5 font-extrabold uppercase text-[#64748B]">
                  <FileCheck2 className="h-3.5 w-3.5 text-[#166534]" />
                  Request Details / <span className="font-telugu">వివరాలు</span>
                </p>
                <p className="font-bold text-[#1E293B]">{trackedData.certificateType?.name || '—'}</p>
                <p className="text-[#64748B]">Category: {trackedData.certificateType?.category || 'Citizen Service'}</p>
                <p className="text-[#475569]">
                  Submitted: {trackedData.timestamps?.createdAt ? fmtDateTime(trackedData.timestamps.createdAt) : '—'}
                </p>
              </div>
            )}
          </div>

          {/* 6. DESIGNATION & USER ID OFFICER CARDS (NO PERSONAL NAMES EXPOSED ON PUBLIC ADS) */}
          {(trackedData.verificationSummary || trackedData.approvalSummary) && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
              {trackedData.verificationSummary && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-1">
                  <p className="flex items-center gap-1.5 font-extrabold text-[#166534]">
                    <ShieldCheck className="h-4 w-4" />
                    Level-1 Verifier / <span className="font-telugu">లెవెల్-1 వెరిఫైయర్</span>
                  </p>
                  <p className="text-[#1E293B]">
                    {trackedData.recordKind === 'advertisement' ? (
                      <>
                        Designation: <strong>{trackedData.verificationSummary.verifierDesignation || 'Verifier'}</strong> &bull; User ID:{' '}
                        <span className="font-mono font-bold">{trackedData.verificationSummary.verifierEmployeeId || '—'}</span>
                      </>
                    ) : (
                      <>
                        {trackedData.verificationSummary.verifierName} (ID: {trackedData.verificationSummary.verifierEmployeeId || '—'})
                      </>
                    )}
                  </p>
                  <p className="text-[#475569]">Remarks: {trackedData.verificationSummary.remarks || '—'}</p>
                </div>
              )}

              {trackedData.approvalSummary && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-1">
                  <p className="flex items-center gap-1.5 font-extrabold text-[#0B4EA2]">
                    <FileCheck2 className="h-4 w-4" />
                    Panchayat Secretary / <span className="font-telugu">పంచాయతీ కార్యదర్శి</span>
                  </p>
                  <p className="text-[#1E293B]">
                    {trackedData.recordKind === 'advertisement' ? (
                      <>
                        Designation: <strong>{trackedData.approvalSummary.secretaryDesignation || 'Panchayat Secretary'}</strong> &bull; User ID:{' '}
                        <span className="font-mono font-bold">{trackedData.approvalSummary.secretaryEmployeeId || '—'}</span>{' '}
                        (<span className="font-extrabold uppercase">{trackedData.approvalSummary.decision}</span>)
                      </>
                    ) : (
                      <span className="font-extrabold uppercase">{trackedData.approvalSummary.decision}</span>
                    )}
                  </p>
                  <p className="text-[#475569]">Remarks: {trackedData.approvalSummary.remarks || '—'}</p>
                </div>
              )}
            </div>
          )}

          {/* 7. VISUAL ACTIVITY TIMELINE & NOTIFICATIONS */}
          {(trackedData.notifications?.length > 0 || trackedData.history?.length > 0) && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 text-xs">
              {trackedData.history?.length > 0 && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <h4 className="flex items-center gap-1.5 font-extrabold uppercase text-[#334155]">
                    <History className="h-4 w-4 text-[#166534]" /> Processing Timeline /{' '}
                    <span className="font-telugu text-[#166534]">దశల వారీ టైమ్‌లైన్</span>
                  </h4>
                  <div className="relative space-y-3 border-l-2 border-emerald-300 pl-4 ml-1.5">
                    {trackedData.history.map((h, i) => (
                      <div key={h.historyId || h.logId || i} className="relative rounded-xl border border-[#E2E8F0] bg-white p-3">
                        <span className="absolute -left-[22px] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#166534]" />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-extrabold text-[#166534]">{h.action}</p>
                          {h.timestamp && (
                            <span className="text-[10px] font-semibold text-[#64748B]">
                              {fmtDateTime(h.timestamp)}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[#475569]">{h.remarks}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {trackedData.notifications?.length > 0 && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <h4 className="flex items-center gap-1.5 font-extrabold uppercase text-[#334155]">
                    <Bell className="h-4 w-4 text-[#D97706]" /> Notifications /{' '}
                    <span className="font-telugu text-[#D97706]">నోటిఫికేషన్లు</span>
                  </h4>
                  <div className="space-y-2.5">
                    {trackedData.notifications.map((n) => (
                      <div key={n.notifId} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                        <p className="font-bold text-[#1E293B]">{n.title}</p>
                        <p className="mt-0.5 text-[#475569]">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {trackedData.applicationStatus === 'rejected' && trackedData.approvalSummary?.remarks && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="font-extrabold">Rejection Reason:</p>
                <p>{trackedData.approvalSummary.remarks}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TrackApplicationView;
