import type { Language } from './types';
import es from './locales/es.json';
import en from './locales/en.json';
import pt from './locales/pt.json';
import it from './locales/it.json';

export type TranslationKey = keyof typeof es;
export type TranslationVars = Record<string, string | number>;
export const TRANSLATIONS = { es, en, pt, it } satisfies Record<Language, typeof es>;

let readLanguage: () => Language = () => 'es';

// Renderer and Electron main each bind their own settings source.
export function bindLanguage(reader: () => Language) {
  readLanguage = reader;
}

export function displayLocale(original: string): string {
  const language = readLanguage();
  return language === 'it' ? 'it-IT' : language === 'en' ? 'en-GB' : original;
}

export function decimal(value: number, digits: number, lang: Language = readLanguage()): string {
  return value.toLocaleString(lang, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  });
}

export function translate(key: TranslationKey, lang: Language, vars?: TranslationVars): string {
  const catalog = Object.hasOwn(TRANSLATIONS, lang) ? TRANSLATIONS[lang] : es;
  const local = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
  const fallback = Object.hasOwn(es, key) ? es[key] : undefined;
  const template = local || fallback || key;
  return vars ? template.replace(/\{(\w+)\}/g, (match, token) =>
    Object.prototype.hasOwnProperty.call(vars, token) ? String(vars[token]) : match,
  ) : template;
}

export function message(key: TranslationKey, vars?: TranslationVars) {
  return translate(key, readLanguage(), vars);
}

export function localizedValues(key: TranslationKey): Record<Language, string> {
  return { es: es[key], en: en[key], it: it[key], pt: pt[key] };
}
