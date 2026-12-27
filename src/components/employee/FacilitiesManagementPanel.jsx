import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Images,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import {
  deleteEmployeeFacilityApi,
  fetchEmployeeFacilities,
  saveEmployeeFacilityFormData,
} from '../../services/portalApiService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import { FacilityPhotoCarousel } from '../common/FacilityPhotoCarousel';

const CATEGORY_DEFINITIONS = {
  education: {
    key: 'education',
    label: 'Schools & Education',
    subTypes: ['School', 'Library', 'Anganwadi', 'College', 'Other Education Facility'],
    codeLabel: 'School / UDISE Code',
    capacityLabel: 'Student / Book Strength',
    headLabel: 'Headmaster / Librarian / Coordinator',
    amenitiesPlaceholder: 'Digital Classrooms, Library, Mid-Day Meal, Computer Lab, Playground, Drinking Water',
  },
  water_resources: {
    key: 'water_resources',
    label: 'Water Resources',
    subTypes: ['Overhead Storage Tank (OHSR)', 'Drinking Water Scheme', 'Pond / Cheruvu', 'Canal / Irrigation', 'Borewell / RWS Point'],
    codeLabel: 'Scheme / Asset ID',
    capacityLabel: 'Storage / Supply Capacity',
    headLabel: 'RWS Operator / In-Charge',
    amenitiesPlaceholder: 'Chlorination Unit, Pipeline Network, Daily Morning Supply, Motor Pump',
  },
  agriculture: {
    key: 'agriculture',
    label: 'Agriculture',
    subTypes: ['Rythu Bharosa Kendra (RBK)', 'Soil Testing Lab', 'Seed & Fertilizer Center', 'Custom Hiring Center', 'Warehouse / Godown'],
    codeLabel: 'Center / RBK Code',
    capacityLabel: 'Beneficiary / Storage Capacity',
    headLabel: 'Village Agriculture Assistant / Officer',
    amenitiesPlaceholder: 'e-Crop Desk, Soil Testing Kit, Input Distribution, Farmer Kiosk',
  },
  horticulture: {
    key: 'horticulture',
    label: 'Horticulture',
    subTypes: ['Plant Nursery', 'Micro-Irrigation Unit', 'Horticulture Demonstration Farm', 'Fruit / Vegetable Market Yard'],
    codeLabel: 'Nursery / Unit Code',
    capacityLabel: 'Area / Sapling Capacity',
    headLabel: 'Village Horticulture Assistant / In-Charge',
    amenitiesPlaceholder: 'Shade Net, Drip Irrigation Support, Sapling Bank, Cold Storage',
  },
  animal_husbandry: {
    key: 'animal_husbandry',
    label: 'Animal Husbandry',
    subTypes: ['Veterinary Hospital / Dispensary', 'Gopalmitra Center', 'Dairy / Milk Collection Center', 'Livestock Vaccination Camp'],
    codeLabel: 'Center Code',
    capacityLabel: 'Livestock / Daily Capacity',
    headLabel: 'Veterinary Doctor / AHA',
    amenitiesPlaceholder: 'Vaccination Storage, Artificial Insemination, Emergency Care, Fodder Support',
  },
  health: {
    key: 'health',
    label: 'Health & Sanitation',
    subTypes: ['Primary Health Center (PHC)', 'Village Health Clinic', 'Sub-Center', 'Sanitation / Waste Management Unit', 'Medical Store / Pharmacy'],
    codeLabel: 'Health Facility ID',
    capacityLabel: 'Beds / Daily OPD Capacity',
    headLabel: 'Medical Officer / ANM / ASHA Coordinator',
    amenitiesPlaceholder: 'OPD Consultation, Maternal Care, Lab Tests, Immunization, First Aid',
  },
  infrastructure: {
    key: 'infrastructure',
    label: 'Infrastructure',
    subTypes: ['Panchayat / Community Hall', 'Village Road / Bridge', 'Bus Stand / Transport Shelter', 'Rythu Bazar / Market', 'Playground / Park', 'Street Lighting Grid'],
    codeLabel: 'Work / Asset ID',
    capacityLabel: 'Seating / Length / Dimensions',
    headLabel: 'Engineering Assistant / Custodian',
    amenitiesPlaceholder: 'Wheelchair Access, Solar Lighting, Parking, Public Restrooms',
  },
  other_facilities: {
    key: 'other_facilities',
    label: 'Other Basic & Important Facilities',
    subTypes: ['Post Office', 'Fair Price / Ration Shop', 'Bank / ATM Branch', 'Grama Sachivalayam Building', 'Common Service Center (CSC)', 'Other Essential Facility'],
    codeLabel: 'Shop / Branch / Office Code',
    capacityLabel: 'Service Desk / Card Holders',
    headLabel: 'Dealer / Branch Manager / Operator',
    amenitiesPlaceholder: 'Biometric POS, Public Waiting Area, Digital Payments, Drinking Water',
  },
};

