import { localizedValues } from '../shared/i18nCatalog';
import type { Language, Material } from '../shared/types';
import { MATERIALS } from '../shared/types';

export type HygroscopicLevel = 'low' | 'medium' | 'high';
export type SpoolType = 'plastic' | 'cardboard' | 'reusable';

export interface MaterialPreset {
  material: Material;
  densityGcm3: number;
  nozzleTempRange: [number, number];
  bedTempRange: [number, number];
  dryingTempC: number;
  dryingHours: number;
  requiresEnclosure: boolean;
  requiresHardenedNozzle: boolean;
  hygroscopicLevel: HygroscopicLevel;
  notes: Record<Language, string>;
}

export interface SpoolTarePreset {
  id: string;
  brand: string;
  spoolType: SpoolType;
  tareGrams: number;
  capacityGrams: number;
  label: Record<Language, string>;
}

export interface NetFromTareResult {
  grossGrams: number;
  tareGrams: number;
  netGrams: number;
  remainingPct: number | null;
  isBelowTare: boolean;
  exceedsCapacity: boolean;
}

export const MATERIAL_PRESETS: Record<Material, MaterialPreset> = {
  PLA: {
    material: 'PLA',
    densityGcm3: 1.24,
    nozzleTempRange: [195, 220],
    bedTempRange: [50, 65],
    dryingTempC: 45,
    dryingHours: 4,
    requiresEnclosure: false,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'low',
    notes: localizedValues('materialNote_PLA'),
  },
  'PLA+': {
    material: 'PLA+',
    densityGcm3: 1.24,
    nozzleTempRange: [205, 230],
    bedTempRange: [55, 65],
    dryingTempC: 50,
    dryingHours: 4,
    requiresEnclosure: false,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'low',
    notes: localizedValues('materialNote_PLA_plus'),
  },
  PETG: {
    material: 'PETG',
    densityGcm3: 1.27,
    nozzleTempRange: [230, 250],
    bedTempRange: [70, 85],
    dryingTempC: 65,
    dryingHours: 5,
    requiresEnclosure: false,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'medium',
    notes: localizedValues('materialNote_PETG'),
  },
  ABS: {
    material: 'ABS',
    densityGcm3: 1.04,
    nozzleTempRange: [240, 260],
    bedTempRange: [95, 110],
    dryingTempC: 80,
    dryingHours: 4,
    requiresEnclosure: true,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'low',
    notes: localizedValues('materialNote_ABS'),
  },
  ASA: {
    material: 'ASA',
    densityGcm3: 1.07,
    nozzleTempRange: [240, 260],
    bedTempRange: [90, 110],
    dryingTempC: 80,
    dryingHours: 4,
    requiresEnclosure: true,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'low',
    notes: localizedValues('materialNote_ASA'),
  },
  TPU: {
    material: 'TPU',
    densityGcm3: 1.21,
    nozzleTempRange: [210, 230],
    bedTempRange: [40, 60],
    dryingTempC: 55,
    dryingHours: 6,
    requiresEnclosure: false,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'high',
    notes: localizedValues('materialNote_TPU'),
  },
  Nylon: {
    material: 'Nylon',
    densityGcm3: 1.14,
    nozzleTempRange: [250, 270],
    bedTempRange: [70, 90],
    dryingTempC: 75,
    dryingHours: 10,
    requiresEnclosure: true,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'high',
    notes: localizedValues('materialNote_Nylon'),
  },
  PC: {
    material: 'PC',
    densityGcm3: 1.20,
    nozzleTempRange: [260, 290],
    bedTempRange: [100, 120],
    dryingTempC: 80,
    dryingHours: 8,
    requiresEnclosure: true,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'high',
    notes: localizedValues('materialNote_PC'),
  },
  HIPS: {
    material: 'HIPS',
    densityGcm3: 1.04,
    nozzleTempRange: [230, 250],
    bedTempRange: [90, 110],
    dryingTempC: 70,
    dryingHours: 4,
    requiresEnclosure: true,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'low',
    notes: localizedValues('materialNote_HIPS'),
  },
  PVA: {
    material: 'PVA',
    densityGcm3: 1.19,
    nozzleTempRange: [185, 205],
    bedTempRange: [45, 60],
    dryingTempC: 45,
    dryingHours: 6,
    requiresEnclosure: false,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'high',
    notes: localizedValues('materialNote_PVA'),
  },
  'PLA-CF': {
    material: 'PLA-CF',
    densityGcm3: 1.29,
    nozzleTempRange: [210, 230],
    bedTempRange: [50, 65],
    dryingTempC: 50,
    dryingHours: 5,
    requiresEnclosure: false,
    requiresHardenedNozzle: true,
    hygroscopicLevel: 'medium',
    notes: localizedValues('materialNote_PLA_CF'),
  },
  Otro: {
    material: 'Otro',
    densityGcm3: 1.24,
    nozzleTempRange: [200, 230],
    bedTempRange: [50, 70],
    dryingTempC: 50,
    dryingHours: 4,
    requiresEnclosure: false,
    requiresHardenedNozzle: false,
    hygroscopicLevel: 'low',
    notes: localizedValues('materialNote_Otro'),
  },
};

