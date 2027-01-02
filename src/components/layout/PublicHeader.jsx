import { useState } from 'react';
import { Menu, X, Compass, ShieldCheck } from 'lucide-react';
import { Logo } from '../common/Logo';
import { Button } from '../common/Button';
import { MainNavigation } from '../navigation/MainNavigation';
import { LanguageSelector } from '../navigation/LanguageSelector';
import { MobileNavigation } from './MobileNavigation';
import { appConfig } from '../../config/appConfig';
import { useSiteAppearance } from '../../hooks/useSiteAppearance';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { FestivalGreetingBanner, FestivalThemeDecor } from '../panchayat/FestivalThemeDecor';

export function PublicHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme } = useSiteAppearance();
  const { isTelugu } = useAutoTranslate();

  return (
    <header className={`relative sticky top-0 z-40 border-b border-[#E2E8F0] backdrop-blur-md transition-colors duration-500 ${theme.headerBgClass}`}>
      <div aria-hidden="true" className={`h-1.5 w-full ${theme.topStripeClass}`} />
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <FestivalThemeDecor theme={theme} variant="header" />
        {/* Left Section: Single Main Logo (aplogo.png) + Mana Ooru Title */}
        <div className="shrink-0">
          <Logo
            variant="light"
            compactOnMobile
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>

        {/* Center Navigation (Desktop) */}
        <div className="hidden lg:flex">
          <MainNavigation orientation="horizontal" />
        </div>

        {/* Right Controls: Language Selector, Employee Portal & Explore Your Village CTA */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <LanguageSelector />
          <Button
            variant="secondary"
            size="sm"
            to="/portal"
            leftIcon={ShieldCheck}
          >
            Employee Portal
          </Button>
          <Button
            variant="primary"
            size="sm"
            to={appConfig.routes.publicExplore}
            leftIcon={Compass}
          >
            Explore Your Village
          </Button>
        </div>

        {/* Mobile Hamburger Button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#1E293B] transition-colors hover:bg-slate-50 lg:hidden cursor-pointer"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation-drawer"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <MobileNavigation
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
      <FestivalGreetingBanner theme={theme} isTelugu={isTelugu} />
    </header>
  );
}

export default PublicHeader;
