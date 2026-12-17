import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  Table2,
} from 'lucide-react';
import {
  escapeCsvCell,
  formatCompact,
  formatDateFull,
  formatDateShort,
  formatExact,
  formatPct,
  PLATFORM_META,
} from '../utils/formatters';
import BrandBadge from './BrandBadge';
import { ChartModeGlyph } from './ChartIcons';

const METRICS = [
  { id: 'engagement', label: 'Interacciones', unit: 'inter.' },
  { id: 'posts', label: 'Publicaciones', unit: 'posts' },
  { id: 'video_views', label: 'Reproducciones de video', unit: 'reprod.' },
];

export default function TrendsTab({
  analytics,
  dark,
  selectedBrands,
  onInspectDay,
  onInspectProfile,
}) {
  const [metric, setMetric] = useState('engagement');
  const [granularity, setGranularity] = useState('weekly'); // 'daily' | 'weekly'
  const [valueMode, setValueMode] = useState('volume'); // 'volume' | 'share'
  const [chartType, setChartType] = useState('columns'); // 'columns' | 'lines'
  const [showAllLegend, setShowAllLegend] = useState(false);
  const [hiddenSeries, setHiddenSeries] = useState(new Set());
  const [waterfallExpanded, setWaterfallExpanded] = useState(false);
  const [selectedWaterfallBar, setSelectedWaterfallBar] = useState(null);
  const [showTable, setShowTable] = useState(false);

  const isSingleBrand = Array.isArray(selectedBrands) && selectedBrands.length === 1;
  const activeMetric = METRICS.find((m) => m.id === metric) || METRICS[0];

  const axisColor = dark ? '#94a3b8' : '#635C72';
  const gridColor = dark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(229, 224, 235, 0.7)';

  // Series keys: if 1 brand selected, show its profiles; otherwise show brands
  const seriesMetaList = useMemo(() => {
    if (isSingleBrand) {
      return [...analytics.channelRows]
        .sort((a, b) => b.window.engagement - a.window.engagement)
        .map((ch, idx) => ({
          key: ch.key,
          label: `${ch.name} (${PLATFORM_META[ch.platform]?.short || ch.platform})`,
          color:
            PLATFORM_META[ch.platform]?.color ||
            ['#682C7C', '#008991', '#D94662', '#E59D18', '#2563EB'][idx % 5],
          total: ch.window[metric] || 0,
          sharePct:
            analytics.kpis.totalEngagement > 0
              ? (ch.window.engagement / analytics.kpis.totalEngagement) * 100
              : 0,
        }));
    }

    return analytics.brandStats.map((b) => ({
      key: b.name,
      label: b.short,
      color: b.color,
      avatarUrl: b.avatarUrl,
      total:
        metric === 'engagement'
          ? b.engagement
          : metric === 'posts'
            ? b.posts
            : b.videoViews,
      sharePct: b.sharePct,
    }));
  }, [isSingleBrand, analytics, metric]);

  // Prioritize up to 3 lines unless expanded
  const visibleSeries = useMemo(() => {
    let list = seriesMetaList.filter((s) => !hiddenSeries.has(s.key) && s.total > 0);
    if (chartType === 'lines' && !showAllLegend && !isSingleBrand && list.length > 3) {
      list = list.slice(0, 3);
    }
    return list;
  }, [seriesMetaList, hiddenSeries, chartType, showAllLegend, isSingleBrand]);

  // Build chartData cleanly (no impressions/reach!)
  const rawSeries = granularity === 'daily' ? analytics.dailySeries : analytics.weeklySeries;

  const chartData = useMemo(() => {
    if (isSingleBrand) {
      // Aggregate per profile directly from daily/weekly buckets
      return rawSeries.map((bucket) => {
        const out = {
          date: bucket.date,
          rangeLabel: bucket.rangeLabel || formatDateShort(bucket.date),
          isIncomplete: Boolean(bucket.isIncomplete),
          daysInBucket: bucket.daysInBucket || 1,
          total: 0,
        };
        for (const ch of analytics.channelRows) {
          let val = 0;
          if (granularity === 'daily') {
            const row = ch.window.daily.find((d) => d.date === bucket.date);
            val = row ? row[metric] || 0 : 0;
          } else {
            val = ch.window.daily
              .filter((d) => d.date >= bucket.firstDate && d.date <= bucket.lastDate)
              .reduce((s, d) => s + (d[metric] || 0), 0);
          }
          out[ch.key] = val;
          out[`raw_${ch.key}`] = val;
          out.total += val;
        }
        if (valueMode === 'share' && chartType === 'columns') {
          const sumVisible = visibleSeries.reduce((s, sm) => s + (out[sm.key] || 0), 0);
          for (const sm of visibleSeries) {
            out[sm.key] = sumVisible > 0 ? (out[sm.key] / sumVisible) * 100 : 0;
          }
        }
        return out;
      });
    }

    return rawSeries.map((row) => {
      const out = {
        date: row.date,
        rangeLabel: row.rangeLabel || formatDateShort(row.date),
        isIncomplete: Boolean(row.isIncomplete),
        daysInBucket: row.daysInBucket || 1,
        total: row[metric] || 0,
      };
      for (const b of analytics.brandStats) {
        const rawVal = row[`brand_${b.name}_${metric}`] || 0;
        out[b.name] = rawVal;
        out[`raw_${b.name}`] = rawVal;
      }
      if (valueMode === 'share' && chartType === 'columns') {
        const sumVisible = visibleSeries.reduce((s, sm) => s + (out[sm.key] || 0), 0);
        for (const sm of visibleSeries) {
          out[sm.key] = sumVisible > 0 ? (out[sm.key] / sumVisible) * 100 : 0;
        }
      }
      return out;
    });
  }, [rawSeries, isSingleBrand, analytics, metric, granularity, valueMode, chartType, visibleSeries]);

  const toggleSeries = (key) => {
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Peak day computed strictly on active metric
  const metricPeak = useMemo(() => {
    const best = analytics.dailySeries.reduce(
      (acc, cur) => ((cur[metric] || 0) > (acc?.[metric] ?? 0) ? cur : acc),
      null
    );
    return best && (best[metric] || 0) > 0 ? best : null;
  }, [analytics.dailySeries, metric]);

  // Waterfall bars (exact algebraic closure)
  const waterfallData = useMemo(() => {
    const wf = analytics.waterfall;
    if (!wf) return null;

    const bars = [];
    let running = wf.baseTotal;
    bars.push({
      id: 'base',
      label: wf.prevLabel,
      sub: 'Periodo previo',
      start: 0,
      end: wf.baseTotal,
      value: wf.baseTotal,
      kind: 'total',
      brands: [],
    });

    const addStep = (id, label, sub, delta, brandsInStep) => {
      const next = running + delta;
      bars.push({
        id,
        label,
        sub,
        start: Math.min(running, next),
        end: Math.max(running, next),
        value: delta,
        kind: delta >= 0 ? 'pos' : 'neg',
        brands: brandsInStep,
      });
      running = next;
    };

    if (wf.siero) addStep(wf.siero.name, 'Siero', 'Oficiales', wf.siero.delta, [wf.siero.name]);
    if (wf.muni) addStep(wf.muni.name, 'Muni SCP', 'Municipalidad', wf.muni.delta, [wf.muni.name]);

    if (waterfallExpanded) {
      for (const oth of wf.others) {
        addStep(oth.name, oth.short.split(' ')[0], 'Marca', oth.delta, [oth.name]);
      }
    } else if (wf.others.length > 0) {
      addStep(
        'OTHER_7',
        `Otras ${wf.others.length}`,
        'Resto marcas',
        wf.othersDelta,
        wf.others.map((o) => o.name)
      );
    }

    bars.push({
      id: 'end',
      label: wf.currLabel,
      sub: 'Periodo actual',
      start: 0,
      end: wf.endTotal,
      value: wf.endTotal,
      kind: 'total',
      brands: [],
    });

    const maxY = Math.max(...bars.map((b) => b.end), 1) * 1.15;
    return { wf, bars, maxY };
  }, [analytics.waterfall, waterfallExpanded]);

  const handleExportCsv = () => {
    const headers = ['Fecha', 'Rango', 'Total', ...seriesMetaList.map((s) => s.label)];
    const rows = chartData.map((r) => [
      r.date,
      r.rangeLabel,
      r.total,
      ...seriesMetaList.map((s) => r[`raw_${s.key}`] ?? 0),
    ]);
    const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
    const csv = `\uFEFF${csvLines.join('\r\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tendencias-${metric}-${granularity}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Main Chart Card */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0EB] pb-3 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              Tendencias · ¿Qué cambió y qué lo explica?
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {METRICS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMetric(m.id)}
                  className={`border-b-2 pb-1 text-xs font-bold transition ${
                    metric === m.id
                      ? 'border-[#682C7C] text-[#682C7C] dark:border-teal-400 dark:text-teal-300'
                      : 'border-transparent text-[#635C72] hover:text-[#292035] dark:text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Volume | Quota */}
            {chartType === 'columns' && (
              <div className="flex rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-800">
                <button
                  onClick={() => setValueMode('volume')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    valueMode === 'volume'
                      ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-[#635C72] dark:text-slate-400'
                  }`}
                >
                  Volumen
                </button>
                <button
                  onClick={() => setValueMode('share')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    valueMode === 'share'
                      ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-[#635C72] dark:text-slate-400'
                  }`}
                >
                  Cuota (100 %)
                </button>
              </div>
            )}

            {/* Granularity */}
            <div className="flex rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-800">
              <button
                onClick={() => setGranularity('daily')}
                className={`rounded-md px-2.5 py-1 transition ${
                  granularity === 'daily'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                Diario
              </button>
              <button
                onClick={() => setGranularity('weekly')}
                className={`rounded-md px-2.5 py-1 transition ${
                  granularity === 'weekly'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                Semanal
              </button>
            </div>

            {/* Chart Type Icons */}
            <div className="flex items-center gap-0.5 rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 dark:border-slate-800 dark:bg-slate-800">
              <button
                type="button"
                title="Columnas apiladas"
                onClick={() => setChartType('columns')}
                className={`flex h-7 w-7 items-center justify-center rounded-md ${
                  chartType === 'columns'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-teal-300'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                <ChartModeGlyph type="bars" className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Curva de líneas"
                onClick={() => setChartType('lines')}
                className={`flex h-7 w-7 items-center justify-center rounded-md ${
                  chartType === 'lines'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-teal-300'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                <ChartModeGlyph type="line" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Video Views Coverage Note */}
        {metric === 'video_views' && (
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-teal-50/70 px-3 py-2 text-xs text-[#292035] dark:bg-teal-950/30 dark:text-teal-100">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#008991]" />
            <span>
              Reproducciones de video disponibles únicamente en {analytics.kpis.videoCoverageCount} de {analytics.kpis.totalChannelCount} perfiles (plataformas con dato público).
            </span>
          </div>
        )}

        {/* Top Horizontal Legend */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F7F6FA] px-3 py-2 dark:bg-slate-800/50">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {seriesMetaList
              .filter((s) => s.total > 0)
              .map((s, idx) => {
                const hidden = hiddenSeries.has(s.key) || (chartType === 'lines' && !showAllLegend && !isSingleBrand && idx >= 3);
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      if (chartType === 'lines' && !showAllLegend && !isSingleBrand && idx >= 3) {
                        setShowAllLegend(true);
                      } else {
                        toggleSeries(s.key);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 text-xs transition ${
                      hidden ? 'opacity-40 hover:opacity-80' : ''
                    }`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.avatarUrl && <BrandBadge brand={s.key} avatarUrl={s.avatarUrl} size="xs" />}
                    <span className="font-semibold text-[#292035] dark:text-slate-200">{s.label}</span>
                    <span className="tabular-nums font-bold text-[#635C72] dark:text-slate-400">
                      {formatCompact(s.total)}
                    </span>
                  </button>
                );
              })}
          </div>
          {!isSingleBrand && chartType === 'lines' && seriesMetaList.filter((s) => s.total > 0).length > 3 && (
            <button
              onClick={() => setShowAllLegend((v) => !v)}
              className="text-xs font-bold text-[#008991] hover:underline"
            >
              {showAllLegend ? 'Priorizar Top 3' : 'Mostrar todas en líneas'}
            </button>
          )}
        </div>

        {/* Main Time Series Chart */}
        <div className="h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'lines' ? (
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 4, bottom: 32 }}
                onClick={(s) => s?.activeLabel && granularity === 'daily' && onInspectDay(s.activeLabel)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey={granularity === 'weekly' ? 'rangeLabel' : 'date'}
                  tickFormatter={(v) => (granularity === 'daily' ? formatDateShort(v) : v)}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-[#E5E0EB] bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                        <p className="font-bold text-[#292035] dark:text-white">
                          {granularity === 'weekly'
                            ? `${row.rangeLabel}${row.isIncomplete ? ` (${row.daysInBucket}d · incompleta)` : ' (7d)'}`
                            : formatDateFull(row.date)}
                        </p>
                        <div className="mt-1.5 space-y-1">
                          {payload.map((p) => (
                            <div key={p.dataKey} className="flex justify-between gap-4">
                              <span style={{ color: p.color }} className="font-semibold">
                                {p.name}
                              </span>
                              <span className="font-bold tabular-nums text-[#292035] dark:text-white">
                                {formatExact(row[`raw_${p.dataKey}`])} {activeMetric.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }}
                />
                {visibleSeries.map((s) => (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2.3}
                    dot={false}
                    isAnimationActive={false}
                    activeDot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            ) : (
              <BarChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 4, bottom: 32 }}
                onClick={(s) => s?.activePayload?.[0]?.payload?.date && granularity === 'daily' && onInspectDay(s.activePayload[0].payload.date)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey={granularity === 'weekly' ? 'rangeLabel' : 'date'}
                  tickFormatter={(v) => (granularity === 'daily' ? formatDateShort(v) : v)}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  domain={valueMode === 'share' ? [0, 100] : ['auto', 'auto']}
                  tickFormatter={(v) => (valueMode === 'share' ? `${Math.round(v)} %` : formatCompact(v))}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-[#E5E0EB] bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                        <p className="font-bold text-[#292035] dark:text-white">
                          {granularity === 'weekly'
                            ? `Semana ${row.rangeLabel}${row.isIncomplete ? ` (${row.daysInBucket} días · semana incompleta)` : ' (7 días)'}`
                            : formatDateFull(row.date)}
                        </p>
                        <div className="mt-1.5 space-y-1">
                          {payload
                            .filter((p) => (row[`raw_${p.dataKey}`] || 0) > 0)
                            .sort((a, b) => (row[`raw_${b.dataKey}`] || 0) - (row[`raw_${a.dataKey}`] || 0))
                            .slice(0, 6)
                            .map((p) => (
                              <div key={p.dataKey} className="flex justify-between gap-4">
                                <span style={{ color: p.color }} className="font-semibold">
                                  {p.name}
                                </span>
                                <span className="font-bold tabular-nums text-[#292035] dark:text-white">
                                  {formatExact(row[`raw_${p.dataKey}`])} {activeMetric.unit}
                                  {valueMode === 'share' ? ` (${p.value.toFixed(1)} %)` : ''}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    );
                  }}
                />
                {visibleSeries.map((s) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    stackId="stack"
                    fill={s.color}
                    maxBarSize={granularity === 'weekly' ? 38 : 18}
                    isAnimationActive={false}
                    className={granularity === 'daily' ? 'cursor-pointer' : ''}
                  />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Incomplete weeks note + Metric-aware Peak Indicator */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0EB] pt-3 text-xs dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {metricPeak ? (
              <button
                onClick={() => onInspectDay(metricPeak.date)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F2BB39]/20 px-3 py-1 font-bold text-[#292035] hover:bg-[#F2BB39]/35 dark:text-amber-300"
              >
                <Flame className="h-3.5 w-3.5 text-[#682C7C] dark:text-amber-400" />
                Pico de {activeMetric.label.toLowerCase()}: {formatDateShort(metricPeak.date)} ·{' '}
                {formatExact(metricPeak[metric])} {activeMetric.unit}
              </button>
            ) : (
              <span className="text-[#635C72] dark:text-slate-400">
                Sin días con actividad en esta métrica.
              </span>
            )}
          </div>
          {granularity === 'weekly' && chartData.some((c) => c.isIncomplete) && (
            <span className="text-[11px] text-[#635C72] dark:text-slate-400">
              Las semanas de menos de 7 días muestran su rango exacto y no son comparables en volumen con semanas completas.
            </span>
          )}
        </div>
      </div>

      {/* Waterfall Chart: Cascada de variación */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              Cascada de variación contra el periodo anterior
            </h3>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              {waterfallData
                ? `Comparación: ${waterfallData.wf.currLabel} frente a ${waterfallData.wf.prevLabel} · clic en cualquier barra para ver cuentas`
                : 'Sin histórico comparable suficiente para construir la cascada de este corte.'}
            </p>
          </div>
          {waterfallData && (
            <button
              onClick={() => setWaterfallExpanded((v) => !v)}
              className="rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] px-3 py-1.5 text-xs font-bold text-[#682C7C] hover:bg-purple-50 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300"
            >
              {waterfallExpanded ? 'Agrupar otras marcas' : 'Desplegar las otras marcas'}
            </button>
          )}
        </div>

        {waterfallData && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <svg viewBox={`0 0 ${Math.max(480, waterfallData.bars.length * 85 + 60)} 220`} className="h-[230px] w-full">
                {[0, 0.33, 0.66, 1].map((t) => {
                  const y = 172 - t * 140;
                  const val = Math.round(t * waterfallData.maxY);
                  return (
                    <g key={t}>
                      <line
                        x1={48}
                        y1={y}
                        x2={Math.max(460, waterfallData.bars.length * 85 + 40)}
                        y2={y}
                        stroke={gridColor}
                        strokeDasharray={t === 0 ? undefined : '2 2'}
                      />
                      <text x={42} y={y + 3} textAnchor="end" fontSize={10} fill={axisColor}>
                        {val === 0 ? '0' : formatCompact(val)}
                      </text>
                    </g>
                  );
                })}

                {waterfallData.bars.map((b, idx) => {
                  const stepW = waterfallData.bars.length > 6 ? 56 : 74;
                  const gap = waterfallData.bars.length > 6 ? 16 : 26;
                  const x = 62 + idx * (stepW + gap);
                  const yTop = 172 - (b.end / waterfallData.maxY) * 140;
                  const yBot = 172 - (b.start / waterfallData.maxY) * 140;
                  const h = Math.max(yBot - yTop, 4);
                  const fill =
                    b.kind === 'total'
                      ? '#682C7C'
                      : b.kind === 'pos'
                        ? '#008991'
                        : '#D94662';
                  const valStr =
                    b.kind === 'total'
                      ? formatExact(b.value)
                      : `${b.value >= 0 ? '+' : '−'}${formatExact(Math.abs(b.value))}`;
                  const nextBar = waterfallData.bars[idx + 1];
                  const connY = b.kind === 'total' ? yTop : b.value >= 0 ? yTop : yBot;

                  return (
                    <g
                      key={b.id}
                      onClick={() => b.brands.length > 0 && setSelectedWaterfallBar(b)}
                      className={b.brands.length > 0 ? 'cursor-pointer' : ''}
                    >
                      {nextBar && (
                        <line
                          x1={x + stepW}
                          y1={connY}
                          x2={x + stepW + gap}
                          y2={connY}
                          stroke={dark ? '#475569' : '#CBD5E1'}
                          strokeDasharray="3 3"
                        />
                      )}
                      <rect x={x} y={yTop} width={stepW} height={h} rx={4} fill={fill} />
                      <text
                        x={x + stepW / 2}
                        y={Math.max(yTop - 6, 13)}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={700}
                        fill={b.kind === 'total' ? (dark ? '#F3F0F8' : '#292035') : fill}
                      >
                        {valStr}
                      </text>
                      <text
                        x={x + stepW / 2}
                        y={190}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={700}
                        fill={dark ? '#F3F0F8' : '#292035'}
                      >
                        {b.label}
                      </text>
                      <text
                        x={x + stepW / 2}
                        y={204}
                        textAnchor="middle"
                        fontSize={9}
                        fill={axisColor}
                      >
                        {b.sub}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F7F6FA] px-4 py-2.5 text-xs dark:bg-slate-800/60">
                <span>
                  Variación neta:{' '}
                  <strong
                    className={`tabular-nums ${
                      waterfallData.wf.netDelta >= 0 ? 'text-[#008991] dark:text-teal-300' : 'text-rose-600'
                    }`}
                  >
                    {waterfallData.wf.netDelta >= 0 ? '+' : '−'}
                    {formatExact(Math.abs(waterfallData.wf.netDelta))} (
                    {formatPct(waterfallData.wf.changePct, true)})
                  </strong>
                </span>
                <span className="tabular-nums text-[#635C72] dark:text-slate-400">
                  {formatExact(waterfallData.wf.baseTotal)} → {formatExact(waterfallData.wf.endTotal)} interacciones
                </span>
              </div>
            </div>

            {/* Drilldown panel for clicked Waterfall bar */}
            <div className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#682C7C] dark:text-teal-300">
                {selectedWaterfallBar
                  ? `Detalle · ${selectedWaterfallBar.label}`
                  : 'Cuentas responsables'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#635C72] dark:text-slate-400">
                {selectedWaterfallBar
                  ? `${waterfallData.wf.currLabel} vs. ${waterfallData.wf.prevLabel}`
                  : 'Haz clic en cualquier barra de variación en la cascada para abrir sus perfiles.'}
              </p>

              <div className="mt-3 max-h-[175px] space-y-1.5 overflow-y-auto pr-1">
                {analytics.channelRows
                  .filter(
                    (c) =>
                      !selectedWaterfallBar ||
                      selectedWaterfallBar.brands.includes(c.brand)
                  )
                  .filter((c) => c.window.deltaEngagement !== null && c.window.deltaEngagement !== 0)
                  .sort(
                    (a, b) =>
                      Math.abs(b.window.deltaEngagement || 0) -
                      Math.abs(a.window.deltaEngagement || 0)
                  )
                  .slice(0, 8)
                  .map((ch) => (
                    <button
                      key={ch.key}
                      onClick={() => onInspectProfile && onInspectProfile(ch)}
                      className="flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-left text-xs ring-1 ring-[#E5E0EB] hover:ring-[#682C7C]/50 dark:bg-slate-900 dark:ring-slate-700"
                    >
                      <span className="truncate font-semibold text-[#292035] dark:text-slate-200">
                        {ch.name}
                      </span>
                      <span
                        className={`ml-2 shrink-0 font-bold tabular-nums ${
                          ch.window.deltaEngagement >= 0 ? 'text-[#008991]' : 'text-rose-600'
                        }`}
                      >
                        {ch.window.deltaEngagement >= 0 ? '+' : '−'}
                        {formatExact(Math.abs(ch.window.deltaEngagement))}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Data Table + CSV Export */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => setShowTable((v) => !v)}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#292035] hover:text-[#682C7C] dark:text-white"
          >
            <Table2 className="h-4 w-4 text-[#008991]" />
            <span>
              Tabla de serie ({chartData.length} {granularity === 'daily' ? 'días' : 'semanas'})
            </span>
            {showTable ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-3 py-1.5 text-xs font-bold text-[#292035] hover:bg-purple-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV filtrado
          </button>
        </div>

        {showTable && (
          <div className="mt-4 max-h-[340px] overflow-auto rounded-xl ring-1 ring-[#E5E0EB] dark:ring-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#F7F6FA] text-[#635C72] dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5 font-bold">Fecha / Semana</th>
                  <th className="px-3 py-2.5 text-right font-bold">Total</th>
                  {seriesMetaList.slice(0, 6).map((s) => (
                    <th key={s.key} className="px-3 py-2.5 text-right font-bold">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0EB] dark:divide-slate-800">
                {chartData.map((row) => (
                  <tr key={row.date} className="hover:bg-[#F7F6FA]/70 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-medium text-[#292035] dark:text-slate-200">
                      {granularity === 'weekly'
                        ? `${row.rangeLabel}${row.isIncomplete ? ` (${row.daysInBucket}d)` : ''}`
                        : formatDateFull(row.date)}
                    </td>
                    <td className="px-3 py-2 text-right font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                      {formatExact(row.total)}
                    </td>
                    {seriesMetaList.slice(0, 6).map((s) => (
                      <td key={s.key} className="px-3 py-2 text-right tabular-nums text-[#635C72] dark:text-slate-300">
                        {formatExact(row[`raw_${s.key}`] ?? 0)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
