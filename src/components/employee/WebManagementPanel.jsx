import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Images,
  Landmark,
  Megaphone,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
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
  deleteVillageGalleryImage,
  deleteWebCarouselSlide,
  deleteWebContactApi,
  deleteWebFacilityApi,
  deleteWebScrollingRibbon,
  fetchWebManagementState,
  saveWebContactApi,
  saveWebFacilityApi,
  saveWebHomepageOverviewApi,
  saveWebPageSectionApi,
  saveWebScrollingRibbon,
  saveWebSiteAppearanceApi,
  uploadVillageGalleryImage,
  uploadWebCarouselSlide,
} from '../../services/portalApiService';
import { FESTIVAL_THEME_LIST } from '../../config/festivalThemes';
import { Button } from '../common/Button';
import { AboutPanchayatEditor } from './AboutPanchayatEditor';
import { ThemePreviewCardVisual } from './ThemePreviewCardVisual';

const ABOUT_PANCHAYAT_ROLES = new Set([
  'super_admin',
  'verifier',
  'computer_operator',
  'digital_assistant',
]);

const SCOPE_RANK = { state: 4, district: 3, mandal: 2, village: 1 };

const SCOPE_OPTIONS = [
  { key: 'state', label: 'Statewide (All AP Village Portals)', minRank: 4 },
  { key: 'district', label: 'District Level (All Villages in District)', minRank: 3 },
  { key: 'mandal', label: 'Mandal Level (All Villages in Mandal)', minRank: 2 },
  { key: 'village', label: 'Village / Gram Panchayat Level', minRank: 1 },
];

const PAGE_SECTIONS = [
  { key: 'about', label: 'About Panchayat Page' },
  { key: 'services', label: 'Citizen Services Page' },
  { key: 'schemes', label: 'Government Schemes Page' },
  { key: 'grievances', label: 'Grievances Page' },
  { key: 'announcements', label: 'Announcements Page' },
  { key: 'news_events', label: 'News & Events Page' },
  { key: 'contact', label: 'Contact Page' },
];

