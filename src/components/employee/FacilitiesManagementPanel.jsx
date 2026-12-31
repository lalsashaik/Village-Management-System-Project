import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Building2,
  Bus,
  CheckCircle2,
  Clock,
  Droplets,
  Edit3,
  GraduationCap,
  HeartHandshake,
  Hospital,
  ImagePlus,
  Images,
  Landmark,
  MapPin,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Sprout,
  Trash2,
  Trees,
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
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import { FacilityPhotoCarousel } from '../common/FacilityPhotoCarousel';

const CATEGORY_DEFINITIONS = {
  education: {
    key: 'education',
    label: 'Schools & Education',
    icon: GraduationCap,
    subTypes: [
      'High School',
      'Primary School',
      'Upper Primary School',
      'School',
      'Library',
      'Anganwadi & Reading Room',
      'Junior College',
      'College',
      'Other Education Facility',
    ],
    namePlaceholder: 'e.g., ZPHS Vadalakunta (Zilla Parishad High School)',
    codeLabel: 'School / UDISE Code',
    codePlaceholder: 'e.g., 28150501403',
    capacityLabel: 'Student / Book Strength',
    capacityPlaceholder: 'e.g., 240 Students / Co-Education VI–X',
    headLabel: 'Headmaster / Librarian / Coordinator',
    managementPlaceholder: 'e.g., Government / Local Body / ICDS',
    suggestedAmenities: [
      'Digital Classrooms',
      'School Library',
      'Mid-Day Meals',
      'Science Lab',
      'Playground',
      'Drinking Water (RO)',
      'Separate Toilets',
    ],
    amenitiesPlaceholder: 'Digital Classrooms, School Library, Mid-Day Meals, Playground',
  },
  water_resources: {
    key: 'water_resources',
    label: 'Water Resources',
    icon: Droplets,
    subTypes: [
      'Village Ponds / Tanks (Cheruvulu)',
      'River / Lake / Water Body',
      'Overhead Storage Tank (OHSR)',
      'Drinking Water Scheme (CPWS / PWS)',
      'Canal / Irrigation Belt',
      'Borewell / RWS Point',
    ],
    namePlaceholder: 'e.g., Village Ponds & Minor Irrigation Tanks (4 Tanks Total)',
    codeLabel: 'Scheme / Tank Asset ID',
    codePlaceholder: 'e.g., RWS-VK-OHSR-01',
    capacityLabel: 'Count / Storage / Habitations',
    capacityPlaceholder: 'e.g., 4 Tanks (3 in Vadalakunta + 1 in Vedullakunta) / 3 OHSR',
    headLabel: 'RWS Operator / In-Charge',
    managementPlaceholder: 'e.g., Gram Panchayat & RWS&S / Minor Irrigation Dept',
    suggestedAmenities: [
      'Village Tanks (Cheruvulu)',
      'Overhead Tank (OHSR)',
      'Chlorination Unit',
      'Piped Tap Network',
      'Groundwater Recharge',
      'Livestock Watering Point',
    ],
    amenitiesPlaceholder: '3 Village Tanks in Vadalakunta, 1 Tank in Vedullakunta, Groundwater Recharge',
  },
  banking: {
    key: 'banking',
    label: 'Banks & ATMs',
    icon: Landmark,
    subTypes: [
      'Bank Branch',
      '24x7 ATM',
      'Bank Branch & ATM',
      'Cooperative Bank (DCCB / PACS)',
      'Micro-ATM / IPPB',
      'Bank Branch & ATM (Nearest)',
    ],
    namePlaceholder: 'e.g., Bank of Baroda — Vadalakunta Branch',
    codeLabel: 'Branch / ATM ID',
    codePlaceholder: 'e.g., BARB0VJVAWG',
    capacityLabel: 'Banking Services',
    capacityPlaceholder: 'e.g., Savings, Crop Loans, KCC, SHG, 24x7 Cash ATM',
    headLabel: 'Branch Manager / BC Coordinator',
    managementPlaceholder: 'e.g., Bank of Baroda / SBI / Eluru DCCB / India Post',
    suggestedAmenities: [
      '24x7 Cash ATM',
      'Agricultural & Crop Loans',
      'SHG Women Linkages',
      'DBT & Pension Withdrawals',
      'NEFT / RTGS / UPI',
      'AePS Biometric Banking',
    ],
    amenitiesPlaceholder: '24x7 ATM, Agricultural Loans, SHG Banking, DBT Pensions, NEFT / RTGS',
  },
  transportation: {
    key: 'transportation',
    label: 'Transportation & Connectivity',
    icon: Bus,
    subTypes: [
      'Village Bus Stop',
      'Bus Station',
      'Bus Station (Nearest)',
      'Railway Station (Nearest)',
      'Railway Junction (Nearest Major)',
      'Airport (Nearest)',
      'Auto / Rural Transport Stand',
    ],
    namePlaceholder: 'e.g., Vadalakunta Main Road Bus Stop / Pasivedala Railway Station',
    codeLabel: 'Hub / Route Reference',
    codePlaceholder: 'e.g., PSDA / KVR / RJA',
    capacityLabel: 'Platforms / Daily Frequency',
    capacityPlaceholder: 'e.g., Daily Buses every 30 mins / Express & MEMU Halts',
    headLabel: 'Depot / Station Contact',
    managementPlaceholder: 'e.g., APSRTC / South Central Railway / AAI',
    suggestedAmenities: [
      'Passenger Waiting Shelter',
      'Ticket Counter / PRS',
      'Drinking Water',
      'Shared Auto Stand',
      'Restrooms',
      'Parking Zone',
    ],
    amenitiesPlaceholder: 'Passenger Shelter, Ticket Counter, Shared Auto Stand, Drinking Water',
  },
  agriculture: {
    key: 'agriculture',
    label: 'Agriculture',
    icon: Sprout,
    subTypes: [
      'Rythu Bharosa Kendra (RBK)',
      'Market Yard (AMMC)',
      'Soil Testing Lab',
      'Seed & Fertilizer Center',
      'Custom Hiring Center',
      'Warehouse / Godown',
    ],
    namePlaceholder: 'e.g., Rythu Bharosa Kendra (RBK), Vadalakunta',
    codeLabel: 'RBK / Center Code',
    codePlaceholder: 'e.g., RBK-EG-GP-VK',
    capacityLabel: 'Coverage / Storage Capacity',
    capacityPlaceholder: 'e.g., 1,449 Households • 400+ Job Cards Covered',
    headLabel: 'Village Agriculture Assistant / MAO',
    managementPlaceholder: 'e.g., Dept of Agriculture, Govt of AP',
    suggestedAmenities: [
      'e-Crop Registration',
      'Soil Health Testing',
      'Subsidized Seeds & Fertilizers',
      'MSP Paddy Procurement',
      'Farm Machinery Hiring',
    ],
    amenitiesPlaceholder: 'e-Crop Registration, Soil Health Testing, Seed Supply, Custom Hiring',
  },
  horticulture: {
    key: 'horticulture',
    label: 'Horticulture',
    icon: Trees,
    subTypes: [
      'Horticulture Extension Desk',
      'Plant Nursery',
      'Micro-Irrigation Unit (APMIP)',
      'Fruit / Coconut / Oil Palm Belt',
      'Horticulture Market Yard',
    ],
    namePlaceholder: 'e.g., Vadalakunta Horticulture Cluster (Oil Palm, Coconut & Mango)',
    codeLabel: 'Nursery / Unit Code',
    codePlaceholder: 'e.g., HORT-VK-01',
    capacityLabel: 'Area / Sapling Capacity',
    capacityPlaceholder: 'e.g., Oil Palm, Coconut, Mango & Banana Plantations',
    headLabel: 'Village Horticulture Assistant / Officer',
    managementPlaceholder: 'e.g., Dept of Horticulture / VHA',
    suggestedAmenities: [
      'APMIP Drip Irrigation Subsidy',
      'Oil Palm & Mango Saplings',
      'Orchard Pruning Guidance',
      'Shade-Net Support',
    ],
    amenitiesPlaceholder: 'APMIP Drip Subsidy, Oil Palm & Coconut Saplings, Orchard Guidance',
  },
  animal_husbandry: {
    key: 'animal_husbandry',
    label: 'Animal Husbandry',
    icon: HeartHandshake,
    subTypes: [
      'Village Livestock Unit (AHA)',
      'Area Veterinary Dispensary',
      'Dairy / Milk Collection Center',
      'Gopalmitra Center',
      'Livestock Vaccination Camp',
    ],
    namePlaceholder: 'e.g., Village Animal Husbandry Assistant (AHA) & Dairy Unit',
    codeLabel: 'Center Code',
    codePlaceholder: 'e.g., AHA-VK-01',
    capacityLabel: 'Livestock / Milk Capacity',
    capacityPlaceholder: 'e.g., Doorstep AI, FMD Vaccination & Dairy Support',
    headLabel: 'Veterinary Doctor / AHA',
    managementPlaceholder: 'e.g., Dept of Animal Husbandry, Govt of AP',
    suggestedAmenities: [
      'Doorstep Artificial Insemination',
      'Cattle & Buffalo Vaccination',
      '1962 Mobile Vet Helpline Link',
      'Milk Collection Support',
      'Fodder Slip Distribution',
    ],
    amenitiesPlaceholder: 'Artificial Insemination, Cattle Vaccination, 1962 Ambulance Link, Dairy',
  },
  health: {
    key: 'health',
    label: 'Health & Sanitation',
    icon: Hospital,
    subTypes: [
      'Village Health Sub-Center',
      'Primary Health Centre (PHC)',
      'Sanitation & SWPC',
      'Community Toilet / Drainage Network',
      'Medical Store / Pharmacy',
    ],
    namePlaceholder: 'e.g., Village Health Clinic (Health Sub-Center), Vadalakunta',
    codeLabel: 'Health Facility ID',
    codePlaceholder: 'e.g., HSC-VK-534316',
    capacityLabel: 'Beds / Household Coverage',
    capacityPlaceholder: 'e.g., 889 Individual Toilets • 0.4 km Drains • 1 SWPC',
    headLabel: 'Medical Officer / CHO / ANM',
    managementPlaceholder: 'e.g., Dept of Health & Family Welfare / Gram Panchayat',
    suggestedAmenities: [
      'Outpatient Checkups & Medicines',
      'Maternal & Immunization Care',
      'BP / Diabetes Screening',
      '104 & 108 Ambulance Link',
      'Door-to-Door Waste Collection',
      'Solid Wealth Processing Centre',
    ],
    amenitiesPlaceholder: 'Generic Medicines, Immunization Care, 108 Ambulance Link, SWPC Sanitation',
  },
  infrastructure: {
    key: 'infrastructure',
    label: 'Infrastructure',
    icon: Building2,
    subTypes: [
      'Grama Sachivalayam',
      'Roads, Lighting & Community Hall',
      'Mandal Administrative Complex',
      'Playground / Park',
      'Rythu Bazar / Market Shed',
    ],
    namePlaceholder: 'e.g., Grama Sachivalayam Vadalakunta (Secretariat Code: 10590060)',
    codeLabel: 'Secretariat / Work ID',
    codePlaceholder: 'e.g., 10590060',
    capacityLabel: 'Infrastructure Metrics',
    capacityPlaceholder: 'e.g., 15 CC Roads • 5 BT Roads • 380 LED Poles',
    headLabel: 'Panchayat Secretary / Engineering Asst',
    managementPlaceholder: 'e.g., Gram Panchayat / Own Building / APEPDCL',
    suggestedAmenities: [
      'Digital Citizen Seva Counter',
      'High-Speed Fiber Internet',
      'Grama Sabha Hall',
      'CC & BT Approach Roads',
      'CCMS LED Street Lights',
    ],
    amenitiesPlaceholder: 'Digital Seva Counter, Grama Sabha Hall, Fiber Internet, CC Roads, LED Lights',
  },
  other_facilities: {
    key: 'other_facilities',
    label: 'Other Basic & Important Facilities',
    icon: Landmark,
    subTypes: [
      'Branch Post Office',
      'Sub Post Office & Citizen Utilities',
      'Fair Price Shop & Telecom',
      'Fair Price / Ration Shop',
      'Common Service Center (CSC)',
      'Power Substation / Telecom Tower',
      'Other Essential Facility',
    ],
    namePlaceholder: 'e.g., Vadalagunta Branch Post Office (B.O.) — PIN 534316',
    codeLabel: 'PIN / Shop / Office Code',
    codePlaceholder: 'e.g., PIN 534316 / FPS-04',
    capacityLabel: 'Service Desk / Coverage',
    capacityPlaceholder: 'e.g., Daily Postal & IPPB / Monthly PDS Ration',
    headLabel: 'Postmaster / Ration Dealer / Operator',
    managementPlaceholder: 'e.g., India Post / Civil Supplies Dept / AP FiberNet',
    suggestedAmenities: [
      'Speed Post & Registered Mail',
      'Postal Savings & Sukanya Samriddhi',
      'Subsidized Ration (e-POS)',
      '4G Mobile Tower Network',
      'Broadband Fiber Access',
    ],
    amenitiesPlaceholder: 'Speed Post, Postal Savings, e-POS Subsidized Ration, 4G & Broadband',
  },
};

