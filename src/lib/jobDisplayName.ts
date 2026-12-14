import type { GcodeJob, Language, UsageEntry } from '../shared/types';
import { t } from '../shared/i18nCatalog';
import { cleanModelName } from './gcodeParser';

const GENERATED_PLATE_PREFIXES = ['Placa', 'Plate', 'Piatto'] as const;
const ADDITIONAL_MODELS_SUFFIXES = ['más', 'more', 'mais', 'altri'] as const;

const KNOWN_COLOR_LIST_REASONS = new Set([
  'Discrepancia en lista de colores y materiales del laminador',
  'Mismatch between slicer color and material lists',
  'Discrepância na lista de cores e materiais do fatiador',
  'Discrepanza tra le liste di colori e materiali dello slicer',
]);

const MISSING_COLOR_PATTERNS = [
  /^Ranura #(\d+) no tiene color definido en el archivo$/,
  /^Slot #(\d+) has no color defined in the file$/,
  /^Slot #(\d+) não tem cor definida no arquivo$/,
  /^Lo slot #(\d+) non ha un colore definito nel file$/,
];

const SLOTS_MISMATCH_PATTERNS = [
  /^El número de filamentos en paint_info \((\d+)\) no coincide con las ranuras usadas \((\d+)\)$/,
  /^Filament count in paint_info \((\d+)\) does not match used slots \((\d+)\)$/,
  /^O número de filamentos em paint_info \((\d+)\) não coincide com os slots usados \((\d+)\)$/,
  /^Il numero di filamenti in paint_info \((\d+)\) non corrisponde agli slot utilizzati \((\d+)\)$/,
];

const PRINT_NOTE_PREFIXES = ['Impresión: ', 'Print: ', 'Impressão: ', 'Stampa: '] as const;
const PARTIAL_NOTE_PATTERNS = [
  /^Impresión fallida\/parcial \((\d+(?:\.\d+)?)%\): ([\s\S]*)$/,
  /^Failed\/partial print \((\d+(?:\.\d+)?)%\): ([\s\S]*)$/,
  /^Impressão com falha\/parcial \((\d+(?:\.\d+)?)%\): ([\s\S]*)$/,
  /^Stampa fallita\/parziale \((\d+(?:\.\d+)?)%\): ([\s\S]*)$/,
];

const GENERIC_BRANDS = new Set(['Genérico', 'Generic', 'Generico']);

/** Localiza los títulos generados por el laminador al mostrarlos, incluso si se importaron en otro idioma. Conserva los títulos personalizados. */
export function jobDisplayName(
  job: Pick<GcodeJob, 'jobName' | 'modelNames'> & Partial<Pick<GcodeJob, 'plateIndex' | 'slicedAt'>>,
  lang: Language = 'es',
): string {
  const names = job.modelNames?.map(cleanModelName).filter(Boolean);
  if (job.plateIndex && names && names.every((name) => /^plate_\d+(_\d+)?$/i.test(name))) {
    const date = job.slicedAt?.replace('T', ' ');
    for (const word of GENERATED_PLATE_PREFIXES) {
      const prefix = `${word} ${job.plateIndex}`;
      if (
        job.jobName === prefix ||
        (date && (job.jobName === `${prefix} · ${date}` || job.jobName === `${prefix} · ${date.slice(0, 19)}`))
      ) {
        return t('generatedPlate', lang, { plate: job.plateIndex, suffix: job.jobName.slice(prefix.length) });
      }
    }
  }

  if (!names || names.length <= 3) return job.jobName;
  const models = names.slice(0, 3).join(', ');
  const count = names.length - 3;
  for (const suffix of ADDITIONAL_MODELS_SUFFIXES) {
    if (job.jobName === `${models} +${count} ${suffix}`) {
      return t(count === 1 ? 'jobAdditionalModelsOne' : 'jobAdditionalModels', lang, { models, count });
    }
  }
  return job.jobName;
}

export function manualReviewText(reason: string | undefined, lang: Language = 'es'): string {
  if (!reason) return t('inboxManualReviewDefaultReason', lang);
  if (KNOWN_COLOR_LIST_REASONS.has(reason)) return t('reviewColorList', lang);
  for (const rx of MISSING_COLOR_PATTERNS) {
    const m = rx.exec(reason);
    if (m) return t('reviewMissingColor', lang, { slot: m[1] });
  }
  for (const rx of SLOTS_MISMATCH_PATTERNS) {
    const m = rx.exec(reason);
    if (m) return t('reviewSlotsMismatch', lang, { paint: m[1], used: m[2] });
  }
  return reason;
}

export function usageDisplayNote(
  entry: Pick<UsageEntry, 'note' | 'origin' | 'jobName'>,
  lang: Language = 'es',
): string {
  if (entry.origin !== 'gcode' || !entry.jobName) return entry.note;
  for (const prefix of PRINT_NOTE_PREFIXES) {
    if (entry.note === `${prefix}${entry.jobName}`) {
      return t('notePrintPrefix', lang, { name: entry.jobName });
    }
  }
  for (const rx of PARTIAL_NOTE_PATTERNS) {
    const m = rx.exec(entry.note);
    if (m && m[2] === entry.jobName) {
      return t('noteFailedPrintPrefix', lang, { pct: m[1], name: entry.jobName });
    }
  }
  return entry.note;
}

export function slicerBrand(brand: string | undefined, lang: Language = 'es'): string {
  return !brand || GENERIC_BRANDS.has(brand) ? t('commonGenericBrand', lang) : brand;
}
