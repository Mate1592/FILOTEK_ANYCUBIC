import { validateLanguagePack } from './languagePack';
import type { Language } from './types';
import es from './locales/es.json';
import en from './locales/en.json';
import pt from './locales/pt.json';
import it from './locales/it.json';
import de from './locales/de.json';
import fr from './locales/fr.json';

export type TranslationKey = keyof typeof es;
export type TranslationVars = Record<string, string | number>;

const bundled = { es, en, pt, it, de, fr } satisfies Record<Language, typeof es>;

export const TRANSLATIONS: Record<Language, Record<TranslationKey, string>> = {
  es: { ...es },
  en: { ...en },
  pt: { ...pt },
  it: { ...it },
  de: { ...de },
  fr: { ...fr },
};

/** Instala el paquete de idioma una vez validadas todas las filas. Las entradas omitidas conservan el texto incluido en la aplicación. */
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

export function localizedValues(key: TranslationKey): Record<Language, string> {
  return {
    get es() { return t(key, 'es'); },
    get en() { return t(key, 'en'); },
    get pt() { return t(key, 'pt'); },
    get it() { return t(key, 'it'); },
    get de() { return t(key, 'de'); },
    get fr() { return t(key, 'fr'); },
  };
}

/** Para los idiomas nuevos, los valores generados que se guardan usan la base canónica española,
 * sin aplicar paquetes de presentación. No cambia datos existentes ni la política de los cuatro idiomas previos. */
export function generatedValue(key: TranslationKey, lang: Language, vars?: TranslationVars): string {
  return lang === 'de' || lang === 'fr' ? interpolate(es[key], vars) : t(key, lang, vars);
}
