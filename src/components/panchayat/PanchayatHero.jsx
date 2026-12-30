import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Compass,
  Hash,
  Landmark,
  MailCheck,
  MapPin,
  Megaphone,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apLogo from '../../assets/images/aplogo.png';
import fallbackVillageHero from '../../assets/images/village-hero.svg';
import { Button } from '../common/Button';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { scrollToSection } from '../../utils/scrollUtils';
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';

/**
 * Full-width Desktop Panchayat Showcase:
 * - Left: Bright, crisp auto-adjusting Image Carousel (automatically fits or covers
 *   from each image's natural aspect ratio vs container size — zero manual user toggles, zero dark dimming)
 * - Right: AP Logo + Welcome Message + Village Overview (District, Mandal, Village, Secretariat Code, Postal Code)
 * - Directly Below: Full-width Horizontal Scrolling Message Bar
 */
export function PanchayatHero({
  district,
  mandal,
  panchayat,
  profile,
  gallery = [],
  notifications = [],
  portalBaseUrl,
}) {
  const navigate = useNavigate();
  const { t, isTelugu } = useAutoTranslate();

  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [naturalDims, setNaturalDims] = useState({});
  const [containerSize, setContainerSize] = useState({ width: 820, height: 430 });
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [failedIds, setFailedIds] = useState({});
  const stageRef = useRef(null);
  const touchStartXRef = useRef(null);

  const slides = useMemo(() => {
    const valid = (Array.isArray(gallery) ? gallery : []).filter((item) => item?.imageUrl);
    if (valid.length > 0) return valid;
    if (profile?.coverImage) {
      return [
        {
          imageId: 'profile-cover',
          imageUrl: profile.coverImage,
          title: profile.welcomeTitle || `${panchayat?.panchayatName || 'Gram Panchayat'} Highlight`,
          category: 'Village Profile',
        },
      ];
    }
    return [
      {
        imageId: 'fallback-village',
        imageUrl: fallbackVillageHero,
        title: `${panchayat?.panchayatName || 'Mana Ooru'} — Andhra Pradesh`,
        category: 'Mana Ooru',
      },
    ];
  }, [gallery, profile?.coverImage, profile?.welcomeTitle, panchayat?.panchayatName]);

  useEffect(() => {
    setActiveIndex(0);
    setFailedIds({});
  }, [panchayat?.panchayatId, slides.length]);

  useEffect(() => {
    const onResize = () => {
      setIsDesktopViewport(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (isHovered || slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isHovered, slides.length]);

  const currentSlide = slides[activeIndex] || slides[0];
  const currentKey = currentSlide?.imageId || `slide-${activeIndex}`;
  const failStage = failedIds[currentKey] || 0;
  const primarySlideSrc = resolvePublicMediaUrl(currentSlide?.imageUrl, currentSlide?.driveFileId);
  const thumbFallbackSrc = getDriveFallbackThumbnailUrl(
    currentSlide?.imageUrl,
    currentSlide?.driveFileId
  );
  const currentSrc =
    failStage === 2
      ? fallbackVillageHero
      : failStage === 1 && thumbFallbackSrc
      ? thumbFallbackSrc
      : primarySlideSrc || fallbackVillageHero;

  const slideScope = String(currentSlide?.scopeLevel || '').toLowerCase();
  const slideCatLower = String(currentSlide?.category || '').toLowerCase();
  const isStateOrDistrictSlide =
    slideScope === 'state' ||
    slideScope === 'higher_admin' ||
    slideScope === 'district' ||
    slideCatLower === 'state' ||
    slideCatLower === 'district';
  const scopeTagText =
    slideScope === 'state' || slideScope === 'higher_admin' || slideCatLower === 'state'
      ? t('State')
      : t('District');

  // Automatic self-evaluation: compare image natural aspect ratio against live stage container ratio.
  // Images reasonably matched to landscape frame fill edge-to-edge (`object-cover`);
  // significantly taller portrait or ultra-panoramic photos automatically compress neatly (`object-contain`)
  // over a soft bright ambient backdrop so the photo stays 100% vivid and unclipped.
  const dim = naturalDims[currentKey];
  const mobileStageHeight = useMemo(() => {
    if (isDesktopViewport || !dim || !dim.width || !dim.height || !containerSize.width) {
      return null;
    }
    const imgRatio = dim.width / dim.height;
    const clampedRatio = Math.max(0.75, Math.min(2.15, imgRatio));
    const ideal = Math.round(containerSize.width / clampedRatio);
    return Math.max(200, Math.min(440, ideal));
  }, [isDesktopViewport, dim, containerSize.width]);

  const isPortraitOrUltraWide = useMemo(() => {
    if (!dim || !dim.width || !dim.height) return false;
    const imgRatio = dim.width / dim.height;
    const activeHeight =
      !isDesktopViewport && mobileStageHeight ? mobileStageHeight : containerSize.height;
    const boxRatio = containerSize.width / Math.max(1, activeHeight);
    const ratioDelta = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
    return ratioDelta > (isDesktopViewport ? 1.55 : 1.35);
  }, [dim, isDesktopViewport, mobileStageHeight, containerSize.width, containerSize.height]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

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

  const panchayatName = t(
    profile?.name || panchayat?.panchayatName,
    profile?.nameTe || panchayat?.panchayatNameTe
  );
  const districtName = t(district?.districtName, district?.districtNameTe);
  const mandalName = t(mandal?.mandalName, mandal?.mandalNameTe);

  const welcomeTitle = profile?.welcomeTitle
    ? t(profile.welcomeTitle, profile.welcomeTitleTe)
    : isTelugu
      ? `${panchayatName} గ్రామ పంచాయతీకి స్వాగతం`
      : `Welcome to ${panchayatName || 'Your Panchayat'}`;

  const welcomeDescription = t(
    profile?.description ||
      'Discover village facilities, community updates, government schemes, and essential citizen services in one place.',
    profile?.descriptionTe
  );

  const tickerItems = useMemo(() => {
    const items = [];
    const seen = new Set();
    const pushItem = (raw, rawTe) => {
      const resolved = t(raw, rawTe);
      if (resolved && !seen.has(resolved)) {
        seen.add(resolved);
        items.push(resolved);
      }
    };

    if (Array.isArray(profile?.tickerMessages)) {
      profile.tickerMessages.forEach((m) => pushItem(m?.message, m?.messageTe));
    }
    if (profile?.tickerMessage) {
      pushItem(profile.tickerMessage, profile.tickerMessageTe);
    }
    if (items.length === 0) {
      items.push(
        isTelugu
          ? `${panchayatName} డిజిటల్ పౌర సేవల పోర్టల్ — తాజా సేవలు మరియు గ్రామ సమాచారం కోసం శోధించండి.`
          : `Welcome to ${panchayatName} Gram Panchayat Portal — Access Village Information, Citizen Services & Schemes.`
      );
    }
    return items;
  }, [profile?.tickerMessages, profile?.tickerMessage, profile?.tickerMessageTe, panchayatName, isTelugu, t]);

  const overviewItems = [
    { label: t('District'), value: districtName || '—', icon: MapPin },
    { label: t('Mandal'), value: mandalName || '—', icon: Compass },
    { label: t('Village'), value: panchayatName || '—', icon: Landmark },
    { label: t('Secretariat Code'), value: profile?.panchayatCode || '—', icon: Hash, mono: true },
    { label: t('Postal Code'), value: profile?.postalCode || '—', icon: MailCheck, mono: true },
    { label: t('Panchayat Type'), value: t(profile?.panchayatType || 'Gram Panchayat'), icon: Sparkles },
  ];

  const renderTickerRibbon = (wrapperClassName = '') => (
    <div
      className={`relative border-y border-emerald-950/20 bg-gradient-to-r from-[#14532D] via-[#166534] to-[#14532D] py-2 text-white ${wrapperClassName}`}
    >
      <div className="mx-auto flex max-w-[1440px] items-center px-3 sm:px-5 lg:px-6">
        <div className="relative flex-1 overflow-hidden">
          <div className="vms-animate-marquee items-center text-xs font-semibold tracking-wide text-emerald-50 sm:text-sm">
            {[0, 1].map((dupIdx) => (
              <div
                key={dupIdx}
                aria-hidden={dupIdx === 1}
                className="flex shrink-0 items-center gap-8 pr-8"
              >
                {tickerItems.map((msg, idx) => (
                  <span key={`${dupIdx}-${idx}`} className="inline-flex items-center gap-2 whitespace-nowrap">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                    <span>{msg}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <section
      id="panchayat-hero"
      className="relative overflow-hidden border-b border-emerald-900/10 bg-transparent"
    >
      {/* Full Desktop-Filled Grid (Zero Unwanted Side Margins) */}
      <div className="relative mx-auto max-w-[1440px] px-3 pb-3 pt-3 sm:px-5 lg:px-6">
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          {/* LEFT (7 cols): Bright, Full-Vivid Self-Adjusting Image Carousel */}
          <div className="lg:col-span-7">
            <div
              ref={stageRef}
              style={mobileStageHeight ? { height: `${mobileStageHeight}px` } : undefined}
              className="group relative h-[240px] w-full overflow-hidden rounded-2xl border border-[#CBD5E1]/80 bg-white shadow-lg transition-[height] duration-500 sm:h-[340px] lg:h-[430px]"
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              role="region"
              aria-roledescription="carousel"
              aria-label={`${panchayatName} photo highlights`}
            >
              {/* Bright soft-blurred ambient edge fill only when portrait/ultra-wide auto-fits */}
              {isPortraitOrUltraWide && (
                <img
                  src={currentSrc}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl brightness-110"
                />
              )}

              {/* Primary Bright Vivid Image — No dark overlay */}
              <img
                key={currentKey}
                src={currentSrc}
                alt={t(currentSlide?.title, currentSlide?.titleTe) || `${panchayatName} view`}
                onLoad={(e) => {
                  const { naturalWidth, naturalHeight } = e.currentTarget;
                  if (naturalWidth && naturalHeight) {
                    setNaturalDims((prev) => ({
                      ...prev,
                      [currentKey]: { width: naturalWidth, height: naturalHeight },
                    }));
                  }
                }}
                onError={() =>
                  setFailedIds((prev) => {
                    const curr = prev[currentKey] || 0;
                    if (curr === 0 && thumbFallbackSrc && thumbFallbackSrc !== primarySlideSrc) {
                      return { ...prev, [currentKey]: 1 };
                    }
                    return { ...prev, [currentKey]: 2 };
                  })
                }
                className={`relative z-10 h-full w-full transition-all duration-700 ${
                  isPortraitOrUltraWide
                    ? 'object-contain'
                    : 'object-cover object-center lg:vms-animate-kenburns'
                }`}
              />

              {/* Subtle Prev/Next Controls (Compact Translucent Light Pills) */}
              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous slide"
                    className="absolute left-2.5 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#14532D] shadow-md backdrop-blur-xs transition-all hover:scale-105 hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next slide"
                    className="absolute right-2.5 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#14532D] shadow-md backdrop-blur-xs transition-all hover:scale-105 hover:bg-white cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}

              {/* District/State tag badge if District/State upload; otherwise clean direct title without white background */}
              <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-20 flex flex-wrap items-end justify-between gap-2">
                {currentSlide?.title ? (
                  isStateOrDistrictSlide ? (
                    <div className="inline-flex max-w-[78%] items-center gap-2">
                      <span className="shrink-0 rounded-full bg-[#F59E0B] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#14532D] shadow-sm">
                        {scopeTagText}
                      </span>
                      <span className="truncate text-sm font-bold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-base">
                        {t(currentSlide.title, currentSlide.titleTe)}
                      </span>
                    </div>
                  ) : (
                    <span className="max-w-[78%] truncate text-sm font-bold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-base">
                      {t(currentSlide.title, currentSlide.titleTe)}
                    </span>
                  )
                ) : (
                  <span />
                )}

                {slides.length > 1 && (
                  <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur-xs">
                    {slides.map((s, idx) => (
                      <button
                        key={s.imageId || idx}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Slide ${idx + 1}`}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === activeIndex ? 'w-5 bg-[#F59E0B]' : 'w-2 bg-white/75 hover:bg-white'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Mobile-Only Scrolling Ribbon Placed Directly Below Image Carousel */}
            {renderTickerRibbon('-mx-3 mt-3 sm:-mx-5 lg:hidden')}
          </div>

          {/* RIGHT (5 cols): AP Logo + Village Welcome Message + Village Overview Grid */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-emerald-900/15 bg-white/95 p-4 shadow-lg backdrop-blur-sm sm:p-5">
              <div>
                <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50/70 p-1">
                    <img
                      src={apLogo}
                      alt="Government of Andhra Pradesh Emblem"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#166534]">
                      {t('Village Overview')}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold leading-tight text-[#14532D] sm:text-xl">
                      {welcomeTitle}
                    </h2>
                  </div>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[#475569] sm:text-[13px]">
                  {welcomeDescription}
                </p>

                <dl className="mt-3 grid grid-cols-2 gap-2">
                  {overviewItems.map((item) => {
                    const IconComp = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 transition-colors hover:border-[#166534]/35 hover:bg-emerald-50/40"
                      >
                        <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          <IconComp className="h-3 w-3 shrink-0 text-[#166534]" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </dt>
                        <dd
                          className={`mt-0.5 truncate text-xs font-extrabold text-[#1E293B] sm:text-sm ${
                            item.mono ? 'font-mono tracking-wide text-[#166534]' : ''
                          }`}
                        >
                          {item.value}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[#E2E8F0] pt-3">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={Compass}
                  onClick={() =>
                    portalBaseUrl
                      ? navigate(`${portalBaseUrl}/services`)
                      : scrollToSection('panchayat-quick-access')
                  }
                >
                  {t('Explore Services')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={Bell}
                  onClick={() => scrollToSection('panchayat-notifications')}
                >
                  {t('Latest Notices')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Scrolling Ribbon Placed Below Carousel & Overview */}
      {renderTickerRibbon('hidden lg:block')}
    </section>
  );
}

export default PanchayatHero;
