import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  FolderTree,
  Landmark,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  UserCheck,
  X,
} from 'lucide-react';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import { fetchKnownDriveFolders } from '../../services/driveApiService';
import {
  deleteAdministrationRecord,
  fetchAdministrationRecords,
  fetchConstituenciesList,
  saveAdministrationRecord,
} from '../../services/administrationApiService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';

const ALL_LEVEL_TABS = [
  { key: 'state', label: 'Higher Admin (CM & DyCM)', minScope: 'state', isHistory: false },
  { key: 'constituency', label: 'Constituencies (MLA & MP)', minScope: 'district', isHistory: false },
  { key: 'district', label: 'District Administration', minScope: 'district', isHistory: false },
  { key: 'mandal', label: 'Mandal Administration', minScope: 'mandal', isHistory: false },
  { key: 'village', label: 'Village Administration', minScope: 'village', isHistory: false },
  { key: 'history_cm', label: 'List of Chief Ministers', minScope: 'state', isHistory: true },
  { key: 'history_pr_ministers', label: 'List of PR Ministers', minScope: 'state', isHistory: true },
  { key: 'history_sarpanchs', label: 'List of Village Sarpanchs', minScope: 'village', isHistory: true },
];

const SCOPE_RANK = { state: 4, district: 3, mandal: 2, village: 1 };

