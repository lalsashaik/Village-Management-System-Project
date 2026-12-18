import { createContext, useContext, useMemo, useState } from 'react';
import { appConfig } from '../config/appConfig';

const LanguageContext = createContext(null);

/**
 * Provides persistent language selection state across public portal pages.
 * Prepares the architecture for full English / Telugu translation in future milestones.
 */
export function LanguageProvider({ children }) {
  const [selectedLanguage, setSelectedLanguage] = useState('en');

  const value = useMemo(
    () => ({
      selectedLanguage,
      setSelectedLanguage,
      languages: appConfig.languages,
      isPreviewNoticeActive: selectedLanguage === 'te',
    }),
    [selectedLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
