import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  FolderTree,
  Image as ImageIcon,
  Trash2,
  UploadCloud,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  DRIVE_CATEGORIES,
  DEPARTMENT_OPTIONS,
  formatFileSize,
  validateClientSelectedFile,
} from '../../config/rolesConfig';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
  getPartsByVillage,
} from '../../services/locationService';
import {
  fetchKnownDriveFolders,
  uploadDriveFilesWithProgress,
} from '../../services/driveApiService';
import { Button } from '../common/Button';

export function DriveUploadPanel({ employee, driveConnected, onUploadSuccess }) {
  const roleDef = employee?.roleDef;
  const canUpload = Boolean(roleDef?.canUpload);

  const allowedCategories = useMemo(() => {
    const allowed = roleDef?.allowedCategories;
    return Array.isArray(allowed) && allowed.length > 0 ? allowed : DRIVE_CATEGORIES;
  }, [roleDef]);

  const allowedDepartments = useMemo(() => {
    const allowed = roleDef?.allowedDepartments;
    if (!Array.isArray(allowed) || allowed.length === 0) return DEPARTMENT_OPTIONS;
    const set = new Set([...allowed, ...(employee?.department ? [employee.department] : [])]);
    return Array.from(set);
  }, [roleDef, employee?.department]);

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);
  const [parts, setParts] = useState([]);
  const [knownFolders, setKnownFolders] = useState([]);

  const [scopeLevel, setScopeLevel] = useState(
    roleDef?.scopeLevel === 'state' ? 'village' : roleDef?.scopeLevel || 'village'
  );
  const [existingFolderId, setExistingFolderId] = useState('');
  const [districtId, setDistrictId] = useState(employee?.districtId || '');
  const [mandalId, setMandalId] = useState(employee?.mandalId || '');
  const [villageId, setVillageId] = useState(employee?.villageId || employee?.panchayatId || '');
  const [partId, setPartId] = useState(employee?.partId || 'general');
  const [customPartName, setCustomPartName] = useState('');

  const [category, setCategory] = useState(allowedCategories[0] || 'Images');
  const [department, setDepartment] = useState(
    employee?.department && allowedDepartments.includes(employee.department)
      ? employee.department
      : allowedDepartments[0] || 'General'
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [relatedRecordId, setRelatedRecordId] = useState('');
  const [publishDirectly, setPublishDirectly] = useState(true);

  const [queuedFiles, setQueuedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [feedback, setFeedback] = useState(null);

  const fileInputRef = useRef(null);

  const lockDistrict = Boolean(roleDef && roleDef.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(
    roleDef && ['mandal', 'village'].includes(roleDef.scopeLevel) && employee?.mandalId
  );
  const lockVillage = Boolean(
    roleDef && roleDef.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

  // Sync locked location scope if employee profile loads/changes
  useEffect(() => {
    if (employee?.districtId) setDistrictId(employee.districtId);
    if (employee?.mandalId) setMandalId(employee.mandalId);
    if (employee?.villageId || employee?.panchayatId) {
      setVillageId(employee.villageId || employee.panchayatId);
    }
    if (employee?.partId) setPartId(employee.partId);
  }, [employee]);

  // Load Districts & Existing Drive Folder Paths
  useEffect(() => {
    let active = true;
    getDistricts()
      .then((res) => {
        if (active) setDistricts(res.items || []);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    fetchKnownDriveFolders()
      .then((folders) => {
        if (active) setKnownFolders(folders);
      })
      .catch(() => {
        if (active) setKnownFolders([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load Mandals for District
  useEffect(() => {
    if (!districtId) {
      setMandals([]);
      return undefined;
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

  // Load Villages / Panchayats for Mandal
  useEffect(() => {
    if (!districtId || !mandalId) {
      setVillages([]);
      return undefined;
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

  // Load Parts for Village
  useEffect(() => {
    if (!villageId) {
      setParts([]);
      return undefined;
    }
    let active = true;
    getPartsByVillage(villageId)
      .then((items) => {
        if (active) setParts(items || []);
      })
      .catch(() => {
        if (active) setParts([]);
      });
    return () => {
      active = false;
    };
  }, [villageId]);

  // Clean up object URLs on unmount or removal
  useEffect(() => {
    return () => {
      queuedFiles.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, [queuedFiles]);

  const handleDistrictChange = (val) => {
    setDistrictId(val);
    setMandalId('');
    setVillageId('');
    setPartId('general');
  };

  const handleMandalChange = (val) => {
    setMandalId(val);
    setVillageId('');
    setPartId('general');
  };

  const handleVillageChange = (val) => {
    setVillageId(val);
    setPartId('general');
  };

  const handleFilesSelected = (fileList) => {
    setFeedback(null);
    const incoming = Array.from(fileList || []);
    const nextItems = [];
    const errors = [];

    incoming.forEach((file) => {
      const err = validateClientSelectedFile(file, category);
      if (err) {
        errors.push(`${file.name}: ${err}`);
        return;
      }
      const isImg = file.type.startsWith('image/');
      nextItems.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl: isImg ? URL.createObjectURL(file) : null,
      });
    });

    if (errors.length > 0) {
      setFeedback({ type: 'error', text: errors.join(' | ') });
    }
    if (nextItems.length > 0) {
      setQueuedFiles((prev) => [...prev, ...nextItems].slice(0, 10));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeQueuedFile = (id) => {
    setQueuedFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const resolvedDistrictName =
    districts.find((d) => d.districtId === districtId)?.districtName || districtId || 'District';
  const resolvedMandalName =
    mandals.find((m) => m.mandalId === mandalId)?.mandalName || mandalId || 'Mandal';
  const resolvedVillageName =
    villages.find((v) => v.panchayatId === villageId)?.panchayatName || villageId || 'Village';
  const resolvedPartLabel =
    partId === '__custom__'
      ? customPartName.trim() || 'General'
      : parts.find((p) => p.partId === partId)?.partName ||
        (partId && partId !== 'general' ? partId : 'General');

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!canUpload) {
      setFeedback({ type: 'error', text: 'Your current employee role does not have upload permission.' });
      return;
    }
    if (!existingFolderId) {
      if (scopeLevel !== 'state' && !districtId) {
        setFeedback({ type: 'error', text: 'Please select a District.' });
        return;
      }
      if (['mandal', 'village'].includes(scopeLevel) && !mandalId) {
        setFeedback({ type: 'error', text: 'Please select a Mandal.' });
        return;
      }
      if (scopeLevel === 'village' && !villageId) {
        setFeedback({ type: 'error', text: 'Please select a Village / Panchayat.' });
        return;
      }
    }
    if (queuedFiles.length === 0) {
      setFeedback({ type: 'error', text: 'Select at least one valid file to upload.' });
      return;
    }

    const formData = new FormData();
    formData.append('scopeLevel', scopeLevel);
    if (existingFolderId) formData.append('existingFolderId', existingFolderId);
    if (districtId) formData.append('districtId', districtId);
    if (mandalId) formData.append('mandalId', mandalId);
    if (villageId) formData.append('villageId', villageId);
    const effectivePartId =
      partId === '__custom__'
        ? customPartName.trim().toLowerCase().replace(/\s+/g, '_') || 'general'
        : partId || 'general';
    formData.append('partId', effectivePartId);
    formData.append('partName', resolvedPartLabel);
    formData.append('category', category);
    formData.append('department', department);
    if (title.trim()) formData.append('title', title.trim());
    if (description.trim()) formData.append('description', description.trim());
    if (relatedRecordId.trim()) formData.append('relatedRecordId', relatedRecordId.trim());
    const directFlag = publishDirectly && category !== 'Certificates';
    formData.append('publishDirectly', String(directFlag));

    queuedFiles.forEach((item) => {
      formData.append('files', item.file);
    });

    setUploading(true);
    setProgressPct(0);

    try {
      const result = await uploadDriveFilesWithProgress({
        formData,
        onProgress: setProgressPct,
      });

      const uploadedCount = result.uploaded?.length || 0;
      const failedCount = result.failed?.length || 0;

      if (uploadedCount > 0) {
        queuedFiles.forEach((item) => {
          if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        });
        setQueuedFiles([]);
        setTitle('');
        setDescription('');
        setRelatedRecordId('');
        onUploadSuccess?.(result.uploaded);
      }

      if (failedCount > 0) {
        const failText = result.failed.map((f) => `${f.fileName}: ${f.error}`).join(' | ');
        setFeedback({
          type: uploadedCount > 0 ? 'warning' : 'error',
          text: `${uploadedCount} uploaded, ${failedCount} failed — ${failText}`,
        });
      } else {
        setFeedback({
          type: 'success',
          text: `Successfully ${
            publishDirectly && category !== 'Certificates'
              ? 'uploaded & published to Public Portal'
              : 'uploaded as Draft'
          } (${uploadedCount} file${uploadedCount > 1 ? 's' : ''}) at VMS-AP/${resolvedDistrictName}/${resolvedMandalName}/${resolvedVillageName}/${resolvedPartLabel}/${category}.`,
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  if (employee?.officeStatus === 'relieved') {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-2xs">
        <h2 className="text-base font-bold text-amber-900">
          Employee Currently Relieved (Pending Office Joining)
        </h2>
        <p className="mt-1 text-sm text-amber-800">
          Your 9-digit Employee ID (<strong>{employee.employeeId}</strong>) is relieved from your
          previous office. Open the <strong>Employee IDs &amp; Transfers</strong> tab to join your
          new District/Mandal/Village office before uploading files.
        </p>
      </section>
    );
  }

  if (!canUpload) {
    return (
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <h2 className="text-base font-bold text-[#1E293B]">File Upload Unavailable</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Your assigned role (<strong>{employee?.roleLabel}</strong>) does not have upload permission.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B]">
            Upload Files to Google Drive (Direct Public Sync)
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Authorized village &amp; field staff can upload and publish directly to the Public Portal with Name &amp; 9-digit Employee ID attribution.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-[#166534]">
          <FolderTree className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-xs sm:max-w-md">
            VMS-AP / {resolvedDistrictName} / {resolvedMandalName} / {resolvedVillageName} /{' '}
            {resolvedPartLabel} / {category}
          </span>
        </div>
      </div>

      <form onSubmit={handleUploadSubmit} className="mt-5 space-y-5">
        {/* Administrative Level & Pre-Existing Folder Selector */}
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Administrative Level *
            </label>
            <select
              value={scopeLevel}
              onChange={(e) => setScopeLevel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#1E293B]"
            >
              <option value="village">Village Level Administration</option>
              {['state', 'district', 'mandal'].includes(roleDef?.scopeLevel) && (
                <option value="mandal">Mandal Level Administration</option>
              )}
              {['state', 'district'].includes(roleDef?.scopeLevel) && (
                <option value="district">District Level Administration</option>
              )}
              {roleDef?.scopeLevel === 'state' && (
                <option value="state">State / Higher Administration (Super Admin)</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Already-Created Drive Path (Optional — Avoids New Folders)
            </label>
            <select
              value={existingFolderId}
              onChange={(e) => setExistingFolderId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#1E293B]"
            >
              <option value="">Auto-Reuse Standard Hierarchy Path (No Duplicates)</option>
              {knownFolders.map((f) => (
                <option key={f.driveFolderId} value={f.driveFolderId}>
                  {f.fullPath}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Location Hierarchy Selectors */}
        {scopeLevel !== 'state' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              District *
            </label>
            <select
              value={districtId}
              disabled={lockDistrict}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#1E293B] disabled:bg-slate-100"
              required={!existingFolderId}
            >
              <option value="">Select District</option>
              {districts.map((d) => (
                <option key={d.districtId} value={d.districtId}>
                  {d.districtName}
                </option>
              ))}
            </select>
          </div>

          {['mandal', 'village'].includes(scopeLevel) && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Mandal *
            </label>
            <select
              value={mandalId}
              disabled={lockMandal || !districtId}
              onChange={(e) => handleMandalChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#1E293B] disabled:bg-slate-100"
              required={!existingFolderId}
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

          {scopeLevel === 'village' && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Village / Panchayat *
            </label>
            <select
              value={villageId}
              disabled={lockVillage || !mandalId}
              onChange={(e) => handleVillageChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#1E293B] disabled:bg-slate-100"
              required={!existingFolderId}
            >
              <option value="">Select Village / Panchayat</option>
              {villages.map((v) => (
                <option key={v.panchayatId} value={v.panchayatId}>
                  {v.panchayatName}
                </option>
              ))}
            </select>
          </div>
          )}

          {scopeLevel === 'village' && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Part / Habitation (Optional)
            </label>
            <select
              value={partId}
              disabled={!villageId}
              onChange={(e) => setPartId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#1E293B] disabled:bg-slate-100"
            >
              <option value="general">Default / Existing Village Folder</option>
              {parts.map((p) => (
                <option key={p.partId} value={p.partId}>
                  {p.partName}
                </option>
              ))}
              <option value="__custom__">Enter Custom Part / Ward Name...</option>
            </select>
            {partId === '__custom__' && (
              <input
                type="text"
                value={customPartName}
                onChange={(e) => setCustomPartName(e.target.value)}
                placeholder="e.g., Part-01 or Main Street"
                className="mt-2 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs text-[#1E293B]"
              />
            )}
          </div>
          )}
        </div>
        )}

        {/* Category, Department & Metadata */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Document Category *
            </label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setQueuedFiles([]);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#1E293B]"
            >
              {allowedCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Department
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#1E293B]"
            >
              {allowedDepartments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Display Title (Optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Gram Sabha Photo"
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Related Record ID (Optional)
            </label>
            <input
              type="text"
              value={relatedRecordId}
              onChange={(e) => setRelatedRecordId(e.target.value)}
              placeholder="e.g., notice-2026-01"
              className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm text-[#1E293B]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
            Description / Remarks (Optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short caption or administrative note..."
            className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm text-[#1E293B]"
          />
        </div>

        {/* Multi-file Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(e.dataTransfer.files);
          }}
          className="rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center transition-colors hover:border-[#166534]/50"
        >
          <UploadCloud className="mx-auto h-9 w-9 text-[#166534]" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-[#1E293B]">
            Drag and drop files here, or browse from your device
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Max 10 files per batch, up to 10 MB each. Allowed: JPG, PNG, WebP, PDF, DOC/DOCX,
            XLS/XLSX, CSV, TXT.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={
              category === 'Images'
                ? '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
                : '.jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt'
            }
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="sr-only"
            id="drive-multi-file-input"
          />
          <label
            htmlFor="drive-multi-file-input"
            className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#166534]/30 bg-white px-4 py-2 text-xs font-bold text-[#166534] shadow-2xs hover:bg-emerald-50"
          >
            Select Files
          </label>
        </div>

        {/* Selected File Previews */}
        {queuedFiles.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
              Selected Files ({queuedFiles.length})
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {queuedFiles.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5"
                >
                  {item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover border border-[#E2E8F0]"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white text-[#166534] border border-[#E2E8F0]">
                      {item.file.type.startsWith('image/') ? (
                        <ImageIcon className="h-5 w-5" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#1E293B]">
                      {item.file.name}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {formatFileSize(item.file.size)} &bull; {item.file.type || 'file'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQueuedFile(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload Progress Bar */}
        {uploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#166534]">
              <span>Uploading to Google Drive &amp; syncing Firebase RTDB...</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full bg-[#166534] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
                : feedback.type === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {category !== 'Certificates' && (
          <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-semibold text-[#166534] cursor-pointer">
            <input
              type="checkbox"
              checked={publishDirectly}
              onChange={(e) => setPublishDirectly(e.target.checked)}
              className="h-4 w-4 rounded border-emerald-400 text-[#166534]"
            />
            <span>
              Post Directly to Public Portal (live immediately under your Name &amp; 9-digit Employee ID)
            </span>
          </label>
        )}

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            size="md"
            leftIcon={UploadCloud}
            disabled={uploading || queuedFiles.length === 0 || !driveConnected}
          >
            {uploading
              ? `Uploading (${progressPct}%)...`
              : publishDirectly && category !== 'Certificates'
              ? 'Upload & Publish Directly'
              : 'Upload Draft to Google Drive'}
          </Button>
        </div>
      </form>
    </section>
  );
}
