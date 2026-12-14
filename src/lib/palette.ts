import { t, type TranslationKey } from '../shared/i18nCatalog';
import { DEFAULT_CUSTOM_COLORS, type CustomColor, type Language } from '../shared/types';

const swatchKeys: Record<string, TranslationKey> = {
  c1: 'swatchCharcoalBlack',
  c2: 'swatchSnowWhite',
  c3: 'swatchMachineGray',
  c4: 'swatchLavaRed',
  c5: 'swatchCobaltBlue',
  c6: 'swatchNeonGreen',
  c7: 'swatchFireOrange',
  c8: 'swatchSunYellow',
  c9: 'swatchSilkGold',
  c10: 'swatchRoyalPurple',
  c11: 'swatchPastelPink',
  c12: 'swatchNaturalNeutral',
};

export function paletteColorName(color: CustomColor, lang: Language): string {
  const original = DEFAULT_CUSTOM_COLORS.find((c) => c.id === color.id);
  if (!original || color.name !== original.name || color.hex !== original.hex) return color.name;
  const key = swatchKeys[color.id];
  return key ? t(key, lang) : color.name;
}

// La procedencia se conserva solo en el formulario. Los registros existentes
// no se clasifican por el nombre, el idioma ni el color hexadecimal.
export type PresetNameSource = CustomColor | 'legacy' | 'manual';

export function choosePresetName(
  name: string,
  source: PresetNameSource,
  selected: CustomColor,
  palette: readonly CustomColor[],
): { name: string; source: PresetNameSource } {
  // Mantiene la regla anterior para una selección explícita en edición/clonación.
  // Una edición manual en esta sesión nunca se confunde con un nombre automático.
  const replace = !name.trim() || typeof source === 'object' ||
    (source === 'legacy' && (name === 'Negro carbón' || palette.some((c) => c.name === name)));
  return replace
    ? { name: selected.name, source: { ...selected } }
    : { name, source };
}
