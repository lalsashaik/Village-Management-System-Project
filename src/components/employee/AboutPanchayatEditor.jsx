import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Droplets,
  GraduationCap,
  HeartPulse,
  Landmark,
  Plus,
  RefreshCw,
  Save,
  Sprout,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import {
  fetchEmployeeAboutPanchayat,
  saveEmployeeAboutPanchayat,
} from '../../services/portalApiService';
import { Button } from '../common/Button';

const EMPTY_CENSUS_ROW = { sc: '', st: '', others: '', total: '' };

const createEmptyProfile = (fallbackName = '') => ({
  basicInfo: {
    panchayatName: fallbackName || '',
    geographicalAreaSqKm: '',
    numberOfHouseholds: '',
    aboutNarrative: '',
    highlights: '',
  },
  revenueVillages: [],
  habitations: [],
  census2011: {
    male: { ...EMPTY_CENSUS_ROW },
    female: { ...EMPTY_CENSUS_ROW },
    othersGender: { ...EMPTY_CENSUS_ROW },
    total: { ...EMPTY_CENSUS_ROW },
  },
  officeDetails: {
    officeAddress: '',
    phoneNumber: '',
    emailId: '',
    tanNumber: '',
    ddoCode: '',
    gpBuildingName: '',
    gpOfficeLatitude: '',
    gpOfficeLongitude: '',
    ownershipType: 'Own',
  },
  secretariatDetails: [],
  infrastructure: {
    educationalInstitutions: [],
    healthcareFacilities: [],
    waterSupply: {
      wells: '',
      borewellsHandpumps: '',
      pipelinesKm: '',
      ohsr: '',
      cpws: '',
      pws: '',
    },
    sanitation: {
      individualToilets: '',
      communityToilets: '',
      solidWasteProcessingCentre: '',
      nonOperational: '',
      drainsKm: '',
    },
    transportation: {
      ccRoads: '',
      btRoads: '',
      earthenMetalRoads: '',
      publicTransportationAvailability: 'Yes',
    },
    electricity: {
      electricPoles: '',
      streetLights: '',
      thirdWireStreetLighting: '',
      ccmsBox: '',
    },
    communication: {
      postOffice: '',
      mobileNetworkCoverage: '',
      internetAccess: '',
      cellTowers: '',
    },
  },
  agricultureEmployment: {
    majorCrops: '',
    totalWageSeekers: '',
    numberOfJobCards: '',
  },
  socialCultural: {
    hindu: '',
    muslim: '',
    christian: '',
    othersReligion: '',
    communityCentres: '',
    historicSites: '',
    festivalsCelebrated: '',
    languagesSpoken: '',
    selfHelpGroups: '',
    registeredWomen: '',
    youthClubs: '',
    forestAreaSqKm: '',
    riversWaterBodiesSqKm: '',
  },
});

function mergeWithTemplate(loaded, fallbackName = '') {
  const base = createEmptyProfile(fallbackName);
  if (!loaded || typeof loaded !== 'object') return base;
  return {
    basicInfo: { ...base.basicInfo, ...(loaded.basicInfo || {}) },
    revenueVillages: Array.isArray(loaded.revenueVillages) ? loaded.revenueVillages : [],
    habitations: Array.isArray(loaded.habitations) ? loaded.habitations : [],
    census2011: {
      male: { ...EMPTY_CENSUS_ROW, ...(loaded.census2011?.male || {}) },
      female: { ...EMPTY_CENSUS_ROW, ...(loaded.census2011?.female || {}) },
      othersGender: { ...EMPTY_CENSUS_ROW, ...(loaded.census2011?.othersGender || {}) },
      total: { ...EMPTY_CENSUS_ROW, ...(loaded.census2011?.total || {}) },
    },
    officeDetails: { ...base.officeDetails, ...(loaded.officeDetails || {}) },
    secretariatDetails: Array.isArray(loaded.secretariatDetails) ? loaded.secretariatDetails : [],
    infrastructure: {
      educationalInstitutions: Array.isArray(loaded.infrastructure?.educationalInstitutions)
        ? loaded.infrastructure.educationalInstitutions
        : [],
      healthcareFacilities: Array.isArray(loaded.infrastructure?.healthcareFacilities)
        ? loaded.infrastructure.healthcareFacilities
        : [],
      waterSupply: {
        ...base.infrastructure.waterSupply,
        ...(loaded.infrastructure?.waterSupply || {}),
      },
      sanitation: {
        ...base.infrastructure.sanitation,
        ...(loaded.infrastructure?.sanitation || {}),
      },
      transportation: {
        ...base.infrastructure.transportation,
        ...(loaded.infrastructure?.transportation || {}),
      },
      electricity: {
        ...base.infrastructure.electricity,
        ...(loaded.infrastructure?.electricity || {}),
      },
      communication: {
        ...base.infrastructure.communication,
        ...(loaded.infrastructure?.communication || {}),
      },
    },
    agricultureEmployment: {
      ...base.agricultureEmployment,
      ...(loaded.agricultureEmployment || {}),
    },
    socialCultural: {
      ...base.socialCultural,
      ...(loaded.socialCultural || {}),
    },
  };
}

