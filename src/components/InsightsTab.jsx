import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  ChevronDown,
  ChevronUp,
  Gauge,
  Lightbulb,
  Minus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { computeDataScienceInsights } from '../utils/dataScience';
import {
  formatCompact,
  formatDateFull,
  formatDateShort,
  formatExact,
  formatSignedPp,
} from '../utils/formatters';
import { SocialIcon } from './SocialIcons';
import BrandBadge from './BrandBadge';
import ChartContextBadges from './ChartContextBadges';

const TONE_BORDER = {
  rose: 'border-rose-300/70 bg-white dark:border-rose-900/60 dark:bg-slate-900/90',
  indigo: 'border-indigo-300/70 bg-white dark:border-indigo-900/60 dark:bg-slate-900/90',
  teal: 'border-teal-300/70 bg-white dark:border-teal-900/60 dark:bg-slate-900/90',
  amber: 'border-amber-300/70 bg-white dark:border-amber-900/60 dark:bg-slate-900/90',
  purple: 'border-purple-300/70 bg-white dark:border-purple-900/60 dark:bg-slate-900/90',
  emerald: 'border-emerald-300/70 bg-white dark:border-emerald-900/60 dark:bg-slate-900/90',
};

const TONE_ACCENT = {
  rose: 'border-t-rose-500',
  indigo: 'border-t-indigo-500',
  teal: 'border-t-[#008991]',
  amber: 'border-t-amber-500',
  purple: 'border-t-[#682C7C]',
  emerald: 'border-t-emerald-500',
};

const TONE_BADGE = {
  rose: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  indigo: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
  teal: 'bg-teal-500/12 text-[#008991] dark:text-teal-300',
  amber: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  purple: 'bg-purple-500/12 text-[#682C7C] dark:text-purple-300',
  emerald: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
};