export const SPOOL_TARE_PRESETS: readonly SpoolTarePreset[] = [
  {
    id: 'bambu-reusable',
    brand: 'Bambu Lab',
    spoolType: 'reusable',
    tareGrams: 250,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_bambu_reusable'),
  },
  {
    id: 'anycubic-plastic',
    brand: 'Anycubic',
    spoolType: 'plastic',
    tareGrams: 220,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_anycubic_plastic'),
  },
  {
    id: 'anycubic-cardboard',
    brand: 'Anycubic',
    spoolType: 'cardboard',
    tareGrams: 140,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_anycubic_cardboard'),
  },
  {
    id: 'sunlu-plastic',
    brand: 'SUNLU',
    spoolType: 'plastic',
    tareGrams: 200,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_sunlu_plastic'),
  },
  {
    id: 'esun-plastic',
    brand: 'eSUN',
    spoolType: 'plastic',
    tareGrams: 230,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_esun_plastic'),
  },
  {
    id: 'esun-cardboard',
    brand: 'eSUN',
    spoolType: 'cardboard',
    tareGrams: 150,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_esun_cardboard'),
  },
  {
    id: 'prusament',
    brand: 'Prusament',
    spoolType: 'plastic',
    tareGrams: 201,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_prusament'),
  },
  {
    id: 'polymaker-cardboard',
    brand: 'Polymaker',
    spoolType: 'cardboard',
    tareGrams: 140,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_polymaker_cardboard'),
  },
  {
    id: 'elegoo-cardboard',
    brand: 'Elegoo',
    spoolType: 'cardboard',
    tareGrams: 165,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_elegoo_cardboard'),
  },
  {
    id: 'generic-plastic-1kg',
    brand: 'Genérico',
    spoolType: 'plastic',
    tareGrams: 220,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_generic_plastic_1kg'),
  },
  {
    id: 'generic-cardboard-1kg',
    brand: 'Genérico',
    spoolType: 'cardboard',
    tareGrams: 150,
    capacityGrams: 1000,
    label: localizedValues('tareLabel_generic_cardboard_1kg'),
  },
];

