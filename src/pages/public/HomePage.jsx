import { useState } from 'react';
import { Compass, HelpCircle, Layers, MapPin, ShieldCheck, X } from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { Button } from '../../components/common/Button';
import { LocationSelector } from '../../components/location/LocationSelector';
import { AndhraVillageBackdrop } from '../../components/gateway/AndhraVillageBackdrop';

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

  return (
    <div className="relative flex min-h-[100dvh] flex-col justify-between text-[#1E293B]">
      {/* Modern Sleek Animated Backdrop */}
      <AndhraVillageBackdrop />

      {/* Top Bar: How to Use + Employee Portal */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-end gap-2.5 px-4 pt-3.5 sm:px-6 lg:px-8">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={HelpCircle}
          onClick={() => setHowToUseOpen(true)}
          className="border-[#166534]/20 bg-white/90 text-[#1E293B] shadow-xs backdrop-blur-xs hover:border-[#166534]/40 hover:text-[#166534]"
        >
          How to Use
        </Button>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={ShieldCheck}
          to="/employee"
          className="border-[#166534]/25 bg-white/90 text-[#14532D] shadow-xs backdrop-blur-xs hover:bg-[#166534] hover:text-white"
        >
          Employee Portal
        </Button>
      </div>

      {/* Centered Fit-to-Viewport Gateway */}
      <main className="relative z-10 flex flex-1 items-center px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-4xl space-y-5 sm:space-y-6">
          {/* Site Identity: మన ఊరు | Government of Andhra Pradesh */}
          <header className="text-center vms-animate-fade-up">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center sm:h-20 sm:w-20">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[#F59E0B]/20 vms-animate-halo"
              />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-white/90 bg-white p-1.5 shadow-lg sm:h-18 sm:w-18">
                <img
                  src={apLogo}
                  alt="Government of Andhra Pradesh Logo"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <h1 className="font-telugu-display mt-3 text-4xl font-normal tracking-wide text-[#14532D] drop-shadow-2xs sm:text-5xl lg:text-[3.5rem]">
              మన ఊరు
            </h1>

            <p className="font-telugu mt-1 text-sm font-bold text-[#D97706] sm:text-base">
              అన్ని సేవలు &bull; ఒకే చోట
            </p>

            <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-[#166534] sm:text-sm">
              Government of Andhra Pradesh
            </p>
          </header>

          {/* Clean District -> Mandal -> Village Selector Card */}
          <section
            aria-label="Village Location Selector"
            className="vms-animate-scale-in vms-delay-150"
          >
            <LocationSelector showSummaryCard={false} variant="gateway" />
          </section>
        </div>
      </main>

      {/* Clean Attribution & Copyright Footer */}
      <footer className="relative z-10 border-t border-emerald-900/10 bg-[#14532D]/95 py-3 text-emerald-50 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-1 px-4 text-center text-xs sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-emerald-100/90">
            &copy; {currentYear}{' '}
            <span className="font-telugu font-bold text-white">మన ఊరు</span> &bull; Government of
            Andhra Pradesh. All rights reserved.
          </p>

          <p className="font-semibold text-[#FCD34D]">
            Developed by LALSA SHAIK
          </p>
        </div>
      </footer>

      {/* How to Use Modal */}
      {howToUseOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-to-use-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs vms-animate-scale-in"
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
        </div>
      )}
    </div>
  );
}

export default HomePage;
