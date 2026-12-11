import { validateLanguagePack } from './languagePack';
import type { Language } from './types';
import es from './locales/es.json';
import en from './locales/en.json';
import pt from './locales/pt.json';
import it from './locales/it.json';

export type TranslationKey = keyof typeof es;
export type TranslationVars = Record<string, string | number>;
const bundled = { es, en, pt, it } satisfies Record<Language, typeof es>;
export const TRANSLATIONS = { es: { ...es }, en: { ...en }, pt: { ...pt }, it: { ...it } };

// Install only after every row has passed validation. Unspecified entries use the bundled text.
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
if (startupPack) installLanguagePack(startupPack);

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
  return {
    get es() { return TRANSLATIONS.es[key]; },
    get en() { return TRANSLATIONS.en[key]; },
    get pt() { return TRANSLATIONS.pt[key]; },
    get it() { return TRANSLATIONS.it[key]; },
  };
}