export function FacilitiesManagementPanel({ employee, initialCategory = 'education' }) {
  const roleDef = employee?.roleDef;
  const catMeta = CATEGORY_DEFINITIONS[initialCategory] || CATEGORY_DEFINITIONS.education;

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [alert, setAlert] = useState(null);

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [scopeLevel, setScopeLevel] = useState(roleDef?.scopeLevel === 'state' ? 'village' : roleDef?.scopeLevel || 'village');
  const [districtId, setDistrictId] = useState(employee?.districtId || '');
  const [mandalId, setMandalId] = useState(employee?.mandalId || '');
  const [villageId, setVillageId] = useState(employee?.villageId || employee?.panchayatId || '');

  const [facilityType, setFacilityType] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [establishedYear, setEstablishedYear] = useState('');
  const [managementType, setManagementType] = useState('');
  const [medium, setMedium] = useState('');
  const [classesOffered, setClassesOffered] = useState('');
  const [capacity, setCapacity] = useState('');
  const [headName, setHeadName] = useState('');
  const [timings, setTimings] = useState('');
  const [amenities, setAmenities] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [officePhone, setOfficePhone] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [publishDirectly, setPublishDirectly] = useState(true);

  // User Choice: 'none' | 'single' | 'multiple'
  const [photoChoice, setPhotoChoice] = useState('single');
  const [existingPhotos, setExistingPhotos] = useState([]);
  const [newPhotoFiles, setNewPhotoFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  const lockDistrict = Boolean(roleDef && roleDef.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(
    roleDef && ['mandal', 'village'].includes(roleDef.scopeLevel) && employee?.mandalId
  );
  const lockVillage = Boolean(
    roleDef && roleDef.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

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
      const list = await fetchEmployeeFacilities({
        categoryKey: catMeta.key,
        search,
      });
      setRecords(list);
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Unable to load facility records.' });
    } finally {
      setLoading(false);
    }
  }, [catMeta.key, search]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const openEditor = (rec = null) => {
    setEditing(rec);
    setScopeLevel(rec?.scopeLevel || (roleDef?.scopeLevel === 'state' ? 'village' : roleDef?.scopeLevel || 'village'));
    if (rec?.districtId) setDistrictId(rec.districtId);
    if (rec?.mandalId) setMandalId(rec.mandalId);
    if (rec?.villageId || rec?.panchayatId) setVillageId(rec.villageId || rec.panchayatId);

    setFacilityType(rec?.facilityType || '');
    setTitle(rec?.title || rec?.name || '');
    setDescription(rec?.description || '');
    setSchoolCode(rec?.schoolCode || '');
    setEstablishedYear(rec?.establishedYear || '');
    setManagementType(rec?.managementType || '');
    setMedium(rec?.medium || '');
    setClassesOffered(rec?.classesOffered || '');
    setCapacity(rec?.studentStrength || rec?.capacity || '');
    setHeadName(rec?.headName || '');
    setTimings(rec?.timings || '');
    setAmenities(Array.isArray(rec?.amenities) ? rec.amenities.join(', ') : rec?.amenities || '');
    setOfficeAddress(rec?.officeAddress || '');
    setOfficePhone(rec?.officePhone || '');
    setOfficialUrl(rec?.officialUrl || '');
    setPublishDirectly(rec ? rec.status !== 'draft' : true);

    const existingList = Array.isArray(rec?.photos) ? rec.photos : [];
    setExistingPhotos(existingList);
    setPhotoChoice(existingList.length > 1 ? 'multiple' : 'single');
    setNewPhotoFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      const fd = new FormData();
      fd.append('categoryKey', catMeta.key);
      if (editing?.recordId) fd.append('recordId', editing.recordId);
      fd.append('scopeLevel', scopeLevel);
      if (districtId) fd.append('districtId', districtId);
      if (mandalId) fd.append('mandalId', mandalId);
      if (villageId) fd.append('villageId', villageId);

      fd.append('facilityType', facilityType);
      fd.append('title', title.trim());
      fd.append('description', description.trim());
      if (schoolCode) fd.append('schoolCode', schoolCode.trim());
      if (establishedYear) fd.append('establishedYear', establishedYear.trim());
      if (managementType) fd.append('managementType', managementType.trim());
      if (medium) fd.append('medium', medium.trim());
      if (classesOffered) fd.append('classesOffered', classesOffered.trim());
      if (capacity) {
        fd.append('capacity', capacity.trim());
        fd.append('studentStrength', capacity.trim());
      }
      if (headName) fd.append('headName', headName.trim());
      if (timings) fd.append('timings', timings.trim());
      if (amenities) fd.append('amenities', amenities.trim());
      if (officeAddress) fd.append('officeAddress', officeAddress.trim());
      if (officePhone) fd.append('officePhone', officePhone.trim());
      if (officialUrl) fd.append('officialUrl', officialUrl.trim());
      fd.append('publishDirectly', String(publishDirectly));

      if (photoChoice === 'none') {
        fd.append('existingPhotosJson', JSON.stringify([]));
      } else {
        const retained = photoChoice === 'single' && newPhotoFiles.length > 0 ? [] : existingPhotos;
        fd.append('existingPhotosJson', JSON.stringify(retained));
        const filesToSend = photoChoice === 'single' ? newPhotoFiles.slice(0, 1) : newPhotoFiles;
        filesToSend.forEach((f) => fd.append('photos', f));
      }

      await saveEmployeeFacilityFormData(fd);
      setModalOpen(false);
      setAlert({
        type: 'success',
        text: `Saved "${title.trim()}" cleanly under ${catMeta.label}.`,
      });
      await loadRecords();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (!window.confirm(`Delete "${rec.title || rec.recordId}"?`)) return;
    try {
      await deleteEmployeeFacilityApi(catMeta.key, rec.recordId);
      setRecords((prev) => prev.filter((r) => r.recordId !== rec.recordId));
      setAlert({ type: 'success', text: `Deleted "${rec.title || rec.recordId}".` });
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    }
  };

  return (
    <section className="space-y-5">
      {/* Top Bar: Category Title, Add Button at Top, Refresh, Search */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#1E293B]">{catMeta.label}</h2>
              <p className="text-xs text-[#64748B]">
                Current records ({records.length}) — upload single picture, multiple carousel pictures, or details only.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadRecords}>
              Refresh
            </Button>
            {roleDef?.canUpload && employee?.officeStatus !== 'relieved' && (
              <Button size="sm" leftIcon={Plus} onClick={() => openEditor(null)}>
                Add {catMeta.label}
              </Button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${catMeta.label.toLowerCase()} records...`}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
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

      {/* Current Records Grid */}
      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <Loading label={`Loading ${catMeta.label.toLowerCase()} records...`} />
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center space-y-3">
          <p className="text-xs font-medium text-[#64748B]">
            No {catMeta.label.toLowerCase()} records added yet for your jurisdiction.
          </p>
          {roleDef?.canUpload && employee?.officeStatus !== 'relieved' && (
            <Button size="sm" leftIcon={Plus} onClick={() => openEditor(null)}>
              Add First Record
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {records.map((rec) => {
            const photos = Array.isArray(rec.photos) ? rec.photos : [];
            return (
              <article
                key={rec.recordId}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs"
              >
                <div>
                  <FacilityPhotoCarousel
                    photos={photos}
                    title={rec.title}
                    heightClass="h-44"
                  />
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                        {rec.facilityType || catMeta.label}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-[#64748B]">
                        {rec.status || 'published'} • {photos.length} photo{photos.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#1E293B]">{rec.title}</h3>
                    <p className="line-clamp-2 text-xs text-[#475569]">{rec.description}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {[rec.villageName || rec.villageId, rec.mandalName || rec.mandalId, rec.districtName || rec.districtId]
                        .filter(Boolean)
                        .join(' > ') || 'Andhra Pradesh'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] px-4 py-3">
                  <button
                    type="button"
                    onClick={() => openEditor(rec)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:border-[#166534] hover:text-[#166534] cursor-pointer"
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
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <h3 className="text-base font-extrabold text-[#1E293B]">
                {editing ? `Edit ${catMeta.label}` : `Add ${catMeta.label}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-4 text-xs">
              {/* Jurisdiction Selectors */}
              {roleDef?.scopeLevel === 'state' && (
                <div>
                  <label className="block font-bold text-[#334155]">Jurisdiction Scope</label>
                  <select
                    value={scopeLevel}
                    onChange={(e) => setScopeLevel(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-semibold"
                  >
                    <option value="village">Village / Gram Panchayat</option>
                    <option value="mandal">Mandal Level</option>
                    <option value="district">District Level</option>
                    <option value="state">Statewide (Andhra Pradesh)</option>
                  </select>
                </div>
              )}

              {scopeLevel !== 'state' && roleDef?.scopeLevel !== 'village' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block font-bold text-[#334155]">District *</label>
                    <select
                      required
                      disabled={lockDistrict}
                      value={districtId}
                      onChange={(e) => {
                        setDistrictId(e.target.value);
                        setMandalId('');
                        setVillageId('');
                      }}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 disabled:bg-slate-100"
                    >
                      <option value="">-- Select --</option>
                      {districts.map((d) => (
                        <option key={d.districtId} value={d.districtId}>
                          {d.districtName}
                        </option>
                      ))}
                    </select>
                  </div>

                  {scopeLevel !== 'district' && (
                    <div>
                      <label className="block font-bold text-[#334155]">Mandal *</label>
                      <select
                        required
                        disabled={lockMandal || !districtId}
                        value={mandalId}
                        onChange={(e) => {
                          setMandalId(e.target.value);
                          setVillageId('');
                        }}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 disabled:bg-slate-100"
                      >
                        <option value="">-- Select --</option>
                        {mandals.map((m) => (
                          <option key={m.mandalId} value={m.mandalId}>
                            {m.mandalName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {scopeLevel === 'village' && (
                    <div>
                      <label className="block font-bold text-[#334155]">Village / Panchayat *</label>
                      <select
                        required
                        disabled={lockVillage || !mandalId}
                        value={villageId}
                        onChange={(e) => setVillageId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 disabled:bg-slate-100"
                      >
                        <option value="">-- Select --</option>
                        {villages.map((v) => (
                          <option key={v.panchayatId} value={v.panchayatId}>
                            {v.panchayatName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Primary Facility Fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-[#334155]">Facility Sub-Type *</label>
                  <select
                    required
                    value={facilityType}
                    onChange={(e) => setFacilityType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                  >
                    <option value="">-- Select --</option>
                    {catMeta.subTypes.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#334155]">Facility / Institution Name *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`Enter ${catMeta.label.toLowerCase()} name`}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#334155]">Description &amp; Details *</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe available services, infrastructure, and citizen benefits..."
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>

              {/* Extended Metadata Grid */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-[#334155]">{catMeta.codeLabel}</label>
                  <input
                    type="text"
                    value={schoolCode}
                    onChange={(e) => setSchoolCode(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">{catMeta.capacityLabel}</label>
                  <input
                    type="text"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">{catMeta.headLabel}</label>
                  <input
                    type="text"
                    value={headName}
                    onChange={(e) => setHeadName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Working Timings</label>
                  <input
                    type="text"
                    value={timings}
                    onChange={(e) => setTimings(e.target.value)}
                    placeholder="e.g., 09:00 AM – 04:00 PM"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Management / Authority</label>
                  <input
                    type="text"
                    value={managementType}
                    onChange={(e) => setManagementType(e.target.value)}
                    placeholder="e.g., Government / Gram Panchayat"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Established Year</label>
                  <input
                    type="text"
                    value={establishedYear}
                    onChange={(e) => setEstablishedYear(e.target.value)}
                    placeholder="e.g., 1998"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
                {catMeta.key === 'education' && (
                  <>
                    <div>
                      <label className="block font-bold text-[#334155]">Medium / Language</label>
                      <input
                        type="text"
                        value={medium}
                        onChange={(e) => setMedium(e.target.value)}
                        placeholder="e.g., Telugu & English"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Classes / Scope</label>
                      <input
                        type="text"
                        value={classesOffered}
                        onChange={(e) => setClassesOffered(e.target.value)}
                        placeholder="e.g., Classes 1 to 10 / Public Lending"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="block font-bold text-[#334155]">Contact Number</label>
                  <input
                    type="tel"
                    value={officePhone}
                    onChange={(e) => setOfficePhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Location / Street Address</label>
                  <input
                    type="text"
                    value={officeAddress}
                    onChange={(e) => setOfficeAddress(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#334155]">Key Amenities / Facilities Available (comma separated)</label>
                <input
                  type="text"
                  value={amenities}
                  onChange={(e) => setAmenities(e.target.value)}
                  placeholder={catMeta.amenitiesPlaceholder}
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-bold text-[#334155]">Official Website / Link (Optional)</label>
                <input
                  type="url"
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>

              {/* User Choice: Picture / Pictures Upload */}
              <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-[#14532D]">
                    {roleDef?.key === 'super_admin'
                      ? 'Picture Upload Option (Stored in Google Drive)'
                      : 'Picture Upload Option'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'none', label: 'No Picture', icon: X },
                    { key: 'single', label: 'Single Picture', icon: ImagePlus },
                    { key: 'multiple', label: 'Multiple Pictures (Carousel)', icon: Images },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = photoChoice === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setPhotoChoice(opt.key);
                          if (opt.key === 'none') {
                            setNewPhotoFiles([]);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          } else if (opt.key === 'single' && newPhotoFiles.length > 1) {
                            setNewPhotoFiles((prev) => prev.slice(0, 1));
                          }
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#166534] bg-[#166534] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#166534]/50'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {photoChoice !== 'none' && (
                  <div className="space-y-2 rounded-xl border border-dashed border-[#CBD5E1] bg-white p-3">
                    <label className="inline-flex items-center gap-1.5 font-bold text-[#166534]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {photoChoice === 'single'
                          ? 'Choose 1 Picture (JPG, PNG, WebP)'
                          : 'Choose Multiple Pictures (up to 10 — renders as Carousel publicly)'}
                      </span>
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple={photoChoice === 'multiple'}
                      onChange={(e) => {
                        const list = Array.from(e.target.files || []);
                        setNewPhotoFiles(photoChoice === 'single' ? list.slice(0, 1) : list);
                      }}
                      className="block w-full text-xs text-[#475569]"
                    />
                    {newPhotoFiles.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {newPhotoFiles.map((f, idx) => (
                          <div key={`${f.name}_${idx}`} className="rounded-lg border border-[#E2E8F0] p-1.5 text-[10px] font-semibold text-[#166534] truncate">
                            {f.name}
                          </div>
                        ))}
                      </div>
                    )}
                    {existingPhotos.length > 0 && (
                      <div className="space-y-1 pt-2">
                        <p className="text-[10px] font-bold uppercase text-[#64748B]">
                          Existing Uploaded Pictures:
                        </p>
                        <div className="grid grid-cols-3 gap-2">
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
                      </div>
                    )}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 font-semibold text-[#166534] cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishDirectly}
                  onChange={(e) => setPublishDirectly(e.target.checked)}
                />
                <span>Publish Directly to Public Portal (Employee ID: {employee?.employeeId || '—'})</span>
              </label>

              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Record' : 'Save & Publish'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default FacilitiesManagementPanel;
