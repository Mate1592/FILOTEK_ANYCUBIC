import { validateLanguagePack } from './languagePack';
import type { Language } from './types';
import es from './locales/es.json';
import en from './locales/en.json';
import pt from './locales/pt.json';
import it from './locales/it.json';

export type TranslationKey = keyof typeof es;
export type TranslationVars = Record<string, string | number>;

const bundled = { es, en, pt, it } satisfies Record<Language, typeof es>;

export const TRANSLATIONS: Record<Language, Record<TranslationKey, string>> = {
  es: { ...es },
  en: { ...en },
  pt: { ...pt },
  it: { ...it },
};

/**
 * Install an offline language pack only after every row passes validation.
 * Unspecified entries retain their bundled text.
 */
export function installLanguagePack(value: unknown): boolean {
  if (!validateLanguagePack(value, bundled)) return false;
  for (const lang of Object.keys(bundled) as Language[]) {
    Object.assign(TRANSLATIONS[lang], bundled[lang]);
  }
  for (const [language, key, text] of value[1]) {
    TRANSLATIONS[language as Language][key as TranslationKey] = text;
  }
  return true;
}

const startupPack = (globalThis as { filotecaLanguagePack?: unknown }).filotecaLanguagePack;
if (startupPack) {
  installLanguagePack(startupPack);
}

const PLACEHOLDER_RE = /\{(\w+)\}/g;

function interpolate(template: string, vars?: TranslationVars): string {
  if (!vars) return template;
  return template.replace(PLACEHOLDER_RE, (match, token) =>
    Object.prototype.hasOwnProperty.call(vars, token) ? String(vars[token]) : match,
  );
}

export function t(key: TranslationKey, lang: Language = 'es', vars?: TranslationVars): string {
  const dict = Object.hasOwn(TRANSLATIONS, lang) ? TRANSLATIONS[lang] : TRANSLATIONS.es;
  const local = Object.hasOwn(dict, key) ? dict[key] : undefined;
  const fallback = Object.hasOwn(TRANSLATIONS.es, key) ? TRANSLATIONS.es[key] : undefined;
  const raw = local || fallback || key;
  return interpolate(raw, vars);
}
