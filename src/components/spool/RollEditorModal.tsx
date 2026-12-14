import { paletteColorName, type PresetNameSource, choosePresetName } from '../../lib/palette';
import { motion, AnimatePresence } from 'motion/react';
import React, { useState, useEffect } from 'react';
import { X, Check, Sparkles, RefreshCw, Palette, Plus, Trash2, RotateCcw } from 'lucide-react';
import {
  FINISHES,
  MATERIALS,
  STATUSES,
  DEFAULT_CUSTOM_COLORS,
  type CustomColor,
  type Finish,
  type Material,
  type Roll,
  type RollStatus,
} from '../../shared/types';
import { useStore } from '../../store/useStore';
import { useI18n } from '../../lib/i18n';
import { generatedValue } from '../../shared/i18nCatalog';
import { useBackdropClose } from '../../lib/modalBackdrop';
import {
  getFinishLabel,
  getMaterialLabel,
  getStatusLabel,
  MATERIAL_DEFAULTS,
  fmtCostPerGram,
  fmtMoney,
  fmtNum,
  isValidHex,
  normHex,
  parsePriceInput,
  sanitizeRoll,
  todayIso,
} from '../../lib/roll';
import { Spool } from './Spool';
import { InteractiveSpool3D } from '../spool3d/InteractiveSpool3D';
import { GaugeRing } from './GaugeRing';

const BRAND_SUGGESTIONS = [
  'Anycubic',
  'Sunlu',
  'Bambu Lab',
  'Elegoo',
  'eSun',
  'Polymaker',
  'Creality',
  'Prusament',
  'Overture',
  'Hatchbox',
  'Kingroon',
  'NinjaTek',
  'Ultimaker',
];

const STORE_SUGGESTIONS = [
  'Anycubic Store',
  'Sunlu Store',
  'Amazon',
  'MercadoLibre',
  'AliExpress',
  'Bambu Lab Store',
  '3D Market Colombia',
  'Prusa Research',
  'MatterHackers',
];

