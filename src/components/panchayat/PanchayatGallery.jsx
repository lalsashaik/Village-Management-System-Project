import { useState } from 'react';
import { Image as ImageIcon, Maximize2, X } from 'lucide-react';
import { SectionTitle } from '../common/SectionTitle';
import { Reveal } from '../common/Reveal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

/**
 * Dedicated Village Photo Gallery Section (#panchayat-gallery):
 * Displays ONLY Village Gallery photos (never Homepage Image Carousel slides).
 */
export function PanchayatGallery({ images = [], panchayatName }) {
  const { t } = useAutoTranslate();
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  return (
    <section
      id="panchayat-gallery"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-white/55 py-6 backdrop-blur-xs sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <SectionTitle
          align="left"
          eyebrow={t('Gallery')}
          title={`${panchayatName || ''} ${t('Photo Highlights')}`.trim()}
          description={t(
            'Approved local village photographs published for this Gram Panchayat.'
          )}
        />

        {images.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#166534]">
              <ImageIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#1E293B]">
              {t('No Published Photos Yet')}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
              {t(
                'Village gallery photographs added through Employee Portal → Web Management → Village Gallery will appear here.'
              )}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {images.map((img, idx) => (
              <Reveal key={img.imageId || idx} delay={(idx % 4) * 60} variant="scale">
                <article
                  onClick={() => setSelectedPhoto(img)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#166534]/40 hover:shadow-lg"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-emerald-50">
                    <img
                      src={img.imageUrl}
                      alt={t(img.title, img.titleTe)}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-[#14532D] opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                      <Maximize2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="p-3.5">
                    {img.category && (
                      <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                        {t(img.category)}
                      </span>
                    )}
                    <h3 className="mt-1.5 truncate text-sm font-bold text-[#1E293B]">
                      {t(img.title, img.titleTe)}
                    </h3>
                    {img.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#64748B]">
                        {t(img.description, img.descriptionTe)}
                      </p>
                    )}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {selectedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setSelectedPhoto(null)}
            aria-label="Close photo"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={selectedPhoto.imageUrl}
              alt={t(selectedPhoto.title, selectedPhoto.titleTe)}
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
        </div>
      )}
    </section>
  );
}

export default PanchayatGallery;
