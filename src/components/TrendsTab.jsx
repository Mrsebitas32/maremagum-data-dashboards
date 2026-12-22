import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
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
  Lightbulb,
  Table2,
} from 'lucide-react';
import { computeEcosystemShift } from '../utils/dataScience';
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
import ChartContextBadges from './ChartContextBadges';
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
  const [granularity, setGranularity] = useState('daily'); // 'daily' | 'weekly'
  const [valueMode, setValueMode] = useState('volume'); // 'volume' | 'share'
  const [chartType, setChartType] = useState('columns'); // 'columns' | 'lines' | 'area'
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

  // Visible active non-zero series (clean horizontal top strip like Pro)
  const visibleSeries = useMemo(
    () => seriesMetaList.filter((s) => !hiddenSeries.has(s.key) && s.total > 0),
    [seriesMetaList, hiddenSeries]
  );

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

  const ecosystemShift = useMemo(() => computeEcosystemShift(analytics), [analytics]);

  // Peak day & detected spikes computed strictly on active metric (> mean + 1.8*SD)
  const metricPeak = useMemo(() => {
    const best = analytics.dailySeries.reduce(
      (acc, cur) => ((cur[metric] || 0) > (acc?.[metric] ?? 0) ? cur : acc),
      null
    );
    return best && (best[metric] || 0) > 0 ? best : null;
  }, [analytics.dailySeries, metric]);

  const metricSpikes = useMemo(() => {
    const vals = analytics.dailySeries.map((d) => d[metric] || 0);
    if (!vals.length) return [];
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, v) => a + (v - mean) ** 2, 0) / vals.length);
    const threshold = mean + 1.8 * sd;
    const spikes = analytics.dailySeries
      .filter((d) => (d[metric] || 0) > 0 && (d[metric] || 0) >= threshold)
      .sort((a, b) => (b[metric] || 0) - (a[metric] || 0))
      .slice(0, 4);
    if (spikes.length) return spikes;
    return metricPeak ? [metricPeak] : [];
  }, [analytics.dailySeries, metric, metricPeak]);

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
      {/* Main Chart Card (Pro Evolución Temporal Style) */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0EB] pb-3 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              Evolución temporal
            </h2>
            <ChartContextBadges
              analytics={analytics}
              extra={[
                `Métrica: ${activeMetric.label}`,
                granularity === 'weekly' ? 'Semanal' : 'Diaria',
                chartType === 'columns' && valueMode === 'share' ? 'Cuota 100 %' : null,
              ]}
            />
            <div className="mt-2.5 flex flex-wrap items-center gap-5">
              {METRICS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMetric(m.id)}
                  className={`border-b-2 pb-1 text-xs font-bold transition ${
                    metric === m.id
                      ? 'border-[#008991] text-[#292035] dark:border-teal-400 dark:text-white'
                      : 'border-transparent text-[#635C72] hover:text-[#292035] dark:text-slate-400'
                  }`}
                >
                  {m.id === 'video_views' ? 'Vistas de video' : m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Día | Sem */}
            <div className="flex rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 text-xs font-bold dark:border-slate-800 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setGranularity('daily')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  granularity === 'daily'
                    ? 'bg-white text-[#292035] shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                Día
              </button>
              <button
                type="button"
                onClick={() => setGranularity('weekly')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  granularity === 'weekly'
                    ? 'bg-white text-[#292035] shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                Sem
              </button>
            </div>

            {/* Pro Mode Selector: Barras | Área | Cuota 100% | Líneas */}
            <div className="flex items-center gap-0.5 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 dark:border-slate-800 dark:bg-slate-800">
              <button
                type="button"
                title="Columnas apiladas (Volumen)"
                onClick={() => {
                  setChartType('columns');
                  setValueMode('volume');
                }}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                  chartType === 'columns' && valueMode === 'volume'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-teal-300'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                <ChartModeGlyph type="bars" className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Área apilada"
                onClick={() => {
                  setChartType('area');
                  setValueMode('volume');
                }}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                  chartType === 'area'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-teal-300'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                <ChartModeGlyph type="stacked" className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Columnas al 100% (Cuota)"
                onClick={() => {
                  setChartType('columns');
                  setValueMode('share');
                }}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                  chartType === 'columns' && valueMode === 'share'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-teal-300'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                <ChartModeGlyph type="share" className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Curvas por marca o canal"
                onClick={() => setChartType('lines')}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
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

        {/* Single Horizontal Top Legend Pill Strip (hide <1% rows to keep clean 1-line layout) */}
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[#E5E0EB]/70 bg-[#F7F6FA]/75 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
          {(() => {
            const nonZero = seriesMetaList.filter((s) => s.total > 0);
            const sumAllMetric = nonZero.reduce((acc, s) => acc + s.total, 0);
            const legendItems =
              nonZero.length > 1
                ? nonZero.filter((s) => {
                    const pct =
                      metric === 'engagement'
                        ? s.sharePct || 0
                        : sumAllMetric > 0
                          ? (s.total / sumAllMetric) * 100
                          : 0;
                    return Math.round(pct) >= 1;
                  })
                : nonZero;
            const visibleLegend = legendItems.length ? legendItems : nonZero;
            return visibleLegend.map((s) => {
              const hidden = hiddenSeries.has(s.key);
              const pct = Math.round(
                metric === 'engagement'
                  ? s.sharePct || 0
                  : sumAllMetric > 0
                    ? (s.total / sumAllMetric) * 100
                    : 0
              );
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleSeries(s.key)}
                  className={`inline-flex items-center gap-1.5 text-xs transition ${
                    hidden ? 'opacity-35 hover:opacity-75' : 'hover:opacity-85'
                  }`}
                >
                  <span className="h-1 w-3 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.avatarUrl && <BrandBadge brand={s.key} avatarUrl={s.avatarUrl} size="xs" />}
                  <span className="font-semibold text-[#292035] dark:text-slate-200">{s.label}</span>
                  <span className="font-extrabold tabular-nums text-[#292035] dark:text-white">
                    {formatCompact(s.total)}
                  </span>
                  <span className="text-[11px] tabular-nums text-[#635C72] dark:text-slate-400">
                    {pct}%
                  </span>
                </button>
              );
            });
          })()}
        </div>

        {/* Main Time Series Chart */}
        <div className="h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'lines' ? (
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 10, bottom: 26 }}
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
                  label={{
                    value: 'Fecha',
                    position: 'insideBottom',
                    offset: -16,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisColor,
                  }}
                />
                <YAxis
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  label={{
                    value: activeMetric.label,
                    angle: -90,
                    position: 'insideLeft',
                    offset: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisColor,
                    style: { textAnchor: 'middle' },
                  }}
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
                          {payload
                            .filter((p) => (row[`raw_${p.dataKey}`] || 0) > 0)
                            .sort((a, b) => (row[`raw_${b.dataKey}`] || 0) - (row[`raw_${a.dataKey}`] || 0))
                            .map((p) => (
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
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                    activeDot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            ) : chartType === 'area' ? (
              <AreaChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 10, bottom: 26 }}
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
                  label={{
                    value: 'Fecha',
                    position: 'insideBottom',
                    offset: -16,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisColor,
                  }}
                />
                <YAxis
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  label={{
                    value: activeMetric.label,
                    angle: -90,
                    position: 'insideLeft',
                    offset: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisColor,
                    style: { textAnchor: 'middle' },
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-[#E5E0EB] bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                        <p className="font-bold text-[#292035] dark:text-white">
                          {granularity === 'weekly' ? `Semana ${row.rangeLabel}` : formatDateFull(row.date)}
                        </p>
                        <div className="mt-1.5 space-y-1">
                          {payload
                            .filter((p) => (row[`raw_${p.dataKey}`] || 0) > 0)
                            .sort((a, b) => (row[`raw_${b.dataKey}`] || 0) - (row[`raw_${a.dataKey}`] || 0))
                            .map((p) => (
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
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stackId="evArea"
                    stroke={s.color}
                    fill={s.color}
                    fillOpacity={0.28}
                    strokeWidth={1.8}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            ) : (
              <BarChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 10, bottom: 26 }}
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
                  label={{
                    value: 'Fecha',
                    position: 'insideBottom',
                    offset: -16,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisColor,
                  }}
                />
                <YAxis
                  domain={valueMode === 'share' ? [0, 100] : ['auto', 'auto']}
                  tickFormatter={(v) => (valueMode === 'share' ? `${Math.round(v)} %` : formatCompact(v))}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  label={{
                    value: valueMode === 'share' ? 'Cuota (%)' : activeMetric.label,
                    angle: -90,
                    position: 'insideLeft',
                    offset: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    fill: axisColor,
                    style: { textAnchor: 'middle' },
                  }}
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

        {/* Detected Peaks Pills + Incomplete weeks note */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0EB] pt-3 text-xs dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" />
              Picos detectados:
            </span>
            {metricSpikes.length > 0 ? (
              metricSpikes.map((sp) => (
                <button
                  key={sp.date}
                  type="button"
                  onClick={() => onInspectDay(sp.date)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F2BB39]/20 px-3 py-1 font-bold text-[#292035] transition hover:bg-[#F2BB39]/35 dark:text-amber-300"
                >
                  <span>{formatDateShort(sp.date)}</span>
                  <span className="font-extrabold tabular-nums text-[#682C7C] dark:text-amber-200">
                    {formatCompact(sp[metric])}
                  </span>
                </button>
              ))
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

        {/* Structural Distribution Shift Insight directly below the Evolution chart */}
        {ecosystemShift && ecosystemShift.evalPhase.altPosts > 0 && (
          <div className="mt-4 rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-[#FAF8FC] via-white to-indigo-50/40 p-4 dark:border-indigo-900/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <Lightbulb className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      Lectura clave de la evolución
                    </span>
                    {ecosystemShift.hasClearBreak && ecosystemShift.breakLabel && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        Cambio estructural desde {ecosystemShift.breakLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-bold leading-snug text-[#292035] sm:text-sm dark:text-white">
                    {ecosystemShift.hasClearBreak
                      ? `Desde ${ecosystemShift.breakLabel}, las Cuentas Alternas saltaron de ${ecosystemShift.before.altPostsPct.toFixed(1).replace('.', ',')} % a ${ecosystemShift.after.altPostsPct.toFixed(1).replace('.', ',')} % de todas las publicaciones, pero solo capturan ${ecosystemShift.after.altEngPct.toFixed(1).replace('.', ',')} % de las interacciones.`
                      : `En este corte, las Cuentas Alternas aportan ${ecosystemShift.evalPhase.altPostsPct.toFixed(1).replace('.', ',')} % de las publicaciones pero solo ${ecosystemShift.evalPhase.altEngPct.toFixed(1).replace('.', ',')} % de las interacciones.`}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
              <div className="rounded-xl border border-[#E5E0EB] bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900/80">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-300">
                  Medios Nacionales
                </div>
                <div className="mt-1 font-extrabold tabular-nums text-[#292035] dark:text-white">
                  {ecosystemShift.hasClearBreak
                    ? `${ecosystemShift.before.mnPerMonth} → ${ecosystemShift.after.mnPerMonth} posts/mes`
                    : `${formatExact(ecosystemShift.evalPhase.mnPosts)} publicaciones`}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#635C72] dark:text-slate-400">
                  Aporta gran volumen, pero promedia solo{' '}
                  <strong className="text-[#292035] dark:text-white">
                    {formatExact(ecosystemShift.evalPhase.mnAvg)} inter./post
                  </strong>
                  .
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E0EB] bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900/80">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#008991] dark:text-teal-300">
                  Fandoms (mejor retorno)
                </div>
                <div className="mt-1 font-extrabold tabular-nums text-[#292035] dark:text-white">
                  {ecosystemShift.hasClearBreak
                    ? `${ecosystemShift.before.fnPerMonth} → ${ecosystemShift.after.fnPerMonth} posts/mes`
                    : `${formatExact(ecosystemShift.evalPhase.fnPosts)} publicaciones`}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#635C72] dark:text-slate-400">
                  Promedia{' '}
                  <strong className="text-[#008991] dark:text-teal-300">
                    {formatExact(ecosystemShift.evalPhase.fnAvg)} inter./post
                  </strong>
                  {ecosystemShift.fnVsMnMultiple && ecosystemShift.fnVsMnMultiple >= 1.5
                    ? ` (${ecosystemShift.fnVsMnMultiple.toFixed(1).replace('.', ',')}× más efectivo por post que Medios Nacionales).`
                    : '.'}
                </p>
              </div>

              <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/40">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  Conclusión para el cliente
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#292035] dark:text-slate-200">
                  {ecosystemShift.hasClearBreak
                    ? 'Ya se logró desconcentrar la producción de contenido; el siguiente salto es convertir ese volumen alterno en respuesta real replicando el formato de Fandoms.'
                    : 'Cambia el filtro superior a «1 año» para ver el quiebre histórico completo de Medios Nacionales y Fandoms desde agosto.'}
                </p>
              </div>
            </div>
          </div>
        )}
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
            <ChartContextBadges
              analytics={analytics}
              extra={[waterfallExpanded ? '9 marcas desglosadas' : 'Siero, Municipalidad y Otras']}
            />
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

      {/* Improved Calendario de Intensidad (Weekly Matrix Lun-Dom + Top 3 Days + Simple Conclusion) */}
      {(() => {
        const calDays = analytics.dailySeries.slice(-Math.min(analytics.dailySeries.length, 91));
        const maxCalVal = Math.max(...calDays.map((d) => d[metric] || 0), 1);
        const activeDaysCount = calDays.filter((d) => (d[metric] || 0) > 0).length;
        const top3Days = [...calDays]
          .filter((d) => (d[metric] || 0) > 0)
          .sort((a, b) => (b[metric] || 0) - (a[metric] || 0))
          .slice(0, 3);

        // Build Lun..Dom padded weeks
        const weeks = [];
        if (calDays.length > 0) {
          const firstDow = (new Date(`${calDays[0].date}T00:00:00Z`).getUTCDay() + 6) % 7; // Lun=0..Dom=6
          let currentWeek = Array(firstDow).fill(null);
          for (const day of calDays) {
            currentWeek.push(day);
            if (currentWeek.length === 7) {
              weeks.push(currentWeek);
              currentWeek = [];
            }
          }
          if (currentWeek.length > 0) {
            while (currentWeek.length < 7) currentWeek.push(null);
            weeks.push(currentWeek);
          }
        }

        return (
          <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#682C7C] dark:text-teal-300" />
                  <h3 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                    Calendario de intensidad ({calDays.length} días)
                  </h3>
                </div>
                <p className="text-xs text-[#635C72] dark:text-slate-400">
                  Organizado por semanas reales (Lun a Dom) · clic en cualquier fecha para abrir el detalle de publicaciones del día
                </p>
                <ChartContextBadges
                  analytics={analytics}
                  extra={[`Métrica: ${activeMetric.label}`, calDays.length < analytics.dailySeries.length ? `Últimos ${calDays.length} días` : null]}
                />
              </div>

              <div className="flex items-center gap-2 text-[11px] font-semibold text-[#635C72] dark:text-slate-400">
                <span>Menor</span>
                <span className="h-3.5 w-3.5 rounded bg-[#F7F6FA] ring-1 ring-[#E5E0EB] dark:bg-slate-800" />
                <span className="h-3.5 w-3.5 rounded bg-[#682C7C]/25" />
                <span className="h-3.5 w-3.5 rounded bg-[#682C7C]/60" />
                <span className="h-3.5 w-3.5 rounded bg-[#682C7C]" />
                <span>Pico</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[460px]">
                <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                  {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  {weeks.map((wk, wIdx) => (
                    <div key={wIdx} className="grid grid-cols-7 gap-1.5">
                      {wk.map((d, dIdx) => {
                        if (!d) {
                          return <div key={`empty-${wIdx}-${dIdx}`} className="h-11 rounded-xl" />;
                        }
                        const val = d[metric] || 0;
                        const ratio = val > 0 ? Math.sqrt(val / maxCalVal) : 0;
                        const isTopPeak = top3Days[0]?.date === d.date && val > 0;
                        const dayNum = d.date.slice(8, 10);
                        const isFirstOfMonth = dayNum === '01' || (wIdx === 0 && dIdx === wk.findIndex(Boolean));
                        const shortLabel = isFirstOfMonth ? formatDateShort(d.date) : Number(dayNum);

                        return (
                          <button
                            key={d.date}
                            type="button"
                            onClick={() => onInspectDay(d.date)}
                            title={`${formatDateFull(d.date)}: ${formatExact(val)} ${activeMetric.unit} (${d.posts} pub.)`}
                            className={`flex h-11 flex-col items-center justify-between rounded-xl px-1.5 py-1 text-center transition hover:ring-2 hover:ring-[#008991] ${
                              isTopPeak ? 'ring-2 ring-[#F2BB39]' : 'ring-1 ring-[#E5E0EB]/70 dark:ring-slate-800'
                            }`}
                            style={{
                              backgroundColor:
                                val === 0
                                  ? dark
                                    ? 'rgba(30,41,59,0.5)'
                                    : '#F7F6FA'
                                  : `rgba(104, 44, 124, ${(0.14 + ratio * 0.86).toFixed(2)})`,
                              color:
                                val > 0 && ratio > 0.45
                                  ? '#ffffff'
                                  : dark
                                    ? '#e2e8f0'
                                    : '#292035',
                            }}
                          >
                            <span className="text-[10px] font-bold leading-none opacity-85">
                              {shortLabel}
                            </span>
                            <span className="text-[11px] font-extrabold leading-none tabular-nums">
                              {val > 0 ? formatCompact(val) : '—'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {top3Days.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-[#635C72] dark:text-slate-400">Días más fuertes:</span>
                {top3Days.map((td, idx) => (
                  <button
                    key={td.date}
                    type="button"
                    onClick={() => onInspectDay(td.date)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F7F6FA] px-2.5 py-1 font-semibold text-[#292035] ring-1 ring-[#E5E0EB] hover:border-[#682C7C] dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
                  >
                    <span className="text-[#682C7C] dark:text-[#F2BB39]">#{idx + 1}</span>
                    <span>{formatDateShort(td.date)}</span>
                    <span className="tabular-nums font-bold text-[#008991]">
                      ({formatExact(td[metric])} {activeMetric.unit})
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-3 rounded-xl bg-[#F7F6FA] px-3.5 py-2.5 text-xs text-[#292035] dark:bg-slate-800/60 dark:text-slate-200">
              <strong>Conclusión:</strong>{' '}
              {top3Days[0]
                ? `${activeDaysCount} de ${calDays.length} días registraron ${activeMetric.label.toLowerCase()}; el día más alto fue ${formatDateFull(top3Days[0].date)} con ${formatExact(top3Days[0][metric])} ${activeMetric.unit}.`
                : `No se registraron ${activeMetric.label.toLowerCase()} en los días mostrados.`}
            </div>
          </div>
        );
      })()}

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
