import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  resolveLocalizedText,
  subscribeAutoTranslations,
} from '../utils/teluguTranslator';

/**
 * Hook returning `t(englishText, dbTeluguText?)` helper bound to active language
 * and reactive to async auto-translation cache updates.
 *
 * Precedence in Telugu mode (`selectedLanguage === 'te'`):
 *   1. Verified DB Telugu (`dbTeluguText`) if non-empty
 *   2. Built-in instant Telugu dictionary
 *   3. Cached auto-translated Telugu from `/api/public/translate` (automatically queued if missing)
 *   4. English text fallback until translation arrives
 */
export function useAutoTranslate() {
  const { selectedLanguage } = useLanguage();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (selectedLanguage !== 'te') return undefined;
    return subscribeAutoTranslations(() => {
      setTick((n) => n + 1);
    });
  }, [selectedLanguage]);

  const t = useCallback(
    (englishText, dbTeluguText = null) =>
      resolveLocalizedText(englishText, dbTeluguText, selectedLanguage, true),
    [selectedLanguage]
  );

  return {
    selectedLanguage,
    isTelugu: selectedLanguage === 'te',
    t,
  };
}

export default useAutoTranslate;