function MiniKpiSpark({ values = [], color = '#E11D48' }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const w = 68;
  const h = 22;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (w - 4) + 2;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

function InsightTimeChart({ chartType, ds, dark, onInspectDay }) {
  const axisColor = dark ? '#94a3b8' : '#635C72';
  const gridColor = dark ? 'rgba(148,163,184,0.12)' : 'rgba(229,224,235,0.75)';

  if (chartType === 'concentration') {
    const data = ds.concentration.series || [];
    if (!data.length) return null;
    const leaderName = ds.concentration.topBrandShort || 'Líder';
    return (
      <div className="mt-3 rounded-xl border border-[#E5E0EB]/90 bg-[#FAF8FC] p-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[#635C72] dark:text-slate-400">
          <span>Evolución de dependencia en el tiempo (%)</span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-[#682C7C] dark:text-purple-300">
              <span className="h-2 w-2 rounded-full bg-[#682C7C]" /> {leaderName}
            </span>
            <span className="inline-flex items-center gap-1 text-[#008991] dark:text-teal-300">
              <span className="h-2 w-2 rounded-full bg-[#008991]" /> Resto del ecosistema
            </span>
          </div>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="concLeaderGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#682C7C" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#682C7C" stopOpacity={0.03} />
                </linearGradient>
                <linearGradient id="concRestGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#008991" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#008991" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <ReferenceLine
                y={50}
                stroke="#059669"
                strokeDasharray="4 4"
                strokeOpacity={0.6}
                label={{ value: 'Equilibrio 50%', position: 'insideBottomRight', fontSize: 9, fontWeight: 700, fill: '#059669' }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-white/15 bg-[#1C1229]/95 p-2.5 text-xs text-white shadow-xl backdrop-blur-md">
                      <div className="font-extrabold text-cyan-200">{r.rangeLabel}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4">
                          <span className="text-purple-200">{leaderName}:</span>
                          <strong>{r.leaderPct}% ({formatCompact(r.leaderEng)})</strong>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-teal-300">Resto ecosistema:</span>
                          <strong>{r.restPct}% ({formatCompact(r.restEng)})</strong>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="leaderPct"
                name={leaderName}
                stroke="#682C7C"
                strokeWidth={2.4}
                fill="url(#concLeaderGrad)"
                activeDot={{ r: 4.5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Area
                type="monotone"
                dataKey="restPct"
                name="Resto"
                stroke="#008991"
                strokeWidth={2}
                fill="url(#concRestGrad)"
                activeDot={{ r: 4, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (chartType === 'formats') {
    const data = ds.formatTimeSeries || [];
    if (!data.length) return null;
    return (
      <div className="mt-3 rounded-xl border border-[#E5E0EB]/90 bg-[#FAF8FC] p-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[#635C72] dark:text-slate-400">
          <span>Promedio de interacciones por post a través del tiempo</span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-[#008991] dark:text-teal-300">
              <span className="h-2 w-2 rounded-full bg-[#008991]" /> Video / Reel
            </span>
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Imagen / Carrusel
            </span>
          </div>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="fmtVidGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#008991" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#008991" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="fmtImgGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompact} tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-white/15 bg-[#1C1229]/95 p-2.5 text-xs text-white shadow-xl backdrop-blur-md">
                      <div className="font-extrabold text-cyan-200">{r.rangeLabel}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4">
                          <span className="text-teal-300">Video / Reel:</span>
                          <strong>{formatExact(r.videoAvg)}/post ({r.videoPosts} pub.)</strong>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-amber-300">Imagen / Carrusel:</span>
                          <strong>{formatExact(r.imageAvg)}/post ({r.imagePosts} pub.)</strong>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="videoAvg"
                name="Video / Reel"
                stroke="#008991"
                strokeWidth={2.4}
                fill="url(#fmtVidGrad)"
                activeDot={{ r: 4.5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Area
                type="monotone"
                dataKey="imageAvg"
                name="Imagen / Carrusel"
                stroke="#F59E0B"
                strokeWidth={2}
                fill="url(#fmtImgGrad)"
                activeDot={{ r: 4, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (chartType === 'cadence') {
    const data = ds.regression?.cadenceSeries || [];
    if (!data.length) return null;
    return (
      <div className="mt-3 rounded-xl border border-[#E5E0EB]/90 bg-[#FAF8FC] p-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[#635C72] dark:text-slate-400">
          <span>Publicaciones emitidas vs. Promedio por post en el tiempo</span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <span className="h-2 w-2 rounded-sm bg-[#682C7C]/35" /> Publicaciones
            </span>
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Prom. inter./post
            </span>
          </div>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis
                yAxisId="right"
                orientation="right"
                tickFormatter={formatCompact}
                tick={{ fontSize: 10, fill: '#D97706' }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-white/15 bg-[#1C1229]/95 p-2.5 text-xs text-white shadow-xl backdrop-blur-md">
                      <div className="font-extrabold text-cyan-200">{r.rangeLabel}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4">
                          <span className="text-purple-200">Publicaciones:</span>
                          <strong>{formatExact(r.posts)}</strong>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-amber-300">Promedio / post:</span>
                          <strong>{formatExact(r.avgPerPost)} inter.</strong>
                        </div>
                        <div className="flex justify-between gap-4 border-t border-white/15 pt-1 text-slate-300">
                          <span>Total interacciones:</span>
                          <strong>{formatExact(r.engagement)}</strong>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar yAxisId="left" dataKey="posts" name="Publicaciones" fill="#682C7C" fillOpacity={0.32} radius={[4, 4, 0, 0]} />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgPerPost"
                name="Promedio / post"
                stroke="#F59E0B"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#F59E0B' }}
                activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (chartType === 'stability') {
    const data = ds.spc?.series || [];
    if (!data.length) return null;
    return (
      <div className="mt-3 rounded-xl border border-[#E5E0EB]/90 bg-[#FAF8FC] p-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[#635C72] dark:text-slate-400">
          <span>Interacciones diarias vs. rango habitual (clic en un día para auditar)</span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-[#008991]">
              <span className="h-2 w-2 rounded-sm bg-[#008991]/25" /> Rango habitual
            </span>
            <span className="inline-flex items-center gap-1 text-amber-600">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Día viral
            </span>
          </div>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
              onClick={(s) => s?.activeLabel && onInspectDay && onInspectDay(s.activeLabel)}
              className="cursor-pointer"
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatDateShort}
                tick={{ fontSize: 10, fill: axisColor }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis tickFormatter={formatCompact} tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <ReferenceLine
                y={ds.spc.mean}
                stroke="#008991"
                strokeDasharray="3 3"
                label={{
                  value: `Día normal: ${formatCompact(ds.spc.mean)}`,
                  position: 'insideTopRight',
                  fontSize: 9,
                  fontWeight: 700,
                  fill: '#008991',
                }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="max-w-[240px] rounded-xl border border-white/15 bg-[#1C1229]/95 p-2.5 text-xs text-white shadow-xl backdrop-blur-md">
                      <div className="font-extrabold text-cyan-200">{formatDateFull(r.date)}</div>
                      <div className="mt-1 text-[11px] font-bold tabular-nums">
                        {formatExact(r.engagement)} inter. ({r.posts} pub.)
                      </div>
                      <div className="text-[10px] text-amber-300">
                        {r.ratioToMean}× el promedio diario habitual
                      </div>
                      {r.driverPost && (
                        <p className="mt-1 line-clamp-2 text-[10px] text-purple-200">
                          Top: {r.driverPost.caption}
                        </p>
                      )}
                    </div>
                  );
                }}
              />
              <Area type="monotone" dataKey="ucl2" stroke="none" fill="#008991" fillOpacity={0.1} />
              <Line
                type="monotone"
                dataKey="engagement"
                stroke="#682C7C"
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 4.5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              {(ds.spc.anomalies || []).map((a) => (
                <ReferenceDot
                  key={a.date}
                  x={a.date}
                  y={a.engagement}
                  r={5.5}
                  fill="#F59E0B"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (chartType === 'activation') {
    const data = ds.activationSeries || [];
    if (!data.length) return null;
    return (
      <div className="mt-3 rounded-xl border border-[#E5E0EB]/90 bg-[#FAF8FC] p-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[#635C72] dark:text-slate-400">
          <span>Cuentas activas por tramo vs. tasa de compartidos (%)</span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-sm bg-emerald-500/45" /> Cuentas activas
            </span>
            <span className="inline-flex items-center gap-1 text-[#682C7C] dark:text-purple-300">
              <span className="h-2 w-2 rounded-full bg-[#682C7C]" /> % Compartidos
            </span>
          </div>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis
                yAxisId="right"
                orientation="right"
                unit="%"
                tick={{ fontSize: 10, fill: '#682C7C' }}
                axisLine={false}
                tickLine={false}
                width={38}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-white/15 bg-[#1C1229]/95 p-2.5 text-xs text-white shadow-xl backdrop-blur-md">
                      <div className="font-extrabold text-cyan-200">{r.rangeLabel}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4">
                          <span className="text-emerald-300">Cuentas activas:</span>
                          <strong>{r.activeAccounts} ({r.inactiveAccounts} en silencio)</strong>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-purple-200">Tasa compartidos:</span>
                          <strong>{r.shareRatePct}% ({formatExact(r.totalShares)} comp.)</strong>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar yAxisId="left" dataKey="activeAccounts" name="Cuentas activas" fill="#10B981" fillOpacity={0.42} radius={[4, 4, 0, 0]} />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="shareRatePct"
                name="% Compartidos"
                stroke="#682C7C"
                strokeWidth={2.3}
                dot={{ r: 3, fill: '#682C7C' }}
                activeDot={{ r: 4.5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (chartType === 'ecosystem-shift') {
    const shift = ds.ecosystemShift;
    const data = shift?.series || [];
    if (!data.length) return null;
    return (
      <div className="mt-3 rounded-xl border border-[#E5E0EB]/90 bg-[#FAF8FC] p-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[#635C72] dark:text-slate-400">
          <span>Cuentas Alternas: % de publicaciones vs. % de interacciones en el tiempo</span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-300">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> % Publicaciones
            </span>
            <span className="inline-flex items-center gap-1 text-[#008991] dark:text-teal-300">
              <span className="h-2 w-2 rounded-full bg-[#008991]" /> % Interacciones
            </span>
          </div>
        </div>
        <div className="h-[195px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="altPostsShiftGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E11D48" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#E11D48" stopOpacity={0.03} />
                </linearGradient>
                <linearGradient id="altEngShiftGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#008991" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#008991" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis unit="%" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              {shift.hasClearBreak && shift.breakLabel && (
                <ReferenceLine
                  x={shift.breakLabel}
                  stroke="#6366F1"
                  strokeDasharray="4 3"
                  strokeWidth={1.6}
                  label={{
                    value: `Quiebre: ${shift.breakLabel}`,
                    position: 'insideTopRight',
                    fontSize: 9.5,
                    fontWeight: 800,
                    fill: '#4F46E5',
                  }}
                />
              )}
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-white/15 bg-[#1C1229]/95 p-2.5 text-xs text-white shadow-xl backdrop-blur-md">
                      <div className="font-extrabold text-cyan-200">{r.rangeLabel}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4">
                          <span className="text-rose-300">Publicaciones alternas:</span>
                          <strong>{r.altPostsPct}% ({formatExact(r.altPosts)} posts)</strong>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-teal-300">Interacciones alternas:</span>
                          <strong>{r.altEngPct}% ({formatCompact(r.altEng)})</strong>
                        </div>
                        <div className="mt-1 border-t border-white/15 pt-1 text-[10px] text-purple-200">
                          Medios Nac.: {r.mnPosts} posts · Fandoms: {r.fnPosts} posts
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="altPostsPct"
                name="% Publicaciones alternas"
                stroke="#E11D48"
                strokeWidth={2.3}
                fill="url(#altPostsShiftGrad)"
                activeDot={{ r: 4.5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Area
                type="monotone"
                dataKey="altEngPct"
                name="% Interacciones alternas"
                stroke="#008991"
                strokeWidth={2.3}
                fill="url(#altEngShiftGrad)"
                activeDot={{ r: 4.5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-800">
            <span className="font-semibold text-[#635C72] dark:text-slate-400">Medios Nacionales</span>
            <span className="font-extrabold tabular-nums text-[#292035] dark:text-white">
              {formatExact(shift.evalPhase.mnPosts)} posts · {formatExact(shift.evalPhase.mnAvg)} int./post
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-800">
            <span className="font-semibold text-[#635C72] dark:text-slate-400">Fandoms</span>
            <span className="font-extrabold tabular-nums text-[#008991] dark:text-teal-300">
              {formatExact(shift.evalPhase.fnPosts)} posts · {formatExact(shift.evalPhase.fnAvg)} int./post
            </span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export default function InsightsTab({ analytics, dark, onInspectDay, onInspectProfile }) {
  const [showTechSheet, setShowTechSheet] = useState(false);
  const ds = useMemo(() => computeDataScienceInsights(analytics), [analytics]);
  if (!ds) return null;

  const { concentration, spc, regression, bayesianChannels, brandMomentum, insights } = ds;
  const bestAnomaly = spc.anomalies?.[0] || null;
  const topChannel = bayesianChannels?.[0] || null;
  const concSparkValues = (concentration.series || []).map((p) => p.leaderPct);

  return (
    <div className="space-y-6">
      {/* Top 4 Executive Summary Cards (Plain Spanish — ZERO statistical jargon) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Dependencia del Líder */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            <span>Dependencia del líder</span>
            <Gauge className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-extrabold tabular-nums text-[#292035] dark:text-white">
                  {concentration.topSharePct.toFixed(1).replace('.', ',')} %
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    concentration.topSharePct >= 70
                      ? 'bg-rose-50 text-rose-700'
                      : concentration.topSharePct >= 55
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {concentration.label}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#635C72] dark:text-slate-400">
                En {concentration.topBrandShort} · resto: {concentration.restSharePct.toFixed(1).replace('.', ',')} % ({formatSignedPp(concentration.trendPp)} en el tramo)
              </p>
            </div>
            <MiniKpiSpark values={concSparkValues} color="#E11D48" />
          </div>
        </div>

        {/* Card 2: Ritmo vs. Impacto */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            <span>Ritmo vs. Impacto</span>
            <TrendingUp className="h-4 w-4 text-[#008991]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-xl font-extrabold text-[#292035] dark:text-white">
              {regression.verdict?.short || 'Calidad pesa más'}
            </span>
            <span className="rounded-full bg-[#008991]/12 px-2 py-0.5 text-[10px] font-extrabold text-[#008991] dark:text-teal-300">
              {regression.verdict?.pill || 'Lectura de ritmo'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#635C72] dark:text-slate-400">
            Relación entre volumen publicado y respuesta promedio por pieza
          </p>
        </div>

        {/* Card 3: Días Excepcionales (Virales) */}
        <div
          onClick={() => bestAnomaly && onInspectDay && onInspectDay(bestAnomaly.date)}
          className={`rounded-2xl border border-[#E5E0EB] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90 ${
            bestAnomaly ? 'cursor-pointer transition hover:border-amber-400/70' : ''
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            <span>Días excepcionales</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold tabular-nums text-[#292035] dark:text-white">
              {spc.anomalies.length} {spc.anomalies.length === 1 ? 'día viral' : 'días virales'}
            </span>
            {bestAnomaly && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                {bestAnomaly.ratioToMean.toFixed(1).replace('.', ',')}× día normal
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#635C72] dark:text-slate-400">
            Día normal: {formatCompact(spc.mean)} inter.
            {bestAnomaly ? ` · Pico: ${formatDateShort(bestAnomaly.date)} (${formatCompact(bestAnomaly.engagement)})` : ''}
          </p>
        </div>

        {/* Card 4: Cuenta Más Consistente */}
        <div
          onClick={() => topChannel?.rawChannel && onInspectProfile && onInspectProfile(topChannel.rawChannel)}
          className={`rounded-2xl border border-[#E5E0EB] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90 ${
            topChannel ? 'cursor-pointer transition hover:border-[#682C7C]/60' : ''
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            <span>Cuenta más consistente</span>
            <Award className="h-4 w-4 text-[#682C7C] dark:text-purple-400" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {topChannel && <SocialIcon platform={topChannel.platform} className="h-4 w-4 shrink-0" />}
            <span className="truncate font-display text-lg font-extrabold text-[#292035] dark:text-white">
              {topChannel?.name || '—'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#635C72] dark:text-slate-400">
            {topChannel
              ? `${formatExact(topChannel.ebScore)} inter./post sostenidos (${topChannel.posts} pub.)`
              : 'Sin muestra suficiente'}
          </p>
        </div>
      </div>

      {/* 5 Executive Insights — EVERY ONE with its own Interactive Time-Series Chart */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#008991]/12 text-[#008991]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#292035] dark:text-white">
                Hallazgos Estratégicos y su Evolución en el Tiempo
              </h2>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Cada conclusión viene respaldada por su propia curva histórica interactiva, nivel de criticidad y recomendación directa para la toma de decisiones.
              </p>
              <ChartContextBadges analytics={analytics} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {insights.map((item, idx) => (
            <article
              key={item.id}
              className={`flex flex-col justify-between rounded-2xl border border-t-4 p-4 shadow-xs transition hover:shadow-md ${
                TONE_BORDER[item.tone] || TONE_BORDER.indigo
              } ${TONE_ACCENT[item.tone] || TONE_ACCENT.indigo} ${
                idx === insights.length - 1 && insights.length % 2 === 1 ? 'lg:col-span-2' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                    <span className="text-[#682C7C] dark:text-purple-300">Hallazgo #{idx + 1}</span>
                    <span>·</span>
                    <span>{item.tag}</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.severity && (
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${TONE_BADGE[item.tone]}`}>
                        {item.severity}
                      </span>
                    )}
                    <span className="rounded-full bg-[#F7F6FA] px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-[#292035] ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                      {item.metric}
                    </span>
                  </div>
                </div>

                <h3 className="mt-2 font-display text-base font-extrabold leading-snug text-[#292035] dark:text-white">
                  {item.headline}
                </h3>

                {/* Dedicated Interactive Time-Series Chart for THIS Insight */}
                <InsightTimeChart
                  chartType={item.chartType}
                  ds={ds}
                  dark={dark}
                  onInspectDay={onInspectDay}
                />

                <p className="mt-3 text-xs leading-relaxed text-[#635C72] dark:text-slate-300">
                  <strong className="text-[#292035] dark:text-white">Qué está pasando:</strong> {item.diagnosis}
                </p>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#682C7C]/15 bg-[#F7F6FA] px-3 py-2.5 text-xs leading-relaxed text-[#292035] dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#008991] dark:text-teal-300" />
                <span>{item.action}</span>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Bottom Row: Brand Momentum + Consistent Accounts Ranking (Plain Language) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Brand Momentum */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-5">
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#008991]" />
              <h2 className="font-display text-base font-extrabold text-[#292035] dark:text-white">
                Quién Acelera y Quién se Enfría
              </h2>
            </div>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Comparación de interacciones entre la 1.ª mitad y la 2.ª mitad del periodo seleccionado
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
                  className="flex items-center justify-between rounded-xl bg-[#F7F6FA] px-3 py-2 dark:bg-slate-800/50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BrandBadge brand={b.name} avatarUrl={b.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#292035] dark:text-slate-100">
                        {b.short}
                      </p>
                      <p className="text-[10px] tabular-nums text-[#635C72] dark:text-slate-400">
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

        {/* Consistent Accounts Ranking */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-7">
          <div className="mb-4">
            <h2 className="font-display text-base font-extrabold text-[#292035] dark:text-white">
              Ranking de Cuentas Más Consistentes
            </h2>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Premia a los perfiles que sostienen buena respuesta con constancia, evitando que una cuenta con 1 sola publicación aislada distorsione el ranking
            </p>
            <ChartContextBadges analytics={analytics} extra={['Clic en cualquier cuenta para auditar']} />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E0EB] text-[11px] uppercase tracking-wider text-[#635C72] dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 font-bold">Cuenta</th>
                  <th className="px-2 py-2 text-right font-bold">Publicaciones</th>
                  <th className="px-2 py-2 text-right font-bold">Promedio simple</th>
                  <th className="px-2 py-2 text-right font-bold text-[#682C7C] dark:text-teal-300">
                    Rendimiento sostenido
                  </th>
                  <th className="px-2 py-2 text-right font-bold">Compartidos</th>
                  <th className="py-2 pl-2 text-right font-bold">Conversación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0EB]/70 dark:divide-slate-800/70">
                {bayesianChannels.slice(0, 10).map((ch) => (
                  <tr
                    key={ch.key}
                    onClick={() => onInspectProfile && onInspectProfile(ch.rawChannel)}
                    className="cursor-pointer transition hover:bg-[#F7F6FA] dark:hover:bg-slate-800/50"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <SocialIcon platform={ch.platform} className="h-3.5 w-3.5 shrink-0" />
                        <span className="max-w-[165px] truncate font-bold text-[#292035] dark:text-slate-100">
                          {ch.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#635C72] dark:text-slate-400">
                      {ch.posts}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#635C72] dark:text-slate-400">
                      {formatExact(ch.rawAvg)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-extrabold tabular-nums text-[#682C7C] dark:text-teal-300">
                      {formatExact(ch.ebScore)}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                      {ch.viralityRatio}%
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums text-sky-700 dark:text-sky-400">
                      {ch.debateRatio}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Optional Collapsed Technical Appendix (hidden by default from executive view) */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
        <button
          type="button"
          onClick={() => setShowTechSheet((v) => !v)}
          className="flex w-full items-center justify-between text-left text-xs font-bold text-[#635C72] hover:text-[#292035] dark:text-slate-400 dark:hover:text-white"
        >
          <span>Respaldo metodológico (ver indicadores técnicos internos)</span>
          {showTechSheet ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showTechSheet && (
          <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E5E0EB] pt-3 text-[11px] text-[#635C72] dark:border-slate-800 dark:text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <strong className="text-[#292035] dark:text-slate-200">Concentración:</strong> HHI {formatExact(concentration.hhi)} · Gini {concentration.gini} · Diversidad {concentration.normalizedEntropy}%
            </div>
            <div>
              <strong className="text-[#292035] dark:text-slate-200">Asociación ritmo/impacto:</strong> Pearson r = {regression.pearsonR} · R² = {regression.rSquared}% (descriptivo)
            </div>
            <div>
              <strong className="text-[#292035] dark:text-slate-200">Detección de picos:</strong> Umbral superior {formatCompact(spc.ucl2)} (media {formatCompact(spc.mean)} + 2 desv.)
            </div>
            <div>
              <strong className="text-[#292035] dark:text-slate-200">Rendimiento sostenido:</strong> Suavizado ponderado por volumen (referencia 20 publicaciones)
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
