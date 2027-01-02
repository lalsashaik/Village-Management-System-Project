import { useEffect } from 'react';
import { CalendarDays, Info, MapPin, Ruler } from 'lucide-react';
import { translateAdTextsToTelugu } from '../../services/advertisementApiService';

export const INITIAL_AD_FORM = {
  applicantCategory: '',
  organizationName: '',
  organizationNameTe: '',
  organizationDesignation: '',
  applicantName: '',
  applicantNameTe: '',
  guardianRelation: '',
  guardianName: '',
  guardianNameTe: '',
  aadhaarNumber: '',
  mobileNumber: '',
  email: '',
  address: '',
  addressTe: '',
  adType: '',
  bannerMaterial: '',
  otherMaterialNote: '',
  otherMaterialNoteTe: '',
  purposeNote: '',
  purposeNoteTe: '',
  widthFt: '',
  heightFt: '',
  bannerCount: '1',
  proposedLocation: '',
  proposedLocationTe: '',
  fromDate: '',
  toDate: '',
  declarationAccepted: false,
};

export const INITIAL_AD_DIRTY_TE = {
  organizationNameTe: false,
  applicantNameTe: false,
  guardianNameTe: false,
  addressTe: false,
  proposedLocationTe: false,
  otherMaterialNoteTe: false,
  purposeNoteTe: false,
};

export function computeAdMetrics(form) {
  const totalSqFt =
    Number(form.widthFt || 0) > 0 && Number(form.heightFt || 0) > 0
      ? (
          Number(form.widthFt) *
          Number(form.heightFt) *
          Math.max(1, Number(form.bannerCount || 1))
        ).toFixed(2)
      : '0';

  const totalDays = (() => {
    if (!form.fromDate || !form.toDate) return 0;
    const s = Date.parse(form.fromDate);
    const e = Date.parse(form.toDate);
    if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
    return Math.round((e - s) / (24 * 60 * 60 * 1000)) + 1;
  })();

  return { totalSqFt, totalDays };
}

/**
 * Automatically translates English form inputs into editable Telugu equivalents
 * using semantic translation modes (names transliterated, addresses translated).
 */
export function useAdBilingualTranslation(form, setForm, dirtyTe) {
  useEffect(() => {
    const candidates = [
      { key: 'organizationNameTe', val: form.applicantCategory === 'organization' && !dirtyTe.organizationNameTe ? form.organizationName : '', mode: 'name' },
      { key: 'applicantNameTe', val: !dirtyTe.applicantNameTe ? form.applicantName : '', mode: 'name' },
      { key: 'guardianNameTe', val: form.applicantCategory === 'individual' && !dirtyTe.guardianNameTe ? form.guardianName : '', mode: 'name' },
      { key: 'addressTe', val: !dirtyTe.addressTe ? form.address : '', mode: 'address' },
      { key: 'proposedLocationTe', val: !dirtyTe.proposedLocationTe ? form.proposedLocation : '', mode: 'location' },
      { key: 'purposeNoteTe', val: !dirtyTe.purposeNoteTe ? form.purposeNote : '', mode: 'general' },
      { key: 'otherMaterialNoteTe', val: form.bannerMaterial === 'other' && !dirtyTe.otherMaterialNoteTe ? form.otherMaterialNote : '', mode: 'general' },
    ];

    const texts = [];
    const modes = {};
    for (const item of candidates) {
      const trimmed = String(item.val || '').trim();
      if (trimmed.length > 1) {
        texts.push(trimmed);
        modes[trimmed] = item.mode;
      }
    }
    if (texts.length === 0) return undefined;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const map = await translateAdTextsToTelugu(texts, modes);
      if (cancelled) return;
      setForm((prev) => ({
        ...prev,
        organizationNameTe:
          prev.applicantCategory === 'organization' && !dirtyTe.organizationNameTe
            ? map[prev.organizationName.trim()] || prev.organizationNameTe
            : prev.organizationNameTe,
        applicantNameTe: !dirtyTe.applicantNameTe
          ? map[prev.applicantName.trim()] || prev.applicantNameTe
          : prev.applicantNameTe,
        guardianNameTe:
          prev.applicantCategory === 'individual' && !dirtyTe.guardianNameTe
            ? map[prev.guardianName.trim()] || prev.guardianNameTe
            : prev.guardianNameTe,
        addressTe: !dirtyTe.addressTe
          ? map[prev.address.trim()] || prev.addressTe
          : prev.addressTe,
        proposedLocationTe: !dirtyTe.proposedLocationTe
          ? map[prev.proposedLocation.trim()] || prev.proposedLocationTe
          : prev.proposedLocationTe,
        purposeNoteTe: !dirtyTe.purposeNoteTe
          ? map[prev.purposeNote.trim()] || prev.purposeNoteTe
          : prev.purposeNoteTe,
        otherMaterialNoteTe:
          prev.bannerMaterial === 'other' && !dirtyTe.otherMaterialNoteTe
            ? map[prev.otherMaterialNote.trim()] || prev.otherMaterialNoteTe
            : prev.otherMaterialNoteTe,
      }));
    }, 380);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    form.applicantCategory,
    form.organizationName,
    form.applicantName,
    form.guardianName,
    form.address,
    form.proposedLocation,
    form.purposeNote,
    form.bannerMaterial,
    form.otherMaterialNote,
    dirtyTe,
    setForm,
  ]);
}

