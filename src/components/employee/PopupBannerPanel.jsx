import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Megaphone,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  isPopupBannerActive,
  normalizePopupPriority,
  POPUP_PRIORITY_MODES,
} from '../../config/popupPolicy';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import {
  deleteWebPopupBannerApi,
  fetchWebPopupBannerApi,
  saveWebPopupBannerApi,
} from '../../services/portalApiService';
import { resolvePublicMediaUrl } from '../../utils/mediaUrl';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';

const SCOPE_RANK = { state: 4, district: 3, mandal: 2, village: 1 };

const SCOPE_OPTIONS = [
  { key: 'state', label: 'Statewide (All Portals + Home Gateway)', minRank: 4 },
  { key: 'district', label: 'District Level (All Villages in District)', minRank: 3 },
  { key: 'mandal', label: 'Mandal Level (All Villages in Mandal)', minRank: 2 },
  { key: 'village', label: 'Village / Gram Panchayat (Local Only)', minRank: 1 },
];

function toDatetimeLocalValue(isoOrMs) {
  const d = isoOrMs ? new Date(isoOrMs) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function PopupBannerPanel({ employee }) {
  const roleDef = employee?.roleDef;
  const userRank = SCOPE_RANK[roleDef?.scopeLevel || 'village'] || 1;
  const allowedScopes = useMemo(
    () => SCOPE_OPTIONS.filter((s) => userRank >= s.minRank),
    [userRank]
  );

  const [scopeLevel, setScopeLevel] = useState(() => {
    const def = roleDef?.scopeLevel || 'village';
    return SCOPE_OPTIONS.some((s) => s.key === def) ? def : 'village';
  });
  const [districtId, setDistrictId] = useState(employee?.districtId || '');
  const [mandalId, setMandalId] = useState(employee?.mandalId || '');
  const [villageId, setVillageId] = useState(employee?.villageId || employee?.panchayatId || '');

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [removeImage, setRemoveImage] = useState(false);
  const [priorityMode, setPriorityMode] = useState('optional');
  const [expiresAtLocal, setExpiresAtLocal] = useState(() =>
    toDatetimeLocalValue(Date.now() + 24 * 60 * 60 * 1000)
  );
  const [published, setPublished] = useState(false);
  const [currentBanner, setCurrentBanner] = useState(null);
  const fileRef = useRef(null);

  const lockDistrict = Boolean(roleDef?.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(['mandal', 'village'].includes(roleDef?.scopeLevel) && employee?.mandalId);
  const lockVillage = Boolean(
    roleDef?.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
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

  const scopeReady =
    scopeLevel === 'state' ||
    (scopeLevel === 'district' && Boolean(districtId)) ||
    (scopeLevel === 'mandal' && Boolean(districtId && mandalId)) ||
    (scopeLevel === 'village' && Boolean(districtId && mandalId && villageId));

  const scopeParams = useMemo(
    () => ({
      scopeLevel,
      districtId: scopeLevel === 'state' ? '' : districtId,
      mandalId: ['mandal', 'village'].includes(scopeLevel) ? mandalId : '',
      villageId: scopeLevel === 'village' ? villageId : '',
    }),
    [scopeLevel, districtId, mandalId, villageId]
  );

  const loadBanner = useCallback(async () => {
    if (!scopeReady) return;
    setLoading(true);
    setAlert(null);
    try {
      const b = await fetchWebPopupBannerApi(scopeParams);
      setCurrentBanner(b);
      setTitle(b?.title || '');
      setMessage(b?.message || '');
      setImageUrl(b?.imageUrl || '');
      setImagePreview(b?.imageUrl ? resolvePublicMediaUrl(b.imageUrl, b.driveFileId) : '');
      setPriorityMode(normalizePopupPriority(b?.priorityMode));
      setExpiresAtLocal(
        b?.expiresAt
          ? toDatetimeLocalValue(b.expiresAt)
          : toDatetimeLocalValue(Date.now() + 24 * 60 * 60 * 1000)
      );
      setPublished(Boolean(b?.published));
      setImageFile(null);
      setRemoveImage(false);
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Unable to load Popup Banner settings.' });
    } finally {
      setLoading(false);
    }
  }, [scopeReady, scopeParams]);

  useEffect(() => {
    loadBanner();
  }, [loadBanner]);

  const submitBanner = async (publishState) => {
    if (!scopeReady) return;
    setAlert(null);

    const parsedExp = expiresAtLocal ? Date.parse(expiresAtLocal) : NaN;
    if (!expiresAtLocal || Number.isNaN(parsedExp)) {
      setAlert({
        type: 'error',
        text: 'Expiry Date & Time is mandatory. Select when this popup message should automatically stop.',
      });
      return;
    }
    if (publishState && parsedExp <= Date.now()) {
      setAlert({
        type: 'error',
        text: 'Expiry Date & Time must be in the future when publishing live.',
      });
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('scopeLevel', scopeParams.scopeLevel);
      if (scopeParams.districtId) fd.append('districtId', scopeParams.districtId);
      if (scopeParams.mandalId) fd.append('mandalId', scopeParams.mandalId);
      if (scopeParams.villageId) fd.append('villageId', scopeParams.villageId);
      fd.append('title', title.trim());
      fd.append('message', message.trim());
      fd.append('priorityMode', priorityMode);
      fd.append('expiresAt', new Date(parsedExp).toISOString());
      fd.append('published', String(publishState));
      if (removeImage) fd.append('removeImage', 'true');
      if (imageFile) fd.append('image', imageFile);
      else if (!removeImage && imageUrl.trim()) fd.append('imageUrl', imageUrl.trim());

      const saved = await saveWebPopupBannerApi(fd);
      setCurrentBanner(saved);
      setPublished(Boolean(saved?.published));
      setImageFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setAlert({
        type: 'success',
        text: publishState
          ? 'Popup / Overlay Banner published live! Visitors at this scope will see it immediately.'
          : 'Popup saved as unpublished draft (hidden from Public Portal).',
      });
      await loadBanner();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleClearBanner = async () => {
    if (!window.confirm('Delete and remove this Popup Banner permanently?')) return;
    setSaving(true);
    setAlert(null);
    try {
      await deleteWebPopupBannerApi(scopeParams);
      setTitle('');
      setMessage('');
      setImageUrl('');
      setImageFile(null);
      setImagePreview('');
      setPublished(false);
      setCurrentBanner(null);
      setAlert({ type: 'success', text: 'Popup Banner removed completely.' });
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const previewImgSrc =
    !removeImage &&
    (imagePreview || (imageUrl ? resolvePublicMediaUrl(imageUrl, currentBanner?.driveFileId) : ''));

  return (
    <div className="space-y-6">
      {/* Header & Hierarchy Scope Selector */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#B45309]">
              <Megaphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#1E293B]">
                Popup / Overlay Banner (Wishes &amp; Govt Advertisements)
              </h2>
              <p className="text-xs text-[#64748B]">
                Display a dismissible text or photo overlay pop-up when citizens visit the portal. Only shown when{' '}
                <strong>Published</strong>; village-level popups stay strictly local to the selected village.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentBanner?.published && isPopupBannerActive(currentBanner) ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold uppercase text-[#166534]">
                <Eye className="h-3.5 w-3.5" />
                Live ({normalizePopupPriority(currentBanner.priorityMode)})
              </span>
            ) : currentBanner?.published ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold uppercase text-amber-800">
                <CalendarClock className="h-3.5 w-3.5" />
                Expired
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-extrabold uppercase text-slate-600">
                <EyeOff className="h-3.5 w-3.5" />
                Hidden / Draft
              </span>
            )}
            <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadBanner} disabled={loading}>
              Refresh
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div>
            <label className="block font-bold text-[#334155]">Broadcast Scope</label>
            <select
              value={scopeLevel}
              onChange={(e) => setScopeLevel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 font-semibold"
            >
              {allowedScopes.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {scopeLevel !== 'state' && (
            <div>
              <label className="block font-bold text-[#334155]">District *</label>
              <select
                disabled={lockDistrict}
                value={districtId}
                onChange={(e) => {
                  setDistrictId(e.target.value);
                  setMandalId('');
                  setVillageId('');
                }}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 disabled:bg-slate-100"
              >
                <option value="">-- Select District --</option>
                {districts.map((d) => (
                  <option key={d.districtId} value={d.districtId}>
                    {d.districtName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {['mandal', 'village'].includes(scopeLevel) && (
            <div>
              <label className="block font-bold text-[#334155]">Mandal *</label>
              <select
                disabled={lockMandal || !districtId}
                value={mandalId}
                onChange={(e) => {
                  setMandalId(e.target.value);
                  setVillageId('');
                }}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 disabled:bg-slate-100"
              >
                <option value="">-- Select Mandal --</option>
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
                disabled={lockVillage || !mandalId}
                value={villageId}
                onChange={(e) => setVillageId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 disabled:bg-slate-100"
              >
                <option value="">-- Select Village --</option>
                {villages.map((v) => (
                  <option key={v.panchayatId} value={v.panchayatId}>
                    {v.panchayatName}
                  </option>
                ))}
              </select>
            </div>
          )}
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
        <Loading label="Loading popup banner settings..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Form Editor */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#1E293B]">
                Popup Heading / Wishes Title (Optional if photo is used)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Happy Makar Sankranthi Wishes / Important Govt Scheme Drive"
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B]">
                Announcement / Wishes Text (Optional)
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write festive greetings, Gram Sabha invitations, or government advertisement text..."
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
              />
            </div>

            {/* Mandatory Expiry Date & Time + Display Priority Type */}
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                    <CalendarClock className="h-4 w-4 text-[#166534]" />
                    <span>Expiry Date &amp; Time * (Mandatory — auto-hides after expiry)</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '+24 Hrs', hours: 24 },
                      { label: '+3 Days', hours: 72 },
                      { label: '+7 Days', hours: 168 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setExpiresAtLocal(
                            toDatetimeLocalValue(Date.now() + preset.hours * 60 * 60 * 1000)
                          )
                        }
                        className="rounded-lg border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-bold text-[#166534] hover:bg-emerald-50 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="datetime-local"
                  required
                  value={expiresAtLocal}
                  onChange={(e) => setExpiresAtLocal(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B]"
                />
              </div>

              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                  <ShieldAlert className="h-4 w-4 text-[#B45309]" />
                  <span>Display Priority Type * (Controls State &gt; District &gt; Mandal &gt; Village precedence)</span>
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {Object.values(POPUP_PRIORITY_MODES).map((mode) => {
                    const selected = priorityMode === mode.key;
                    return (
                      <button
                        key={mode.key}
                        type="button"
                        onClick={() => setPriorityMode(mode.key)}
                        className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          selected
                            ? mode.key === 'compulsory'
                              ? 'border-[#B45309] bg-amber-50 ring-2 ring-amber-400/30'
                              : 'border-[#166534] bg-white ring-2 ring-emerald-500/25'
                            : 'border-[#E2E8F0] bg-white/80 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#1E293B]">
                            {mode.label}
                          </span>
                          {selected && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase text-white ${
                                mode.key === 'compulsory' ? 'bg-[#B45309]' : 'bg-[#166534]'
                              }`}
                            >
                              Selected
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[10px] leading-snug text-[#64748B]">
                          {mode.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                  <ImageIcon className="h-4 w-4 text-[#166534]" />
                  <span>Poster / Photo (Optional — Auto-fits cleanly inside popup)</span>
                </span>
                {previewImgSrc && (
                  <button
                    type="button"
                    onClick={() => {
                      setRemoveImage(true);
                      setImageFile(null);
                      setImagePreview('');
                      setImageUrl('');
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" /> Remove Photo
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#1E293B] hover:border-[#166534]">
                  <UploadCloud className="h-4 w-4 text-[#166534]" />
                  <span>{imageFile ? imageFile.name : 'Choose Poster Image'}</span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setImageFile(f);
                      setRemoveImage(false);
                      if (f) setImagePreview(URL.createObjectURL(f));
                    }}
                  />
                </label>

                <input
                  type="url"
                  value={removeImage ? '' : imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setRemoveImage(false);
                    setImageFile(null);
                  }}
                  placeholder="Or paste direct Image / Drive URL"
                  className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={Save}
                  disabled={saving || !scopeReady}
                  onClick={() => submitBanner(true)}
                >
                  {saving ? 'Saving...' : 'Publish Popup Live'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={EyeOff}
                  disabled={saving || !scopeReady}
                  onClick={() => submitBanner(false)}
                >
                  Save as Draft / Hide
                </Button>
              </div>

              {currentBanner && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleClearBanner}
                  className="inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Popup
                </button>
              )}
            </div>
          </div>

          {/* Live Adaptive Preview */}
          <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 shadow-2xs space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
              Public Overlay Preview (Cross Close Included)
            </p>
            <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-md">
              <span
                aria-hidden="true"
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-[#1E293B] shadow-xs"
              >
                <X className="h-4 w-4" />
              </span>

              {!title && !message && !previewImgSrc ? (
                <p className="py-10 text-center text-xs text-[#64748B]">
                  Add wishes text or a banner photo on the left to preview how it adapts on the Public Portal.
                </p>
              ) : (
                <div className="space-y-3">
                  {previewImgSrc && (
                    <img
                      src={previewImgSrc}
                      alt="Popup Preview"
                      className="mx-auto max-h-60 w-auto max-w-full rounded-xl object-contain"
                    />
                  )}
                  {(title || message) && (
                    <div className="space-y-1">
                      {title && <h3 className="pr-6 text-sm font-extrabold text-[#0F172A]">{title}</h3>}
                      {message && (
                        <p className="whitespace-pre-line text-xs leading-relaxed text-[#475569]">
                          {message}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PopupBannerPanel;
