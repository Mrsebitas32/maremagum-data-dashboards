import React, { useMemo, useState } from 'react';
import { BarChart2, Clock, Compass, GitCompareArrows, Layers } from 'lucide-react';
import { BRAND_META, formatCompact, formatExact, PLATFORM_META } from '../utils/formatters';
import BrandBadge from './BrandBadge';
import { SocialIcon } from './SocialIcons';

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined
    ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
    : sorted[base];
}

export default function DataVizCatalogCharts({ analytics, dark }) {
  const { filteredPosts = [], brandStats = [], channelRows = [], dayHourGrid = [], dailySeries = [] } = analytics;

  const [boxGroupBy, setBoxGroupBy] = useState('brand'); // 'brand' | 'platform'
  const [boxLogScale, setBoxLogScale] = useState(true);
  const [hoveredBox, setHoveredBox] = useState(null);

  const [roseMode, setRoseMode] = useState('hours'); // 'hours' | 'days'
  const [hoveredPetal, setHoveredPetal] = useState(null);

  const [hoveredMekko, setHoveredMekko] = useState(null);
  const [hoveredSlope, setHoveredSlope] = useState(null);

  // 1. Box & Whisker stats (Distribution)
  const boxData = useMemo(() => {
    const groups = new Map();
    for (const p of filteredPosts) {
      const key = boxGroupBy === 'brand' ? p.brand : p.platform;
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p.engagement || 0);
    }

    const rows = Array.from(groups.entries())
      .map(([key, arr]) => {
        const sorted = [...arr].sort((a, b) => a - b);
        const min = sorted[0];
        const max = sorted[sorted.length - 1];
        const q1 = quantile(sorted, 0.25);
        const median = quantile(sorted, 0.5);
        const q3 = quantile(sorted, 0.75);
        const iqr = q3 - q1;
        const fenceLow = Math.max(min, q1 - 1.5 * iqr);
        const fenceHigh = Math.min(max, q3 + 1.5 * iqr);
        const outliers = sorted.filter((v) => v > fenceHigh).slice(-5);
        const meta = boxGroupBy === 'brand' ? BRAND_META[key] : PLATFORM_META[key];
        return {
          key,
          label: meta?.short || meta?.label || key,
          color: meta?.color || '#6366f1',
          n: sorted.length,
          min,
          q1: Math.round(q1),
          median: Math.round(median),
          q3: Math.round(q3),
          max,
          fenceLow: Math.round(fenceLow),
          fenceHigh: Math.round(fenceHigh),
          outliers,
        };
      })
      .filter((r) => r.n >= 2)
      .sort((a, b) => b.median - a.median);

    const globalMax = Math.max(...rows.map((r) => r.max), 1);
    return { rows, globalMax };
  }, [filteredPosts, boxGroupBy]);

  const scaleBox = (v, maxV) => {
    if (v <= 0) return 0;
    if (boxLogScale) {
      return (Math.log10(1 + v) / Math.log10(1 + maxV)) * 100;
    }
    return (v / maxV) * 100;
  };

  // 2. Marimekko Data (Proportions: Brand width% x Platform height%)
  const mekkoData = useMemo(() => {
    const platforms = ['facebook', 'instagram', 'tiktok', 'twitter'];
    const activeBrands = brandStats.filter((b) => b.engagement > 0);
    const total = activeBrands.reduce((s, b) => s + b.engagement, 0);
    if (!total) return { cols: [], total: 0 };

    const cols = activeBrands.map((b) => {
      const widthPct = (b.engagement / total) * 100;
      const stacks = platforms
        .map((pl) => {
          const val = channelRows
            .filter((c) => c.brand === b.name && c.platform === pl)
            .reduce((s, c) => s + c.window.engagement, 0);
          return {
            platform: pl,
            label: PLATFORM_META[pl]?.label || pl,
            color: PLATFORM_META[pl]?.color || '#6366f1',
            val,
            heightPct: b.engagement > 0 ? (val / b.engagement) * 100 : 0,
            globalPct: (val / total) * 100,
          };
        })
        .filter((s) => s.val > 0);
      return {
        brand: b.name,
        short: b.short,
        widthPct,
        engagement: b.engagement,
        stacks,
      };
    });
    return { cols, total };
  }, [brandStats, channelRows]);

  // 3. Nightingale Rose Polar Data (24h GT or 7d Cyclical)
  const roseData = useMemo(() => {
    if (roseMode === 'hours') {
      const hours = Array.from({ length: 24 }, (_, h) => ({
        idx: h,
        label: `${String(h).padStart(2, '0')}h`,
        engagement: 0,
        posts: 0,
      }));
      for (const c of dayHourGrid) {
        if (hours[c.hour]) {
          hours[c.hour].engagement += c.engagement || 0;
          hours[c.hour].posts += c.posts || 0;
        }
      }
      const maxVal = Math.max(...hours.map((x) => x.engagement), 1);
      return { items: hours, maxVal };
    }

    const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const days = DAYS.map((d, idx) => ({ idx, label: d, engagement: 0, posts: 0 }));
    for (const c of dayHourGrid) {
      if (days[c.dayIdx]) {
        days[c.dayIdx].engagement += c.engagement || 0;
        days[c.dayIdx].posts += c.posts || 0;
      }
    }
    const maxVal = Math.max(...days.map((x) => x.engagement), 1);
    return { items: days, maxVal };
  }, [dayHourGrid, roseMode]);

  // 4. Slopegraph (1st half vs 2nd half Comparison)
  const slopeData = useMemo(() => {
    const mid = Math.floor(dailySeries.length / 2);
    const h1 = dailySeries.slice(0, mid);
    const h2 = dailySeries.slice(mid);
    const items = brandStats
      .map((b) => {
        const k = `brand_${b.name}_engagement`;
        const v1 = h1.reduce((s, d) => s + (d[k] || 0), 0);
        const v2 = h2.reduce((s, d) => s + (d[k] || 0), 0);
        const deltaPct = v1 > 0 ? ((v2 - v1) / v1) * 100 : v2 > 0 ? 100 : 0;
        return {
          name: b.name,
          short: b.short,
          color: b.color,
          avatarUrl: b.avatarUrl,
          v1,
          v2,
          deltaPct,
          total: v1 + v2,
        };
      })
      .filter((x) => x.total > 0)
      .slice(0, 7);

    const maxV = Math.max(...items.flatMap((i) => [i.v1, i.v2]), 1);
    return { items, maxV };
  }, [dailySeries, brandStats]);

  // Helper to build Nightingale SVG wedge path
  const wedgePath = (cx, cy, rOuter, startAngleDeg, endAngleDeg) => {
    const rad = Math.PI / 180;
    const a1 = (startAngleDeg - 90) * rad;
    const a2 = (endAngleDeg - 90) * rad;
    const x1 = cx + rOuter * Math.cos(a1);
    const y1 = cy + rOuter * Math.sin(a1);
    const x2 = cx + rOuter * Math.cos(a2);
    const y2 = cy + rOuter * Math.sin(a2);
    return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rOuter.toFixed(2)} ${rOuter.toFixed(2)} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
  };

  return (
    <div className="space-y-6">
      {/* Row A: Box & Whisker Plot (Distribution) + Marimekko (Proportions) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 1. Box & Whisker Plot */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Distribución
                </span>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Diagrama de Caja y Bigotes (Box Plot)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Mínimo, Cuartil Q1, Mediana, Q3 y Outliers por publicación · detecta consistencia real
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-slate-800">
                <button
                  onClick={() => setBoxGroupBy('brand')}
                  className={`rounded-md px-2 py-1 transition ${boxGroupBy === 'brand' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}
                >
                  Marcas
                </button>
                <button
                  onClick={() => setBoxGroupBy('platform')}
                  className={`rounded-md px-2 py-1 transition ${boxGroupBy === 'platform' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}
                >
                  Redes
                </button>
              </div>
              <button
                onClick={() => setBoxLogScale(!boxLogScale)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold ring-1 transition ${
                  boxLogScale
                    ? 'bg-[#662B81]/10 text-[#662B81] ring-[#662B81]/30 dark:bg-[#00C2D6]/15 dark:text-[#00C2D6] dark:ring-[#00C2D6]/30'
                    : 'bg-slate-100 text-slate-600 ring-transparent dark:bg-slate-800 dark:text-slate-300'
                }`}
                title="Alternar escala logarítmica para comparar dispersión sin colapso por outliers"
              >
                {boxLogScale ? 'Escala Log' : 'Lineal'}
              </button>
            </div>
          </div>

          {boxData.rows.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">Sin muestra suficiente para distribución.</p>
          ) : (
            <div className="space-y-3">
              {boxData.rows.map((r) => {
                const pLow = scaleBox(r.fenceLow, boxData.globalMax);
                const pQ1 = scaleBox(r.q1, boxData.globalMax);
                const pMed = scaleBox(r.median, boxData.globalMax);
                const pQ3 = scaleBox(r.q3, boxData.globalMax);
                const pHigh = scaleBox(r.fenceHigh, boxData.globalMax);
                return (
                  <div
                    key={r.key}
                    onMouseEnter={() => setHoveredBox(r)}
                    onMouseLeave={() => setHoveredBox(null)}
                    className="grid grid-cols-12 items-center gap-2 rounded-lg px-1.5 py-1 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="col-span-3 flex items-center gap-1.5 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
                      <span className="truncate">{r.label}</span>
                    </div>
                    <div className="relative col-span-7 h-6">
                      {/* Baseline track */}
                      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-slate-200/70 dark:bg-slate-800" />
                      {/* Whisker horizontal */}
                      <div
                        className="absolute top-1/2 h-0.5 -translate-y-1/2"
                        style={{
                          left: `${pLow}%`,
                          width: `${Math.max(pHigh - pLow, 0.5)}%`,
                          backgroundColor: `${r.color}99`,
                        }}
                      />
                      {/* Whisker left cap */}
                      <div
                        className="absolute top-1.5 h-3 w-0.5"
                        style={{ left: `${pLow}%`, backgroundColor: r.color }}
                      />
                      {/* Whisker right cap */}
                      <div
                        className="absolute top-1.5 h-3 w-0.5"
                        style={{ left: `${pHigh}%`, backgroundColor: r.color }}
                      />
                      {/* IQR Box (Q1 to Q3) */}
                      <div
                        className="absolute top-1 h-4 rounded-sm border"
                        style={{
                          left: `${pQ1}%`,
                          width: `${Math.max(pQ3 - pQ1, 1.5)}%`,
                          backgroundColor: `${r.color}38`,
                          borderColor: r.color,
                        }}
                      />
                      {/* Median line */}
                      <div
                        className="absolute top-0.5 h-5 w-1 rounded-full bg-slate-900 dark:bg-white"
                        style={{ left: `${pMed}%` }}
                      />
                      {/* Outliers */}
                      {r.outliers.map((o, idx) => (
                        <span
                          key={idx}
                          className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border bg-white dark:bg-slate-900"
                          style={{ left: `${scaleBox(o, boxData.globalMax)}%`, borderColor: r.color }}
                        />
                      ))}
                    </div>
                    <div className="col-span-2 text-right tabular-nums text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {formatCompact(r.median)} <span className="font-normal text-slate-400">med</span>
                    </div>
                  </div>
                );
              })}

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-300">
                {hoveredBox ? (
                  <span className="tabular-nums">
                    <strong className="text-slate-900 dark:text-white">{hoveredBox.label}</strong> ({hoveredBox.n}p):{' '}
                    Q1=<strong>{formatCompact(hoveredBox.q1)}</strong> · Med=<strong>{formatCompact(hoveredBox.median)}</strong> · Q3=<strong>{formatCompact(hoveredBox.q3)}</strong> · Máx=<strong>{formatCompact(hoveredBox.max)}</strong>
                  </span>
                ) : (
                  <span>Interacciones por publicación ({boxLogScale ? 'escala logarítmica' : 'escala lineal'}) · pasa el cursor para cuartiles</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2. Marimekko Chart */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-teal-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  Proporciones 2D
                </span>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Gráfico de Marimekko (Marca × Red)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Ancho = peso de cada marca · Alto interno = composición de redes sociales
              </p>
            </div>
          </div>

          {mekkoData.cols.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">Sin datos para Marimekko.</p>
          ) : (
            <div>
              <div className="flex h-[240px] w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700">
                {mekkoData.cols.map((col) => {
                  const showLabel = col.widthPct >= 6;
                  return (
                    <div
                      key={col.brand}
                      className="flex h-full flex-col border-r border-white/70 last:border-r-0 dark:border-slate-900"
                      style={{ width: `${Math.max(col.widthPct, 0.8)}%` }}
                    >
                      {col.stacks.map((st) => (
                        <div
                          key={st.platform}
                          onMouseEnter={() => setHoveredMekko({ brand: col.short, ...st, brandPct: col.widthPct })}
                          onMouseLeave={() => setHoveredMekko(null)}
                          className="relative flex items-center justify-center border-b border-white/60 transition-opacity last:border-b-0 hover:opacity-85 dark:border-slate-900/80"
                          style={{
                            height: `${st.heightPct}%`,
                            backgroundColor: st.color,
                          }}
                        >
                          {showLabel && st.heightPct >= 18 && (
                            <span className="text-[10px] font-bold text-white drop-shadow-xs">
                              {Math.round(st.heightPct)}%
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

              {/* Column labels for widest brands */}
              <div className="mt-1.5 flex text-[10px] font-semibold text-slate-500">
                {mekkoData.cols.map((col) => (
                  <div
                    key={col.brand}
                    className="truncate px-0.5 text-center"
                    style={{ width: `${Math.max(col.widthPct, 0.8)}%` }}
                    title={`${col.short}: ${col.widthPct.toFixed(1)}%`}
                  >
                    {col.widthPct >= 5.5 ? `${col.short.split(' ')[0]} (${col.widthPct.toFixed(0)}%)` : ''}
                  </div>
                ))}
              </div>

              {/* Platform Legend + Hover Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] dark:bg-slate-800/60">
                {hoveredMekko ? (
                  <span className="text-slate-700 dark:text-slate-200">
                    <strong>{hoveredMekko.brand}</strong> ({hoveredMekko.brandPct.toFixed(1)}% del total) ·{' '}
                    <strong>{hoveredMekko.label}</strong> = {hoveredMekko.heightPct.toFixed(1)}% de la marca ({formatCompact(hoveredMekko.val)})
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    {['facebook', 'instagram', 'tiktok', 'twitter'].map((pl) => (
                      <span key={pl} className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                        <SocialIcon platform={pl} className="h-3.5 w-3.5" />
                        {PLATFORM_META[pl]?.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row B: Nightingale Rose Polar Chart + Tufte Slopegraph */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 3. Nightingale Rose Polar Chart */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  Tiempo Cíclico
                </span>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Rosa de Nightingale ({roseMode === 'hours' ? 'Reloj 24h GT' : 'Ciclo Semanal'})
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Área de cada pétalo proporcional al impacto generado en ese ciclo horario
              </p>
            </div>

            <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-slate-800">
              <button
                onClick={() => setRoseMode('hours')}
                className={`rounded-md px-2 py-1 transition ${roseMode === 'hours' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}
              >
                24 Horas
              </button>
              <button
                onClick={() => setRoseMode('days')}
                className={`rounded-md px-2 py-1 transition ${roseMode === 'days' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}
              >
                7 Días
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <svg viewBox="0 0 320 280" className="h-[250px] w-full max-w-[340px]">
              {/* Polar concentric reference circles */}
              {[30, 60, 95].map((r) => (
                <circle
                  key={r}
                  cx={160}
                  cy={140}
                  r={r}
                  fill="none"
                  stroke={dark ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.28)'}
                  strokeDasharray="3 3"
                />
              ))}

              {/* Petals */}
              {roseData.items.map((item, i) => {
                const n = roseData.items.length;
                const step = 360 / n;
                const ratio = item.engagement > 0 ? Math.sqrt(item.engagement / roseData.maxVal) : 0;
                const r = Math.max(ratio * 96, item.engagement > 0 ? 10 : 3);
                const startA = i * step + 1;
                const endA = (i + 1) * step - 1;
                const isPeak = item.engagement === roseData.maxVal && item.engagement > 0;
                const fillCol = isPeak
                  ? '#00C2D6'
                  : hoveredPetal?.label === item.label
                    ? '#8b5cf6'
                    : '#662B81';

                const labelRad = ((i + 0.5) * step - 90) * (Math.PI / 180);
                const lx = 160 + 114 * Math.cos(labelRad);
                const ly = 140 + 114 * Math.sin(labelRad);
                const showHourTick = roseMode === 'days' || i % 3 === 0;

                return (
                  <g key={item.label}>
                    <path
                      d={wedgePath(160, 140, r, startA, endA)}
                      fill={fillCol}
                      fillOpacity={isPeak ? 0.92 : 0.68}
                      stroke={dark ? '#0f172a' : '#ffffff'}
                      strokeWidth={1.2}
                      className="cursor-pointer transition-opacity hover:opacity-100"
                      onMouseEnter={() => setHoveredPetal(item)}
                      onMouseLeave={() => setHoveredPetal(null)}
                    />
                    {showHourTick && (
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={10}
                        fontWeight={600}
                        fill={dark ? '#cbd5e1' : '#475569'}
                      >
                        {item.label}
                      </text>
                    )}
                  </g>
                );
              })}
              <circle cx={160} cy={140} r={8} fill={dark ? '#0f172a' : '#ffffff'} />
            </svg>

            <div className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              {hoveredPetal ? (
                <span className="tabular-nums">
                  <strong className="text-slate-900 dark:text-white">{hoveredPetal.label}</strong> ·{' '}
                  {formatExact(hoveredPetal.engagement)} interacciones ({hoveredPetal.posts} posts destacados)
                </span>
              ) : (
                <span>Pétalo cian = horario/día pico · pasa el cursor sobre cualquier pétalo</span>
              )}
            </div>
          </div>
        </div>

        {/* 4. Slopegraph (1st Half vs 2nd Half Comparison) */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Comparación & Cambio
                </span>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Slopegraph (1ª Mitad vs. 2ª Mitad)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Trayectoria de aceleración (verde) o enfriamiento (rojo) por marca en la ventana
              </p>
            </div>
          </div>

          {slopeData.items.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">Sin datos comparativos.</p>
          ) : (
            <div>
              <div className="mb-1 flex justify-between px-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <span>1ª Mitad</span>
                <span>2ª Mitad</span>
              </div>
              <svg viewBox="0 0 420 230" className="h-[225px] w-full">
                <line x1={120} y1={14} x2={120} y2={212} stroke={dark ? '#334155' : '#cbd5e1'} strokeWidth={1.5} />
                <line x1={300} y1={14} x2={300} y2={212} stroke={dark ? '#334155' : '#cbd5e1'} strokeWidth={1.5} />

                {slopeData.items.map((item) => {
                  const y1 = 204 - (item.v1 / slopeData.maxV) * 182;
                  const y2 = 204 - (item.v2 / slopeData.maxV) * 182;
                  const isUp = item.deltaPct >= 10;
                  const isDown = item.deltaPct <= -10;
                  const strokeCol = isUp ? '#10b981' : isDown ? '#f43f5e' : '#94a3b8';
                  const dimmed = hoveredSlope && hoveredSlope !== item.name;

                  return (
                    <g
                      key={item.name}
                      onMouseEnter={() => setHoveredSlope(item.name)}
                      onMouseLeave={() => setHoveredSlope(null)}
                      style={{ opacity: dimmed ? 0.2 : 1, transition: 'opacity 150ms' }}
                      className="cursor-pointer"
                    >
                      <line
                        x1={120}
                        y1={y1}
                        x2={300}
                        y2={y2}
                        stroke={strokeCol}
                        strokeWidth={hoveredSlope === item.name ? 3.2 : 2.2}
                      />
                      <circle cx={120} cy={y1} r={4} fill={item.color} stroke="#ffffff" strokeWidth={1.2} />
                      <circle cx={300} cy={y2} r={4} fill={item.color} stroke="#ffffff" strokeWidth={1.2} />
                      <text
                        x={112}
                        y={y1 + 3.5}
                        textAnchor="end"
                        fontSize={10}
                        fontWeight={600}
                        fill={dark ? '#e2e8f0' : '#334155'}
                      >
                        {item.short.split(' ')[0]} · {formatCompact(item.v1)}
                      </text>
                      <text
                        x={308}
                        y={y2 + 3.5}
                        textAnchor="start"
                        fontSize={10}
                        fontWeight={700}
                        fill={strokeCol}
                      >
                        {formatCompact(item.v2)} ({item.deltaPct >= 0 ? `+${item.deltaPct.toFixed(0)}%` : `${item.deltaPct.toFixed(0)}%`})
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="mt-1 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-300">
                <span className="inline-flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    ● Crece (≥ +10%)
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                    ● Cae (≤ -10%)
                  </span>
                </span>
                <span>Pasa el cursor sobre cualquier pendiente</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