export function FacilitiesManagementPanel({ employee, initialCategory = 'education' }) {
  const roleDef = employee?.roleDef;
  const catMeta = CATEGORY_DEFINITIONS[initialCategory] || CATEGORY_DEFINITIONS.education;
  const CatIcon = catMeta.icon || Building2;

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'within' | 'nearest' | 'draft'
  const [alert, setAlert] = useState(null);

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [scopeLevel, setScopeLevel] = useState(
    roleDef?.scopeLevel === 'state' ? 'village' : roleDef?.scopeLevel || 'village'
  );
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
  const [officeEmail, setOfficeEmail] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [isWithinVillage, setIsWithinVillage] = useState(true);
  const [distanceKm, setDistanceKm] = useState('');
  const [stationCode, setStationCode] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [micrCode, setMicrCode] = useState('');
  const [routeInfo, setRouteInfo] = useState('');
  const [publishDirectly, setPublishDirectly] = useState(true);

  const [photoChoice, setPhotoChoice] = useState('none');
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

  // Live object URLs for newly uploaded photo previews
  const newFilePreviews = useMemo(
    () =>
      newPhotoFiles.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [newPhotoFiles]
  );

  useEffect(() => {
    return () => {
      newFilePreviews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [newFilePreviews]);

  // Close modal with Escape key
  useEffect(() => {
    if (!modalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, saving]);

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

  // Preserve custom/existing facilityType inside dropdown options so Edit never shows blank
  const subTypeOptions = useMemo(() => {
    const base = [...catMeta.subTypes];
    if (facilityType && !base.includes(facilityType)) {
      base.unshift(facilityType);
    }
    return base;
  }, [catMeta.subTypes, facilityType]);

  const filteredRecords = useMemo(() => {
    if (scopeFilter === 'within') return records.filter((r) => r.isWithinVillage !== false);
    if (scopeFilter === 'nearest') return records.filter((r) => r.isWithinVillage === false);
    if (scopeFilter === 'draft') return records.filter((r) => r.status === 'draft');
    return records;
  }, [records, scopeFilter]);

  const withinCount = records.filter((r) => r.isWithinVillage !== false).length;
  const nearestCount = records.filter((r) => r.isWithinVillage === false).length;
  const draftCount = records.filter((r) => r.status === 'draft').length;

  const openEditor = (rec = null) => {
    setAlert(null);
    setEditing(rec);
    setScopeLevel(
      rec?.scopeLevel || (roleDef?.scopeLevel === 'state' ? 'village' : roleDef?.scopeLevel || 'village')
    );
    if (rec?.districtId) setDistrictId(rec.districtId);
    if (rec?.mandalId) setMandalId(rec.mandalId);
    if (rec?.villageId || rec?.panchayatId) setVillageId(rec.villageId || rec.panchayatId);

    setFacilityType(rec?.facilityType || catMeta.subTypes[0] || '');
    setTitle(rec?.title || rec?.name || '');
    setDescription(rec?.description || '');
    setSchoolCode(rec?.schoolCode || '');
    setEstablishedYear(rec?.establishedYear || '');
    setManagementType(rec?.managementType || '');
    setMedium(rec?.medium || '');
    setClassesOffered(rec?.classesOffered || '');
    setCapacity(rec?.studentStrength || rec?.capacity || '');
    setHeadName(rec?.headName && !/^update/i.test(rec.headName) ? rec.headName : '');
    setTimings(rec?.timings || '');
    setAmenities(Array.isArray(rec?.amenities) ? rec.amenities.join(', ') : rec?.amenities || '');
    setOfficeAddress(rec?.officeAddress || '');
    setOfficePhone(rec?.officePhone || '');
    setOfficeEmail(rec?.officeEmail || '');
    setOfficialUrl(rec?.officialUrl || '');
    setIsWithinVillage(rec ? rec.isWithinVillage !== false : true);
    setDistanceKm(rec?.distanceKm || '');
    setStationCode(rec?.stationCode || '');
    setIfscCode(rec?.ifscCode || '');
    setMicrCode(rec?.micrCode || '');
    setRouteInfo(rec?.routeInfo || '');
    setPublishDirectly(rec ? rec.status !== 'draft' : true);

    const existingList = Array.isArray(rec?.photos) ? rec.photos : [];
    setExistingPhotos(existingList);
    setPhotoChoice(
      existingList.length > 1 ? 'multiple' : existingList.length === 1 ? 'single' : 'none'
    );
    setNewPhotoFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setModalOpen(true);
  };

  const toggleSuggestedAmenity = (chip) => {
    const current = amenities
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.some((x) => x.toLowerCase() === chip.toLowerCase());
    const next = exists
      ? current.filter((x) => x.toLowerCase() !== chip.toLowerCase())
      : [...current, chip];
    setAmenities(next.join(', '));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim() || description.trim().length < 5) {
      setAlert({ type: 'error', text: 'Please enter both a Facility Name and clear Description.' });
      return;
    }
    if (!isWithinVillage && !distanceKm.trim()) {
      setAlert({
        type: 'error',
        text: 'Please specify the approximate distance from the village for Nearest facilities.',
      });
      return;
    }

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

      fd.append('facilityType', facilityType.trim());
      fd.append('title', title.trim());
      fd.append('description', description.trim());
      fd.append('schoolCode', schoolCode.trim());
      fd.append('establishedYear', establishedYear.trim());
      fd.append('managementType', managementType.trim());
      fd.append('medium', medium.trim());
      fd.append('classesOffered', classesOffered.trim());
      fd.append('capacity', capacity.trim());
      fd.append('studentStrength', capacity.trim());
      fd.append('headName', headName.trim());
      fd.append('timings', timings.trim());
      fd.append('amenities', amenities.trim());
      fd.append('officeAddress', officeAddress.trim());
      fd.append('officePhone', officePhone.trim());
      fd.append('officeEmail', officeEmail.trim());
      fd.append('officialUrl', officialUrl.trim());
      fd.append('isWithinVillage', String(isWithinVillage));
      fd.append('distanceKm', isWithinVillage ? '' : distanceKm.trim());
      fd.append('stationCode', catMeta.key === 'transportation' ? stationCode.trim() : '');
      fd.append('routeInfo', catMeta.key === 'transportation' ? routeInfo.trim() : '');
      fd.append('ifscCode', catMeta.key === 'banking' ? ifscCode.trim().toUpperCase() : '');
      fd.append('micrCode', catMeta.key === 'banking' ? micrCode.trim() : '');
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
        text: `${editing ? 'Updated' : 'Saved'} "${title.trim()}" cleanly under ${catMeta.label}.`,
      });
      await loadRecords();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (!window.confirm(`Delete "${rec.title || rec.recordId}" permanently?`)) return;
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
      {/* Top Bar */}
      <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-[#166534]">
              <CatIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#1E293B]">{catMeta.label}</h2>
              <p className="text-xs text-[#64748B]">
                {records.length} total &bull; {withinCount} inside village
                {nearestCount > 0 ? ` • ${nearestCount} nearest nearby` : ''}
                {draftCount > 0 ? ` • ${draftCount} draft` : ''}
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

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${catMeta.label.toLowerCase()} records by name, code, or address...`}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { key: 'all', label: `All (${records.length})` },
              { key: 'within', label: `In Village (${withinCount})` },
              { key: 'nearest', label: `Nearest (${nearestCount})` },
              ...(draftCount > 0 ? [{ key: 'draft', label: `Drafts (${draftCount})` }] : []),
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setScopeFilter(pill.key)}
                className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  scopeFilter === pill.key
                    ? 'border-[#166534] bg-[#166534] text-white'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#166534]/40'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {alert && !modalOpen && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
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
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <Loading label={`Loading ${catMeta.label.toLowerCase()} records...`} />
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
          <p className="text-xs font-medium text-[#64748B]">
            No matching {catMeta.label.toLowerCase()} records found for your current filter.
          </p>
          {roleDef?.canUpload && employee?.officeStatus !== 'relieved' && (
            <Button size="sm" leftIcon={Plus} onClick={() => openEditor(null)}>
              Add {catMeta.label} Record
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRecords.map((rec) => {
            const photos = Array.isArray(rec.photos) ? rec.photos : [];
            const isWithin = rec.isWithinVillage !== false;
            return (
              <article
                key={rec.recordId}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs transition-shadow hover:shadow-md"
              >
                <div>
                  <div className={`h-1.5 w-full ${isWithin ? 'bg-[#166534]' : 'bg-amber-500'}`} />
                  {photos.length > 0 && (
                    <FacilityPhotoCarousel
                      photos={photos}
                      title={rec.title}
                      heightClass="h-40"
                    />
                  )}
                  <div className="space-y-2.5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                        {rec.facilityType || catMeta.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isWithin
                            ? 'bg-emerald-600 text-white'
                            : 'border border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        {isWithin ? 'In Village' : `Nearest${rec.distanceKm ? ` • ${rec.distanceKm}` : ''}`}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-extrabold leading-snug text-[#1E293B]">
                        {rec.title}
                      </h3>
                      {rec.managementType && (
                        <p className="mt-0.5 text-[11px] font-semibold text-[#166534]">
                          {rec.managementType}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono font-bold text-[#334155]">
                      {rec.ifscCode && (
                        <span className="rounded bg-[#F8FAFC] px-2 py-0.5 border border-[#E2E8F0]">
                          IFSC: {rec.ifscCode}
                        </span>
                      )}
                      {rec.micrCode && (
                        <span className="rounded bg-[#F8FAFC] px-2 py-0.5 border border-[#E2E8F0]">
                          MICR: {rec.micrCode}
                        </span>
                      )}
                      {rec.stationCode && (
                        <span className="rounded bg-[#F8FAFC] px-2 py-0.5 border border-[#E2E8F0]">
                          CODE: {rec.stationCode}
                        </span>
                      )}
                      {rec.schoolCode && !rec.ifscCode && (
                        <span className="rounded bg-[#F8FAFC] px-2 py-0.5 border border-[#E2E8F0]">
                          {rec.schoolCode}
                        </span>
                      )}
                    </div>

                    <p className="line-clamp-2 text-xs text-[#475569]">{rec.description}</p>

                    <div className="space-y-1 text-[11px] text-[#64748B]">
                      {rec.timings && (
                        <p className="flex items-center gap-1.5">
                          <Clock className="h-3 w-3 shrink-0 text-[#166534]" />
                          <span className="truncate">{rec.timings}</span>
                        </p>
                      )}
                      {rec.officeAddress && (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3 w-3 shrink-0 text-[#F59E0B]" />
                          <span className="truncate">{rec.officeAddress}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/80 px-4 py-2.5">
                  <span className="text-[10px] font-bold uppercase text-[#64748B]">
                    {rec.status === 'draft' ? 'Draft' : 'Published'} &bull; {photos.length} photo
                    {photos.length === 1 ? '' : 's'}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditor(rec)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:border-[#166534] hover:text-[#166534] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    {roleDef?.canDeleteAny && (
                      <button
                        type="button"
                        onClick={() => handleDelete(rec)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Viewport-Centered Add / Edit Form Modal */}
      {modalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
            onClick={() => !saving && setModalOpen(false)}
          >
            <div
              className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#14532D] to-[#166534] px-6 py-4 text-white">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <CatIcon className="h-5 w-5 text-[#FCD34D]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-extrabold">
                      {editing ? `Edit ${catMeta.label}` : `Add ${catMeta.label}`}
                    </h3>
                    <p className="truncate text-[11px] text-emerald-100">
                      {[villageId || employee?.villageName, mandalId || employee?.mandalName, districtId || employee?.districtName]
                        .filter(Boolean)
                        .join(' • ') || 'Andhra Pradesh'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  aria-label="Close form"
                  className="rounded-lg bg-white/10 p-1.5 text-emerald-50 hover:bg-white/20 cursor-pointer disabled:opacity-50"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
                {alert && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 font-semibold text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{alert.text}</span>
                  </div>
                )}

                {/* SECTION 1: Scope & Village Availability */}
                <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#14532D]">
                    1. Location &amp; Village Availability
                  </h4>

                  {roleDef?.scopeLevel === 'state' && (
                    <div>
                      <label className="block font-bold text-[#334155]">Jurisdiction Scope</label>
                      <select
                        value={scopeLevel}
                        onChange={(e) => setScopeLevel(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-semibold"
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
                          className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 disabled:bg-slate-100"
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
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 disabled:bg-slate-100"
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
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 disabled:bg-slate-100"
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

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#334155]">
                        Is this facility inside the village? *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsWithinVillage(true);
                            setDistanceKm('');
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-bold cursor-pointer ${
                            isWithinVillage
                              ? 'border-[#166534] bg-[#166534] text-white'
                              : 'border-[#CBD5E1] bg-white text-[#475569]'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Inside Village</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsWithinVillage(false)}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-bold cursor-pointer ${
                            !isWithinVillage
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-[#CBD5E1] bg-white text-[#475569]'
                          }`}
                        >
                          <Navigation className="h-3.5 w-3.5 shrink-0" />
                          <span>Nearest Nearby</span>
                        </button>
                      </div>
                    </div>

                    {!isWithinVillage && (
                      <div>
                        <label className="block font-bold text-[#334155]">
                          Distance from Village *
                        </label>
                        <input
                          type="text"
                          required
                          value={distanceKm}
                          onChange={(e) => setDistanceKm(e.target.value)}
                          placeholder="e.g., 5 km or ~22 km"
                          className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 focus:border-amber-600 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* SECTION 2: Basic Details */}
                <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#14532D]">
                    2. Facility Identity &amp; Overview
                  </h4>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block font-bold text-[#334155]">Facility Type *</label>
                      <select
                        required
                        value={facilityType}
                        onChange={(e) => setFacilityType(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                      >
                        <option value="">-- Select Type --</option>
                        {subTypeOptions.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#334155]">
                        Facility / Institution Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={catMeta.namePlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#334155]">
                      Detailed Description *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe services offered, habitations covered (e.g., Vadalakunta & Vedullakunta), and key highlights..."
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                    />
                  </div>
                </div>

                {/* SECTION 3: Category-Specific Metadata */}
                <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#14532D]">
                    3. Official Specifications &amp; Operational Info
                  </h4>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {catMeta.key === 'banking' && (
                      <>
                        <div>
                          <label className="block font-bold text-[#334155]">IFSC Code</label>
                          <input
                            type="text"
                            value={ifscCode}
                            onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                            placeholder="e.g., BARB0VJVAWG"
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-mono uppercase"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[#334155]">MICR Code</label>
                          <input
                            type="text"
                            value={micrCode}
                            onChange={(e) => setMicrCode(e.target.value)}
                            placeholder="e.g., 534012010"
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-mono"
                          />
                        </div>
                      </>
                    )}

                    {catMeta.key === 'transportation' && (
                      <>
                        <div>
                          <label className="block font-bold text-[#334155]">
                            Station / Airport Code
                          </label>
                          <input
                            type="text"
                            value={stationCode}
                            onChange={(e) => setStationCode(e.target.value.toUpperCase())}
                            placeholder="e.g., PSDA / KVR / RJY / RJA"
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-mono uppercase"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[#334155]">
                            Routes / Destinations
                          </label>
                          <input
                            type="text"
                            value={routeInfo}
                            onChange={(e) => setRouteInfo(e.target.value)}
                            placeholder="e.g., Vadalakunta – Gopalapuram – Rajahmundry"
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                          />
                        </div>
                      </>
                    )}

                    {catMeta.key === 'education' && (
                      <>
                        <div>
                          <label className="block font-bold text-[#334155]">Medium / Language</label>
                          <input
                            type="text"
                            value={medium}
                            onChange={(e) => setMedium(e.target.value)}
                            placeholder="e.g., Telugu & English"
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[#334155]">Classes / Scope</label>
                          <input
                            type="text"
                            value={classesOffered}
                            onChange={(e) => setClassesOffered(e.target.value)}
                            placeholder="e.g., Classes 1 to 5 / Classes 6 to 10 (SSC)"
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block font-bold text-[#334155]">{catMeta.codeLabel}</label>
                      <input
                        type="text"
                        value={schoolCode}
                        onChange={(e) => setSchoolCode(e.target.value)}
                        placeholder={catMeta.codePlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#334155]">{catMeta.capacityLabel}</label>
                      <input
                        type="text"
                        value={capacity}
                        onChange={(e) => setCapacity(e.target.value)}
                        placeholder={catMeta.capacityPlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#334155]">
                        Management / Authority
                      </label>
                      <input
                        type="text"
                        value={managementType}
                        onChange={(e) => setManagementType(e.target.value)}
                        placeholder={catMeta.managementPlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#334155]">Working Timings</label>
                      <input
                        type="text"
                        value={timings}
                        onChange={(e) => setTimings(e.target.value)}
                        placeholder="e.g., 9:00 AM – 4:00 PM (Mon–Sat) / 24x7 Open"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#334155]">{catMeta.headLabel}</label>
                      <input
                        type="text"
                        value={headName}
                        onChange={(e) => setHeadName(e.target.value)}
                        placeholder="Optional officer / manager name"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                      />
                    </div>

                    {['education', 'infrastructure', 'health', 'other_facilities'].includes(catMeta.key) && (
                      <div>
                        <label className="block font-bold text-[#334155]">Established Year</label>
                        <input
                          type="text"
                          value={establishedYear}
                          onChange={(e) => setEstablishedYear(e.target.value)}
                          placeholder="e.g., 1986"
                          className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* SECTION 4: Contact, Address, Amenities & Photos */}
                <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#14532D]">
                    4. Address, Contact, Amenities &amp; Real Photos
                  </h4>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-[#334155]">
                        Location / Street Address
                      </label>
                      <input
                        type="text"
                        value={officeAddress}
                        onChange={(e) => setOfficeAddress(e.target.value)}
                        placeholder="e.g., Door No. 4/151, Opp. Water Tank, Vadalakunta - 534316"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#334155]">Contact Number</label>
                      <input
                        type="tel"
                        value={officePhone}
                        onChange={(e) => setOfficePhone(e.target.value)}
                        placeholder="Optional phone / helpline"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#334155]">
                        Email / Website Link (Optional)
                      </label>
                      <input
                        type="url"
                        value={officialUrl}
                        onChange={(e) => setOfficialUrl(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#334155]">
                      Key Amenities / Features (comma separated)
                    </label>
                    <input
                      type="text"
                      value={amenities}
                      onChange={(e) => setAmenities(e.target.value)}
                      placeholder={catMeta.amenitiesPlaceholder}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                    />
                    {Array.isArray(catMeta.suggestedAmenities) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {catMeta.suggestedAmenities.map((chip) => {
                          const active = amenities
                            .toLowerCase()
                            .includes(chip.toLowerCase());
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => toggleSuggestedAmenity(chip)}
                              className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#166534] bg-emerald-50 text-[#166534]'
                                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#166534]/40'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Photo Choice */}
                  <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-[#14532D]">
                        {roleDef?.key === 'super_admin'
                          ? 'Real Facility Photo(s) — Stored in Google Drive'
                          : 'Real Facility Photo(s)'}
                      </span>
                      <span className="text-[10px] font-semibold text-[#64748B]">
                        Upload real camera photos only
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: 'none', label: 'No Picture', icon: X },
                        { key: 'single', label: 'Single Picture', icon: ImagePlus },
                        { key: 'multiple', label: 'Multiple (Carousel)', icon: Images },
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
                      <div className="space-y-2.5 rounded-xl border border-dashed border-[#CBD5E1] bg-white p-3">
                        <label className="inline-flex items-center gap-1.5 font-bold text-[#166534]">
                          <Upload className="h-3.5 w-3.5" />
                          <span>
                            {photoChoice === 'single'
                              ? 'Choose 1 Real Photo (JPG, PNG, WebP)'
                              : 'Choose up to 10 Real Photos (displayed as Carousel)'}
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
                          className="block w-full text-xs text-[#475569] file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#166534] hover:file:bg-emerald-100 cursor-pointer"
                        />

                        {newFilePreviews.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold uppercase text-[#166534]">
                              Selected New Photos to Upload:
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                              {newFilePreviews.map((item, idx) => (
                                <div
                                  key={`${item.file.name}_${idx}`}
                                  className="relative overflow-hidden rounded-lg border border-emerald-200 bg-[#F8FAFC]"
                                >
                                  <img
                                    src={item.url}
                                    alt={item.file.name}
                                    className="h-20 w-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setNewPhotoFiles((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="absolute right-1 top-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-red-600 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {existingPhotos.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <p className="text-[10px] font-bold uppercase text-[#64748B]">
                              Currently Saved Photos:
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                              {existingPhotos.map((p, idx) => (
                                <div
                                  key={p.photoId || idx}
                                  className="relative overflow-hidden rounded-lg border border-[#E2E8F0]"
                                >
                                  <img
                                    src={resolvePublicMediaUrl(p.imageUrl, p.driveFileId)}
                                    alt={p.caption || 'Saved facility'}
                                    onError={(e) => {
                                      const thumb = getDriveFallbackThumbnailUrl(
                                        p.imageUrl,
                                        p.driveFileId
                                      );
                                      if (thumb && !e.currentTarget.dataset.thumbTried) {
                                        e.currentTarget.dataset.thumbTried = '1';
                                        e.currentTarget.src = thumb;
                                      }
                                    }}
                                    className="h-20 w-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExistingPhotos((prev) =>
                                        prev.filter((_, i) => i !== idx)
                                      )
                                    }
                                    className="absolute right-1 top-1 rounded bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-red-700 cursor-pointer"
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
                </div>

                {/* Publish Toggle */}
                <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 font-semibold text-[#166534] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishDirectly}
                    onChange={(e) => setPublishDirectly(e.target.checked)}
                    className="h-4 w-4 accent-[#166534]"
                  />
                  <span>
                    Publish directly to Public Portal (Employee ID: {employee?.employeeId || '—'})
                  </span>
                </label>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving
                      ? 'Saving Facility...'
                      : editing
                        ? 'Update Facility Record'
                        : 'Save & Publish Facility'}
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

export default FacilitiesManagementPanel;
