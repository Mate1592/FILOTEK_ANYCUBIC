import { useStore } from '../store/useStore';
import type { Language } from '../shared/types';

import { translate, type TranslationKey, type TranslationVars } from '../shared/messages';
export { TRANSLATIONS } from '../shared/messages';
export type { TranslationKey, TranslationVars } from '../shared/messages';

export function t(key: TranslationKey, lang: Language = 'es', vars?: TranslationVars): string {
  return translate(key, lang, vars);
}

export function useI18n() {
  const lang = useStore((s) => s.settings.language || 'es');
  return {
    lang,
    t: (key: TranslationKey, vars?: TranslationVars) => t(key, lang, vars),
  };
}
