import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Compass, HelpCircle, Layers, MapPin, ShieldCheck, Sparkles, X } from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { Button } from '../../components/common/Button';
import { LocationSelector } from '../../components/location/LocationSelector';
import { AndhraVillageBackdrop } from '../../components/gateway/AndhraVillageBackdrop';
import { LanguageSelector } from '../../components/navigation/LanguageSelector';
import { useSiteAppearance } from '../../hooks/useSiteAppearance';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { FestivalGreetingBanner, FestivalThemeDecor } from '../../components/panchayat/FestivalThemeDecor';
import { PopupOverlayNotice } from '../../components/panchayat/PopupOverlayNotice';

const HOW_TO_USE_STEPS = [
  {
    step: '01',
    icon: MapPin,
    title: 'Select District',
    description:
      'Choose your District in Andhra Pradesh from the first dropdown.',
  },
  {
    step: '02',
    icon: Layers,
    title: 'Select Mandal & Village',
    description:
      'Pick your Mandal and Gram Panchayat / Village from the filtered lists.',
  },
  {
    step: '03',
    icon: Compass,
    title: 'Enter Village Portal',
    description:
      'Click Enter Village Portal to explore village announcements, gallery, services, schemes, and contacts.',
  },
];

export function HomePage() {
  const [howToUseOpen, setHowToUseOpen] = useState(false);
  const currentYear = new Date().getFullYear();
  const { theme, popupBanner } = useSiteAppearance();
  const { t, isTelugu } = useAutoTranslate();

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] flex-col justify-between overflow-hidden text-[#1E293B]">
      {/* Theme-Aware Animated Atmospheric Backdrop */}
      <AndhraVillageBackdrop theme={theme} />

      {/* Festive Top Accent Stripe + Greeting Banner (when a festival theme is active) */}
      <div className="relative z-20 shrink-0">
        <div aria-hidden="true" className={`h-1.5 w-full ${theme.topStripeClass}`} />
        <FestivalGreetingBanner theme={theme} isTelugu={isTelugu} />
      </div>

      {/* Top Bar: Bilingual Switcher + How to Use + Employee Portal */}
      <div className="relative z-20 mx-auto flex w-full max-w-5xl shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <LanguageSelector compact />
          {theme.key !== 'classic' && (
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold shadow-2xs sm:inline-flex ${theme.gatewayBadgeClass}`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTelugu ? theme.teluguLabel : theme.label}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={HelpCircle}
            onClick={() => setHowToUseOpen(true)}
            className="border-[#166534]/20 bg-white/90 text-[#1E293B] shadow-xs backdrop-blur-xs hover:border-[#166534]/40 hover:text-[#166534]"
          >
            {t('How to Use')}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={ShieldCheck}
            to="/portal"
            className="border-[#166534]/25 bg-white/90 text-[#14532D] shadow-xs backdrop-blur-xs hover:bg-[#166534] hover:text-white"
          >
            {t('Employee Portal')}
          </Button>
        </div>
      </div>

      {/* Centered Fit-to-Viewport Gateway (zero scrolling) */}
      <main className="relative z-20 flex min-h-0 flex-1 items-center px-4 py-2 sm:px-6 lg:px-8">
        <div className="relative mx-auto w-full max-w-4xl space-y-3 sm:space-y-4">
          <FestivalThemeDecor theme={theme} variant="gateway" />

          {/* Site Identity: మన ఊరు | Government of Andhra Pradesh */}
          <header className="relative z-10 text-center vms-animate-fade-up">
            <img
              src={apLogo}
              alt="Government of Andhra Pradesh Logo"
              className="mx-auto h-16 w-16 object-contain drop-shadow-[0_8px_22px_rgba(20,83,45,0.18)] transition-transform duration-300 hover:scale-[1.03] sm:h-24 sm:w-24 lg:h-28 lg:w-28"
            />

            <h1
              className={`font-telugu-display mt-1.5 text-3xl font-normal tracking-wide drop-shadow-2xs sm:text-5xl lg:text-[3.25rem] ${theme.titleColorClass}`}
            >
              మన ఊరు
            </h1>

            <p className={`font-telugu mt-0.5 text-xs font-bold sm:text-base ${theme.subtitleColorClass}`}>
              అన్ని సేవలు &bull; ఒకే చోట
            </p>

            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] sm:text-xs">
              Government of Andhra Pradesh
            </p>
          </header>

          {/* Clean District -> Mandal -> Village Selector Card */}
          <section
            aria-label="Village Location Selector"
            className="vms-animate-scale-in vms-delay-150"
          >
            <LocationSelector showSummaryCard={false} variant="gateway" theme={theme} />
          </section>
        </div>
      </main>

      {/* Clean Attribution & Copyright Footer */}
      <footer className={`relative z-0 shrink-0 py-2.5 backdrop-blur-sm transition-colors duration-500 ${theme.gatewayFooterClass}`}>
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-1 px-4 text-center text-[11px] sm:flex-row sm:px-6 sm:text-xs lg:px-8">
          <p className="font-medium opacity-90">
            &copy; {currentYear}{' '}
            <span className="font-telugu font-bold text-white">మన ఊరు</span> &bull; Government of
            Andhra Pradesh. All rights reserved.
          </p>

          <p className="font-semibold text-[#FCD34D]">
            Developed by LALSA SHAIK
          </p>
        </div>
      </footer>

      <PopupOverlayNotice banner={popupBanner} />

      {/* How to Use Modal */}
      {howToUseOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-to-use-modal-title"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 vms-animate-scale-in"
          >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-3.5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
                  Portal Guide
                </span>
                <h2
                  id="how-to-use-modal-title"
                  className="mt-0.5 text-lg font-extrabold text-[#1E293B]"
                >
                  How to Use
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setHowToUseOpen(false)}
                aria-label="Close How to Use guide"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {HOW_TO_USE_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="flex items-start gap-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#166534] text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#1E293B]">
                        <span className="mr-1.5 text-xs font-black text-[#D97706]">
                          {item.step}.
                        </span>
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setHowToUseOpen(false)}>
                Got It
              </Button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}

export default HomePage;
