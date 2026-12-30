import { useEffect } from 'react';
import { Compass, Globe, MapPin, ShieldCheck } from 'lucide-react';
import { MainNavigation } from '../navigation/MainNavigation';
import { LanguageSelector } from '../navigation/LanguageSelector';
import { Button } from '../common/Button';
import { appConfig } from '../../config/appConfig';

export function MobileNavigation({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      id="mobile-navigation-drawer"
      className="border-t border-[#E2E8F0] bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
    >
      <div className="mb-3 flex items-center justify-between rounded-xl bg-emerald-50/80 px-3 py-2 text-xs font-semibold text-[#14532D]">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
          {appConfig.region.stateName}
        </span>
        <span className="text-[11px] font-medium text-[#166534]">
          {appConfig.brand.title}
        </span>
      </div>

      <MainNavigation orientation="vertical" onItemClick={onClose} />

      <div className="mt-4 flex flex-col gap-3 border-t border-[#E2E8F0] pt-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
            <Globe className="h-4 w-4" aria-hidden="true" />
            Language
          </span>
          <LanguageSelector compact />
        </div>

        <Button
          variant="primary"
          size="md"
          to={appConfig.routes.publicExplore}
          onClick={onClose}
          leftIcon={Compass}
          className="w-full"
        >
          Explore Your Village
        </Button>

        <Button
          variant="secondary"
          size="md"
          to="/portal"
          onClick={onClose}
          leftIcon={ShieldCheck}
          className="w-full"
        >
          Employee Portal
        </Button>
      </div>
    </div>
  );
}

export default MobileNavigation;
