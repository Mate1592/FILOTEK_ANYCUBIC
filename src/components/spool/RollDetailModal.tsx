import { motion, AnimatePresence } from 'motion/react';
import React, { useState } from 'react';
import {
  X,
  Edit3,
  Copy,
  Trash2,
  Calendar,
  DollarSign,
  Thermometer,
  Layers,
  MapPin,
  Clock,
  RotateCcw,
  Plus,
  Minus,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ArrowRight,
  Store,
  ExternalLink,
  Truck,
  Calculator,
  ShoppingCart,
} from 'lucide-react';
import type { Roll, RollStatus } from '../../shared/types';
import { useStore } from '../../store/useStore';
import { useI18n } from '../../lib/i18n';
import { useBackdropClose } from '../../lib/modalBackdrop';
import { usageDisplayNote } from '../../lib/jobDisplayName';
import {
  getFinishLabel,
  getMaterialLabel,
  getStatusLabel,
  costPerGram,
  fmtCostPerGram,
  fmtDate,
  fmtG,
  fmtMoney,
  fmtNum,
  fmtRelative,
  pctRemaining,
  stockLevel,
  uid,
  nowIso,
} from '../../lib/roll';
import { Spool } from './Spool';
import { InteractiveSpool3D } from '../spool3d/InteractiveSpool3D';
import { GaugeRing } from './GaugeRing';
import { CapacityBar } from './CapacityBar';
import { AnimatedNumber } from './AnimatedNumber';

interface RollDetailModalProps {
  roll: Roll | null;
  onClose: () => void;
  onOpenQuickUse: (roll: Roll) => void;
}

