import React, { useMemo, useState } from 'react';
import { area, line, curveMonotoneX } from 'd3-shape';
import type { UsageEntry } from '../../shared/types';
import { useI18n } from '../../lib/i18n';
import { fmtDate, fmtG } from '../../lib/roll';

const CHART_WIDTH = 640;
const PADDING = { top: 20, right: 20, bottom: 30, left: 40 } as const;

interface ConsumptionChartProps {
  usage: UsageEntry[];
  height?: number;
}

export function ConsumptionChart({ usage, height = 220 }: ConsumptionChartProps) {
  const { lang, t } = useI18n();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Agrupar los consumos por fecha (YYYY-MM-DD).
  const chartData = useMemo(() => {
    if (usage.length === 0) return [];
    const map = new Map<string, number>();
    usage.forEach((u) => {
      const d = u.at.slice(0, 10);
      map.set(d, (map.get(d) || 0) + u.grams);
    });

    const entries = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    // Tomar los últimos 14 días activos o completar los huecos.
    return entries.slice(-14).map(([date, grams]) => ({ date, grams }));
  }, [usage]);

  const { points, maxGrams, pathArea, pathLine } = useMemo(() => {
    if (chartData.length < 2) {
      return { points: [], maxGrams: 0, pathArea: '', pathLine: '' };
    }
    const maxG = Math.max(...chartData.map((d) => d.grams), 50);
    const innerW = CHART_WIDTH - PADDING.left - PADDING.right;
    const innerH = height - PADDING.top - PADDING.bottom;

    const pts = chartData.map((d, i) => {
      const x = PADDING.left + (i / (chartData.length - 1)) * innerW;
      const y = PADDING.top + innerH - (d.grams / maxG) * innerH;
      return { x, y, ...d };
    });

    const areaGen = area<(typeof pts)[0]>()
      .x((d) => d.x)
      .y0(height - PADDING.bottom)
      .y1((d) => d.y)
      .curve(curveMonotoneX);

    const lineGen = line<(typeof pts)[0]>()
      .x((d) => d.x)
      .y((d) => d.y)
      .curve(curveMonotoneX);

    return {
      points: pts,
      maxGrams: maxG,
      pathArea: areaGen(pts) || '',
      pathLine: lineGen(pts) || '',
    };
  }, [chartData, height]);

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-44 text-xs text-faint">
        {t('chartConsumptionEmpty')}
      </div>
    );
  }

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full rounded-2xl border border-line bg-surface-1 p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-mono text-muted uppercase tracking-wider">
          {t('chartConsumptionTitle')}
        </span>
        {activePoint ? (
          <span className="text-xs font-mono text-accent-text font-bold">
            {fmtDate(activePoint.date, lang)}: {fmtG(activePoint.grams, lang)}
          </span>
        ) : (
          <span className="text-xs font-mono text-faint">
            {t('chartConsumptionRecent')}
          </span>
        )}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${height}`}
          className="w-full h-auto max-h-[220px] overflow-visible"
        >
          <defs>
            <linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.0} />
            </linearGradient>
          </defs>

          {/* Líneas de la cuadrícula */}
          <line
            x1={PADDING.left}
            y1={height - PADDING.bottom}
            x2={CHART_WIDTH - PADDING.right}
            y2={height - PADDING.bottom}
            stroke="var(--line-strong)"
            strokeWidth={1}
          />

          {/* Área y línea */}
          {pathArea && <path d={pathArea} fill="url(#area-grad)" />}
          {pathLine && (
            <path
              d={pathLine}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}

          {/* Puntos */}
          {points.map((p, i) => (
            <g key={i} className="cursor-pointer">
              <circle
                cx={p.x}
                cy={p.y}
                r={hoveredIdx === i ? 6 : 3.5}
                fill={hoveredIdx === i ? 'var(--accent-strong)' : 'var(--accent)'}
                stroke="var(--elevated)"
                strokeWidth={2}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
