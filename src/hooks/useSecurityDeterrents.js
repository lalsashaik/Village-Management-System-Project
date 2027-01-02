import { useCallback, useEffect, useState } from 'react';

/**
 * Client-side security notice displaying an official Government portal pop-up
 * on right-click (`contextmenu`) and browser inspect/DevTools shortcuts.
 */
export function useSecurityDeterrents() {
  const [notice, setNotice] = useState(null);

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  useEffect(() => {
    let autoTimer = null;
    const triggerNotice = (message) => {
      setNotice({
        id: Date.now(),
        title: 'Government Portal Security Notice',
        message,
      });
      if (autoTimer) clearTimeout(autoTimer);
      autoTimer = setTimeout(() => {
        setNotice(null);
      }, 3600);
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerNotice('Right-click is disabled on this Government site to protect official records and portal integrity.');
    };

    const handleKeyDown = (e) => {
      const key = String(e.key || '').toUpperCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (e.key === 'F12' || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        triggerNotice('Browser inspection and Developer Tools are not allowed on this Government site.');
        return;
      }

      if (ctrlOrMeta && e.shiftKey && ['I', 'J', 'C', 'K'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerNotice('Inspection shortcuts and Developer Tools are not allowed on this Government site.');
        return;
      }

      if (e.metaKey && e.altKey && ['I', 'J', 'C', 'U'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerNotice('Inspection shortcuts and Developer Tools are not allowed on this Government site.');
        return;
      }

      if (ctrlOrMeta && ['U', 'S'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerNotice('Viewing or saving source code is restricted on this Government site.');
      }
    };

    document.addEventListener('contextmenu', handleContextMenu, { capture: true });
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    document.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      if (autoTimer) clearTimeout(autoTimer);
      document.removeEventListener('contextmenu', handleContextMenu, { capture: true });
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, []);

  return { notice, dismissNotice };
}
