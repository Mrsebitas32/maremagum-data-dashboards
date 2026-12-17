import React, { useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BrainCircuit,
  Gauge,
  Minus,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { computeDataScienceInsights } from '../utils/dataScience';
import { formatCompact, formatDateFull, formatDateShort, formatExact } from '../utils/formatters';
import { SocialIcon } from './SocialIcons';
import BrandBadge from './BrandBadge';
import ChartContextBadges from './ChartContextBadges';

const TONE_BORDER = {
  rose: 'border-rose-500/40 bg-rose-50/40 dark:bg-rose-950/20',
  indigo: 'border-indigo-500/40 bg-indigo-50/40 dark:bg-indigo-950/20',
  teal: 'border-teal-500/40 bg-teal-50/40 dark:bg-teal-950/20',
  amber: 'border-amber-500/40 bg-amber-50/40 dark:bg-amber-950/20',
  purple: 'border-purple-500/40 bg-purple-50/40 dark:bg-purple-950/20',
  emerald: 'border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20',
};

const TONE_BADGE = {
  rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  indigo: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  teal: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  purple: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  emerald: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
};

export default function InsightsTab({ analytics, dark, onInspectDay, onInspectProfile }) {
  const ds = useMemo(() => computeDataScienceInsights(analytics), [analytics]);
  if (!ds) return null;

  const { concentration, spc, regression, bayesianChannels, brandMomentum, insights } = ds;
  const axisColor = dark ? '#64748b' : '#94a3b8';
  const axisLabelColor = dark ? '#cbd5e1' : '#334155';
  const gridColor = dark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(148, 163, 184, 0.16)';

  const olsLineData = useMemo(() => {
    const { intercept, slope, maxScatterX } = regression;
    return [
      { posts: 0, predicted: Math.max(0, Math.round(intercept)) },
      { posts: maxScatterX, predicted: Math.max(0, Math.round(intercept + slope * maxScatterX)) },
    ];
  }, [regression]);

  return (
    <div className="space-y-6">
      {/* Top 4 Quantitative Data Science Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Concentración de interacciones</span>
            <Gauge className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatExact(concentration.hhi)}
            </span>
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              Desigualdad {concentration.gini}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400" title="Índice HHI y diversidad basada en entropía normalizada">
            {concentration.label} · Diversidad {concentration.normalizedEntropy} %
          </p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Volumen vs. promedio por post</span>
            <TrendingUp className="h-4 w-4 text-[#0092A4]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              r = {regression.pearsonR}
            </span>
            <span className="text-xs font-semibold text-[#0092A4]">
              R² = {regression.rSquared} %
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400" title="Regresión lineal exploratoria OLS entre canales">
            Exploratorio (OLS β = {regression.slope}, sin causalidad)
          </p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Picos fuera de lo habitual</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {spc.anomalies.length} días
            </span>
            {spc.anomalies[0] && (
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                Máx +{spc.anomalies[0].zScore}σ
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400" title="Media diaria μ y umbral descriptivo +2 desviaciones estándar">
            Promedio diario {formatCompact(spc.mean)} · Umbral +2σ: {formatCompact(spc.ucl2)}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Líder ajustado por muestra</span>
            <BrainCircuit className="h-4 w-4 text-[#662B81] dark:text-purple-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
              {bayesianChannels[0]?.name || '—'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400" title="Estimación suavizada mediante Bayes Empírico (m = 20)">
            {bayesianChannels[0]
              ? `Puntaje estimado: ${formatExact(bayesianChannels[0].ebScore)} (${bayesianChannels[0].posts} pub.)`
              : 'Sin muestra suficiente'}
          </p>
        </div>
      </div>

      {/* Explicit Actionable Insights Section */}
      <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#00C2D6]" />
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Lectura Cuantitativa y Notas Metodológicas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distingue resultados observados, estimaciones suavizadas (Bayes Empírico) e hipótesis editoriales (sin implicar causalidad)
            </p>
            <ChartContextBadges analytics={analytics} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {insights.map((item, idx) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 transition ${TONE_BORDER[item.tone] || TONE_BORDER.indigo}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span>Insight #{idx + 1}</span>
                  <span>·</span>
                  <span>{item.tag}</span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${TONE_BADGE[item.tone]}`}>
                  {item.metric}
                </span>
              </div>

              <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                {item.headline}
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <strong className="text-slate-800 dark:text-slate-100">Diagnóstico:</strong> {item.diagnosis}
              </p>

              <p className="mt-2 rounded-xl bg-white/75 px-3 py-2 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200/60 dark:bg-slate-900/60 dark:text-slate-200 dark:ring-slate-700/60">
                <strong className="text-[#662B81] dark:text-[#00C2D6]">Lectura y cautela:</strong> {item.action}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Row 2: SPC Control Chart + OLS Linear Regression */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* SPC Anomaly Control Chart */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-amber-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Estabilidad del Comportamiento Diario
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Los puntos ámbar marcan días atípicos sobre el umbral empírico (+2σ, Z-Score / MAD) · clic en cualquier día para auditar
              </p>
              <ChartContextBadges analytics={analytics} extra={['Serie diaria']} />
            </div>
          </div>

          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={spc.series}
                margin={{ top: 14, right: 16, left: 10, bottom: 24 }}
                onClick={(s) => s?.activeLabel && onInspectDay && onInspectDay(s.activeLabel)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDateShort}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                  label={{
                    value: 'Fecha',
                    position: 'insideBottom',
                    offset: -14,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                  }}
                />
                <YAxis
                  tickFormatter={formatCompact}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  label={{
                    value: 'Interacciones diarias',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                    style: { textAnchor: 'middle' },
                  }}
                />
                <ReferenceLine
                  y={spc.mean}
                  stroke="#0092A4"
                  strokeDasharray="3 3"
                  label={{
                    value: `Media μ: ${formatCompact(spc.mean)}`,
                    position: 'insideTopRight',
                    fontSize: 10,
                    fontWeight: 700,
                    fill: '#0092A4',
                  }}
                />
                <ReferenceLine
                  y={spc.ucl2}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{
                    value: `Umbral +2σ: ${formatCompact(spc.ucl2)}`,
                    position: 'insideTopRight',
                    fontSize: 10,
                    fontWeight: 700,
                    fill: '#f59e0b',
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const r = payload[0].payload;
                    return (
                      <div className="max-w-[260px] rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900/95">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {formatDateFull(r.date)}
                        </p>
                        <p className="mt-1 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {formatExact(r.engagement)} inter. ({r.posts} posts)
                        </p>
                        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          Z-Score: {r.zScore >= 0 ? `+${r.zScore}` : r.zScore}σ · MAD Z: {r.modZ}
                        </p>
                        {r.driverPost && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                            Top: {r.driverPost.caption}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="ucl2"
                  stroke="none"
                  fill="#0092A4"
                  fillOpacity={0.07}
                />
                <Line
                  type="monotone"
                  dataKey="engagement"
                  stroke="#662B81"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                {spc.anomalies.map((a) => (
                  <ReferenceDot
                    key={a.date}
                    x={a.date}
                    y={a.engagement}
                    r={5}
                    fill="#f59e0b"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* OLS Scatter + Regression */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-5">
          <div className="mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-500" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Relación entre Cantidad de Publicaciones y Promedio por Post
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Exploración OLS (r = {regression.pearsonR} · R² = {regression.rSquared} %) entre cuentas de distintas redes; no implica causalidad
            </p>
            <ChartContextBadges analytics={analytics} extra={['Solo canales con ≥1 pub.']} />
          </div>

          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 14, right: 16, bottom: 24, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  type="number"
                  dataKey="posts"
                  name="Publicaciones"
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Publicaciones emitidas',
                    position: 'insideBottom',
                    offset: -14,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisLabelColor,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="avgEngPerPost"
                  name="Inter./post"
                  tickFormatter={formatCompact}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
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
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    if (!p.name) return null;
                    return (
                      <div className="rounded-xl border border-slate-200/80 bg-white/95 p-2.5 shadow-lg dark:border-slate-700 dark:bg-slate-900/95">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</p>
                        <p className="text-[11px] text-slate-500">{p.brandShort} · {p.platform}</p>
                        <p className="mt-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {p.posts} posts → {formatExact(p.avgEngPerPost)} inter./post
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Esperado OLS: {formatExact(p.predicted)}
                        </p>
                      </div>
                    );
                  }}
                />
                <Scatter
                  name="Canales"
                  data={regression.points}
                  className="cursor-pointer"
                  onClick={(node) => node?.rawChannel && onInspectProfile && onInspectProfile(node.rawChannel)}
                >
                  {regression.points.map((pt) => (
                    <Cell key={pt.key} fill={pt.color} fillOpacity={0.78} stroke={pt.color} strokeWidth={1.5} />
                  ))}
                </Scatter>
                <Scatter
                  name="Tendencia OLS"
                  data={olsLineData}
                  line={{ stroke: '#f59e0b', strokeWidth: 2, strokeDasharray: '5 4' }}
                  shape={() => null}
                  legendType="none"
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Brand Momentum (2nd half vs 1st half) + Empirical Bayes Channel Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Brand Momentum */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Ritmo Temporal por Marca (1.ª vs. 2.ª Mitad)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Variación de interacciones comparando la segunda mitad frente a la primera mitad del periodo activo
            </p>
            <ChartContextBadges analytics={analytics} />
          </div>

          <div className="space-y-2.5">
            {brandMomentum.map((b) => {
              const up = b.deltaPct >= 15;
              const down = b.deltaPct <= -15;
              return (
                <div
                  key={b.name}
                  className="flex items-center justify-between rounded-xl bg-slate-50/70 px-3 py-2 dark:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BrandBadge brand={b.name} avatarUrl={b.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {b.short}
                      </p>
                      <p className="text-[10px] tabular-nums text-slate-400">
                        {formatCompact(b.sum1)} → {formatCompact(b.sum2)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                      up
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : down
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-slate-200/70 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {up ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : down ? (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    ) : (
                      <Minus className="h-3.5 w-3.5" />
                    )}
                    {b.deltaPct >= 0 ? `+${b.deltaPct}%` : `${b.deltaPct}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Empirical Bayes Ranking + Virality & Debate Ratios */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Ranking de Cuentas Ajustado por Volumen
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Equilibra el promedio por post con la cantidad de publicaciones (referencia m = 20 pub.) para que cuentas con pocos posts no superen artificialmente a las más constantes
              </p>
              <ChartContextBadges analytics={analytics} extra={['Solo canales con ≥1 pub.']} />
            </div>
            <ShieldAlert className="h-4 w-4 text-slate-400" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                  <th className="py-2 pr-3 font-semibold">Canal</th>
                  <th className="px-2 py-2 text-right font-semibold">Posts</th>
                  <th className="px-2 py-2 text-right font-semibold">Prom. Bruto</th>
                  <th className="px-2 py-2 text-right font-semibold text-[#662B81] dark:text-[#00C2D6]" title="Promedio ajustado mediante Bayes Empírico">
                    Prom. Ajustado (Bayes)
                  </th>
                  <th className="px-2 py-2 text-right font-semibold">Viralidad</th>
                  <th className="py-2 pl-2 text-right font-semibold">Debate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {bayesianChannels.slice(0, 10).map((ch) => (
                  <tr
                    key={ch.key}
                    onClick={() => onInspectProfile && onInspectProfile(ch.rawChannel)}
                    className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <SocialIcon platform={ch.platform} className="h-3.5 w-3.5 shrink-0" />
                        <span className="max-w-[165px] truncate font-semibold text-slate-800 dark:text-slate-100">
                          {ch.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-500">
                      {ch.posts}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-500">
                      {formatExact(ch.rawAvg)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-bold tabular-nums text-[#662B81] dark:text-[#00C2D6]">
                      {formatExact(ch.ebScore)}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {ch.viralityRatio}%
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums text-sky-600 dark:text-sky-400">
                      {ch.debateRatio}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            <p className="font-bold text-slate-800 dark:text-slate-100">
              ¿Qué hace esta tabla y cómo se lee el Promedio Ajustado (Score Bayesiano)?
            </p>
            <p className="mt-1">
              El <strong>Prom. Bruto</strong> divide interacciones entre posts, lo que puede favorecer a cuentas que publicaron apenas 1 o 2 veces. El{' '}
              <strong>Prom. Ajustado (Bayes)</strong> combina el rendimiento de la cuenta con el promedio general usando un peso mínimo de 20 posts: si una cuenta publica poco, su puntaje se modera hacia el promedio; si publica con frecuencia, manda su resultado real.
            </p>
            <p className="mt-1">
              <strong>Viralidad</strong> mide compartidos frente a «Me gusta» y <strong>Debate</strong> mide comentarios frente a «Me gusta» (calculados sobre la muestra disponible por red).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
