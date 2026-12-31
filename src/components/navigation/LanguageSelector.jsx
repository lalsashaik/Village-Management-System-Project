import { Globe } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const SHORT_LABELS = {
  en: 'EN',
  te: 'తె',
};

export function LanguageSelector({ compact = false }) {
  const { selectedLanguage, setSelectedLanguage, languages } = useLanguage();

  return (
    <div
      className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5"
      role="group"
      aria-label="Language selector (EN / తె)"
    >
      <Globe
        className={`shrink-0 text-[#64748B] ${compact ? 'ml-1.5 mr-1 h-3 w-3' : 'ml-2 mr-1 h-3.5 w-3.5'}`}
        aria-hidden="true"
      />
      {languages.map((lang) => {
        const isActive = selectedLanguage === lang.code;
        const shortText = SHORT_LABELS[lang.code] || lang.nativeLabel;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => setSelectedLanguage(lang.code)}
            aria-pressed={isActive}
            aria-label={lang.nativeLabel}
            title={lang.nativeLabel}
            lang={lang.code}
            className={`rounded-md font-bold transition-colors cursor-pointer ${
              compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
            } ${
              isActive
                ? 'bg-[#166534] text-white shadow-2xs'
                : 'text-[#64748B] hover:text-[#1E293B]'
            }`}
          >
            {shortText}
          </button>
        );
      })}
    </div>
  );
}

export default LanguageSelector;