function isPos(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

export function getMaterialPreset(material: Material | string): MaterialPreset {
  if (typeof material === 'string') {
    const trimmed = material.trim();
    if (Object.prototype.hasOwnProperty.call(MATERIAL_PRESETS, trimmed)) {
      return MATERIAL_PRESETS[trimmed as Material];
    }
    const upper = trimmed.toUpperCase();
    for (const m of MATERIALS) {
      if (m.toUpperCase() === upper) {
        return MATERIAL_PRESETS[m];
      }
    }
    if (
      upper === 'PA' ||
      upper.startsWith('PA6') ||
      upper.startsWith('PA12') ||
      upper.startsWith('PA-') ||
      upper.includes('NYLON')
    ) {
      return MATERIAL_PRESETS.Nylon;
    }
    if (upper === 'POLYCARBONATE' || upper.startsWith('PC-') || upper.startsWith('PC ')) {
      return MATERIAL_PRESETS.PC;
    }
    if (upper === 'CF-PLA' || upper === 'CF PLA' || upper === 'PLA CF' || upper.includes('PLA-CF')) {
      return MATERIAL_PRESETS['PLA-CF'];
    }
    if (upper.includes('PETG')) return MATERIAL_PRESETS.PETG;
    if (upper.includes('PLA+')) return MATERIAL_PRESETS['PLA+'];
    if (upper.includes('PLA')) return MATERIAL_PRESETS.PLA;
    if (upper.includes('ABS')) return MATERIAL_PRESETS.ABS;
    if (upper.includes('ASA')) return MATERIAL_PRESETS.ASA;
    if (upper.includes('TPU') || upper.includes('FLEX')) return MATERIAL_PRESETS.TPU;
    if (upper.includes('HIPS')) return MATERIAL_PRESETS.HIPS;
    if (upper.includes('PVA')) return MATERIAL_PRESETS.PVA;
  }
  return MATERIAL_PRESETS.Otro;
}

export function getMaterialDensity(material: Material | string): number {
  return getMaterialPreset(material).densityGcm3;
}

export function gramsToCm3(grams: number, densityGcm3: number = 1.24): number {
  if (!isPos(grams) || !isPos(densityGcm3)) return 0;
  const res = grams / densityGcm3;
  return Number.isFinite(res) ? res : 0;
}

export function cm3ToGrams(cm3: number, densityGcm3: number = 1.24): number {
  if (!isPos(cm3) || !isPos(densityGcm3)) return 0;
  const res = cm3 * densityGcm3;
  return Number.isFinite(res) ? res : 0;
}

export function gramsToMeters(grams: number, diameterMm: number = 1.75, densityGcm3: number = 1.24): number {
  if (!isPos(grams) || !isPos(diameterMm) || !isPos(densityGcm3)) return 0;
  const areaMm2 = Math.PI * (diameterMm / 2) ** 2;
  const res = grams / densityGcm3 / areaMm2;
  return Number.isFinite(res) ? res : 0;
}

export function metersToGrams(meters: number, diameterMm: number = 1.75, densityGcm3: number = 1.24): number {
  if (!isPos(meters) || !isPos(diameterMm) || !isPos(densityGcm3)) return 0;
  const areaMm2 = Math.PI * (diameterMm / 2) ** 2;
  const res = meters * areaMm2 * densityGcm3;
  return Number.isFinite(res) ? res : 0;
}

export function estimateNetFromTare(
  grossGrams: number,
  tareGrams: number,
  spoolCapacityGrams?: number,
): NetFromTareResult {
  const gross = Number.isFinite(grossGrams) ? Math.max(0, grossGrams) : 0;
  const tare = Number.isFinite(tareGrams) ? Math.max(0, tareGrams) : 0;
  const isBelowTare = tare > 0 && gross < tare;
  const netGrams = Math.max(0, gross - tare);

  if (spoolCapacityGrams !== undefined && isPos(spoolCapacityGrams)) {
    const exceedsCapacity = netGrams > spoolCapacityGrams;
    const remainingPct = Math.min(100, Math.max(0, (netGrams / spoolCapacityGrams) * 100));
    return {
      grossGrams: gross,
      tareGrams: tare,
      netGrams,
      remainingPct,
      isBelowTare,
      exceedsCapacity,
    };
  }

  return {
    grossGrams: gross,
    tareGrams: tare,
    netGrams,
    remainingPct: null,
    isBelowTare,
    exceedsCapacity: false,
  };
}
