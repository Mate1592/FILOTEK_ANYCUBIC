import React, { useCallback, useMemo } from 'react';
import {
  Package,
  Scale,
  DollarSign,
  TrendingUp,
  Flame,
  Award,
  Hourglass,
} from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useI18n } from '../../lib/i18n';
import { fmtG, fmtMoney, fmtMoney4, fmtNum, costPerGram, getMaterialLabel } from '../../lib/roll';
import { DonutChart, type DonutSegment } from './DonutChart';
import { TreemapChart } from './TreemapChart';
import { ConsumptionChart } from './ConsumptionChart';
import { AnimatedNumber } from '../spool/AnimatedNumber';

const MATERIAL_COLORS: Record<string, string> = {
  PLA: '#38bdf8',
  'PLA+': '#0284c7',
  PETG: '#10b981',
  ABS: '#f59e0b',
  ASA: '#ec4899',
  TPU: '#84cc16',
  Nylon: '#8b5cf6',
  PC: '#f43f5e',
  HIPS: '#64748b',
  PVA: '#a855f7',
  'PLA-CF': '#334155',
  Otro: '#94a3b8',
};

const BRAND_PALETTE = [
  '#b9ec4a',
  '#38bdf8',
  '#f59e0b',
  '#a855f7',
  '#f43f5e',
  '#10b981',
  '#ec4899',
  '#06b6d4',
  '#84cc16',
  '#e2e8f0',
];

