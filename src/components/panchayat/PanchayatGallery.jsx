import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Image as ImageIcon, Maximize2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { SectionTitle } from '../common/SectionTitle';
import { Button } from '../common/Button';
import { Reveal } from '../common/Reveal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';

const FALLBACK_GALLERY_URL = '/festivals/classic.webp';

/**
 * Homepage Photo Highlights Section:
 * Displays ONLY the latest 5 Village Gallery items, linking "View All Photos" to the dedicated Gallery Page.
 */
export function PanchayatGallery({ images = [], panchayatName, portalBaseUrl = '' }) {
  const { t } = useAutoTranslate();
  const navigate = useNavigate();
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  const latestFive = useMemo(() => {
    const sorted = [...images].sort((a, b) => {
      const timeA = Date.parse(a.createdAt || a.publishedAt || 0) || 0;
      const timeB = Date.parse(b.createdAt || b.publishedAt || 0) || 0;
      if (timeB !== timeA) return timeB - timeA;
      return (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999);
    });
    return sorted.slice(0, 5);
  }, [images]);

  const galleryRoute = portalBaseUrl ? `${portalBaseUrl}/gallery` : '/public/gallery';

  return (
    <section
      id="panchayat-gallery"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-white/55 py-6 backdrop-blur-xs sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle
            align="left"
            eyebrow={t('Photo Highlights')}
            title={`${panchayatName || ''} ${t('Photo Highlights')}`.trim()}
            description={t(
              'Latest 5 village photographs published for this Gram Panchayat.'
            )}
          />

          <Button
            variant="secondary"
            size="sm"
            rightIcon={ArrowRight}
            onClick={() => navigate(galleryRoute)}
          >
            {t('View All Gallery')}
            {images.length > 0 ? ` (${images.length})` : ''}
          </Button>
        </div>

        {latestFive.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#166534]">
              <ImageIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#1E293B]">
              {t('No Published Photos Yet')}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
              {t(
                'Village gallery photographs added through Homepage Management → Village Gallery will appear here.'
              )}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {latestFive.map((img, idx) => (
              <Reveal key={img.imageId || idx} delay={(idx % 5) * 55} variant="scale">
                <article
                  onClick={() => setSelectedPhoto(img)}
                  className="group relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-2xl border border-[#E2E8F0] bg-emerald-50 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#166534]/40 hover:shadow-lg"
                >
                  <img
                    src={
                      failedImages[img.imageId || idx]
                        ? FALLBACK_GALLERY_URL
                        : resolvePublicMediaUrl(img.imageUrl, img.driveFileId)
                    }
                    alt={t(img.title, img.titleTe)}
                    loading="lazy"
                    onError={(e) => {
                      const thumb = getDriveFallbackThumbnailUrl(img.imageUrl, img.driveFileId);
                      if (thumb && !e.currentTarget.dataset.thumbTried) {
                        e.currentTarget.dataset.thumbTried = '1';
                        e.currentTarget.src = thumb;
                        return;
                      }
                      setFailedImages((prev) => ({ ...prev, [img.imageId || idx]: true }));
                    }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-[#14532D] opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>

                  {img.title && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3 pb-2.5 pt-8">
                      <h3 className="truncate text-xs font-bold text-white drop-shadow-xs sm:text-sm">
                        {t(img.title, img.titleTe)}
                      </h3>
                    </div>
                  )}
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {selectedPhoto &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/90 p-4"
            onClick={() => setSelectedPhoto(null)}
          >
          <button
            type="button"
            onClick={() => setSelectedPhoto(null)}
            aria-label="Close photo"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <div
            className="max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={resolvePublicMediaUrl(selectedPhoto.imageUrl, selectedPhoto.driveFileId)}
              alt={t(selectedPhoto.title, selectedPhoto.titleTe)}
              onError={(e) => {
                const thumb = getDriveFallbackThumbnailUrl(selectedPhoto.imageUrl, selectedPhoto.driveFileId);
                if (thumb && !e.currentTarget.dataset.thumbTried) {
                  e.currentTarget.dataset.thumbTried = '1';
                  e.currentTarget.src = thumb;
                }
              }}
              className="max-h-[75vh] w-auto max-w-full object-contain bg-slate-900"
            />
            <div className="px-4 py-3 text-center">
              <p className="text-sm font-bold text-[#1E293B]">
                {t(selectedPhoto.title, selectedPhoto.titleTe)}
              </p>
              {selectedPhoto.description && (
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {t(selectedPhoto.description, selectedPhoto.descriptionTe)}
                </p>
              )}
            </div>
          </div>
        </div>,
          document.body
        )}
    </section>
  );
}

export default PanchayatGallery;
