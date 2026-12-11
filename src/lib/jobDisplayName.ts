import type { GcodeJob, UsageEntry } from '../shared/types';
import { cleanModelName } from './gcodeParser';
import { message } from '../shared/messages';

// Old jobs have no flag distinguishing a generated title from an identical custom title.
export function jobDisplayName(job: Pick<GcodeJob, 'jobName' | 'modelNames'> & Partial<Pick<GcodeJob, 'plateIndex' | 'slicedAt'>>): string {
  const names = job.modelNames?.map(cleanModelName).filter(Boolean);
  if (job.plateIndex && names && names.every(name => /^plate_\d+(_\d+)?$/i.test(name))) {
    const prefix = `Placa ${job.plateIndex}`;
    const date = job.slicedAt?.replace('T', ' ');
    if (job.jobName === prefix || (date && (job.jobName === `${prefix} · ${date}` || job.jobName === `${prefix} · ${date.slice(0, 19)}`))) {
      return message('generatedPlate', { plate: job.plateIndex, suffix: job.jobName.slice(prefix.length) });
    }
  }
  if (!names || names.length <= 3) return job.jobName;
  const models = names.slice(0, 3).join(', ');
  const count = names.length - 3;
  return job.jobName === `${models} +${count} más`
    ? message('jobAdditionalModels', { models, count })
    : job.jobName;
}

export function manualReviewText(reason: string | undefined): string {
  if (!reason) return message('InboxView_mismatch_detected_in_slicer_metadata');
  if (reason === 'Discrepancia en lista de colores y materiales del laminador') return message('reviewColorList');
  const slot = /^Ranura #(\d+) no tiene color definido en el archivo$/.exec(reason);
  if (slot) return message('reviewMissingColor', { slot: slot[1] });
  const counts = /^El número de filamentos en paint_info \((\d+)\) no coincide con las ranuras usadas \((\d+)\)$/.exec(reason);
  return counts ? message('reviewSlotsMismatch', { paint: counts[1], used: counts[2] }) : reason;
}

export function usageDisplayNote(entry: Pick<UsageEntry, 'note' | 'origin' | 'jobName'>): string {
  if (entry.origin !== 'gcode' || !entry.jobName) return entry.note;
  if (entry.note === `Impresión: ${entry.jobName}`) return message('usagePrint', { name: entry.jobName });
  const partial = /^Impresión fallida\/parcial \((\d+(?:\.\d+)?)%\): ([\s\S]*)$/.exec(entry.note);
  return partial && partial[2] === entry.jobName
    ? message('usagePartial', { percent: partial[1], name: entry.jobName })
    : entry.note;
}

export function slicerBrand(brand: string | undefined): string {
  return !brand || brand === 'Genérico' ? message('InboxView_generic') : brand;
}
