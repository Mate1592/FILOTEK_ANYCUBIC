import { useMemo } from 'react';
import { useStore } from '../store/useStore';
import type { Language } from '../shared/types';
import {
  TRANSLATIONS,
  installLanguagePack,
  t,
  type TranslationKey,
  type TranslationVars,
} from '../shared/i18nCatalog';

export { TRANSLATIONS, installLanguagePack, t, type TranslationKey, type TranslationVars };

export function useI18n() {
  const lang: Language = useStore((s) => s.settings.language || 'es');
  return useMemo(
    () => ({
      lang,
      t: (key: TranslationKey, vars?: TranslationVars) => t(key, lang, vars),
    }),
    [lang],
  );
}
