import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, X } from 'lucide-react';
import { appConfig } from '../config/appConfig';

const LanguageContext = createContext(null);
const TE_POPUP_SEEN_KEY = 'vms_telugu_notice_shown';

/**
 * Provides persistent language selection state across public portal pages
 * and shows a one-time Telugu activation popup when switching to Telugu.
 */
export function LanguageProvider({ children }) {
  const [selectedLanguage, setSelectedLanguageState] = useState('en');
  const [showTeluguPopup, setShowTeluguPopup] = useState(false);

  const setSelectedLanguage = useCallback((langCode) => {
    setSelectedLanguageState(langCode);
    if (langCode === 'te') {
      try {
        if (!window.sessionStorage.getItem(TE_POPUP_SEEN_KEY)) {
          window.sessionStorage.setItem(TE_POPUP_SEEN_KEY, '1');
          setShowTeluguPopup(true);
        }
      } catch {
        setShowTeluguPopup(true);
      }
    } else {
      setShowTeluguPopup(false);
    }
  }, []);

  useEffect(() => {
    if (!showTeluguPopup) return undefined;
    const timer = setTimeout(() => setShowTeluguPopup(false), 4500);
    return () => clearTimeout(timer);
  }, [showTeluguPopup]);

  const value = useMemo(
    () => ({
      selectedLanguage,
      setSelectedLanguage,
      languages: appConfig.languages,
      isPreviewNoticeActive: selectedLanguage === 'te',
    }),
    [selectedLanguage, setSelectedLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
      {showTeluguPopup &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed inset-x-0 top-16 z-[9999] flex justify-center px-4 pointer-events-none"
          >
            <div className="pointer-events-auto flex max-w-lg items-center gap-3 rounded-2xl border border-emerald-200 bg-white/95 px-4 py-3 text-xs font-semibold text-[#14532D] shadow-2xl ring-1 ring-emerald-900/10 backdrop-blur-md sm:text-sm">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#166534]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="font-telugu leading-snug">
                తెలుగు భాష సక్రియం చేయబడింది — డేటాబేస్ వివరాలు తెలుగులో ప్రదర్శించబడుతున్నాయి.
              </p>
              <button
                type="button"
                onClick={() => setShowTeluguPopup(false)}
                aria-label="Dismiss notification"
                className="ml-1 rounded-lg p-1 text-[#64748B] hover:bg-emerald-50 hover:text-[#14532D] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
