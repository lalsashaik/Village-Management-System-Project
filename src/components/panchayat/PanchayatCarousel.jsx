import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pause,
  Play,
} from 'lucide-react';
import fallbackVillageHero from '../../assets/images/village-hero.svg';
import { SectionTitle } from '../common/SectionTitle';
import { Reveal } from '../common/Reveal';

export function PanchayatCarousel({
  images = [],
  panchayatName,
  isLoading = false,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState({});
  const touchStartXRef = useRef(null);

  // Reset index when Panchayat changes
  useEffect(() => {
    setActiveIndex(0);
    setFailedImageIds({});
  }, [panchayatName, images.length]);

  useEffect(() => {
    if (!isAutoPlay || isHovered || images.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % images.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isAutoPlay, isHovered, images.length]);

  const goPrev = () => {
    if (images.length === 0) return;
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const goNext = () => {
    if (images.length === 0) return;
    setActiveIndex((prev) => (prev + 1) % images.length);
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
    const diff = touchStartXRef.current - endX;
    touchStartXRef.current = null;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
  };

  const currentSlide = images[activeIndex] || null;

  return (
    <section
      id="panchayat-gallery"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-white/55 py-12 backdrop-blur-xs sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <SectionTitle
            align="left"
            eyebrow="Photo Gallery"
            title={`${panchayatName || 'Panchayat'} Photo Highlights`}
            description="Approved community photographs published for this Gram Panchayat."
          />

          {images.length > 1 && (
            <button
              type="button"
              onClick={() => setIsAutoPlay((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#166534]/30 hover:text-[#166534] cursor-pointer"
            >
              {isAutoPlay ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                  <span>Pause Slideshow</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                  <span>Play Slideshow</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="mt-8 aspect-[16/9] max-h-[460px] w-full animate-pulse rounded-2xl bg-slate-200" />
        ) : images.length === 0 ? (
          /* Friendly Empty State (no fake Panchayat photos) */
          <div className="mt-8 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#166534]">
              <ImageIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#1E293B]">
              No Published Photos Yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
              Approved photographs for {panchayatName || 'this Panchayat'} have not been
              published yet. Photos added and approved by administrators will appear here.
            </p>
          </div>
        ) : (
          /* Active Responsive Carousel */
          <Reveal variant="scale">
          <div
            className="relative mt-8 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-slate-900 shadow-xl"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            role="region"
            aria-roledescription="carousel"
            aria-label={`${panchayatName} photo gallery`}
          >
            <div className="relative aspect-[16/9] max-h-[480px] w-full overflow-hidden">
              <img
                src={
                  failedImageIds[currentSlide.imageId]
                    ? fallbackVillageHero
                    : currentSlide.imageUrl
                }
                alt={currentSlide.title || `${panchayatName} photo`}
                loading="lazy"
                onError={() =>
                  setFailedImageIds((prev) => ({
                    ...prev,
                    [currentSlide.imageId]: true,
                  }))
                }
                className="h-full w-full object-cover transition-opacity duration-300"
              />

              {/* Caption Gradient Overlay */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-5 text-white sm:p-7">
                <div className="flex flex-wrap items-center gap-2">
                  {currentSlide.category && (
                    <span className="rounded-full bg-[#F59E0B] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#14532D]">
                      {currentSlide.category}
                    </span>
                  )}
                  <span className="text-xs font-medium text-emerald-100">
                    {activeIndex + 1} / {images.length}
                  </span>
                </div>
                {currentSlide.title && (
                  <h3 className="mt-2 text-lg font-bold text-white sm:text-xl">
                    {currentSlide.title}
                  </h3>
                )}
                {currentSlide.description && (
                  <p className="mt-1 max-w-2xl text-xs text-slate-200 sm:text-sm">
                    {currentSlide.description}
                  </p>
                )}
              </div>
            </div>

            {/* Prev / Next Controls */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous slide"
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1E293B] shadow-md transition-colors hover:bg-white cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next slide"
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1E293B] shadow-md transition-colors hover:bg-white cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            )}

            {/* Dot Indicators */}
            {images.length > 1 && (
              <div className="flex items-center justify-center gap-2 bg-slate-950/80 py-2.5">
                {images.map((img, idx) => (
                  <button
                    key={img.imageId}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`View slide ${idx + 1}: ${img.title || 'Photo'}`}
                    aria-current={idx === activeIndex}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeIndex
                        ? 'w-6 bg-[#F59E0B]'
                        : 'w-2 bg-white/40 hover:bg-white/70'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

export default PanchayatCarousel;
