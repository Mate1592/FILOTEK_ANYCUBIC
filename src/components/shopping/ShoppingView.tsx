import { paletteColorName } from '../../lib/palette';
import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Plus,
  Check,
  Trash2,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  PackageCheck,
  CheckCircle2,
  Truck,
  Copy,
  Clock,
  DollarSign,
  Palette,
  Minus,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import {
  MATERIALS,
  DEFAULT_CUSTOM_COLORS,
  type Material,
  type CustomColor,
  type ShoppingItem,
  type ProductOrder,
} from '../../shared/types';
import { useStore } from '../../store/useStore';
import { useI18n } from '../../lib/i18n';
import { generatedValue } from '../../shared/i18nCatalog';
import {
  stockLevel,
  uid,
  nowIso,
  todayIso,
  computeBackupRollIds,
  getMaterialLabel,
  fmtMoney,
  fmtDate,
  parsePriceInput,
} from '../../lib/roll';

const QUICK_BRANDS = ['Anycubic', 'Sunlu', 'Bambu Lab', 'Elegoo', 'eSun', 'Creality'];

function getDaysUntil(isoString: string): number {
  const target = new Date(isoString).getTime();
  const now = new Date().getTime();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function ShoppingView() {
  const { lang, t } = useI18n();
  const rolls = useStore((s) => s.rolls);
  const shopping = useStore((s) => s.shopping);
  const orders = useStore((s) => s.orders);
  const currency = useStore((s) => s.settings.currency);
  const lowThreshold = useStore((s) => s.settings.lowThreshold);
  const criticalThreshold = useStore((s) => s.settings.criticalThreshold);
  const defaultDeliveryDays = useStore((s) => s.settings.defaultDeliveryDays);
  const customColors = useStore((s) => s.settings.customColors);
  const upsertShopping = useStore((s) => s.upsertShopping);
  const deleteShopping = useStore((s) => s.deleteShopping);
  const convertShoppingToRoll = useStore((s) => s.convertShoppingToRoll);
  const upsertOrder = useStore((s) => s.upsertOrder);
  const deleteOrder = useStore((s) => s.deleteOrder);
  const markOrderReceived = useStore((s) => s.markOrderReceived);
  const toast = useStore((s) => s.toast);

  const [activeTab, setActiveTab] = useState<'pending' | 'orders' | 'history'>('pending');

  // Estado del formulario para añadir artículos
  const [label, setLabel] = useState('');
  const [labelPreset, setLabelPreset] = useState<CustomColor | null>(null);
  const [material, setMaterial] = useState<Material>('PLA');
  const [brand, setBrand] = useState('Anycubic');
  const [colorHex, setColorHex] = useState('#1f2023');
  const [colorName, setCanonicalColorName] = useState(DEFAULT_CUSTOM_COLORS[0].name);
  const [colorNamePreset, setColorNamePreset] = useState<CustomColor>(DEFAULT_CUSTOM_COLORS[0]);
  // La procedencia del nombre es independiente de la etiqueta libre y del HEX editado.
  const setColorName = (name: string, preset: CustomColor) => {
    setCanonicalColorName(name);
    setColorNamePreset({ ...preset });
  };
  const displayColorName = paletteColorName(colorNamePreset, lang);
  const [qty, setQty] = useState(1);
  const [estimatedPrice, setEstimatedPrice] = useState<string>('');
  const [showForm, setShowForm] = useState(false);

  const userPalette =
    customColors && customColors.length > 0
      ? customColors
      : DEFAULT_CUSTOM_COLORS;

  // Sugerencias de rollos con stock bajo, crítico o agotado que carecen de reserva
  const suggestions = useMemo(() => {
    const existingRollIds = new Set(shopping.map((s) => s.sourceRollId).filter(Boolean));
    const backedUpIds = computeBackupRollIds(rolls, { lowThreshold });
    const thresholds = { lowThreshold, criticalThreshold };
    return rolls.filter((r) => {
      const lvl = stockLevel(r, thresholds);
      const isLow = lvl === 'low' || lvl === 'critical' || lvl === 'empty';
      if (!isLow) return false;
      if (existingRollIds.has(r.id)) return false;
      if (backedUpIds.has(r.id)) return false;
      return true;
    });
  }, [rolls, shopping, lowThreshold, criticalThreshold]);

  const pendingItems = useMemo(() => shopping.filter((s) => !s.done), [shopping]);
  const historyItems = useMemo(() => shopping.filter((s) => s.done), [shopping]);
  const activeOrders = useMemo(() => orders.filter((o) => !o.received), [orders]);

  const totalPendingUnits = useMemo(
    () => pendingItems.reduce((acc, i) => acc + (i.qty || 1), 0),
    [pendingItems]
  );

  const totalEstimatedCost = useMemo(
    () => pendingItems.reduce((acc, i) => acc + (i.estimatedPrice || 0) * (i.qty || 1), 0),
    [pendingItems]
  );

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const finalLabel = label.trim() || `${colorName} (${material})`;
    const priceNum = parsePriceInput(estimatedPrice, lang);

    const item: ShoppingItem = {
      id: uid(),
      label: finalLabel,
      material,
      brand: brand.trim() || (lang === 'de' || lang === 'fr' ? generatedValue('commonGenericBrand', lang) : t('commonGenericBrand')),
      colorHex,
      qty: Math.max(1, qty),
      done: false,
      createdAt: nowIso(),
      sourceRollId: null,
      estimatedPrice: priceNum > 0 ? priceNum : undefined,
    };

    upsertShopping(item);
    toast({
      kind: 'success',
      title: t('shoppingAddedToastTitle'),
      body: t('shoppingCustomAddedBody', { label: item.label, brand: item.brand }),
    });

    setLabel('');
    setLabelPreset(null);
    setEstimatedPrice('');
    setShowForm(false);
  };

  const handleAddSuggestion = (r: (typeof rolls)[0]) => {
    const item: ShoppingItem = {
      id: uid(),
      label: `${r.colorName} (${r.material})`,
      material: r.material,
      brand: r.brand,
      colorHex: r.colorHex,
      qty: 1,
      done: false,
      createdAt: nowIso(),
      sourceRollId: r.id,
      colorName: r.colorName, productId: r.productId,
      estimatedPrice: r.price || undefined,
    };
    upsertShopping(item);
    toast({
      kind: 'success',
      title: t('shoppingSuggestionAddedTitle'),
      body: t('shoppingSuggestionAddedBody', {
        brand: r.brand,
        material: getMaterialLabel(r.material, lang),
        color: r.colorName,
      }),
    });
  };

  const handleToggleDone = (item: ShoppingItem) => {
    upsertShopping({ ...item, done: !item.done });
  };

  const handleQtyChange = (item: ShoppingItem, delta: number) => {
    const next = Math.max(1, (item.qty || 1) + delta);
    upsertShopping({ ...item, qty: next });
  };

  const handleMoveToOrder = async (item: ShoppingItem) => {
    const deliveryDays = defaultDeliveryDays ?? 6;
    const now = new Date();
    const arrivalDate = new Date(now.getTime() + deliveryDays * 86400000);

    const source = item.sourceRollId ? rolls.find(r => r.id === item.sourceRollId) : undefined;
    const storedColor = source?.colorName || item.colorName || item.label;
    const order: ProductOrder = {
      id: uid(),
      productKey: `${item.brand}:::${item.material || 'PLA'}:::${storedColor}`,
      brand: item.brand || (lang === 'de' || lang === 'fr' ? generatedValue('commonGenericBrand', lang) : t('commonGenericBrand')),
      material: item.material || 'PLA',
      colorName: storedColor,
      productId: source?.productId || item.productId,
      unitPrice: item.estimatedPrice ?? source?.price,
      spoolWeight: source?.initialWeight,
      colorHex: item.colorHex || '#1f2023',
      orderedAt: nowIso(),
      expectedArrival: arrivalDate.toISOString(),
      received: false,
    };

    await upsertOrder(order);
    await deleteShopping(item.id);

    toast({
      kind: 'success',
      title: t('shoppingOrderMovedTitle'),
      body: t('shoppingOrderMovedBody', { date: fmtDate(order.expectedArrival, lang) }),
    });
  };

  const handleCopyList = async () => {
    if (pendingItems.length === 0) {
      toast({
        kind: 'info',
        title: t('shoppingCopyEmptyTitle'),
        body: t('shoppingCopyEmptyBody'),
      });
      return;
    }

    const lines = [
      t('shoppingClipboardHeader'),
      t('shoppingClipboardDate', { date: fmtDate(todayIso(), lang) }),
      t(totalPendingUnits === 1 ? 'shoppingClipboardTotalOne' : 'shoppingClipboardTotal', {
        amount: fmtMoney(totalEstimatedCost, currency, lang),
        count: totalPendingUnits,
      }),
      `----------------------------------------`,
      ...pendingItems.map((item, idx) => {
        const costStr = item.estimatedPrice
          ? t('shoppingClipboardEstItem', {
              amount: fmtMoney(item.estimatedPrice * (item.qty || 1), currency, lang),
            })
          : '';
        const matStr = item.material ? getMaterialLabel(item.material, lang) : '';
        return `${idx + 1}. [ ] ${item.qty || 1}x ${item.brand} ${matStr} - ${item.label}${costStr}`;
      }),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast({
        kind: 'success',
        title: t('shoppingCopiedTitle'),
        body: t('shoppingCopiedBody'),
      });
    } catch {
      toast({
        kind: 'error',
        title: t('shoppingCopyErrorTitle'),
        body: t('shoppingCopyErrorBody'),
      });
    }
  };

  const handleClearHistory = () => {
    historyItems.forEach((item) => deleteShopping(item.id));
    toast({
      kind: 'info',
      title: t('shoppingHistoryClearedTitle'),
      body: t('shoppingHistoryClearedBody'),
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 workbench-bg">
      {/* Cabecera e indicadores */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-surface-1 border border-line shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-text">
              <ShoppingCart size={18} />
            </div>
            <div>
              <h1 className="font-display font-extrabold text-xl text-text leading-tight">
                {t('shoppingTitle')}
              </h1>
              <p className="text-xs text-muted">
                {t('shoppingSubtitle')}
              </p>
            </div>
          </div>
        </div>

        {/* Estadísticas y acciones */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-2xl bg-surface-2 border border-line flex items-center gap-2.5">
            <div className="text-left">
              <span className="text-[10px] uppercase font-mono text-faint block leading-none">
                {t('shoppingKpiToBuy')}
              </span>
              <span className="font-mono font-bold text-xs text-text">
                {totalPendingUnits} {t(totalPendingUnits === 1 ? 'spoolUnitOne' : 'spoolUnitMany')}
              </span>
            </div>
          </div>

          {totalEstimatedCost > 0 && (
            <div className="px-3.5 py-2 rounded-2xl bg-surface-2 border border-line flex items-center gap-2.5">
              <div className="text-left">
                <span className="text-[10px] uppercase font-mono text-faint block leading-none">
                  {t('shoppingKpiEstBudget')}
                </span>
                <span className="font-mono font-bold text-xs text-accent-text">
                  {pendingItems.some(i => !i.estimatedPrice) ? t('pricePending') : fmtMoney(totalEstimatedCost, currency, lang)}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleCopyList}
            className="px-3.5 py-2 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-xs font-semibold text-text flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            title={t('shoppingCopyListTitle')}
          >
            <Copy size={14} className="text-accent-text" />
            <span>{t('shoppingCopyListBtn')}</span>
          </button>
        </div>
      </div>

      {/* Navegación por pestañas */}
      <div className="flex items-center justify-between border-b border-line pb-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'pending'
                ? 'bg-accent/15 border border-accent text-accent-text shadow-xs'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            <ShoppingCart size={15} />
            <span>{t('shoppingTabPending')}</span>
            <span
              className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                activeTab === 'pending' ? 'bg-accent text-accent-ink font-bold' : 'bg-surface-3 text-muted'
              }`}
            >
              {pendingItems.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-accent/15 border border-accent text-accent-text shadow-xs'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            <Truck size={15} />
            <span>{t('shoppingTabOrders')}</span>
            {activeOrders.length > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                  activeTab === 'orders' ? 'bg-accent text-accent-ink font-bold' : 'bg-surface-3 text-muted'
                }`}
              >
                {activeOrders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'history'
                ? 'bg-accent/15 border border-accent text-accent-text shadow-xs'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            <CheckCircle2 size={15} />
            <span>{t('shoppingTabHistory')}</span>
            {historyItems.length > 0 && (
              <span className="text-[10px] font-mono text-faint">({historyItems.length})</span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="px-3.5 py-1.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
        >
          <Plus size={14} />
          <span>{showForm ? t('shoppingCloseFormBtn') : t('shoppingAddFilamentBtn')}</span>
        </button>
      </div>

      {/* Aviso de sugerencias, visible solo en la pestaña de pendientes */}
      {activeTab === 'pending' && suggestions.length > 0 && (
        <div className="p-4 rounded-2xl bg-warn-soft border border-warn/30 space-y-3">
          <div className="flex items-center gap-2 text-warn-text">
            <Sparkles size={16} />
            <h3 className="font-display font-bold text-sm">
              {t('shoppingSuggestionsTitle', { count: suggestions.length })}
            </h3>
          </div>
          <p className="text-xs text-warn-text/90">
            {t('shoppingSuggestionsDesc')}
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {suggestions.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleAddSuggestion(r)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-1 border border-warn/40 text-text text-xs hover:border-warn hover:shadow-xs transition-all cursor-pointer"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-line"
                  style={{ backgroundColor: r.colorHex }}
                />
                <span className="font-medium">{r.colorName}</span>
                <span className="text-[10px] text-faint">
                  ({r.brand} {getMaterialLabel(r.material, lang)})
                </span>
                {r.price ? (
                  <span className="font-mono text-[10px] text-accent-text">
                    {fmtMoney(r.price, currency, lang)}
                  </span>
                ) : null}
                <Plus size={13} className="text-warn ml-0.5" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Formulario de nuevo artículo */}
      {showForm && (
        <form
          onSubmit={handleAddCustom}
          className="p-5 rounded-2xl bg-surface-1 border border-accent/40 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b border-line/60 pb-3">
            <span className="font-display font-bold text-sm text-text flex items-center gap-2">
              <Plus size={16} className="text-accent-text" />
              <span>{t('shoppingFormTitle')}</span>
            </span>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-muted hover:text-text cursor-pointer"
            >
              {t('actionCancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="label">{t('shoppingFieldLabel')}</label>
              <input
                type="text"
                value={labelPreset ? paletteColorName(labelPreset, lang) : label}
                title={labelPreset ? label : undefined}
                onChange={(e) => {
                  setLabelPreset(null);
                  setLabel(e.target.value);
                }}
                placeholder={t('shoppingFieldLabelPlaceholder')}
                className="field"
                required
              />
            </div>

            <div>
              <label className="label">{t('dryingColMaterial')}</label>
              <select
                value={material}
                onChange={(e) => setMaterial(e.target.value as Material)}
                className="field"
              >
                {MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {getMaterialLabel(m, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">{t('editorFieldBrand')}</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder={t('shoppingFieldBrandPlaceholder')}
                className="field"
              />
            </div>
          </div>

          {/* Botones rápidos de marcas */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted mr-1">{t('shoppingQuickBrands')}</span>
            {QUICK_BRANDS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBrand(b)}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-md border transition-all cursor-pointer ${
                  brand === b
                    ? 'bg-accent/20 border-accent text-accent-text font-bold'
                    : 'bg-surface-2 border-line text-muted hover:text-text'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          {/* Selección de color y paleta */}
          <div className="p-3 rounded-xl bg-surface-2/60 border border-line space-y-2">
            <div className="flex items-center justify-between">
              <label className="label mb-0">{t('shoppingFieldColor')}</label>
              <span className="text-[11px] text-muted font-mono">{displayColorName} ({colorHex})</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="swatch"
                  title={t('colorPickerTitle')}
                />
                <input
                  type="text"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="field font-mono text-xs uppercase w-24"
                  placeholder="#RRGGBB"
                />
              </div>

              {/* Muestras de la paleta */}
              <div className="flex flex-wrap gap-1.5 items-center flex-1">
                {userPalette.map((p) => (
                  <button
                    key={p.id || p.hex}
                    type="button"
                    onClick={() => {
                      setColorHex(p.hex);
                      setColorName(p.name, p);
                      if (!label.trim()) {
                        setLabel(p.name);
                        setLabelPreset({ ...p });
                      }
                    }}
                    className={`w-6 h-6 rounded-md border transition-all hover:scale-110 cursor-pointer ${
                      colorHex.toLowerCase() === p.hex.toLowerCase()
                        ? 'border-accent ring-2 ring-accent/50 scale-105'
                        : 'border-line'
                    }`}
                    style={{ backgroundColor: p.hex }}
                    title={`${paletteColorName(p, lang)} (${p.hex})`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Cantidad y precio estimado */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="label">{t('shoppingFieldQty')}</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-text cursor-pointer"
                >
                  <Minus size={14} />
                </button>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="field text-center font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-text cursor-pointer"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div>
              <label className="label">{t('shoppingFieldEstPrice', { currency })}</label>
              <input
                type="text"
                value={estimatedPrice}
                onChange={(e) => setEstimatedPrice(e.target.value)}
                placeholder={t('shoppingFieldEstPricePlaceholder')}
                className="field font-mono"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong font-semibold text-xs transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus size={16} />
                <span>{t('shoppingFormSubmitBtn')}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 1: POR COMPRAR */}
      {activeTab === 'pending' && (
        <div className="space-y-2.5">
          {pendingItems.length === 0 ? (
            <div className="p-12 rounded-3xl bg-surface-1 border border-dashed border-line text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2 flex items-center justify-center mx-auto text-muted">
                <ShoppingCart size={24} />
              </div>
              <div className="space-y-1">
                <p className="font-display font-bold text-sm text-text">{t('shoppingEmptyPendingTitle')}</p>
                <p className="text-xs text-muted max-w-md mx-auto">
                  {t('shoppingEmptyPendingDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="px-4 py-2 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong text-xs font-semibold inline-flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              >
                <Plus size={14} />
                <span>{t('shoppingEmptyPendingBtn')}</span>
              </button>
            </div>
          ) : (
            pendingItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl bg-surface-1 border border-line hover:border-line-strong transition-all shadow-xs gap-3 group"
              >
                {/* Izquierda: muestra de color y detalles */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(item)}
                    className="w-5 h-5 rounded-lg border border-line hover:border-accent flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                    title={t('shoppingMarkDoneTitle')}
                  >
                    {item.done && <Check size={13} strokeWidth={3} className="text-accent-text" />}
                  </button>

                  <div className="relative shrink-0">
                    <span
                      className="w-6 h-6 rounded-lg border border-line block shadow-2xs"
                      style={{ backgroundColor: item.colorHex || '#1f2023' }}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-sm text-text truncate">
                        {item.label}
                      </span>
                      {item.material && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface-2 border border-line text-muted">
                          {getMaterialLabel(item.material, lang)}
                        </span>
                      )}
                      {item.brand && (
                        <span className="text-[11px] font-medium text-faint">
                          {item.brand}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted mt-0.5">
                      {item.estimatedPrice ? (
                        <span className="font-mono text-accent-text font-medium">
                          {fmtMoney(item.estimatedPrice * (item.qty || 1), currency, lang)}
                          {(item.qty || 1) > 1 && (
                            <span className="text-faint text-[10px] ml-1">
                              {t('shoppingEachPrice', { price: fmtMoney(item.estimatedPrice, currency, lang) })}
                            </span>
                          )}
                        </span>
                      ) : null}
                      <span className="text-[11px] text-faint">
                        {t('shoppingAddedDate', { date: fmtDate(item.createdAt, lang) })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Derecha: cantidad, conversión a rollo, pedido y eliminación */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  {/* Controles de cantidad */}
                  <div className="flex items-center gap-1 bg-surface-2 p-0.5 rounded-xl border border-line">
                    <button
                      type="button"
                      onClick={() => handleQtyChange(item, -1)}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-muted hover:text-text hover:bg-surface-3 transition-colors cursor-pointer"
                      title={t('shoppingQtyDecreaseTitle')}
                    >
                      <Minus size={12} />
                    </button>
                    <span className="font-mono font-bold text-xs px-2 text-text">
                      {item.qty || 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQtyChange(item, 1)}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-muted hover:text-text hover:bg-surface-3 transition-colors cursor-pointer"
                      title={t('shoppingQtyIncreaseTitle')}
                    >
                      <Plus size={12} />
                    </button>
                  </div>

                  {/* Pasar a pedidos */}
                  <button
                    type="button"
                    onClick={() => handleMoveToOrder(item)}
                    className="px-2.5 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-text text-xs font-medium border border-line flex items-center gap-1.5 transition-all cursor-pointer"
                    title={t('shoppingMoveToOrderTitle')}
                  >
                    <Truck size={13} className="text-accent-text" />
                    <span className="hidden sm:inline">{t('shoppingMoveToOrderBtn')}</span>
                  </button>

                  {/* Al recibirlo en el taller, siempre se crea un rollo sellado en el inventario. */}
                  <button
                    type="button"
                    onClick={() => convertShoppingToRoll(item)}
                    className="px-3 py-1.5 rounded-xl bg-ok/15 hover:bg-ok/25 text-ok-text border border-ok/30 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                    title={t('shoppingReceiveToShelfTitle')}
                  >
                    <PackageCheck size={14} />
                    <span>{t('shoppingReceiveToShelfBtn')}</span>
                  </button>

                  {/* Eliminar */}
                  <button
                    type="button"
                    onClick={() => deleteShopping(item.id)}
                    className="p-1.5 rounded-lg text-faint hover:text-crit-text hover:bg-surface-2 transition-colors cursor-pointer"
                    title={t('shoppingDeleteItemTitle')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: PEDIDOS EN CAMINO */}
      {activeTab === 'orders' && (
        <div className="space-y-3">
          {activeOrders.length === 0 ? (
            <div className="p-12 rounded-3xl bg-surface-1 border border-dashed border-line text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2 flex items-center justify-center mx-auto text-muted">
                <Truck size={24} />
              </div>
              <div className="space-y-1">
                <p className="font-display font-bold text-sm text-text">{t('shoppingEmptyOrdersTitle')}</p>
                <p className="text-xs text-muted max-w-md mx-auto">
                  {t('shoppingEmptyOrdersDesc')}
                </p>
              </div>
            </div>
          ) : (
            activeOrders.map((order) => {
              const daysLeft = getDaysUntil(order.expectedArrival);
              const isUrgent = daysLeft <= 1;

              return (
                <div
                  key={order.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl bg-surface-1 border border-line hover:border-line-strong transition-all shadow-xs gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg border border-line shrink-0 shadow-2xs"
                      style={{ backgroundColor: order.colorHex || '#1f2023' }}
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-sm text-text truncate">
                          {order.colorName}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface-2 border border-line text-muted">
                          {getMaterialLabel(order.material, lang)}
                        </span>
                        <span className="text-[11px] font-medium text-faint">
                          {order.brand}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-muted mt-1">
                        <span className="flex items-center gap-1">
                          <Clock size={12} className="text-faint" />
                          <span>{t('shoppingOrderedDate', { date: fmtDate(order.orderedAt, lang) })}</span>
                        </span>
                        <span>·</span>
                        <span className="font-medium text-text">
                          {t('shoppingEstArrivalDate', { date: fmtDate(order.expectedArrival, lang) })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                    {/* Indicador de tiempo restante */}
                    <div
                      className={`px-3 py-1 rounded-xl font-mono text-xs font-bold border ${
                        daysLeft < 0
                          ? 'bg-crit/15 border-crit/30 text-crit-text'
                          : daysLeft === 0
                          ? 'bg-accent/20 border-accent/40 text-accent-text animate-pulse'
                          : 'bg-surface-2 border-line text-muted'
                      }`}
                    >
                      {daysLeft < 0
                        ? t('shoppingOrderDelayed', { days: Math.abs(daysLeft) })
                        : daysLeft === 0
                        ? t('shoppingOrderArrivesToday')
                        : t(daysLeft === 1 ? 'shoppingOrderArrivesInOne' : 'shoppingOrderArrivesIn', {
                            days: daysLeft,
                          })}
                    </div>

                    {/* Recibido en taller */}
                    <button
                      type="button"
                      onClick={() => markOrderReceived(order)}
                      className="px-3.5 py-1.5 rounded-xl bg-ok/15 hover:bg-ok/25 text-ok-text border border-ok/30 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                      title={t('shoppingOrderReceiveTitle')}
                    >
                      <PackageCheck size={14} />
                      <span>{t('shoppingReceiveToShelfBtn')}</span>
                    </button>

                    {/* Eliminar pedido */}
                    <button
                      type="button"
                      onClick={() => deleteOrder(order.id)}
                      className="p-1.5 rounded-lg text-faint hover:text-crit-text hover:bg-surface-2 transition-colors cursor-pointer"
                      title={t('shoppingOrderDeleteTitle')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: COMPRADOS / HISTORIAL */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t('shoppingHistorySubtitle')}</span>
            {historyItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="text-faint hover:text-crit-text flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Trash2 size={12} />
                <span>{t('shoppingClearHistoryBtn')}</span>
              </button>
            )}
          </div>

          {historyItems.length === 0 ? (
            <div className="p-12 rounded-3xl bg-surface-1 border border-dashed border-line text-center text-xs text-faint">
              {t('shoppingEmptyHistory')}
            </div>
          ) : (
            historyItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-surface-2/40 border border-line text-faint gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(item)}
                    className="w-5 h-5 rounded-lg bg-ok border border-ok text-white flex items-center justify-center shrink-0 cursor-pointer"
                    title={t('shoppingUncheckHistoryTitle')}
                  >
                    <Check size={13} strokeWidth={3} />
                  </button>

                  <span
                    className="w-5 h-5 rounded-md border border-line opacity-60 shrink-0"
                    style={{ backgroundColor: item.colorHex || '#1f2023' }}
                  />

                  <div className="min-w-0">
                    <span className="text-xs line-through block truncate">
                      {item.qty || 1}x {item.brand} {item.material ? getMaterialLabel(item.material, lang) : ''} · {item.label}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => convertShoppingToRoll(item)}
                    className="px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-3 text-text text-xs font-medium border border-line flex items-center gap-1 transition-all cursor-pointer"
                    title={t('shoppingHistoryAddToShelfTitle')}
                  >
                    <PackageCheck size={12} className="text-accent-text" />
                    <span>{t('shoppingHistoryAddToShelfBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteShopping(item.id)}
                    className="p-1 rounded-md text-faint hover:text-crit-text transition-colors cursor-pointer"
                    title={t('shoppingDeleteItemTitle')}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
