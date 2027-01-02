import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  Crown,
  Edit3,
  FolderTree,
  GraduationCap,
  Landmark,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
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
import { getNameInitials, NameInitialsAvatar } from '../common/NameInitialsAvatar';
import {
  computeTenureDuration,
  formatNameWithSalutation,
  resolveDesignationPriority,
  sortHistoryChronologically,
} from '../../utils/adminPriority';

const ALL_LEVEL_TABS = [
  { key: 'state', label: 'Higher Admin (State)', minScope: 'state', isHistory: false },
  { key: 'constituency', label: 'Constituencies (MLA & MP)', minScope: 'district', isHistory: false },
  { key: 'district', label: 'District Administration', minScope: 'district', isHistory: false },
  { key: 'mandal', label: 'Mandal Administration', minScope: 'mandal', isHistory: false },
  { key: 'village', label: 'Village Administration', minScope: 'village', isHistory: false },
  { key: 'history_cm', label: 'List of Chief Ministers', minScope: 'state', isHistory: true },
  { key: 'history_pr_ministers', label: 'List of PR Ministers', minScope: 'state', isHistory: true },
  { key: 'history_sarpanchs', label: 'List of Village Sarpanchs', minScope: 'village', isHistory: true },
  { key: 'panchayat_staff', label: 'Panchayat Staff', minScope: 'village', isHistory: false },
  { key: 'sachivalayam_staff', label: 'Sachivalayam Staff', minScope: 'village', isHistory: false },
];

const SCOPE_RANK = { state: 4, district: 3, mandal: 2, village: 1 };

const normalizeWardToken = (w) => {
  const clean = String(w || '').trim();
  if (!clean) return '';
  return clean.replace(/^0+/, '') || '0';
};

const extractWardNum = (rec) =>
  normalizeWardToken(
    rec?.assignedWard ||
      (String(rec?.recordId || '').startsWith('wards/')
        ? String(rec.recordId).replace(/^wards\//, '').replace(/_ward$/i, '')
        : '')
  );

function isSarpanchRecord(r) {
  return (
    r?.roleKey === 'sarpanch' ||
    r?.recordId === 'sarpanch' ||
    (/sarpanch/i.test(r?.designationTitle || '') && !/upa|vice|secretary/i.test(r?.designationTitle || ''))
  );
}

function isUpaSarpanchRecord(r) {
  return (
    r?.roleKey === 'upa_sarpanch' ||
    r?.recordId === 'upa_sarpanch' ||
    /upa|vice/i.test(r?.designationTitle || '')
  );
}

function isSecretaryRecord(r) {
  return (
    r?.roleKey === 'secretary' ||
    r?.recordId === 'secretary' ||
    /panchayat\s*secretary|secretary/i.test(r?.designationTitle || '')
  );
}

function isMptcRecord(r) {
  return r?.roleKey === 'mptc' || r?.recordId === 'mptc' || /\bmptc\b/i.test(r?.designationTitle || '');
}

function isZptcRecord(r) {
  return (
    r?.roleKey === 'zptc' ||
    r?.recordId === 'zptc' ||
    r?.recordId === 'mnd_zptc' ||
    /\bzptc\b/i.test(r?.designationTitle || '')
  );
}

function isMppRecord(r) {
  return (
    r?.roleKey === 'mpp' ||
    r?.recordId === 'mnd_mpp' ||
    (/\bmpp\b|mandal\s*parishad\s*president|mandal\s*president/i.test(r?.designationTitle || '') &&
      !/vice/i.test(r?.designationTitle || ''))
  );
}

function isMpdoRecord(r) {
  return (
    r?.roleKey === 'mpdo' ||
    r?.recordId === 'mnd_mpdo' ||
    /\bmpdo\b|mandal\s*parishad\s*development/i.test(r?.designationTitle || '')
  );
}

function isTahsildarRecord(r) {
  return (
    r?.roleKey === 'tahsildar' ||
    r?.recordId === 'mnd_tahsildar' ||
    /tahsildar|\bmro\b|mandal\s*revenue/i.test(r?.designationTitle || '')
  );
}

function isEordRecord(r) {
  return (
    r?.roleKey === 'eord' ||
    r?.recordId === 'mnd_eord' ||
    /\beord\b|extension\s*officer/i.test(r?.designationTitle || '')
  );
}

function isCollectorRecord(r) {
  return (
    r?.roleKey === 'district_collector' ||
    r?.recordId === 'dist_collector' ||
    (/collector/i.test(r?.designationTitle || '') && !/joint/i.test(r?.designationTitle || ''))
  );
}

function isZpChairmanRecord(r) {
  return (
    r?.roleKey === 'zp_chairman' ||
    r?.recordId === 'dist_zp_chairman' ||
    /zilla\s*parishad\s*chair(man|person)|\bzp\s*chair(man|person)/i.test(r?.designationTitle || '')
  );
}

function isJointCollectorRecord(r) {
  return (
    r?.roleKey === 'joint_collector' ||
    r?.recordId === 'dist_joint_collector' ||
    /joint\s*collector/i.test(r?.designationTitle || '')
  );
}

function isCeoZpRecord(r) {
  return (
    r?.roleKey === 'ceo_zp' ||
    r?.recordId === 'dist_ceo_zp' ||
    /\bceo\b|chief\s*executive\s*officer/i.test(r?.designationTitle || '')
  );
}

function isDpoRecord(r) {
  return (
    r?.roleKey === 'district_panchayat_officer' ||
    r?.recordId === 'dist_dpo' ||
    /\bdpo\b|district\s*panchayat\s*officer/i.test(r?.designationTitle || '')
  );
}

function isWardMemberRecord(r) {
  if (
    isSarpanchRecord(r) ||
    isUpaSarpanchRecord(r) ||
    isSecretaryRecord(r) ||
    isMptcRecord(r) ||
    isZptcRecord(r)
  ) {
    return false;
  }
  return (
    r?.roleKey === 'ward_member' ||
    String(r?.recordId || '').startsWith('wards/') ||
    Boolean(r?.assignedWard)
  );
}

function OfficialSummaryCard({
  rec,
  badgeLabel,
  badgeIcon: BadgeIcon = UserCheck,
  accentClass = 'bg-emerald-50 text-[#166534] border-emerald-200',
  onEdit,
  onDelete,
  canDelete,
  isSuperAdmin,
  emptyTitle,
  emptySubtitle,
  onAssignEmpty,
  assignLabel,
}) {
  if (!rec) {
    return (
      <article className="flex flex-col justify-between rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5">
        <div>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${accentClass}`}>
            <BadgeIcon className="h-3 w-3" />
            {badgeLabel}
          </span>
          <h3 className="mt-3 text-sm font-bold text-[#1E293B]">{emptyTitle}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{emptySubtitle}</p>
        </div>
        {onAssignEmpty && (
          <div className="mt-4 pt-3 border-t border-[#E2E8F0]">
            <Button size="sm" leftIcon={Plus} onClick={onAssignEmpty} className="w-full justify-center">
              {assignLabel || `Assign ${badgeLabel}`}
            </Button>
          </div>
        )}
      </article>
    );
  }

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs transition-colors hover:border-[#166534]/35">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${accentClass}`}>
            <BadgeIcon className="h-3 w-3" />
            {badgeLabel || rec.designationTitle}
          </span>
          {rec.gender && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                rec.gender === 'Female'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-slate-100 text-[#475569]'
              }`}
            >
              {rec.gender}
            </span>
          )}
        </div>

        <div className="mt-3.5 flex items-start gap-3.5">
          <NameInitialsAvatar
            name={rec.fullName}
            gender={rec.gender}
            photoUrl={rec.photoUrl}
            driveFileId={rec.driveFileId}
            className="h-14 w-14 rounded-2xl border border-[#E2E8F0] shadow-xs"
            textClassName="text-base"
          />

          <div className="min-w-0 flex-1">
            <h3 className="break-words text-base font-extrabold leading-snug text-[#1E293B]">
              {formatNameWithSalutation(rec.fullName, rec.prefix, rec.salutation)}
            </h3>
            <p className="mt-0.5 text-xs font-semibold text-[#166534]">
              {rec.designationTitle || badgeLabel}
            </p>
            {(rec.constituency || rec.assignedWard || rec.assignedVillageId || rec.assignedMandalId) && (
              <p className="mt-1 text-[11px] font-medium text-[#475569]">
                {[
                  rec.assignedVillageName || (rec.assignedVillageId ? `Village: ${rec.assignedVillageId}` : ''),
                  rec.assignedMandalName || (rec.assignedMandalId ? `Mandal: ${rec.assignedMandalId}` : ''),
                  rec.constituency || '',
                  rec.assignedWard ? `Ward ${rec.assignedWard}` : '',
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3.5 space-y-1 text-xs text-[#64748B]">
          {rec.mobileNumber && (
            <p className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
              <span className="font-semibold text-[#1E293B]">{rec.mobileNumber}</span>
            </p>
          )}
          {rec.emailId && rec.emailId !== 'N/A' && (
            <p className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
              <span className="break-all">{rec.emailId}</span>
            </p>
          )}
          {(rec.educationQualification || rec.qualification || rec.casteCategory || rec.castCategory) && (
            <p className="flex items-center gap-1.5 text-[11px]">
              <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
              <span>
                {[
                  rec.educationQualification || rec.qualification,
                  rec.casteCategory || rec.castCategory
                    ? `Category: ${rec.casteCategory || rec.castCategory}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </span>
            </p>
          )}
          {(rec.termStarted || rec.joiningDate || rec.termEnded) && (
            <p className="text-[11px] text-[#64748B]">
              {rec.termStarted || rec.joiningDate
                ? `Since: ${rec.termStarted || rec.joiningDate}`
                : 'Tenure'}{' '}
              &bull; {rec.termEnded || rec.status || 'Active / Incumbent'}
            </p>
          )}
          {isSuperAdmin && rec.folderPath && (
            <p className="truncate text-[10px] font-medium text-[#166534]">
              Drive: {rec.folderPath}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B] hover:border-[#166534] hover:text-[#166534] cursor-pointer"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Edit</span>
        </button>
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        )}
      </div>
    </article>
  );
}