function FieldInput({ label, value, onChange, placeholder = '', type = 'text' }) {
  return (
    <div>
      <label className="block text-[11px] font-bold text-[#334155]">{label}</label>
      <input
        type={type}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#1E293B] focus:border-[#166534] focus:outline-none"
      />
    </div>
  );
}

export function AboutPanchayatEditor({ districtId, mandalId, villageId, villageName = '' }) {
  const [form, setForm] = useState(() => createEmptyProfile(villageName));
  const [localAdmin, setLocalAdmin] = useState({ sarpanch: null, secretary: null, wardMembers: [] });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const ready = Boolean(districtId && mandalId && villageId);

  const loadData = useCallback(async () => {
    if (!ready) return;
    setLoading(true);
    setNotice(null);
    try {
      const data = await fetchEmployeeAboutPanchayat({ districtId, mandalId, villageId });
      setForm(mergeWithTemplate(data.aboutProfile, data.hierarchy?.villageName || villageName));
      setLocalAdmin(
        data.localAdministration || { sarpanch: null, secretary: null, wardMembers: [] }
      );
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to load About Panchayat data.' });
    } finally {
      setLoading(false);
    }
  }, [ready, districtId, mandalId, villageId, villageName]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const setNested = (section, key, val) => {
    setForm((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: val },
    }));
  };

  const setInfraField = (subSection, key, val) => {
    setForm((prev) => ({
      ...prev,
      infrastructure: {
        ...prev.infrastructure,
        [subSection]: {
          ...prev.infrastructure[subSection],
          [key]: val,
        },
      },
    }));
  };

  const setCensusField = (rowKey, colKey, val) => {
    setForm((prev) => ({
      ...prev,
      census2011: {
        ...prev.census2011,
        [rowKey]: {
          ...prev.census2011[rowKey],
          [colKey]: val,
        },
      },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await saveEmployeeAboutPanchayat({
        districtId,
        mandalId,
        villageId,
        ...form,
      });
      setForm(mergeWithTemplate(res.aboutProfile, villageName));
      if (res.localAdministration) setLocalAdmin(res.localAdministration);
      setNotice({
        type: 'success',
        text: 'About Panchayat Profile saved directly to Firebase RTDB and published to Public Portal.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to save About Panchayat Profile.' });
    } finally {
      setSaving(false);
    }
  };

  if (!ready) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-xs font-semibold text-amber-900">
        Select District, Mandal, and Village / Gram Panchayat above to view and edit the About
        Panchayat Profile.
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
            <Landmark className="h-5 w-5 text-[#166534]" />
            <span>Editable About Panchayat Profile — {form.basicInfo.panchayatName || villageId}</span>
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Editable by Super Admin, Verifier, Computer Operator, and Digital Assistant. Sarpanch,
            Secretary &amp; Ward Members are fetched automatically from Local Administration.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="secondary" leftIcon={RefreshCw} onClick={loadData} disabled={loading}>
            Refresh
          </Button>
          <Button type="submit" size="sm" leftIcon={Save} disabled={saving || loading}>
            {saving ? 'Saving to Firebase...' : 'Save About Panchayat'}
          </Button>
        </div>
      </div>

      {notice && (
        <div
          className={`vms-toast-enter flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* 1. Basic Information */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <h4 className="text-sm font-extrabold text-[#14532D]">1. Basic Information</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FieldInput
            label="Panchayat Name"
            value={form.basicInfo.panchayatName}
            onChange={(v) => setNested('basicInfo', 'panchayatName', v)}
          />
          <FieldInput
            label="Geographical Area (in sq.kms)"
            value={form.basicInfo.geographicalAreaSqKm}
            onChange={(v) => setNested('basicInfo', 'geographicalAreaSqKm', v)}
            placeholder="e.g., 9.21"
          />
          <FieldInput
            label="Number of Households"
            value={form.basicInfo.numberOfHouseholds}
            onChange={(v) => setNested('basicInfo', 'numberOfHouseholds', v)}
            placeholder="e.g., 1449"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold text-[#334155]">About Narrative (Optional)</label>
            <textarea
              rows={2}
              value={form.basicInfo.aboutNarrative}
              onChange={(e) => setNested('basicInfo', 'aboutNarrative', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#334155]">Highlights (Optional)</label>
            <textarea
              rows={2}
              value={form.basicInfo.highlights}
              onChange={(e) => setNested('basicInfo', 'highlights', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* 2. Revenue Village Details & Habitation Details */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-[#14532D]">2. Revenue Village Details</h4>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  revenueVillages: [
                    ...prev.revenueVillages,
                    {
                      sno: prev.revenueVillages.length + 1,
                      villageCode: '',
                      villageName: '',
                      confirmRevenueVillage: 'Yes',
                      statusOfRevenueVillage: 'Full',
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#166534] hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>
          <div className="space-y-2">
            {form.revenueVillages.map((rv, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1.4fr_0.8fr_0.8fr_auto] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                <input
                  type="text"
                  placeholder="Code"
                  value={rv.villageCode || ''}
                  onChange={(e) => {
                    const next = [...form.revenueVillages];
                    next[idx] = { ...next[idx], villageCode: e.target.value };
                    setForm((p) => ({ ...p, revenueVillages: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Revenue Village Name"
                  value={rv.villageName || ''}
                  onChange={(e) => {
                    const next = [...form.revenueVillages];
                    next[idx] = { ...next[idx], villageName: e.target.value };
                    setForm((p) => ({ ...p, revenueVillages: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Yes/No"
                  value={rv.confirmRevenueVillage || ''}
                  onChange={(e) => {
                    const next = [...form.revenueVillages];
                    next[idx] = { ...next[idx], confirmRevenueVillage: e.target.value };
                    setForm((p) => ({ ...p, revenueVillages: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Status"
                  value={rv.statusOfRevenueVillage || ''}
                  onChange={(e) => {
                    const next = [...form.revenueVillages];
                    next[idx] = { ...next[idx], statusOfRevenueVillage: e.target.value };
                    setForm((p) => ({ ...p, revenueVillages: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      revenueVillages: p.revenueVillages.filter((_, i) => i !== idx),
                    }))
                  }
                  className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-[#14532D]">3. Habitation Details</h4>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  habitations: [
                    ...prev.habitations,
                    { sno: prev.habitations.length + 1, habitationName: '' },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#166534] hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Habitation
            </button>
          </div>
          <div className="space-y-2">
            {form.habitations.map((hab, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                <span className="w-6 text-center text-xs font-bold text-[#64748B]">{idx + 1}.</span>
                <input
                  type="text"
                  placeholder="Habitation Name"
                  value={hab.habitationName || ''}
                  onChange={(e) => {
                    const next = [...form.habitations];
                    next[idx] = { ...next[idx], habitationName: e.target.value };
                    setForm((p) => ({ ...p, habitations: next }));
                  }}
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      habitations: p.habitations.filter((_, i) => i !== idx),
                    }))
                  }
                  className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Census-Demographic Data (2011 Census) */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
        <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
          <Users className="h-4 w-4" />
          <span>4. Census-Demographic Data (As per 2011 Census)</span>
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                <th className="px-3 py-2">Gender</th>
                <th className="px-3 py-2">Scheduled Caste (SC)</th>
                <th className="px-3 py-2">Scheduled Tribe (ST)</th>
                <th className="px-3 py-2">Others Population</th>
                <th className="px-3 py-2">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {[
                { key: 'male', label: 'Male' },
                { key: 'female', label: 'Female' },
                { key: 'othersGender', label: 'Others' },
                { key: 'total', label: 'Total' },
              ].map((row) => (
                <tr key={row.key}>
                  <td className="px-3 py-2 font-bold text-[#1E293B]">{row.label}</td>
                  {['sc', 'st', 'others', 'total'].map((col) => (
                    <td key={col} className="px-2 py-1.5">
                      <input
                        type="text"
                        value={form.census2011?.[row.key]?.[col] ?? ''}
                        onChange={(e) => setCensusField(row.key, col, e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Live Fetched Local Administration Preview (Sarpanch, Secretary, Ward Members) */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-[#14532D]">
              5. Local Administration (Live Auto-Fetched from Administration Section)
            </h4>
            <p className="text-[11px] text-[#475569]">
              Panchayat Sarpanch, Panchayat Secretary &amp; Ward Member details below are pulled
              automatically from <strong>Administration Management → Village Administration</strong>.
            </p>
          </div>
          <span className="rounded-full bg-[#166534] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
            Live Synced
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
            <p className="font-extrabold text-[#166534]">Panchayat Sarpanch</p>
            {localAdmin.sarpanch ? (
              <div className="mt-1.5 space-y-0.5 text-[#334155]">
                <p><strong>Name:</strong> {localAdmin.sarpanch.fullName}</p>
                <p>
                  <strong>Gender:</strong> {localAdmin.sarpanch.gender || '—'} &bull;{' '}
                  <strong>Caste:</strong> {localAdmin.sarpanch.casteCategory || '—'} &bull;{' '}
                  <strong>Qualification:</strong> {localAdmin.sarpanch.educationQualification || '—'}
                </p>
                <p>
                  <strong>Phone:</strong> {localAdmin.sarpanch.phoneNumber || '—'} &bull;{' '}
                  <strong>Email:</strong> {localAdmin.sarpanch.emailId || '—'}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-[#64748B]">Not configured in Local Administration yet.</p>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
            <p className="font-extrabold text-[#166534]">Panchayat Secretary</p>
            {localAdmin.secretary ? (
              <div className="mt-1.5 space-y-0.5 text-[#334155]">
                <p><strong>Name:</strong> {localAdmin.secretary.fullName}</p>
                <p>
                  <strong>Gender:</strong> {localAdmin.secretary.gender || '—'} &bull;{' '}
                  <strong>Qualification:</strong> {localAdmin.secretary.educationQualification || '—'}
                </p>
                <p>
                  <strong>Phone:</strong> {localAdmin.secretary.phoneNumber || '—'} &bull;{' '}
                  <strong>Email:</strong> {localAdmin.secretary.emailId || '—'}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-[#64748B]">Not configured in Local Administration yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
          <p className="font-extrabold text-[#166534]">
            Ward Members ({localAdmin.wardMembers?.length || 0})
          </p>
          {localAdmin.wardMembers?.length > 0 ? (
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {localAdmin.wardMembers.map((w, i) => (
                <div key={i} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
                  <span className="font-bold text-[#14532D]">Ward {w.wardNumber}:</span>{' '}
                  <span className="font-semibold text-[#1E293B]">{w.fullName}</span>{' '}
                  <span className="text-[11px] text-[#64748B]">
                    ({w.gender || '—'}, {w.casteCategory || '—'}, {w.qualification || '—'})
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[#64748B]">No ward members configured in Local Administration yet.</p>
          )}
        </div>
      </div>

      {/* 6. Panchayat Office Details & 7. Secretariat Details */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
            <Building2 className="h-4 w-4" />
            <span>6. Panchayat Office Details</span>
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FieldInput
              label="Panchayat Office Address"
              value={form.officeDetails.officeAddress}
              onChange={(v) => setNested('officeDetails', 'officeAddress', v)}
            />
            <FieldInput
              label="Phone Number"
              value={form.officeDetails.phoneNumber}
              onChange={(v) => setNested('officeDetails', 'phoneNumber', v)}
            />
            <FieldInput
              label="Email ID"
              value={form.officeDetails.emailId}
              onChange={(v) => setNested('officeDetails', 'emailId', v)}
            />
            <FieldInput
              label="TAN Number"
              value={form.officeDetails.tanNumber}
              onChange={(v) => setNested('officeDetails', 'tanNumber', v)}
            />
            <FieldInput
              label="DDO Code"
              value={form.officeDetails.ddoCode}
              onChange={(v) => setNested('officeDetails', 'ddoCode', v)}
            />
            <FieldInput
              label="GP Building Name"
              value={form.officeDetails.gpBuildingName}
              onChange={(v) => setNested('officeDetails', 'gpBuildingName', v)}
            />
            <FieldInput
              label="GP Office Latitude"
              value={form.officeDetails.gpOfficeLatitude}
              onChange={(v) => setNested('officeDetails', 'gpOfficeLatitude', v)}
            />
            <FieldInput
              label="GP Office Longitude"
              value={form.officeDetails.gpOfficeLongitude}
              onChange={(v) => setNested('officeDetails', 'gpOfficeLongitude', v)}
            />
            <FieldInput
              label="Own / Rental"
              value={form.officeDetails.ownershipType}
              onChange={(v) => setNested('officeDetails', 'ownershipType', v)}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-[#14532D]">7. Secretariat Details</h4>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  secretariatDetails: [
                    ...prev.secretariatDetails,
                    {
                      sno: prev.secretariatDetails.length + 1,
                      secretariatCode: '',
                      secretariatName: '',
                      buildingOwnership: 'Own',
                      rentPerMonth: '0',
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#166534] hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Secretariat
            </button>
          </div>
          <div className="space-y-2">
            {form.secretariatDetails.map((sec, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1.5fr_0.8fr_0.7fr_auto] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                <input
                  type="text"
                  placeholder="Code"
                  value={sec.secretariatCode || ''}
                  onChange={(e) => {
                    const next = [...form.secretariatDetails];
                    next[idx] = { ...next[idx], secretariatCode: e.target.value };
                    setForm((p) => ({ ...p, secretariatDetails: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Name of Secretariat"
                  value={sec.secretariatName || ''}
                  onChange={(e) => {
                    const next = [...form.secretariatDetails];
                    next[idx] = { ...next[idx], secretariatName: e.target.value };
                    setForm((p) => ({ ...p, secretariatDetails: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Ownership"
                  value={sec.buildingOwnership || ''}
                  onChange={(e) => {
                    const next = [...form.secretariatDetails];
                    next[idx] = { ...next[idx], buildingOwnership: e.target.value };
                    setForm((p) => ({ ...p, secretariatDetails: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Rent/mo"
                  value={sec.rentPerMonth ?? ''}
                  onChange={(e) => {
                    const next = [...form.secretariatDetails];
                    next[idx] = { ...next[idx], rentPerMonth: e.target.value };
                    setForm((p) => ({ ...p, secretariatDetails: next }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      secretariatDetails: p.secretariatDetails.filter((_, i) => i !== idx),
                    }))
                  }
                  className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 8. Educational & Healthcare Facilities */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
              <GraduationCap className="h-4 w-4" />
              <span>8A. Educational Institutions</span>
            </h4>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  infrastructure: {
                    ...prev.infrastructure,
                    educationalInstitutions: [
                      ...prev.infrastructure.educationalInstitutions,
                      {
                        sno: prev.infrastructure.educationalInstitutions.length + 1,
                        category: 'Primary Schools',
                        maintainedBy: 'Government',
                        institutionName: '',
                      },
                    ],
                  },
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#166534] hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Institution
            </button>
          </div>
          <div className="space-y-2">
            {form.infrastructure.educationalInstitutions.map((edu, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_0.9fr_1.4fr_auto] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                <input
                  type="text"
                  placeholder="Category"
                  value={edu.category || ''}
                  onChange={(e) => {
                    const next = [...form.infrastructure.educationalInstitutions];
                    next[idx] = { ...next[idx], category: e.target.value };
                    setForm((p) => ({
                      ...p,
                      infrastructure: { ...p.infrastructure, educationalInstitutions: next },
                    }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Maintained By"
                  value={edu.maintainedBy || ''}
                  onChange={(e) => {
                    const next = [...form.infrastructure.educationalInstitutions];
                    next[idx] = { ...next[idx], maintainedBy: e.target.value };
                    setForm((p) => ({
                      ...p,
                      infrastructure: { ...p.infrastructure, educationalInstitutions: next },
                    }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Name of Institution"
                  value={edu.institutionName || ''}
                  onChange={(e) => {
                    const next = [...form.infrastructure.educationalInstitutions];
                    next[idx] = { ...next[idx], institutionName: e.target.value };
                    setForm((p) => ({
                      ...p,
                      infrastructure: { ...p.infrastructure, educationalInstitutions: next },
                    }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      infrastructure: {
                        ...p.infrastructure,
                        educationalInstitutions: p.infrastructure.educationalInstitutions.filter(
                          (_, i) => i !== idx
                        ),
                      },
                    }))
                  }
                  className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
              <HeartPulse className="h-4 w-4" />
              <span>8B. HealthCare Facilities</span>
            </h4>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  infrastructure: {
                    ...prev.infrastructure,
                    healthcareFacilities: [
                      ...prev.infrastructure.healthcareFacilities,
                      {
                        sno: prev.infrastructure.healthcareFacilities.length + 1,
                        facilityType: 'Sub-Center',
                        maintainedBy: 'Government',
                        facilityName: '',
                      },
                    ],
                  },
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#166534] hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Health Facility
            </button>
          </div>
          <div className="space-y-2">
            {form.infrastructure.healthcareFacilities.map((hf, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_0.9fr_1.4fr_auto] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                <input
                  type="text"
                  placeholder="Healthcare Facility"
                  value={hf.facilityType || ''}
                  onChange={(e) => {
                    const next = [...form.infrastructure.healthcareFacilities];
                    next[idx] = { ...next[idx], facilityType: e.target.value };
                    setForm((p) => ({
                      ...p,
                      infrastructure: { ...p.infrastructure, healthcareFacilities: next },
                    }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Maintained By"
                  value={hf.maintainedBy || ''}
                  onChange={(e) => {
                    const next = [...form.infrastructure.healthcareFacilities];
                    next[idx] = { ...next[idx], maintainedBy: e.target.value };
                    setForm((p) => ({
                      ...p,
                      infrastructure: { ...p.infrastructure, healthcareFacilities: next },
                    }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Name of Facility"
                  value={hf.facilityName || ''}
                  onChange={(e) => {
                    const next = [...form.infrastructure.healthcareFacilities];
                    next[idx] = { ...next[idx], facilityName: e.target.value };
                    setForm((p) => ({
                      ...p,
                      infrastructure: { ...p.infrastructure, healthcareFacilities: next },
                    }));
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      infrastructure: {
                        ...p.infrastructure,
                        healthcareFacilities: p.infrastructure.healthcareFacilities.filter(
                          (_, i) => i !== idx
                        ),
                      },
                    }))
                  }
                  className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 9. Water Supply, Sanitation, Transportation, Electricity, Communication */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-5">
        <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
          <Droplets className="h-4 w-4" />
          <span>9. Water Supply, Sanitation, Transportation, Electricity &amp; Communication</span>
        </h4>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#166534]">Water Supply Sources</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <FieldInput label="Wells" value={form.infrastructure.waterSupply.wells} onChange={(v) => setInfraField('waterSupply', 'wells', v)} />
              <FieldInput label="Borewells / Handpumps" value={form.infrastructure.waterSupply.borewellsHandpumps} onChange={(v) => setInfraField('waterSupply', 'borewellsHandpumps', v)} />
              <FieldInput label="Pipelines (In kms)" value={form.infrastructure.waterSupply.pipelinesKm} onChange={(v) => setInfraField('waterSupply', 'pipelinesKm', v)} />
              <FieldInput label="OHSR" value={form.infrastructure.waterSupply.ohsr} onChange={(v) => setInfraField('waterSupply', 'ohsr', v)} />
              <FieldInput label="CPWS" value={form.infrastructure.waterSupply.cpws} onChange={(v) => setInfraField('waterSupply', 'cpws', v)} />
              <FieldInput label="PWS" value={form.infrastructure.waterSupply.pws} onChange={(v) => setInfraField('waterSupply', 'pws', v)} />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#166534]">Sanitation and Facilities</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <FieldInput label="Individual Toilets" value={form.infrastructure.sanitation.individualToilets} onChange={(v) => setInfraField('sanitation', 'individualToilets', v)} />
              <FieldInput label="Community Toilets" value={form.infrastructure.sanitation.communityToilets} onChange={(v) => setInfraField('sanitation', 'communityToilets', v)} />
              <FieldInput label="Solid Wealth Processing" value={form.infrastructure.sanitation.solidWasteProcessingCentre} onChange={(v) => setInfraField('sanitation', 'solidWasteProcessingCentre', v)} />
              <FieldInput label="Non Operational" value={form.infrastructure.sanitation.nonOperational} onChange={(v) => setInfraField('sanitation', 'nonOperational', v)} />
              <FieldInput label="Drains (In kms)" value={form.infrastructure.sanitation.drainsKm} onChange={(v) => setInfraField('sanitation', 'drainsKm', v)} />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#166534]">Transportation Facilities</p>
            <div className="grid grid-cols-2 gap-2.5">
              <FieldInput label="CC Roads" value={form.infrastructure.transportation.ccRoads} onChange={(v) => setInfraField('transportation', 'ccRoads', v)} />
              <FieldInput label="BT Roads" value={form.infrastructure.transportation.btRoads} onChange={(v) => setInfraField('transportation', 'btRoads', v)} />
              <FieldInput label="Earthen / Metal" value={form.infrastructure.transportation.earthenMetalRoads} onChange={(v) => setInfraField('transportation', 'earthenMetalRoads', v)} />
              <FieldInput label="Public Transport Availability" value={form.infrastructure.transportation.publicTransportationAvailability} onChange={(v) => setInfraField('transportation', 'publicTransportationAvailability', v)} />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#166534]">
              <Zap className="h-3.5 w-3.5" />
              <span>Electricity &amp; Communication</span>
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <FieldInput label="Electric Poles" value={form.infrastructure.electricity.electricPoles} onChange={(v) => setInfraField('electricity', 'electricPoles', v)} />
              <FieldInput label="Street Lights" value={form.infrastructure.electricity.streetLights} onChange={(v) => setInfraField('electricity', 'streetLights', v)} />
              <FieldInput label="Third Wire Lighting" value={form.infrastructure.electricity.thirdWireStreetLighting} onChange={(v) => setInfraField('electricity', 'thirdWireStreetLighting', v)} />
              <FieldInput label="CCMS Box" value={form.infrastructure.electricity.ccmsBox} onChange={(v) => setInfraField('electricity', 'ccmsBox', v)} />
              <FieldInput label="Post Office" value={form.infrastructure.communication.postOffice} onChange={(v) => setInfraField('communication', 'postOffice', v)} />
              <FieldInput label="Mobile Coverage" value={form.infrastructure.communication.mobileNetworkCoverage} onChange={(v) => setInfraField('communication', 'mobileNetworkCoverage', v)} />
              <FieldInput label="Internet Access" value={form.infrastructure.communication.internetAccess} onChange={(v) => setInfraField('communication', 'internetAccess', v)} />
              <FieldInput label="Cell Towers" value={form.infrastructure.communication.cellTowers} onChange={(v) => setInfraField('communication', 'cellTowers', v)} />
            </div>
          </div>
        </div>
      </div>

      {/* 10. Agriculture, Income, Employment & Social/Cultural */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3 lg:col-span-4">
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
            <Sprout className="h-4 w-4" />
            <span>10. Agriculture &amp; Employment</span>
          </h4>
          <div className="space-y-2.5">
            <FieldInput
              label="Major Crops"
              value={form.agricultureEmployment.majorCrops}
              onChange={(v) => setNested('agricultureEmployment', 'majorCrops', v)}
            />
            <FieldInput
              label="Total Wage Seekers"
              value={form.agricultureEmployment.totalWageSeekers}
              onChange={(v) => setNested('agricultureEmployment', 'totalWageSeekers', v)}
            />
            <FieldInput
              label="Number of Job Cards"
              value={form.agricultureEmployment.numberOfJobCards}
              onChange={(v) => setNested('agricultureEmployment', 'numberOfJobCards', v)}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3 lg:col-span-8">
          <h4 className="text-sm font-extrabold text-[#14532D]">
            11. Social, Cultural, Welfare &amp; Environmental Information
          </h4>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <FieldInput label="Hindu" value={form.socialCultural.hindu} onChange={(v) => setNested('socialCultural', 'hindu', v)} />
            <FieldInput label="Muslim" value={form.socialCultural.muslim} onChange={(v) => setNested('socialCultural', 'muslim', v)} />
            <FieldInput label="Christian" value={form.socialCultural.christian} onChange={(v) => setNested('socialCultural', 'christian', v)} />
            <FieldInput label="Others" value={form.socialCultural.othersReligion} onChange={(v) => setNested('socialCultural', 'othersReligion', v)} />
            <FieldInput label="Community Centres" value={form.socialCultural.communityCentres} onChange={(v) => setNested('socialCultural', 'communityCentres', v)} />
            <FieldInput label="Historic Sites" value={form.socialCultural.historicSites} onChange={(v) => setNested('socialCultural', 'historicSites', v)} />
            <FieldInput label="Festivals Celebrated" value={form.socialCultural.festivalsCelebrated} onChange={(v) => setNested('socialCultural', 'festivalsCelebrated', v)} />
            <FieldInput label="Languages Spoken" value={form.socialCultural.languagesSpoken} onChange={(v) => setNested('socialCultural', 'languagesSpoken', v)} />
            <FieldInput label="Self Help Groups" value={form.socialCultural.selfHelpGroups} onChange={(v) => setNested('socialCultural', 'selfHelpGroups', v)} />
            <FieldInput label="Registered Women" value={form.socialCultural.registeredWomen} onChange={(v) => setNested('socialCultural', 'registeredWomen', v)} />
            <FieldInput label="Youth Clubs" value={form.socialCultural.youthClubs} onChange={(v) => setNested('socialCultural', 'youthClubs', v)} />
            <FieldInput label="Forest Area (sq.kms)" value={form.socialCultural.forestAreaSqKm} onChange={(v) => setNested('socialCultural', 'forestAreaSqKm', v)} />
            <FieldInput label="Rivers / Water Bodies (sq.kms)" value={form.socialCultural.riversWaterBodiesSqKm} onChange={(v) => setNested('socialCultural', 'riversWaterBodiesSqKm', v)} />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="md" leftIcon={Save} disabled={saving || loading}>
          {saving ? 'Saving to Firebase...' : 'Save About Panchayat Profile'}
        </Button>
      </div>
    </form>
  );
}

export default AboutPanchayatEditor;