export function AdministrationPanel({ employee, initialLevel = null }) {
  const roleDef = employee?.roleDef;
  const userRank = SCOPE_RANK[roleDef?.scopeLevel || 'village'] || 1;

  const allowedTabs = useMemo(
    () => ALL_LEVEL_TABS.filter((t) => userRank >= SCOPE_RANK[t.minScope]),
    [userRank]
  );

  const [activeLevel, setActiveLevel] = useState(
    () => (initialLevel && allowedTabs.some((t) => t.key === initialLevel) ? initialLevel : allowedTabs[0]?.key || 'village')
  );
  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);
  const [constituencies, setConstituencies] = useState({ assembly: [], parliamentary: [] });
  const [knownFolders, setKnownFolders] = useState([]);

  const [districtId, setDistrictId] = useState(employee?.districtId || '');
  const [mandalId, setMandalId] = useState(employee?.mandalId || '');
  const [villageId, setVillageId] = useState(employee?.villageId || employee?.panchayatId || '');
  const [constituencyId, setConstituencyId] = useState('');

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [villageRoleKey, setVillageRoleKey] = useState('ward_member');
  const [assignedWard, setAssignedWard] = useState('');
  const [selectedUpaWardId, setSelectedUpaWardId] = useState('');
  const [fullName, setFullName] = useState('');
  const [designationTitle, setDesignationTitle] = useState('');
  const [prefix, setPrefix] = useState('');
  const [gender, setGender] = useState('');
  const [casteCategory, setCasteCategory] = useState('');
  const [educationQualification, setEducationQualification] = useState('');
  const [chamber, setChamber] = useState('mla');
  const [portfolios, setPortfolios] = useState('None Assigned');
  const [termStarted, setTermStarted] = useState('');
  const [termStartedPrompt, setTermStartedPrompt] = useState(false);
  const [termEnded, setTermEnded] = useState('Active / Incumbent');
  const [mobileNumber, setMobileNumber] = useState('');
  const [emailId, setEmailId] = useState('');
  const [existingFolderId, setExistingFolderId] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [serialNo, setSerialNo] = useState('');
  const [era, setEra] = useState('');
  const [party, setParty] = useState('');
  const [duration, setDuration] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const isHistoryLevel = activeLevel.startsWith('history_');
  const isSuperAdmin = employee?.role === 'super_admin';
  const isVillageScoped = roleDef?.scopeLevel === 'village';

  const existingWardMembers = useMemo(
    () =>
      records.filter(
        (r) =>
          r.roleKey === 'ward_member' ||
          String(r.recordId || '').startsWith('wards/') ||
          (r.assignedWard && !/upa|vice|sarpanch/i.test(r.designationTitle || ''))
      ),
    [records]
  );

  const normalizeWardToken = (w) => {
    const clean = String(w || '').trim();
    if (!clean) return '';
    return clean.replace(/^0+/, '') || '0';
  };

  const duplicateWardConflict = useMemo(() => {
    if (activeLevel !== 'village' || villageRoleKey !== 'ward_member') return null;
    const targetNorm = normalizeWardToken(assignedWard);
    if (!targetNorm) return null;
    return (
      existingWardMembers.find((w) => {
        if (editing?.recordId && w.recordId === editing.recordId) return false;
        const wNorm = normalizeWardToken(
          w.assignedWard || String(w.recordId || '').replace(/^wards\//, '').replace(/_ward$/i, '')
        );
        return wNorm && wNorm === targetNorm;
      }) || null
    );
  }, [activeLevel, villageRoleKey, assignedWard, existingWardMembers, editing?.recordId]);

  const lockDistrict = Boolean(roleDef && roleDef.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(
    roleDef && ['mandal', 'village'].includes(roleDef.scopeLevel) && employee?.mandalId
  );
  const lockVillage = Boolean(
    roleDef && roleDef.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.some((t) => t.key === activeLevel)) {
      setActiveLevel(allowedTabs[0].key);
    }
  }, [allowedTabs, activeLevel]);

  useEffect(() => {
    getDistricts()
      .then((res) => {
        const list = res.items || [];
        setDistricts(list);
        if (!districtId && list.length > 0 && roleDef?.scopeLevel === 'state') {
          setDistrictId(list[0].districtId);
        }
      })
      .catch(() => null);
    fetchConstituenciesList()
      .then((res) => setConstituencies(res || { assembly: [], parliamentary: [] }))
      .catch(() => null);
    if (isSuperAdmin) {
      fetchKnownDriveFolders()
        .then(setKnownFolders)
        .catch(() => null);
    }
  }, [roleDef?.scopeLevel, isSuperAdmin]);

  useEffect(() => {
    if (!districtId) {
      setMandals([]);
      return;
    }
    getMandalsByDistrict(districtId)
      .then((res) => {
        const list = res.items || [];
        setMandals(list);
        if (!mandalId && list.length > 0 && ['state', 'district'].includes(roleDef?.scopeLevel)) {
          setMandalId(list[0].mandalId);
        }
      })
      .catch(() => setMandals([]));
  }, [districtId, roleDef?.scopeLevel]);

  useEffect(() => {
    if (!districtId || !mandalId) {
      setVillages([]);
      return;
    }
    getPanchayatsByMandal(districtId, mandalId)
      .then((res) => {
        const list = res.items || [];
        setVillages(list);
        if (!villageId && list.length > 0 && roleDef?.scopeLevel !== 'village') {
          setVillageId(list[0].panchayatId);
        }
      })
      .catch(() => setVillages([]));
  }, [districtId, mandalId, roleDef?.scopeLevel]);

  const loadRecords = useCallback(async () => {
    if (activeLevel === 'district' && !districtId) return;
    if (activeLevel === 'mandal' && (!districtId || !mandalId)) return;
    if ((activeLevel === 'village' || activeLevel === 'history_sarpanchs') && (!districtId || !mandalId || !villageId)) return;

    setLoading(true);
    setBanner(null);
    try {
      const list = await fetchAdministrationRecords({
        level: activeLevel,
        districtId,
        mandalId,
        villageId,
        constituencyId,
      });
      setRecords(list);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to load administration records.' });
    } finally {
      setLoading(false);
    }
  }, [activeLevel, districtId, mandalId, villageId, constituencyId]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const openEditor = (rec = null) => {
    setEditing(rec);
    setFormError('');

    let derivedVillageRole = 'ward_member';
    if (activeLevel === 'village') {
      if (
        rec?.roleKey === 'sarpanch' ||
        rec?.recordId === 'sarpanch' ||
        (/sarpanch/i.test(rec?.designationTitle || '') && !/upa|vice/i.test(rec?.designationTitle || ''))
      ) {
        derivedVillageRole = 'sarpanch';
      } else if (
        rec?.roleKey === 'upa_sarpanch' ||
        rec?.recordId === 'upa_sarpanch' ||
        /upa|vice/i.test(rec?.designationTitle || '')
      ) {
        derivedVillageRole = 'upa_sarpanch';
      } else if (!rec) {
        derivedVillageRole = 'sarpanch';
      } else {
        derivedVillageRole = 'ward_member';
      }
    }
    setVillageRoleKey(derivedVillageRole);

    const wardVal =
      rec?.assignedWard ||
      (String(rec?.recordId || '').startsWith('wards/')
        ? String(rec.recordId).replace(/^wards\//, '').replace(/_ward$/i, '').replace(/^0+/, '')
        : '');
    setAssignedWard(wardVal);
    setSelectedUpaWardId(
      derivedVillageRole === 'upa_sarpanch' && wardVal
        ? existingWardMembers.find((w) => normalizeWardToken(w.assignedWard) === normalizeWardToken(wardVal))?.recordId || ''
        : ''
    );

    setFullName(rec?.fullName || '');
    setDesignationTitle(
      activeLevel === 'village'
        ? derivedVillageRole === 'sarpanch'
          ? 'Sarpanch'
          : derivedVillageRole === 'upa_sarpanch'
            ? 'Upa-Sarpanch'
            : 'Ward Member'
        : rec?.designationTitle ||
          (activeLevel === 'history_cm'
            ? 'Chief Minister of Andhra Pradesh'
            : activeLevel === 'history_pr_ministers'
            ? 'Minister for Panchayat Raj & Rural Development'
            : activeLevel === 'history_sarpanchs'
            ? 'Village Sarpanch'
            : '')
    );
    setPrefix(rec?.prefix || '');
    setGender(rec?.gender || '');
    setCasteCategory(rec?.casteCategory || rec?.castCategory || '');
    setEducationQualification(rec?.educationQualification || rec?.qualification || '');
    setChamber(rec?.chamber || 'mla');
    if (rec?.constituencyId) setConstituencyId(rec.constituencyId);
    setPortfolios(rec?.additionalPortfolios || 'None Assigned');
    setTermStarted(rec?.termStarted || '');
    setTermStartedPrompt(false);
    setTermEnded(rec ? rec.termEnded || '' : isHistoryLevel ? '' : 'Active / Incumbent');
    setMobileNumber(rec?.mobileNumber || '');
    setEmailId(rec?.emailId || '');
    setExistingFolderId('');
    setPhotoFile(null);
    setPhotoPreview(rec?.photoUrl || null);
    setRemovePhoto(false);
    setSerialNo(rec?.serialNo !== undefined ? String(rec.serialNo) : '');
    setEra(rec?.era || '');
    setParty(rec?.party || '');
    setDuration(rec?.duration || '');
    setRemarks(rec?.remarks || '');
    setIsCurrent(Boolean(rec?.isCurrent));
    setModalOpen(true);
  };

  const handleVillageRoleChange = (nextRole) => {
    setVillageRoleKey(nextRole);
    setFormError('');
    if (nextRole === 'sarpanch') {
      setDesignationTitle('Sarpanch');
      setAssignedWard('');
      setSelectedUpaWardId('');
    } else if (nextRole === 'ward_member') {
      setDesignationTitle('Ward Member');
      setSelectedUpaWardId('');
    } else {
      setDesignationTitle('Upa-Sarpanch');
      setSelectedUpaWardId('');
    }
  };

  const handleSelectUpaWardMember = (wardRecordId) => {
    setSelectedUpaWardId(wardRecordId);
    setFormError('');
    const member = existingWardMembers.find((w) => w.recordId === wardRecordId);
    if (!member) return;
    setFullName(member.fullName || '');
    setGender(member.gender || '');
    setCasteCategory(member.casteCategory || member.castCategory || '');
    setEducationQualification(member.educationQualification || member.qualification || '');
    setMobileNumber(member.mobileNumber || '');
    setEmailId(member.emailId || '');
    const wardNum =
      member.assignedWard ||
      String(member.recordId || '').replace(/^wards\//, '').replace(/_ward$/i, '').replace(/^0+/, '');
    setAssignedWard(wardNum);
    if (!photoFile && member.photoUrl) {
      setPhotoPreview(member.photoUrl);
      setRemovePhoto(false);
    }
  };

  const getPresetTermDate = (preset) => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    if (preset === 'year') return `${yyyy}-01-01`;
    if (preset === 'month') return `${yyyy}-${mm}-01`;
    return `${yyyy}-${mm}-${dd}`;
  };

  const executeSave = async (overrideTermStarted = null) => {
    const effectiveTermStarted = (overrideTermStarted ?? termStarted).trim();
    if (!effectiveTermStarted) {
      setTermStartedPrompt(true);
      setFormError(
        'Term Started date was not entered. Select whether the term started This Year, This Month, or Now below.'
      );
      return;
    }
    setTermStartedPrompt(false);
    setSaving(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append('level', activeLevel);
      if (editing?.recordId) fd.append('recordId', editing.recordId);
      if (districtId) fd.append('districtId', districtId);
      if (mandalId) fd.append('mandalId', mandalId);
      if (villageId) fd.append('villageId', villageId);
      if (activeLevel === 'constituency') {
        fd.append('chamber', chamber);
        fd.append('constituencyId', constituencyId);
      }
      if (activeLevel === 'village') {
        fd.append('roleKey', villageRoleKey);
        if (assignedWard) fd.append('assignedWard', String(assignedWard).trim());
      }
      const effectiveTitle =
        activeLevel === 'village'
          ? villageRoleKey === 'sarpanch'
            ? 'Sarpanch'
            : villageRoleKey === 'upa_sarpanch'
              ? 'Upa-Sarpanch'
              : 'Ward Member'
          : designationTitle.trim() ||
            (activeLevel === 'history_cm'
              ? 'Chief Minister of Andhra Pradesh'
              : activeLevel === 'history_pr_ministers'
              ? 'Minister for Panchayat Raj & Rural Development'
              : activeLevel === 'history_sarpanchs'
              ? 'Village Sarpanch'
              : '');

      fd.append('fullName', fullName.trim());
      fd.append('designationTitle', effectiveTitle);
      if (prefix) fd.append('prefix', prefix);
      if (gender) fd.append('gender', gender);
      if (casteCategory) fd.append('casteCategory', casteCategory);
      if (educationQualification) fd.append('educationQualification', educationQualification);
      if (portfolios) fd.append('additionalPortfolios', portfolios);
      if (effectiveTermStarted) fd.append('termStarted', effectiveTermStarted);
      if (termEnded) fd.append('termEnded', termEnded);
      if (mobileNumber) fd.append('mobileNumber', mobileNumber);
      if (emailId) fd.append('emailId', emailId);
      if (isHistoryLevel) {
        if (serialNo !== '') fd.append('serialNo', serialNo);
        if (era) fd.append('era', era);
        if (party) fd.append('party', party);
        if (duration) fd.append('duration', duration);
        if (remarks) fd.append('remarks', remarks);
        fd.append('isCurrent', String(isCurrent));
      } else {
        if (isSuperAdmin && existingFolderId) fd.append('existingFolderId', existingFolderId);
        if (photoFile) {
          fd.append('photo', photoFile);
        } else if (removePhoto) {
          fd.append('removePhoto', 'true');
        }
      }

      await saveAdministrationRecord(fd);
      setModalOpen(false);
      setBanner({
        type: 'success',
        text: `Saved "${fullName}" (${effectiveTitle}) cleanly under ${activeLevel} administration.`,
      });
      loadRecords();
    } catch (err) {
      setFormError(err.message);
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (activeLevel === 'village') {
      if (villageRoleKey === 'ward_member') {
        if (!String(assignedWard || '').trim()) {
          setFormError('Ward Number is required for Ward Member.');
          return;
        }
        if (duplicateWardConflict) {
          setFormError(
            `Ward ${assignedWard} is already assigned to ${duplicateWardConflict.fullName}. Duplicate ward numbers are not allowed.`
          );
          return;
        }
      }
      if (villageRoleKey === 'upa_sarpanch') {
        if (existingWardMembers.length === 0) {
          setFormError('Add all Ward Members first before assigning an Upa-Sarpanch.');
          return;
        }
        if (!String(assignedWard || '').trim()) {
          setFormError('Please select a Ward Member to assign as Upa-Sarpanch.');
          return;
        }
      }
    }

    await executeSave();
  };

  const handleDelete = async (rec) => {
    try {
      await deleteAdministrationRecord(activeLevel, rec.recordId, {
        districtId,
        mandalId,
        villageId,
      });
      setRecords((prev) => prev.filter((item) => item.recordId !== rec.recordId));
      setBanner({ type: 'success', text: `Deleted "${rec.fullName}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                Higher &amp; Multi-Level Administration
              </h2>
              <p className="text-xs text-[#64748B]">
                {isVillageScoped
                  ? 'Manage Village Administration representatives (Sarpanch, Ward Members, and Upa-Sarpanch) and Sarpanch history.'
                  : 'Super Admin manages State Higher Admin and all levels; District, Mandal, and Village staff manage their respective level officials & photographs.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadRecords}>
              Refresh
            </Button>
            {employee?.officeStatus !== 'relieved' && (
              <Button size="sm" leftIcon={Plus} onClick={() => openEditor(null)}>
                Add / Update Official
              </Button>
            )}
          </div>
        </div>

        {/* Level Selector Tabs scoped to user authority */}
        <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4">
          {allowedTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveLevel(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                activeLevel === tab.key
                  ? 'bg-[#166534] text-white'
                  : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#166534]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Level-Specific Scope Filters (hidden when Village-scoped employee) */}
        {!isVillageScoped && activeLevel !== 'state' && activeLevel !== 'history_cm' && activeLevel !== 'history_pr_ministers' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {activeLevel === 'constituency' ? (
              <select
                value={constituencyId}
                onChange={(e) => setConstituencyId(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B]"
              >
                <option value="">All Constituencies (MLA &amp; MP)</option>
                {constituencies.assembly.map((c) => (
                  <option key={c.constituencyId} value={c.constituencyId}>
                    Assembly: {c.name} ({c.constituencyId})
                  </option>
                ))}
                {constituencies.parliamentary.map((c) => (
                  <option key={c.constituencyId} value={c.constituencyId}>
                    Parliament: {c.name} ({c.constituencyId})
                  </option>
                ))}
              </select>
            ) : (
              <>
                <select
                  value={districtId}
                  disabled={lockDistrict}
                  onChange={(e) => {
                    setDistrictId(e.target.value);
                    setMandalId('');
                    setVillageId('');
                  }}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B] disabled:bg-slate-100"
                >
                  <option value="">Select District</option>
                  {districts.map((d) => (
                    <option key={d.districtId} value={d.districtId}>
                      {d.districtName}
                    </option>
                  ))}
                </select>

                {(activeLevel === 'mandal' || activeLevel === 'village' || activeLevel === 'history_sarpanchs') && (
                  <select
                    value={mandalId}
                    disabled={lockMandal || !districtId}
                    onChange={(e) => {
                      setMandalId(e.target.value);
                      setVillageId('');
                    }}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B] disabled:bg-slate-100"
                  >
                    <option value="">Select Mandal</option>
                    {mandals.map((m) => (
                      <option key={m.mandalId} value={m.mandalId}>
                        {m.mandalName}
                      </option>
                    ))}
                  </select>
                )}

                {(activeLevel === 'village' || activeLevel === 'history_sarpanchs') && (
                  <select
                    value={villageId}
                    disabled={lockVillage || !mandalId}
                    onChange={(e) => setVillageId(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B] disabled:bg-slate-100"
                  >
                    <option value="">Select Village / Panchayat</option>
                    {villages.map((v) => (
                      <option key={v.panchayatId} value={v.panchayatId}>
                        {v.panchayatName}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Records Grid / Historical Table */}
      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <Loading label="Loading administration records..." />
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-xs text-[#64748B]">
          No records found at this administrative level yet. Click &ldquo;Add / Update Official&rdquo;
          to post directly.
        </div>
      ) : isHistoryLevel ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[11px] font-semibold text-[#64748B]">
            Historical / Chronological List (Photos are intentionally omitted for list records)
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-[#475569]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Era / Designation</th>
                  <th className="px-4 py-3">Party / Remarks</th>
                  <th className="px-4 py-3">Tenure</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {records.map((rec, idx) => (
                  <tr key={rec.recordId || idx} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-bold text-[#64748B]">{rec.serialNo || idx + 1}</td>
                    <td className="px-4 py-3 font-bold text-[#1E293B]">
                      {rec.fullName}
                      {rec.isCurrent && (
                        <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#166534]">
                          Present
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      {rec.era || rec.designationTitle || '—'}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{rec.party || rec.remarks || '—'}</td>
                    <td className="px-4 py-3 text-[#475569]">
                      {[rec.termStarted, rec.termEnded].filter(Boolean).join(' → ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditor(rec)}
                          className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#1E293B] hover:border-[#166534] hover:text-[#166534] cursor-pointer"
                        >
                          Edit
                        </button>
                        {roleDef?.canDeleteAny && !rec.isBaselineDefault && (
                          <button
                            type="button"
                            onClick={() => handleDelete(rec)}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {records.map((rec) => {
            const canDeleteThis =
              !(activeLevel === 'state' && ['chief_minister', 'minister_pr_rd'].includes(rec.recordId)) &&
              roleDef?.canDeleteAny;

            return (
              <article
                key={rec.recordId}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E2E8F0] bg-slate-100">
                    {rec.photoUrl ? (
                      <img
                        src={rec.photoUrl}
                        alt={rec.fullName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserCheck className="h-7 w-7 text-slate-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                      {rec.designationTitle}
                    </span>
                    <h3 className="mt-1 truncate text-base font-bold text-[#1E293B]">
                      {rec.fullName}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {rec.constituency || rec.assignedWard ? (
                        <span>
                          {rec.constituency ? `Constituency: ${rec.constituency}` : ''}
                          {rec.assignedWard ? ` • Ward ${rec.assignedWard}` : ''}
                        </span>
                      ) : (
                        <span>{rec.termEnded || 'Active / Incumbent'}</span>
                      )}
                    </p>
                    {isSuperAdmin && rec.folderPath && (
                      <p className="mt-1 truncate text-[11px] font-medium text-[#166534]">
                        Drive Path: {rec.folderPath}
                      </p>
                    )}
                    {rec.securityAuditLog?.operatorName && (
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        Updated by {rec.securityAuditLog.operatorName}
                        {rec.securityAuditLog.operatorEmployeeId
                          ? ` (ID: ${rec.securityAuditLog.operatorEmployeeId})`
                          : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                  <button
                    type="button"
                    onClick={() => openEditor(rec)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#1E293B] hover:border-[#166534] hover:text-[#166534] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit / Upload Photo</span>
                  </button>
                  {canDeleteThis && (
                    <button
                      type="button"
                      onClick={() => handleDelete(rec)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <h3 className="text-base font-bold text-[#1E293B]">
                {editing ? `Update ${editing.fullName}` : `Add Official (${activeLevel})`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-4">
              {formError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {activeLevel === 'constituency' && !editing && (
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={chamber}
                    onChange={(e) => setChamber(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <option value="mla">MLA (Assembly)</option>
                    <option value="mp">MP (Parliamentary)</option>
                  </select>
                  <select
                    required
                    value={constituencyId}
                    onChange={(e) => setConstituencyId(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <option value="">Select Constituency</option>
                    {(chamber === 'mp' ? constituencies.parliamentary : constituencies.assembly).map(
                      (c) => (
                        <option key={c.constituencyId} value={c.constituencyId}>
                          {c.name} ({c.constituencyId})
                        </option>
                      )
                    )}
                  </select>
                </div>
              )}

              {activeLevel === 'village' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">
                        Village Position *
                      </label>
                      <select
                        value={villageRoleKey}
                        disabled={Boolean(editing)}
                        onChange={(e) => handleVillageRoleChange(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold disabled:bg-slate-100"
                      >
                        <option value="sarpanch">Sarpanch</option>
                        <option value="ward_member">Ward Member</option>
                        <option value="upa_sarpanch">Upa-Sarpanch (Assign from Ward Member)</option>
                      </select>
                    </div>

                    {villageRoleKey === 'ward_member' && (
                      <div>
                        <label className="block text-xs font-semibold text-[#1E293B]">
                          Ward Number *
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={assignedWard}
                          onChange={(e) => setAssignedWard(e.target.value)}
                          placeholder="e.g., 1"
                          className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                        />
                        {duplicateWardConflict && (
                          <p className="mt-1 text-[11px] font-bold text-red-600">
                            Ward {assignedWard} is already assigned to {duplicateWardConflict.fullName}. Duplicate wards are not allowed.
                          </p>
                        )}
                      </div>
                    )}

                    {villageRoleKey === 'upa_sarpanch' && (
                      <div>
                        <label className="block text-xs font-semibold text-[#1E293B]">
                          Select Ward Member to Assign *
                        </label>
                        {existingWardMembers.length === 0 ? (
                          <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                            Add all Ward Members first before assigning Upa-Sarpanch.
                          </p>
                        ) : (
                          <select
                            required
                            value={selectedUpaWardId}
                            onChange={(e) => handleSelectUpaWardMember(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                          >
                            <option value="">-- Select Ward Member --</option>
                            {existingWardMembers.map((w) => {
                              const wNum =
                                w.assignedWard ||
                                String(w.recordId || '').replace(/^wards\//, '').replace(/_ward$/i, '').replace(/^0+/, '');
                              return (
                                <option key={w.recordId} value={w.recordId}>
                                  Ward {wNum} — {w.fullName}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter official full name"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Sri N. Chandrababu Naidu"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Designation Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={designationTitle}
                      onChange={(e) => setDesignationTitle(e.target.value)}
                      placeholder="e.g., Chief Minister / District Collector / Tahsildar"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              {!isHistoryLevel && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Mobile Number</label>
                      <input
                        type="text"
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Email</label>
                      <input
                        type="email"
                        value={emailId}
                        onChange={(e) => setEmailId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Gender</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Select --</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Others">Others</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">Caste Category</label>
                      <input
                        type="text"
                        value={casteCategory}
                        onChange={(e) => setCasteCategory(e.target.value)}
                        placeholder="e.g., SC / ST / BC / OC"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B]">
                        Education Qualification
                      </label>
                      <input
                        type="text"
                        value={educationQualification}
                        onChange={(e) => setEducationQualification(e.target.value)}
                        placeholder="e.g., SSC / GRADUATION"
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                </>
              )}

              {isHistoryLevel && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Order / S.No</label>
                    <input
                      type="number"
                      min="1"
                      value={serialNo}
                      onChange={(e) => setSerialNo(e.target.value)}
                      placeholder="1"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Era / Phase</label>
                    <input
                      type="text"
                      value={era}
                      onChange={(e) => setEra(e.target.value)}
                      placeholder="e.g., Andhra State / 2021–2026"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Party / Remarks</label>
                    <input
                      type="text"
                      value={party || remarks}
                      onChange={(e) => {
                        setParty(e.target.value);
                        setRemarks(e.target.value);
                      }}
                      placeholder="Party or notes"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">Term Started</label>
                  <input
                    type="text"
                    value={termStarted}
                    onChange={(e) => {
                      setTermStarted(e.target.value);
                      if (e.target.value.trim()) setTermStartedPrompt(false);
                    }}
                    placeholder="YYYY-MM-DD or YYYY"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">Term Ended / Status</label>
                  <input
                    type="text"
                    value={termEnded}
                    onChange={(e) => setTermEnded(e.target.value)}
                    placeholder="YYYY-MM-DD or Present / Incumbent"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {!termStarted.trim() && (
                <div
                  className={`rounded-xl border p-3 ${
                    termStartedPrompt
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-[#E2E8F0] bg-[#F8FAFC]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#1E293B]">
                    {termStartedPrompt
                      ? 'Term Started date is not mentioned — select when the term started:'
                      : 'Term Started not mentioned? Quick select:'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const val = getPresetTermDate('year');
                        setTermStarted(val);
                        setFormError('');
                        if (termStartedPrompt) executeSave(val);
                      }}
                      className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#166534] hover:bg-emerald-50 cursor-pointer"
                    >
                      Started This Year ({getPresetTermDate('year')})
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const val = getPresetTermDate('month');
                        setTermStarted(val);
                        setFormError('');
                        if (termStartedPrompt) executeSave(val);
                      }}
                      className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#166534] hover:bg-emerald-50 cursor-pointer"
                    >
                      Started This Month ({getPresetTermDate('month')})
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const val = getPresetTermDate('now');
                        setTermStarted(val);
                        setFormError('');
                        if (termStartedPrompt) executeSave(val);
                      }}
                      className="rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D] cursor-pointer"
                    >
                      Started Now ({getPresetTermDate('now')})
                    </button>
                  </div>
                </div>
              )}

              {isHistoryLevel && (
                <label className="flex items-center gap-2 text-xs font-semibold text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={isCurrent}
                    onChange={(e) => setIsCurrent(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#166534]"
                  />
                  <span>Mark as Present / Incumbent Tenure</span>
                </label>
              )}

              {/* Official Photo Upload + Remove Option (Drive options only for Super Admin) */}
              {!isHistoryLevel && (
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                    {isSuperAdmin ? (
                      <>
                        <FolderTree className="h-4 w-4 text-[#166534]" />
                        <span>Official Photo &amp; Target Drive Folder (Optional)</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4 text-[#166534]" />
                        <span>Official Photo (Optional)</span>
                      </>
                    )}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      <span>{photoPreview ? 'Change Photo' : 'Upload Photo'}</span>
                    </button>
                    {photoPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoFile(null);
                          setPhotoPreview(null);
                          setRemovePhoto(true);
                          if (fileRef.current) fileRef.current.value = '';
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove Photo</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setPhotoFile(f);
                      setPhotoPreview(URL.createObjectURL(f));
                      setRemovePhoto(false);
                    }
                  }}
                />
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Preview"
                    className="h-24 w-24 rounded-xl border border-[#E2E8F0] object-cover"
                  />
                ) : removePhoto ? (
                  <p className="text-[11px] font-semibold text-amber-800">
                    Photo removed — click Save below to apply.
                  </p>
                ) : null}

                {isSuperAdmin && (
                  <select
                    value={existingFolderId}
                    onChange={(e) => setExistingFolderId(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
                  >
                    <option value="">
                      Auto-Reuse Level Path (or Existing Linked Folder)
                    </option>
                    {knownFolders.map((f) => (
                      <option key={f.driveFolderId} value={f.driveFolderId}>
                        {f.fullPath}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              )}

              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    saving ||
                    Boolean(duplicateWardConflict) ||
                    (activeLevel === 'village' &&
                      villageRoleKey === 'upa_sarpanch' &&
                      existingWardMembers.length === 0)
                  }
                >
                  {saving ? 'Saving...' : 'Save & Publish Directly'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