export function RollDetailModal({ roll, onClose, onOpenQuickUse }: RollDetailModalProps) {
  const { lang, t } = useI18n();
  const currency = useStore((s) => s.settings.currency);
  const lowThreshold = useStore((s) => s.settings.lowThreshold);
  const criticalThreshold = useStore((s) => s.settings.criticalThreshold);
  const allUsage = useStore((s) => s.usage);
  const usage = React.useMemo(() => allUsage.filter((u) => u.rollId === roll?.id), [allUsage, roll?.id]);
  const undoUse = useStore((s) => s.undoUse);
  const openEditor = useStore((s) => s.openEditor);
  const duplicate = useStore((s) => s.duplicate);
  const deleteRoll = useStore((s) => s.deleteRoll);
  const setStatus = useStore((s) => s.setStatus);
  const moveRoll = useStore((s) => s.moveRoll);
  const openToolsWithDraft = useStore((s) => s.openToolsWithDraft);
  const upsertShopping = useStore((s) => s.upsertShopping);
  const toast = useStore((s) => s.toast);

  const [isEditingLoc, setIsEditingLoc] = useState(false);
  const [newLoc, setNewLoc] = useState('');

  const backdropProps = useBackdropClose(onClose);

  if (!roll) return null;

  const pct = pctRemaining(roll);
  const level = stockLevel(roll, { lowThreshold, criticalThreshold });
  const cpg = costPerGram(roll);
  const fraction = roll.initialWeight > 0 ? roll.remainingWeight / roll.initialWeight : 0;

  const handleSaveLoc = (e: React.FormEvent) => {
    e.preventDefault();
    moveRoll(roll.id, newLoc);
    setIsEditingLoc(false);
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto"
        {...backdropProps}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="relative w-full max-w-3xl rounded-3xl bg-elevated border border-line shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Barra superior de acciones */}
          <div className="flex items-center justify-between p-5 border-b border-line bg-surface-1/50 sticky top-0 z-20">
            <div className="flex items-center gap-3">
              <span
                className="w-4 h-4 rounded-full border border-line shadow-xs"
                style={{ backgroundColor: roll.colorHex }}
              />
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-muted font-semibold">
                  {roll.brand} · {getMaterialLabel(roll.material, lang)} · {roll.diameter}mm
                </span>
                <h2 className="font-display font-bold text-xl text-text">
                  {roll.colorName}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openEditor({ mode: 'edit', id: roll.id });
                }}
                className="p-2 rounded-xl text-muted hover:text-text hover:bg-surface-2 transition-colors border border-line"
                title={t('rollDetailEditTitle')}
              >
                <Edit3 size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  upsertShopping({
                    id: uid(),
                    label: `${roll.colorName} (${getMaterialLabel(roll.material, lang)})`,
                    material: roll.material,
                    brand: roll.brand,
                    colorHex: roll.colorHex,
                    qty: 1,
                    done: false,
                    createdAt: nowIso(),
                    sourceRollId: roll.id,
                    colorName: roll.colorName, productId: roll.productId,
                    estimatedPrice: roll.price,
                  });
                  toast({
                    kind: 'success',
                    title: t('shoppingAddedToastTitle'),
                    body: t('shoppingAddedToastBody', {
                      brand: roll.brand,
                      material: getMaterialLabel(roll.material, lang),
                      color: roll.colorName,
                    }),
                  });
                }}
                className="p-2 rounded-xl text-muted hover:text-text hover:bg-surface-2 transition-colors border border-line"
                title={t('rollDetailAddShoppingTitle')}
              >
                <ShoppingCart size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  duplicate(roll.id);
                  onClose();
                }}
                className="p-2 rounded-xl text-muted hover:text-text hover:bg-surface-2 transition-colors border border-line"
                title={t('rollDetailDuplicateTitle')}
              >
                <Copy size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteRoll(roll.id);
                  onClose();
                }}
                className="p-2 rounded-xl text-crit-text hover:bg-crit-soft transition-colors border border-line"
                title={t('rollDetailDeleteTitle')}
              >
                <Trash2 size={16} />
              </button>
              <div className="w-[1px] h-6 bg-line mx-1" />
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-faint hover:text-text hover:bg-surface-2 transition-colors"
                title={t('modalCloseEscTitle')}
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Contenido del diálogo */}
          <div className="overflow-y-auto p-6 space-y-6">
            {/* Vista del rollo e indicador circular */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center p-6 rounded-2xl bg-surface-2/40 border border-line">
              <div className="flex flex-col items-center justify-center relative">
                <div className="w-56 h-56 relative drop-shadow-xl">
                  <InteractiveSpool3D
                    color={roll.colorHex}
                    finish={roll.finish}
                    fraction={fraction}
                    level={level}
                    className="w-full h-full"
                  />
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-muted font-medium">
                  <span>{t('rollDetailFinishLabel', { finish: getFinishLabel(roll.finish, lang) })}</span>
                  <span>•</span>
                  <span>{t('rollDetailColorLabel', { hex: roll.colorHex })}</span>
                </div>
              </div>

              {/* Indicadores de consumo y valores actuales */}
              <div className="space-y-4">
                <div className="flex items-center gap-4 p-4 rounded-xl bg-surface-1 border border-line shadow-xs">
                  <div className="relative w-18 h-18 flex items-center justify-center shrink-0">
                    <GaugeRing percent={pct} level={level} size={70} strokeWidth={6.5} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-sm font-bold text-text tabular">
                        <AnimatedNumber value={Math.round(pct)} />%
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-mono text-muted uppercase tracking-wider block">
                      {t('rollDetailAvailableFilament')}
                    </span>
                    <div className="text-2xl font-mono font-bold text-text tabular">
                      <AnimatedNumber value={roll.remainingWeight} /> g
                    </div>
                    <span className="text-xs text-faint">
                      {t('rollDetailOfInitialNet', { grams: fmtG(roll.initialWeight, lang) })}
                    </span>
                  </div>
                </div>

                <CapacityBar
                  remaining={roll.remainingWeight}
                  initial={roll.initialWeight}
                  percent={pct}
                  level={level}
                />

                {/* Acción principal */}
                <button
                  type="button"
                  onClick={() => onOpenQuickUse(roll)}
                  className="w-full py-2.5 px-4 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 active:scale-98 cursor-pointer"
                >
                  <Minus size={16} />
                  <span>{t('rollDetailLogPrintBtn')}</span>
                </button>

                <button
                  type="button"
                  data-testid="roll-detail-quote-btn"
                  onClick={() => {
                    onClose();
                    openToolsWithDraft({
                      tab: 'quote',
                      source: 'roll',
                      rollId: roll.id,
                    });
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-surface-1 hover:bg-surface-2 border border-line text-text font-medium text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calculator size={14} className="text-accent-text" />
                  <span>{t('rollDetailCalcCostBtn')}</span>
                </button>
              </div>
            </div>

            {/* Especificaciones técnicas y detalles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-surface-1 border border-line">
                <div className="flex items-center gap-1.5 text-muted text-xs mb-1">
                  <Thermometer size={14} className="text-accent-text" />
                  <span>{t('dryingColNozzle')}</span>
                </div>
                <div className="font-mono text-sm font-semibold text-text">
                  {roll.nozzleTemp.min}° - {roll.nozzleTemp.max}°C
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-1 border border-line">
                <div className="flex items-center gap-1.5 text-muted text-xs mb-1">
                  <Layers size={14} className="text-warn" />
                  <span>{t('dryingColBed')}</span>
                </div>
                <div className="font-mono text-sm font-semibold text-text">
                  {roll.bedTemp.min}° - {roll.bedTemp.max}°C
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-1 border border-line">
                <div className="flex items-center gap-1.5 text-muted text-xs mb-1">
                  <DollarSign size={14} className="text-ok" />
                  <span>{t('rollDetailCostPerGram')}</span>
                </div>
                <div className="font-mono text-sm font-semibold text-text">
                  {fmtCostPerGram(cpg, currency, lang)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-1 border border-line">
                <div className="flex items-center gap-1.5 text-muted text-xs mb-1">
                  <Calendar size={14} className="text-faint" />
                  <span>{t('rollDetailPurchased')}</span>
                </div>
                <div className="font-mono text-sm font-semibold text-text">
                  {fmtDate(roll.purchaseDate, lang)}
                </div>
              </div>
            </div>

            {/* Tienda, compra y envío */}
            <div className="p-4 rounded-2xl bg-surface-1 border border-line space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-muted uppercase tracking-wider flex items-center gap-1.5 font-semibold">
                  <Store size={14} className="text-accent-text" />
                  <span>{t('rollDetailPurchaseAndSupplier')}</span>
                </span>
                {roll.store && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-2 text-text border border-line">
                    {roll.store}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-surface-2/60 border border-line/60">
                  <span className="text-faint text-[10px] block uppercase font-mono">{t('rollDetailSpoolPrice')}</span>
                  <span className="font-mono font-bold text-text text-sm">
                    {roll.price > 0 ? fmtMoney(roll.price, currency, lang) : t('pricePending')}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-surface-2/60 border border-line/60">
                  <span className="text-faint text-[10px] block uppercase font-mono">{t('rollDetailShippingAndTax')}</span>
                  <span className="font-mono font-medium text-text">
                    {(roll.shippingCost || 0) + (roll.taxCost || 0) > 0
                      ? fmtMoney((roll.shippingCost || 0) + (roll.taxCost || 0), currency, lang)
                      : t('rollDetailIncluded')}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-surface-2/60 border border-line/60">
                  <span className="text-faint text-[10px] block uppercase font-mono">{t('rollDetailDeliveryTime')}</span>
                  <span className="font-mono font-medium text-text flex items-center gap-1">
                    <Truck size={12} className="text-muted" />
                    <span>
                      {t((roll.deliveryDays ?? 6) === 1 ? 'daysCountOne' : 'daysCount', {
                        count: roll.deliveryDays ?? 6,
                      })}
                    </span>
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-surface-2/60 border border-line/60 flex flex-col justify-center">
                  <span className="text-faint text-[10px] block uppercase font-mono mb-1">{t('rollDetailPurchaseLink')}</span>
                  {roll.productUrl ? (
                    <a
                      href={roll.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-accent-text hover:underline font-medium truncate"
                    >
                      <span>{t('rollDetailViewProduct')}</span>
                      <ExternalLink size={11} className="shrink-0" />
                    </a>
                  ) : (
                    <span className="text-faint italic text-[11px]">{t('rollDetailNotConfigured')}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Estado y ubicación */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Selector de estado */}
              <div className="p-4 rounded-xl bg-surface-1 border border-line space-y-2">
                <label className="label">{t('rollDetailStatusLabel')}</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['sealed', 'in_use', 'dry', 'empty'] as RollStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(roll.id, st)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        roll.status === st
                          ? 'bg-accent/20 border-accent text-accent-text font-bold'
                          : 'bg-surface-2 border-line text-muted hover:text-text'
                      }`}
                    >
                      {getStatusLabel(st, lang)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editor de ubicación */}
              <div className="p-4 rounded-xl bg-surface-1 border border-line space-y-2">
                <div className="flex items-center justify-between">
                  <label className="label">{t('rollDetailLocationLabel')}</label>
                  {!isEditingLoc && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewLoc(roll.location);
                        setIsEditingLoc(true);
                      }}
                      className="text-xs text-accent-text hover:underline"
                    >
                      {t('actionChange')}
                    </button>
                  )}
                </div>

                {isEditingLoc ? (
                  <form onSubmit={handleSaveLoc} className="flex gap-2">
                    <input
                      type="text"
                      value={newLoc}
                      onChange={(e) => setNewLoc(e.target.value)}
                      placeholder={t('rollDetailLocationPlaceholder')}
                      className="field text-xs h-8"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-lg bg-accent text-accent-ink text-xs font-semibold"
                    >
                      {t('actionSave')}
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-surface-2 border border-line text-xs font-medium text-text">
                    <MapPin size={14} className="text-accent-text shrink-0" />
                    <span>{roll.location || t('rollDetailNoLocation')}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Notas, si las hay */}
            {roll.notes && (
              <div className="p-4 rounded-xl bg-surface-1 border border-line">
                <span className="text-[11px] font-mono text-muted uppercase tracking-wider block mb-1">
                  {t('rollDetailWorkshopNotes')}
                </span>
                <p className="text-xs text-text leading-relaxed whitespace-pre-wrap">
                  {roll.notes}
                </p>
              </div>
            )}

            {/* Historial de consumo */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-text flex items-center gap-2">
                  <Clock size={16} className="text-muted" />
                  <span>{t('rollDetailUsageHistory', { count: usage.length })}</span>
                </span>
                <span className="text-xs text-faint font-mono">
                  {t('rollDetailTotalConsumed', { grams: fmtG(roll.initialWeight - roll.remainingWeight, lang) })}
                </span>
              </div>

              {usage.length === 0 ? (
                <div className="p-6 rounded-xl bg-surface-1 border border-dashed border-line text-center text-xs text-faint">
                  {t('rollDetailNoUsage')}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {[...usage].reverse().map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-surface-1 border border-line text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-crit-text bg-crit-soft px-2 py-0.5 rounded text-[11px]">
                          -{fmtNum(entry.grams, Number.isInteger(entry.grams) ? 0 : 1, lang)}g
                        </span>
                        <div>
                          <span className="text-text font-medium block">
                            {usageDisplayNote(entry, lang) || t('rollDetailPrintNoNote')}
                          </span>
                          <span className="text-[10px] text-faint">
                            {fmtRelative(entry.at, lang)} ({fmtDate(entry.at, lang)})
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => undoUse(entry.id)}
                        className="p-1 rounded-md text-faint hover:text-crit-text hover:bg-surface-2 transition-colors"
                        title={t('rollDetailUndoUsageTitle')}
                      >
                        <RotateCcw size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