export function StatsView() {
  const { lang, t } = useI18n();
  const rolls = useStore((s) => s.rolls);
  const usage = useStore((s) => s.usage);
  const currency = useStore((s) => s.settings.currency);

  const fmtInt = useCallback((v: number) => fmtNum(v, lang), [lang]);
  const fmtGCb = useCallback((v: number) => fmtG(v, lang), [lang]);
  const fmtMoneyCb = useCallback((v: number) => fmtMoney(v, currency, lang), [currency, lang]);

  // Estadísticas principales
  const totalRolls = rolls.length;
  const totalGrams = useMemo(() => rolls.reduce((acc, r) => acc + r.remainingWeight, 0), [rolls]);
  const totalValue = useMemo(() => {
    return rolls.reduce((acc, r) => {
      const frac = r.initialWeight > 0 ? r.remainingWeight / r.initialWeight : 0;
      return acc + r.price * frac;
    }, 0);
  }, [rolls]);

  const avgCostPerGram = useMemo(() => {
    let sumCost = 0;
    let count = 0;
    rolls.forEach((r) => {
      if (r.initialWeight > 0 && r.price > 0) {
        sumCost += costPerGram(r);
        count++;
      }
    });
    return count > 0 ? sumCost / count : 0;
  }, [rolls]);

  // Distribución por material
  const materialData: DonutSegment[] = useMemo(() => {
    const map = new Map<string, number>();
    rolls.forEach((r) => {
      map.set(r.material, (map.get(r.material) || 0) + r.remainingWeight);
    });
    return Array.from(map.entries())
      .map(([mat, grams]) => ({
        id: mat,
        label: getMaterialLabel(mat, lang),
        value: grams,
        color: MATERIAL_COLORS[mat] || '#94a3b8',
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [rolls, lang]);

  // Distribución por marca
  const brandData: DonutSegment[] = useMemo(() => {
    const map = new Map<string, number>();
    rolls.forEach((r) => {
      map.set(r.brand, (map.get(r.brand) || 0) + r.remainingWeight);
    });
    return Array.from(map.entries())
      .map(([brand, grams], idx) => ({
        id: brand,
        label: brand,
        value: grams,
        color: BRAND_PALETTE[idx % BRAND_PALETTE.length],
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [rolls]);

  // Rollos más utilizados
  const mostUsed = useMemo(() => {
    const map = new Map<string, number>();
    usage.forEach((u) => {
      map.set(u.rollId, (map.get(u.rollId) || 0) + u.grams);
    });
    return Array.from(map.entries())
      .map(([rollId, grams]) => ({
        roll: rolls.find((r) => r.id === rollId),
        grams,
      }))
      .filter((x): x is { roll: (typeof rolls)[0]; grams: number } => Boolean(x.roll))
      .sort((a, b) => b.grams - a.grams)
      .slice(0, 5);
  }, [rolls, usage]);

  // Estimación de impresiones y días restantes según el consumo en 30 días
  const projections = useMemo(() => {
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 86400000;
    const recentUsageByRoll = new Map<string, number>();

    usage.forEach((u) => {
      const t = new Date(u.at).getTime();
      if (t >= thirtyDaysAgo) {
        recentUsageByRoll.set(u.rollId, (recentUsageByRoll.get(u.rollId) || 0) + u.grams);
      }
    });

    return rolls
      .filter((r) => r.remainingWeight > 0)
      .map((r) => {
        const gramsMonth = recentUsageByRoll.get(r.id) || 0;
        const dailyRate = gramsMonth / 30; // g/día
        const daysLeft = dailyRate > 0 ? Math.round(r.remainingWeight / dailyRate) : null;
        return {
          roll: r,
          dailyRate,
          daysLeft,
        };
      })
      .filter((p) => p.daysLeft !== null && p.daysLeft < 60)
      .sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999))
      .slice(0, 5);
  }, [rolls, usage]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 workbench-bg">
      {/* Fila de indicadores */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-surface-1 border border-line shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-accent-text">
            <Package size={20} />
          </div>
          <div>
            <span className="text-[11px] font-mono text-muted uppercase tracking-wider block">
              {t('statsKpiTotalSpools')}
            </span>
            <div className="text-xl font-mono font-bold text-text tabular">
              <AnimatedNumber value={totalRolls} format={fmtInt} />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-1 border border-line shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ok">
            <Scale size={20} />
          </div>
          <div>
            <span className="text-[11px] font-mono text-muted uppercase tracking-wider block">
              {t('rollDetailAvailableFilament')}
            </span>
            <div className="text-xl font-mono font-bold text-text tabular">
              <AnimatedNumber value={totalGrams} format={fmtGCb} />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-1 border border-line shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-warn">
            <DollarSign size={20} />
          </div>
          <div>
            <span className="text-[11px] font-mono text-muted uppercase tracking-wider block">
              {t('statsKpiInventoryValue')}
            </span>
            <div className="text-xl font-mono font-bold text-text tabular">
              <AnimatedNumber
                value={totalValue}
                format={fmtMoneyCb}
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-1 border border-line shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-faint">
            <TrendingUp size={20} />
          </div>
          <div>
            <span className="text-[11px] font-mono text-muted uppercase tracking-wider block">
              {t('statsKpiAvgCostPerGram')}
            </span>
            <div className="text-xl font-mono font-bold text-text tabular">
              {fmtMoney4(avgCostPerGram, currency, lang)}
            </div>
          </div>
        </div>
      </div>

      {/* Gráficos circulares interactivos por material y marca */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs flex flex-col items-center">
          <h3 className="font-display font-bold text-base text-text mb-2 self-start">
            {t('statsChartByMaterialTitle')}
          </h3>
          <DonutChart data={materialData} title={t('statsChartByMaterialSubtitle')} />
        </div>

        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs flex flex-col items-center">
          <h3 className="font-display font-bold text-base text-text mb-2 self-start">
            {t('statsChartByBrandTitle')}
          </h3>
          <DonutChart data={brandData} title={t('statsChartByBrandSubtitle')} />
        </div>
      </div>

      {/* Mapa de árbol: material → marca → rollo */}
      <TreemapChart rolls={rolls} />

      {/* Evolución del consumo */}
      <ConsumptionChart usage={usage} />

      {/* Clasificaciones y proyecciones */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Rollos más utilizados */}
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-accent-text" />
            <h3 className="font-display font-bold text-base text-text">
              {t('statsTopSpoolsTitle')}
            </h3>
          </div>

          {mostUsed.length === 0 ? (
            <p className="text-xs text-faint py-4">{t('statsTopSpoolsEmpty')}</p>
          ) : (
            <div className="space-y-2">
              {mostUsed.map(({ roll, grams }, i) => (
                <div
                  key={roll.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-surface-2/60 border border-line text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-surface-1 border border-line flex items-center justify-center font-mono font-bold text-[10px] text-muted">
                      #{i + 1}
                    </span>
                    <span
                      className="w-3 h-3 rounded-full border border-line"
                      style={{ backgroundColor: roll.colorHex }}
                    />
                    <div>
                      <span className="font-medium text-text block truncate max-w-[150px]">
                        {roll.colorName}
                      </span>
                      <span className="text-[10px] text-faint">
                        {roll.brand} · {getMaterialLabel(roll.material, lang)}
                      </span>
                    </div>
                  </div>

                  <span className="font-mono font-bold text-accent-text tabular">
                    {fmtG(grams, lang)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Proyecciones */}
        <div className="p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Hourglass size={18} className="text-warn" />
            <h3 className="font-display font-bold text-base text-text">
              {t('statsProjectionsTitle')}
            </h3>
          </div>

          {projections.length === 0 ? (
            <p className="text-xs text-faint py-4">
              {t('statsProjectionsEmpty')}
            </p>
          ) : (
            <div className="space-y-2">
              {projections.map(({ roll, daysLeft, dailyRate }) => (
                <div
                  key={roll.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-surface-2/60 border border-line text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full border border-line"
                      style={{ backgroundColor: roll.colorHex }}
                    />
                    <div>
                      <span className="font-medium text-text block truncate max-w-[150px]">
                        {roll.colorName}
                      </span>
                      <span className="text-[10px] text-faint">
                        {t('statsProjectionRate', {
                          grams: fmtG(roll.remainingWeight, lang),
                          rate: fmtNum(dailyRate, 1, lang),
                        })}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`font-mono font-bold px-2 py-0.5 rounded-md ${
                      (daysLeft ?? 99) <= 7
                        ? 'bg-crit-soft text-crit-text'
                        : 'bg-warn-soft text-warn-text'
                    }`}
                  >
                    {(daysLeft ?? 0) === 1
                      ? t('statsDaysApproxOne', { count: 1 })
                      : t('statsDaysApprox', { count: daysLeft ?? 0 })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
