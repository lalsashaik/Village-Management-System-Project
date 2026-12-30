import { useState } from 'react';
import { ChevronLeft, ChevronRight, Images } from 'lucide-react';
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';

/**
 * Adaptive Photo Viewer for Schools, Libraries & Education Facilities:
 * - 0 photos -> renders null
 * - 1 photo  -> clean static image (no carousel controls)
 * - 2+ photos -> interactive image carousel with prev/next arrows, dots & counter
 */
export function FacilityPhotoCarousel({
  photos = [],
  title = 'Facility',
  heightClass = 'h-48',
  onOpenModal,
}) {
  const [index, setIndex] = useState(0);

  if (!Array.isArray(photos) || photos.length === 0) {
    return null;
  }

  const safeIndex = index >= photos.length ? 0 : index;
  const active = photos[safeIndex];
  const isMultiple = photos.length > 1;

  const goPrev = (e) => {
    e.stopPropagation();
    setIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const goNext = (e) => {
    e.stopPropagation();
    setIndex((prev) => (prev + 1) % photos.length);
  };

  return (
    <div
      className={`group relative w-full overflow-hidden bg-slate-100 ${heightClass} ${
        onOpenModal ? 'cursor-pointer' : ''
      }`}
      onClick={() => onOpenModal?.(safeIndex)}
    >
      <img
        src={resolvePublicMediaUrl(active.imageUrl, active.driveFileId)}
        alt={active.caption || `${title} photo ${safeIndex + 1}`}
        onError={(e) => {
          const thumb = getDriveFallbackThumbnailUrl(active.imageUrl, active.driveFileId);
          if (thumb && !e.currentTarget.dataset.thumbTried) {
            e.currentTarget.dataset.thumbTried = '1';
            e.currentTarget.src = thumb;
          }
        }}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />

      {isMultiple && (
        <>
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/70 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
            <Images className="h-3 w-3" aria-hidden="true" />
            <span>
              {safeIndex + 1} / {photos.length}
            </span>
          </span>

          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous photo"
            className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1E293B] shadow-md transition-colors hover:bg-[#166534] hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next photo"
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1E293B] shadow-md transition-colors hover:bg-[#166534] hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-slate-900/50 px-2.5 py-1 backdrop-blur-xs">
            {photos.map((p, i) => (
              <button
                key={p.photoId || i}
                type="button"
                aria-label={`View photo ${i + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex(i);
                }}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === safeIndex ? 'w-4 bg-[#F59E0B]' : 'w-1.5 bg-white/70 hover:bg-white'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default FacilityPhotoCarousel;
