import { useEffect } from 'react';

/**
 * Client-side UI deterrent disabling context-menu right-click and common
 * browser inspect / DevTools shortcuts (F12, Ctrl+Shift+I/J/C, Ctrl+U).
 * Note: True security authorization is enforced on the backend and Firebase Security Rules.
 */
export function useSecurityDeterrents() {
  useEffect(() => {
    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    const handleKeyDown = (e) => {
      const key = String(e.key || '').toUpperCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (e.key === 'F12' || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      // Ctrl/Cmd + Shift + I / J / C / K (Inspect, Console, Element Picker)
      if (ctrlOrMeta && e.shiftKey && ['I', 'J', 'C', 'K'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      // macOS Cmd + Option + I / J / C / U
      if (e.metaKey && e.altKey && ['I', 'J', 'C', 'U'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      // Ctrl/Cmd + U (View Page Source) & Ctrl/Cmd + S (Save HTML)
      if (ctrlOrMeta && ['U', 'S'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu, { capture: true });
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    document.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu, { capture: true });
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, []);
}
