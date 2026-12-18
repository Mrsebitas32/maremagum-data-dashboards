import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BarChart2, Clock, GitCompareArrows, Layers, Minus } from 'lucide-react';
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
  const [adaptedScale, setAdaptedScale] = useState(true);
  const [hoveredTypical, setHoveredTypical] = useState(null);

  const [roseMode, setRoseMode] = useState('hours'); // 'hours' | 'days'
  const [hoveredPetal, setHoveredPetal] = useState(null);

  const [halfGroupBy, setHalfGroupBy] = useState('brand'); // 'brand' | 'platform'

  // 1. Lo habitual (mediana) vs. publicación pico por Marca o Red
  const typicalData = useMemo(() => {
    const groups = new Map();
    for (const p of filteredPosts) {
      const key = typicalGroupBy === 'brand' ? p.brand : p.platform;
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p.engagement || 0);
    }

    const rows = Array.from(groups.entries())
      .map(([key, arr]) => {
        const sorted = [...arr].sort((a, b) => a - b);
        const median = Math.round(computeMedianSimple(sorted));
        const max = sorted[sorted.length - 1];
        const meta = typicalGroupBy === 'brand' ? BRAND_META[key] : PLATFORM_META[key];
        return {
          key,
          label: meta?.short || meta?.label || key,
          color: meta?.color || '#682C7C',
          n: sorted.length,
          median,
          max,
        };
      })
      .filter((r) => r.n >= 2)
      .sort((a, b) => b.median - a.median);

    const globalMax = Math.max(...rows.map((r) => r.max), 1);
    return { rows, globalMax, leader: rows[0] || null, topPeak: [...rows].sort((a, b) => b.max - a.max)[0] || null };
  }, [filteredPosts, typicalGroupBy]);

  const scaleBar = (v, maxV) => {
    if (v <= 0) return 0;
    if (adaptedScale) {
      return (Math.log10(1 + v) / Math.log10(1 + maxV)) * 100;
    }
    return (v / maxV) * 100;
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
        {/* 1. Rendimiento habitual vs. publicación pico */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart2 className="h-4 w-4 text-[#682C7C] dark:text-purple-400" />
                  <h2 className="font-display text-base font-bold text-[#292035] dark:text-white">
                    Rendimiento habitual frente a publicación pico
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#635C72] dark:text-slate-400">
                  Compara el resultado típico de cada post (mediana) con su publicación más alta
                </p>
                <ChartContextBadges analytics={analytics} extra={['Muestra de destacadas']} />
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex rounded-lg bg-[#F7F6FA] p-0.5 text-[11px] font-semibold ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:ring-slate-700">
                  <button
                    type="button"
                    onClick={() => setTypicalGroupBy('brand')}
                    className={`rounded-md px-2 py-1 transition ${typicalGroupBy === 'brand' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                  >
                    Marcas
                  </button>
                  <button
                    type="button"
                    onClick={() => setTypicalGroupBy('platform')}
                    className={`rounded-md px-2 py-1 transition ${typicalGroupBy === 'platform' ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white' : 'text-[#635C72] dark:text-slate-400'}`}
                  >
                    Redes
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setAdaptedScale(!adaptedScale)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold ring-1 transition ${
                    adaptedScale
                      ? 'bg-[#682C7C]/10 text-[#682C7C] ring-[#682C7C]/30 dark:bg-teal-500/15 dark:text-teal-300'
                      : 'bg-[#F7F6FA] text-[#635C72] ring-[#E5E0EB] dark:bg-slate-800 dark:text-slate-300'
                  }`}
                  title="Alterna entre escala adaptada (evita que un pico viral aplaste las barras pequeñas) y escala lineal"
                >
                  {adaptedScale ? 'Escala adaptada' : 'Lineal'}
                </button>
              </div>
            </div>

            {typicalData.rows.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#635C72]">Sin muestra suficiente para comparar.</p>
            ) : (
              <div className="space-y-3">
                {typicalData.rows.map((r) => {
                  const wMed = scaleBar(r.median, typicalData.globalMax);
                  const wMax = scaleBar(r.max, typicalData.globalMax);
                  return (
                    <div
                      key={r.key}
                      onMouseEnter={() => setHoveredTypical(r)}
                      onMouseLeave={() => setHoveredTypical(null)}
                      className="rounded-xl p-1.5 transition hover:bg-[#F7F6FA] dark:hover:bg-slate-800/50"
                    >
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-bold text-[#292035] dark:text-white">
                          {r.label} <span className="font-normal text-[#635C72] dark:text-slate-400">({r.n} posts)</span>
                        </span>
                        <span className="tabular-nums text-[11px] text-[#635C72] dark:text-slate-300">
                          Típico <strong className="text-[#682C7C] dark:text-purple-300">{formatExact(r.median)}</strong> · Pico{' '}
                          <strong className="text-[#008991] dark:text-teal-300">{formatCompact(r.max)}</strong>
                        </span>
                      </div>
                      <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#F7F6FA] dark:bg-slate-800">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-[#008991]/25"
                          style={{ width: `${Math.max(wMax, 2)}%` }}
                        />
                        <div
                          className="absolute inset-y-0 left-0 rounded-full"
                          style={{ width: `${Math.max(wMed, 2)}%`, backgroundColor: r.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 rounded-xl bg-[#F7F6FA] px-3.5 py-2.5 text-xs text-[#292035] dark:bg-slate-800/60 dark:text-slate-200">
            <strong>Conclusión:</strong>{' '}
            {hoveredTypical
              ? `${hoveredTypical.label} logra habitualmente ${formatExact(hoveredTypical.median)} interacciones por post y alcanzó un máximo de ${formatExact(hoveredTypical.max)}.`
              : typicalData.leader
                ? `${typicalData.leader.label} mantiene el rendimiento típico más constante (${formatExact(typicalData.leader.median)} inter. por post); el pico más alto llegó a ${formatExact(typicalData.topPeak?.max)} en ${typicalData.topPeak?.label}.`
                : 'Sin suficientes publicaciones destacadas en esta selección.'}
          </div>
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