export function AdministrationPanel({ employee, initialLevel = null, allowedLevelKeys = null }) {
  const roleDef = employee?.roleDef;
  const userRank = SCOPE_RANK[roleDef?.scopeLevel || 'village'] || 1;
  const isStaffMode = useMemo(
    () =>
      Array.isArray(allowedLevelKeys) &&
      allowedLevelKeys.every((k) => ['panchayat_staff', 'sachivalayam_staff'].includes(k)),
    [allowedLevelKeys]
  );

  const allowedTabs = useMemo(
    () =>
      ALL_LEVEL_TABS.filter((t) => {
        if (Array.isArray(allowedLevelKeys) && allowedLevelKeys.length > 0) {
          return allowedLevelKeys.includes(t.key);
        }
        return !['panchayat_staff', 'sachivalayam_staff'].includes(t.key) && userRank >= SCOPE_RANK[t.minScope];
      }),
    [userRank, allowedLevelKeys]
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

  // Direct Inline Form State (replaces popup dialogs cleanly)
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [villageRoleKey, setVillageRoleKey] = useState('ward_member');
  const [mandalRoleKey, setMandalRoleKey] = useState('mptc');
  const [districtRoleKey, setDistrictRoleKey] = useState('zptc');
  const [assignedVillageId, setAssignedVillageId] = useState('');
  const [assignedMandalId, setAssignedMandalId] = useState('');
  const [assignedWard, setAssignedWard] = useState('');
  const [selectedUpaWardId, setSelectedUpaWardId] = useState('');
  const [selectedMppMptcId, setSelectedMppMptcId] = useState('');
  const [selectedZpZptcId, setSelectedZpZptcId] = useState('');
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
  const [territorialConstituency, setTerritorialConstituency] = useState('');
  const [existingFolderId, setExistingFolderId] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [era, setEra] = useState('');
  const [party, setParty] = useState('');
  const [duration, setDuration] = useState('');
  const [durationManual, setDurationManual] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fileRef = useRef(null);
  const formPanelRef = useRef(null);
  const isHistoryLevel = activeLevel.startsWith('history_');
  const isSuperAdmin = employee?.role === 'super_admin';
  const isVillageScoped = roleDef?.scopeLevel === 'village';
  const canEdit = employee?.officeStatus !== 'relieved';

  // Village Structured Governance Buckets
  const sarpanchRecord = useMemo(
    () => (activeLevel === 'village' ? records.find(isSarpanchRecord) || null : null),
    [activeLevel, records]
  );
  const upaSarpanchRecord = useMemo(
    () => (activeLevel === 'village' ? records.find(isUpaSarpanchRecord) || null : null),
    [activeLevel, records]
  );
  const secretaryRecord = useMemo(
    () => (activeLevel === 'village' ? records.find(isSecretaryRecord) || null : null),
    [activeLevel, records]
  );

  // Mandal Praja Parishad (Mandal Tier) Governance Buckets
  const mppRecord = useMemo(
    () => (activeLevel === 'mandal' ? records.find(isMppRecord) || null : null),
    [activeLevel, records]
  );
  const mandalZptcRecord = useMemo(
    () => (activeLevel === 'mandal' ? records.find(isZptcRecord) || null : null),
    [activeLevel, records]
  );
  const mpdoRecord = useMemo(
    () => (activeLevel === 'mandal' ? records.find(isMpdoRecord) || null : null),
    [activeLevel, records]
  );
  const tahsildarRecord = useMemo(
    () => (activeLevel === 'mandal' ? records.find(isTahsildarRecord) || null : null),
    [activeLevel, records]
  );
  const eordRecord = useMemo(
    () => (activeLevel === 'mandal' ? records.find(isEordRecord) || null : null),
    [activeLevel, records]
  );
  const mandalMptcMembers = useMemo(
    () => (activeLevel === 'mandal' ? records.filter(isMptcRecord) : []),
    [activeLevel, records]
  );
  const otherMandalOfficials = useMemo(
    () =>
      activeLevel === 'mandal'
        ? records.filter(
            (r) =>
              !isMppRecord(r) &&
              !isZptcRecord(r) &&
              !isMpdoRecord(r) &&
              !isTahsildarRecord(r) &&
              !isEordRecord(r) &&
              !isMptcRecord(r)
          )
        : [],
    [activeLevel, records]
  );

  // District Administration & Zilla Parishad (ZPTC -> ZP Chairman) Buckets
  const collectorRecord = useMemo(
    () => (activeLevel === 'district' ? records.find(isCollectorRecord) || null : null),
    [activeLevel, records]
  );
  const zpChairmanRecord = useMemo(
    () => (activeLevel === 'district' ? records.find(isZpChairmanRecord) || null : null),
    [activeLevel, records]
  );
  const jointCollectorRecord = useMemo(
    () => (activeLevel === 'district' ? records.find(isJointCollectorRecord) || null : null),
    [activeLevel, records]
  );
  const ceoZpRecord = useMemo(
    () => (activeLevel === 'district' ? records.find(isCeoZpRecord) || null : null),
    [activeLevel, records]
  );
  const dpoRecord = useMemo(
    () => (activeLevel === 'district' ? records.find(isDpoRecord) || null : null),
    [activeLevel, records]
  );
  const districtZptcMembers = useMemo(
    () =>
      activeLevel === 'district'
        ? records
            .filter(isZptcRecord)
            .sort((a, b) =>
              String(a.assignedMandalName || a.assignedMandalId || a.mandalId || '').localeCompare(
                String(b.assignedMandalName || b.assignedMandalId || b.mandalId || '')
              )
            )
        : [],
    [activeLevel, records]
  );
  const otherDistrictOfficials = useMemo(
    () =>
      activeLevel === 'district'
        ? records.filter(
            (r) =>
              !isCollectorRecord(r) &&
              !isZpChairmanRecord(r) &&
              !isJointCollectorRecord(r) &&
              !isCeoZpRecord(r) &&
              !isDpoRecord(r) &&
              !isZptcRecord(r)
          )
        : [],
    [activeLevel, records]
  );
  const existingWardMembers = useMemo(
    () =>
      records
        .filter(isWardMemberRecord)
        .sort((a, b) => Number(extractWardNum(a) || 999) - Number(extractWardNum(b) || 999)),
    [records]
  );

  const sortedRecords = useMemo(() => {
    if (isHistoryLevel) return sortHistoryChronologically(records);
    return [...records].sort((a, b) => {
      const pa = resolveDesignationPriority({
        level: activeLevel,
        category: activeLevel,
        roleKey: a.roleKey,
        designationTitle: a.designationTitle || a.designation || a.role,
        assignedWard: a.assignedWard,
        orderNumber: a.orderNumber,
        orderRank: a.orderRank,
      });
      const pb = resolveDesignationPriority({
        level: activeLevel,
        category: activeLevel,
        roleKey: b.roleKey,
        designationTitle: b.designationTitle || b.designation || b.role,
        assignedWard: b.assignedWard,
        orderNumber: b.orderNumber,
        orderRank: b.orderRank,
      });
      if (pa !== pb) return pa - pb;
      return String(a.fullName || '').localeCompare(String(b.fullName || ''));
    });
  }, [records, activeLevel, isHistoryLevel]);

  const suggestedNextWard = useMemo(() => {
    const used = new Set(existingWardMembers.map((w) => Number(extractWardNum(w))).filter(Boolean));
    let n = 1;
    while (used.has(n) && n < 200) n += 1;
    return String(n);
  }, [existingWardMembers]);

  const duplicateWardConflict = useMemo(() => {
    if (activeLevel !== 'village' || villageRoleKey !== 'ward_member') return null;
    const targetNorm = normalizeWardToken(assignedWard);
    if (!targetNorm) return null;
    return (
      existingWardMembers.find((w) => {
        if (editing?.recordId && w.recordId === editing.recordId) return false;
        const wNorm = extractWardNum(w);
        return wNorm && wNorm === targetNorm;
      }) || null
    );
  }, [activeLevel, villageRoleKey, assignedWard, existingWardMembers, editing?.recordId]);

  const duplicateMptcVillageConflict = useMemo(() => {
    if (activeLevel !== 'mandal' || mandalRoleKey !== 'mptc') return null;
    const targetV = String(assignedVillageId || '').trim().toLowerCase();
    if (!targetV) return null;
    return (
      mandalMptcMembers.find((m) => {
        if (editing?.recordId && m.recordId === editing.recordId) return false;
        return String(m.assignedVillageId || '').trim().toLowerCase() === targetV;
      }) || null
    );
  }, [activeLevel, mandalRoleKey, assignedVillageId, mandalMptcMembers, editing?.recordId]);

  const duplicateZptcMandalConflict = useMemo(() => {
    if (activeLevel !== 'district' || districtRoleKey !== 'zptc') return null;
    const targetM = String(assignedMandalId || '').trim().toLowerCase();
    if (!targetM) return null;
    return (
      districtZptcMembers.find((z) => {
        const zM = String(z.assignedMandalId || z.mandalId || '').trim().toLowerCase();
        if (editing?.recordId && z.recordId === editing.recordId && zM === targetM) return false;
        return zM === targetM;
      }) || null
    );
  }, [activeLevel, districtRoleKey, assignedMandalId, districtZptcMembers, editing]);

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
    if (
      ['village', 'history_sarpanchs', 'panchayat_staff', 'sachivalayam_staff'].includes(activeLevel) &&
      (!districtId || !mandalId || !villageId)
    ) {
      return;
    }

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
    setFormOpen(false);
  }, [loadRecords]);

  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  /**
   * Opens the direct form modal centered in the current viewport without jumping/scrolling,
   * for an explicit village/mandal/district position slot or a new entry.
   */
  const openDirectForm = (rec = null, forcedRole = null) => {
    setEditing(rec);
    setFormError('');

    let derivedVillageRole = forcedRole || 'ward_member';
    if (activeLevel === 'village' && !forcedRole) {
      if (rec) {
        if (isSarpanchRecord(rec)) derivedVillageRole = 'sarpanch';
        else if (isUpaSarpanchRecord(rec)) derivedVillageRole = 'upa_sarpanch';
        else if (isSecretaryRecord(rec)) derivedVillageRole = 'secretary';
        else derivedVillageRole = 'ward_member';
      } else {
        derivedVillageRole = !sarpanchRecord
          ? 'sarpanch'
          : !secretaryRecord
            ? 'secretary'
            : 'ward_member';
      }
    }
    setVillageRoleKey(derivedVillageRole);

    let derivedMandalRole = forcedRole || 'mptc';
    if (activeLevel === 'mandal' && !forcedRole) {
      if (rec) {
        if (isMppRecord(rec)) derivedMandalRole = 'mpp';
        else if (isZptcRecord(rec)) derivedMandalRole = 'zptc';
        else if (isMpdoRecord(rec)) derivedMandalRole = 'mpdo';
        else if (isTahsildarRecord(rec)) derivedMandalRole = 'tahsildar';
        else if (isEordRecord(rec)) derivedMandalRole = 'eord';
        else if (isMptcRecord(rec)) derivedMandalRole = 'mptc';
        else derivedMandalRole = 'other';
      } else {
        derivedMandalRole = 'mptc';
      }
    }
    setMandalRoleKey(derivedMandalRole);

    let derivedDistrictRole = forcedRole || 'zptc';
    if (activeLevel === 'district' && !forcedRole) {
      if (rec) {
        if (isCollectorRecord(rec)) derivedDistrictRole = 'district_collector';
        else if (isZpChairmanRecord(rec)) derivedDistrictRole = 'zp_chairman';
        else if (isJointCollectorRecord(rec)) derivedDistrictRole = 'joint_collector';
        else if (isCeoZpRecord(rec)) derivedDistrictRole = 'ceo_zp';
        else if (isDpoRecord(rec)) derivedDistrictRole = 'district_panchayat_officer';
        else if (isZptcRecord(rec)) derivedDistrictRole = 'zptc';
        else derivedDistrictRole = 'other';
      } else {
        derivedDistrictRole = 'zptc';
      }
    }
    setDistrictRoleKey(derivedDistrictRole);

    const assignedVillageDefault =
      rec?.assignedVillageId ||
      (activeLevel === 'mandal' && derivedMandalRole === 'mptc'
        ? villages.find(
            (v) =>
              !mandalMptcMembers.some(
                (m) => String(m.assignedVillageId || '').toLowerCase() === String(v.panchayatId || '').toLowerCase()
              )
          )?.panchayatId ||
          villages[0]?.panchayatId ||
          ''
        : '');
    setAssignedVillageId(assignedVillageDefault);

    const assignedMandalDefault =
      rec?.assignedMandalId ||
      rec?.mandalId ||
      (activeLevel === 'mandal' && derivedMandalRole === 'zptc'
        ? mandalId
        : activeLevel === 'district' && derivedDistrictRole === 'zptc'
          ? mandals.find(
              (m) =>
                !districtZptcMembers.some(
                  (z) =>
                    String(z.assignedMandalId || z.mandalId || '').toLowerCase() ===
                    String(m.mandalId || '').toLowerCase()
                )
            )?.mandalId ||
            mandals[0]?.mandalId ||
            ''
          : '');
    setAssignedMandalId(assignedMandalDefault);

    setSelectedMppMptcId(
      activeLevel === 'mandal' && derivedMandalRole === 'mpp'
        ? rec?.sourceMptcRecordId ||
            mandalMptcMembers.find(
              (m) =>
                (rec?.assignedVillageId && m.assignedVillageId === rec.assignedVillageId) ||
                (rec?.fullName && String(m.fullName).toLowerCase() === String(rec.fullName).toLowerCase())
            )?.recordId ||
            ''
        : ''
    );
    setSelectedZpZptcId(
      activeLevel === 'district' && derivedDistrictRole === 'zp_chairman'
        ? rec?.sourceZptcRecordId ||
            districtZptcMembers.find(
              (z) =>
                (rec?.assignedMandalId && (z.assignedMandalId || z.mandalId) === rec.assignedMandalId) ||
                (rec?.fullName && String(z.fullName).toLowerCase() === String(rec.fullName).toLowerCase())
            )?.recordId ||
            ''
        : ''
    );

    const wardVal = rec
      ? extractWardNum(rec)
      : activeLevel === 'village' && derivedVillageRole === 'ward_member'
        ? suggestedNextWard
        : '';
    setAssignedWard(wardVal);
    setSelectedUpaWardId(
      derivedVillageRole === 'upa_sarpanch' && wardVal
        ? existingWardMembers.find((w) => extractWardNum(w) === wardVal)?.recordId || ''
        : ''
    );

    setFullName(rec?.fullName || '');
    setDesignationTitle(
      activeLevel === 'village'
        ? derivedVillageRole === 'sarpanch'
          ? 'Sarpanch'
          : derivedVillageRole === 'upa_sarpanch'
            ? 'Upa-Sarpanch'
            : derivedVillageRole === 'secretary'
              ? rec?.designationTitle || 'Panchayat Secretary'
              : 'Ward Member'
        : activeLevel === 'mandal'
          ? rec?.designationTitle ||
            (derivedMandalRole === 'mpp'
              ? 'Mandal Parishad President (MPP)'
              : derivedMandalRole === 'zptc'
                ? 'ZPTC Member'
                : derivedMandalRole === 'mptc'
                  ? 'MPTC Member'
                  : derivedMandalRole === 'mpdo'
                    ? 'Mandal Parishad Development Officer (MPDO)'
                    : derivedMandalRole === 'tahsildar'
                      ? 'Tahsildar (MRO)'
                      : derivedMandalRole === 'eord'
                        ? 'Extension Officer (PR & RD)'
                        : '')
          : activeLevel === 'district'
            ? rec?.designationTitle ||
              (derivedDistrictRole === 'district_collector'
                ? 'District Collector & District Magistrate'
                : derivedDistrictRole === 'zp_chairman'
                  ? 'Zilla Parishad Chairman'
                  : derivedDistrictRole === 'joint_collector'
                    ? 'Joint Collector & Addl. District Magistrate'
                    : derivedDistrictRole === 'ceo_zp'
                      ? 'CEO, Zilla Parishad'
                      : derivedDistrictRole === 'district_panchayat_officer'
                        ? 'District Panchayat Officer'
                        : derivedDistrictRole === 'zptc'
                          ? 'ZPTC Member'
                          : '')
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
    setTermStarted(rec?.termStarted || rec?.joiningDate || '');
    setTermStartedPrompt(false);
    setTermEnded(rec ? rec.termEnded || rec.status || '' : isHistoryLevel ? '' : 'Active / Incumbent');
    setMobileNumber(rec?.mobileNumber || '');
    setEmailId(rec?.emailId && rec.emailId !== 'N/A' ? rec.emailId : '');
    setTerritorialConstituency(rec?.constituency || '');
    setExistingFolderId('');
    setPhotoFile(null);
    setPhotoPreview(rec?.photoUrl || null);
    setRemovePhoto(false);
    setEra(
      rec?.era ||
        (activeLevel === 'history_cm' || activeLevel === 'history_pr_ministers'
          ? 'Andhra Pradesh (Post-Bifurcation)'
          : activeLevel === 'history_sarpanchs'
            ? 'Former Gram Panchayat Tenure'
            : '')
    );
    setParty(rec?.party || '');
    setDuration(rec?.duration || '');
    setDurationManual(Boolean(rec?.duration));
    setRemarks(rec?.remarks || '');
    setIsCurrent(Boolean(rec?.isCurrent) || /present|incumbent/i.test(rec?.termEnded || ''));
    setFormOpen(true);
  };

  const handleSelectUpaWardMember = (wardRecordId) => {
    setSelectedUpaWardId(wardRecordId);
    setFormError('');
    const member = existingWardMembers.find((w) => w.recordId === wardRecordId);
    if (!member) return;
    setPrefix(member.prefix || '');
    setFullName(member.fullName || '');
    setGender(member.gender || '');
    setCasteCategory(member.casteCategory || member.castCategory || '');
    setEducationQualification(member.educationQualification || member.qualification || '');
    setMobileNumber(member.mobileNumber || '');
    setEmailId(member.emailId || '');
    setAssignedWard(extractWardNum(member));
    if (!photoFile && member.photoUrl) {
      setPhotoPreview(member.photoUrl);
      setRemovePhoto(false);
    }
  };

  const handleSelectMppMptc = (mptcRecordId) => {
    setSelectedMppMptcId(mptcRecordId);
    setFormError('');
    const member = mandalMptcMembers.find((m) => m.recordId === mptcRecordId);
    if (!member) return;
    setPrefix(member.prefix || '');
    setFullName(member.fullName || '');
    setGender(member.gender || '');
    setCasteCategory(member.casteCategory || member.castCategory || '');
    setEducationQualification(member.educationQualification || member.qualification || '');
    setMobileNumber(member.mobileNumber || '');
    setEmailId(member.emailId && member.emailId !== 'N/A' ? member.emailId : '');
    setAssignedVillageId(member.assignedVillageId || '');
    const vLabel = member.assignedVillageName || member.assignedVillageId || '';
    const mName = mandals.find((x) => x.mandalId === mandalId)?.name || mandalId;
    setTerritorialConstituency(
      vLabel ? `MPP ${mName} (${vLabel} MPTC)` : `MPP ${mName}`
    );
    if (!photoFile && member.photoUrl) {
      setPhotoPreview(member.photoUrl);
      setRemovePhoto(false);
    }
  };

  const handleSelectZpZptc = (zptcKey) => {
    setSelectedZpZptcId(zptcKey);
    setFormError('');
    const member = districtZptcMembers.find(
      (z) => `${z.assignedMandalId || z.mandalId}::${z.recordId}` === zptcKey || z.recordId === zptcKey
    );
    if (!member) return;
    setPrefix(member.prefix || '');
    setFullName(member.fullName || '');
    setGender(member.gender || '');
    setCasteCategory(member.casteCategory || member.castCategory || '');
    setEducationQualification(member.educationQualification || member.qualification || '');
    setMobileNumber(member.mobileNumber || '');
    setEmailId(member.emailId && member.emailId !== 'N/A' ? member.emailId : '');
    const mIdVal = member.assignedMandalId || member.mandalId || '';
    const mLabel = member.assignedMandalName || mandals.find((x) => x.mandalId === mIdVal)?.name || mIdVal;
    const dName = districts.find((x) => x.districtId === districtId)?.name || districtId;
    setAssignedMandalId(mIdVal);
    setTerritorialConstituency(
      mLabel ? `${dName} Zilla Parishad (ZPTC ${mLabel})` : `${dName} Zilla Parishad`
    );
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
    if (!effectiveTermStarted && !isHistoryLevel) {
      setTermStartedPrompt(true);
      setFormError(
        isStaffMode
          ? 'Please enter Joining Date or pick a quick preset below.'
          : 'Term Started date is missing. Enter it or choose a quick preset below.'
      );
      return;
    }
    setTermStartedPrompt(false);
    setSaving(true);
    setBanner(null);
    try {
      const fd = new FormData();
      const isDistrictZptcSave = activeLevel === 'district' && districtRoleKey === 'zptc';
      fd.append('level', isDistrictZptcSave ? 'mandal' : activeLevel);
      if (editing?.recordId) fd.append('recordId', editing.recordId);
      if (districtId) fd.append('districtId', districtId);
      if (isDistrictZptcSave && assignedMandalId) {
        fd.append('mandalId', assignedMandalId);
      } else if (mandalId) {
        fd.append('mandalId', mandalId);
      }
      if (villageId) fd.append('villageId', villageId);
      if (activeLevel === 'constituency') {
        fd.append('chamber', chamber);
        fd.append('constituencyId', constituencyId);
      }
      if (activeLevel === 'village') {
        fd.append('roleKey', villageRoleKey);
        if (assignedWard) fd.append('assignedWard', String(assignedWard).trim());
      } else if (activeLevel === 'mandal') {
        fd.append('roleKey', mandalRoleKey);
        if (mandalRoleKey === 'mptc' && assignedVillageId) {
          fd.append('assignedVillageId', String(assignedVillageId).trim());
          const matchedVillage = villages.find((v) => v.panchayatId === assignedVillageId);
          if (matchedVillage?.name) {
            fd.append('assignedVillageName', matchedVillage.name);
          }
        }
        if (mandalRoleKey === 'mpp') {
          if (selectedMppMptcId) fd.append('sourceMptcRecordId', selectedMppMptcId);
          if (assignedVillageId) {
            fd.append('assignedVillageId', String(assignedVillageId).trim());
            const mv = villages.find((v) => v.panchayatId === assignedVillageId);
            if (mv?.name) fd.append('assignedVillageName', mv.name);
          }
        }
        if (mandalRoleKey === 'zptc') {
          const mIdTarget = assignedMandalId || mandalId;
          if (mIdTarget) {
            fd.append('assignedMandalId', mIdTarget);
            const mm = mandals.find((m) => m.mandalId === mIdTarget);
            if (mm?.name) fd.append('assignedMandalName', mm.name);
          }
        }
      } else if (activeLevel === 'district') {
        fd.append('roleKey', districtRoleKey);
        if (districtRoleKey === 'zptc' && assignedMandalId) {
          fd.append('assignedMandalId', String(assignedMandalId).trim());
          const mm = mandals.find((m) => m.mandalId === assignedMandalId);
          if (mm?.name) fd.append('assignedMandalName', mm.name);
        }
        if (districtRoleKey === 'zp_chairman') {
          const selectedZ = districtZptcMembers.find(
            (z) =>
              `${z.assignedMandalId || z.mandalId}::${z.recordId}` === selectedZpZptcId ||
              z.recordId === selectedZpZptcId
          );
          if (selectedZ?.recordId) fd.append('sourceZptcRecordId', selectedZ.recordId);
          if (assignedMandalId) {
            fd.append('assignedMandalId', String(assignedMandalId).trim());
            const mm = mandals.find((m) => m.mandalId === assignedMandalId);
            if (mm?.name) fd.append('assignedMandalName', mm.name);
          }
        }
      }

      const effectiveTitle =
        activeLevel === 'village'
          ? villageRoleKey === 'sarpanch'
            ? 'Sarpanch'
            : villageRoleKey === 'upa_sarpanch'
              ? 'Upa-Sarpanch'
              : villageRoleKey === 'secretary'
                ? designationTitle.trim() || 'Panchayat Secretary'
                : 'Ward Member'
          : activeLevel === 'mandal'
            ? designationTitle.trim() ||
              (mandalRoleKey === 'mpp'
                ? 'Mandal Parishad President (MPP)'
                : mandalRoleKey === 'zptc'
                  ? 'ZPTC Member'
                  : mandalRoleKey === 'mptc'
                    ? 'MPTC Member'
                    : mandalRoleKey === 'mpdo'
                      ? 'Mandal Parishad Development Officer (MPDO)'
                      : mandalRoleKey === 'tahsildar'
                        ? 'Tahsildar (MRO)'
                        : mandalRoleKey === 'eord'
                          ? 'Extension Officer (PR & RD)'
                          : 'Mandal Official')
            : activeLevel === 'district'
              ? designationTitle.trim() ||
                (districtRoleKey === 'district_collector'
                  ? 'District Collector & District Magistrate'
                  : districtRoleKey === 'zp_chairman'
                    ? 'Zilla Parishad Chairman'
                    : districtRoleKey === 'joint_collector'
                      ? 'Joint Collector & Addl. District Magistrate'
                      : districtRoleKey === 'ceo_zp'
                        ? 'CEO, Zilla Parishad'
                        : districtRoleKey === 'district_panchayat_officer'
                          ? 'District Panchayat Officer'
                          : districtRoleKey === 'zptc'
                            ? 'ZPTC Member'
                            : 'District Official')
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
      if (effectiveTermStarted) {
        fd.append('termStarted', effectiveTermStarted);
        if (isStaffMode) fd.append('joiningDate', effectiveTermStarted);
      }
      if (termEnded) fd.append('termEnded', termEnded);
      if (mobileNumber) fd.append('mobileNumber', mobileNumber);
      if (emailId) fd.append('emailId', emailId);
      let resolvedConstituency = territorialConstituency.trim();
      if (activeLevel === 'mandal' && mandalRoleKey === 'mptc') {
        const matchedV = villages.find((v) => v.panchayatId === assignedVillageId);
        const vLabel = matchedV?.name || assignedVillageId;
        resolvedConstituency = vLabel ? `MPTC ${vLabel}` : '';
      } else if (
        (activeLevel === 'mandal' && mandalRoleKey === 'zptc') ||
        (activeLevel === 'district' && districtRoleKey === 'zptc')
      ) {
        const targetM = assignedMandalId || mandalId;
        const matchedM = mandals.find((m) => m.mandalId === targetM);
        const mLabel = matchedM?.name || targetM;
        resolvedConstituency = mLabel ? `ZPTC ${mLabel}` : '';
      }
      if (resolvedConstituency) fd.append('constituency', resolvedConstituency);

      if (isHistoryLevel) {
        const finalEnded = isCurrent ? 'Present' : termEnded.trim();
        const autoDur = computeTenureDuration(effectiveTermStarted, finalEnded, isCurrent);
        fd.append('era', era.trim());
        fd.append('party', party.trim());
        fd.append('duration', (durationManual ? duration : duration || autoDur).trim());
        fd.append('remarks', remarks.trim());
        fd.append('isCurrent', String(isCurrent));
        if (isCurrent) fd.set('termEnded', 'Present');
      } else {
        if (isSuperAdmin && existingFolderId) fd.append('existingFolderId', existingFolderId);
        if (photoFile) {
          fd.append('photo', photoFile);
        } else if (removePhoto) {
          fd.append('removePhoto', 'true');
        } else if (
          photoPreview &&
          !photoPreview.startsWith('blob:') &&
          !photoPreview.startsWith('data:')
        ) {
          fd.append('photoUrl', photoPreview);
        }
      }

      await saveAdministrationRecord(fd);
      setFormOpen(false);
      setBanner({
        type: 'success',
        text: `Saved "${fullName.trim()}" (${effectiveTitle}) cleanly.`,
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

    if (!fullName.trim()) {
      setFormError('Full Name is required.');
      return;
    }

    if (isHistoryLevel && !termStarted.trim()) {
      setFormError('Tenure Start Date or Year (e.g., 2016 or 2024-06-12) is required so Serial No. can be ordered chronologically.');
      return;
    }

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
          setFormError('Add at least one Ward Member first before assigning Upa-Sarpanch.');
          return;
        }
        if (!String(assignedWard || '').trim()) {
          setFormError('Please select a Ward Member to assign as Upa-Sarpanch.');
          return;
        }
      }
    } else if (activeLevel === 'mandal') {
      if (mandalRoleKey === 'mptc') {
        if (!String(assignedVillageId || '').trim()) {
          setFormError('Please select the Contested Gram Panchayat (Village) that this MPTC Member represents.');
          return;
        }
        if (duplicateMptcVillageConflict) {
          setFormError(
            `${duplicateMptcVillageConflict.assignedVillageName || assignedVillageId} already has MPTC Member ${duplicateMptcVillageConflict.fullName}. Every village has one MPTC.`
          );
          return;
        }
      }
      if (mandalRoleKey === 'mpp') {
        if (mandalMptcMembers.length === 0) {
          setFormError('Add at least one MPTC Member (Contested Village) first before assigning MPP (Mandal Parishad President).');
          return;
        }
        if (!selectedMppMptcId && !editing) {
          setFormError('Please select which MPTC Member becomes Mandal Parishad President (MPP).');
          return;
        }
      }
    } else if (activeLevel === 'district') {
      if (districtRoleKey === 'zptc') {
        if (!String(assignedMandalId || '').trim()) {
          setFormError('Please select the Contested Mandal where this ZPTC candidate represents.');
          return;
        }
        if (duplicateZptcMandalConflict) {
          setFormError(
            `${duplicateZptcMandalConflict.assignedMandalName || assignedMandalId} Mandal already has ZPTC Member ${duplicateZptcMandalConflict.fullName}. Every mandal has one ZPTC.`
          );
          return;
        }
      }
      if (districtRoleKey === 'zp_chairman') {
        if (districtZptcMembers.length === 0) {
          setFormError('Add at least one ZPTC Member (Contested Mandal) first before assigning Zilla Parishad Chairman.');
          return;
        }
        if (!selectedZpZptcId && !editing) {
          setFormError('Please select which Mandal ZPTC Member becomes Zilla Parishad Chairman.');
          return;
        }
      }
    }

    await executeSave();
  };

  const handleDelete = (rec) => {
    setDeleteTarget(rec);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setBanner(null);
    try {
      const rec = deleteTarget;
      const deleteLevel = activeLevel === 'district' && isZptcRecord(rec) ? 'mandal' : activeLevel;
      const deleteMandalId =
        activeLevel === 'district' && isZptcRecord(rec)
          ? rec.assignedMandalId || rec.mandalId
          : mandalId;
      await deleteAdministrationRecord(deleteLevel, rec.recordId, {
        districtId,
        mandalId: deleteMandalId,
        villageId,
      });
      setRecords((prev) =>
        prev.filter(
          (item) =>
            !(
              item.recordId === rec.recordId &&
              String(item.assignedMandalId || item.mandalId || '') ===
                String(rec.assignedMandalId || rec.mandalId || '')
            )
        )
      );
      setDeleteTarget(null);
      setBanner({ type: 'success', text: `Deleted "${rec.fullName}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setDeleting(false);
    }
  };

  const liveInitials = getNameInitials(fullName || (isStaffMode ? 'Staff Name' : 'Official Name'));

  return (
    <section className="space-y-5">
      {/* Header & Tabs Card */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                {isStaffMode
                  ? 'Public Staff Profiles Management'
                  : 'Multi-Level Administration & Elected Governance'}
              </h2>
              <p className="text-xs text-[#64748B]">
                {isStaffMode
                  ? 'Manage Panchayat & Sachivalayam Staff shown publicly. Gender-aware First+Last Initial Avatars appear automatically whenever no photo is uploaded.'
                    : activeLevel === 'village'
                      ? 'Structured Gram Panchayat Governance: 1 Sarpanch, 1 Upa-Sarpanch (from Ward Members), 1 Panchayat Secretary, and Ward-wise Elected Ward Members.'
                      : activeLevel === 'mandal'
                        ? 'Mandal Praja Parishad Governance: Every Village elects 1 MPTC Member, and 1 MPTC becomes MPP (Mandal Parishad President); also includes ZPTC & Executive Officers.'
                        : activeLevel === 'district'
                          ? 'District & Zilla Parishad Governance: Every Mandal elects 1 ZPTC Member, and 1 ZPTC becomes Zilla Parishad Chairman; plus Collector, Joint Collector, CEO ZP & DPO.'
                          : 'View & manage State Executive, Constituencies (MLA & MP), District Administration, Mandal Administration, and Village Governance separately from Staff.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadRecords}>
              Refresh
            </Button>
            {canEdit && !['village', 'mandal', 'district'].includes(activeLevel) && (
              <Button size="sm" leftIcon={Plus} onClick={() => openDirectForm(null)}>
                {isStaffMode
                  ? `Add ${activeLevel === 'panchayat_staff' ? 'Panchayat' : 'Sachivalayam'} Staff`
                  : isHistoryLevel
                    ? 'Add Tenure Entry'
                    : 'Add Official Profile'}
              </Button>
            )}
          </div>
        </div>

        {/* Scoped Level Tabs */}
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

        {/* Hierarchy Filters */}
        {!isVillageScoped &&
          activeLevel !== 'state' &&
          activeLevel !== 'history_cm' &&
          activeLevel !== 'history_pr_ministers' && (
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

                  {[
                    'mandal',
                    'village',
                    'history_sarpanchs',
                    'panchayat_staff',
                    'sachivalayam_staff',
                  ].includes(activeLevel) && (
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

                  {['village', 'history_sarpanchs', 'panchayat_staff', 'sachivalayam_staff'].includes(
                    activeLevel
                  ) && (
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

      {/* CENTERED MODAL DIALOG (Opens directly in current viewport without jumping to top, zero background blur) */}
      {formOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Official Profile Form"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setFormOpen(false);
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6"
          >
            <div
              ref={formPanelRef}
              className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl vms-animate-scale-in"
            >
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#F0FDF4] via-white to-[#F8FAFC] px-6 py-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#166534] hover:text-[#166534] cursor-pointer"
                aria-label="Back to list"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#166534]">
                  Direct Profile Form &bull;{' '}
                  {ALL_LEVEL_TABS.find((t) => t.key === activeLevel)?.label}
                </p>
                <h3 className="text-base font-extrabold text-[#1E293B]">
                  {editing
                    ? `Update ${editing.fullName}`
                    : activeLevel === 'village'
                      ? villageRoleKey === 'sarpanch'
                        ? 'Assign Gram Sarpanch (Single Seat)'
                        : villageRoleKey === 'upa_sarpanch'
                          ? 'Assign Upa-Sarpanch from Ward Members (Single Seat)'
                          : villageRoleKey === 'secretary'
                            ? 'Assign Panchayat Secretary (Single Seat)'
                            : 'Add Elected Ward Member'
                      : activeLevel === 'mandal'
                        ? mandalRoleKey === 'mpp'
                          ? 'Assign Mandal Parishad President (From MPTC Members)'
                          : mandalRoleKey === 'zptc'
                            ? 'Assign ZPTC Member (1 Seat per Contested Mandal)'
                            : mandalRoleKey === 'mptc'
                              ? 'Add MPTC Member (Contested Village)'
                              : mandalRoleKey === 'mpdo'
                                ? 'Assign MPDO (Mandal Executive)'
                                : mandalRoleKey === 'tahsildar'
                                  ? 'Assign Tahsildar / MRO'
                                  : mandalRoleKey === 'eord'
                                    ? 'Assign EORD (Extension Officer PR & RD)'
                                    : 'Add Mandal Official Profile'
                        : activeLevel === 'district'
                          ? districtRoleKey === 'zp_chairman'
                            ? 'Assign Zilla Parishad Chairman (From ZPTC Members)'
                            : districtRoleKey === 'zptc'
                              ? 'Add ZPTC Member (Select Contested Mandal)'
                              : districtRoleKey === 'district_collector'
                                ? 'Assign District Collector & District Magistrate'
                                : districtRoleKey === 'joint_collector'
                                  ? 'Assign Joint Collector'
                                  : districtRoleKey === 'ceo_zp'
                                    ? 'Assign CEO, Zilla Parishad'
                                    : districtRoleKey === 'district_panchayat_officer'
                                      ? 'Assign District Panchayat Officer (DPO)'
                                      : 'Add District Official Profile'
                          : `Add ${isStaffMode ? 'Staff Member' : 'Official Profile'}`}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-200/70 cursor-pointer"
              aria-label="Close form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="p-6 space-y-5">
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Live Avatar + Identity Preview Strip */}
            {!isHistoryLevel && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex items-center gap-3.5">
                  <NameInitialsAvatar
                    name={fullName || (isStaffMode ? 'Staff Member' : 'Official')}
                    gender={gender}
                    photoUrl={photoPreview}
                    className="h-14 w-14 rounded-2xl border-2 border-white shadow-sm"
                    textClassName="text-lg"
                  />
                  <div>
                    <p className="text-sm font-extrabold text-[#1E293B]">
                      {fullName.trim() || 'Name preview updates live'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {photoPreview
                        ? 'Custom photo selected (initials badge shown on fallback)'
                        : `Auto First+Last Initials Avatar: "${liveInitials}"${
                            gender ? ` • Gender: ${gender}` : ' • Select Gender below'
                          }`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14532D] cursor-pointer"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>{photoPreview ? 'Change Photo' : 'Upload Optional Photo'}</span>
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
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Use Initials Avatar</span>
                    </button>
                  )}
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
                </div>
              </div>
            )}

            {/* Constituency Selector when creating MP/MLA */}
            {activeLevel === 'constituency' && !editing && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">House / Chamber *</label>
                  <select
                    value={chamber}
                    onChange={(e) => setChamber(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  >
                    <option value="mla">MLA (Assembly Constituency)</option>
                    <option value="mp">MP (Parliamentary Constituency)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">Constituency *</label>
                  <select
                    required
                    value={constituencyId}
                    onChange={(e) => setConstituencyId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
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
              </div>
            )}

            {/* Village Role / Seat Details */}
            {activeLevel === 'village' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    Gram Panchayat Position (Locked)
                  </label>
                  <div className="mt-1 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-[#166534]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>
                      {villageRoleKey === 'sarpanch'
                        ? 'Sarpanch (Single Seat)'
                        : villageRoleKey === 'upa_sarpanch'
                          ? 'Upa-Sarpanch (Single Seat)'
                          : villageRoleKey === 'secretary'
                            ? 'Panchayat Secretary (Single Seat)'
                            : 'Elected Ward Member'}
                    </span>
                  </div>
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
                        Ward {assignedWard} already belongs to {duplicateWardConflict.fullName}.
                      </p>
                    )}
                  </div>
                )}

                {villageRoleKey === 'upa_sarpanch' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Select Elected Ward Member to Assign as Upa-Sarpanch *
                    </label>
                    {existingWardMembers.length === 0 ? (
                      <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                        Add at least one Ward Member first before assigning Upa-Sarpanch.
                      </p>
                    ) : (
                      <select
                        required
                        value={selectedUpaWardId}
                        onChange={(e) => handleSelectUpaWardMember(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                      >
                        <option value="">-- Select Existing Ward Member --</option>
                        {existingWardMembers.map((w) => (
                          <option key={w.recordId} value={w.recordId}>
                            Ward {extractWardNum(w)} — {w.fullName}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {villageRoleKey === 'secretary' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Official Designation Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={designationTitle}
                      onChange={(e) => setDesignationTitle(e.target.value)}
                      placeholder="Panchayat Secretary Grade-I"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                )}
              </div>
            ) : activeLevel === 'mandal' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    Mandal Position / Role
                  </label>
                  <div className="mt-1 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-[#166534]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>
                      {mandalRoleKey === 'mpp'
                        ? 'Mandal Parishad President (MPP)'
                        : mandalRoleKey === 'zptc'
                          ? 'ZPTC Member (1 Seat / Mandal)'
                          : mandalRoleKey === 'mptc'
                            ? 'MPTC Member (Village Mapped)'
                            : mandalRoleKey === 'mpdo'
                              ? 'MPDO (Executive)'
                              : mandalRoleKey === 'tahsildar'
                                ? 'Tahsildar (MRO)'
                                : mandalRoleKey === 'eord'
                                  ? 'EORD (PR & RD)'
                                  : 'Mandal Official'}
                    </span>
                  </div>
                </div>

                {mandalRoleKey === 'mpp' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Select MPTC Member to Become MPP (Mandal Parishad President) *
                    </label>
                    {mandalMptcMembers.length === 0 ? (
                      <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                        Add at least one MPTC Member (Contested Village) first before assigning MPP.
                      </p>
                    ) : (
                      <select
                        required={!editing}
                        value={selectedMppMptcId}
                        onChange={(e) => handleSelectMppMptc(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                      >
                        <option value="">-- Select MPTC Member (From Contested Villages) --</option>
                        {mandalMptcMembers.map((m) => (
                          <option key={m.recordId} value={m.recordId}>
                            {(m.assignedVillageName || m.assignedVillageId || 'Unmapped Village')} MPTC —{' '}
                            {formatNameWithSalutation(m.fullName, m.prefix, m.salutation)}
                          </option>
                        ))}
                      </select>
                    )}
                    <p className="mt-1 text-[10px] text-[#64748B]">
                      Among all elected MPTC Members in this Mandal, one MPTC holds the MPP seat.
                    </p>
                  </div>
                )}

                {mandalRoleKey === 'mptc' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Contested Gram Panchayat (Village) *
                    </label>
                    <select
                      required
                      value={assignedVillageId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssignedVillageId(val);
                        const match = villages.find((v) => v.panchayatId === val);
                        if (match) {
                          setTerritorialConstituency(`MPTC ${match.name}`);
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="">-- Select Contested Village for MPTC --</option>
                      {villages.map((v) => {
                        const taken = mandalMptcMembers.find(
                          (m) =>
                            (!editing?.recordId || m.recordId !== editing.recordId) &&
                            String(m.assignedVillageId || '').toLowerCase() ===
                              String(v.panchayatId || '').toLowerCase()
                        );
                        return (
                          <option key={v.panchayatId} value={v.panchayatId}>
                            {v.name} ({v.panchayatId})
                            {taken ? ` — Assigned: ${taken.fullName}` : ''}
                          </option>
                        );
                      })}
                    </select>
                    {duplicateMptcVillageConflict ? (
                      <p className="mt-1 text-[11px] font-bold text-red-600">
                        {duplicateMptcVillageConflict.assignedVillageName || assignedVillageId} already has MPTC Member{' '}
                        {duplicateMptcVillageConflict.fullName}.
                      </p>
                    ) : (
                      <p className="mt-1 text-[10px] text-[#64748B]">
                        Public Portal will display: <strong>{assignedVillageId ? `MPTC ${villages.find((v) => v.panchayatId === assignedVillageId)?.name || assignedVillageId}` : 'MPTC <Selected Village>'}</strong>
                      </p>
                    )}
                  </div>
                )}

                {mandalRoleKey === 'zptc' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Contested Mandal
                    </label>
                    <select
                      value={assignedMandalId || mandalId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssignedMandalId(val);
                        const match = mandals.find((m) => m.mandalId === val);
                        if (match) setTerritorialConstituency(`ZPTC ${match.name}`);
                      }}
                      disabled
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-slate-100 px-3 py-2 text-xs font-semibold text-[#475569]"
                    >
                      <option value={assignedMandalId || mandalId}>
                        {mandals.find((m) => m.mandalId === (assignedMandalId || mandalId))?.name ||
                          assignedMandalId ||
                          mandalId}{' '}
                        Mandal (1 ZPTC / Mandal)
                      </option>
                    </select>
                    <p className="mt-1 text-[10px] text-[#64748B]">
                      Public Portal will display: <strong>ZPTC {mandals.find((m) => m.mandalId === (assignedMandalId || mandalId))?.name || assignedMandalId || mandalId}</strong>
                    </p>
                  </div>
                )}
              </div>
            ) : activeLevel === 'district' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    District / Zilla Parishad Position
                  </label>
                  <div className="mt-1 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-[#166534]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>
                      {districtRoleKey === 'zp_chairman'
                        ? 'Zilla Parishad Chairman (From ZPTCs)'
                        : districtRoleKey === 'zptc'
                          ? 'ZPTC Member (Contested Mandal)'
                          : districtRoleKey === 'district_collector'
                            ? 'District Collector & DM'
                            : districtRoleKey === 'joint_collector'
                              ? 'Joint Collector'
                              : districtRoleKey === 'ceo_zp'
                                ? 'CEO, Zilla Parishad'
                                : districtRoleKey === 'district_panchayat_officer'
                                  ? 'District Panchayat Officer (DPO)'
                                  : 'District Official'}
                    </span>
                  </div>
                </div>

                {districtRoleKey === 'zp_chairman' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Select ZPTC Member to Become Zilla Parishad Chairman *
                    </label>
                    {districtZptcMembers.length === 0 ? (
                      <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                        Add at least one ZPTC Member (Contested Mandal) first before assigning Zilla Parishad Chairman.
                      </p>
                    ) : (
                      <select
                        required={!editing}
                        value={selectedZpZptcId}
                        onChange={(e) => handleSelectZpZptc(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                      >
                        <option value="">-- Select ZPTC Member (From Contested Mandals) --</option>
                        {districtZptcMembers.map((z) => {
                          const keyVal = `${z.assignedMandalId || z.mandalId}::${z.recordId}`;
                          const mName =
                            z.assignedMandalName ||
                            mandals.find((m) => m.mandalId === (z.assignedMandalId || z.mandalId))?.name ||
                            z.assignedMandalId ||
                            z.mandalId;
                          return (
                            <option key={keyVal} value={keyVal}>
                              {mName} Mandal ZPTC —{' '}
                              {formatNameWithSalutation(z.fullName, z.prefix, z.salutation)}
                            </option>
                          );
                        })}
                      </select>
                    )}
                    <p className="mt-1 text-[10px] text-[#64748B]">
                      Among all Mandal ZPTC Members in this District, one ZPTC becomes Zilla Parishad Chairman.
                    </p>
                  </div>
                )}

                {districtRoleKey === 'zptc' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Contested Mandal *
                    </label>
                    <select
                      required
                      value={assignedMandalId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssignedMandalId(val);
                        const match = mandals.find((m) => m.mandalId === val);
                        if (match) {
                          setTerritorialConstituency(`ZPTC ${match.name}`);
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="">-- Select Contested Mandal for ZPTC --</option>
                      {mandals.map((m) => {
                        const taken = districtZptcMembers.find((z) => {
                          const zM = String(z.assignedMandalId || z.mandalId || '').toLowerCase();
                          if (editing?.recordId && z.recordId === editing.recordId && zM === m.mandalId.toLowerCase()) {
                            return false;
                          }
                          return zM === m.mandalId.toLowerCase();
                        });
                        return (
                          <option key={m.mandalId} value={m.mandalId}>
                            {m.name} ({m.mandalId})
                            {taken ? ` — Assigned: ${taken.fullName}` : ''}
                          </option>
                        );
                      })}
                    </select>
                    {duplicateZptcMandalConflict ? (
                      <p className="mt-1 text-[11px] font-bold text-red-600">
                        {duplicateZptcMandalConflict.assignedMandalName || assignedMandalId} Mandal already has ZPTC Member{' '}
                        {duplicateZptcMandalConflict.fullName}.
                      </p>
                    ) : (
                      <p className="mt-1 text-[10px] text-[#64748B]">
                        Public Portal will display: <strong>{assignedMandalId ? `ZPTC ${mandals.find((m) => m.mandalId === assignedMandalId)?.name || assignedMandalId}` : 'ZPTC <Selected Mandal>'}</strong>
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            {/* Primary Identity Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B]">Salutation / Prefix</label>
                <select
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                >
                  <option value="">None</option>
                  <option value="Sri">Sri</option>
                  <option value="Smt.">Smt.</option>
                  <option value="Kum.">Kum.</option>
                  <option value="Dr.">Dr.</option>
                  <option value="Mr.">Mr.</option>
                  <option value="Mrs.">Mrs.</option>
                  <option value="Ms.">Ms.</option>
                </select>
              </div>
              <div
                className={
                  activeLevel === 'village' ||
                  isHistoryLevel ||
                  (activeLevel === 'mandal' && mandalRoleKey !== 'other') ||
                  (activeLevel === 'district' && districtRoleKey !== 'other')
                    ? 'sm:col-span-2'
                    : ''
                }
              >
                <label className="block text-xs font-semibold text-[#1E293B]">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={
                    isHistoryLevel
                      ? 'Full Name (e.g., K.V.V. Vidhya Sagar or Tanguturi Prakasam)'
                      : 'First Name + Last Name (e.g., Anitha Kumari)'
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                />
              </div>
              {activeLevel !== 'village' &&
                !isHistoryLevel &&
                !(activeLevel === 'mandal' && mandalRoleKey !== 'other') &&
                !(activeLevel === 'district' && districtRoleKey !== 'other') && (
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    Designation Title *
                  </label>
                  <input
                    type="text"
                    required
                    list={`designation-presets-${activeLevel}`}
                    value={designationTitle}
                    onChange={(e) => setDesignationTitle(e.target.value)}
                    placeholder={
                      isStaffMode
                        ? 'Select or type staff role...'
                        : 'Select or type official designation...'
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <datalist id={`designation-presets-${activeLevel}`}>
                    {activeLevel === 'state' && (
                      <>
                        <option value="Chief Minister of Andhra Pradesh" />
                        <option value="Deputy Chief Minister of Andhra Pradesh" />
                        <option value="Minister of Panchayat Raj & Rural Development" />
                        <option value="Special Chief Secretary (FAC), PR & RD" />
                        <option value="Commissioner, Panchayat Raj & Rural Development" />
                      </>
                    )}
                    {activeLevel === 'district' && (
                      <>
                        <option value="District Collector & District Magistrate" />
                        <option value="Joint Collector & Addl. District Magistrate" />
                        <option value="CEO, Zilla Parishad" />
                        <option value="District Panchayat Officer" />
                        <option value="Divisional Panchayat Officer" />
                      </>
                    )}
                    {activeLevel === 'mandal' && (
                      <>
                        <option value="Mandal Parishad President" />
                        <option value="ZPTC Member" />
                        <option value="Mandal Parishad Development Officer" />
                        <option value="Tahsildar & Mandal Executive Magistrate" />
                        <option value="Extension Officer (PR & RD)" />
                      </>
                    )}
                    {activeLevel === 'panchayat_staff' && (
                      <>
                        <option value="Accountant" />
                        <option value="Bill Collector" />
                        <option value="Data Entry Operator" />
                        <option value="RWS Operator" />
                        <option value="Green Ambassador" />
                      </>
                    )}
                    {activeLevel === 'sachivalayam_staff' && (
                      <>
                        <option value="Panchayat Secretary" />
                        <option value="Education & Data Processing Assistant (Digital Assistant)" />
                        <option value="Village Revenue Officer (VRO)" />
                        <option value="Village Surveyor" />
                        <option value="Engineering Assistant" />
                        <option value="Energy Assistant" />
                        <option value="Village Agriculture Assistant" />
                        <option value="Village Horticulture Assistant" />
                        <option value="Village Veterinary Assistant" />
                        <option value="ANM / Village Health Worker" />
                        <option value="Welfare & Education Assistant" />
                        <option value="Mahila Police & Women & Child Welfare Assistant" />
                      </>
                    )}
                  </datalist>
                </div>
              )}
            </div>

            {/* Personal Details, Contact & Qualification */}
            {!isHistoryLevel && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Gender *
                    </label>
                    <select
                      required
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="">-- Select Gender --</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Education Qualification
                    </label>
                    <input
                      type="text"
                      value={educationQualification}
                      onChange={(e) => setEducationQualification(e.target.value)}
                      placeholder="e.g., B.Tech / B.Com / Intermediate / SSC"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Caste Category</label>
                    <select
                      value={casteCategory}
                      onChange={(e) => setCasteCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    >
                      <option value="">Not Specified</option>
                      <option value="OC">OC</option>
                      <option value="BC">BC</option>
                      <option value="SC">SC</option>
                      <option value="ST">ST</option>
                      <option value="Minority">Minority</option>
                      <option value="EWS">EWS</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Mobile Number</label>
                    <input
                      type="tel"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">Email ID</label>
                    <input
                      type="email"
                      value={emailId}
                      onChange={(e) => setEmailId(e.target.value)}
                      placeholder="official@ap.gov.in"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Additional Portfolios / Charge
                    </label>
                    <input
                      type="text"
                      value={portfolios}
                      onChange={(e) => setPortfolios(e.target.value)}
                      placeholder="Comma-separated responsibilities or None Assigned"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </>
            )}

            {isHistoryLevel && (
              <div className="space-y-4 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                    {activeLevel === 'history_cm'
                      ? 'Chief Minister Tenure Details'
                      : activeLevel === 'history_pr_ministers'
                        ? 'Panchayat Raj Minister Tenure Details'
                        : 'Gram Panchayat Sarpanch Tenure Details'}
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                    Serial No. Auto-Assigned Chronologically by Tenure
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      {activeLevel === 'history_sarpanchs'
                        ? 'Term / Administrative Era'
                        : 'Administrative Era / Ministry *'}
                    </label>
                    <input
                      type="text"
                      list={`era-presets-${activeLevel}`}
                      value={era}
                      onChange={(e) => setEra(e.target.value)}
                      placeholder={
                        activeLevel === 'history_sarpanchs'
                          ? 'e.g., Former Gram Panchayat Tenure or 2016–2021 Term'
                          : 'Select or enter Era (e.g., Andhra Pradesh (Post-Bifurcation))'
                      }
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    />
                    <datalist id={`era-presets-${activeLevel}`}>
                      {activeLevel === 'history_sarpanchs' ? (
                        <>
                          <option value="Present Gram Panchayat Administration" />
                          <option value="Former Gram Panchayat Tenure" />
                          <option value="14th Finance Tenure" />
                          <option value="15th Finance Tenure" />
                        </>
                      ) : (
                        <>
                          <option value="Andhra State (1953–1956)" />
                          <option value="United Andhra Pradesh (1956–2014)" />
                          <option value="Andhra Pradesh (Post-Bifurcation)" />
                        </>
                      )}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      {activeLevel === 'history_sarpanchs'
                        ? 'Affiliation / Reservation Category (Optional)'
                        : 'Political Party'}
                    </label>
                    <input
                      type="text"
                      list="party-presets"
                      value={party}
                      onChange={(e) => setParty(e.target.value)}
                      placeholder={
                        activeLevel === 'history_sarpanchs'
                          ? 'Optional (e.g., Unanimous / Independent / General / BC)'
                          : 'Select or enter Party (e.g., TDP / INC / YSRCP / JSP)'
                      }
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    />
                    <datalist id="party-presets">
                      <option value="Telugu Desam Party (TDP)" />
                      <option value="Indian National Congress (INC)" />
                      <option value="YSR Congress Party (YSRCP)" />
                      <option value="Jana Sena Party (JSP)" />
                      <option value="Independent" />
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Tenure Duration (Auto-calculated or custom)
                    </label>
                    <input
                      type="text"
                      value={
                        durationManual
                          ? duration
                          : duration || computeTenureDuration(termStarted, termEnded, isCurrent)
                      }
                      onChange={(e) => {
                        setDurationManual(true);
                        setDuration(e.target.value);
                      }}
                      placeholder="Auto-computed (e.g., 5 years / 1 year, 45 days)"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Remarks / Ministry Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder={
                        activeLevel === 'history_pr_ministers'
                          ? 'e.g., Fourth N. T. Rama Rao Ministry'
                          : 'e.g., Consecutive term or special note'
                      }
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tenure / Joining Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B]">
                  {isStaffMode
                    ? 'Date of Joining / Appointed *'
                    : isHistoryLevel
                      ? 'Tenure Start (YYYY-MM-DD or Year YYYY) *'
                      : 'Term Started *'}
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    required={isHistoryLevel}
                    value={termStarted}
                    onChange={(e) => {
                      const v = e.target.value;
                      setTermStarted(v);
                      if (v.trim()) setTermStartedPrompt(false);
                      if (!durationManual && isHistoryLevel) {
                        setDuration(computeTenureDuration(v, termEnded, isCurrent));
                      }
                    }}
                    placeholder={isHistoryLevel ? 'e.g., 2016 or 2024-06-12' : 'YYYY-MM-DD'}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <input
                    type="date"
                    aria-label="Pick start date"
                    title="Pick exact calendar date"
                    value={/^\d{4}-\d{2}-\d{2}$/.test(termStarted) ? termStarted : ''}
                    onChange={(e) => {
                      const v = e.target.value;
                      setTermStarted(v);
                      if (v) setTermStartedPrompt(false);
                      if (!durationManual && isHistoryLevel) {
                        setDuration(computeTenureDuration(v, termEnded, isCurrent));
                      }
                    }}
                    className="w-9 shrink-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-1.5 text-xs cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E293B]">
                  {isStaffMode
                    ? 'Service Status'
                    : isHistoryLevel
                      ? 'Tenure End (YYYY-MM-DD or Year YYYY)'
                      : 'Term Ended / Status'}
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    disabled={isHistoryLevel && isCurrent}
                    value={isHistoryLevel && isCurrent ? 'Present' : termEnded}
                    onChange={(e) => {
                      const v = e.target.value;
                      setTermEnded(v);
                      if (!durationManual && isHistoryLevel) {
                        setDuration(computeTenureDuration(termStarted, v, false));
                      }
                    }}
                    placeholder={
                      isHistoryLevel
                        ? 'e.g., 2021 or 2024-06-11 (check Present below if incumbent)'
                        : 'Active / Incumbent'
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs disabled:bg-emerald-50/70 disabled:font-bold disabled:text-[#166534]"
                  />
                  {!isCurrent && (
                    <input
                      type="date"
                      aria-label="Pick end date"
                      title="Pick exact end calendar date"
                      value={/^\d{4}-\d{2}-\d{2}$/.test(termEnded) ? termEnded : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setTermEnded(v);
                        if (!durationManual && isHistoryLevel) {
                          setDuration(computeTenureDuration(termStarted, v, false));
                        }
                      }}
                      className="w-9 shrink-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-1.5 text-xs cursor-pointer"
                    />
                  )}
                </div>
              </div>
            </div>

            {!termStarted.trim() && !isHistoryLevel && (
              <div
                className={`rounded-xl border p-3 ${
                  termStartedPrompt
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs font-bold text-[#1E293B]">
                  {termStartedPrompt
                    ? 'Start / Joining date is required — select a preset or enter above:'
                    : 'Quick select Joining / Term Start Date:'}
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
                    This Year ({getPresetTermDate('year')})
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
                    This Month ({getPresetTermDate('month')})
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
                    Today ({getPresetTermDate('now')})
                  </button>
                </div>
              </div>
            )}

            {isHistoryLevel && (
              <label className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs font-semibold text-[#166534] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCurrent}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsCurrent(checked);
                    if (checked) {
                      setTermEnded('Present');
                      if (!durationManual) {
                        setDuration(computeTenureDuration(termStarted, 'Present', true));
                      }
                    } else if (termEnded === 'Present') {
                      setTermEnded('');
                    }
                  }}
                  className="rounded border-[#CBD5E1] text-[#166534]"
                />
                <span>Currently Serving (Marks tenure end as &ldquo;Present / Incumbent&rdquo;)</span>
              </label>
            )}

            {!isHistoryLevel && isSuperAdmin && (
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                  <FolderTree className="h-4 w-4 text-[#166534]" />
                  <span>Target Drive Folder Override (Super Admin Optional)</span>
                </label>
                <select
                  value={existingFolderId}
                  onChange={(e) => setExistingFolderId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
                >
                  <option value="">Auto-Reuse Level Path (or Existing Linked Folder)</option>
                  {knownFolders.map((f) => (
                    <option key={f.driveFolderId} value={f.driveFolderId}>
                      {f.fullPath}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
              <Button type="button" variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  saving ||
                  Boolean(duplicateWardConflict) ||
                  Boolean(duplicateMptcVillageConflict) ||
                  Boolean(duplicateZptcMandalConflict) ||
                  (activeLevel === 'village' &&
                    villageRoleKey === 'upa_sarpanch' &&
                    existingWardMembers.length === 0) ||
                  (activeLevel === 'mandal' &&
                    mandalRoleKey === 'mpp' &&
                    mandalMptcMembers.length === 0) ||
                  (activeLevel === 'district' &&
                    districtRoleKey === 'zp_chairman' &&
                    districtZptcMembers.length === 0)
                }
              >
                {saving ? 'Saving...' : 'Save & Publish Directly'}
              </Button>
            </div>
          </form>
        </div>
          </div>,
          document.body
        )}

      {/* DELETE CONFIRMATION MODAL (Viewport-centered, zero background blur) */}
      {deleteTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Deletion"
            onClick={(e) => {
              if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
            }}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4"
          >
            <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-2xl vms-animate-scale-in space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#1E293B]">
                    Confirm Record Deletion
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                    Are you sure you want to permanently remove{' '}
                    <strong className="text-[#1E293B]">
                      {formatNameWithSalutation(
                        deleteTarget.fullName,
                        deleteTarget.prefix,
                        deleteTarget.salutation
                      )}
                    </strong>
                    {deleteTarget.designationTitle ? ` (${deleteTarget.designationTitle})` : ''}? This action will also update the Public Portal directory.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={confirmDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{deleting ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Content Area */}
      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <Loading label="Loading administration records..." />
        </div>
      ) : activeLevel === 'village' ? (
        /* ================= STRUCTURED GRAM PANCHAYAT VIEW ================= */
        <div className="space-y-6">
          {/* Top 3 Exclusive Single-Seat Governance Slots */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#14532D]">
                  Gram Panchayat Key Single-Seat Positions (1 Person Each)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Sarpanch, Upa-Sarpanch (chosen from elected Ward Members), and Panchayat Secretary each hold one dedicated seat.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* 1. SARPANCH (1 Seat) */}
              <OfficialSummaryCard
                rec={sarpanchRecord}
                badgeLabel="Sarpanch (1 Seat)"
                badgeIcon={Crown}
                accentClass="bg-amber-50 text-amber-900 border-amber-200"
                emptyTitle="Gram Sarpanch Not Assigned"
                emptySubtitle="Assign the elected Sarpanch for this Gram Panchayat."
                assignLabel="Assign Sarpanch"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'sarpanch') : null}
                onEdit={() => openDirectForm(sarpanchRecord, 'sarpanch')}
                onDelete={() => handleDelete(sarpanchRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && sarpanchRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              {/* 2. UPA-SARPANCH (1 Seat — from Ward Members) */}
              <OfficialSummaryCard
                rec={upaSarpanchRecord}
                badgeLabel="Upa-Sarpanch (1 Seat)"
                badgeIcon={Award}
                accentClass="bg-sky-50 text-sky-900 border-sky-200"
                emptyTitle="Upa-Sarpanch Not Assigned"
                emptySubtitle="Assign 1 elected Ward Member as Upa-Sarpanch."
                assignLabel="Assign Upa-Sarpanch"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'upa_sarpanch') : null}
                onEdit={() => openDirectForm(upaSarpanchRecord, 'upa_sarpanch')}
                onDelete={() => handleDelete(upaSarpanchRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && upaSarpanchRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              {/* 3. PANCHAYAT SECRETARY (1 Seat) */}
              <OfficialSummaryCard
                rec={secretaryRecord}
                badgeLabel="Panchayat Secretary (1 Seat)"
                badgeIcon={Building2}
                accentClass="bg-emerald-50 text-[#166534] border-emerald-200"
                emptyTitle="Panchayat Secretary Not Assigned"
                emptySubtitle="Assign the Executive Panchayat Secretary for this Gram Panchayat."
                assignLabel="Assign Secretary"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'secretary') : null}
                onEdit={() => openDirectForm(secretaryRecord, 'secretary')}
                onDelete={() => handleDelete(secretaryRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && secretaryRecord)}
                isSuperAdmin={isSuperAdmin}
              />
            </div>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs text-sky-900">
            <strong>3-Tier AP Panchayat Raj Note:</strong> Village Administration strictly manages the Gram Panchayat ({' '}
            <strong>Sarpanch</strong>, <strong>Upa-Sarpanch</strong>, <strong>Panchayat Secretary</strong> &amp;{' '}
            <strong>Ward Members</strong>). Village <strong>MPTC Members</strong> and the Mandal&apos;s{' '}
            <strong>ZPTC Member</strong> belong to the 2nd tier and are managed under{' '}
            <button
              type="button"
              onClick={() => allowedTabs.some((t) => t.key === 'mandal') && setActiveLevel('mandal')}
              className="font-bold underline hover:text-sky-700 cursor-pointer"
            >
              Mandal Administration
            </button>
            .
          </div>

          {/* Multi-Member Section: Ward Members by Ward # */}
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#1E293B]">
                    Elected Ward Members ({existingWardMembers.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Multiple Ward Members ordered by Ward Number based on total wards in this village.
                  </p>
                </div>
              </div>

              {canEdit && (
                <Button
                  size="sm"
                  leftIcon={Plus}
                  onClick={() => openDirectForm(null, 'ward_member')}
                >
                  Add Ward Member (Ward {suggestedNextWard})
                </Button>
              )}
            </div>

            {existingWardMembers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-xs text-[#64748B]">
                No Ward Members recorded yet. Click &ldquo;Add Ward Member&rdquo; above to add Ward 1, Ward 2, etc.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {existingWardMembers.map((member) => {
                  const wNum = extractWardNum(member);
                  const alsoUpa =
                    upaSarpanchRecord &&
                    normalizeWardToken(upaSarpanchRecord.assignedWard) === wNum;
                  return (
                    <OfficialSummaryCard
                      key={member.recordId}
                      rec={member}
                      badgeLabel={`Ward ${wNum}${alsoUpa ? ' • Upa-Sarpanch' : ''}`}
                      badgeIcon={Users}
                      accentClass={
                        alsoUpa
                          ? 'bg-sky-50 text-sky-900 border-sky-200'
                          : 'bg-emerald-50 text-[#166534] border-emerald-200'
                      }
                      onEdit={() => openDirectForm(member, 'ward_member')}
                      onDelete={() => handleDelete(member)}
                      canDelete={Boolean(roleDef?.canDeleteAny)}
                      isSuperAdmin={isSuperAdmin}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : activeLevel === 'mandal' ? (
        <div className="space-y-6">
          {/* Mandal Executive & ZPTC/MPP Key Seats */}
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#14532D]">
                  Mandal Praja Parishad &amp; Executive Key Positions
                </h3>
                <p className="text-xs text-[#64748B]">
                  1 Mandal Parishad President (MPP), 1 ZPTC Member (represents the entire Mandal in Zilla Parishad), MPDO, Tahsildar (MRO) &amp; EORD.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <OfficialSummaryCard
                rec={mppRecord}
                badgeLabel="MPP (1 Seat / Mandal)"
                badgeIcon={Crown}
                accentClass="bg-amber-50 text-amber-900 border-amber-200"
                emptyTitle="Mandal Parishad President Not Assigned"
                emptySubtitle="Assign the elected Mandal Parishad President (MPP)."
                assignLabel="Assign MPP"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'mpp') : null}
                onEdit={() => openDirectForm(mppRecord, 'mpp')}
                onDelete={() => handleDelete(mppRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && mppRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={mandalZptcRecord}
                badgeLabel="ZPTC (1 Seat / Mandal)"
                badgeIcon={ShieldCheck}
                accentClass="bg-indigo-50 text-indigo-900 border-indigo-200"
                emptyTitle="ZPTC Member Not Assigned"
                emptySubtitle="1 ZPTC Member is elected per Mandal to represent it in the District Zilla Parishad."
                assignLabel="Assign ZPTC Member"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'zptc') : null}
                onEdit={() => openDirectForm(mandalZptcRecord, 'zptc')}
                onDelete={() => handleDelete(mandalZptcRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && mandalZptcRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={mpdoRecord}
                badgeLabel="MPDO"
                badgeIcon={Building2}
                accentClass="bg-emerald-50 text-[#166534] border-emerald-200"
                emptyTitle="MPDO Not Assigned"
                emptySubtitle="Assign the Mandal Parishad Development Officer."
                assignLabel="Assign MPDO"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'mpdo') : null}
                onEdit={() => openDirectForm(mpdoRecord, 'mpdo')}
                onDelete={() => handleDelete(mpdoRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && mpdoRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={tahsildarRecord}
                badgeLabel="Tahsildar (MRO)"
                badgeIcon={Landmark}
                accentClass="bg-sky-50 text-sky-900 border-sky-200"
                emptyTitle="Tahsildar (MRO) Not Assigned"
                emptySubtitle="Assign the Mandal Revenue Officer / Tahsildar."
                assignLabel="Assign Tahsildar"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'tahsildar') : null}
                onEdit={() => openDirectForm(tahsildarRecord, 'tahsildar')}
                onDelete={() => handleDelete(tahsildarRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && tahsildarRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={eordRecord}
                badgeLabel="EORD (PR & RD)"
                badgeIcon={Award}
                accentClass="bg-teal-50 text-teal-900 border-teal-200"
                emptyTitle="EORD Not Assigned"
                emptySubtitle="Assign the Extension Officer (Panchayat Raj & Rural Development)."
                assignLabel="Assign EORD"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'eord') : null}
                onEdit={() => openDirectForm(eordRecord, 'eord')}
                onDelete={() => handleDelete(eordRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && eordRecord)}
                isSuperAdmin={isSuperAdmin}
              />
            </div>
          </div>

          {/* MPTC Members Mapped by Gram Panchayat / Village */}
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#1E293B]">
                    MPTC Members Mapped to Gram Panchayats ({mandalMptcMembers.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Each MPTC Member sits in Mandal Praja Parishad and is elected by people of a specific Gram Panchayat / territorial segment. Each Village Portal automatically displays its mapped MPTC.
                  </p>
                </div>
              </div>

              {canEdit && (
                <Button
                  size="sm"
                  leftIcon={Plus}
                  onClick={() => openDirectForm(null, 'mptc')}
                >
                  Add MPTC Member (Map to Village)
                </Button>
              )}
            </div>

            {mandalMptcMembers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-xs text-[#64748B]">
                No MPTC Members added for this Mandal yet. Click &ldquo;Add MPTC Member (Map to Village)&rdquo; above and select its contested village.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {mandalMptcMembers.map((m) => {
                  const isAlsoMpp =
                    mppRecord &&
                    ((mppRecord.sourceMptcRecordId && mppRecord.sourceMptcRecordId === m.recordId) ||
                      (mppRecord.assignedVillageId &&
                        m.assignedVillageId &&
                        mppRecord.assignedVillageId === m.assignedVillageId) ||
                      (mppRecord.fullName &&
                        m.fullName &&
                        String(mppRecord.fullName).toLowerCase() === String(m.fullName).toLowerCase()));
                  return (
                    <OfficialSummaryCard
                      key={m.recordId}
                      rec={m}
                      badgeLabel={`MPTC • ${m.assignedVillageName || m.assignedVillageId || 'Unmapped Village'}${isAlsoMpp ? ' • MPP' : ''}`}
                      badgeIcon={Landmark}
                      accentClass={
                        isAlsoMpp
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-teal-50 text-teal-900 border-teal-200'
                      }
                      onEdit={() => openDirectForm(m, 'mptc')}
                      onDelete={() => handleDelete(m)}
                      canDelete={Boolean(roleDef?.canDeleteAny)}
                      isSuperAdmin={isSuperAdmin}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {otherMandalOfficials.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#14532D]">
                  Additional Mandal Officials ({otherMandalOfficials.length})
                </h3>
                {canEdit && (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={Plus}
                    onClick={() => openDirectForm(null, 'other')}
                  >
                    Add Other Mandal Official
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {otherMandalOfficials.map((rec) => (
                  <OfficialSummaryCard
                    key={rec.recordId}
                    rec={rec}
                    badgeLabel={rec.designationTitle || 'Mandal Official'}
                    onEdit={() => openDirectForm(rec, 'other')}
                    onDelete={() => handleDelete(rec)}
                    canDelete={Boolean(roleDef?.canDeleteAny)}
                    isSuperAdmin={isSuperAdmin}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : activeLevel === 'district' ? (
        <div className="space-y-6">
          {/* District Executive & Zilla Parishad Chairman Single Seats */}
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#14532D]">
                  District Administration &amp; Zilla Parishad Leadership
                </h3>
                <p className="text-xs text-[#64748B]">
                  1 District Collector, 1 Zilla Parishad Chairman (chosen from Mandal ZPTCs), Joint Collector, CEO Zilla Parishad &amp; DPO.
                </p>
              </div>
              {canEdit && (
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={Plus}
                  onClick={() => openDirectForm(null, 'other')}
                >
                  Add Other District Officer
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <OfficialSummaryCard
                rec={collectorRecord}
                badgeLabel="District Collector & DM"
                badgeIcon={Crown}
                accentClass="bg-amber-50 text-amber-900 border-amber-200"
                emptyTitle="District Collector Not Assigned"
                emptySubtitle="Assign the District Collector & Magistrate."
                assignLabel="Assign Collector"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'district_collector') : null}
                onEdit={() => openDirectForm(collectorRecord, 'district_collector')}
                onDelete={() => handleDelete(collectorRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && collectorRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={zpChairmanRecord}
                badgeLabel="Zilla Parishad Chairman (From ZPTCs)"
                badgeIcon={Award}
                accentClass="bg-sky-50 text-sky-900 border-sky-200"
                emptyTitle="Zilla Parishad Chairman Not Assigned"
                emptySubtitle="Select 1 Mandal ZPTC Member to serve as Zilla Parishad Chairman."
                assignLabel="Assign ZP Chairman"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'zp_chairman') : null}
                onEdit={() => openDirectForm(zpChairmanRecord, 'zp_chairman')}
                onDelete={() => handleDelete(zpChairmanRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && zpChairmanRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={jointCollectorRecord}
                badgeLabel="Joint Collector"
                badgeIcon={ShieldCheck}
                accentClass="bg-emerald-50 text-[#166534] border-emerald-200"
                emptyTitle="Joint Collector Not Assigned"
                emptySubtitle="Assign the Joint Collector & Addl. District Magistrate."
                assignLabel="Assign Joint Collector"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'joint_collector') : null}
                onEdit={() => openDirectForm(jointCollectorRecord, 'joint_collector')}
                onDelete={() => handleDelete(jointCollectorRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && jointCollectorRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={ceoZpRecord}
                badgeLabel="CEO, Zilla Parishad"
                badgeIcon={Building2}
                accentClass="bg-indigo-50 text-indigo-900 border-indigo-200"
                emptyTitle="CEO Zilla Parishad Not Assigned"
                emptySubtitle="Assign the Chief Executive Officer, Zilla Parishad."
                assignLabel="Assign CEO Zilla Parishad"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'ceo_zp') : null}
                onEdit={() => openDirectForm(ceoZpRecord, 'ceo_zp')}
                onDelete={() => handleDelete(ceoZpRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && ceoZpRecord)}
                isSuperAdmin={isSuperAdmin}
              />

              <OfficialSummaryCard
                rec={dpoRecord}
                badgeLabel="DPO (District Panchayat Officer)"
                badgeIcon={Landmark}
                accentClass="bg-teal-50 text-teal-900 border-teal-200"
                emptyTitle="DPO Not Assigned"
                emptySubtitle="Assign the District Panchayat Officer."
                assignLabel="Assign DPO"
                onAssignEmpty={canEdit ? () => openDirectForm(null, 'district_panchayat_officer') : null}
                onEdit={() => openDirectForm(dpoRecord, 'district_panchayat_officer')}
                onDelete={() => handleDelete(dpoRecord)}
                canDelete={Boolean(roleDef?.canDeleteAny && dpoRecord)}
                isSuperAdmin={isSuperAdmin}
              />
            </div>
          </div>

          {/* ZPTC Members — 1 Per Contested Mandal */}
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-800">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#1E293B]">
                    ZPTC Members — 1 Per Contested Mandal ({districtZptcMembers.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Each Mandal in the District elects one ZPTC Member. Choose one ZPTC above as Zilla Parishad Chairman; each ZPTC also appears on its Mandal&apos;s village portals.
                  </p>
                </div>
              </div>

              {canEdit && (
                <Button
                  size="sm"
                  leftIcon={Plus}
                  onClick={() => openDirectForm(null, 'zptc')}
                >
                  Add ZPTC Member (Contested Mandal)
                </Button>
              )}
            </div>

            {districtZptcMembers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-xs text-[#64748B]">
                No ZPTC Members added for Mandals in this District yet. Click &ldquo;Add ZPTC Member (Contested Mandal)&rdquo; above.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {districtZptcMembers.map((z) => {
                  const mLabel =
                    z.assignedMandalName ||
                    mandals.find((m) => m.mandalId === (z.assignedMandalId || z.mandalId))?.name ||
                    z.assignedMandalId ||
                    z.mandalId ||
                    'Unmapped Mandal';
                  const isAlsoZpChair =
                    zpChairmanRecord &&
                    ((zpChairmanRecord.assignedMandalId &&
                      (z.assignedMandalId || z.mandalId) &&
                      zpChairmanRecord.assignedMandalId === (z.assignedMandalId || z.mandalId)) ||
                      (zpChairmanRecord.fullName &&
                        z.fullName &&
                        String(zpChairmanRecord.fullName).toLowerCase() ===
                          String(z.fullName).toLowerCase()));
                  return (
                    <OfficialSummaryCard
                      key={`${mLabel}::${z.recordId}`}
                      rec={z}
                      badgeLabel={`ZPTC • ${mLabel} Mandal${isAlsoZpChair ? ' • ZP Chairman' : ''}`}
                      badgeIcon={ShieldCheck}
                      accentClass={
                        isAlsoZpChair
                          ? 'bg-sky-50 text-sky-900 border-sky-200'
                          : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                      }
                      onEdit={() => openDirectForm(z, 'zptc')}
                      onDelete={() => handleDelete(z)}
                      canDelete={Boolean(roleDef?.canDeleteAny)}
                      isSuperAdmin={isSuperAdmin}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {otherDistrictOfficials.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#14532D]">
                Additional District Officials ({otherDistrictOfficials.length})
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {otherDistrictOfficials.map((rec) => (
                  <OfficialSummaryCard
                    key={rec.recordId}
                    rec={rec}
                    badgeLabel={rec.designationTitle || 'District Official'}
                    onEdit={() => openDirectForm(rec, 'other')}
                    onDelete={() => handleDelete(rec)}
                    canDelete={Boolean(roleDef?.canDeleteAny)}
                    isSuperAdmin={isSuperAdmin}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-xs text-[#64748B]">
          No records found at this level yet. Click the Add button above to open the direct form.
        </div>
      ) : isHistoryLevel ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[11px] font-semibold text-[#64748B]">
            <span>Chronological Register — Serial Numbers (S.No) auto-order by Tenure Start Date</span>
            <span className="font-bold text-[#166534]">{sortedRecords.length} Entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-[#475569]">
                <tr>
                  <th className="px-4 py-3">S.No</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Era / Administrative Phase</th>
                  <th className="px-4 py-3">Party &amp; Remarks</th>
                  <th className="px-4 py-3">Tenure &amp; Duration</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {sortedRecords.map((rec, idx) => (
                  <tr key={rec.recordId || idx} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono font-bold text-[#166534]">{rec.serialNo || idx + 1}</td>
                    <td className="px-4 py-3 font-bold text-[#1E293B]">
                      {formatNameWithSalutation(rec.fullName, rec.prefix, rec.salutation)}
                      {rec.isCurrent && (
                        <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#166534]">
                          Present
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      {rec.era || rec.designationTitle || '—'}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      <p>{rec.party || '—'}</p>
                      {rec.remarks && <p className="text-[11px] text-[#94A3B8]">{rec.remarks}</p>}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      <p className="font-semibold text-[#1E293B]">
                        {[rec.termStarted, rec.termEnded].filter(Boolean).join(' → ') || '—'}
                      </p>
                      {rec.duration && (
                        <p className="text-[11px] text-[#64748B]">{rec.duration}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openDirectForm(rec)}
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
          {sortedRecords.map((rec) => {
            const canDeleteThis =
              !(activeLevel === 'state' && ['chief_minister', 'minister_pr_rd'].includes(rec.recordId)) &&
              Boolean(roleDef?.canDeleteAny);

            return (
              <OfficialSummaryCard
                key={rec.recordId}
                rec={rec}
                badgeLabel={rec.designationTitle || rec.role || 'Official'}
                onEdit={() => openDirectForm(rec)}
                onDelete={() => handleDelete(rec)}
                canDelete={canDeleteThis}
                isSuperAdmin={isSuperAdmin}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

export default AdministrationPanel;