/**
 * Shared bilingual (English + Telugu) Advertisement Display Permission Form Fields
 * used identically in Public Portal and Panchayat Office Employee Entry.
 */
export function AdvertisementFormFields({
  form,
  setForm,
  dirtyTe,
  setDirtyTe,
  children,
}) {
  const { totalSqFt, totalDays } = computeAdMetrics(form);
  const isOrg = form.applicantCategory === 'organization';
  const isIndividual = form.applicantCategory === 'individual';

  const handleTextWithTe = (enField, teField, value) => {
    setDirtyTe((d) => ({ ...d, [teField]: false }));
    setForm((f) => ({
      ...f,
      [enField]: value,
      ...(value.trim() ? {} : { [teField]: '' }),
    }));
  };

  return (
    <div className="space-y-5 text-xs">
      {/* SECTION 1: APPLICANT TYPE & IDENTITY */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#166534] text-[11px] font-extrabold text-white">
              1
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#1E293B]">
                Applicant Type &amp; Identity Details
              </h3>
              <p className="font-telugu text-[11px] font-bold text-[#166534]">
                దరఖాస్తుదారుని రకం &amp; గుర్తింపు వివరాలు
              </p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#166534]">
            Bilingual: English + తెలుగు
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Applicant Category */}
          <div>
            <label className="block font-bold text-[#334155]">
              Applicant Category <span className="font-telugu text-[#166534]">/ దరఖాస్తుదారుని రకం</span> *
            </label>
            <select
              required
              value={form.applicantCategory}
              onChange={(e) => {
                const cat = e.target.value;
                setForm((f) => ({
                  ...f,
                  applicantCategory: cat,
                  ...(cat === 'individual'
                    ? { organizationName: '', organizationNameTe: '', organizationDesignation: '' }
                    : { guardianRelation: '', guardianName: '', guardianNameTe: '' }),
                }));
              }}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-semibold text-[#1E293B]"
            >
              <option value="">-- Select / ఎంచుకోండి --</option>
              <option value="individual">Individual (వ్యక్తిగత దరఖాస్తు)</option>
              <option value="organization">Organization / Shop / Group (సంస్థ / దుకాణం / సంఘం)</option>
            </select>
            <p className="mt-1 text-[10.5px] text-[#64748B]">
              Select whether applying personally or for a shop / institution / group.
            </p>
          </div>

          {/* Organization Fields */}
          {isOrg && (
            <>
              <div>
                <label className="block font-bold text-[#334155]">
                  Organization / Shop Name (English) <span className="font-telugu text-[#166534]">/ సంస్థ లేదా దుకాణం పేరు</span> *
                </label>
                <input
                  type="text"
                  required
                  value={form.organizationName}
                  onChange={(e) => handleTextWithTe('organizationName', 'organizationNameTe', e.target.value)}
                  placeholder="e.g. Sri Balaji Textiles / Youth Association"
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                />
                <label className="font-telugu mt-1.5 block text-[11px] font-bold text-[#166534]">
                  సంస్థ / దుకాణం పేరు (తెలుగు - తప్పులు ఉంటే సరిదిద్దండి)
                </label>
                <input
                  type="text"
                  value={form.organizationNameTe}
                  onChange={(e) => {
                    setDirtyTe((d) => ({ ...d, organizationNameTe: true }));
                    setForm((f) => ({ ...f, organizationNameTe: e.target.value }));
                  }}
                  placeholder="ఆటోమేటిక్ తెలుగు అనువాదం"
                  className="font-telugu mt-1 w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-sm text-[#14532D]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#334155]">
                  Designation in Organization (Optional) <span className="font-telugu text-[#166534]">/ హోదా</span>
                </label>
                <input
                  type="text"
                  value={form.organizationDesignation}
                  onChange={(e) => setForm((f) => ({ ...f, organizationDesignation: e.target.value }))}
                  placeholder="e.g. Proprietor / President / Manager"
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          {/* Applicant / Representative Full Name */}
          <div>
            <label className="block font-bold text-[#334155]">
              {isOrg ? (
                <>
                  Authorized Representative Name (English){' '}
                  <span className="font-telugu text-[#166534]">/ సంస్థ ప్రతినిధి పేరు</span> *
                </>
              ) : (
                <>
                  Applicant Full Name (English){' '}
                  <span className="font-telugu text-[#166534]">/ దరఖాస్తుదారుని పూర్తి పేరు</span> *
                </>
              )}
            </label>
            <input
              type="text"
              required
              value={form.applicantName}
              onChange={(e) => handleTextWithTe('applicantName', 'applicantNameTe', e.target.value)}
              placeholder={isOrg ? 'Name of person applying on behalf of org' : 'Full Name as per Aadhaar'}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
            />
            <label className="font-telugu mt-1.5 block text-[11px] font-bold text-[#166534]">
              {isOrg ? 'ప్రతినిధి పేరు (తెలుగు - Edit if needed)' : 'దరఖాస్తుదారుని పేరు (తెలుగు - Edit if needed)'}
            </label>
            <input
              type="text"
              value={form.applicantNameTe}
              onChange={(e) => {
                setDirtyTe((d) => ({ ...d, applicantNameTe: true }));
                setForm((f) => ({ ...f, applicantNameTe: e.target.value }));
              }}
              placeholder="ఆటోమేటిక్ తెలుగు అనువాదం"
              className="font-telugu mt-1 w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-sm text-[#14532D]"
            />
          </div>

          {/* Individual Guardian Relation & Name */}
          {isIndividual && (
            <>
              <div>
                <label className="block font-bold text-[#334155]">
                  Relation <span className="font-telugu text-[#166534]">/ సంబంధం</span> *
                </label>
                <select
                  required
                  value={form.guardianRelation}
                  onChange={(e) => setForm((f) => ({ ...f, guardianRelation: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">-- Select / ఎంచుకోండి --</option>
                  <option value="S/o">S/o (తండ్రి పేరు - కుమారుడు)</option>
                  <option value="D/o">D/o (తండ్రి పేరు - కుమార్తె)</option>
                  <option value="W/o">W/o (భర్త పేరు - భార్య)</option>
                  <option value="C/o">C/o (సంరక్షకుని పేరు)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#334155]">
                  Father / Husband / Guardian Name (English){' '}
                  <span className="font-telugu text-[#166534]">/ తండ్రి లేదా భర్త పేరు</span> *
                </label>
                <input
                  type="text"
                  required
                  value={form.guardianName}
                  onChange={(e) => handleTextWithTe('guardianName', 'guardianNameTe', e.target.value)}
                  placeholder="Father / Husband / Guardian Full Name"
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                />
                <label className="font-telugu mt-1.5 block text-[11px] font-bold text-[#166534]">
                  తండ్రి / భర్త పేరు (తెలుగు - Edit if needed)
                </label>
                <input
                  type="text"
                  value={form.guardianNameTe}
                  onChange={(e) => {
                    setDirtyTe((d) => ({ ...d, guardianNameTe: true }));
                    setForm((f) => ({ ...f, guardianNameTe: e.target.value }));
                  }}
                  placeholder="ఆటోమేటిక్ తెలుగు అనువాదం"
                  className="font-telugu mt-1 w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-sm text-[#14532D]"
                />
              </div>
            </>
          )}

          {/* Mandatory Aadhaar */}
          <div>
            <label className="block font-bold text-[#334155]">
              Aadhaar Number (12 Digits) <span className="font-telugu text-[#166534]">/ ఆధార్ నంబర్</span> *
            </label>
            <input
              type="text"
              required
              maxLength={12}
              pattern="[0-9]{12}"
              value={form.aadhaarNumber}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  aadhaarNumber: e.target.value.replace(/\D/g, '').slice(0, 12),
                }))
              }
              placeholder="12-digit Aadhaar (e.g. 123456789012)"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm"
            />
            <p className="mt-1 text-[10.5px] text-[#64748B]">
              <span className="font-telugu">గుర్తింపు కోసం 12 అంకెల ఆధార్ తప్పనిసరి</span>
            </p>
          </div>

          {/* Mobile */}
          <div>
            <label className="block font-bold text-[#334155]">
              Mobile Number (10 Digits) <span className="font-telugu text-[#166534]">/ ఫోన్ నంబర్</span> *
            </label>
            <input
              type="tel"
              required
              maxLength={10}
              pattern="[6-9][0-9]{9}"
              value={form.mobileNumber}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                }))
              }
              placeholder="10-digit active mobile"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
            />
            <p className="mt-1 text-[10.5px] text-[#64748B]">
              <span className="font-telugu">దరఖాస్తు స్టేటస్ ట్రాకింగ్ కోసం ఉపయోగపడుతుంది</span>
            </p>
          </div>

          {/* Optional Email */}
          <div>
            <label className="block font-bold text-[#334155]">
              Email ID (Optional) <span className="font-telugu text-[#166534]">/ ఇమెయిల్ (ఐచ్ఛికం)</span>
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="name@example.com"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
            />
          </div>

          {/* Bilingual Address */}
          <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block font-bold text-[#334155]">
                Full Address (English) <span className="font-telugu text-[#166534]">/ పూర్తి చిరునామా (ఇంగ్లీష్)</span> *
              </label>
              <textarea
                rows={2}
                required
                value={form.address}
                onChange={(e) => handleTextWithTe('address', 'addressTe', e.target.value)}
                placeholder="Door No., Street, Landmark, Village / Town"
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="font-telugu block font-bold text-[#166534]">
                పూర్తి చిరునామా (తెలుగు - తప్పులు ఉంటే సరిదిద్దండి)
              </label>
              <textarea
                rows={2}
                value={form.addressTe}
                onChange={(e) => {
                  setDirtyTe((d) => ({ ...d, addressTe: true }));
                  setForm((f) => ({ ...f, addressTe: e.target.value }));
                }}
                placeholder="ఇంటి నం., వీధి, గ్రామం (ఆటోమేటిక్ అనువాదం)"
                className="font-telugu mt-1 w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-sm text-[#14532D]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: BANNER & DISPLAY DETAILS */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#166534] text-[11px] font-extrabold text-white">
              2
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#1E293B]">
                Banner Specifications, Display Site &amp; Duration
              </h3>
              <p className="font-telugu text-[11px] font-bold text-[#166534]">
                బ్యానర్ రకం, మెటీరియల్, సైజు, ప్రదేశం &amp; ప్రదర్శన తేదీల వివరాలు
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Ad Type */}
          <div>
            <label className="block font-bold text-[#334155]">
              Advertisement Category <span className="font-telugu text-[#166534]">/ ప్రకటన రకం</span> *
            </label>
            <select
              required
              value={form.adType}
              onChange={(e) => setForm((f) => ({ ...f, adType: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm"
            >
              <option value="">-- Select / ఎంచుకోండి --</option>
              <option value="commercial">Commercial / Business (వ్యాపార ప్రకటన - రుసుము వర్తిస్తుంది)</option>
              <option value="personal">Personal / Greetings (వ్యక్తిగత / శుభాకాంక్షలు - రుసుము వర్తిస్తుంది)</option>
              <option value="social_service">Social Service / Camp (సామాజిక సేవా కార్యక్రమం - ఉచితం / Free)</option>
            </select>
          </div>

          {/* Banner Material */}
          <div>
            <label className="block font-bold text-[#334155]">
              Banner Material <span className="font-telugu text-[#166534]">/ బ్యానర్ మెటీరియల్</span> *
            </label>
            <select
              required
              value={form.bannerMaterial}
              onChange={(e) => setForm((f) => ({ ...f, bannerMaterial: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm"
            >
              <option value="">-- Select / ఎంచుకోండి --</option>
              <option value="cloth">Cloth Banner (బట్ట బ్యానర్)</option>
              <option value="biodegradable">Bio-Degradable Material (బయో-డిగ్రేడబుల్)</option>
              <option value="other">Other Eco-Friendly Material (ఇతర మెటీరియల్)</option>
            </select>
          </div>

          {/* Purpose Note (Optional) */}
          <div>
            <label className="block font-bold text-[#334155]">
              Purpose / Event Name (Optional) <span className="font-telugu text-[#166534]">/ ప్రకటన ఉద్దేశ్యం</span>
            </label>
            <input
              type="text"
              value={form.purposeNote}
              onChange={(e) => handleTextWithTe('purposeNote', 'purposeNoteTe', e.target.value)}
              placeholder="e.g. Shop Opening / Sankranti Wishes"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={form.purposeNoteTe}
              onChange={(e) => {
                setDirtyTe((d) => ({ ...d, purposeNoteTe: true }));
                setForm((f) => ({ ...f, purposeNoteTe: e.target.value }));
              }}
              placeholder="ఉద్దేశ్యం (తెలుగు - Editable)"
              className="font-telugu mt-1.5 w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-sm text-[#14532D]"
            />
          </div>

          {form.bannerMaterial === 'other' && (
            <div>
              <label className="block font-bold text-[#334155]">
                Specify Other Material (English) <span className="font-telugu text-[#166534]">/ ఇతర మెటీరియల్ పేరు</span> *
              </label>
              <input
                type="text"
                required
                value={form.otherMaterialNote}
                onChange={(e) => handleTextWithTe('otherMaterialNote', 'otherMaterialNoteTe', e.target.value)}
                placeholder="e.g. Jute / Wooden Frame / Canvas"
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={form.otherMaterialNoteTe}
                onChange={(e) => {
                  setDirtyTe((d) => ({ ...d, otherMaterialNoteTe: true }));
                  setForm((f) => ({ ...f, otherMaterialNoteTe: e.target.value }));
                }}
                placeholder="మెటీరియల్ (తెలుగు - Editable)"
                className="font-telugu mt-1.5 w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-sm text-[#14532D]"
              />
            </div>
          )}

          {/* Display Location */}
          <div>
            <label className="flex items-center gap-1 font-bold text-[#334155]">
              <MapPin className="h-3.5 w-3.5 text-[#166534]" />
              Display Center / Location (English) <span className="font-telugu text-[#166534]">/ ప్రదేశం</span> *
            </label>
            <input
              type="text"
              required
              value={form.proposedLocation}
              onChange={(e) => handleTextWithTe('proposedLocation', 'proposedLocationTe', e.target.value)}
              placeholder="e.g. Main Center / Bus Stand Junction"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
            />
            <label className="font-telugu mt-1.5 block text-[11px] font-bold text-[#166534]">
              బ్యానర్ ఏర్పాటు చేయు ప్రదేశం (తెలుగు - Edit if needed)
            </label>
            <input
              type="text"
              value={form.proposedLocationTe}
              onChange={(e) => {
                setDirtyTe((d) => ({ ...d, proposedLocationTe: true }));
                setForm((f) => ({ ...f, proposedLocationTe: e.target.value }));
              }}
              placeholder="ఆటోమేటిక్ తెలుగు అనువాదం"
              className="font-telugu mt-1 w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-sm text-[#14532D]"
            />
          </div>

          {/* Dimensions */}
          <div>
            <label className="flex items-center gap-1 font-bold text-[#334155]">
              <Ruler className="h-3.5 w-3.5 text-[#166534]" />
              Banner Size &amp; Count <span className="font-telugu text-[#166534]">/ సైజు (అడుగులు) &amp; సంఖ్య</span> *
            </label>
            <div className="mt-1 grid grid-cols-3 gap-2">
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B]">Width / వెడల్పు</span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  placeholder="ft"
                  value={form.widthFt}
                  onChange={(e) => setForm((f) => ({ ...f, widthFt: e.target.value }))}
                  className="mt-0.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B]">Height / ఎత్తు</span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  placeholder="ft"
                  value={form.heightFt}
                  onChange={(e) => setForm((f) => ({ ...f, heightFt: e.target.value }))}
                  className="mt-0.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B]">Count / సంఖ్య</span>
                <input
                  type="number"
                  min="1"
                  required
                  value={form.bannerCount}
                  onChange={(e) => setForm((f) => ({ ...f, bannerCount: e.target.value }))}
                  className="mt-0.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-2 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-[11px] font-bold text-[#166534]">
              Total Area <span className="font-telugu">/ మొత్తం విస్తీర్ణం:</span> {totalSqFt} Sq.Ft (చ.అ.)
            </div>
          </div>

          {/* Dates */}
          <div>
            <label className="flex items-center gap-1 font-bold text-[#334155]">
              <CalendarDays className="h-3.5 w-3.5 text-[#166534]" />
              Display Dates <span className="font-telugu text-[#166534]">/ ప్రదర్శన తేదీలు</span> *
            </label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B]">From / నుండి</span>
                <input
                  type="date"
                  required
                  value={form.fromDate}
                  onChange={(e) => setForm((f) => ({ ...f, fromDate: e.target.value }))}
                  className="mt-0.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B]">To / వరకు</span>
                <input
                  type="date"
                  required
                  min={form.fromDate || undefined}
                  value={form.toDate}
                  onChange={(e) => setForm((f) => ({ ...f, toDate: e.target.value }))}
                  className="mt-0.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-2 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-[11px] font-bold text-[#166534]">
              Duration <span className="font-telugu">/ మొత్తం కాలం:</span> {totalDays || 0} Day(s) (రోజులు)
            </div>
          </div>
        </div>
      </div>

      {/* OPTIONAL LOCATION SLOT */}
      {children}

      {/* SECTION 3: BILINGUAL DECLARATION */}
      <label className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 p-4 text-xs text-amber-950 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={form.declarationAccepted}
          onChange={(e) => setForm((f) => ({ ...f, declarationAccepted: e.target.checked }))}
          className="mt-1 h-4 w-4 accent-[#166534]"
        />
        <div className="space-y-1">
          <p className="font-bold">
            Declaration / <span className="font-telugu">దరఖాస్తుదారుని హామీ</span> *
          </p>
          <p className="leading-relaxed">
            I hereby undertake to use non-plastic eco-friendly banner material strictly as per Gram Panchayat rules without obstructing traffic or electric poles, print the GP Permission No. &amp; expiry date on the banner corner, and remove it at my own expense within 24 hours after expiry.
          </p>
          <p className="font-telugu text-[11.5px] font-medium leading-relaxed text-amber-900">
            పంచాయతీ నిబంధనలకు లోబడి ట్రాఫిక్ మరియు విద్యుత్ స్తంభాలకు ఆటంకం కలిగించకుండా ప్లాస్టిక్ రహిత బ్యానర్ మాత్రమే ఏర్పాటు చేస్తామని, అనుమతి సంఖ్య &amp; ముగింపు తేదీని బ్యానర్‌పై ముద్రిస్తామని మరియు గడువు ముగిసిన 24 గంటలలోపు మా స్వంత ఖర్చులతో బ్యానర్ తొలగిస్తామని హామీ ఇస్తున్నాను.
          </p>
        </div>
      </label>

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-[#475569]">
        <Info className="h-4 w-4 shrink-0 text-[#166534]" />
        <span>
          Your Official Acknowledgement PDF &amp; GP Permission Slip will be generated accurately from the exact bilingual details entered above.
          <span className="font-telugu ml-1 font-semibold text-[#166534]">
            (పైన నమోదు చేసిన వివరాల ఆధారంగానే దరఖాస్తు రసీదు &amp; అనుమతి పత్రం తయారవుతాయి.)
          </span>
        </span>
      </div>
    </div>
  );
}

export default AdvertisementFormFields;
