import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { scrollToSection } from './scrollUtils';

const scrollPositionMap = new Map();

export function applyScrollPosition(top = 0, containerEl = null) {
  if (containerEl) {
    containerEl.scrollTo({ top, left: 0, behavior: 'auto' });
    return;
  }
  window.scrollTo({ top, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = top;
  document.body.scrollTop = top;
}

/**
 * Restores scroll position on Browser/Mobile Back (`POP`),
 * and scrolls cleanly to top on forward navigation (`PUSH`) when no `#hash` exists.
 */
export function useHistoryScrollRestoration({ isBusy = false } = {}) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const currentKeyRef = useRef(location.key || `${location.pathname}${location.search}`);
  const restoringRef = useRef(false);

  // Update active key immediately before scroll runs
  useLayoutEffect(() => {
    currentKeyRef.current = location.key || `${location.pathname}${location.search}`;
  }, [location.key, location.pathname, location.search]);

  // Continuously save scroll Y for the active history entry while user scrolls
  useEffect(() => {
    const onScroll = () => {
      if (restoringRef.current) return;
      const key = currentKeyRef.current;
      if (key) {
        scrollPositionMap.set(
          key,
          window.scrollY || document.documentElement.scrollTop || 0
        );
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (location.hash) {
      const timer = setTimeout(() => scrollToSection(location.hash), 60);
      return () => clearTimeout(timer);
    }

    const targetKey = location.key || `${location.pathname}${location.search}`;

    if (navigationType === 'POP') {
      if (isBusy) return undefined;
      const savedY = scrollPositionMap.get(targetKey) ?? 0;
      restoringRef.current = true;

      const tryRestore = () => {
        applyScrollPosition(savedY);
      };

      tryRestore();
      const raf = window.requestAnimationFrame(tryRestore);
      const t1 = setTimeout(tryRestore, 90);
      const t2 = setTimeout(() => {
        tryRestore();
        restoringRef.current = false;
      }, 240);

      return () => {
        restoringRef.current = false;
        window.cancelAnimationFrame(raf);
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }

    // PUSH or REPLACE: open new page/card from top
    restoringRef.current = false;
    applyScrollPosition(0);
    const raf = window.requestAnimationFrame(() => applyScrollPosition(0));
    return () => window.cancelAnimationFrame(raf);
  }, [location.key, location.pathname, location.search, location.hash, navigationType, isBusy]);
}
