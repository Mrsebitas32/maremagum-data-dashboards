import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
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
  ArrowUpRight,
  Flame,
  HeartHandshake,
  Layers,
  Orbit,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  FORMAT_LABELS,
  formatCompact,
  formatExact,
  PLATFORM_META,
} from '../utils/formatters';
import { SocialIcon } from './SocialIcons';
import BrandBadge from './BrandBadge';
import { ChartModeGlyph } from './ChartIcons';

const FORMAT_COLORS = ['#662B81', '#0092A4', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#10b981'];
const NARRATIVE_COLORS = ['#6366f1', '#14b8a6', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#f43f5e'];

export default function FormatsTab({
  analytics,
  dark = false,
  onSelectNarrative,
  onSelectTopicAndFormat,
}) {
  const {
    formatStats: rawFormatStats = [],
    formatSourceIsFull,
    narrativeStats = [],
    filteredPosts = [],
    brandStats = [],
    kpis,
  } = analytics;

  const handleOpenNarrative = (name) => {
    if (onSelectNarrative) onSelectNarrative(name);
    else if (onSelectTopicAndFormat) onSelectTopicAndFormat(name, 'ALL');
  };

  const formatStats = useMemo(
    () =>
      rawFormatStats.map((f) => ({
        ...f,
        label: f.label || FORMAT_LABELS[f.type] || f.type,
      })),
    [rawFormatStats]
  );

  const [formatView, setFormatView] = useState('bars'); // 'bars' | 'bubble'
  const [narrMatrixMetric, setNarrMatrixMetric] = useState('engagement'); // 'engagement' | 'count'

  const axisColor = dark ? '#64748b' : '#94a3b8';
  const axisLabelColor = dark ? '#cbd5e1' : '#334155';
  const gridColor = dark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(148, 163, 184, 0.16)';

  const maxNarrEng = Math.max(...narrativeStats.map((n) => n.engagement), 1);

  const topEfficiencyFormat = formatStats[0];
  const highestVolumeFormat = useMemo(
    () => [...formatStats].sort((a, b) => b.count - a.count)[0],
    [formatStats]
  );
  const highestResonanceNarrative = useMemo(
    () => [...narrativeStats].sort((a, b) => (b.avgEngagement || 0) - (a.avgEngagement || 0))[0],
    [narrativeStats]
  );

  // Anatomy of engagement per format (Likes vs Comments vs Shares 100% stacked)
  const formatAnatomy = useMemo(() => {
    const agg = new Map();
    for (const post of filteredPosts) {
      const key = post.type || 'post';
      const label = FORMAT_LABELS[key] || key;
      if (!agg.has(key)) {
        agg.set(key, { type: key, label, likes: 0, comments: 0, shares: 0, count: 0 });
      }
      const row = agg.get(key);
      row.likes += post.likes || 0;
      row.comments += post.comments || 0;
      row.shares += post.shares || 0;
      row.count += 1;
    }
    return Array.from(agg.values())
      .map((r) => {
        const sum = r.likes + r.comments + r.shares;
        return {
          ...r,
          sum,
          likesPct: sum > 0 ? Number(((r.likes / sum) * 100).toFixed(1)) : 0,
          commentsPct: sum > 0 ? Number(((r.comments / sum) * 100).toFixed(1)) : 0,
          sharesPct: sum > 0 ? Number(((r.shares / sum) * 100).toFixed(1)) : 0,
        };
      })
      .filter((r) => r.sum > 0)
      .sort((a, b) => b.sharesPct - a.sharesPct)
      .slice(0, 7);
  }, [filteredPosts]);

  // Temas y Narrativas por Marca: Active Brands x Top Narratives
  const thematicMatrix = useMemo(() => {
    const topNarrs = narrativeStats.slice(0, 6);
    const activeBrands = brandStats.filter((b) => b.engagement > 0);
    let maxVal = 1;
    const rows = activeBrands.map((b) => {
      const cells = {};
      for (const n of topNarrs) {
        const matches = filteredPosts.filter((p) => p.brand === b.name && p.narrative === n.name);
        const eng = matches.reduce((s, p) => s + (p.engagement || 0), 0);
        const cnt = matches.length;
        const val = narrMatrixMetric === 'engagement' ? eng : cnt;
        if (val > maxVal) maxVal = val;
        cells[n.name] = { eng, cnt, val };
      }
      return { brand: b, cells };
    });
    return { narrs: topNarrs, rows, maxVal };
  }, [narrativeStats, brandStats, filteredPosts, narrMatrixMetric]);

  return (
    <div className="space-y-6">
      {/* Top 3 Strategic Callouts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#662B81] to-[#00C2D6]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#662B81] dark:text-[#00C2D6]">
              Formato más rentable
            </span>
            <Flame className="h-4 w-4 text-[#00C2D6]" />
          </div>
          <p className="mt-1.5 font-display text-xl font-bold text-slate-900 dark:text-white">
            {topEfficiencyFormat ? topEfficiencyFormat.label : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {topEfficiencyFormat ? (
              <>
                <strong className="tabular-nums text-slate-800 dark:text-slate-200">
                  {formatExact(Math.round(topEfficiencyFormat.avg_engagement || 0))}
                </strong>{' '}
                inter./post ·{' '}
                {kpis.avgEngagementPerPost > 0
                  ? `${((topEfficiencyFormat.avg_engagement || 0) / kpis.avgEngagementPerPost).toFixed(1)}× sobre el promedio`
                  : `${topEfficiencyFormat.count} publicaciones`}
              </>
            ) : (
              'Sin publicaciones'
            )}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
          <div className="absolute inset-x-0 top-0 h-1 bg-teal-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              Formato con mayor volumen
            </span>
            <Layers className="h-4 w-4 text-teal-500" />
          </div>
          <p className="mt-1.5 font-display text-xl font-bold text-slate-900 dark:text-white">
            {highestVolumeFormat ? highestVolumeFormat.label : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {highestVolumeFormat ? (
              <>
                <strong className="tabular-nums text-slate-800 dark:text-slate-200">
                  {formatExact(highestVolumeFormat.count)}
                </strong>{' '}
                publicaciones ({formatCompact(highestVolumeFormat.total_engagement)} inter. totales)
              </>
            ) : (
              'Sin publicaciones'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => highestResonanceNarrative && handleOpenNarrative(highestResonanceNarrative.name)}
          className="group relative overflow-hidden rounded-2xl bg-white p-4 text-left shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 transition hover:-translate-y-0.5 hover:ring-amber-400/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Narrativa más efectiva / post
            </span>
            <TrendingUp className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 truncate font-display text-xl font-bold text-slate-900 group-hover:text-amber-600 dark:text-white dark:group-hover:text-amber-400">
            {highestResonanceNarrative ? highestResonanceNarrative.name : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {highestResonanceNarrative ? (
              <>
                <strong className="tabular-nums text-slate-800 dark:text-slate-200">
                  {formatExact(Math.round(highestResonanceNarrative.avgEngagement || 0))}
                </strong>{' '}
                inter./post ({highestResonanceNarrative.count} destacadas)
              </>
            ) : (
              'Sin narrativas'
            )}
          </p>
        </button>
      </div>

      {/* Row 1: Format Performance (Bars | Bubble Matrix) + Narrative Donut & Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Format Effectiveness */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#662B81] dark:text-[#00C2D6]" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Rendimiento por formato
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {formatSourceIsFull
                  ? 'Promedio por publicación · alterna a cuadrante volumen vs. impacto'
                  : 'Sobre publicaciones destacadas del periodo · alterna a cuadrante'}
              </p>
            </div>

            <div className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                title="Ranking de barras"
                aria-label="Ranking de barras"
                onClick={() => setFormatView('bars')}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                  formatView === 'bars'
                    ? 'bg-white text-[#662B81] shadow-xs dark:bg-slate-700 dark:text-[#00C2D6]'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <ChartModeGlyph type="bars" className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Cuadrante Volumen vs. Eficiencia"
                aria-label="Cuadrante Volumen vs. Eficiencia"
                onClick={() => setFormatView('bubble')}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                  formatView === 'bubble'
                    ? 'bg-white text-[#662B81] shadow-xs dark:bg-slate-700 dark:text-[#00C2D6]'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Orbit className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {formatView === 'bars' ? (
                <BarChart
                  data={formatStats}
                  layout="vertical"
                  margin={{ top: 14, right: 24, left: 10, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => formatCompact(v)}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: 'Interacciones promedio / publicación',
                      position: 'insideBottom',
                      offset: -12,
                      fontSize: 11,
                      fontWeight: 600,
                      fill: axisLabelColor,
                    }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={82}
                    tick={{ fontSize: 12, fill: dark ? '#e2e8f0' : '#334155', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  {kpis.avgEngagementPerPost > 0 && (
                    <ReferenceLine
                      x={kpis.avgEngagementPerPost}
                      stroke="#f59e0b"
                      strokeDasharray="4 4"
                      label={{
                        value: `Prom: ${Math.round(kpis.avgEngagementPerPost)}`,
                        position: 'top',
                        fontSize: 10,
                        fontWeight: 700,
                        fill: '#f59e0b',
                      }}
                    />
                  )}
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const item = payload[0].payload;
                      return (
                        <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
                          <p className="text-xs font-bold text-slate-900 dark:text-white">{item.label}</p>
                          <div className="mt-1 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                            <p>
                              Promedio: <strong>{formatExact(Math.round(item.avg_engagement || 0))}</strong> inter./post
                            </p>
                            <p>
                              Volumen: <strong>{formatExact(item.count)}</strong> posts
                            </p>
                            <p>
                              Total: <strong>{formatCompact(item.total_engagement)}</strong> inter.
                            </p>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="avg_engagement" radius={[0, 8, 8, 0]} barSize={24} isAnimationActive={false}>
                    {formatStats.map((entry, idx) => (
                      <Cell key={entry.type} fill={FORMAT_COLORS[idx % FORMAT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <ScatterChart margin={{ top: 16, right: 24, bottom: 24, left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis
                    type="number"
                    dataKey="count"
                    name="Publicaciones"
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: 'Volumen de publicaciones',
                      position: 'insideBottom',
                      offset: -14,
                      fontSize: 11,
                      fontWeight: 600,
                      fill: axisLabelColor,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="avg_engagement"
                    name="Inter./post"
                    tickFormatter={(v) => formatCompact(v)}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                    label={{
                      value: 'Interacciones / post',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 0,
                      fontSize: 11,
                      fontWeight: 600,
                      fill: axisLabelColor,
                      style: { textAnchor: 'middle' },
                    }}
                  />
                  <ZAxis type="number" dataKey="total_engagement" range={[120, 1200]} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900/95">
                          <p className="text-xs font-bold text-slate-900 dark:text-white">{d.label}</p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            {formatExact(d.count)} posts · {formatExact(Math.round(d.avg_engagement || 0))} inter./post
                          </p>
                          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            Total: {formatCompact(d.total_engagement)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Scatter data={formatStats} isAnimationActive={false}>
                    {formatStats.map((entry, idx) => (
                      <Cell
                        key={entry.type}
                        fill={FORMAT_COLORS[idx % FORMAT_COLORS.length]}
                        fillOpacity={0.78}
                        stroke={FORMAT_COLORS[idx % FORMAT_COLORS.length]}
                        strokeWidth={2}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {formatStats.map((f, idx) => (
              <div key={f.type} className="flex items-center justify-between py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: FORMAT_COLORS[idx % FORMAT_COLORS.length] }}
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{f.label}</span>
                  <div className="flex items-center gap-1">
                    {f.platforms.map((pl) => (
                      <span
                        key={pl}
                        title={PLATFORM_META[pl]?.label || pl}
                        className="inline-flex items-center justify-center rounded-md bg-slate-100 p-1 dark:bg-slate-800"
                      >
                        <SocialIcon platform={pl} className="h-3.5 w-3.5" />
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-4 text-right tabular-nums">
                  <span className="text-slate-400">{formatExact(f.count)} posts</span>
                  <span className="w-24 font-bold text-slate-900 dark:text-white">
                    {formatExact(Math.round(f.avg_engagement || 0))} / post
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Narrative Donut + Interactive Ranked List */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  De qué hablan (Narrativas)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Distribución temática sobre publicaciones destacadas · clic para explorar posts
              </p>
            </div>
          </div>

          {narrativeStats.length > 0 && (
            <div className="mb-4 h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={narrativeStats.filter((n) => n.engagement > 0)}
                    dataKey="engagement"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={2}
                    isAnimationActive={false}
                    stroke={dark ? '#0f172a' : '#ffffff'}
                    strokeWidth={2}
                    onClick={(entry) => entry?.name && handleOpenNarrative(entry.name)}
                    className="cursor-pointer"
                    label={({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
                      if (percent < 0.06) return null;
                      const rad = Math.PI / 180;
                      const r = innerRadius + (outerRadius - innerRadius) * 0.52;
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
                    {narrativeStats
                      .filter((n) => n.engagement > 0)
                      .map((n, idx) => (
                        <Cell key={n.name} fill={NARRATIVE_COLORS[idx % NARRATIVE_COLORS.length]} />
                      ))}
                  </Pie>
                  <Tooltip formatter={(val, name) => [`${formatExact(val)} interacciones`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="space-y-2.5">
            {narrativeStats.map((n, idx) => {
              const pctWidth = Math.max((n.engagement / maxNarrEng) * 100, 3);
              const nColor = NARRATIVE_COLORS[idx % NARRATIVE_COLORS.length];
              return (
                <button
                  key={n.name}
                  type="button"
                  onClick={() => handleOpenNarrative(n.name)}
                  className="group block w-full rounded-xl bg-slate-50/70 p-3 text-left ring-1 ring-slate-200/50 transition hover:bg-white hover:ring-indigo-300 dark:bg-slate-800/40 dark:ring-slate-800 dark:hover:bg-slate-800/80"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 font-semibold text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: nColor }} />
                      {n.name}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                      {formatCompact(n.engagement)} inter.
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700/70">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pctWidth}%`, backgroundColor: nColor }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {n.count} publicaciones ({n.sharePct.toFixed(1)}%)
                    </span>
                    <span className="tabular-nums">
                      Prom: {formatExact(Math.round(n.avgEngagement || 0))} inter./post
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Anatomía de Interacción por Formato (Leyenda arriba, sin superposición) */}
      <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <HeartHandshake className="h-4 w-4 text-rose-500" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Anatomía de Interacción por Formato (Reacciones × Comentarios × Compartidos)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Composición porcentual sobre componentes visibles en posts destacados (en Instagram los compartidos por post figuran ausentes en la fuente)
            </p>
          </div>
        </div>

        <div className="h-[295px] w-full">
          {formatAnatomy.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Sin desglose de publicaciones en esta selección.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={formatAnatomy}
                layout="vertical"
                margin={{ top: 14, right: 24, left: 10, bottom: 26 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Composición de interacciones (%)',
                    position: 'insideBottom',
                    offset: -16,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                  }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={90}
                  tick={{ fontSize: 12, fill: dark ? '#e2e8f0' : '#334155', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px', paddingBottom: '12px' }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const r = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900/95">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {r.label} ({r.count} posts)
                        </p>
                        <div className="mt-1.5 space-y-0.5 text-xs tabular-nums">
                          <p className="text-rose-500">♥ Reacciones: <strong>{r.likesPct}%</strong> ({formatCompact(r.likes)})</p>
                          <p className="text-sky-500">💬 Comentarios: <strong>{r.commentsPct}%</strong> ({formatCompact(r.comments)})</p>
                          <p className="text-emerald-500">↗ Compartidos: <strong>{r.sharesPct}%</strong> ({formatCompact(r.shares)})</p>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="likesPct" name="Likes / Reacciones" stackId="a" fill="#6366f1" barSize={22} isAnimationActive={false} />
                <Bar dataKey="commentsPct" name="Comentarios" stackId="a" fill="#008991" barSize={22} isAnimationActive={false} />
                <Bar dataKey="sharesPct" name="Compartidos" stackId="a" fill="#F2BB39" radius={[0, 6, 6, 0]} barSize={22} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Row 3: Temas y Narrativas por Marca */}
      <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#662B81] dark:text-[#00C2D6]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Temas y Narrativas Predominantes por Marca
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Qué tema impulsa a cada marca en los posts destacados · clic en columna para explorar posts
            </p>
          </div>

          <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setNarrMatrixMetric('engagement')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                narrMatrixMetric === 'engagement'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              Interacciones
            </button>
            <button
              type="button"
              onClick={() => setNarrMatrixMetric('count')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                narrMatrixMetric === 'count'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              Publicaciones
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <th className="py-2.5 pr-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Marca
                </th>
                {thematicMatrix.narrs.map((n, idx) => (
                  <th key={n.name} className="px-2 py-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleOpenNarrative(n.name)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: NARRATIVE_COLORS[idx % NARRATIVE_COLORS.length] }}
                      />
                      <span className="max-w-[115px] truncate">{n.name}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {thematicMatrix.rows.map(({ brand: b, cells }) => (
                <tr key={b.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-2">
                      <BrandBadge brand={b.name} avatarUrl={b.avatarUrl} size="xs" />
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {b.short}
                      </span>
                    </div>
                  </td>
                  {thematicMatrix.narrs.map((n, idx) => {
                    const cell = cells[n.name] || { val: 0, eng: 0, cnt: 0 };
                    const ratio = cell.val > 0 ? Math.sqrt(cell.val / thematicMatrix.maxVal) : 0;
                    const cColor = NARRATIVE_COLORS[idx % NARRATIVE_COLORS.length];
                    return (
                      <td key={n.name} className="px-2 py-2 text-center">
                        {cell.cnt === 0 ? (
                          <span className="text-[11px] text-slate-300 dark:text-slate-700">—</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenNarrative(n.name)}
                            title={`${b.short} · ${n.name}: ${formatExact(cell.eng)} inter. (${cell.cnt} posts)`}
                            className="mx-auto flex min-w-[76px] flex-col items-center justify-center rounded-xl px-2.5 py-1.5 tabular-nums transition hover:scale-105"
                            style={{
                              backgroundColor: `${cColor}${Math.round(14 + ratio * 32)
                                .toString(16)
                                .padStart(2, '0')}`,
                              border: `1px solid ${cColor}44`,
                            }}
                          >
                            <span className="font-bold text-slate-900 dark:text-white">
                              {narrMatrixMetric === 'engagement' ? formatCompact(cell.eng) : cell.cnt}
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">
                              {narrMatrixMetric === 'engagement' ? `${cell.cnt} p` : formatCompact(cell.eng)}
                            </span>
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
