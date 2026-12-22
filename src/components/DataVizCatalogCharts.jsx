import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Compass,
  ExternalLink,
  Flame,
  GitCompareArrows,
  Layers,
  Minus,
  SlidersHorizontal,
} from 'lucide-react';
import { BRAND_META, formatCompact, formatDateShort, formatExact, PLATFORM_META } from '../utils/formatters';
import BrandBadge from './BrandBadge';
import ChartContextBadges from './ChartContextBadges';
import { SocialIcon } from './SocialIcons';

function computeMedianSimple(sorted) {
  if (!sorted.length) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export default function DataVizCatalogCharts({ analytics, dark }) {
  const { filteredPosts = [], brandStats = [], channelRows = [], dayHourGrid = [], dailySeries = [] } = analytics;

  const [typicalGroupBy, setTypicalGroupBy] = useState('brand'); // 'brand' | 'platform'
  const [typicalView, setTypicalView] = useState('quadrant'); // 'quadrant' | 'jump'
  const [selectedTypicalKey, setSelectedTypicalKey] = useState(null);

  const [roseMode, setRoseMode] = useState('hours'); // 'hours' | 'days'
  const [hoveredPetal, setHoveredPetal] = useState(null);

  const [halfGroupBy, setHalfGroupBy] = useState('brand'); // 'brand' | 'platform'

  // 1. Consistencia diaria (post normal) vs. techo viral (mejor post) + perfil estratégico por Marca o Red
  const typicalData = useMemo(() => {
    const groups = new Map();
    for (const p of filteredPosts) {
      const key = typicalGroupBy === 'brand' ? p.brand : p.platform;
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }

    const brandAvatarMap = new Map(brandStats.map((b) => [b.name, b.avatarUrl]));

    const rawRows = Array.from(groups.entries())
      .map(([key, posts]) => {
        const sortedPosts = [...posts].sort((a, b) => (a.engagement || 0) - (b.engagement || 0));
        const values = sortedPosts.map((p) => p.engagement || 0);
        const median = Math.round(computeMedianSimple(values));
        const topPost = sortedPosts[sortedPosts.length - 1] || null;
        const max = Math.round(topPost?.engagement || 0);
        const avg = values.length ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : 0;
        const viralRatio = median > 0 ? Number((max / median).toFixed(1)) : max > 0 ? max : 1;
        const meta = typicalGroupBy === 'brand' ? BRAND_META[key] : PLATFORM_META[key];
        return {
          key,
          label: meta?.short || meta?.label || key,
          color: meta?.color || '#682C7C',
          avatarUrl: typicalGroupBy === 'brand' ? brandAvatarMap.get(key) || null : null,
          n: sortedPosts.length,
          median,
          avg,
          max,
          viralRatio,
          topPost,
        };
      })
      .filter((r) => r.n >= 2)
      .sort((a, b) => b.median - a.median);

    if (!rawRows.length) {
      return {
        rows: [],
        globalMax: 1,
        globalMaxMedian: 1,
        medThreshold: 0,
        maxThreshold: 0,
        leader: null,
        topPeak: null,
        mostVolatile: null,
      };
    }

    const sortedMeds = [...rawRows.map((r) => r.median)].sort((a, b) => a - b);
    const sortedMaxs = [...rawRows.map((r) => r.max)].sort((a, b) => a - b);
    const medThreshold = Math.round(computeMedianSimple(sortedMeds));
    const maxThreshold = Math.round(computeMedianSimple(sortedMaxs));
    const globalMax = Math.max(...rawRows.map((r) => r.max), 1);
    const globalMaxMedian = Math.max(...rawRows.map((r) => r.median), 1);

    // Smooth compressed coordinate [0..1] so small and huge brands stay readable without overlapping
    const logPos = (val, cap) => {
      if (val <= 0 || cap <= 0) return 0;
      return Math.log10(1 + val) / Math.log10(1 + cap);
    };

    const rows = rawRows.map((r) => {
      const highBase = r.median >= medThreshold;
      const highPeak = r.max >= maxThreshold;
      let profile = {
        id: 'growing',
        label: 'En desarrollo',
        emoji: '🌱',
        badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
        hint: 'Base diaria y picos aún moderados; oportunidad de probar nuevos formatos.',
      };
      if (highBase && highPeak) {
        profile = {
          id: 'motor',
          label: 'Constante y viral',
          emoji: '⭐',
          badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
          hint: 'Rinde fuerte casi todos los días y además logra publicaciones masivas.',
        };
      } else if (!highBase && highPeak) {
        profile = {
          id: 'viral-only',
          label: 'Depende de virales',
          emoji: '⚡',
          badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
          hint: 'Sus posts normales tienen respuesta baja; su impacto depende de golpes puntuales.',
        };
      } else if (highBase && !highPeak) {
        profile = {
          id: 'steady',
          label: 'Base estable',
          emoji: '🛡️',
          badgeClass: 'bg-purple-50 text-[#682C7C] dark:bg-purple-500/15 dark:text-purple-300',
          hint: 'Mantiene un piso parejo sin depender de un solo post viral.',
        };
      }

      return {
        ...r,
        profile,
        xNorm: logPos(r.median, globalMaxMedian),
        yNorm: logPos(r.max, globalMax),
      };
    });

    const mostVolatile = [...rows].sort((a, b) => b.viralRatio - a.viralRatio)[0] || null;
    const topPeak = [...rows].sort((a, b) => b.max - a.max)[0] || null;

    return {
      rows,
      globalMax,
      globalMaxMedian,
      medThreshold,
      maxThreshold,
      xSplitNorm: logPos(medThreshold, globalMaxMedian),
      ySplitNorm: logPos(maxThreshold, globalMax),
      leader: rows[0] || null,
      topPeak,
      mostVolatile,
    };
  }, [filteredPosts, typicalGroupBy, brandStats]);

  const activeTypical = useMemo(() => {
    if (!typicalData.rows.length) return null;
    return (
      typicalData.rows.find((r) => r.key === selectedTypicalKey) ||
      typicalData.rows[0]
    );
  }, [typicalData.rows, selectedTypicalKey]);

  const scaleDumbbell = (v, maxV) => {
    if (v <= 0 || maxV <= 0) return 0;
    return (Math.log10(1 + v) / Math.log10(1 + maxV)) * 100;
  };

  // 2. Participación por marca y red social (barras proporcionales simples)
  const brandNetMix = useMemo(() => {
    const platforms = ['facebook', 'instagram', 'tiktok', 'twitter'];
    const activeBrands = brandStats.filter((b) => b.engagement > 0);
    const total = activeBrands.reduce((s, b) => s + b.engagement, 0);
    if (!total) return { rows: [], total: 0, leader: null, leaderTopNet: null };

    const rows = activeBrands.map((b) => {
      const sharePct = (b.engagement / total) * 100;
      const stacks = platforms
        .map((pl) => {
          const val = channelRows
            .filter((c) => c.brand === b.name && c.platform === pl)
            .reduce((s, c) => s + c.window.engagement, 0);
          return {
            platform: pl,
            label: PLATFORM_META[pl]?.label || pl,
            color: PLATFORM_META[pl]?.color || '#682C7C',
            val,
            pctOfBrand: b.engagement > 0 ? (val / b.engagement) * 100 : 0,
          };
        })
        .filter((x) => x.val > 0);

      const mainNet = [...stacks].sort((a, b2) => b2.val - a.val)[0] || null;
      return {
        brand: b.name,
        short: b.short,
        color: b.color,
        avatarUrl: b.avatarUrl,
        engagement: b.engagement,
        sharePct,
        stacks,
        mainNet,
      };
    });

    return {
      rows,
      total,
      leader: rows[0] || null,
      leaderTopNet: rows[0]?.mainNet || null,
    };
  }, [brandStats, channelRows]);

  // 3. Impacto por ciclo horario (24h GT) o día de la semana (7d)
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
      const peak = hours.reduce((best, cur) => (cur.engagement > (best?.engagement ?? -1) ? cur : best), null);
      return { items: hours, maxVal, peak };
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
    const peak = days.reduce((best, cur) => (cur.engagement > (best?.engagement ?? -1) ? cur : best), null);
    return { items: days, maxVal, peak };
  }, [dayHourGrid, roseMode]);

  // 4. Comparación 1.ª mitad vs. 2.ª mitad del periodo (Por Marca o Por Red Social, sin superposición)
  const halfComparison = useMemo(() => {
    if (dailySeries.length < 2) {
      return { items: [], maxV: 1, h1Range: '—', h2Range: '—', topGrower: null, topDropper: null };
    }
    const mid = Math.floor(dailySeries.length / 2);
    const h1 = dailySeries.slice(0, mid);
    const h2 = dailySeries.slice(mid);
    const h1Range = `${formatDateShort(h1[0].date)} – ${formatDateShort(h1[h1.length - 1].date)}`;
    const h2Range = `${formatDateShort(h2[0].date)} – ${formatDateShort(h2[h2.length - 1].date)}`;
    const h1Set = new Set(h1.map((d) => d.date));
    const h2Set = new Set(h2.map((d) => d.date));

    let rawItems = [];
    if (halfGroupBy === 'brand') {
      rawItems = brandStats
        .map((b) => {
          const k = `brand_${b.name}_engagement`;
          const v1 = h1.reduce((s, d) => s + (d[k] || 0), 0);
          const v2 = h2.reduce((s, d) => s + (d[k] || 0), 0);
          const deltaPct = v1 > 0 ? ((v2 - v1) / v1) * 100 : v2 > 0 ? 100 : 0;
          return {
            key: b.name,
            label: b.short,
            color: b.color,
            avatarUrl: b.avatarUrl,
            brandName: b.name,
            v1,
            v2,
            deltaPct,
          };
        })
        .filter((x) => x.v1 > 0 || x.v2 > 0);
    } else {
      const plats = ['facebook', 'instagram', 'tiktok', 'twitter'];
      rawItems = plats
        .map((pl) => {
          let v1 = 0;
          let v2 = 0;
          for (const ch of channelRows) {
            if (ch.platform !== pl) continue;
            for (const row of ch.window.daily || []) {
              if (h1Set.has(row.date)) v1 += row.engagement || 0;
              else if (h2Set.has(row.date)) v2 += row.engagement || 0;
            }
          }
          const deltaPct = v1 > 0 ? ((v2 - v1) / v1) * 100 : v2 > 0 ? 100 : 0;
          return {
            key: pl,
            label: PLATFORM_META[pl]?.label || pl,
            color: PLATFORM_META[pl]?.color || '#682C7C',
            platform: pl,
            v1,
            v2,
            deltaPct,
          };
        })
        .filter((x) => x.v1 > 0 || x.v2 > 0);
    }

    const sortedByVolume = [...rawItems].sort((a, b) => Math.max(b.v1, b.v2) - Math.max(a.v1, a.v2));
    const maxV = Math.max(...sortedByVolume.flatMap((x) => [x.v1, x.v2]), 1);
    const topGrower = [...sortedByVolume].sort((a, b) => b.deltaPct - a.deltaPct)[0] || null;
    const topDropper = [...sortedByVolume].sort((a, b) => a.deltaPct - b.deltaPct)[0] || null;
    return { items: sortedByVolume, maxV, h1Range, h2Range, topGrower, topDropper };
  }, [dailySeries, brandStats, channelRows, halfGroupBy]);

  const wedgePath = (cx, cy, r, startDeg, endDeg) => {
    const startRad = ((startDeg - 90) * Math.PI) / 180;
    const endRad = ((endDeg - 90) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(startRad);
    const y1 = cy + r * Math.sin(startRad);
    const x2 = cx + r * Math.cos(endRad);
    const y2 = cy + r * Math.sin(endRad);
    const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
    return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
  };

  return (
    <div className="space-y-6">
      {/* Row A: Rendimiento típico vs. pico + Participación por marca y red */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 1. ¿Rendimiento constante o golpes virales? (Mapa de Cuadrantes + Salto Viral) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[#682C7C] dark:text-purple-400" />
                  <h2 className="font-display text-base font-bold text-[#292035] dark:text-white">
                    ¿Rendimiento constante o golpes virales?
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#635C72] dark:text-slate-400">
                  Cruza lo que logra un <strong>post normal</strong> frente a su <strong>mejor publicación viral</strong>. Toca cualquier punto para ver el detalle.
                </p>
                <ChartContextBadges analytics={analytics} extra={['Muestra de destacadas']} />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex rounded-lg bg-[#F7F6FA] p-0.5 text-[11px] font-semibold ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:ring-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setTypicalGroupBy('brand');
                      setSelectedTypicalKey(null);
                    }}
                    className={`rounded-md px-2 py-1 transition ${typicalGroupBy === 'brand' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                  >
                    Marcas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTypicalGroupBy('platform');
                      setSelectedTypicalKey(null);
                    }}
                    className={`rounded-md px-2 py-1 transition ${typicalGroupBy === 'platform' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                  >
                    Redes
                  </button>
                </div>

                <div className="flex rounded-lg bg-[#F7F6FA] p-0.5 text-[11px] font-semibold ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:ring-slate-700">
                  <button
                    type="button"
                    onClick={() => setTypicalView('quadrant')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${typicalView === 'quadrant' ? 'bg-[#682C7C] text-white shadow-xs' : 'text-[#635C72] dark:text-slate-400'}`}
                  >
                    <Compass className="h-3 w-3" />
                    Mapa
                  </button>
                  <button
                    type="button"
                    onClick={() => setTypicalView('jump')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${typicalView === 'jump' ? 'bg-[#008991] text-white shadow-xs' : 'text-[#635C72] dark:text-slate-400'}`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    Salto viral
                  </button>
                </div>
              </div>
            </div>

            {typicalData.rows.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#635C72]">Sin muestra suficiente para comparar.</p>
            ) : typicalView === 'quadrant' ? (
              /* VISTA 1: Mapa de 4 Cuadrantes (Consistencia diaria vs. Techo viral) */
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-2xl border border-[#E5E0EB] bg-[#FAF8FC] p-2 dark:border-slate-800 dark:bg-slate-950/60">
                  {(() => {
                    const W = 540;
                    const H = 300;
                    const padL = 44;
                    const padR = 26;
                    const padT = 26;
                    const padB = 38;
                    const plotW = W - padL - padR;
                    const plotH = H - padT - padB;
                    const sx = (norm) => padL + norm * plotW;
                    const sy = (norm) => padT + (1 - norm) * plotH;
                    const splitX = sx(typicalData.xSplitNorm);
                    const splitY = sy(typicalData.ySplitNorm);
                    const maxPosts = Math.max(...typicalData.rows.map((r) => r.n), 1);

                    // Compute gentle label offsets so close brand names stay legible
                    const points = typicalData.rows.map((r, idx) => {
                      const cx = sx(r.xNorm);
                      const cy = sy(r.yNorm);
                      const radius = Math.round(9 + Math.sqrt(r.n / maxPosts) * 11);
                      const alignLeft = cx > W - 140;
                      const labelDy = idx % 2 === 0 ? -radius - 6 : radius + 13;
                      return { ...r, cx, cy, radius, alignLeft, labelDy };
                    });

                    return (
                      <svg viewBox={`0 0 ${W} ${H}`} className="h-[260px] w-full select-none sm:h-[285px]">
                        {/* 4 Shaded Strategic Quadrants */}
                        {/* Top-Left: Depende de virales */}
                        <rect
                          x={padL}
                          y={padT}
                          width={Math.max(splitX - padL, 0)}
                          height={Math.max(splitY - padT, 0)}
                          fill={dark ? 'rgba(245, 158, 11, 0.08)' : 'rgba(254, 243, 199, 0.45)'}
                        />
                        {/* Top-Right: Constante y viral */}
                        <rect
                          x={splitX}
                          y={padT}
                          width={Math.max(padL + plotW - splitX, 0)}
                          height={Math.max(splitY - padT, 0)}
                          fill={dark ? 'rgba(16, 185, 129, 0.09)' : 'rgba(209, 250, 229, 0.45)'}
                        />
                        {/* Bottom-Left: En desarrollo */}
                        <rect
                          x={padL}
                          y={splitY}
                          width={Math.max(splitX - padL, 0)}
                          height={Math.max(padT + plotH - splitY, 0)}
                          fill={dark ? 'rgba(148, 163, 184, 0.05)' : 'rgba(241, 245, 249, 0.55)'}
                        />
                        {/* Bottom-Right: Base estable */}
                        <rect
                          x={splitX}
                          y={splitY}
                          width={Math.max(padL + plotW - splitX, 0)}
                          height={Math.max(padT + plotH - splitY, 0)}
                          fill={dark ? 'rgba(104, 44, 124, 0.12)' : 'rgba(243, 232, 255, 0.42)'}
                        />

                        {/* Plot Border */}
                        <rect
                          x={padL}
                          y={padT}
                          width={plotW}
                          height={plotH}
                          rx="8"
                          fill="none"
                          stroke={dark ? '#334155' : '#E2DCEB'}
                          strokeWidth="1"
                        />

                        {/* Median Quadrant Dividers */}
                        <line
                          x1={splitX}
                          y1={padT}
                          x2={splitX}
                          y2={padT + plotH}
                          stroke={dark ? '#64748b' : '#94A3B8'}
                          strokeWidth="1.2"
                          strokeDasharray="4 4"
                        />
                        <line
                          x1={padL}
                          y1={splitY}
                          x2={padL + plotW}
                          y2={splitY}
                          stroke={dark ? '#64748b' : '#94A3B8'}
                          strokeWidth="1.2"
                          strokeDasharray="4 4"
                        />

                        {/* Quadrant Corner Labels */}
                        <text
                          x={padL + 8}
                          y={padT + 15}
                          fontSize="10"
                          fontWeight="800"
                          fill={dark ? '#FBBF24' : '#B45309'}
                        >
                          ⚡ Depende de virales
                        </text>
                        <text
                          x={padL + plotW - 8}
                          y={padT + 15}
                          textAnchor="end"
                          fontSize="10"
                          fontWeight="800"
                          fill={dark ? '#34D399' : '#047857'}
                        >
                          ⭐ Constante y viral
                        </text>
                        <text
                          x={padL + 8}
                          y={padT + plotH - 8}
                          fontSize="10"
                          fontWeight="700"
                          fill={dark ? '#94A3B8' : '#64748B'}
                        >
                          🌱 En desarrollo
                        </text>
                        <text
                          x={padL + plotW - 8}
                          y={padT + plotH - 8}
                          textAnchor="end"
                          fontSize="10"
                          fontWeight="800"
                          fill={dark ? '#C084FC' : '#682C7C'}
                        >
                          🛡️ Base estable
                        </text>

                        {/* Axis Titles */}
                        <text
                          x={padL + plotW / 2}
                          y={H - 9}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="700"
                          fill={dark ? '#CBD5E1' : '#475569'}
                        >
                          Resultado de un post normal (de menor a mayor consistencia) →
                        </text>
                        <text
                          x={14}
                          y={padT + plotH / 2}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="700"
                          fill={dark ? '#CBD5E1' : '#475569'}
                          transform={`rotate(-90 14 ${padT + plotH / 2})`}
                        >
                          Mejor post viral (techo) →
                        </text>

                        {/* Interactive Bubbles */}
                        {points.map((pt) => {
                          const isSelected = activeTypical?.key === pt.key;
                          return (
                            <g
                              key={pt.key}
                              className="cursor-pointer"
                              onClick={() => setSelectedTypicalKey(pt.key)}
                              onMouseEnter={() => setSelectedTypicalKey(pt.key)}
                            >
                              {isSelected && (
                                <circle
                                  cx={pt.cx}
                                  cy={pt.cy}
                                  r={pt.radius + 6}
                                  fill={pt.color}
                                  fillOpacity={0.2}
                                  stroke={pt.color}
                                  strokeWidth="1.8"
                                />
                              )}
                              <circle
                                cx={pt.cx}
                                cy={pt.cy}
                                r={pt.radius}
                                fill={pt.color}
                                fillOpacity={isSelected ? 0.96 : 0.8}
                                stroke="#FFFFFF"
                                strokeWidth={isSelected ? 2.5 : 1.8}
                              />
                              <text
                                x={pt.cx}
                                y={pt.cy + 3.5}
                                textAnchor="middle"
                                fontSize={pt.radius >= 15 ? '9.5' : '8'}
                                fontWeight="800"
                                fill="#FFFFFF"
                              >
                                {formatCompact(pt.median).replace(' ', '')}
                              </text>
                              <text
                                x={pt.alignLeft ? pt.cx - pt.radius - 5 : pt.cx}
                                y={pt.alignLeft ? pt.cy + 3 : pt.cy + pt.labelDy}
                                textAnchor={pt.alignLeft ? 'end' : 'middle'}
                                fontSize="10"
                                fontWeight={isSelected ? '800' : '700'}
                                fill={isSelected ? (dark ? '#FFFFFF' : '#1E1B4B') : (dark ? '#CBD5E1' : '#334155')}
                              >
                                {pt.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    );
                  })()}
                </div>

                {/* Quick selector pills for easy mobile tapping */}
                <div className="flex flex-wrap gap-1.5">
                  {typicalData.rows.map((r) => {
                    const active = activeTypical?.key === r.key;
                    return (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => setSelectedTypicalKey(r.key)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? 'text-white shadow-xs'
                            : 'bg-[#F7F6FA] text-[#635C72] ring-1 ring-[#E5E0EB] hover:bg-white hover:text-[#292035] dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
                        }`}
                        style={active ? { backgroundColor: r.color } : undefined}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: active ? '#FFFFFF' : r.color }}
                        />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* VISTA 2: Salto Viral (Dumbbell limpio: Post normal ● ━━ ×N ━━ ★ Mejor post) */
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F7F6FA] px-3 py-1.5 text-[11px] text-[#635C72] dark:bg-slate-800/70 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#682C7C]" />
                    <strong>Post normal</strong> (día a día)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#008991]" />
                    <strong>Post más viral</strong> (techo)
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
                    <Flame className="h-3 w-3" /> ×N = salto viral
                  </span>
                </div>

                {typicalData.rows.map((r) => {
                  const xMed = Math.min(Math.max(scaleDumbbell(r.median, typicalData.globalMax), 3), 94);
                  const xMax = Math.min(Math.max(scaleDumbbell(r.max, typicalData.globalMax), xMed + 4), 97);
                  const isSelected = activeTypical?.key === r.key;
                  const ratioLabel = r.viralRatio >= 10 ? `${Math.round(r.viralRatio)}×` : `${r.viralRatio}×`;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setSelectedTypicalKey(r.key)}
                      className={`w-full rounded-xl border p-2.5 text-left transition ${
                        isSelected
                          ? 'border-[#682C7C]/40 bg-[#F7F6FA] dark:border-purple-400/40 dark:bg-slate-800/80'
                          : 'border-transparent hover:border-[#E5E0EB] hover:bg-[#F7F6FA]/70 dark:hover:border-slate-700 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs">
                        <div className="flex items-center gap-1.5">
                          {typicalGroupBy === 'brand' ? (
                            <BrandBadge brand={r.key} avatarUrl={r.avatarUrl} size="xs" />
                          ) : (
                            <SocialIcon platform={r.key} className="h-3.5 w-3.5" />
                          )}
                          <span className="font-bold text-[#292035] dark:text-white">{r.label}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.profile.badgeClass}`}>
                            {r.profile.emoji} {r.profile.label}
                          </span>
                        </div>
                        <span className="tabular-nums text-[11px] text-[#635C72] dark:text-slate-300">
                          Normal <strong className="text-[#292035] dark:text-white">{formatExact(r.median)}</strong> → Pico{' '}
                          <strong className="text-[#008991] dark:text-teal-300">{formatCompact(r.max)}</strong>
                        </span>
                      </div>

                      {/* Clean Dumbbell Track */}
                      <div className="relative h-6 w-full">
                        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-slate-100 dark:bg-slate-800" />
                        {/* Connector Line */}
                        <div
                          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full opacity-75"
                          style={{
                            left: `${xMed}%`,
                            width: `${Math.max(xMax - xMed, 2)}%`,
                            background: `linear-gradient(90deg, ${r.color}, #008991)`,
                          }}
                        />
                        {/* Jump Multiple Pill in the middle of connector */}
                        {xMax - xMed >= 14 && (
                          <span
                            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#E5E0EB] bg-white px-1.5 py-0.2 text-[9.5px] font-extrabold tabular-nums text-[#292035] shadow-xs dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300"
                            style={{ left: `${(xMed + xMax) / 2}%` }}
                          >
                            {ratioLabel}
                          </span>
                        )}
                        {/* Typical Post Dot */}
                        <span
                          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-xs dark:border-slate-900"
                          style={{ left: `${xMed}%`, backgroundColor: r.color }}
                          title={`Post normal: ${formatExact(r.median)}`}
                        />
                        {/* Peak Viral Post Diamond */}
                        <span
                          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2 border-white bg-[#008991] shadow-xs dark:border-slate-900"
                          style={{ left: `${xMax}%` }}
                          title={`Post más viral: ${formatExact(r.max)}`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Interactive Selected Brand / Network Spotlight Card */}
          {activeTypical ? (
            <div className="mt-4 rounded-2xl border border-[#E5E0EB] bg-[#F7F6FA] p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {typicalGroupBy === 'brand' ? (
                    <BrandBadge brand={activeTypical.key} avatarUrl={activeTypical.avatarUrl} size="sm" />
                  ) : (
                    <SocialIcon platform={activeTypical.key} className="h-4 w-4" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-[#292035] dark:text-white">{activeTypical.label}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${activeTypical.profile.badgeClass}`}>
                        {activeTypical.profile.emoji} {activeTypical.profile.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#635C72] dark:text-slate-400">
                      {activeTypical.profile.hint}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white p-2 text-center ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-700">
                  <div className="text-[10px] font-semibold text-[#635C72] dark:text-slate-400">Post normal</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#292035] dark:text-white">
                    {formatExact(activeTypical.median)}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-2 text-center ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-700">
                  <div className="text-[10px] font-semibold text-[#635C72] dark:text-slate-400">Mejor post</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#008991] dark:text-teal-300">
                    {formatCompact(activeTypical.max)}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-2 text-center ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-700">
                  <div className="text-[10px] font-semibold text-[#635C72] dark:text-slate-400">Salto viral</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                    {activeTypical.viralRatio >= 10
                      ? `${Math.round(activeTypical.viralRatio)}×`
                      : `${activeTypical.viralRatio}×`}
                  </div>
                </div>
              </div>

              {activeTypical.topPost && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 text-[11px] text-[#635C72] ring-1 ring-[#E5E0EB] dark:bg-slate-900/70 dark:text-slate-300 dark:ring-slate-700">
                  <p className="min-w-0 flex-1 truncate">
                    <strong className="text-[#292035] dark:text-white">Post pico ({formatDateShort(activeTypical.topPost.date)}):</strong>{' '}
                    {(activeTypical.topPost.caption || 'Publicación destacada sin texto').slice(0, 90)}
                  </p>
                  {activeTypical.topPost.permalink && (
                    <a
                      href={activeTypical.topPost.permalink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-bold text-[#008991] hover:underline dark:text-teal-300"
                    >
                      Ver post
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-[#F7F6FA] px-3.5 py-2.5 text-xs text-[#292035] dark:bg-slate-800/60 dark:text-slate-200">
              <strong>Conclusión:</strong> Sin suficientes publicaciones destacadas en esta selección.
            </div>
          )}
        </div>

        {/* 2. Participación por marca y red social (simple, sin Marimekko) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div>
            <div className="mb-4">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#008991]" />
                <h2 className="font-display text-base font-bold text-[#292035] dark:text-white">
                  Participación por marca y peso de cada red social
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#635C72] dark:text-slate-400">
                Cuánto aporta cada marca al total y en qué redes consigue esas interacciones
              </p>
              <ChartContextBadges analytics={analytics} />
            </div>

            {brandNetMix.rows.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#635C72]">Sin interacciones registradas en esta selección.</p>
            ) : (
              <div className="space-y-3">
                {brandNetMix.rows.slice(0, 7).map((row) => {
                  const barTotalPct = Math.max(row.sharePct, 4);
                  return (
                    <div key={row.brand} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2">
                          <BrandBadge brand={row.brand} avatarUrl={row.avatarUrl} size="xs" />
                          <span className="truncate font-bold text-[#292035] dark:text-white">{row.short}</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.stacks.map((st) => (
                            <span
                              key={st.platform}
                              title={`${row.short} en ${st.label}: ${st.pctOfBrand.toFixed(1).replace('.', ',')} % (${formatExact(st.val)})`}
                              className="inline-flex items-center gap-1 rounded-md bg-[#F7F6FA] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#292035] ring-1 ring-[#E5E0EB]/80 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
                            >
                              <SocialIcon platform={st.platform} className="h-3 w-3 shrink-0" />
                              <span>{st.pctOfBrand >= 1 ? `${st.pctOfBrand.toFixed(0)}%` : '<1%'}</span>
                            </span>
                          ))}
                          <span className="ml-1 shrink-0 tabular-nums text-[11px]">
                            <strong className="text-[#682C7C] dark:text-teal-300">{row.sharePct.toFixed(1).replace('.', ',')} %</strong>{' '}
                            <span className="text-[#635C72] dark:text-slate-400">({formatCompact(row.engagement)})</span>
                          </span>
                        </div>
                      </div>
                      <div className="flex h-6 w-full gap-[1px] overflow-hidden rounded-lg bg-[#F7F6FA] dark:bg-slate-800">
                        {row.stacks.map((st) => {
                          const segWidth = Math.max((st.pctOfBrand * barTotalPct) / 100, 1.4);
                          const showIcon = segWidth >= 4.2;
                          const showPct = segWidth >= 10.5;
                          return (
                            <div
                              key={st.platform}
                              title={`${row.short} · ${st.label}: ${st.pctOfBrand.toFixed(1).replace('.', ',')} % de la marca (${formatExact(st.val)})`}
                              className="flex items-center justify-center gap-1 overflow-hidden px-1 transition-opacity hover:opacity-90"
                              style={{
                                width: `${segWidth}%`,
                                backgroundColor: st.color,
                              }}
                            >
                              {showIcon && (
                                <SocialIcon platform={st.platform} className="h-3.5 w-3.5 shrink-0" color="#ffffff" />
                              )}
                              {showPct && (
                                <span className="truncate text-[10px] font-bold tabular-nums text-white">
                                  {st.pctOfBrand.toFixed(0)}%
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <div className="mt-2 flex flex-wrap items-center gap-4 pt-1 text-[11px] text-[#635C72] dark:text-slate-300">
                  {['facebook', 'instagram', 'tiktok', 'twitter'].map((pl) => (
                    <span key={pl} className="inline-flex items-center gap-1.5 font-semibold">
                      <SocialIcon platform={pl} className="h-3.5 w-3.5" />
                      {PLATFORM_META[pl]?.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 rounded-xl bg-[#F7F6FA] px-3.5 py-2.5 text-xs text-[#292035] dark:bg-slate-800/60 dark:text-slate-200">
            <strong>Conclusión:</strong>{' '}
            {brandNetMix.leader
              ? `${brandNetMix.leader.short} aporta el ${brandNetMix.leader.sharePct.toFixed(1).replace('.', ',')} % de la conversación visible${brandNetMix.leaderTopNet ? `, impulsada principalmente por ${brandNetMix.leaderTopNet.label} (${brandNetMix.leaderTopNet.pctOfBrand.toFixed(0)} % de su marca)` : ''}.`
              : 'Sin actividad para distribuir por red social.'}
          </div>
        </div>
      </div>

      {/* Row B: ¿A qué hora hay más impacto? + 1.ª vs 2.ª mitad por Marca o Red */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 3. Reloj horario 24h / 7 días (sin nombre técnico) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#682C7C] dark:text-teal-300" />
                  <h2 className="font-display text-base font-bold text-[#292035] dark:text-white">
                    ¿A qué hora y qué día hay más impacto? ({roseMode === 'hours' ? '24h' : '7 días'})
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#635C72] dark:text-slate-400">
                  Muestra qué bloque horario o día concentra más respuesta en la muestra (pétalo turquesa = horario pico)
                </p>
                <ChartContextBadges analytics={analytics} extra={['Muestra de destacadas']} />
              </div>

              <div className="flex rounded-lg bg-[#F7F6FA] p-0.5 text-[11px] font-semibold ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:ring-slate-700">
                <button
                  type="button"
                  onClick={() => setRoseMode('hours')}
                  className={`rounded-md px-2 py-1 transition ${roseMode === 'hours' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                >
                  Por hora
                </button>
                <button
                  type="button"
                  onClick={() => setRoseMode('days')}
                  className={`rounded-md px-2 py-1 transition ${roseMode === 'days' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                >
                  Por día
                </button>
              </div>
            </div>

            <div className="flex flex-col items-center">
              <svg viewBox="0 0 320 270" className="h-[235px] w-full max-w-[330px]">
                {[30, 60, 92].map((r) => (
                  <circle
                    key={r}
                    cx={160}
                    cy={135}
                    r={r}
                    fill="none"
                    stroke={dark ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.28)'}
                    strokeDasharray="3 3"
                  />
                ))}
                {roseData.items.map((item, i) => {
                  const n = roseData.items.length;
                  const step = 360 / n;
                  const ratio = item.engagement > 0 ? Math.sqrt(item.engagement / roseData.maxVal) : 0;
                  const r = Math.max(ratio * 92, item.engagement > 0 ? 10 : 3);
                  const startA = i * step + 1;
                  const endA = (i + 1) * step - 1;
                  const isPeak = item.engagement === roseData.maxVal && item.engagement > 0;
                  const fillCol = isPeak
                    ? '#008991'
                    : hoveredPetal?.label === item.label
                      ? '#8b5cf6'
                      : '#682C7C';

                  const labelRad = ((i + 0.5) * step - 90) * (Math.PI / 180);
                  const lx = 160 + 111 * Math.cos(labelRad);
                  const ly = 135 + 111 * Math.sin(labelRad);
                  const showTick = roseMode === 'days' || i % 3 === 0;

                  return (
                    <g key={item.label}>
                      <path
                        d={wedgePath(160, 135, r, startA, endA)}
                        fill={fillCol}
                        fillOpacity={isPeak ? 0.92 : 0.7}
                        stroke={dark ? '#0f172a' : '#ffffff'}
                        strokeWidth={1.2}
                        className="cursor-pointer transition-opacity hover:opacity-100"
                        onMouseEnter={() => setHoveredPetal(item)}
                        onMouseLeave={() => setHoveredPetal(null)}
                      />
                      {showTick && (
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
                <circle cx={160} cy={135} r={8} fill={dark ? '#0f172a' : '#ffffff'} />
              </svg>
            </div>
          </div>

          <div className="mt-3 rounded-xl bg-[#F7F6FA] px-3.5 py-2.5 text-xs text-[#292035] dark:bg-slate-800/60 dark:text-slate-200">
            <strong>Conclusión:</strong>{' '}
            {hoveredPetal
              ? `${hoveredPetal.label}: ${formatExact(hoveredPetal.engagement)} interacciones en ${hoveredPetal.posts} publicaciones destacadas.`
              : roseData.peak && roseData.peak.engagement > 0
                ? roseMode === 'hours'
                  ? `El mayor impacto horario ocurre a las ${roseData.peak.label} con ${formatExact(roseData.peak.engagement)} interacciones en ${roseData.peak.posts} publicaciones.`
                  : `El día de mayor respuesta en la muestra es ${roseData.peak.label} con ${formatExact(roseData.peak.engagement)} interacciones.`
                : 'Sin publicaciones destacadas en este horario.'}
          </div>
        </div>

        {/* 4. Evolución 1.ª mitad vs 2.ª mitad (sin superposición, con selector Marca | Red) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <GitCompareArrows className="h-4 w-4 text-[#008991]" />
                  <h2 className="font-display text-base font-bold text-[#292035] dark:text-white">
                    Cambio dentro del periodo: 1.ª vs. 2.ª mitad
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#635C72] dark:text-slate-400">
                  Compara la <strong>1.ª mitad</strong> ({halfComparison.h1Range}) contra la <strong>2.ª mitad</strong> ({halfComparison.h2Range})
                </p>
                <ChartContextBadges analytics={analytics} />
              </div>

              <div className="flex rounded-lg bg-[#F7F6FA] p-0.5 text-[11px] font-semibold ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:ring-slate-700">
                <button
                  type="button"
                  onClick={() => setHalfGroupBy('brand')}
                  className={`rounded-md px-2 py-1 transition ${halfGroupBy === 'brand' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                >
                  Por marca
                </button>
                <button
                  type="button"
                  onClick={() => setHalfGroupBy('platform')}
                  className={`rounded-md px-2 py-1 transition ${halfGroupBy === 'platform' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                >
                  Por red
                </button>
              </div>
            </div>

            {halfComparison.items.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#635C72]">Sin datos comparativos en este rango.</p>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-12 border-b border-[#E5E0EB] pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#635C72] dark:border-slate-800 dark:text-slate-400">
                  <span className="col-span-4">{halfGroupBy === 'brand' ? 'Marca' : 'Red social'}</span>
                  <span className="col-span-3 text-right">1.ª mitad</span>
                  <span className="col-span-3 text-right">2.ª mitad</span>
                  <span className="col-span-2 text-right">Cambio</span>
                </div>

                <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
                  {halfComparison.items.map((item) => {
                    const isUp = item.deltaPct >= 10;
                    const isDown = item.deltaPct <= -10;
                    const w1 = (item.v1 / halfComparison.maxV) * 100;
                    const w2 = (item.v2 / halfComparison.maxV) * 100;
                    return (
                      <div key={item.key} className="rounded-xl bg-[#F7F6FA]/70 p-2 text-xs dark:bg-slate-800/40">
                        <div className="grid grid-cols-12 items-center gap-1">
                          <span className="col-span-4 flex min-w-0 items-center gap-1.5">
                            {item.platform ? (
                              <SocialIcon platform={item.platform} className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <BrandBadge brand={item.brandName} avatarUrl={item.avatarUrl} size="xs" />
                            )}
                            <span className="truncate font-bold text-[#292035] dark:text-white">{item.label}</span>
                          </span>
                          <span className="col-span-3 text-right tabular-nums text-[#635C72] dark:text-slate-300">
                            {formatCompact(item.v1)}
                          </span>
                          <span className="col-span-3 text-right font-bold tabular-nums text-[#292035] dark:text-white">
                            {formatCompact(item.v2)}
                          </span>
                          <span
                            className={`col-span-2 inline-flex items-center justify-end gap-0.5 font-bold tabular-nums ${
                              isUp ? 'text-[#008991]' : isDown ? 'text-rose-600' : 'text-[#635C72]'
                            }`}
                          >
                            {isUp ? (
                              <ArrowUpRight className="h-3 w-3" />
                            ) : isDown ? (
                              <ArrowDownRight className="h-3 w-3" />
                            ) : (
                              <Minus className="h-3 w-3" />
                            )}
                            {item.deltaPct >= 0 ? `+${item.deltaPct.toFixed(0)}%` : `${item.deltaPct.toFixed(0)}%`}
                          </span>
                        </div>
                        <div className="mt-1.5 space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700">
                            <div className="h-full rounded-full bg-slate-400" style={{ width: `${Math.max(w1, 1.5)}%` }} />
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700">
                            <div className="h-full rounded-full" style={{ width: `${Math.max(w2, 1.5)}%`, backgroundColor: item.color }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 rounded-xl bg-[#F7F6FA] px-3.5 py-2.5 text-xs text-[#292035] dark:bg-slate-800/60 dark:text-slate-200">
            <strong>Conclusión:</strong>{' '}
            {halfComparison.topGrower
              ? `En el tramo reciente (${halfComparison.h2Range}), ${halfComparison.topGrower.label} lideró el crecimiento (${halfComparison.topGrower.deltaPct >= 0 ? '+' : ''}${halfComparison.topGrower.deltaPct.toFixed(0)} %)${halfComparison.topDropper && halfComparison.topDropper.key !== halfComparison.topGrower.key && halfComparison.topDropper.deltaPct < 0 ? `, mientras que ${halfComparison.topDropper.label} retrocedió ${halfComparison.topDropper.deltaPct.toFixed(0)} %.` : '.'}`
              : 'Sin suficiente rango temporal para comparar dos mitades.'}
          </div>
        </div>
      </div>
    </div>
  );
}