export function WebManagementPanel({
  employee,
  initialSection = 'homepage_config',
  directAppearanceOnly = false,
}) {
  const roleDef = employee?.roleDef;
  const isSuperAdmin = employee?.role === 'super_admin';
  const canEditAboutPanchayat = ABOUT_PANCHAYAT_ROLES.has(employee?.role);
  const userRank = SCOPE_RANK[roleDef?.scopeLevel || 'village'] || 1;
  const allowedScopes = useMemo(
    () => SCOPE_OPTIONS.filter((s) => userRank >= s.minRank),
    [userRank]
  );

  const [scopeLevel, setScopeLevel] = useState(() => {
    if (initialSection === 'about_panchayat') return 'village';
    if (initialSection === 'site_appearance') return 'state';
    const def = roleDef?.scopeLevel || 'village';
    return SCOPE_OPTIONS.some((s) => s.key === def) ? def : 'village';
  });

  const [districtId, setDistrictId] = useState(employee?.districtId || '');
  const [mandalId, setMandalId] = useState(employee?.mandalId || '');
  const [villageId, setVillageId] = useState(employee?.villageId || employee?.panchayatId || '');

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  const [activeTab, setActiveTab] = useState(initialSection || 'homepage_config');
  const [homepageSubTab, setHomepageSubTab] = useState('carousel'); // 'carousel' | 'ticker_overview' | 'pages'
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(null);

  const [wmState, setWmState] = useState({
    carousel: [],
    villageGallery: [],
    scrollingMessages: [],
    overview: {},
    pages: {},
    siteAppearance: { themeKey: 'classic' },
    facilities: [],
    contacts: [],
    hierarchy: {},
  });

  const [appearanceForm, setAppearanceForm] = useState({
    themeKey: 'classic',
    customGreetingEn: '',
    customGreetingTe: '',
  });
  const [appliedThemeKey, setAppliedThemeKey] = useState('classic');
  const [confirmThemeModal, setConfirmThemeModal] = useState(null);
  const [themeSearchInput, setThemeSearchInput] = useState('');
  const [themeSearchQuery, setThemeSearchQuery] = useState('');

  // Carousel Add Form
  const [slideTitle, setSlideTitle] = useState('');
  const [slideTitleTe, setSlideTitleTe] = useState('');
  const [slideOrder, setSlideOrder] = useState('10');
  const [slideUrl, setSlideUrl] = useState('');
  const [slideFile, setSlideFile] = useState(null);
  const [slidePreview, setSlidePreview] = useState(null);
  const [selectedGalleryId, setSelectedGalleryId] = useState('');
  const fileInputRef = useRef(null);

  // Dedicated Village Gallery Add Form (separate from Carousel)
  const [galTitle, setGalTitle] = useState('');
  const [galCategory, setGalCategory] = useState('Village Life');
  const [galDesc, setGalDesc] = useState('');
  const [galUrl, setGalUrl] = useState('');
  const [galFile, setGalFile] = useState(null);
  const [galPreview, setGalPreview] = useState(null);
  const galFileInputRef = useRef(null);

  // Scrolling Ribbon Form
  const [tickerInput, setTickerInput] = useState('');
  const [tickerInputTe, setTickerInputTe] = useState('');
  const [tickerPriority, setTickerPriority] = useState('normal');

  // Homepage Overview Form
  const [overviewForm, setOverviewForm] = useState({
    welcomeTitle: '',
    welcomeTitleTe: '',
    description: '',
    descriptionTe: '',
    panchayatType: 'Gram Panchayat',
    secretariatCode: '',
    postalCode: '',
    officeAddress: '',
    operationHours: '',
    helpdeskPhone: '',
    supportEmail: '',
    mapEmbedUrl: '',
  });

  // Page-wise Form
  const [selectedPageKey, setSelectedPageKey] = useState('about');
  const [pageForm, setPageForm] = useState({
    title: '',
    titleTe: '',
    subtitle: '',
    content: '',
    highlights: '',
    helpline: '',
    email: '',
    officeHours: '',
  });

  // Facilities & Contacts Form (Village Scope)
  const [facForm, setFacForm] = useState({ name: '', category: 'Infrastructure', description: '', address: '' });
  const [cntForm, setCntForm] = useState({ name: '', designation: '', phone: '', email: '', address: '', hours: '' });

  const lockDistrict = Boolean(roleDef?.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(
    ['mandal', 'village'].includes(roleDef?.scopeLevel) && employee?.mandalId
  );
  const lockVillage = Boolean(
    roleDef?.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

  useEffect(() => {
    if (['carousel', 'ticker_overview', 'pages'].includes(initialSection)) {
      setActiveTab('homepage_config');
      setHomepageSubTab(initialSection);
    } else if (initialSection === 'about_panchayat') {
      setScopeLevel('village');
      setActiveTab('about_panchayat');
    } else if (initialSection === 'site_appearance' && isSuperAdmin) {
      setScopeLevel('state');
      setActiveTab('site_appearance');
    } else {
      setActiveTab(initialSection || 'homepage_config');
    }
  }, [initialSection, isSuperAdmin]);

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

  const currentScopeParams = useMemo(
    () => ({
      scopeLevel,
      districtId: scopeLevel === 'state' ? '' : districtId,
      mandalId: ['mandal', 'village'].includes(scopeLevel) ? mandalId : '',
      villageId: scopeLevel === 'village' ? villageId : '',
    }),
    [scopeLevel, districtId, mandalId, villageId]
  );

  const loadWebManagement = useCallback(async () => {
    if (!scopeReady) return;
    setLoading(true);
    setAlert(null);
    try {
      const data = await fetchWebManagementState(currentScopeParams);
      setWmState(data);
      setOverviewForm({
        welcomeTitle: data.overview?.welcomeTitle || '',
        welcomeTitleTe: data.overview?.welcomeTitleTe || '',
        description: data.overview?.description || '',
        descriptionTe: data.overview?.descriptionTe || '',
        panchayatType: data.overview?.panchayatType || 'Gram Panchayat',
        secretariatCode: data.overview?.secretariatCode || '',
        postalCode: data.overview?.postalCode || '',
        officeAddress: data.overview?.officeAddress || '',
        operationHours: data.overview?.operationHours || '',
        helpdeskPhone: data.overview?.helpdeskPhone || '',
        supportEmail: data.overview?.supportEmail || '',
        mapEmbedUrl: data.overview?.mapEmbedUrl || '',
      });
      setAppearanceForm({
        themeKey: data.siteAppearance?.themeKey || 'classic',
        customGreetingEn: '',
        customGreetingTe: '',
      });
      setAppliedThemeKey(data.siteAppearance?.themeKey || 'classic');
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Unable to load Web Management data.' });
    } finally {
      setLoading(false);
    }
  }, [scopeReady, currentScopeParams]);

  useEffect(() => {
    loadWebManagement();
  }, [loadWebManagement]);

  useEffect(() => {
    const existing = wmState.pages?.[selectedPageKey] || {};
    setPageForm({
      title: existing.title || '',
      titleTe: existing.titleTe || '',
      subtitle: existing.subtitle || '',
      content: existing.content || '',
      highlights: existing.highlights || '',
      helpline: existing.helpline || '',
      email: existing.email || '',
      officeHours: existing.officeHours || '',
    });
  }, [selectedPageKey, wmState.pages]);

  const handleAddSlide = async (e) => {
    e.preventDefault();
    if (!slideFile && !slideUrl.trim() && !selectedGalleryId) {
      setAlert({
        type: 'error',
        text: 'Choose a Village Gallery photo, upload an image file, or provide an image URL.',
      });
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      const fd = new FormData();
      fd.append('scopeLevel', currentScopeParams.scopeLevel);
      if (currentScopeParams.districtId) fd.append('districtId', currentScopeParams.districtId);
      if (currentScopeParams.mandalId) fd.append('mandalId', currentScopeParams.mandalId);
      if (currentScopeParams.villageId) fd.append('villageId', currentScopeParams.villageId);
      fd.append('title', slideTitle);
      if (slideTitleTe) fd.append('titleTe', slideTitleTe);
      fd.append('displayOrder', slideOrder || '10');
      if (slideFile) {
        fd.append('image', slideFile);
      } else if (selectedGalleryId) {
        fd.append('existingGalleryImageId', selectedGalleryId);
      } else {
        fd.append('imageUrl', slideUrl.trim());
      }

      await uploadWebCarouselSlide({ formData: fd });
      setSlideTitle('');
      setSlideTitleTe('');
      setSlideUrl('');
      setSlideFile(null);
      setSlidePreview(null);
      setSelectedGalleryId('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setAlert({ type: 'success', text: 'Carousel image published live to matching Public Portal(s).' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSlide = async (slideId) => {
    if (!window.confirm('Remove this carousel image from the Public Portal?')) return;
    setBusy(true);
    setAlert(null);
    try {
      await deleteWebCarouselSlide(slideId, currentScopeParams);
      setAlert({ type: 'success', text: 'Carousel image removed.' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleAddGalleryPhoto = async (e) => {
    e.preventDefault();
    if (!galFile && !galUrl.trim()) {
      setAlert({ type: 'error', text: 'Select an image file or provide an image URL for Village Gallery.' });
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      const fd = new FormData();
      fd.append('scopeLevel', 'village');
      if (districtId) fd.append('districtId', districtId);
      if (mandalId) fd.append('mandalId', mandalId);
      if (villageId) fd.append('villageId', villageId);
      fd.append('title', galTitle);
      if (galCategory) fd.append('category', galCategory);
      if (galDesc) fd.append('description', galDesc);
      if (galFile) fd.append('image', galFile);
      else fd.append('imageUrl', galUrl.trim());

      await uploadVillageGalleryImage({ formData: fd });
      setGalTitle('');
      setGalDesc('');
      setGalUrl('');
      setGalFile(null);
      setGalPreview(null);
      if (galFileInputRef.current) galFileInputRef.current.value = '';
      setAlert({
        type: 'success',
        text: 'Village Gallery photo uploaded! It will appear in both Village Photo Gallery and the Homepage Image Carousel.',
      });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGalleryPhoto = async (imageId) => {
    if (!window.confirm('Remove this photo from Village Photo Gallery?')) return;
    setBusy(true);
    setAlert(null);
    try {
      await deleteVillageGalleryImage(imageId, currentScopeParams);
      setAlert({ type: 'success', text: 'Village Gallery photo removed.' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleAddTicker = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAlert(null);
    try {
      await saveWebScrollingRibbon({
        ...currentScopeParams,
        message: tickerInput,
        messageTe: tickerInputTe,
        priority: tickerPriority,
        active: true,
      });
      setTickerInput('');
      setTickerInputTe('');
      setAlert({ type: 'success', text: 'Horizontal scrolling ribbon updated live.' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTicker = async (messageId) => {
    setBusy(true);
    setAlert(null);
    try {
      await deleteWebScrollingRibbon(messageId, currentScopeParams);
      setAlert({ type: 'success', text: 'Scrolling message removed.' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOverview = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAlert(null);
    try {
      await saveWebHomepageOverviewApi({
        ...currentScopeParams,
        ...overviewForm,
      });
      setAlert({ type: 'success', text: 'Homepage Overview & Welcome details updated live.' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSavePage = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAlert(null);
    try {
      await saveWebPageSectionApi(selectedPageKey, {
        ...currentScopeParams,
        ...pageForm,
      });
      setAlert({ type: 'success', text: `Updated "${selectedPageKey}" page content successfully.` });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmApplyTheme = async () => {
    if (!confirmThemeModal) return;
    const targetTheme = confirmThemeModal;
    setBusy(true);
    setAlert(null);
    try {
      await saveWebSiteAppearanceApi({
        scopeLevel: 'state',
        themeKey: targetTheme.key,
        customGreetingEn: '',
        customGreetingTe: '',
      });
      setAppliedThemeKey(targetTheme.key);
      setAppearanceForm((prev) => ({
        ...prev,
        themeKey: targetTheme.key,
        customGreetingEn: '',
        customGreetingTe: '',
      }));
      setConfirmThemeModal(null);
      setAlert({
        type: 'success',
        text: `Site Appearance applied statewide: "${targetTheme.label}"! Public Portal home, headers, and animated graphics updated live.`,
      });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const filteredThemeList = useMemo(() => {
    const q = String(themeSearchQuery || themeSearchInput || '').trim().toLowerCase();
    if (!q) return FESTIVAL_THEME_LIST;
    return FESTIVAL_THEME_LIST.filter((item) =>
      `${item.label} ${item.teluguLabel} ${item.badge} ${item.mottoEn || ''} ${item.mottoTe || ''} ${item.key}`
        .toLowerCase()
        .includes(q)
    );
  }, [themeSearchQuery, themeSearchInput]);

  const handleAddFacility = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAlert(null);
    try {
      await saveWebFacilityApi({ ...currentScopeParams, ...facForm });
      setFacForm({ name: '', category: 'Infrastructure', description: '', address: '' });
      setAlert({ type: 'success', text: 'Facility added to Gram Panchayat portal.' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAlert(null);
    try {
      await saveWebContactApi({ ...currentScopeParams, ...cntForm });
      setCntForm({ name: '', designation: '', phone: '', email: '', address: '', hours: '' });
      setAlert({ type: 'success', text: 'Public Contact added to Gram Panchayat portal.' });
      await loadWebManagement();
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Scope & Target Jurisdiction Picker (Shown only for non-village content editing; Site Appearance applies statewide) */}
      {!directAppearanceOnly && roleDef?.scopeLevel !== 'village' && (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
              <Globe className="h-5 w-5 text-[#166534]" />
              <span>Website Content Scope (Cascades Automatically to Matching Village Portals)</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {scopeLevel === 'state'
                ? 'Statewide content appears across EVERY Gram Panchayat portal in Andhra Pradesh.'
                : scopeLevel === 'district'
                  ? 'District content appears across all Villages inside the selected District.'
                  : scopeLevel === 'mandal'
                    ? 'Mandal content appears across all Villages inside the selected Mandal.'
                    : 'Village content appears specifically on this Gram Panchayat portal.'}
            </p>
          </div>
          <Button size="sm" variant="secondary" leftIcon={RefreshCw} onClick={loadWebManagement} disabled={!scopeReady || loading}>
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div>
            <label className="block font-bold text-[#334155]">Portal Level</label>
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
              <label className="block text-[#334155] font-bold">Mandal *</label>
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
              <label className="block font-bold text-[#334155]">Village / Gram Panchayat *</label>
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
      )}

      {/* Section Tabs: Homepage Configuration | About Panchayat | Village Gallery | Facilities & Contacts (hidden when opened directly as Site Appearance) */}
      {!directAppearanceOnly && (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-2.5 shadow-2xs">
          {[
            { key: 'homepage_config', label: 'Homepage Configuration', icon: Globe },
            ...(canEditAboutPanchayat
              ? [{ key: 'about_panchayat', label: 'About Panchayat', icon: Landmark }]
              : []),
            ...(scopeLevel === 'village'
              ? [
                  { key: 'village_gallery', label: 'Village Gallery', icon: Images },
                  { key: 'facilities_contacts', label: 'Facilities & Contacts', icon: Phone },
                ]
              : []),
          ].map((tab) => {
            const IconComp = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  if (tab.key === 'about_panchayat' && scopeLevel !== 'village') {
                    setScopeLevel('village');
                  }
                  setActiveTab(tab.key);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active ? 'bg-[#166534] text-white' : 'bg-[#F8FAFC] text-[#475569] hover:bg-emerald-50 hover:text-[#166534]'
                }`}
              >
                <IconComp className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Sub-Tabs Inside Homepage Configuration (Image Carousel, Scrolling Ribbon & Overview, Page-Wise Content) */}
      {activeTab === 'homepage_config' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#14532D]">
            Homepage Configuration:
          </span>
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'carousel', label: 'Image Carousel', icon: Images },
              { key: 'ticker_overview', label: 'Scrolling Ribbon & Overview', icon: Megaphone },
              { key: 'pages', label: 'Page-Wise Content', icon: FileText },
            ].map((sub) => {
              const IconComp = sub.icon;
              const isSubActive = homepageSubTab === sub.key;
              return (
                <button
                  key={sub.key}
                  type="button"
                  onClick={() => setHomepageSubTab(sub.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    isSubActive
                      ? 'bg-[#166534] text-white shadow-2xs'
                      : 'border border-emerald-200 bg-white text-[#14532D] hover:bg-emerald-100/60'
                  }`}
                >
                  <IconComp className="h-3.5 w-3.5" />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {alert && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            alert.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {alert.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{alert.text}</span>
        </div>
      )}

      {!scopeReady ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-xs text-[#64748B]">
          Select the target District, Mandal, or Village above to manage Homepage &amp; Page-Wise content.
        </div>
      ) : (
        <>
          {/* ================= HOMEPAGE CONFIG -> 1. IMAGE CAROUSEL ================= */}
          {activeTab === 'homepage_config' && homepageSubTab === 'carousel' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAddSlide}
                className="lg:col-span-5 space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs text-xs"
              >
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                  <Upload className="h-4 w-4 text-[#166534]" />
                  <span>Add Carousel Image ({scopeLevel.toUpperCase()})</span>
                </h3>
                <div>
                  <label className="block font-bold text-[#334155]">Slide Title *</label>
                  <input
                    type="text"
                    required
                    value={slideTitle}
                    onChange={(e) => setSlideTitle(e.target.value)}
                    placeholder="e.g., Gram Sabha Celebration / Road Inauguration"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#334155]">Telugu Title (Optional)</label>
                    <input
                      type="text"
                      value={slideTitleTe}
                      onChange={(e) => setSlideTitleTe(e.target.value)}
                      placeholder="తెలుగు శీర్షిక"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Display Order</label>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={slideOrder}
                      onChange={(e) => setSlideOrder(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                {scopeLevel === 'village' && wmState.villageGallery?.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#14532D]">
                        Use Existing Village Gallery Photo (No Re-upload)
                      </span>
                      {selectedGalleryId && (
                        <button
                          type="button"
                          onClick={() => setSelectedGalleryId('')}
                          className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                        >
                          Clear Selection
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto pr-1">
                      {wmState.villageGallery.map((gal) => {
                        const isPicked = selectedGalleryId === gal.imageId;
                        return (
                          <button
                            key={gal.imageId}
                            type="button"
                            onClick={() => {
                              setSelectedGalleryId(isPicked ? '' : gal.imageId);
                              setSlideFile(null);
                              setSlidePreview(null);
                              setSlideUrl('');
                              if (fileInputRef.current) fileInputRef.current.value = '';
                              if (!isPicked && !slideTitle.trim() && gal.title) {
                                setSlideTitle(gal.title);
                              }
                            }}
                            className={`overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
                              isPicked
                                ? 'border-[#166534] ring-2 ring-[#166534]'
                                : 'border-[#CBD5E1] bg-white hover:border-[#166534]/50'
                            }`}
                          >
                            <img
                              src={gal.imageUrl}
                              alt={gal.title || 'Gallery'}
                              className="h-14 w-full object-cover"
                            />
                            <p className="truncate px-1.5 py-1 text-[10px] font-semibold text-[#1E293B]">
                              {gal.title || 'Village Photo'}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div>
                  <label className="block font-bold text-[#334155]">
                    {selectedGalleryId ? 'OR Upload New Image File (Disabled while Gallery photo selected)' : 'Upload Image File (Stored in Drive)'}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    disabled={Boolean(selectedGalleryId)}
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setSlideFile(f);
                      setSlidePreview(f ? URL.createObjectURL(f) : null);
                      if (f) setSelectedGalleryId('');
                    }}
                    className="mt-1 block w-full rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs disabled:opacity-50"
                  />
                </div>
                {slidePreview && (
                  <img src={slidePreview} alt="Preview" className="h-36 w-full rounded-xl object-cover border border-[#E2E8F0]" />
                )}
                <div>
                  <label className="block font-bold text-[#334155]">OR Image URL</label>
                  <input
                    type="url"
                    disabled={Boolean(slideFile || selectedGalleryId)}
                    value={slideUrl}
                    onChange={(e) => setSlideUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" leftIcon={Plus} disabled={busy}>
                  {busy ? 'Publishing...' : 'Add Carousel Image'}
                </Button>
              </form>

              <div className="lg:col-span-7 space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                <h3 className="text-sm font-extrabold text-[#1E293B]">
                  Active Carousel Images ({wmState.carousel?.length || 0})
                </h3>
                {loading ? (
                  <p className="text-xs text-[#64748B]">Loading carousel images...</p>
                ) : wmState.carousel?.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-xs text-[#64748B]">
                    No carousel images configured yet at this level. Upload an image on the left.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {wmState.carousel.map((slide) => (
                      <div key={slide.slideId} className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                        <img src={slide.imageUrl} alt={slide.title} className="h-40 w-full object-cover" />
                        <div className="flex items-center justify-between gap-2 p-3 text-xs">
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#1E293B]">{slide.title}</p>
                            <p className="text-[10px] font-semibold uppercase text-[#166534]">
                              {slide.scopeLevel || scopeLevel} &bull; Order #{slide.displayOrder || 10}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteSlide(slide.slideId)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= HOMEPAGE CONFIG -> 2. SCROLLING RIBBON & OVERVIEW ================= */}
          {activeTab === 'homepage_config' && homepageSubTab === 'ticker_overview' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs text-xs">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                  <Megaphone className="h-4 w-4 text-[#166534]" />
                  <span>Horizontal Scrolling Ribbon ({scopeLevel.toUpperCase()})</span>
                </h3>
                <form onSubmit={handleAddTicker} className="space-y-3">
                  <div>
                    <label className="block font-bold text-[#334155]">Scrolling Message (English) *</label>
                    <textarea
                      rows={2}
                      required
                      value={tickerInput}
                      onChange={(e) => setTickerInput(e.target.value)}
                      placeholder="Enter notice to scroll across matching portals..."
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={tickerInputTe}
                      onChange={(e) => setTickerInputTe(e.target.value)}
                      placeholder="Telugu text (optional)"
                      className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                    <select
                      value={tickerPriority}
                      onChange={(e) => setTickerPriority(e.target.value)}
                      className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    >
                      <option value="normal">Normal Priority</option>
                      <option value="high">High / Urgent</option>
                    </select>
                  </div>
                  <Button type="submit" variant="primary" className="w-full" leftIcon={Plus} disabled={busy}>
                    Publish Scrolling Message
                  </Button>
                </form>

                <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                  <p className="font-bold uppercase tracking-wider text-[#64748B]">
                    Active Messages ({wmState.scrollingMessages?.length || 0})
                  </p>
                  {(wmState.scrollingMessages || []).map((msg) => (
                    <div
                      key={msg.messageId}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                    >
                      <p className="text-xs font-medium text-[#1E293B]">{msg.message}</p>
                      <button
                        type="button"
                        onClick={() => handleDeleteTicker(msg.messageId)}
                        disabled={busy}
                        className="shrink-0 rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                        title="Remove scrolling message"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleSaveOverview}
                className="lg:col-span-7 space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs text-xs"
              >
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                  <Landmark className="h-4 w-4 text-[#166534]" />
                  <span>Homepage Welcome Message &amp; Overview Details</span>
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-bold text-[#334155]">Welcome Title (English)</label>
                    <input
                      type="text"
                      value={overviewForm.welcomeTitle}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, welcomeTitle: e.target.value }))}
                      placeholder="Welcome to Gram Panchayat"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Welcome Title (Telugu)</label>
                    <input
                      type="text"
                      value={overviewForm.welcomeTitleTe}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, welcomeTitleTe: e.target.value }))}
                      placeholder="స్వాగతం శీర్షిక"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Secretariat Code</label>
                    <input
                      type="text"
                      value={overviewForm.secretariatCode}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, secretariatCode: e.target.value }))}
                      placeholder="e.g., 10590060"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Postal / PIN Code</label>
                    <input
                      type="text"
                      value={overviewForm.postalCode}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, postalCode: e.target.value }))}
                      placeholder="e.g., 534316"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Office Type</label>
                    <input
                      type="text"
                      value={overviewForm.panchayatType}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, panchayatType: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Operation Hours</label>
                    <input
                      type="text"
                      value={overviewForm.operationHours}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, operationHours: e.target.value }))}
                      placeholder="Mon - Sat, 9:00 AM - 5:00 PM"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#334155]">Welcome Description</label>
                    <textarea
                      rows={2}
                      value={overviewForm.description}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, description: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#334155]">Office Address</label>
                    <textarea
                      rows={2}
                      value={overviewForm.officeAddress}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, officeAddress: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Helpdesk Phone</label>
                    <input
                      type="text"
                      value={overviewForm.helpdeskPhone}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, helpdeskPhone: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#334155]">Official Support Email</label>
                    <input
                      type="email"
                      value={overviewForm.supportEmail}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, supportEmail: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#334155]">Google Maps Embed URL</label>
                    <input
                      type="url"
                      value={overviewForm.mapEmbedUrl}
                      onChange={(e) => setOverviewForm((f) => ({ ...f, mapEmbedUrl: e.target.value }))}
                      placeholder="https://www.google.com/maps/embed?..."
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" variant="primary" leftIcon={Save} disabled={busy}>
                    Save Homepage Overview
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* ================= HOMEPAGE CONFIG -> 3. PAGE-WISE CONTENT ================= */}
          {activeTab === 'homepage_config' && homepageSubTab === 'pages' && (
            <form
              onSubmit={handleSavePage}
              className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div>
                  <h3 className="text-base font-extrabold text-[#1E293B]">
                    Page-Wise Content &amp; Notices ({scopeLevel.toUpperCase()})
                  </h3>
                  <p className="text-[#64748B]">
                    Customize headings, banners, instructions, and helpdesk details per public portal page.
                  </p>
                </div>
                <select
                  value={selectedPageKey}
                  onChange={(e) => setSelectedPageKey(e.target.value)}
                  className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm font-bold text-[#14532D]"
                >
                  {PAGE_SECTIONS.map((ps) => (
                    <option key={ps.key} value={ps.key}>
                      {ps.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-[#334155]">Page Title Override</label>
                  <input
                    type="text"
                    value={pageForm.title}
                    onChange={(e) => setPageForm((f) => ({ ...f, title: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Page Title (Telugu)</label>
                  <input
                    type="text"
                    value={pageForm.titleTe}
                    onChange={(e) => setPageForm((f) => ({ ...f, titleTe: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#334155]">Subtitle / Intro Banner</label>
                  <input
                    type="text"
                    value={pageForm.subtitle}
                    onChange={(e) => setPageForm((f) => ({ ...f, subtitle: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#334155]">Main Page Content / Guidelines</label>
                  <textarea
                    rows={4}
                    value={pageForm.content}
                    onChange={(e) => setPageForm((f) => ({ ...f, content: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#334155]">Key Highlights / Notes</label>
                  <textarea
                    rows={2}
                    value={pageForm.highlights}
                    onChange={(e) => setPageForm((f) => ({ ...f, highlights: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Helpline / Desk Phone</label>
                  <input
                    type="text"
                    value={pageForm.helpline}
                    onChange={(e) => setPageForm((f) => ({ ...f, helpline: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Contact Email</label>
                  <input
                    type="email"
                    value={pageForm.email}
                    onChange={(e) => setPageForm((f) => ({ ...f, email: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" leftIcon={Save} disabled={busy}>
                  Save Page Settings
                </Button>
              </div>
            </form>
          )}

          {/* ================= TAB 2: VILLAGE GALLERY (SEPARATE FROM CAROUSEL) ================= */}
          {activeTab === 'village_gallery' && scopeLevel === 'village' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAddGalleryPhoto}
                className="lg:col-span-5 space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs text-xs"
              >
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                    <Images className="h-4 w-4 text-[#166534]" />
                    <span>Add Village Photo Gallery Image</span>
                  </h3>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Photos uploaded here appear in the <strong>Village Photo Gallery</strong> AND automatically inside the <strong>Homepage Image Carousel</strong> (Carousel-only slides never enter Village Gallery).
                  </p>
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Photo Title *</label>
                  <input
                    type="text"
                    required
                    value={galTitle}
                    onChange={(e) => setGalTitle(e.target.value)}
                    placeholder="e.g., Village Tank Bund / Primary School Garden"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Category</label>
                  <input
                    type="text"
                    value={galCategory}
                    onChange={(e) => setGalCategory(e.target.value)}
                    placeholder="Village Life / Heritage / Development"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Caption / Description (Optional)</label>
                  <textarea
                    rows={2}
                    value={galDesc}
                    onChange={(e) => setGalDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#334155]">Upload Image File (Stored in Drive)</label>
                  <input
                    ref={galFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setGalFile(f);
                      setGalPreview(f ? URL.createObjectURL(f) : null);
                    }}
                    className="mt-1 block w-full rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                </div>
                {galPreview && (
                  <img src={galPreview} alt="Preview" className="h-36 w-full rounded-xl object-cover border border-[#E2E8F0]" />
                )}
                <div>
                  <label className="block font-bold text-[#334155]">OR Image URL</label>
                  <input
                    type="url"
                    disabled={Boolean(galFile)}
                    value={galUrl}
                    onChange={(e) => setGalUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" leftIcon={Plus} disabled={busy}>
                  {busy ? 'Uploading...' : 'Add to Village Gallery'}
                </Button>
              </form>

              <div className="lg:col-span-7 space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                <h3 className="text-sm font-extrabold text-[#1E293B]">
                  Published Village Gallery Photos ({wmState.villageGallery?.length || 0})
                </h3>
                {loading ? (
                  <p className="text-xs text-[#64748B]">Loading gallery photos...</p>
                ) : wmState.villageGallery?.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-xs text-[#64748B]">
                    No Village Gallery photos uploaded yet. Upload local village photos on the left.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {wmState.villageGallery.map((img) => (
                      <div key={img.imageId} className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                        <img src={img.imageUrl} alt={img.title} className="h-40 w-full object-cover" />
                        <div className="flex items-center justify-between gap-2 p-3 text-xs">
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#1E293B]">{img.title}</p>
                            <p className="text-[10px] font-semibold uppercase text-[#166534]">
                              {img.category || 'Village Gallery'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryPhoto(img.imageId)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 3: VILLAGE FACILITIES & CONTACTS ================= */}
          {activeTab === 'facilities_contacts' && scopeLevel === 'village' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs text-xs">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                  <Building2 className="h-4 w-4 text-[#166534]" />
                  <span>Village Facilities ({wmState.facilities?.length || 0})</span>
                </h3>
                <form onSubmit={handleAddFacility} className="space-y-2.5">
                  <input
                    type="text"
                    required
                    value={facForm.name}
                    onChange={(e) => setFacForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Facility Name (e.g., ZP High School, Over Head Tank)"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={facForm.category}
                    onChange={(e) => setFacForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="Category (Education, Water Resources, Banks & ATMs, Transportation, Health, Infrastructure)"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={facForm.description}
                    onChange={(e) => setFacForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Description / Details"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                  <Button type="submit" variant="primary" size="sm" leftIcon={Plus} disabled={busy}>
                    Add Facility
                  </Button>
                </form>
                <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                  {(wmState.facilities || []).map((fac) => (
                    <div key={fac.facilityId} className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div>
                        <p className="font-bold text-[#1E293B]">{fac.name}</p>
                        <p className="text-[11px] text-[#64748B]">{fac.category}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteWebFacilityApi(fac.facilityId, currentScopeParams);
                          loadWebManagement();
                        }}
                        className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs text-xs">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                  <Phone className="h-4 w-4 text-[#166534]" />
                  <span>Public Contact Cards ({wmState.contacts?.length || 0})</span>
                </h3>
                <form onSubmit={handleAddContact} className="space-y-2.5">
                  <input
                    type="text"
                    required
                    value={cntForm.name}
                    onChange={(e) => setCntForm((c) => ({ ...c, name: e.target.value }))}
                    placeholder="Office / Officer Name"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={cntForm.designation}
                      onChange={(e) => setCntForm((c) => ({ ...c, designation: e.target.value }))}
                      placeholder="Designation / Desk"
                      className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={cntForm.phone}
                      onChange={(e) => setCntForm((c) => ({ ...c, phone: e.target.value }))}
                      placeholder="Phone Number"
                      className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <input
                    type="email"
                    value={cntForm.email}
                    onChange={(e) => setCntForm((c) => ({ ...c, email: e.target.value }))}
                    placeholder="Email (optional)"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                  <Button type="submit" variant="primary" size="sm" leftIcon={Plus} disabled={busy}>
                    Add Public Contact
                  </Button>
                </form>
                <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                  {(wmState.contacts || []).map((cnt) => (
                    <div key={cnt.contactId} className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div>
                        <p className="font-bold text-[#1E293B]">{cnt.name}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {cnt.designation} {cnt.phone ? `• ${cnt.phone}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteWebContactApi(cnt.contactId, currentScopeParams);
                          loadWebManagement();
                        }}
                        className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: SITE APPEARANCE & FESTIVAL THEMES (Statewide Default — Super Admin Only) */}
          {activeTab === 'site_appearance' && isSuperAdmin && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                    <Sparkles className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
                    <span>Site Appearance &amp; Andhra Pradesh Festival Themes (Statewide)</span>
                  </h3>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Select any theme card below to display its Apply Theme button right on the card and confirm. Changes reflect immediately across Gateway, Headers, and all Village Portals.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-[#166534]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Active:{' '}
                    {FESTIVAL_THEME_LIST.find((x) => x.key === appliedThemeKey)?.label || appliedThemeKey}
                  </span>
                </span>
              </div>

              {/* Search Bar + Dedicated Search Button */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="text"
                    value={themeSearchInput}
                    onChange={(e) => {
                      setThemeSearchInput(e.target.value);
                      setThemeSearchQuery(e.target.value);
                    }}
                    placeholder="Search themes by festival name, Telugu title, or motto (e.g. Sankranti, Ramzan, Deepavali)..."
                    className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-9 text-xs text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
                  />
                  {themeSearchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setThemeSearchInput('');
                        setThemeSearchQuery('');
                      }}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-[#64748B] hover:bg-slate-200 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={Search}
                  onClick={() => setThemeSearchQuery(themeSearchInput)}
                >
                  Search Themes ({filteredThemeList.length})
                </Button>
              </div>

              {filteredThemeList.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-xs text-[#64748B]">
                  No themes matched "{themeSearchInput}". Click clear to view all {FESTIVAL_THEME_LIST.length} themes.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredThemeList.map((themeItem) => {
                    const selected = appearanceForm.themeKey === themeItem.key;
                    const isLiveActive = appliedThemeKey === themeItem.key;
                    return (
                      <article
                        key={themeItem.key}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          setAppearanceForm((prev) => ({ ...prev, themeKey: themeItem.key }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setAppearanceForm((prev) => ({ ...prev, themeKey: themeItem.key }));
                          }
                        }}
                        className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-[#166534] bg-emerald-50/70 ring-2 ring-[#166534]/25 shadow-md'
                            : isLiveActive
                              ? 'border-emerald-300 bg-white shadow-sm'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#166534]/45 hover:bg-white hover:shadow-sm'
                        }`}
                      >
                        {/* Live Updated Visual Scene Preview Card */}
                        <div className="relative">
                          <ThemePreviewCardVisual themeItem={themeItem} />
                          {isLiveActive && (
                            <span className="absolute right-2.5 top-3 inline-flex items-center gap-1 rounded-full bg-[#166534] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                              <CheckCircle2 className="h-3 w-3" /> Currently Active
                            </span>
                          )}
                        </div>

                        {/* Title, Telugu Label, Motto & Inline Apply Button When Clicked */}
                        <div className="flex flex-1 flex-col justify-between space-y-2 p-3.5">
                          <div className="space-y-1">
                            <h4 className="text-sm font-extrabold text-[#1E293B]">
                              {themeItem.label}
                            </h4>
                            <p className="font-telugu text-xs font-bold text-[#166534]">
                              {themeItem.teluguLabel}
                            </p>
                            <p className="text-[11px] font-semibold text-[#475569]">{themeItem.badge}</p>
                            {themeItem.mottoTe && (
                              <p className="font-telugu line-clamp-2 text-[10.5px] leading-snug text-[#64748B]">
                                {themeItem.mottoTe}
                              </p>
                            )}
                          </div>

                          {selected && (
                            <div className="border-t border-emerald-200/80 pt-2.5">
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                leftIcon={CheckCircle2}
                                disabled={busy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmThemeModal(themeItem);
                                }}
                                className="w-full"
                              >
                                {isLiveActive ? 'Re-Apply Active Theme' : 'Apply Theme'}
                              </Button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Confirmation Modal when clicking Apply Theme (portaled to document.body so viewport centered at any scroll offset) */}
              {confirmThemeModal &&
                createPortal(
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="confirm-theme-title"
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
                    onClick={() => !busy && setConfirmThemeModal(null)}
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl vms-animate-scale-in"
                    >
                      <ThemePreviewCardVisual themeItem={confirmThemeModal} />
                      <div className="space-y-3 p-5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#166534]">
                              Confirm Statewide Theme Change
                            </span>
                            <h4 id="confirm-theme-title" className="mt-0.5 text-lg font-extrabold text-[#1E293B]">
                              Apply &ldquo;{confirmThemeModal.label}&rdquo;?
                            </h4>
                            <p className="font-telugu text-xs font-bold text-[#166534]">
                              {confirmThemeModal.teluguLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmThemeModal(null)}
                            className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <p className="text-xs leading-relaxed text-[#475569]">
                          This theme will immediately update the Public Gateway, Headers, Navigation Bars, and Animated Graphics across all village portals in Andhra Pradesh.
                        </p>

                        <div className="flex justify-end gap-2.5 pt-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => setConfirmThemeModal(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            leftIcon={CheckCircle2}
                            disabled={busy}
                            onClick={handleConfirmApplyTheme}
                          >
                            {busy ? 'Applying...' : 'Confirm & Apply'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>,
                  document.body
                )}
            </div>
          )}

          {/* TAB 4: EDITABLE ABOUT PANCHAYAT PROFILE (Super Admin, Verifier, Computer Operator, Digital Assistant) */}
          {activeTab === 'about_panchayat' && canEditAboutPanchayat && (
            <AboutPanchayatEditor
              districtId={districtId}
              mandalId={mandalId}
              villageId={villageId}
              villageName={
                villages.find((v) => v.panchayatId === villageId)?.panchayatName || villageId
              }
            />
          )}
        </>
      )}
    </div>
  );
}

export default WebManagementPanel;
