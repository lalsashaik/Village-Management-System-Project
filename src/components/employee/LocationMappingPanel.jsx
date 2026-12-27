import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Landmark,
  Map as MapIcon,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  deleteConstituencyMappingRecord,
  deleteGeographyMappingNode,
  fetchLocationMappingMaster,
  saveConstituencyMappingRecord,
  saveGeographyMappingNode,
} from '../../services/portalApiService';
import { clearLocationCache } from '../../services/locationService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';

export function LocationMappingPanel({ employee, initialTab = 'geography', initialGeoLevel = 'village' }) {
  const isSuperAdmin = employee?.role === 'super_admin';

  const [tab, setTab] = useState(initialTab); // 'geography' | 'constituencies'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);
  const [master, setMaster] = useState({
    districts: [],
    constituencies: { assembly: [], parliamentary: [] },
  });

  // Geography selections & forms
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedMandalId, setSelectedMandalId] = useState('');

  const [geoForm, setGeoForm] = useState({
    level: initialGeoLevel, // 'district' | 'mandal' | 'village'
    nameEn: '',
    nameTe: '',
  });

  // Constituency mapping form
  const [constForm, setConstForm] = useState({
    id: '',
    type: 'assembly',
    number: '',
    nameEn: '',
    nameTe: '',
    districtName: '',
    mandalName: '',
    villageName: '',
    associatedDistricts: [],
    associatedMandals: [],
    associatedVillages: [],
  });

  const loadMaster = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      const data = await fetchLocationMappingMaster();
      setMaster(data);
      if (data.districts?.length > 0) {
        setSelectedDistrictId((prev) =>
          data.districts.some((d) => d.districtId === prev) ? prev : data.districts[0].districtId
        );
      }
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Unable to load mapping data.' });
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  const activeDistrict =
    master.districts.find((d) => d.districtId === selectedDistrictId) || master.districts[0] || null;

  useEffect(() => {
    if (activeDistrict?.mandals?.length > 0) {
      setSelectedMandalId((prev) =>
        activeDistrict.mandals.some((m) => m.mandalId === prev)
          ? prev
          : activeDistrict.mandals[0].mandalId
      );
    } else {
      setSelectedMandalId('');
    }
  }, [activeDistrict]);

  const activeMandal =
    activeDistrict?.mandals?.find((m) => m.mandalId === selectedMandalId) || null;

  const handleSaveGeography = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      await saveGeographyMappingNode({
        level: geoForm.level,
        districtId: geoForm.level === 'district' ? undefined : activeDistrict?.districtId,
        mandalId: geoForm.level === 'village' ? activeMandal?.mandalId : undefined,
        nameEn: geoForm.nameEn,
        nameTe: geoForm.nameTe,
      });
      clearLocationCache();
      setGeoForm((f) => ({ ...f, nameEn: '', nameTe: '' }));
      setAlert({
        type: 'success',
        text: `Saved ${geoForm.level} mapping "${geoForm.nameEn}" into Firebase RTDB.`,
      });
      await loadMaster();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGeo = async ({ level, districtId, mandalId, villageId, label }) => {
    if (!window.confirm(`Delete ${level} "${label}" from geography_metadata?`)) return;
    setSaving(true);
    setAlert(null);
    try {
      await deleteGeographyMappingNode({ level, districtId, mandalId, villageId });
      clearLocationCache();
      setAlert({ type: 'success', text: `Deleted ${level} "${label}".` });
      await loadMaster();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const addMandalToConst = () => {
    if (!constForm.districtName || !constForm.mandalName) return;
    setConstForm((p) => {
      const dists = Array.from(new Set([...p.associatedDistricts, p.districtName]));
      const exists = p.associatedMandals.some(
        (m) => m.parentDistrict === p.districtName && m.mandalName === p.mandalName
      );
      const mandals = exists
        ? p.associatedMandals
        : [...p.associatedMandals, { parentDistrict: p.districtName, mandalName: p.mandalName }];
      return { ...p, associatedDistricts: dists, associatedMandals: mandals };
    });
  };

  const addVillageToConst = () => {
    if (!constForm.districtName || !constForm.mandalName || !constForm.villageName) return;
    setConstForm((p) => {
      const dists = Array.from(new Set([...p.associatedDistricts, p.districtName]));
      const exists = p.associatedVillages.some(
        (v) =>
          v.parentDistrict === p.districtName &&
          v.parentMandal === p.mandalName &&
          v.villageName === p.villageName
      );
      const villages = exists
        ? p.associatedVillages
        : [
            ...p.associatedVillages,
            {
              parentDistrict: p.districtName,
              parentMandal: p.mandalName,
              villageName: p.villageName,
            },
          ];
      return { ...p, associatedDistricts: dists, associatedVillages: villages };
    });
  };

  const handleSaveConstituency = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      await saveConstituencyMappingRecord({
        id: constForm.id,
        type: constForm.type,
        number: Number(constForm.number),
        nameEn: constForm.nameEn,
        nameTe: constForm.nameTe,
        associatedDistricts: constForm.associatedDistricts,
        associatedMandals: constForm.associatedMandals,
        associatedVillages: constForm.associatedVillages,
      });
      setAlert({
        type: 'success',
        text: `Saved ${constForm.type} constituency "${constForm.nameEn}" mapping.`,
      });
      setConstForm({
        id: '',
        type: constForm.type,
        number: '',
        nameEn: '',
        nameTe: '',
        districtName: '',
        mandalName: '',
        villageName: '',
        associatedDistricts: [],
        associatedMandals: [],
        associatedVillages: [],
      });
      await loadMaster();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConst = async (type, id) => {
    if (!window.confirm(`Remove constituency mapping "${id}"?`)) return;
    setSaving(true);
    try {
      await deleteConstituencyMappingRecord({ type, id });
      setAlert({ type: 'success', text: `Deleted constituency "${id}".` });
      await loadMaster();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-xs font-semibold text-red-700">
        Location &amp; Constituency Mapping is strictly restricted to Super Admin.
      </div>
    );
  }

  const constSelectedDist = master.districts.find((d) => d.districtId === constForm.districtName);
  const constSelectedMandal = constSelectedDist?.mandals?.find(
    (m) => m.mandalId === constForm.mandalName
  );

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <MapIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#1E293B]">
                Andhra Pradesh Location &amp; Constituency Mapping (Super Admin)
              </h1>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Manage live Districts, Mandals, Villages/Panchayats (<code>geography_metadata</code>) and Assembly/Parliamentary Constituency boundaries (<code>geography-constituency-map</code>).
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={loadMaster}
            disabled={loading}
          >
            Refresh Master
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            onClick={() => setTab('geography')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              tab === 'geography'
                ? 'bg-[#166534] text-white'
                : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
            }`}
          >
            <MapPin className="h-4 w-4" />
            <span>Districts, Mandals &amp; Villages ({master.districts.length} Districts)</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('constituencies')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              tab === 'constituencies'
                ? 'bg-[#166534] text-white'
                : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
            }`}
          >
            <Landmark className="h-4 w-4" />
            <span>
              Assembly &amp; Parliamentary Constituencies (
              {master.constituencies.assembly.length + master.constituencies.parliamentary.length})
            </span>
          </button>
        </div>
      </section>

      {alert && (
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

      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <Loading label="Loading Firebase geography & constituency mappings..." />
        </div>
      ) : tab === 'geography' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Explorer Columns: Districts | Mandals | Villages */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-8">
            {/* Column 1: Districts */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                1. Districts ({master.districts.length})
              </p>
              <div className="max-h-96 space-y-1.5 overflow-y-auto">
                {master.districts.map((d) => (
                  <div
                    key={d.districtId}
                    className={`flex items-center justify-between rounded-xl border p-2.5 text-xs ${
                      activeDistrict?.districtId === d.districtId
                        ? 'border-[#166534] bg-emerald-50 font-bold text-[#166534]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDistrictId(d.districtId)}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div>{d.districtNameEn}</div>
                      {d.districtNameTe && (
                        <div className="text-[10px] opacity-80">{d.districtNameTe}</div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteGeo({
                          level: 'district',
                          districtId: d.districtId,
                          label: d.districtNameEn,
                        })
                      }
                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      title="Delete District"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Column 2: Mandals */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B4EA2]">
                2. Mandals ({activeDistrict?.mandals?.length || 0})
              </p>
              <div className="max-h-96 space-y-1.5 overflow-y-auto">
                {(activeDistrict?.mandals || []).map((m) => (
                  <div
                    key={m.mandalId}
                    className={`flex items-center justify-between rounded-xl border p-2.5 text-xs ${
                      activeMandal?.mandalId === m.mandalId
                        ? 'border-[#0B4EA2] bg-sky-50 font-bold text-[#0B4EA2]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMandalId(m.mandalId)}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div>{m.mandalNameEn}</div>
                      {m.mandalNameTe && (
                        <div className="text-[10px] opacity-80">{m.mandalNameTe}</div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteGeo({
                          level: 'mandal',
                          districtId: activeDistrict.districtId,
                          mandalId: m.mandalId,
                          label: m.mandalNameEn,
                        })
                      }
                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      title="Delete Mandal"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Column 3: Villages / Panchayats */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                3. Villages ({activeMandal?.villages?.length || 0})
              </p>
              <div className="max-h-96 space-y-1.5 overflow-y-auto">
                {(activeMandal?.villages || []).map((v) => (
                  <div
                    key={v.villageId}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs text-[#1E293B]"
                  >
                    <div>
                      <div className="font-bold">{v.villageNameEn}</div>
                      {v.villageNameTe && (
                        <div className="text-[10px] text-[#64748B]">{v.villageNameTe}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteGeo({
                          level: 'village',
                          districtId: activeDistrict.districtId,
                          mandalId: activeMandal.mandalId,
                          villageId: v.villageId,
                          label: v.villageNameEn,
                        })
                      }
                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      title="Delete Village"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Add New Location Form */}
          <form
            onSubmit={handleSaveGeography}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 lg:col-span-4 h-fit"
          >
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
              <Building2 className="h-4 w-4 text-[#166534]" />
              <span>Add / Update Geography Node</span>
            </h2>

            <div>
              <label className="block text-xs font-bold text-[#334155]">Level</label>
              <select
                value={geoForm.level}
                onChange={(e) => setGeoForm((f) => ({ ...f, level: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-semibold"
              >
                <option value="village">Village / Gram Panchayat</option>
                <option value="mandal">Mandal</option>
                <option value="district">District</option>
              </select>
            </div>

            {geoForm.level !== 'district' && (
              <p className="rounded-xl bg-[#F8FAFC] p-2.5 text-[11px] text-[#475569] border border-[#E2E8F0]">
                Parent District: <strong>{activeDistrict?.districtNameEn || 'Select one'}</strong>
                {geoForm.level === 'village' && (
                  <>
                    <br />
                    Parent Mandal: <strong>{activeMandal?.mandalNameEn || 'Select one'}</strong>
                  </>
                )}
              </p>
            )}

            <div>
              <label className="block text-xs font-bold text-[#334155]">Name (English) *</label>
              <input
                type="text"
                required
                value={geoForm.nameEn}
                onChange={(e) => setGeoForm((f) => ({ ...f, nameEn: e.target.value }))}
                placeholder={`Enter ${geoForm.level} name in English`}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155]">Name (తెలుగు)</label>
              <input
                type="text"
                value={geoForm.nameTe}
                onChange={(e) => setGeoForm((f) => ({ ...f, nameTe: e.target.value }))}
                placeholder="తెలుగు పేరు"
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
              />
            </div>

            <Button type="submit" variant="primary" size="sm" leftIcon={Plus} disabled={saving}>
              {saving ? 'Saving...' : `Save ${geoForm.level}`}
            </Button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Existing Constituencies List */}
          <div className="space-y-4 lg:col-span-7">
            {['assembly', 'parliamentary'].map((cType) => {
              const list = master.constituencies[cType] || [];
              return (
                <div
                  key={cType}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3"
                >
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#166534]">
                    {cType === 'assembly'
                      ? `Assembly Constituencies (${list.length})`
                      : `Parliamentary Constituencies (${list.length})`}
                  </h3>
                  {list.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No mappings added yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {list.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#1E293B]">
                              #{c.number} {c.nameEn} {c.nameTe ? `(${c.nameTe})` : ''}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setConstForm({
                                    id: c.id,
                                    type: c.type,
                                    number: String(c.number || ''),
                                    nameEn: c.nameEn,
                                    nameTe: c.nameTe || '',
                                    districtName: master.districts[0]?.districtId || '',
                                    mandalName: '',
                                    villageName: '',
                                    associatedDistricts: c.associatedDistricts || [],
                                    associatedMandals: c.associatedMandals || [],
                                    associatedVillages: c.associatedVillages || [],
                                  })
                                }
                                className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#0B4EA2] cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteConst(c.type, c.id)}
                                className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="text-[11px] text-[#475569]">
                            <strong>Districts:</strong>{' '}
                            {c.associatedDistricts.join(', ') || 'None'} &bull;{' '}
                            <strong>Mandals:</strong>{' '}
                            {c.associatedMandals.map((m) => m.mandalName).join(', ') || 'None'}
                          </p>
                          {c.associatedVillages.length > 0 && (
                            <p className="text-[11px] text-[#64748B]">
                              <strong>Villages:</strong>{' '}
                              {c.associatedVillages.map((v) => v.villageName).join(', ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Create / Edit Constituency Mapping Form */}
          <form
            onSubmit={handleSaveConstituency}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 lg:col-span-5 h-fit text-xs"
          >
            <h3 className="text-sm font-extrabold text-[#1E293B]">
              {constForm.id ? `Edit ${constForm.id}` : 'Map Assembly / Parliamentary Constituency'}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-[#334155]">Type</label>
                <select
                  value={constForm.type}
                  onChange={(e) => setConstForm((p) => ({ ...p, type: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                >
                  <option value="assembly">Assembly</option>
                  <option value="parliamentary">Parliamentary</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-[#334155]">Constituency Number *</label>
                <input
                  type="number"
                  required
                  value={constForm.number}
                  onChange={(e) => setConstForm((p) => ({ ...p, number: e.target.value }))}
                  placeholder="e.g. 66"
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#334155]">Name (English) *</label>
                <input
                  type="text"
                  required
                  value={constForm.nameEn}
                  onChange={(e) => setConstForm((p) => ({ ...p, nameEn: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#334155]">Name (తెలుగు)</label>
                <input
                  type="text"
                  value={constForm.nameTe}
                  onChange={(e) => setConstForm((p) => ({ ...p, nameTe: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2"
                />
              </div>
            </div>

            {/* Attach Mandals / Villages */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
              <p className="font-bold text-[#166534]">Attach District / Mandal / Village</p>
              <select
                value={constForm.districtName}
                onChange={(e) =>
                  setConstForm((p) => ({
                    ...p,
                    districtName: e.target.value,
                    mandalName: '',
                    villageName: '',
                  }))
                }
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
              >
                <option value="">-- Select District --</option>
                {master.districts.map((d) => (
                  <option key={d.districtId} value={d.districtId}>
                    {d.districtNameEn}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <select
                  value={constForm.mandalName}
                  onChange={(e) =>
                    setConstForm((p) => ({ ...p, mandalName: e.target.value, villageName: '' }))
                  }
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
                >
                  <option value="">-- Select Mandal --</option>
                  {(constSelectedDist?.mandals || []).map((m) => (
                    <option key={m.mandalId} value={m.mandalId}>
                      {m.mandalNameEn}
                    </option>
                  ))}
                </select>
                <Button type="button" size="sm" variant="secondary" onClick={addMandalToConst}>
                  + Mandal
                </Button>
              </div>

              <div className="flex gap-2">
                <select
                  value={constForm.villageName}
                  onChange={(e) => setConstForm((p) => ({ ...p, villageName: e.target.value }))}
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
                >
                  <option value="">-- Select Village --</option>
                  {(constSelectedMandal?.villages || []).map((v) => (
                    <option key={v.villageId} value={v.villageId}>
                      {v.villageNameEn}
                    </option>
                  ))}
                </select>
                <Button type="button" size="sm" variant="secondary" onClick={addVillageToConst}>
                  + Village
                </Button>
              </div>

              <div className="space-y-1 pt-1 text-[11px]">
                <p>
                  <strong>Mandals Mapped:</strong>{' '}
                  {constForm.associatedMandals.map((m) => m.mandalName).join(', ') || 'None'}
                </p>
                <p>
                  <strong>Villages Mapped:</strong>{' '}
                  {constForm.associatedVillages.map((v) => v.villageName).join(', ') || 'None'}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? 'Saving...' : 'Save Constituency Mapping'}
              </Button>
              {constForm.id && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setConstForm({
                      id: '',
                      type: 'assembly',
                      number: '',
                      nameEn: '',
                      nameTe: '',
                      districtName: '',
                      mandalName: '',
                      villageName: '',
                      associatedDistricts: [],
                      associatedMandals: [],
                      associatedVillages: [],
                    })
                  }
                >
                  Reset
                </Button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