export function RollEditorModal() {
  const { lang, t } = useI18n();
  const editor = useStore((s) => s.editor);
  const openEditor = useStore((s) => s.openEditor);
  const rolls = useStore((s) => s.rolls);
  const saveRoll = useStore((s) => s.saveRoll);
  const currency = useStore((s) => s.settings.currency);
  const customColors = useStore((s) => s.settings.customColors);
  const addCustomColor = useStore((s) => s.addCustomColor);
  const deleteCustomColor = useStore((s) => s.deleteCustomColor);
  const resetCustomColors = useStore((s) => s.resetCustomColors);

  const [managingPalette, setManagingPalette] = useState(false);
  const [nameSource, setNameSource] = useState<PresetNameSource>(DEFAULT_CUSTOM_COLORS[0]);

  const existingRoll =
    editor && 'id' in editor ? rolls.find((r) => r.id === editor.id) : null;

  const [form, setForm] = useState<Partial<Roll>>({
    brand: 'Anycubic',
    material: 'PLA',
    finish: 'glossy',
    colorName: DEFAULT_CUSTOM_COLORS[0].name,
    colorHex: '#1f2023',
    diameter: 1.75,
    initialWeight: 1000,
    remainingWeight: 1000,
    price: 0,
    purchaseDate: todayIso(),
    location: '',
    nozzleTemp: { min: 200, max: 220 },
    bedTemp: { min: 50, max: 60 },
    notes: '',
    status: 'sealed',
    store: 'Anycubic Store',
    productUrl: '',
    shippingCost: 0,
    taxCost: 0,
    deliveryDays: 5,
  });

  const [rawPrice, setRawPrice] = useState<string>('');
  const [rawShipping, setRawShipping] = useState<string>('0');
  const [rawTax, setRawTax] = useState<string>('0');

  useEffect(() => {
    if (!editor) return;
    setManagingPalette(false);
    if (existingRoll) {
      setNameSource('legacy');
      if (editor.mode === 'clone') {
        setForm({
          ...existingRoll,
          id: undefined,
          status: 'sealed',
          remainingWeight: existingRoll.initialWeight,
          purchaseDate: todayIso(),
        });
        setRawPrice(String(existingRoll.price || ''));
        setRawShipping(String(existingRoll.shippingCost || '0'));
        setRawTax(String(existingRoll.taxCost || '0'));
      } else {
        setForm({ ...existingRoll });
        setRawPrice(String(existingRoll.price || ''));
        setRawShipping(String(existingRoll.shippingCost || '0'));
        setRawTax(String(existingRoll.taxCost || '0'));
      }
    } else {
      const firstSwatch =
        (customColors && customColors.length > 0 ? customColors[0] : DEFAULT_CUSTOM_COLORS[0]) ??
        DEFAULT_CUSTOM_COLORS[0];
      setNameSource({ ...firstSwatch });
      setForm({
        brand: 'Bambu Lab',
        material: 'PLA',
        finish: 'glossy',
        colorName: firstSwatch.name,
        colorHex: firstSwatch.hex,
        diameter: 1.75,
        initialWeight: 1000,
        remainingWeight: 1000,
        price: 0,
        purchaseDate: todayIso(),
        location: '',
        nozzleTemp: { min: 200, max: 220 },
        bedTemp: { min: 50, max: 60 },
        notes: '',
        status: 'sealed',
        store: 'Bambu Lab Store',
        productUrl: '',
        shippingCost: 0,
        taxCost: 0,
        deliveryDays: 6,
      });
      setRawPrice('');
      setRawShipping('0');
      setRawTax('0');
    }
  }, [editor, existingRoll]);

  const closeEditor = React.useCallback(() => openEditor(null), [openEditor]);
  const backdropProps = useBackdropClose(closeEditor);

  if (!editor) return null;

  const handleMaterialChange = (mat: Material) => {
    const temps = MATERIAL_DEFAULTS[mat] ?? { nozzle: [200, 220], bed: [50, 60] };
    setForm((f) => ({
      ...f,
      material: mat,
      nozzleTemp: { min: temps.nozzle[0], max: temps.nozzle[1] },
      bedTemp: { min: temps.bed[0], max: temps.bed[1] },
    }));
  };

  const handleColorPreset = (p: CustomColor) => {
    const next = choosePresetName(form.colorName ?? '', nameSource, p, palette);
    setNameSource(next.source);
    setForm((f) => ({ ...f, colorHex: p.hex, colorName: next.name }));
  };

  // La etiqueta traducida pertenece al formulario, nunca al rollo persistido.
  const displayName = typeof nameSource === 'object'
    ? paletteColorName(nameSource, lang)
    : form.colorName || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sanitized = sanitizeRoll(
      {
        ...form,
        seed: editor.mode === 'edit' ? form.seed : undefined,
        productId: existingRoll && form.brand === existingRoll.brand && form.material === existingRoll.material &&
          form.colorName === existingRoll.colorName ? existingRoll.productId : undefined,
        id: editor.mode === 'edit' && existingRoll ? existingRoll.id : undefined,
      },
    );
    const ok = await saveRoll(sanitized);
    if (ok) openEditor(null);
  };

  const currentFrac =
    (form.initialWeight || 1000) > 0
      ? (form.remainingWeight || 0) / (form.initialWeight || 1000)
      : 0;
  const remVal = form.remainingWeight || 0;
  const initVal = form.initialWeight || 1000;
  const palette = customColors && customColors.length > 0 ? customColors : DEFAULT_CUSTOM_COLORS;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto"
        {...backdropProps}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-2xl rounded-3xl bg-elevated border border-line shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Cabecera */}
          <div className="flex items-center justify-between p-5 border-b border-line bg-surface-1/50 sticky top-0 z-20">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-muted font-semibold">
                {editor.mode === 'new'
                  ? t('newRoll')
                  : editor.mode === 'clone'
                  ? t('editorModeClone')
                  : t('editorModeEdit')}
              </span>
              <h2 className="font-display font-bold text-xl text-text">
                {displayName || t('editorUntitled')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openEditor(null)}
              title={t('modalCloseEscTitle')}
              aria-label={t('modalCloseEscTitle')}
              className="p-2 rounded-xl text-faint hover:text-text hover:bg-surface-2 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Formulario */}
          <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
            {/* Vista previa del rollo */}
            <div className="flex items-center gap-6 p-4 rounded-2xl bg-surface-2/60 border border-line">
              <div className="w-28 h-28 relative shrink-0">
                <InteractiveSpool3D
                  color={form.colorHex || '#1f2023'}
                  finish={form.finish || 'glossy'}
                  fraction={currentFrac}
                  level={currentFrac <= 0.1 ? 'critical' : currentFrac <= 0.2 ? 'low' : 'ok'}
                  className="w-full h-full drop-shadow-md"
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs font-mono text-muted uppercase">{t('editorLivePreview')}</span>
                <div className="font-display font-bold text-base text-text">
                  {form.brand || t('editorBrandFallback')} {getMaterialLabel(form.material || 'PLA', lang)} ·{' '}
                  {displayName || t('editorColorFallback')}
                </div>
                <div className="text-xs text-muted">
                  {t('editorPreviewMeta', {
                    finish: getFinishLabel(form.finish || 'glossy', lang),
                    rem: fmtNum(remVal, Number.isInteger(remVal) ? 0 : 1, lang),
                    init: fmtNum(initVal, Number.isInteger(initVal) ? 0 : 1, lang),
                    pct: Math.round(currentFrac * 100),
                  })}
                </div>
              </div>
            </div>

            {/* Marca y material */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">{t('editorFieldBrand')}</label>
                <input
                  type="text"
                  required
                  list="brands-list"
                  value={form.brand || ''}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="field"
                  placeholder={t('editorBrandPlaceholder')}
                />
                <datalist id="brands-list">
                  {BRAND_SUGGESTIONS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {['Anycubic', 'Sunlu', 'Bambu Lab', 'Elegoo', 'eSun', 'Creality'].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setForm({ ...form, brand: b })}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded-md border transition-all cursor-pointer ${
                        form.brand === b
                          ? 'bg-accent/20 border-accent text-accent-text font-bold'
                          : 'bg-surface-2 border-line text-muted hover:text-text hover:border-line-strong'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">{t('dryingColMaterial')}</label>
                <select
                  value={form.material || 'PLA'}
                  onChange={(e) => handleMaterialChange(e.target.value as Material)}
                  className="field"
                >
                  {MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {getMaterialLabel(m, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Color y acabado */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">{t('editorFieldColorName')}</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    title={typeof nameSource === 'object' ? form.colorName : undefined}
                    onChange={(e) => {
                      setNameSource('manual');
                      setForm({ ...form, colorName: e.target.value });
                    }}
                    className="field"
                    placeholder={t('editorColorNamePlaceholder')}
                  />
                </div>

                <div>
                  <label className="label">{t('editorFieldFinish')}</label>
                  <select
                    value={form.finish || 'glossy'}
                    onChange={(e) => setForm({ ...form, finish: e.target.value as Finish })}
                    className="field"
                  >
                    {FINISHES.map((f) => (
                      <option key={f} value={f}>
                        {getFinishLabel(f, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Selector de color, campo hexadecimal y paleta personal */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label mb-0">{t('editorFieldColorHex')}</label>
                  <button
                    type="button"
                    onClick={() => setManagingPalette(!managingPalette)}
                    className="text-[11px] font-medium text-accent-text hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Palette size={12} />
                    <span>{managingPalette ? t('editorPaletteDone') : t('editorPaletteCustomize')}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 mb-2.5">
                  <input
                    type="color"
                    value={form.colorHex || '#1f2023'}
                    onChange={(e) => setForm({ ...form, colorHex: e.target.value })}
                    className="swatch"
                    title={t('colorPickerTitle')}
                  />
                  <input
                    type="text"
                    value={form.colorHex || '#1f2023'}
                    onChange={(e) => setForm({ ...form, colorHex: e.target.value })}
                    className="field font-mono text-xs uppercase max-w-[120px]"
                    placeholder="#RRGGBB"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!form.colorHex) return;
                      await addCustomColor({
                        name: form.colorName?.trim() || (lang === 'de' || lang === 'fr' ? generatedValue('editorCustomColorFallback', lang) : t('editorCustomColorFallback')),
                        hex: form.colorHex,
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-xs font-medium text-text flex items-center gap-1.5 transition-all cursor-pointer"
                    title={t('editorSaveColorTitle')}
                  >
                    <Plus size={13} className="text-accent-text" />
                    <span>{t('editorSaveColorBtn')}</span>
                  </button>
                </div>

                {/* Paleta de muestras personalizadas */}
                <div className="p-3 rounded-xl bg-surface-2/60 border border-line space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span className="font-medium">
                      {t('editorPaletteCount', { count: palette.length })}
                    </span>
                    {managingPalette && (
                      <button
                        type="button"
                        onClick={() => resetCustomColors()}
                        className="text-[10px] text-faint hover:text-crit-text flex items-center gap-1 transition-colors cursor-pointer"
                        title={t('editorResetPaletteTitle')}
                      >
                        <RotateCcw size={11} />
                        <span>{t('editorResetPaletteBtn')}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {palette.map((p) => {
                      const isSelected = form.colorHex?.toLowerCase() === p.hex.toLowerCase();
                      const isLight = ['#f0f0ee', '#ffffff', '#e8b820', '#d6a93c', '#dcd7c8', '#e89ebb', '#55c93a'].some(
                        (h) => p.hex.toLowerCase().startsWith(h.toLowerCase())
                      );
                      return (
                        <div key={p.id || p.hex} className="relative group">
                          <button
                            type="button"
                            onClick={() => handleColorPreset(p)}
                            className={`w-7 h-7 rounded-lg border transition-all hover:scale-110 active:scale-95 flex items-center justify-center cursor-pointer ${
                              isSelected
                                ? 'border-accent ring-2 ring-accent/50 shadow-xs scale-105'
                                : 'border-line hover:border-line-strong'
                            }`}
                            style={{ backgroundColor: p.hex }}
                            title={`${paletteColorName(p, lang)} (${p.hex})`}
                          >
                            {isSelected && (
                              <Check
                                size={13}
                                className={isLight ? 'text-black' : 'text-white'}
                                strokeWidth={3}
                              />
                            )}
                          </button>
                          {managingPalette && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (p.id) deleteCustomColor(p.id);
                              }}
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-crit text-white flex items-center justify-center shadow-xs hover:scale-110 transition-transform cursor-pointer"
                              title={t('editorDeleteColorTitle', { name: paletteColorName(p, lang) })}
                            >
                              <X size={10} strokeWidth={3} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Pesos y diámetro */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">{t('mathDiameterLabel')}</label>
                <div className="grid grid-cols-2 gap-1 bg-surface-2 p-1 rounded-xl border border-line">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, diameter: 1.75 })}
                    className={`py-1.5 rounded-lg text-xs font-mono font-medium transition-colors ${
                      form.diameter === 1.75
                        ? 'bg-elevated text-text shadow-xs font-bold'
                        : 'text-muted hover:text-text'
                    }`}
                  >
                    1.75 mm
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, diameter: 2.85 })}
                    className={`py-1.5 rounded-lg text-xs font-mono font-medium transition-colors ${
                      form.diameter === 2.85
                        ? 'bg-elevated text-text shadow-xs font-bold'
                        : 'text-muted hover:text-text'
                    }`}
                  >
                    2.85 mm
                  </button>
                </div>
              </div>

              <div>
                <label className="label">{t('editorFieldInitialWeight')}</label>
                <input
                  type="number"
                  min="50"
                  max="10000"
                  step="10"
                  required
                  value={form.initialWeight || ''}
                  onChange={(e) => {
                    const ini = parseFloat(e.target.value) || 0;
                    setForm({ ...form, initialWeight: ini });
                  }}
                  className="field font-mono"
                  placeholder="1000"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label mb-0">{t('editorFieldRemainingWeight')}</label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, remainingWeight: form.initialWeight || 1000 })}
                    className="text-[10px] text-accent-text hover:underline"
                  >
                    {t('editorFillFullBtn')}
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  max={form.initialWeight || 1000}
                  step="0.5"
                  required
                  value={form.remainingWeight ?? ''}
                  onChange={(e) => setForm({ ...form, remainingWeight: parseFloat(e.target.value) || 0 })}
                  className="field font-mono"
                  placeholder="1000"
                />
              </div>
            </div>

            {/* Precio y condiciones de compra */}
            <div className="space-y-4 p-4 rounded-2xl bg-surface-1 border border-line">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="label mb-0">{t('editorFieldPrice', { currency })}</label>
                    {form.price ? (
                      <span className="text-[10px] font-mono text-accent-text font-semibold">
                        {fmtMoney(form.price, currency, lang)}
                      </span>
                    ) : null}
                  </div>
                  <input
                    type="text"
                    value={rawPrice}
                    onChange={(e) => {
                      setRawPrice(e.target.value);
                      const parsed = parsePriceInput(e.target.value, lang);
                      setForm((prev) => ({ ...prev, price: parsed }));
                    }}
                    className="field font-mono"
                    placeholder="0"
                  />
                  <span className="text-[10px] text-faint mt-1 block">
                    {t('editorPriceHint')}
                  </span>
                </div>

                <div>
                  <label className="label">{t('editorFieldPurchaseDate')}</label>
                  <input
                    type="date"
                    value={form.purchaseDate || todayIso()}
                    onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                    className="field font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="label">{t('editorFieldLocation')}</label>
                  <input
                    type="text"
                    value={form.location || ''}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="field"
                    placeholder={t('editorLocationPlaceholder')}
                  />
                </div>
              </div>

              {/* Proveedor y entrega */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-line/60">
                <div>
                  <label className="label">{t('editorFieldStore')}</label>
                  <input
                    type="text"
                    value={form.store || ''}
                    onChange={(e) => setForm({ ...form, store: e.target.value })}
                    className="field"
                    placeholder={t('editorStorePlaceholder')}
                    list="store-suggestions"
                  />
                  <datalist id="store-suggestions">
                    {STORE_SUGGESTIONS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label className="label">{t('editorFieldProductUrl')}</label>
                  <input
                    type="url"
                    value={form.productUrl || ''}
                    onChange={(e) => setForm({ ...form, productUrl: e.target.value })}
                    className="field font-mono text-xs"
                    placeholder="https://example.com/"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="label">{t('editorFieldShipping', { currency })}</label>
                  <input
                    type="text"
                    value={rawShipping}
                    onChange={(e) => {
                      setRawShipping(e.target.value);
                      const parsed = parsePriceInput(e.target.value, lang);
                      setForm((prev) => ({ ...prev, shippingCost: parsed }));
                    }}
                    className="field font-mono text-xs"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="label">{t('editorFieldTax', { currency })}</label>
                  <input
                    type="text"
                    value={rawTax}
                    onChange={(e) => {
                      setRawTax(e.target.value);
                      const parsed = parsePriceInput(e.target.value, lang);
                      setForm((prev) => ({ ...prev, taxCost: parsed }));
                    }}
                    className="field font-mono text-xs"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="label">{t('editorFieldDeliveryDays')}</label>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={form.deliveryDays ?? 6}
                    onChange={(e) => setForm({ ...form, deliveryDays: parseInt(e.target.value) || 6 })}
                    className="field font-mono text-xs"
                    placeholder="6"
                  />
                </div>
              </div>

              {/* Resumen de costo total y por gramo */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-2 border border-line/60 text-xs">
                <span className="text-muted">{t('editorTotalCpgLabel')}</span>
                <span className="font-mono font-bold text-accent-text">
                  {fmtCostPerGram(
                    ((form.price || 0) + (form.shippingCost || 0) + (form.taxCost || 0)) /
                      ((form.initialWeight || 1000) > 0 ? (form.initialWeight || 1000) : 1),
                    currency,
                    lang,
                  )}
                </span>
              </div>
            </div>

            {/* Temperaturas recomendadas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-surface-1 border border-line">
              <div>
                <label className="label">{t('editorFieldNozzleTemp')}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="150"
                    max="350"
                    value={form.nozzleTemp?.min || 200}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        nozzleTemp: {
                          min: parseInt(e.target.value) || 200,
                          max: form.nozzleTemp?.max || 220,
                        },
                      })
                    }
                    className="field font-mono text-center"
                    placeholder={t('editorTempMin')}
                  />
                  <span className="text-muted">-</span>
                  <input
                    type="number"
                    min="150"
                    max="350"
                    value={form.nozzleTemp?.max || 220}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        nozzleTemp: {
                          min: form.nozzleTemp?.min || 200,
                          max: parseInt(e.target.value) || 220,
                        },
                      })
                    }
                    className="field font-mono text-center"
                    placeholder={t('editorTempMax')}
                  />
                </div>
              </div>

              <div>
                <label className="label">{t('editorFieldBedTemp')}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="150"
                    value={form.bedTemp?.min || 50}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        bedTemp: {
                          min: parseInt(e.target.value) || 50,
                          max: form.bedTemp?.max || 60,
                        },
                      })
                    }
                    className="field font-mono text-center"
                    placeholder={t('editorTempMin')}
                  />
                  <span className="text-muted">-</span>
                  <input
                    type="number"
                    min="0"
                    max="150"
                    value={form.bedTemp?.max || 60}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        bedTemp: {
                          min: form.bedTemp?.min || 50,
                          max: parseInt(e.target.value) || 60,
                        },
                      })
                    }
                    className="field font-mono text-center"
                    placeholder={t('editorTempMax')}
                  />
                </div>
              </div>
            </div>

            {/* Estado y notas */}
            <div className="space-y-4">
              <div>
                <label className="label">{t('editorFieldInitialStatus')}</label>
                <div className="grid grid-cols-4 gap-2">
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setForm({ ...form, status: st })}
                      className={`py-2 rounded-xl text-xs font-medium border transition-all ${
                        form.status === st
                          ? 'bg-accent/20 border-accent text-accent-text font-bold'
                          : 'bg-surface-2 border-line text-muted hover:text-text'
                      }`}
                    >
                      {getStatusLabel(st, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">{t('rollDetailWorkshopNotes')}</label>
                <textarea
                  rows={2}
                  value={form.notes || ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="field"
                  placeholder={t('editorNotesPlaceholder')}
                />
              </div>
            </div>

            {/* Barra de confirmación */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-line sticky bottom-0 bg-elevated pb-2">
              <button
                type="button"
                onClick={() => openEditor(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-muted hover:text-text hover:bg-surface-2 transition-colors"
              >
                {t('actionCancel')}
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl text-xs font-semibold bg-accent text-accent-ink hover:bg-accent-strong shadow-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <Check size={16} />
                <span>
                  {editor.mode === 'new'
                    ? t('editorSubmitNew')
                    : editor.mode === 'clone'
                    ? t('editorSubmitClone')
                    : t('editorSubmitEdit')}
                </span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
