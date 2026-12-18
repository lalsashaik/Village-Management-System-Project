import { MapPin } from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { LocationSelector } from '../../components/location/LocationSelector';
import { appConfig } from '../../config/appConfig';

export function ExplorePage() {
  return (
    <>
      {/* Animated Gateway Header Banner */}
      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-gradient-to-br from-emerald-50/90 via-[#F8FAFC] to-amber-50/50 py-10 sm:py-16 vms-bg-grid">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-[#166534]/10 blur-3xl vms-animate-orb"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-[#F59E0B]/15 blur-3xl vms-animate-orb vms-delay-300"
        />

        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="relative mx-auto flex h-20 w-20 items-center justify-center vms-animate-fade-up">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-[#166534]/15 vms-animate-halo"
            />
            <img
              src={apLogo}
              alt="Andhra Pradesh Logo"
              className="relative h-16 w-16 object-contain sm:h-20 sm:w-20"
            />
          </div>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#14532D] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white vms-animate-fade-up vms-delay-75">
            <MapPin className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
            <span>{appConfig.region.stateName} &bull; Citizen Portal</span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#1E293B] sm:text-4xl vms-animate-fade-up vms-delay-150">
            Select Your Village
          </h1>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm leading-relaxed text-[#64748B] sm:text-base vms-animate-fade-up vms-delay-225">
            Choose your District, Mandal, and Panchayat across Andhra Pradesh to launch your live
            village citizen portal.
          </p>
        </div>
      </section>

      {/* Firebase-Backed District -> Mandal -> Panchayat Selector */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 vms-animate-scale-in vms-delay-150">
          <LocationSelector showSummaryCard />
        </div>
      </section>
    </>
  );
}

export default ExplorePage;
