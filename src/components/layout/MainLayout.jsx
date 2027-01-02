import { Outlet } from 'react-router-dom';
import { AnnouncementBar } from './AnnouncementBar';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { ScrollToTopButton } from '../common/ScrollToTopButton';
import { useHistoryScrollRestoration } from '../../utils/scrollHistory';
import { useSiteAppearance } from '../../hooks/useSiteAppearance';

import { AndhraVillageBackdrop } from '../gateway/AndhraVillageBackdrop';

export function MainLayout({ children }) {
  useHistoryScrollRestoration();
  const { theme } = useSiteAppearance();

  return (
    <div className="relative flex min-h-screen flex-col text-[#1E293B]">
      <AndhraVillageBackdrop theme={theme} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#166534] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <AnnouncementBar />
      <PublicHeader />

      <main id="main-content" className="relative z-10 flex-1">
        {children || <Outlet />}
      </main>

      <PublicFooter theme={theme} />
      <ScrollToTopButton />
    </div>
  );
}

export default MainLayout;
