import { useState } from 'react';
import { Menu, X, Compass, Info, ShieldCheck } from 'lucide-react';
import { Logo } from '../common/Logo';
import { Button } from '../common/Button';
import { MainNavigation } from '../navigation/MainNavigation';
import { LanguageSelector } from '../navigation/LanguageSelector';
import { MobileNavigation } from './MobileNavigation';
import { useLanguage } from '../../context/LanguageContext';
import { appConfig } from '../../config/appConfig';

export function PublicHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isPreviewNoticeActive } = useLanguage();

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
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

      {/* Multilingual preview indicator when Telugu is toggled */}
      {isPreviewNoticeActive && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
            <span className="font-telugu">తెలుగు</span> language support is being prepared and
            full page translation will be enabled soon.
          </span>
        </div>
      )}

      {/* Responsive Mobile Navigation Drawer */}
      <MobileNavigation
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
    </header>
  );
}

export default PublicHeader;
