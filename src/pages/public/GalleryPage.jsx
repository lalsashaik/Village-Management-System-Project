import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { getPanchayatHomepagePackage } from '../../services/panchayatPortalService';
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';

export function GalleryPage() {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const navigate = useNavigate();
  const { t } = useAutoTranslate();

  const portalBaseUrl = outlet.portalBaseUrl || '';
  const data = outlet.data || null;
  const districtId = outlet.district?.districtId || params.districtId || '';
  const mandalId = outlet.mandal?.mandalId || params.mandalId || '';
  const panchayatId = outlet.panchayat?.panchayatId || params.panchayatId || '';

  const [fallbackImages, setFallbackImages] = useState([]);
  const [loading, setLoading] = useState(!data);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIndex, setActiveIndex] = useState(null);

  const loadStandalone = useCallback(async () => {
    if (data || !districtId || !mandalId || !panchayatId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const pkg = await getPanchayatHomepagePackage(districtId, mandalId, panchayatId);
      setFallbackImages(Array.isArray(pkg?.villageGallery) ? pkg.villageGallery : []);
    } catch {
      setFallbackImages([]);
    } finally {
      setLoading(false);
    }
  }, [data, districtId, mandalId, panchayatId]);

  useEffect(() => {
    loadStandalone();
  }, [loadStandalone]);

  const allImages = useMemo(() => {
    const raw = Array.isArray(data?.villageGallery) ? data.villageGallery : fallbackImages;
    return [...raw].sort((a, b) => {
      const timeA = Date.parse(a.createdAt || a.publishedAt || 0) || 0;
      const timeB = Date.parse(b.createdAt || b.publishedAt || 0) || 0;
      if (timeB !== timeA) return timeB - timeA;
      return (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999);
    });
  }, [data?.villageGallery, fallbackImages]);

  const categories = useMemo(() => {
    const set = new Set(['All']);
    allImages.forEach((img) => {
      if (img?.category) set.add(img.category);
    });
    return Array.from(set);
  }, [allImages]);

  const filteredImages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allImages.filter((img) => {
      if (selectedCategory !== 'All' && img.category !== selectedCategory) return false;
      if (!q) return true;
      return [img.title, img.description, img.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allImages, selectedCategory, searchTerm]);

  const activePhoto = activeIndex !== null ? filteredImages[activeIndex] : null;
  const panchayatTitle = t(
    data?.profile?.name || outlet.panchayat?.panchayatName,
    data?.profile?.nameTe || outlet.panchayat?.panchayatNameTe
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-5 lg:px-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white/95 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
            {panchayatTitle ? `${panchayatTitle} ` : ''}
            {t('Photo Gallery')}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {t('Complete collection of approved village and community photographs.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={ArrowLeft}
            onClick={() => navigate(portalBaseUrl || '/public')}
          >
            {t('Back to Home')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={() => (outlet.reload ? outlet.reload() : loadStandalone())}
          >
            {t('Refresh')}
          </Button>
        </div>
      </div>

      {/* Search & Category Filters */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('Search gallery photos...')}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-10 pr-4 text-sm text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
            />
          </div>

          <p className="text-xs font-semibold text-[#64748B]">
            {t('Showing')} <span className="font-bold text-[#166534]">{filteredImages.length}</span>{' '}
            {t('of')} {allImages.length}
          </p>
        </div>

        {categories.length > 1 && (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'border-[#166534] bg-[#166534] text-white shadow-xs'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#166534]/40 hover:text-[#166534]'
                  }`}
                >
                  {t(cat)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Photos Grid */}
      {loading ? (
        <Loading label={t('Loading Village Gallery...')} />
      ) : filteredImages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/95 p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#166534]">
            <ImageIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-base font-bold text-[#1E293B]">
            {t('No Published Photos Yet')}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
            {t('Approved Village Gallery photographs published by employees will appear here.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredImages.map((img, idx) => (
            <article
              key={img.imageId || idx}
              onClick={() => setActiveIndex(idx)}
              className="group relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-2xl border border-[#E2E8F0] bg-emerald-50 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#166534]/40 hover:shadow-lg"
            >
              <img
                src={resolvePublicMediaUrl(img.imageUrl, img.driveFileId)}
                alt={t(img.title, img.titleTe)}
                loading="lazy"
                onError={(e) => {
                  const thumb = getDriveFallbackThumbnailUrl(img.imageUrl, img.driveFileId);
                  if (thumb && !e.currentTarget.dataset.thumbTried) {
                    e.currentTarget.dataset.thumbTried = '1';
                    e.currentTarget.src = thumb;
                  }
                }}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#14532D] opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              </span>

              {img.title && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3.5 pb-3 pt-9">
                  <h3 className="truncate text-sm font-bold text-white drop-shadow-xs">
                    {t(img.title, img.titleTe)}
                  </h3>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Modal with Prev / Next */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
          onClick={() => setActiveIndex(null)}
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close photo"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          {filteredImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev - 1 + filteredImages.length) % filteredImages.length);
                }}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/20 p-2.5 text-white hover:bg-white/30 cursor-pointer sm:left-6"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev + 1) % filteredImages.length);
                }}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/20 p-2.5 text-white hover:bg-white/30 cursor-pointer sm:right-6"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </>
          )}

          <div
            className="max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={resolvePublicMediaUrl(activePhoto.imageUrl, activePhoto.driveFileId)}
              alt={t(activePhoto.title, activePhoto.titleTe)}
              onError={(e) => {
                const thumb = getDriveFallbackThumbnailUrl(activePhoto.imageUrl, activePhoto.driveFileId);
                if (thumb && !e.currentTarget.dataset.thumbTried) {
                  e.currentTarget.dataset.thumbTried = '1';
                  e.currentTarget.src = thumb;
                }
              }}
              className="max-h-[75vh] w-auto max-w-full object-contain bg-slate-900"
            />
            <div className="px-4 py-3 text-center">
              <p className="text-sm font-bold text-[#1E293B]">
                {t(activePhoto.title, activePhoto.titleTe)}
              </p>
              {activePhoto.description && (
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {t(activePhoto.description, activePhoto.descriptionTe)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GalleryPage;
