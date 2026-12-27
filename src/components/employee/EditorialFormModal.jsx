import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Calendar,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  MapPin,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  DEPARTMENT_OPTIONS,
  formatFileSize,
  validateClientSelectedFile,
} from '../../config/rolesConfig';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import { fetchKnownDriveFolders } from '../../services/driveApiService';
import { fetchConstituenciesList } from '../../services/administrationApiService';
import {
  ANNOUNCEMENT_CATEGORIES,
  createEmployeeEditorialRecord,
  deleteEditorialRecordAttachment,
  NEWS_EVENT_CATEGORIES,
  replaceEditorialRecordAttachment,
  updateEmployeeEditorialRecord,
} from '../../services/editorialService';
import { Button } from '../common/Button';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

const VILLAGE_ISSUING_DESIGNATIONS = [
  'Sarpanch',
  'Upa-Sarpanch',
  'Panchayat Secretary',
  'Verifier / Gumastha',
  'Digital Assistant',
  'Computer Operator',
  'Welfare Assistant',
  'Agriculture Assistant',
  'Animal Husbandry Assistant',
  'Village Surveyor',
  'Ward Member',
  'Gram Sachivalayam / Panchayat Office',
];

function toDateInputValue(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function normalizeAttachmentsList(attachments) {
  if (!attachments) return [];
  if (Array.isArray(attachments)) return attachments;
  const imgs = (attachments.images || []).map((item) => ({ ...item, kind: 'image' }));
  const docs = (attachments.documents || []).map((item) => ({ ...item, kind: 'document' }));
  return [...imgs, ...docs];
}

export function EditorialFormModal({
  moduleType,
  initialRecord = null,
  employee,
  driveConnected,
  onClose,
  onSaved,
}) {
  const isAnnouncement = moduleType === 'announcements';
  const isEvent = moduleType === 'events';
  const isEdit = Boolean(initialRecord);
  const roleDef = employee?.roleDef;
  const isSuperAdmin = employee?.role === 'super_admin';
  const isVerifier = employee?.role === 'verifier';
  const isVillageScoped = roleDef?.scopeLevel === 'village';

  const categories = isAnnouncement
    ? ANNOUNCEMENT_CATEGORIES.filter((c) => c !== 'All')
    : NEWS_EVENT_CATEGORIES.filter((c) => c !== 'All');

  const allowedDepartments = useMemo(() => {
    const allowed = roleDef?.allowedDepartments;
    if (!Array.isArray(allowed) || allowed.length === 0) return DEPARTMENT_OPTIONS;
    const set = new Set([...allowed, ...(employee?.department ? [employee.department] : [])]);
    return Array.from(set);
  }, [roleDef, employee?.department]);

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);
  const [constituencies, setConstituencies] = useState([]);
  const [knownFolders, setKnownFolders] = useState([]);

  const [scopeLevel, setScopeLevel] = useState(
    initialRecord?.scopeLevel === 'village'
      ? 'panchayat'
      : initialRecord?.scopeLevel ||
          (roleDef?.scopeLevel === 'state'
            ? 'state'
            : roleDef?.scopeLevel === 'village' || !roleDef?.scopeLevel
            ? 'panchayat'
            : roleDef.scopeLevel)
  );
  const [constituencyId, setConstituencyId] = useState(initialRecord?.constituencyId || '');
  const [existingFolderId, setExistingFolderId] = useState('');
  const [districtId, setDistrictId] = useState(initialRecord?.districtId || employee?.districtId || '');
  const [mandalId, setMandalId] = useState(initialRecord?.mandalId || employee?.mandalId || '');
  const [villageId, setVillageId] = useState(
    initialRecord?.panchayatId || initialRecord?.villageId || employee?.villageId || employee?.panchayatId || ''
  );

  const [title, setTitle] = useState(initialRecord?.title || '');
  const [addDescription, setAddDescription] = useState(() =>
    Boolean(String(initialRecord?.description || '').trim())
  );
  const [description, setDescription] = useState(initialRecord?.description || '');
  const [category, setCategory] = useState(initialRecord?.category || categories[0] || 'General');
  const [department, setDepartment] = useState(
    initialRecord?.department ||
      (employee?.department && allowedDepartments.includes(employee.department)
        ? employee.department
        : allowedDepartments[0] || 'General')
  );
  const [issuingAuthority, setIssuingAuthority] = useState(initialRecord?.issuingAuthority || '');
  const [organizingAuthority, setOrganizingAuthority] = useState(
    initialRecord?.organizingAuthority || ''
  );
  const [eventDate, setEventDate] = useState(toDateInputValue(initialRecord?.eventDate));
  const [eventLocation, setEventLocation] = useState(initialRecord?.eventLocation || '');
  const [publishedAt, setPublishedAt] = useState(toDateInputValue(initialRecord?.publishedAt));
  const [expiryAt, setExpiryAt] = useState(toDateInputValue(initialRecord?.expiryAt));
  const [isImportant, setIsImportant] = useState(Boolean(initialRecord?.isImportant));
  const publishDirectly = true;

  const [existingAttachments, setExistingAttachments] = useState(() =>
    normalizeAttachmentsList(initialRecord?.attachments)
  );
  const [attachmentMode, setAttachmentMode] = useState(() => {
    if (!initialRecord) return 'none';
    if (initialRecord.attachmentType === 'link' || initialRecord.externalUrl) return 'link';
    if ((initialRecord.attachments?.documents || []).length > 0) return 'pdf';
    return 'none';
  });
  const [externalUrl, setExternalUrl] = useState(initialRecord?.externalUrl || '');
  const [externalLinkLabel, setExternalLinkLabel] = useState(initialRecord?.externalLinkLabel || '');
  const [queuedImages, setQueuedImages] = useState([]);
  const [queuedDocuments, setQueuedDocuments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [attachmentBusyId, setAttachmentBusyId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);
  const expiryInputRef = useRef(null);

  const lockDistrict = Boolean(roleDef && roleDef.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(
    roleDef && ['mandal', 'village'].includes(roleDef.scopeLevel) && employee?.mandalId
  );
  const lockVillage = Boolean(
    roleDef && roleDef.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

  // Load Districts, Constituencies & Existing Drive Folder Paths
  useEffect(() => {
    let active = true;
    getDistricts()
      .then((res) => {
        if (active) setDistricts(res.items || []);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    fetchConstituenciesList()
      .then((res) => {
        if (active) {
          setConstituencies([
            ...(res?.assembly || []),
            ...(res?.parliamentary || []),
          ]);
        }
      })
      .catch(() => null);
    if (isSuperAdmin) {
      fetchKnownDriveFolders()
        .then((folders) => {
          if (active) setKnownFolders(folders || []);
        })
        .catch(() => null);
    }
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  // Load Mandals for District
  useEffect(() => {
    if (!districtId) {
      setMandals([]);
      return;
    }
    let active = true;
    getMandalsByDistrict(districtId)
      .then((res) => {
        if (active) setMandals(res.items || []);
      })
      .catch(() => {
        if (active) setMandals([]);
      });
    return () => {
      active = false;
    };
  }, [districtId]);

  // Load Panchayats/Villages for Mandal
  useEffect(() => {
    if (!districtId || !mandalId) {
      setVillages([]);
      return;
    }
    let active = true;
    getPanchayatsByMandal(districtId, mandalId)
      .then((res) => {
        if (active) setVillages(res.items || []);
      })
      .catch(() => {
        if (active) setVillages([]);
      });
    return () => {
      active = false;
    };
  }, [districtId, mandalId]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      queuedImages.forEach((entry) => {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      });
    };
  }, [queuedImages]);

  const handleImageSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const valid = [];
    for (const file of selected) {
      const err = validateClientSelectedFile(file, 'Images');
      if (err) {
        setErrorMsg(`${file.name}: ${err}`);
        continue;
      }
      valid.push({
        id: `${file.name}_${file.size}_${Date.now()}_${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    if (valid.length > 0) {
      setErrorMsg('');
      setQueuedImages((prev) => [...prev, ...valid]);
    }
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleDocumentSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const valid = [];
    for (const file of selected) {
      if (isAnnouncement) {
        const isPdf =
          String(file.type || '').toLowerCase() === 'application/pdf' ||
          String(file.name || '').toLowerCase().endsWith('.pdf');
        if (!isPdf) {
          setErrorMsg(`${file.name}: Only PDF (.pdf) files are allowed on notifications.`);
          continue;
        }
      }
      const err = validateClientSelectedFile(file, 'Documents');
      if (err) {
        setErrorMsg(`${file.name}: ${err}`);
        continue;
      }
      valid.push({
        id: `${file.name}_${file.size}_${Date.now()}_${Math.random()}`,
        file,
      });
    }
    if (valid.length > 0) {
      setErrorMsg('');
      setQueuedDocuments((prev) => [...prev, ...valid]);
    }
    if (docInputRef.current) docInputRef.current.value = '';
  };

  const removeQueuedImage = (id) => {
    setQueuedImages((prev) => {
      const found = prev.find((item) => item.id === id);
      if (found?.previewUrl) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleReplaceAttachment = async (att, file) => {
    if (!file || !initialRecord) return;
    const err = validateClientSelectedFile(
      file,
      att.kind === 'image' ? 'Images' : 'Documents'
    );
    if (err) {
      setErrorMsg(err);
      return;
    }

    setAttachmentBusyId(att.fileId);
    setErrorMsg('');
    try {
      const updatedRecord = await replaceEditorialRecordAttachment(
        moduleType,
        initialRecord.recordId,
        att.fileId,
        file
      );
      if (updatedRecord?.attachments) {
        setExistingAttachments(normalizeAttachmentsList(updatedRecord.attachments));
      }
    } catch (e) {
      setErrorMsg(e.message || 'Failed to replace attachment.');
    } finally {
      setAttachmentBusyId(null);
    }
  };

  const handleRemoveAttachment = async (att) => {
    if (!initialRecord) return;
    setAttachmentBusyId(att.fileId);
    setErrorMsg('');
    try {
      const updatedRecord = await deleteEditorialRecordAttachment(
        moduleType,
        initialRecord.recordId,
        att.fileId
      );
      if (updatedRecord?.attachments) {
        setExistingAttachments(normalizeAttachmentsList(updatedRecord.attachments));
      } else {
        setExistingAttachments((prev) => prev.filter((item) => item.fileId !== att.fileId));
      }
    } catch (e) {
      setErrorMsg(e.message || 'Failed to remove attachment.');
    } finally {
      setAttachmentBusyId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!title.trim()) {
      setErrorMsg('Title is required.');
      return;
    }
    if (!isAnnouncement && !description.trim()) {
      setErrorMsg('Description is required.');
      return;
    }
    if (isAnnouncement && addDescription && !description.trim()) {
      setErrorMsg('Please enter the description text or select "No" to skip adding a description.');
      return;
    }

    if (scopeLevel === 'constituency' && !constituencyId) {
      setErrorMsg('Please select a Constituency.');
      return;
    }
    if (!['state', 'constituency'].includes(scopeLevel) && !districtId) {
      setErrorMsg('Please select a District.');
      return;
    }
    if (['mandal', 'panchayat', 'village'].includes(scopeLevel) && !mandalId) {
      setErrorMsg('Please select a Mandal.');
      return;
    }
    if (['panchayat', 'village'].includes(scopeLevel) && !villageId) {
      setErrorMsg('Please select a Village / Panchayat.');
      return;
    }

    if (isAnnouncement) {
      if (attachmentMode === 'pdf' && queuedDocuments.length > 0 && !driveConnected) {
        setErrorMsg(
          'Google Drive OAuth is not connected. Connect Drive first or submit without PDF attachments.'
        );
        return;
      }
      if (attachmentMode === 'link') {
        const cleanUrl = externalUrl.trim();
        if (!cleanUrl || !/^https?:\/\/.+/i.test(cleanUrl)) {
          setErrorMsg('Please enter a valid http:// or https:// link URL.');
          return;
        }
      }
    } else if ((queuedImages.length > 0 || queuedDocuments.length > 0) && !driveConnected) {
      setErrorMsg(
        'Google Drive OAuth is not connected. Connect Drive first or submit without new file uploads.'
      );
      return;
    }

    const selectedDistrict = districts.find((d) => d.districtId === districtId);
    const selectedMandal = mandals.find((m) => m.mandalId === mandalId);
    const selectedVillage = villages.find((v) => v.panchayatId === villageId);

    const formData = new FormData();
    formData.append('moduleType', moduleType);
    if (!isAnnouncement) {
      formData.append('recordType', moduleType === 'events' ? 'event' : 'news');
    }
    formData.append('title', title.trim());
    formData.append(
      'description',
      isAnnouncement && !addDescription ? '' : description.trim()
    );
    formData.append('category', category);
    formData.append('department', department);
    formData.append('scopeLevel', scopeLevel);
    if (constituencyId && scopeLevel === 'constituency') {
      formData.append('constituencyId', constituencyId);
    }
    if (existingFolderId) formData.append('existingFolderId', existingFolderId);
    if (districtId && !['state', 'constituency'].includes(scopeLevel)) {
      formData.append('districtId', districtId);
    }
    if (selectedDistrict?.districtName) {
      formData.append('districtName', selectedDistrict.districtName);
    }
    if (mandalId) formData.append('mandalId', mandalId);
    if (selectedMandal?.mandalName) {
      formData.append('mandalName', selectedMandal.mandalName);
    }
    if (villageId) {
      formData.append('villageId', villageId);
      formData.append('panchayatId', villageId);
    }
    if (selectedVillage?.panchayatName) {
      formData.append('villageName', selectedVillage.panchayatName);
    }

    if (isAnnouncement) {
      if (isVerifier && issuingAuthority.trim()) {
        formData.append('issuingAuthority', issuingAuthority.trim());
      }
      formData.append('isImportant', String(isImportant));
      formData.append('attachmentType', attachmentMode);
      if (attachmentMode === 'link' && externalUrl.trim()) {
        formData.append('externalUrl', externalUrl.trim());
        if (externalLinkLabel.trim()) {
          formData.append('externalLinkLabel', externalLinkLabel.trim());
        }
      }
    } else {
      formData.append('organizingAuthority', organizingAuthority.trim());
      if (eventDate) formData.append('eventDate', eventDate);
      if (eventLocation.trim()) formData.append('eventLocation', eventLocation.trim());
      if (publishedAt) formData.append('publishedAt', publishedAt);
    }

    if (expiryAt) formData.append('expiryAt', expiryAt);
    formData.append('publishDirectly', String(publishDirectly));

    if (!isAnnouncement) {
      queuedImages.forEach((entry) => formData.append('images', entry.file));
      queuedDocuments.forEach((entry) => formData.append('documents', entry.file));
    } else if (attachmentMode === 'pdf') {
      queuedDocuments.forEach((entry) => formData.append('documents', entry.file));
    }

    setSubmitting(true);
    try {
      const savedRecord = isEdit
        ? await updateEmployeeEditorialRecord(moduleType, initialRecord.recordId, formData)
        : await createEmployeeEditorialRecord(formData);
      onSaved(savedRecord, isEdit);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save record.');
    } finally {
      setSubmitting(false);
    }
  };

  const moduleLabel = isAnnouncement ? 'Notification' : isEvent ? 'Event' : 'News Article';

  const modalContent = (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/55 p-4 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${isEdit ? 'Edit' : 'Broadcast'} ${moduleLabel}`}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">
              {isEdit
                ? `Edit ${moduleLabel}`
                : isAnnouncement
                  ? 'Broadcast Public Notification'
                  : `Create ${moduleLabel}`}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {isAnnouncement
                ? 'Published directly to Public Portal with Name & 9-digit Employee ID. Attachments allow PDF only or Link only.'
                : isEdit
                  ? 'Updates go live immediately when direct publish is checked; images reuse existing Drive folders.'
                  : 'Posts directly to Public Portal with your Name & 9-digit Employee ID; uploads reuse existing Drive paths.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#64748B] hover:bg-slate-200/70 hover:text-[#1E293B] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Location & Scope (Hidden for Village-scoped users — already locked to assigned Panchayat) */}
          {!isVillageScoped && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#166534]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Target Andhra Pradesh Location</span>
              </p>

              {roleDef?.scopeLevel !== 'village' && (
                <select
                  value={scopeLevel}
                  onChange={(e) => setScopeLevel(e.target.value)}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E293B]"
                  aria-label="Scope Level"
                >
                  <option value="panchayat">Village / Panchayat Level</option>
                  {(roleDef?.scopeLevel === 'state' ||
                    roleDef?.scopeLevel === 'district' ||
                    roleDef?.scopeLevel === 'mandal') && (
                    <option value="mandal">Mandal Level</option>
                  )}
                  {(roleDef?.scopeLevel === 'state' || roleDef?.scopeLevel === 'district') && (
                    <>
                      <option value="district">District Level</option>
                      <option value="constituency">Constituency Level (MLA / MP)</option>
                    </>
                  )}
                  {roleDef?.scopeLevel === 'state' && (
                    <option value="state">State / Higher Admin (Super Admin Only)</option>
                  )}
                </select>
              )}
            </div>

            {scopeLevel === 'constituency' && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Select Constituency *
                </label>
                <select
                  value={constituencyId}
                  onChange={(e) => setConstituencyId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
                >
                  <option value="">Select Assembly / Parliamentary Constituency</option>
                  {constituencies.map((c) => (
                    <option key={c.constituencyId} value={c.constituencyId}>
                      {c.type === 'parliamentary' ? 'MP' : 'MLA'}: {c.name} ({c.constituencyId})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isSuperAdmin && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Target Existing Drive Folder (Optional)
                </label>
                <select
                  value={existingFolderId}
                  onChange={(e) => setExistingFolderId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
                >
                  <option value="">Auto-Reuse Level Folder Path (No Duplicates)</option>
                  {knownFolders.map((f) => (
                    <option key={f.driveFolderId} value={f.driveFolderId}>
                      {f.fullPath}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!['state', 'constituency'].includes(scopeLevel) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    District *
                  </label>
                  <select
                    value={districtId}
                    disabled={lockDistrict}
                    onChange={(e) => {
                      setDistrictId(e.target.value);
                      setMandalId('');
                      setVillageId('');
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B] disabled:bg-slate-100"
                  >
                    <option value="">Select District</option>
                    {districts.map((d) => (
                      <option key={d.districtId} value={d.districtId}>
                        {d.districtName}
                      </option>
                    ))}
                  </select>
                </div>

                {scopeLevel !== 'district' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Mandal *
                    </label>
                    <select
                      value={mandalId}
                      disabled={lockMandal || !districtId}
                      onChange={(e) => {
                        setMandalId(e.target.value);
                        setVillageId('');
                      }}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B] disabled:bg-slate-100"
                    >
                      <option value="">Select Mandal</option>
                      {mandals.map((m) => (
                        <option key={m.mandalId} value={m.mandalId}>
                          {m.mandalName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {['panchayat', 'village'].includes(scopeLevel) && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Village / Panchayat *
                    </label>
                    <select
                      value={villageId}
                      disabled={lockVillage || !mandalId}
                      onChange={(e) => setVillageId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B] disabled:bg-slate-100"
                    >
                      <option value="">Select Village</option>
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
          </div>
          )}

          {/* Ask First whether to add a Description (for Notifications) */}
          {isAnnouncement && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#1E293B]">
                    Add Description for this Notification?
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {addDescription
                      ? 'Description added — clicking this notification on Homepage opens the Announcements page.'
                      : 'No description — clicking it on Homepage will not open the Announcements detail page.'}
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAddDescription(false);
                      setDescription('');
                    }}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      !addDescription
                        ? 'bg-[#166534] text-white'
                        : 'text-[#475569] hover:text-[#166534]'
                    }`}
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddDescription(true)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      addDescription
                        ? 'bg-[#166534] text-white'
                        : 'text-[#475569] hover:text-[#166534]'
                    }`}
                  >
                    Yes
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Title & Category */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1E293B]">
                {moduleLabel} Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder={`Enter official ${moduleLabel.toLowerCase()} title`}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#1E293B] focus:border-[#166534] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description (Only shown when Yes is chosen for Notifications, or always for Events) */}
          {(!isAnnouncement || addDescription) && (
            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">
                {isAnnouncement
                  ? 'Notification Description *'
                  : 'Full Description & Citizen Details *'}
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                placeholder="Write accurate citizen-facing information, schedule details, and instructions..."
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#1E293B] focus:border-[#166534] focus:outline-none"
              />
            </div>
          )}

          {/* Department, Authority (Verifier only for Notifications), Dates */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">
                Related Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
              >
                {allowedDepartments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {isAnnouncement ? (
              isVerifier && (
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    Issuing Authority
                  </label>
                  <select
                    value={issuingAuthority}
                    onChange={(e) => setIssuingAuthority(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
                  >
                    <option value="">-- Select --</option>
                    {VILLAGE_ISSUING_DESIGNATIONS.map((roleOpt) => (
                      <option key={roleOpt} value={roleOpt}>
                        {roleOpt}
                      </option>
                    ))}
                  </select>
                </div>
              )
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#1E293B]">
                  Organizing Authority
                </label>
                <input
                  type="text"
                  value={organizingAuthority}
                  onChange={(e) => setOrganizingAuthority(e.target.value)}
                  placeholder="e.g., Mandal Agriculture Office"
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#1E293B]"
                />
              </div>
            )}

            {!isAnnouncement && (
              <>
                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-[#1E293B]">
                    <Calendar className="h-3.5 w-3.5 text-[#166534]" />
                    <span>{isEvent ? 'Event Date *' : 'Programme / News Date'}</span>
                  </label>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        // Ignore unsupported showPicker
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#1E293B] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-[#1E293B]">
                    <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                    <span>Venue / Event Location</span>
                  </label>
                  <input
                    type="text"
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    placeholder="e.g., Gram Sachivalayam Premises"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#1E293B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    Publication Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={publishedAt}
                    onChange={(e) => setPublishedAt(e.target.value)}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        // Ignore unsupported showPicker
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#1E293B] cursor-pointer"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">
                Expiry Date (Optional — hides automatically after date)
              </label>
              <div
                className="relative mt-1 cursor-pointer"
                onClick={() => {
                  try {
                    expiryInputRef.current?.showPicker?.();
                  } catch {
                    expiryInputRef.current?.focus();
                  }
                }}
              >
                <input
                  ref={expiryInputRef}
                  type="date"
                  value={expiryAt}
                  onChange={(e) => setExpiryAt(e.target.value)}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker?.();
                    } catch {
                      // Ignore unsupported showPicker
                    }
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#1E293B] cursor-pointer"
                />
              </div>
            </div>
          </div>

          {isAnnouncement && (
            <label className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs font-semibold text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={isImportant}
                onChange={(e) => setIsImportant(e.target.checked)}
                className="h-4 w-4 rounded border-amber-400 text-[#166534] focus:ring-[#166534]"
              />
              <span>
                Mark as Important / Priority Public Notice (highlights announcement prominently on Public Portal)
              </span>
            </label>
          )}

          {/* Existing Attachments (Edit mode) */}
          {isEdit && existingAttachments.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs font-bold text-[#1E293B]">
                Uploaded Google Drive Files ({existingAttachments.length})
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {existingAttachments.map((att) => (
                  <div
                    key={att.fileId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {att.kind === 'image' ? (
                        <img
                          src={`${API_BASE}/drive/public/media/${encodeURIComponent(att.fileId)}`}
                          alt={att.fileName}
                          className="h-10 w-10 shrink-0 rounded-lg object-cover bg-slate-100"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                          <FileText className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#1E293B]">
                          {att.fileName}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {att.kind === 'image' ? 'Image' : 'Document'} &bull;{' '}
                          {formatFileSize(att.fileSize)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <label className="rounded-lg border border-[#E2E8F0] px-2 py-1 text-[10px] font-semibold text-[#475569] hover:border-[#166534] hover:text-[#166534] cursor-pointer">
                        {attachmentBusyId === att.fileId ? '...' : 'Replace'}
                        <input
                          type="file"
                          className="hidden"
                          accept={
                            isAnnouncement
                              ? '.pdf,application/pdf'
                              : att.kind === 'image'
                                ? 'image/jpeg,image/png,image/webp'
                                : '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt'
                          }
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleReplaceAttachment(att, f);
                          }}
                          disabled={attachmentBusyId === att.fileId}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(att)}
                        disabled={attachmentBusyId === att.fileId}
                        className="rounded-lg border border-red-200 p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Remove file from record & Drive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attachments Section */}
          {isAnnouncement ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#1E293B]">
                    Notification Attachment (PDF Only or Link Only)
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Choose either a PDF document or an external link URL — images and other document formats are disabled.
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
                  {[
                    { key: 'none', label: 'No Attachment' },
                    { key: 'pdf', label: 'PDF Only' },
                    { key: 'link', label: 'Link Only' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setAttachmentMode(opt.key);
                        setErrorMsg('');
                        if (opt.key !== 'pdf') setQueuedDocuments([]);
                        if (opt.key !== 'link') {
                          setExternalUrl('');
                          setExternalLinkLabel('');
                        }
                      }}
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                        attachmentMode === opt.key
                          ? 'bg-[#166534] text-white'
                          : 'text-[#475569] hover:text-[#166534]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {attachmentMode === 'pdf' && (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                      <FileText className="h-4 w-4 text-[#166534]" />
                      <span>Upload PDF Document (.pdf only)</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#14532D] cursor-pointer"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      <span>Select PDF</span>
                    </button>
                  </div>
                  <input
                    ref={docInputRef}
                    type="file"
                    multiple
                    accept=".pdf,application/pdf"
                    onChange={handleDocumentSelect}
                    className="hidden"
                  />
                  {queuedDocuments.length > 0 ? (
                    <ul className="mt-3 space-y-1.5">
                      {queuedDocuments.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px]"
                        >
                          <span className="truncate font-medium text-[#1E293B]">
                            {item.file.name} ({formatFileSize(item.file.size)})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQueuedDocuments((prev) => prev.filter((d) => d.id !== item.id))
                            }
                            className="text-red-600 hover:text-red-800 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-[11px] text-[#64748B]">
                      Accepted format: PDF (`.pdf`) only.
                    </p>
                  )}
                </div>
              )}

              {attachmentMode === 'link' && (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-1 text-xs font-semibold text-[#1E293B]">
                      <Link2 className="h-3.5 w-3.5 text-[#0B4EA2]" />
                      <span>Official Link URL *</span>
                    </label>
                    <input
                      type="url"
                      required
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="https://ap.gov.in/..."
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      Link Button Label (Optional)
                    </label>
                    <input
                      type="text"
                      value={externalLinkLabel}
                      onChange={(e) => setExternalLinkLabel(e.target.value)}
                      placeholder="Leave blank to turn the Notification Title into a direct link"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#1E293B]"
                    />
                    <p className="mt-1 text-[10px] text-[#64748B]">
                      If left empty, clicking the Notification Title on the public portal opens this link directly.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Images upload */}
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                  <ImageIcon className="h-4 w-4 text-[#166534]" />
                  <span>Upload Images (JPG/PNG/WebP)</span>
                </p>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#14532D] cursor-pointer"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Add Images</span>
                </button>
              </div>
              <input
                ref={imageInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageSelect}
                className="hidden"
              />
              {queuedImages.length > 0 ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {queuedImages.map((item) => (
                    <div
                      key={item.id}
                      className="relative overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-16 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeQueuedImage(item.id)}
                        className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-0.5 text-white hover:bg-red-600 cursor-pointer"
                        aria-label="Remove image"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-[#64748B]">
                  Uploaded to {isEvent ? 'Events' : 'News'}/Images/
                </p>
              )}
            </div>

            {/* PDFs / Documents upload */}
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                  <FileText className="h-4 w-4 text-[#166534]" />
                  <span>Supporting Documents / PDFs</span>
                </p>
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#14532D] cursor-pointer"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Add Docs</span>
                </button>
              </div>
              <input
                ref={docInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                onChange={handleDocumentSelect}
                className="hidden"
              />
              {queuedDocuments.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {queuedDocuments.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate font-medium text-[#1E293B]">
                        {item.file.name} ({formatFileSize(item.file.size)})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQueuedDocuments((prev) => prev.filter((d) => d.id !== item.id))
                        }
                        className="text-red-600 hover:text-red-800 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[11px] text-[#64748B]">
                  Uploaded to {isEvent ? 'Events' : 'News'}/Documents/
                </p>
              )}
            </div>
          </div>
          )}

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting} leftIcon={submitting ? RefreshCw : UploadCloud}>
              {submitting
                ? 'Publishing...'
                : isEdit
                  ? `Save ${moduleLabel}`
                  : isAnnouncement
                    ? 'Broadcast Notification'
                    : `Publish ${moduleLabel}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
