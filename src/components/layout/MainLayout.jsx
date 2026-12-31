import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnnouncementBar } from './AnnouncementBar';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { ScrollToTopButton } from '../common/ScrollToTopButton';
import { scrollToSection } from '../../utils/scrollUtils';

export function MainLayout({ children }) {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const timer = setTimeout(() => {
        scrollToSection(location.hash);
      }, 60);
      return () => clearTimeout(timer);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [location.pathname, location.search, location.hash]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#1E293B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#166534] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <AnnouncementBar />
      <PublicHeader />

      <main id="main-content" className="flex-1">
        {children || <Outlet />}
      </main>

      <PublicFooter />
      <ScrollToTopButton />
    </div>
  );
}

export default MainLayout;
