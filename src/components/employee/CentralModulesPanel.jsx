import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import {
  deleteCentralModuleRecord,
  fetchCentralModuleRecords,
  saveCentralModuleRecord,
  saveEducationRecordFormData,
} from '../../services/portalApiService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';

const MODULE_TABS = [
  { key: 'panchayat_info', label: 'Panchayat Profiles', dept: 'Panchayat' },
  { key: 'citizen_services', label: 'Citizen Services', dept: 'General' },
  { key: 'government_schemes', label: 'Government Schemes', dept: 'Welfare' },
  { key: 'grievances_info', label: 'Public Grievances', dept: 'Panchayat' },
  { key: 'infrastructure', label: 'Development & Infrastructure', dept: 'Infrastructure' },
  { key: 'education', label: 'Education', dept: 'Education' },
  { key: 'health', label: 'Health & Sanitation', dept: 'Health' },
  { key: 'agriculture', label: 'Agriculture & Crops', dept: 'Agriculture' },
  { key: 'animal_husbandry', label: 'Animal Husbandry', dept: 'Animal Husbandry' },
  { key: 'welfare', label: 'Welfare Programmes', dept: 'Welfare' },
];

export function CentralModulesPanel({ employee, initialModule = null }) {
  const roleDef = employee?.roleDef;

  const visibleModules = useMemo(() => {
    const allowedDepts = roleDef?.allowedDepartments;
    if (!Array.isArray(allowedDepts) || allowedDepts.length === 0) return MODULE_TABS;
    const set = new Set([...allowedDepts, ...(employee?.department ? [employee.department] : [])].map((d) => d.toLowerCase()));
    return MODULE_TABS.filter((m) => set.has(m.dept.toLowerCase()) || m.key === 'government_schemes');
  }, [roleDef?.allowedDepartments, employee?.department]);

  const [activeModule, setActiveModule] = useState(
    () =>
      (initialModule && visibleModules.some((m) => m.key === initialModule)
        ? initialModule
        : visibleModules[0]?.key) || 'panchayat_info'
  );
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [alert, setAlert] = useState(null);

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [scopeLevel, setScopeLevel] = useState(
    roleDef?.scopeLevel === 'state' ? 'state' : roleDef?.scopeLevel || 'village'
  );
  const [districtId, setDistrictId] = useState(employee?.districtId || '');
  const [mandalId, setMandalId] = useState(employee?.mandalId || '');
  const [villageId, setVillageId] = useState(employee?.villageId || employee?.panchayatId || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [benefits, setBenefits] = useState('');
  const [requiredDocuments, setRequiredDocuments] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [officePhone, setOfficePhone] = useState('');
  const [facilityType, setFacilityType] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [establishedYear, setEstablishedYear] = useState('');
  const [managementType, setManagementType] = useState('');
  const [medium, setMedium] = useState('');
  const [classesOffered, setClassesOffered] = useState('');
  const [studentStrength, setStudentStrength] = useState('');
  const [headName, setHeadName] = useState('');
  const [timings, setTimings] = useState('');
  const [amenities, setAmenities] = useState('');
  const [existingPhotos, setExistingPhotos] = useState([]);
  const [newPhotoFiles, setNewPhotoFiles] = useState([]);
  const [publishDirectly, setPublishDirectly] = useState(true);
  const [saving, setSaving] = useState(false);

  const lockDistrict = Boolean(roleDef && roleDef.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(
    roleDef && ['mandal', 'village'].includes(roleDef.scopeLevel) && employee?.mandalId
  );
  const lockVillage = Boolean(
    roleDef && roleDef.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

  useEffect(() => {
    if (visibleModules.length > 0 && !visibleModules.some((m) => m.key === activeModule)) {
      setActiveModule(visibleModules[0].key);
    }
  }, [visibleModules, activeModule]);

  useEffect(() => {
    getDistricts()
      .then((res) => setDistricts(res.items || []))
      .catch(() => setDistricts([]));
  }, []);

  useEffect(() => {
    if (!districtId) {
      setMandals([]);
      return;
    }
    getMandalsByDistrict(districtId)
      .then((res) => setMandals(res.items || []))
      .catch(() => setMandals([]));
  }, [districtId]);

  useEffect(() => {
    if (!districtId || !mandalId) {
      setVillages([]);
      return;
    }
    getPanchayatsByMandal(districtId, mandalId)
      .then((res) => setVillages(res.items || []))
      .catch(() => setVillages([]));
  }, [districtId, mandalId]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchCentralModuleRecords(activeModule, search);
      setRecords(list);
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeModule, search]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const currentMeta = MODULE_TABS.find((m) => m.key === activeModule) || MODULE_TABS[0];

  const openEditor = (rec = null) => {
    setEditing(rec);
    setScopeLevel(rec?.scopeLevel || (roleDef?.scopeLevel === 'state' ? 'village' : roleDef?.scopeLevel || 'village'));
    if (rec?.districtId) setDistrictId(rec.districtId);
    if (rec?.mandalId) setMandalId(rec.mandalId);
    if (rec?.villageId || rec?.panchayatId) setVillageId(rec.villageId || rec.panchayatId);
    setTitle(rec?.title || rec?.serviceName || rec?.schemeName || rec?.name || '');
    setDescription(rec?.description || '');
    setEligibility(rec?.eligibility || '');
    setBenefits(rec?.benefits || '');
    setRequiredDocuments(rec?.requiredDocuments || '');
    setOfficialUrl(rec?.officialUrl || '');
    setOfficeAddress(rec?.officeAddress || '');
    setOfficePhone(rec?.officePhone || '');
    setFacilityType(rec?.facilityType || '');
    setSchoolCode(rec?.schoolCode || '');
    setEstablishedYear(rec?.establishedYear || '');
    setManagementType(rec?.managementType || '');
    setMedium(rec?.medium || '');
    setClassesOffered(rec?.classesOffered || '');
    setStudentStrength(rec?.studentStrength || '');
    setHeadName(rec?.headName || '');
    setTimings(rec?.timings || '');
    setAmenities(Array.isArray(rec?.amenities) ? rec.amenities.join(', ') : rec?.amenities || '');
    setExistingPhotos(Array.isArray(rec?.photos) ? rec.photos : []);
    setNewPhotoFiles([]);
    setPublishDirectly(rec ? rec.status !== 'draft' : true);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      if (activeModule === 'education') {
        const fd = new FormData();
        if (editing?.recordId) fd.append('recordId', editing.recordId);
        fd.append('scopeLevel', scopeLevel);
        if (districtId) fd.append('districtId', districtId);
        if (mandalId) fd.append('mandalId', mandalId);
        if (villageId) fd.append('villageId', villageId);
        fd.append('facilityType', facilityType || 'School');
        fd.append('title', title);
        fd.append('description', description);
        if (schoolCode) fd.append('schoolCode', schoolCode);
        if (establishedYear) fd.append('establishedYear', establishedYear);
        if (managementType) fd.append('managementType', managementType);
        if (medium) fd.append('medium', medium);
        if (classesOffered) fd.append('classesOffered', classesOffered);
        if (studentStrength) fd.append('studentStrength', studentStrength);
        if (headName) fd.append('headName', headName);
        if (timings) fd.append('timings', timings);
        if (amenities) fd.append('amenities', amenities);
        if (officeAddress) fd.append('officeAddress', officeAddress);
        if (officePhone) fd.append('officePhone', officePhone);
        if (officialUrl) fd.append('officialUrl', officialUrl);
        fd.append('existingPhotosJson', JSON.stringify(existingPhotos));
        fd.append('publishDirectly', String(publishDirectly));
        newPhotoFiles.forEach((f) => fd.append('photos', f));
        await saveEducationRecordFormData(fd);
      } else {
        await saveCentralModuleRecord(activeModule, {
          recordId: editing?.recordId,
          scopeLevel,
          districtId,
          mandalId,
          villageId,
          department: currentMeta.dept,
          title,
          description,
          eligibility,
          benefits,
          requiredDocuments,
          officialUrl,
          officeAddress,
          officePhone,
          publishDirectly,
        });
      }
      setModalOpen(false);
      setAlert({
        type: 'success',
        text: `Saved "${title}" under ${currentMeta.label}.`,
      });
      loadRecords();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    try {
      await deleteCentralModuleRecord(activeModule, rec.recordId);
      setRecords((prev) => prev.filter((item) => item.recordId !== rec.recordId));
      setAlert({ type: 'success', text: `Deleted "${rec.title || rec.recordId}".` });
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    }
  };

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                Centralized Citizen &amp; Village Data Modules
              </h2>
              <p className="text-xs text-[#64748B]">
                Manage Panchayat info, Citizen Services, Government Schemes, Grievances,
                Development, Education, Health, Agriculture, and Animal Husbandry in Firebase RTDB.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadRecords}>
              Refresh
            </Button>
            {roleDef?.canUpload && employee?.officeStatus !== 'relieved' && (
              <Button size="sm" leftIcon={Plus} onClick={() => openEditor(null)}>
                Add Record
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-4">
          {visibleModules.map((mod) => (
            <button
              key={mod.key}
              type="button"
              onClick={() => setActiveModule(mod.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeModule === mod.key
                  ? 'bg-[#166534] text-white'
                  : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#166534]'
              }`}
            >
              {mod.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${currentMeta.label.toLowerCase()}...`}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#1E293B]"
          />
        </div>
      </div>

      {alert && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            alert.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <Loading label={`Loading ${currentMeta.label.toLowerCase()}...`} />
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-xs text-[#64748B]">
          No {currentMeta.label.toLowerCase()} entries found within your scope yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {records.map((rec) => (
            <article
              key={rec.recordId}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                    {rec.status || 'published'}
                  </span>
                  <span className="text-[11px] font-mono text-[#64748B]">{rec.recordId}</span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-[#1E293B]">
                  {rec.title || rec.serviceName || rec.schemeName || rec.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-[#475569]">{rec.description}</p>
                <p className="mt-2 text-[11px] text-[#64748B]">
                  {[rec.villageName || rec.villageId, rec.mandalName || rec.mandalId, rec.districtName || rec.districtId]
                    .filter(Boolean)
                    .join(' > ') || 'Andhra Pradesh'}
                </p>
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => openEditor(rec)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:border-[#166534] cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                {roleDef?.canDeleteAny && (
                  <button
                    type="button"
                    onClick={() => handleDelete(rec)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <h3 className="text-base font-bold text-[#1E293B]">
                {editing ? `Edit ${currentMeta.label}` : `Add ${currentMeta.label}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-4">
              {roleDef?.scopeLevel !== 'village' && (
                <select
                  value={scopeLevel}
                  onChange={(e) => setScopeLevel(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold"
                >
                  <option value="village">Village / Panchayat Specific</option>
                  {['state', 'district', 'mandal'].includes(roleDef?.scopeLevel) && (
                    <option value="mandal">Mandal Level</option>
                  )}
                  {['state', 'district'].includes(roleDef?.scopeLevel) && (
                    <option value="district">District Level</option>
                  )}
                  {roleDef?.scopeLevel === 'state' && (
                    <option value="state">Statewide (Andhra Pradesh)</option>
                  )}
                </select>
              )}

              {scopeLevel !== 'state' && roleDef?.scopeLevel !== 'village' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select
                    value={districtId}
                    disabled={lockDistrict}
                    onChange={(e) => {
                      setDistrictId(e.target.value);
                      setMandalId('');
                      setVillageId('');
                    }}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs disabled:bg-slate-100"
                  >
                    <option value="">District</option>
                    {districts.map((d) => (
                      <option key={d.districtId} value={d.districtId}>
                        {d.districtName}
                      </option>
                    ))}
                  </select>

                  {scopeLevel !== 'district' && (
                    <select
                      value={mandalId}
                      disabled={lockMandal || !districtId}
                      onChange={(e) => {
                        setMandalId(e.target.value);
                        setVillageId('');
                      }}
                      className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs disabled:bg-slate-100"
                    >
                      <option value="">Mandal</option>
                      {mandals.map((m) => (
                        <option key={m.mandalId} value={m.mandalId}>
                          {m.mandalName}
                        </option>
                      ))}
                    </select>
                  )}

                  {scopeLevel === 'village' && (
                    <select
                      value={villageId}
                      disabled={lockVillage || !mandalId}
                      onChange={(e) => setVillageId(e.target.value)}
                      className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs disabled:bg-slate-100"
                    >
                      <option value="">Village / Panchayat</option>
                      {villages.map((v) => (
                        <option key={v.panchayatId} value={v.panchayatId}>
                          {v.panchayatName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#1E293B]">Title / Name *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B]">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-xs"
                />
              </div>

              {['citizen_services', 'government_schemes', 'welfare', 'agriculture'].includes(
                activeModule
              ) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Eligibility Criteria</label>
                    <input
                      type="text"
                      value={eligibility}
                      onChange={(e) => setEligibility(e.target.value)}
                      placeholder="Eligibility criteria (optional)"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Benefits / Coverage</label>
                    <input
                      type="text"
                      value={benefits}
                      onChange={(e) => setBenefits(e.target.value)}
                      placeholder="Benefits / Coverage (optional)"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Required Documents</label>
                    <input
                      type="text"
                      value={requiredDocuments}
                      onChange={(e) => setRequiredDocuments(e.target.value)}
                      placeholder="Required documents (optional)"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Official Portal URL</label>
                    <input
                      type="url"
                      value={officialUrl}
                      onChange={(e) => setOfficialUrl(e.target.value)}
                      placeholder="Official URL (https://...)"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              {activeModule === 'education' && (
                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Facility Category *</label>
                      <select
                        required
                        value={facilityType}
                        onChange={(e) => setFacilityType(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Select --</option>
                        <option value="School">School (Primary / High / Model School)</option>
                        <option value="Library">Library / Reading Room</option>
                        <option value="Anganwadi">Anganwadi Center</option>
                        <option value="College">Junior / Degree College</option>
                        <option value="Other Education Facility">Other Education Facility</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">School / UDISE Code</label>
                      <input
                        type="text"
                        value={schoolCode}
                        onChange={(e) => setSchoolCode(e.target.value)}
                        placeholder="e.g., 2814..."
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Management Type</label>
                      <input
                        type="text"
                        value={managementType}
                        onChange={(e) => setManagementType(e.target.value)}
                        placeholder="e.g., Government / ZPHS / MPPS"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Medium / Language</label>
                      <input
                        type="text"
                        value={medium}
                        onChange={(e) => setMedium(e.target.value)}
                        placeholder="e.g., English & Telugu"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Classes / Facilities</label>
                      <input
                        type="text"
                        value={classesOffered}
                        onChange={(e) => setClassesOffered(e.target.value)}
                        placeholder="e.g., Classes 1 to 10 or Public Lending"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Students / Books Capacity</label>
                      <input
                        type="text"
                        value={studentStrength}
                        onChange={(e) => setStudentStrength(e.target.value)}
                        placeholder="e.g., 320 Students / 4,500 Books"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Established Year</label>
                      <input
                        type="text"
                        value={establishedYear}
                        onChange={(e) => setEstablishedYear(e.target.value)}
                        placeholder="e.g., 1984"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Timings</label>
                      <input
                        type="text"
                        value={timings}
                        onChange={(e) => setTimings(e.target.value)}
                        placeholder="e.g., 09:00 AM – 04:00 PM"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Headmaster / Librarian</label>
                      <input
                        type="text"
                        value={headName}
                        onChange={(e) => setHeadName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Contact Phone</label>
                      <input
                        type="text"
                        value={officePhone}
                        onChange={(e) => setOfficePhone(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={officeAddress}
                    onChange={(e) => setOfficeAddress(e.target.value)}
                    placeholder="Location / Street Address"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={amenities}
                    onChange={(e) => setAmenities(e.target.value)}
                    placeholder="Facilities available (comma separated: Digital Classrooms, Library, Playground, Drinking Water)"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                  <div className="space-y-2 rounded-xl border border-[#CBD5E1] bg-white p-3">
                    <label className="block text-xs font-bold text-[#14532D]">
                      Upload Photos (Single or Multiple — multiple photos render as Carousel)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => setNewPhotoFiles(Array.from(e.target.files || []))}
                      className="block w-full text-xs text-[#475569]"
                    />
                    {newPhotoFiles.length > 0 && (
                      <p className="text-[11px] font-semibold text-[#166534]">
                        {newPhotoFiles.length} new photo(s) queued for Google Drive upload
                      </p>
                    )}
                    {existingPhotos.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 pt-2">
                        {existingPhotos.map((p, idx) => (
                          <div key={p.photoId || idx} className="relative overflow-hidden rounded-lg border border-[#E2E8F0]">
                            <img src={p.imageUrl} alt="" className="h-16 w-full object-cover" />
                            <button
                              type="button"
                              onClick={() =>
                                setExistingPhotos((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute right-1 top-1 rounded bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeModule === 'panchayat_info' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Panchayat Office Address</label>
                    <input
                      type="text"
                      value={officeAddress}
                      onChange={(e) => setOfficeAddress(e.target.value)}
                      placeholder="Panchayat Office Address"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Official Office Phone</label>
                    <input
                      type="text"
                      value={officePhone}
                      onChange={(e) => setOfficePhone(e.target.value)}
                      placeholder="Official Office Phone"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#166534] cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishDirectly}
                  onChange={(e) => setPublishDirectly(e.target.checked)}
                />
                <span>Publish Directly to Public Portal (live immediately under ID: {employee?.employeeId})</span>
              </label>

              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Record'}
                </Button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}
    </section>
  );
}
