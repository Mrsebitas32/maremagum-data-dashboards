import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  BarChart3,
  Clock,
  Compass,
  Layers,
  MessageSquareMore,
  Orbit,
  PieChart as PieIcon,
  Sparkles,
} from 'lucide-react';
import {
  BRAND_META,
  formatCompact,
  formatExact,
  formatPct,
  PLATFORM_META,
} from '../utils/formatters';
import { SocialIcon, SocialSvgGlyph } from './SocialIcons';
import BrandBadge from './BrandBadge';
import ChartContextBadges from './ChartContextBadges';
import DataVizCatalogCharts from './DataVizCatalogCharts';

const RADAR_AXES = ['Interacciones', 'Audiencia', 'Volumen', 'Eficiencia', 'Video'];
const DAYS_ORDER = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function VisualLabTab({ analytics, dark, onInspectProfile }) {
  const {
    channelRows,
    brandRadar,
    dayHourGrid,
    brandStats,
    platformMix,
    filteredPosts,
    kpis,
  } = analytics;

  // 1. Bubble state
  const [bubbleMetricY, setBubbleMetricY] = useState('engagement'); // 'engagement' | 'engRate'

  // 2. Radar selected brands (default top 3 active brands)
  const [radarSelected, setRadarSelected] = useState(() =>
    brandRadar.slice(0, 3).map((b) => b.name)
  );

  // 3. Heatmap metric
  const [heatMetric, setHeatMetric] = useState('engagement'); // 'engagement' | 'posts'
  const [hoveredCell, setHoveredCell] = useState(null);

  // 4. Brand x Network matrix metric
  const [matrixMode, setMatrixMode] = useState('engagement'); // 'engagement' | 'avg'

  const axisColor = dark ? '#64748b' : '#94a3b8';
  const axisLabelColor = dark ? '#cbd5e1' : '#334155';
  const gridColor = dark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(148, 163, 184, 0.18)';

  // Scatter points (only channels with posts > 0)
  const scatterData = useMemo(() => {
    return channelRows
      .filter((ch) => ch.window.posts > 0)
      .map((ch) => ({
        key: ch.key,
        name: ch.name,
        brand: ch.brand,
        brandShort: BRAND_META[ch.brand]?.short || ch.brand,
        color: BRAND_META[ch.brand]?.color || '#6366f1',
        platform: PLATFORM_META[ch.platform]?.label || ch.platform,
        posts: ch.window.posts,
        engagement: ch.window.engagement,
        engRate: Number((ch.window.engRate ?? 0).toFixed(2)),
        followers: Math.max(ch.window.followersEnd ?? 0, 500),
        followersExact: ch.window.followersEnd ?? 0,
        avgPerPost: Math.round(ch.window.avgEngPerPost ?? 0),
        rawChannel: ch,
      }));
  }, [channelRows]);

  const scatterMedians = useMemo(() => {
    if (!scatterData.length) return { posts: 0, y: 0 };
    const sortedX = [...scatterData].map((d) => d.posts).sort((a, b) => a - b);
    const sortedY = [...scatterData].map((d) => d[bubbleMetricY]).sort((a, b) => a - b);
    const mid = Math.floor(sortedX.length / 2);
    return {
      posts: sortedX[mid] || 0,
      y: sortedY[mid] || 0,
    };
  }, [scatterData, bubbleMetricY]);

  // Pareto 80/20 channel concentration (Top 10 canales + Resto agrupado para lectura limpia)
  const paretoInfo = useMemo(() => {
    const active = channelRows
      .filter((c) => c.window.engagement > 0)
      .sort((a, b) => b.window.engagement - a.window.engagement);
    const total = active.reduce((s, c) => s + c.window.engagement, 0);
    let cum = 0;
    let top80Count = 0;
    let reached80 = false;
    const allRows = active.map((c, idx) => {
      cum += c.window.engagement;
      const cumPct = total > 0 ? (cum / total) * 100 : 0;
      if (!reached80) {
        top80Count += 1;
        if (cumPct >= 80) reached80 = true;
      }
      return {
        rank: `#${idx + 1}`,
        shortName: c.name.length > 14 ? `${c.name.slice(0, 13)}…` : c.name,
        fullName: c.name,
        brandShort: BRAND_META[c.brand]?.short || c.brand,
        color: BRAND_META[c.brand]?.color || '#6366f1',
        platform: c.platform,
        engagement: c.window.engagement,
        sharePct: total > 0 ? Number(((c.window.engagement / total) * 100).toFixed(1)) : 0,
        cumPct: Number(cumPct.toFixed(1)),
        rawChannel: c,
      };
    });
    const top80Share = allRows[top80Count - 1]?.cumPct || 0;
    let displayRows = allRows;
    if (allRows.length > 10) {
      const top10 = allRows.slice(0, 10);
      const rest = allRows.slice(10);
      const restEng = rest.reduce((s, r) => s + r.engagement, 0);
      displayRows = [
        ...top10,
        {
          rank: `+${rest.length}`,
          shortName: `Resto (${rest.length})`,
          fullName: `Resto de ${rest.length} canales activos`,
          brandShort: 'Varios',
          color: '#94a3b8',
          platform: null,
          engagement: restEng,
          sharePct: total > 0 ? Number(((restEng / total) * 100).toFixed(1)) : 0,
          cumPct: 100,
          rawChannel: null,
        },
      ];
    }
    return {
      rows: displayRows,
      topChannel: allRows[0] || null,
      totalActive: active.length,
      top80Count,
      top80Share,
    };
  }, [channelRows]);

  // Strategic Brand x Platform matrix
  const brandPlatformMatrix = useMemo(() => {
    const platforms = ['facebook', 'instagram', 'tiktok', 'twitter'];
    let maxCell = 1;
    const rows = brandStats.map((b) => {
      const cells = {};
      for (const p of platforms) {
        const chs = channelRows.filter((c) => c.brand === b.name && c.platform === p);
        const eng = chs.reduce((s, c) => s + c.window.engagement, 0);
        const posts = chs.reduce((s, c) => s + c.window.posts, 0);
        const avg = posts > 0 ? eng / posts : 0;
        const val = matrixMode === 'engagement' ? eng : avg;
        if (val > maxCell) maxCell = val;
        cells[p] = { count: chs.length, eng, posts, avg, val };
      }
      return { brand: b, cells };
    });
    return { platforms, rows, maxCell };
  }, [brandStats, channelRows, matrixMode]);

  // Post Shares vs Comments Comparison (handles null shares honestly)
  const postScatter = useMemo(() => {
    const list = (filteredPosts || [])
      .filter((p) => (p.shares !== null && p.shares > 0) || (p.comments || 0) > 0)
      .slice(0, 140)
      .map((p) => ({
        uid: p.uid,
        caption: (p.caption || 'Sin texto').slice(0, 110),
        brandShort: BRAND_META[p.brand]?.short || p.brand,
        color: BRAND_META[p.brand]?.color || '#6366f1',
        profile: p.profile_name,
        platform: PLATFORM_META[p.platform]?.label || p.platform,
        shares: p.shares ?? 0,
        sharesRaw: p.shares,
        comments: p.comments || 0,
        likes: Math.max(p.likes || 0, 10),
        likesExact: p.likes || 0,
        engagement: p.engagement || 0,
        permalink: p.permalink,
      }));
    const sx = [...list].map((d) => d.shares).sort((a, b) => a - b);
    const sy = [...list].map((d) => d.comments).sort((a, b) => a - b);
    const mid = Math.floor(list.length / 2);
    return {
      rows: list,
      medShares: sx[mid] || 0,
      medComments: sy[mid] || 0,
    };
  }, [filteredPosts]);

  // Radar chart data array
  const activeRadarBrands = useMemo(() => {
    const matched = brandRadar.filter((b) => radarSelected.includes(b.name));
    return matched.length ? matched : brandRadar.slice(0, 3);
  }, [brandRadar, radarSelected]);

  const radarData = useMemo(() => {
    return RADAR_AXES.map((axis) => {
      const row = { axis };
      for (const b of activeRadarBrands) {
        row[b.name] = b.scores[axis] || 0;
      }
      return row;
    });
  }, [activeRadarBrands]);

  const toggleRadarBrand = (name) => {
    setRadarSelected((prev) => {
      if (prev.includes(name)) {
        return prev.length > 1 ? prev.filter((x) => x !== name) : prev;
      }
      if (prev.length >= 5) return [...prev.slice(1), name];
      return [...prev, name];
    });
  };

  // Heatmap stats
  const maxHeatVal = useMemo(
    () => Math.max(...dayHourGrid.map((c) => c[heatMetric] || 0), 1),
    [dayHourGrid, heatMetric]
  );

  const bestWindow = useMemo(() => {
    return dayHourGrid.reduce(
      (best, cur) => (cur.engagement > (best?.engagement ?? -1) ? cur : best),
      null
    );
  }, [dayHourGrid]);

  // Dynamic 1-2 line executive conclusions (Navaja de Ockham)
  const efficiencyConclusion = useMemo(() => {
    if (!scatterData.length) return 'No hay canales con publicaciones en la selección actual.';
    const topVol = [...scatterData].sort((a, b) => b.engagement - a.engagement)[0];
    const topAvg = [...scatterData].sort((a, b) => b.avgPerPost - a.avgPerPost)[0];
    if (topVol.key === topAvg.key) {
      return `${topVol.name} (${topVol.brandShort}) lidera tanto en volumen (${formatCompact(topVol.engagement)} inter.) como en respuesta promedio por publicación (${formatCompact(topVol.avgPerPost)}).`;
    }
    return `${topVol.name} lidera en volumen total (${formatCompact(topVol.engagement)}), mientras que ${topAvg.name} logra el mayor promedio por publicación (${formatCompact(topAvg.avgPerPost)}).`;
  }, [scatterData]);

  const doublePieConclusion = useMemo(() => {
    const topNet = platformMix[0];
    const topBrand = brandStats[0];
    if (!topNet || !topBrand || !kpis.totalEngagement) {
      return 'Sin interacciones suficientes para resumir cuotas de red y marca.';
    }
    const netPct = ((topNet.engagement / kpis.totalEngagement) * 100).toFixed(1);
    return `${PLATFORM_META[topNet.platform]?.label || topNet.platform} concentra el ${netPct}% del volumen en redes y ${topBrand.short} lidera entre las marcas con ${topBrand.sharePct.toFixed(1)}%.`;
  }, [platformMix, brandStats, kpis.totalEngagement]);

  const matrixConclusion = useMemo(() => {
    const topBrand = brandStats[0];
    if (!topBrand) return 'No hay marcas activas en la selección actual.';
    const topPlatform = [...brandPlatformMatrix.platforms]
      .map((p) => {
        const sum = brandPlatformMatrix.rows.reduce((s, r) => s + (r.cells[p]?.eng || 0), 0);
        return { p, sum };
      })
      .sort((a, b) => b.sum - a.sum)[0];
    const pLabel = topPlatform ? PLATFORM_META[topPlatform.p]?.label || topPlatform.p : '—';
    return `${topBrand.short} encabeza la matriz con ${formatCompact(topBrand.engagement)} interacciones, y ${pLabel} concentra el mayor volumen entre plataformas.`;
  }, [brandStats, brandPlatformMatrix]);

  return (
    <div className="space-y-6">
      {/* DataVizCatalogue Special Archetypes: Box & Whisker, Marimekko, Nightingale Rose, Slopegraph */}
      <DataVizCatalogCharts analytics={analytics} dark={dark} />

      {/* Row 1: Bubble Matrix + Brand Radar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Bubble / Scatter Matrix */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Orbit className="h-4 w-4 text-indigo-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Matriz de Eficiencia (Burbujas)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Publicaciones vs. {bubbleMetricY === 'engagement' ? 'Interacciones totales' : 'Tasa relativa (%)'} · tamaño = seguidores · clic para abrir canal
              </p>
              <ChartContextBadges analytics={analytics} extra={['Solo canales con ≥1 pub.']} />
            </div>

            <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                onClick={() => setBubbleMetricY('engagement')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  bubbleMetricY === 'engagement'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                Volumen
              </button>
              <button
                onClick={() => setBubbleMetricY('engRate')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  bubbleMetricY === 'engRate'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                Eng. Rate %
              </button>
            </div>
          </div>

          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 18, right: 24, bottom: 26, left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  type="number"
                  dataKey="posts"
                  name="Publicaciones"
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Publicaciones emitidas (volumen)',
                    position: 'insideBottom',
                    offset: -16,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey={bubbleMetricY}
                  name={bubbleMetricY === 'engagement' ? 'Interacciones' : 'Eng. Rate'}
                  tickFormatter={(v) =>
                    bubbleMetricY === 'engagement' ? formatCompact(v) : `${v}%`
                  }
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  label={{
                    value:
                      bubbleMetricY === 'engagement'
                        ? 'Interacciones totales'
                        : 'Engagement Rate (%)',
                    angle: -90,
                    position: 'insideLeft',
                    offset: -2,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                    style: { textAnchor: 'middle' },
                  }}
                />
                {scatterMedians.posts > 0 && (
                  <ReferenceLine
                    x={scatterMedians.posts}
                    stroke={dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)'}
                    strokeDasharray="4 4"
                    label={{
                      value: `Mediana: ${scatterMedians.posts} posts`,
                      position: 'top',
                      fontSize: 10,
                      fill: axisColor,
                    }}
                  />
                )}
                {scatterMedians.y > 0 && (
                  <ReferenceLine
                    y={scatterMedians.y}
                    stroke={dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)'}
                    strokeDasharray="4 4"
                    label={{
                      value:
                        bubbleMetricY === 'engagement'
                          ? `Mediana: ${formatCompact(scatterMedians.y)}`
                          : `Mediana: ${scatterMedians.y}%`,
                      position: 'insideTopRight',
                      fontSize: 10,
                      fill: axisColor,
                    }}
                  />
                )}
                <ZAxis type="number" dataKey="followers" range={[70, 950]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#6366f1' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {p.name}
                          </span>
                          <span className="text-[10px] text-slate-400">({p.platform})</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{p.brandShort}</p>
                        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                          <span className="text-slate-500">Interacciones:</span>
                          <span className="text-right font-bold text-indigo-600 dark:text-indigo-400">
                            {formatExact(p.engagement)}
                          </span>
                          <span className="text-slate-500">Publicaciones:</span>
                          <span className="text-right font-semibold text-slate-800 dark:text-slate-200">
                            {p.posts}
                          </span>
                          <span className="text-slate-500">Seguidores:</span>
                          <span className="text-right font-semibold text-slate-800 dark:text-slate-200">
                            {formatExact(p.followersExact)}
                          </span>
                          <span className="text-slate-500">Eng. Rate:</span>
                          <span className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatPct(p.engRate)}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={scatterData}
                  onClick={(node) => node?.rawChannel && onInspectProfile(node.rawChannel)}
                  className="cursor-pointer"
                >
                  {scatterData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.color}
                      fillOpacity={0.72}
                      stroke={entry.color}
                      strokeWidth={1.5}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
            <strong className="text-[#682C7C] dark:text-purple-300">Conclusión:</strong> {efficiencyConclusion}
          </p>
        </div>

        {/* Radar Multidimensional */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-5">
          <div className="mb-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-teal-500" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Radar de Fortaleza por Marca
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selecciona hasta 5 marcas para comparar su perfil (escala relativa 0–100 respecto al máximo de la selección)
            </p>
            <ChartContextBadges analytics={analytics} />
          </div>

          <div className="mb-2 flex flex-wrap gap-1.5">
            {brandRadar.map((b) => {
              const active = radarSelected.includes(b.name);
              return (
                <button
                  key={b.name}
                  onClick={() => toggleRadarBrand(b.name)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                  style={active ? { backgroundColor: b.color } : undefined}
                >
                  <BrandBadge brand={b.name} avatarUrl={b.avatarUrl || b.raw?.avatarUrl} size="xs" active={active} />
                  {b.short}
                </button>
              );
            })}
          </div>

          <div className="h-[275px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="52%" outerRadius="72%">
                <PolarGrid stroke={gridColor} />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fontSize: 11, fill: dark ? '#cbd5e1' : '#334155', fontWeight: 600 }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                />
                {activeRadarBrands.map((b) => (
                  <Radar
                    key={b.name}
                    name={b.short}
                    dataKey={b.name}
                    stroke={b.color}
                    fill={b.color}
                    fillOpacity={0.22}
                    strokeWidth={2}
                  />
                ))}
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="rounded-xl border border-slate-200/80 bg-white/95 p-2.5 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
                        <p className="mb-1 text-xs font-bold text-slate-900 dark:text-white">
                          {label}
                        </p>
                        {payload.map((item) => (
                          <div key={item.name} className="flex items-center justify-between gap-3 text-xs">
                            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                              {item.name}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {item.value}/100
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
            <strong className="text-[#682C7C] dark:text-purple-300">Conclusión:</strong>{' '}
            {activeRadarBrands.length
              ? `Comparando ${activeRadarBrands.map((b) => b.short).join(', ')}: cada eje resume de 0 a 100 su peso relativo frente al líder en volumen, eficacia por post y regularidad.`
              : 'Selecciona al menos una marca para comparar sus fortalezas.'}
          </p>
        </div>
      </div>

      {/* Row 2: Day x Hour Heatmap (full width, Treemap removed) */}
      <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-rose-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Mapa de Calor: Día × Hora (Guatemala)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribución semanal por día y hora en horario de Guatemala (sobre publicaciones destacadas)
              </p>
              <ChartContextBadges analytics={analytics} extra={['Muestra de destacadas']} />
            </div>

            <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                onClick={() => setHeatMetric('engagement')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  heatMetric === 'engagement'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                Interacciones
              </button>
              <button
                onClick={() => setHeatMetric('posts')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  heatMetric === 'posts'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                Frecuencia
              </button>
            </div>
          </div>

          {/* 7 x 24 Grid */}
          <div className="overflow-x-auto">
            <div className="min-w-[460px] space-y-1.5">
              <div className="flex items-center justify-between pl-9 text-[10px] font-semibold text-slate-400">
                <span>Día ↓</span>
                <span>Hora del día →</span>
              </div>
              {/* Hour header */}
              <div className="flex items-center gap-1 pl-9 text-[10px] text-slate-400">
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="flex-1 text-center">
                    {h % 3 === 0 ? `${h}h` : ''}
                  </div>
                ))}
              </div>

              {DAYS_ORDER.map((dayLabel, dIdx) => (
                <div key={dayLabel} className="flex items-center gap-1">
                  <span className="w-8 shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {dayLabel}
                  </span>
                  <div className="flex flex-1 gap-1">
                    {Array.from({ length: 24 }, (_, h) => {
                      const cell = dayHourGrid[dIdx * 24 + h];
                      const val = cell ? cell[heatMetric] : 0;
                      const intensity = val > 0 ? Math.max(0.16, Math.sqrt(val / maxHeatVal)) : 0;
                      return (
                        <div
                          key={h}
                          onMouseEnter={() => setHoveredCell(cell)}
                          onMouseLeave={() => setHoveredCell(null)}
                          className="h-7 flex-1 rounded-md transition-transform hover:scale-110"
                          style={{
                            backgroundColor:
                              val === 0
                                ? dark
                                  ? 'rgba(30, 41, 59, 0.7)'
                                  : 'rgba(241, 245, 249, 1)'
                                : heatMetric === 'engagement'
                                  ? `rgba(99, 102, 241, ${intensity.toFixed(2)})`
                                  : `rgba(20, 184, 166, ${intensity.toFixed(2)})`,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60">
            {hoveredCell ? (
              <span className="text-slate-700 dark:text-slate-200">
                <strong>
                  {hoveredCell.day} {String(hoveredCell.hour).padStart(2, '0')}:00
                </strong>{' '}
                · {formatExact(hoveredCell.engagement)} inter. ({hoveredCell.posts} posts)
              </span>
            ) : bestWindow && bestWindow.engagement > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                Ventana dorada:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {bestWindow.day} {String(bestWindow.hour).padStart(2, '0')}:00h
                </strong>{' '}
                ({formatCompact(bestWindow.engagement)} inter.)
              </span>
            ) : (
              <span className="text-slate-400">Pasa el cursor sobre una celda para ver detalle</span>
            )}
            <span className="text-[11px] text-slate-400">Hora local</span>
          </div>
          <p className="mt-2.5 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
            <strong className="text-[#682C7C] dark:text-purple-300">Conclusión:</strong>{' '}
            {bestWindow && bestWindow.engagement > 0
              ? `Los posts destacados del filtro concentran su pico los ${bestWindow.day} alrededor de las ${String(bestWindow.hour).padStart(2, '0')}:00 h de Guatemala (${formatCompact(bestWindow.engagement)} inter.).`
              : 'Sin posts destacados en este filtro para identificar franja pico.'}
          </p>
      </div>

      {/* Row 3: Concentric Double Pie Chart (Cuota de Interacciones Red x Marca) */}
      <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <PieIcon className="h-4 w-4 text-indigo-500" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Torta Doble: Cuota de Interacciones (Redes × Marcas)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Anillo interior: participación por Red Social · anillo exterior: participación por Marca
            </p>
            <ChartContextBadges analytics={analytics} />
          </div>
        </div>

        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="h-[310px] w-full lg:col-span-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={platformMix.filter((p) => p.engagement > 0).map((p) => ({
                    platform: p.platform,
                    name: PLATFORM_META[p.platform]?.label || p.platform,
                    value: p.engagement,
                    color: PLATFORM_META[p.platform]?.color || '#6366f1',
                  }))}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={76}
                  labelLine={false}
                  label={({ cx, cy, midAngle, outerRadius, percent, payload }) => {
                    if (percent < 0.04) return null;
                    const rad = Math.PI / 180;
                    const r = outerRadius * 0.56;
                    const x = cx + r * Math.cos(-midAngle * rad);
                    const y = cy + r * Math.sin(-midAngle * rad);
                    return (
                      <SocialSvgGlyph
                        platform={payload.platform}
                        x={x}
                        y={y}
                        size={17}
                        color={dark ? '#f8fafc' : payload.color}
                      />
                    );
                  }}
                >
                  {platformMix
                    .filter((p) => p.engagement > 0)
                    .map((p) => {
                      const col = PLATFORM_META[p.platform]?.color || '#6366f1';
                      return (
                        <Cell
                          key={p.platform}
                          fill={`${col}22`}
                          stroke={col}
                          strokeWidth={2}
                        />
                      );
                    })}
                </Pie>
                <Pie
                  data={brandStats.filter((b) => b.engagement > 0).map((b) => ({
                    name: b.short,
                    value: b.engagement,
                    color: b.color,
                  }))}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={86}
                  outerRadius={122}
                  paddingAngle={1.5}
                  stroke={dark ? '#0f172a' : '#ffffff'}
                  strokeWidth={2}
                  label={({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
                    if (percent < 0.05) return null;
                    const rad = Math.PI / 180;
                    const r = innerRadius + (outerRadius - innerRadius) * 0.5;
                    const x = cx + r * Math.cos(-midAngle * rad);
                    const y = cy + r * Math.sin(-midAngle * rad);
                    return (
                      <text
                        x={x}
                        y={y}
                        fill="#ffffff"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={10}
                        fontWeight={700}
                        style={{ pointerEvents: 'none' }}
                      >
                        {`${(percent * 100).toFixed(0)}%`}
                      </text>
                    );
                  }}
                >
                  {brandStats
                    .filter((b) => b.engagement > 0)
                    .map((b) => (
                      <Cell key={b.name} fill={b.color} />
                    ))}
                </Pie>
                <Tooltip
                  formatter={(val, name) => [
                    `${formatExact(val)} inter. (${kpis.totalEngagement > 0 ? ((val / kpis.totalEngagement) * 100).toFixed(1) : 0}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                Anillo interior · Redes
              </p>
              <div className="space-y-2">
                {platformMix.map((p) => {
                  const meta = PLATFORM_META[p.platform] || {};
                  const pct = kpis.totalEngagement > 0 ? (p.engagement / kpis.totalEngagement) * 100 : 0;
                  return (
                    <div key={p.platform} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                        <SocialIcon platform={p.platform} className="h-3.5 w-3.5" color={meta.color} />
                        {meta.label}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                Anillo exterior · Marcas
              </p>
              <div className="space-y-2">
                {brandStats.slice(0, 6).map((b) => (
                  <div key={b.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 truncate font-medium text-slate-700 dark:text-slate-200">
                      <BrandBadge brand={b.name} avatarUrl={b.avatarUrl} size="xs" />
                      <span className="truncate">{b.short}</span>
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {b.sharePct.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
          <strong className="text-[#682C7C] dark:text-purple-300">Conclusión:</strong> {doublePieConclusion}
        </p>
      </div>

      {/* Row 4: Pareto 80/20 Concentration + Post Virality Frontier */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* New Viz 1: Pareto 80/20 Chart */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#0092A4]" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Peso Acumulado de los Canales Principales
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {paretoInfo.totalActive > 0
                  ? `Curva tipo Pareto (80/20): ${paretoInfo.top80Count} de ${paretoInfo.totalActive} canales concentran el ${paretoInfo.top80Share.toFixed(1)} % de las interacciones · clic en barra`
                  : 'Sin actividad para calcular distribución acumulada'}
              </p>
              <ChartContextBadges analytics={analytics} extra={['Solo canales activos']} />
            </div>
          </div>

          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={paretoInfo.rows}
                margin={{ top: 18, right: 18, bottom: 26, left: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="rank"
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Canales ordenados (#1 = mayor aporte)',
                    position: 'insideBottom',
                    offset: -16,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                  }}
                />
                <YAxis
                  yAxisId="left"
                  tickFormatter={formatCompact}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  label={{
                    value: 'Interacciones totales',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 0,
                    fontSize: 10,
                    fontWeight: 600,
                    fill: axisLabelColor,
                    style: { textAnchor: 'middle' },
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 10, fill: '#f59e0b' }}
                  axisLine={false}
                  tickLine={false}
                  width={46}
                  label={{
                    value: '% Acumulado',
                    angle: 90,
                    position: 'insideRight',
                    offset: 4,
                    fontSize: 10,
                    fontWeight: 600,
                    fill: '#f59e0b',
                    style: { textAnchor: 'middle' },
                  }}
                />
                <ReferenceLine
                  yAxisId="right"
                  y={80}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Umbral 80%',
                    position: 'insideTopRight',
                    fontSize: 10,
                    fontWeight: 700,
                    fill: '#f59e0b',
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900/95">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.rank} · {item.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">{item.brandShort}</p>
                        <p className="mt-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {formatExact(item.engagement)} inter.
                        </p>
                        <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                          Acumulado: {item.cumPct}%
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="engagement"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                  className="cursor-pointer"
                  onClick={(entry) => entry?.rawChannel && onInspectProfile(entry.rawChannel)}
                >
                  {paretoInfo.rows.map((r) => (
                    <Cell key={r.rank} fill={r.color} fillOpacity={0.85} />
                  ))}
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cumPct"
                  stroke="#f59e0b"
                  strokeWidth={2.4}
                  isAnimationActive={false}
                  dot={{ r: 2.5, fill: '#f59e0b' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
            <strong className="text-[#682C7C] dark:text-purple-300">Conclusión:</strong>{' '}
            {paretoInfo.totalActive > 0
              ? `Solo ${paretoInfo.top80Count} de ${paretoInfo.totalActive} canales activos reúnen el ${paretoInfo.top80Share.toFixed(1)}% del impacto total${paretoInfo.topChannel ? `, encabezados por ${paretoInfo.topChannel.fullName} (${paretoInfo.topChannel.sharePct}%)` : ''}.`
              : 'Sin canales activos en la selección actual.'}
          </p>
        </div>

        {/* New Viz 2: Post Virality vs Conversation Frontier */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <MessageSquareMore className="h-4 w-4 text-rose-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Relación entre Comentarios y Compartidos por Publicación
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cada burbuja es un post (tamaño = reacciones; en Instagram compartidos individuales no provistos, se ubican en 0) · clic para abrir enlace
              </p>
              <ChartContextBadges analytics={analytics} extra={['Muestra de destacadas']} />
            </div>
          </div>

          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 18, right: 20, bottom: 26, left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  type="number"
                  dataKey="shares"
                  name="Compartidos"
                  tickFormatter={formatCompact}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Compartidos (propagación viral)',
                    position: 'insideBottom',
                    offset: -16,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="comments"
                  name="Comentarios"
                  tickFormatter={formatCompact}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  label={{
                    value: 'Comentarios (debate)',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                    style: { textAnchor: 'middle' },
                  }}
                />
                <ZAxis type="number" dataKey="likes" range={[45, 550]} />
                {postScatter.medShares > 0 && (
                  <ReferenceLine
                    x={postScatter.medShares}
                    stroke={dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)'}
                    strokeDasharray="4 4"
                  />
                )}
                {postScatter.medComments > 0 && (
                  <ReferenceLine
                    y={postScatter.medComments}
                    stroke={dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)'}
                    strokeDasharray="4 4"
                  />
                )}
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#f43f5e' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="max-w-[260px] rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900/95">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {p.profile} · {p.brandShort}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                          {p.caption}
                        </p>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                          <span className="font-semibold text-rose-500">♥ {formatCompact(p.likesExact)}</span>
                          <span className="font-semibold text-sky-500">💬 {formatCompact(p.comments)}</span>
                          <span className="font-semibold text-emerald-500">
                            ↗ {p.sharesRaw === null || p.sharesRaw === undefined ? '—' : formatCompact(p.sharesRaw)}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={postScatter.rows}
                  className="cursor-pointer"
                  onClick={(node) => {
                    if (node?.permalink) window.open(node.permalink, '_blank', 'noopener,noreferrer');
                  }}
                >
                  {postScatter.rows.map((p) => (
                    <Cell
                      key={p.uid}
                      fill={p.color}
                      fillOpacity={0.7}
                      stroke={p.color}
                      strokeWidth={1.2}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
            <strong className="text-[#682C7C] dark:text-purple-300">Conclusión:</strong>{' '}
            {postScatter.rows.length
              ? `El post típico destacado registra ${formatCompact(postScatter.medComments)} comentarios y ${formatCompact(postScatter.medShares)} compartidos visibles (en Instagram los posts individuales no traen compartidos en la fuente).`
              : 'Sin publicaciones con comentarios o compartidos registrados en este corte.'}
          </p>
        </div>
      </div>

      {/* Row 5 (New Viz 3): Strategic Brand x Social Network Heat Matrix */}
      <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#662B81] dark:text-[#00C2D6]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Matriz Estratégica: Marca × Red Social
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Marcas vs. Redes Sociales · identifica fortalezas por plataforma y espacios sin presencia
            </p>
            <ChartContextBadges
              analytics={analytics}
              extra={[matrixMode === 'avg' ? 'Celda: Promedio / publicación' : 'Celda: Interacciones totales']}
            />
          </div>

          <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              onClick={() => setMatrixMode('engagement')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                matrixMode === 'engagement'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              Interacciones
            </button>
            <button
              onClick={() => setMatrixMode('avg')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                matrixMode === 'avg'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              Promedio / post
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <th className="py-2.5 pr-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Marca
                </th>
                {brandPlatformMatrix.platforms.map((p) => {
                  const meta = PLATFORM_META[p] || {};
                  return (
                    <th key={p} className="px-3 py-2.5 text-center">
                      <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <SocialIcon platform={p} className="h-4 w-4" color={meta.color} />
                        <span>{meta.label}</span>
                      </div>
                    </th>
                  );
                })}
                <th className="py-2.5 pl-4 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Marca
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {brandPlatformMatrix.rows.map(({ brand: b, cells }) => (
                <tr key={b.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-2">
                      <BrandBadge brand={b.name} avatarUrl={b.avatarUrl} size="xs" />
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {b.short}
                      </span>
                    </div>
                  </td>
                  {brandPlatformMatrix.platforms.map((p) => {
                    const cell = cells[p];
                    const ratio = cell.val > 0 ? Math.sqrt(cell.val / brandPlatformMatrix.maxCell) : 0;
                    const pColor = PLATFORM_META[p]?.color || '#6366f1';
                    return (
                      <td key={p} className="px-2 py-2 text-center">
                        {cell.count === 0 ? (
                          <span className="text-[11px] text-slate-300 dark:text-slate-700">—</span>
                        ) : (
                          <div
                            title={`${b.short} en ${PLATFORM_META[p]?.label}: ${formatExact(cell.eng)} inter. en ${cell.posts} posts (${cell.count} canales)`}
                            className="mx-auto flex max-w-[120px] flex-col items-center justify-center rounded-xl px-2.5 py-1.5 tabular-nums transition"
                            style={{
                              backgroundColor:
                                cell.val > 0
                                  ? `${pColor}${Math.round(12 + ratio * 30)
                                      .toString(16)
                                      .padStart(2, '0')}`
                                  : dark
                                    ? 'rgba(30,41,59,0.4)'
                                    : 'rgba(241,245,249,0.8)',
                              border: `1px solid ${cell.val > 0 ? `${pColor}44` : 'transparent'}`,
                            }}
                          >
                            <span className="font-bold text-slate-900 dark:text-white">
                              {cell.val > 0 ? formatCompact(cell.val) : '0'}
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">
                              {cell.count} ch · {cell.posts} p
                            </span>
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2.5 pl-4 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCompact(b.engagement)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
          <strong className="text-[#682C7C] dark:text-purple-300">Conclusión:</strong> {matrixConclusion}
        </p>

        {/* Leyenda de siglas y lectura de la Matriz Estratégica */}
        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/90 p-3.5 text-[11px] text-slate-600 dark:border-slate-700/70 dark:bg-slate-800/50 dark:text-slate-300">
          <p className="mb-1.5 font-bold text-slate-800 dark:text-slate-100">
            Leyenda de abreviaturas e interpretación de la Matriz Estratégica:
          </p>
          <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            <span>
              <strong>ch</strong> = <strong>Canales monitoreados</strong>: cantidad de perfiles de esa marca en esa red social.
            </span>
            <span>
              <strong>p</strong> = <strong>Publicaciones</strong>: posts emitidos dentro del periodo filtrado.
            </span>
            <span>
              <strong>—</strong> = <strong>Sin cuentas registradas</strong> de esa marca en esa plataforma (0 perfiles).
            </span>
            <span>
              <strong>Interacciones / Promedio por post</strong> = volumen total o promedio por post. Valor más alto es más favorable en respuesta.
            </span>
            <span>
              <strong>Total Marca</strong> = suma de interacciones de esa marca en todas las redes activas seleccionadas.
            </span>
            <span>
              <strong>Intensidad de color</strong> = magnitud relativa frente al valor máximo de la matriz (mayor intensidad = mayor aporte o promedio).
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
