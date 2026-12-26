import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  ArrowUpRight,
  Eye,
  Flame,
  Heart,
  Info,
  MessageCircle,
  Minus,
  Send,
  Share2,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { computeAnalytics } from '../utils/analytics';
import {
  BRAND_META,
  formatCompact,
  formatDateFull,
  formatDateShort,
  formatExact,
  formatPct,
  formatSharePct,
  formatSignedPp,
  FORMAT_LABELS,
  PLATFORM_META,
} from '../utils/formatters';
import { SocialIcon, SocialSvgGlyph } from './SocialIcons';
import BrandBadge from './BrandBadge';
import ChartContextBadges from './ChartContextBadges';
import { ChartModeGlyph } from './ChartIcons';
import DailyHashtagPulseSiero from './DailyHashtagPulseSiero';

function KpiCard({ title, value, deltaText, deltaPositive, subtext, icon: Icon, accentColor, onClick }) {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#E5E0EB] bg-white p-5 transition dark:border-slate-800 dark:bg-slate-900/90 ${
        onClick ? 'cursor-pointer hover:border-[#682C7C]/50 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            {title}
          </p>
          <p className="mt-1.5 font-display text-[28px] font-extrabold leading-none tabular-nums text-[#292035] dark:text-white sm:text-[32px]">
            {value}
          </p>
        </div>
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${accentColor}16`, color: accentColor }}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="min-w-0 truncate text-[#635C72] dark:text-slate-400" title={subtext}>
          {subtext}
        </span>
        {deltaText && (
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              deltaPositive === true
                ? 'bg-teal-500/12 text-[#008991] dark:text-teal-300'
                : deltaPositive === false
                  ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                  : 'bg-slate-100 text-[#635C72] dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {deltaText}
          </span>
        )}
      </div>
    </div>
  );
}

export default function OverviewTab({
  snapshot,
  analytics,
  dark,
  periodDays = 30,
  setPeriodDays,
  selectedBrands,
  selectedPlatform = 'ALL',
  manualOverrides = {},
  previousBrandsSnapshot,
  onSelectBrand,
  onRestoreBrands,
  onNavigateTab,
  onInspectDay,
  onInspectProfile,
}) {
  const [pulseStyle, setPulseStyle] = useState('area'); // 'area' | 'bar' | 'line'
  const [donutGroupBy, setDonutGroupBy] = useState('profile'); // 'profile' | 'platform' (when 1 brand selected)
  const [donutTableMode, setDonutTableMode] = useState('horizons'); // 'horizons' | 'detail'
  const [contrastSortBy, setContrastSortBy] = useState('share'); // 'share' | 'pp'
  const [contrastLevel, setContrastLevel] = useState('auto'); // 'auto' | 'brand' | 'profile'
  const [shareScope, setShareScope] = useState('networks'); // 'brands' | 'networks'
  const [shareChartMode, setShareChartMode] = useState('pie'); // 'pie' | 'donut' | 'bars' | 'tiles'

  const {
    kpis,
    brandStats,
    allBrandStats,
    platformMix,
    channelRows,
    formatStats,
    narrativeStats,
    dailySeries,
    peakDay,
    filteredPosts,
    sampleMedian,
    hasComparableHistory,
    contentScope,
  } = analytics;

  const isSingleBrand = Array.isArray(selectedBrands) && selectedBrands.length === 1;
  const isMultiSubset = Array.isArray(selectedBrands) && selectedBrands.length > 1;
  const singleBrandName = isSingleBrand ? selectedBrands[0] : null;
  const singleBrandEcoInfo = singleBrandName
    ? allBrandStats.find((b) => b.name === singleBrandName)
    : null;

  // Check if selected brand has only 1 active platform (e.g. Fandoms = TikTok only)
  const distinctPlatformsForBrand = useMemo(() => {
    const s = new Set(channelRows.map((c) => c.platform));
    return s.size;
  }, [channelRows]);

  const effectiveDonutMode = !isSingleBrand
    ? 'brands'
    : donutGroupBy === 'platform' && distinctPlatformsForBrand > 1
      ? 'platform'
      : 'profile';

  const donutRows = useMemo(() => {
    if (effectiveDonutMode === 'brands') {
      return brandStats.map((b) => ({
        key: b.name,
        name: b.short,
        fullName: b.name,
        posts: b.posts,
        engagement: b.engagement,
        selectionPct: b.selectionSharePct,
        ecosystemPct: b.ecosystemSharePct,
        color: b.color,
        avatarUrl: b.avatarUrl,
        kind: 'brand',
      }));
    }

    if (effectiveDonutMode === 'platform') {
      const pMap = new Map();
      for (const ch of channelRows) {
        if (!pMap.has(ch.platform)) {
          pMap.set(ch.platform, {
            key: ch.platform,
            platform: ch.platform,
            name: PLATFORM_META[ch.platform]?.label || ch.platform,
            color: PLATFORM_META[ch.platform]?.color || '#682C7C',
            posts: 0,
            engagement: 0,
          });
        }
        const entry = pMap.get(ch.platform);
        entry.posts += ch.window.posts;
        entry.engagement += ch.window.engagement;
      }
      return Array.from(pMap.values())
        .map((p) => ({
          ...p,
          selectionPct: kpis.totalEngagement > 0 ? (p.engagement / kpis.totalEngagement) * 100 : null,
          ecosystemPct:
            kpis.ecosystemEngagement > 0 ? (p.engagement / kpis.ecosystemEngagement) * 100 : null,
          kind: 'platform',
        }))
        .sort((a, b) => b.engagement - a.engagement);
    }

    // Profile breakdown inside selected brand
    return [...channelRows]
      .sort((a, b) => b.window.engagement - a.window.engagement)
      .map((ch, idx) => {
        const platColors = ['#682C7C', '#008991', '#D94662', '#E59D18', '#2563EB'];
        return {
          key: ch.key,
          name: ch.name,
          platform: ch.platform,
          posts: ch.window.posts,
          engagement: ch.window.engagement,
          selectionPct: ch.window.selectionSharePct,
          ecosystemPct: ch.window.ecosystemSharePct,
          color: PLATFORM_META[ch.platform]?.color || platColors[idx % platColors.length],
          rawChannel: ch,
          kind: 'profile',
        };
      });
  }, [effectiveDonutMode, brandStats, channelRows, kpis]);

  const activeDonutSlices = donutRows.filter((d) => d.engagement > 0);

  // Multi-horizon share matrix (30d / 90d / 180d / 1 año) for exact decay vs growth diagnosis
  const HORIZON_COLS = [
    { days: 30, label: '30d' },
    { days: 90, label: '90d' },
    { days: 180, label: '180d' },
    { days: 360, label: '1 año' },
  ];

  const multiHorizonShares = useMemo(() => {
    if (!snapshot) return null;
    const byKey = new Map();

    for (const h of HORIZON_COLS) {
      const a = computeAnalytics(snapshot, {
        periodDays: h.days,
        selectedBrands,
        selectedPlatform,
        contentScope,
        manualOverrides,
      });
      if (!a) continue;

      if (effectiveDonutMode === 'brands') {
        for (const b of a.brandStats || []) {
          if (!byKey.has(b.name)) byKey.set(b.name, {});
          byKey.get(b.name)[h.days] = {
            pct: b.selectionSharePct,
            eng: b.engagement,
            posts: b.posts,
          };
        }
      } else if (effectiveDonutMode === 'platform') {
        const pMap = new Map();
        for (const ch of a.channelRows || []) {
          if (!pMap.has(ch.platform)) pMap.set(ch.platform, { eng: 0, posts: 0 });
          const e = pMap.get(ch.platform);
          e.eng += ch.window.engagement || 0;
          e.posts += ch.window.posts || 0;
        }
        const tot = a.kpis?.totalEngagement || 0;
        for (const [plat, val] of pMap.entries()) {
          if (!byKey.has(plat)) byKey.set(plat, {});
          byKey.get(plat)[h.days] = {
            pct: tot > 0 ? (val.eng / tot) * 100 : 0,
            eng: val.eng,
            posts: val.posts,
          };
        }
      } else {
        for (const ch of a.channelRows || []) {
          if (!byKey.has(ch.key)) byKey.set(ch.key, {});
          byKey.get(ch.key)[h.days] = {
            pct: ch.window.selectionSharePct,
            eng: ch.window.engagement || 0,
            posts: ch.window.posts || 0,
          };
        }
      }
    }

    // Build trajectory summary (30d share vs 1-year share)
    const deltas = donutRows
      .map((row) => {
        const rec = byKey.get(row.key) || {};
        const p30 = rec[30]?.pct ?? null;
        const p360 = rec[360]?.pct ?? null;
        const diffPp = p30 !== null && p360 !== null ? p30 - p360 : null;
        return { key: row.key, name: row.name, diffPp, p30, p360 };
      })
      .filter((d) => d.diffPp !== null);

    const topRiser = [...deltas].filter((d) => d.diffPp >= 0.8).sort((a, b) => b.diffPp - a.diffPp)[0] || null;
    const topDropper = [...deltas].filter((d) => d.diffPp <= -0.8).sort((a, b) => a.diffPp - b.diffPp)[0] || null;

    return { byKey, topRiser, topDropper };
  }, [snapshot, selectedBrands, selectedPlatform, contentScope, manualOverrides, effectiveDonutMode, donutRows]);

  // Contrast Double Bars: Publications% vs Interactions% + pp spread
  const showProfilesInContrast =
    contrastLevel === 'profile' || (contrastLevel === 'auto' && isSingleBrand);

  const contrastData = useMemo(() => {
    const raw = showProfilesInContrast
      ? channelRows.map((c) => ({
          key: c.key,
          label: `${c.name} (${PLATFORM_META[c.platform]?.short || c.platform})`,
          platform: c.platform,
          posts: c.window.posts,
          engagement: c.window.engagement,
          postsPct: kpis.totalPosts > 0 ? (c.window.posts / kpis.totalPosts) * 100 : null,
          engPct: kpis.totalEngagement > 0 ? (c.window.engagement / kpis.totalEngagement) * 100 : null,
          rawChannel: c,
        }))
      : brandStats.map((b) => ({
          key: b.name,
          label: b.short,
          brandName: b.name,
          posts: b.posts,
          engagement: b.engagement,
          postsPct: b.postsSharePct,
          engPct: b.selectionSharePct,
        }));

    const rows = raw.map((r) => ({
      ...r,
      pp: r.engPct !== null && r.postsPct !== null ? r.engPct - r.postsPct : null,
    }));

    if (contrastSortBy === 'pp') {
      rows.sort((a, b) => Math.abs(b.pp ?? -1) - Math.abs(a.pp ?? -1));
    } else {
      rows.sort((a, b) => b.engagement - a.engagement);
    }

    const siero = brandStats.find((b) => b.name === 'Oficiales Sebastian Siero');
    const muni = brandStats.find((b) => b.name === 'Municipalidad Santa Catarina');
    const combinedPostsPct =
      siero && muni && kpis.totalPosts > 0
        ? ((siero.posts + muni.posts) / kpis.totalPosts) * 100
        : null;
    const combinedEngPct =
      siero && muni && kpis.totalEngagement > 0
        ? ((siero.engagement + muni.engagement) / kpis.totalEngagement) * 100
        : null;

    return { rows: rows.slice(0, 9), combinedPostsPct, combinedEngPct };
  }, [showProfilesInContrast, channelRows, brandStats, kpis, contrastSortBy]);

  const top4Posts = filteredPosts.slice(0, 4);
  const topFormats = (formatStats || []).slice(0, 6);
  const topChannels = useMemo(
    () =>
      [...channelRows]
        .filter((c) => c.window.engagement > 0)
        .sort((a, b) => b.window.engagement - a.window.engagement)
        .slice(0, 7),
    [channelRows]
  );
  const maxFormatAvg = Math.max(
    ...topFormats.map((f) => f.avg_engagement || 0),
    kpis.avgEngagementPerPost || 1,
    1
  );
  const maxChanEng = Math.max(...topChannels.map((c) => c.window.engagement || 0), 1);
  const maxChanAvg = Math.max(...topChannels.map((c) => c.window.avgEngPerPost || 0), 1);
  const topGrowthChannel = useMemo(
    () =>
      [...channelRows]
        .filter((c) => c.window.followersGrowthPct !== null && c.window.followersChange > 0)
        .sort((a, b) => (b.window.followersGrowthPct || 0) - (a.window.followersGrowthPct || 0))[0] || null,
    [channelRows]
  );
  const inactiveChannelCount = useMemo(
    () => channelRows.filter((c) => c.window.posts === 0).length,
    [channelRows]
  );
  const axisColor = dark ? '#94a3b8' : '#635C72';
  const gridColor = dark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(229, 224, 235, 0.7)';

  const renderPulseTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return (
      <div className="rounded-xl border border-[#E5E0EB] bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <p className="font-bold text-[#292035] dark:text-white">{formatDateFull(label)}</p>
        <div className="mt-1.5 space-y-1">
          <div className="flex justify-between gap-4">
            <span className="text-[#635C72] dark:text-slate-400">Interacciones</span>
            <span className="font-bold tabular-nums text-[#682C7C] dark:text-[#008991]">
              {formatExact(row.engagement)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#635C72] dark:text-slate-400">Publicaciones</span>
            <span className="font-semibold tabular-nums text-[#292035] dark:text-white">
              {formatExact(row.posts)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Scope or Empty Coverage Banner */}
      {contentScope === 'pertinent' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#008991]/35 bg-teal-50/70 px-4 py-3 text-xs text-[#292035] dark:border-teal-800 dark:bg-teal-950/30 dark:text-teal-100">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-[#008991]" />
            <span>
              <strong>Alcance: Contenido sobre Siero o Santa Catarina Pinula.</strong> Calculado sobre la{' '}
              <strong>Muestra de destacadas</strong> con etiqueta pertinente (los posts clasificados como «Ambos» se suman una sola vez).
            </span>
          </div>
        </div>
      )}

      {kpis.totalPosts === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-100">
          <div className="flex items-center gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {channelRows.some((c) => c.window.hasCoverage)
                ? `Sin publicaciones registradas en el periodo para los ${channelRows.length} canales seleccionados (${formatExact(kpis.totalFollowers)} seguidores sumados con cobertura activa).`
                : 'Sin datos disponibles para esta selección.'}
            </span>
          </div>
          <button
            onClick={() => onNavigateTab('channels')}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 font-bold text-white hover:bg-amber-700"
          >
            Ver perfiles <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Multi-brand Dual Denominator Context Banner */}
      {isMultiSubset && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E0EB] bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[#635C72] dark:text-slate-300">
            Selección actual (<strong>{selectedBrands.length} marcas</strong>): aporta{' '}
            <strong className="tabular-nums text-[#682C7C] dark:text-purple-300">
              {formatSharePct(kpis.selectionShareOfEcosystemPct)} del ecosistema
            </strong>{' '}
            ({formatExact(kpis.totalEngagement)} de {formatExact(kpis.ecosystemEngagement)} interacciones totales).
          </span>
          <button
            onClick={() => onSelectBrand(null)}
            className="font-bold text-[#008991] hover:underline"
          >
            Ver ecosistema completo
          </button>
        </div>
      )}

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Interacciones"
          value={formatExact(kpis.totalEngagement)}
          subtext={
            hasComparableHistory && kpis.deltaEngagement !== null
              ? `${kpis.deltaEngagement >= 0 ? '+' : '−'}${formatExact(Math.abs(kpis.deltaEngagement))} vs. periodo previo`
              : 'Sin histórico comparable'
          }
          deltaText={
            hasComparableHistory && kpis.deltaEngagementPct !== null
              ? formatPct(kpis.deltaEngagementPct, true)
              : null
          }
          deltaPositive={
            kpis.deltaEngagementPct === null ? null : kpis.deltaEngagementPct >= 0
          }
          icon={Heart}
          accentColor="#682C7C"
          onClick={() => onNavigateTab('trends')}
        />

        <KpiCard
          title="Publicaciones"
          value={formatExact(kpis.totalPosts)}
          subtext={`${kpis.activeChannelCount} de ${kpis.totalChannelCount} perfiles activos`}
          deltaText={
            hasComparableHistory && kpis.deltaPostsPct !== null
              ? formatPct(kpis.deltaPostsPct, true)
              : null
          }
          deltaPositive={kpis.deltaPostsPct === null ? null : kpis.deltaPostsPct >= 0}
          icon={Send}
          accentColor="#008991"
          onClick={() => onNavigateTab('posts')}
        />

        <KpiCard
          title="Interacciones / pub."
          value={
            kpis.avgEngagementPerPost !== null
              ? formatExact(Math.round(kpis.avgEngagementPerPost))
              : '—'
          }
          subtext={
            sampleMedian !== null
              ? `Mediana muestra: ${formatExact(Math.round(sampleMedian))} inter.`
              : 'Sin publicaciones para promediar'
          }
          deltaText={
            hasComparableHistory && kpis.deltaAvgEngPerPostPct !== null
              ? formatPct(kpis.deltaAvgEngPerPostPct, true)
              : null
          }
          deltaPositive={
            kpis.deltaAvgEngPerPostPct === null ? null : kpis.deltaAvgEngPerPostPct >= 0
          }
          icon={Flame}
          accentColor="#E59D18"
          onClick={() => onNavigateTab('formats')}
        />

        <KpiCard
          title="Seguidores sumados"
          value={formatCompact(kpis.totalFollowers)}
          subtext={`Neto: ${kpis.totalFollowersChange >= 0 ? '+' : '−'}${formatExact(Math.abs(kpis.totalFollowersChange))} (${kpis.followersCoverageCount}/${kpis.totalChannelCount})`}
          deltaText={
            kpis.totalFollowersGrowthPct !== null
              ? formatPct(kpis.totalFollowersGrowthPct, true)
              : null
          }
          deltaPositive={
            kpis.totalFollowersGrowthPct === null ? null : kpis.totalFollowersGrowthPct >= 0
          }
          icon={Users}
          accentColor="#2563EB"
          onClick={() => onNavigateTab('channels')}
        />
      </div>

      {/* Main Row: Interactive Donut + Daily Pulse */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Donut: ¿Quién genera la respuesta? */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {isSingleBrand && (
                  <button
                    onClick={() => (onRestoreBrands ? onRestoreBrands() : onSelectBrand(null))}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F7F6FA] px-2 py-1 text-xs font-bold text-[#682C7C] ring-1 ring-[#E5E0EB] hover:bg-purple-50 dark:bg-slate-800 dark:text-purple-300 dark:ring-slate-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Volver
                  </button>
                )}
                <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                  {isSingleBrand
                    ? `${BRAND_META[singleBrandName]?.short || singleBrandName} · Desglose`
                    : '¿Quién genera las interacciones?'}
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#635C72] dark:text-slate-400">
                {isSingleBrand && singleBrandEcoInfo
                  ? `Aporte al ecosistema: ${formatSharePct(singleBrandEcoInfo.ecosystemSharePct)} · desglose interno sobre la marca`
                  : 'Cuota exacta sobre el total de las marcas activas · clic en sector o fila para detallar'}
              </p>
              <ChartContextBadges
                analytics={analytics}
                extra={[effectiveDonutMode === 'platform' ? 'Agrupado por red' : effectiveDonutMode === 'profile' ? 'Por perfil' : 'Por marca']}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {snapshot && (
                <div className="flex items-center rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 text-[11px] font-bold dark:border-slate-800 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setDonutTableMode('horizons')}
                    className={`rounded-md px-2 py-1 transition ${
                      donutTableMode === 'horizons'
                        ? 'bg-[#682C7C] text-white shadow-xs'
                        : 'text-[#635C72] dark:text-slate-400'
                    }`}
                  >
                    30/90/180/1a
                  </button>
                  <button
                    type="button"
                    onClick={() => setDonutTableMode('detail')}
                    className={`rounded-md px-2 py-1 transition ${
                      donutTableMode === 'detail'
                        ? 'bg-[#008991] text-white shadow-xs'
                        : 'text-[#635C72] dark:text-slate-400'
                    }`}
                  >
                    Detalle
                  </button>
                </div>
              )}

              {isSingleBrand && (
                <div className="flex items-center rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-800">
                  <button
                    onClick={() => setDonutGroupBy('profile')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      effectiveDonutMode === 'profile'
                        ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-[#635C72] dark:text-slate-400'
                    }`}
                  >
                    Perfiles
                  </button>
                  <button
                    onClick={() => distinctPlatformsForBrand > 1 && setDonutGroupBy('platform')}
                    disabled={distinctPlatformsForBrand <= 1}
                    title={
                      distinctPlatformsForBrand <= 1
                        ? 'Todos los perfiles pertenecen a una única red social'
                        : 'Agrupar por red social'
                    }
                    className={`rounded-md px-2.5 py-1 transition ${
                      effectiveDonutMode === 'platform'
                        ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                        : distinctPlatformsForBrand <= 1
                          ? 'cursor-not-allowed opacity-40'
                          : 'text-[#635C72] dark:text-slate-400'
                    }`}
                  >
                    Por red
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            {/* Donut Chart */}
            <div className="flex flex-col items-center sm:col-span-4">
              <div className="relative h-[184px] w-[184px]">
                {activeDonutSlices.length === 0 ? (
                  <div className="flex h-full w-full items-center justify-center rounded-full border-4 border-dashed border-[#E5E0EB] p-4 text-center text-xs text-[#635C72] dark:border-slate-800 dark:text-slate-400">
                    Sin publicaciones registradas
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={activeDonutSlices}
                          dataKey="engagement"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={82}
                          paddingAngle={1.2}
                          isAnimationActive={false}
                          stroke={dark ? '#0f172a' : '#ffffff'}
                          strokeWidth={1.5}
                          className="cursor-pointer"
                          onClick={(entry) => {
                            if (entry?.kind === 'brand') onSelectBrand([entry.fullName]);
                            else if (entry?.kind === 'profile' && onInspectProfile) {
                              onInspectProfile(entry.rawChannel);
                            }
                          }}
                        >
                          {activeDonutSlices.map((s) => (
                            <Cell key={s.key} fill={s.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val, name, props) => [
                            `${formatExact(val)} inter. (${formatSharePct(props.payload.selectionPct)})`,
                            name,
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="font-display text-lg font-extrabold tabular-nums text-[#292035] dark:text-white">
                        {formatExact(kpis.totalEngagement)}
                      </span>
                      <span className="text-[11px] text-[#635C72] dark:text-slate-400">
                        interacciones
                      </span>
                    </div>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs font-semibold tabular-nums text-[#635C72] dark:text-slate-400">
                {formatExact(kpis.totalPosts)} publicaciones
              </p>
            </div>

            {/* Ordered Table: Multi-Horizon 30/90/180/1a Matrix OR Active Detail */}
            <div className="sm:col-span-8">
              {donutTableMode === 'horizons' && multiHorizonShares ? (
                <>
                  <div
                    className="grid items-center gap-1 border-b border-[#E5E0EB] px-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#635C72] dark:border-slate-800 dark:text-slate-400"
                    style={{ gridTemplateColumns: 'minmax(0, 3.6fr) repeat(4, minmax(0, 1.35fr)) minmax(0, 1.6fr)' }}
                  >
                    <span>
                      {effectiveDonutMode === 'brands' ? 'Marca' : effectiveDonutMode === 'platform' ? 'Red' : 'Perfil'}
                    </span>
                    {HORIZON_COLS.map((h) => {
                      const isCurrent = Number(periodDays) === h.days;
                      return (
                        <button
                          key={h.days}
                          type="button"
                          onClick={() => setPeriodDays && setPeriodDays(h.days)}
                          title={`Cambiar tablero a ${h.label}`}
                          className={`rounded px-1 py-0.5 text-right transition ${
                            isCurrent
                              ? 'bg-[#682C7C]/12 font-extrabold text-[#682C7C] dark:bg-purple-500/20 dark:text-teal-300'
                              : 'hover:text-[#682C7C] dark:hover:text-white'
                          }`}
                        >
                          {h.label}
                        </button>
                      );
                    })}
                    <span className="text-right" title="Diferencia de cuota: 30d frente a 1 año (en puntos porcentuales)">
                      Tend.
                    </span>
                  </div>
                  <div className="mt-1 max-h-[250px] space-y-1 overflow-y-auto pr-1">
                    {donutRows.map((row) => {
                      const rec = multiHorizonShares.byKey.get(row.key) || {};
                      const p30 = rec[30]?.pct ?? null;
                      const p360 = rec[360]?.pct ?? null;
                      const diffPp = p30 !== null && p360 !== null ? p30 - p360 : null;
                      const isRising = diffPp !== null && diffPp >= 0.8;
                      const isFalling = diffPp !== null && diffPp <= -0.8;
                      return (
                        <button
                          key={row.key}
                          type="button"
                          onClick={() => {
                            if (row.kind === 'brand') onSelectBrand([row.fullName]);
                            else if (row.kind === 'profile' && onInspectProfile) {
                              onInspectProfile(row.rawChannel);
                            }
                          }}
                          className="grid w-full items-center gap-1 rounded-lg px-1 py-1.5 text-left text-[11.5px] transition hover:bg-[#F7F6FA] focus:outline-none focus:ring-2 focus:ring-[#682C7C]/40 dark:hover:bg-slate-800/70"
                          style={{ gridTemplateColumns: 'minmax(0, 3.6fr) repeat(4, minmax(0, 1.35fr)) minmax(0, 1.6fr)' }}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: row.engagement > 0 ? row.color : '#cbd5e1' }}
                            />
                            {row.platform && <SocialIcon platform={row.platform} brandColor className="h-3.5 w-3.5 shrink-0" />}
                            {row.kind === 'brand' && (
                              <BrandBadge brand={row.fullName} avatarUrl={row.avatarUrl} size="xs" />
                            )}
                            <span className="truncate font-semibold text-[#292035] dark:text-slate-200">
                              {row.name}
                            </span>
                          </span>

                          {HORIZON_COLS.map((h) => {
                            const cell = rec[h.days];
                            const isCurrent = Number(periodDays) === h.days;
                            const pctVal = cell?.pct;
                            return (
                              <span
                                key={h.days}
                                title={
                                  cell
                                    ? `${row.name} (${h.label}): ${formatSharePct(cell.pct)} · ${formatExact(cell.eng)} inter. · ${formatExact(cell.posts)} pub.`
                                    : `${row.name} (${h.label}): sin dato`
                                }
                                className={`rounded px-1 py-0.5 text-right tabular-nums ${
                                  isCurrent
                                    ? 'bg-[#682C7C]/10 font-extrabold text-[#682C7C] dark:bg-purple-500/20 dark:text-teal-300'
                                    : 'font-semibold text-[#4A4358] dark:text-slate-300'
                                }`}
                              >
                                {pctVal !== null && pctVal !== undefined
                                  ? `${pctVal >= 10 ? pctVal.toFixed(1).replace('.', ',') : pctVal.toFixed(1).replace('.', ',')}%`
                                  : '—'}
                              </span>
                            );
                          })}

                          <span className="flex justify-end">
                            {isRising ? (
                              <span
                                title={`30d (${formatSharePct(p30)}) vs. 1 año (${formatSharePct(p360)})`}
                                className="inline-flex items-center gap-0.5 rounded-full bg-teal-500/12 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-[#00737A] dark:text-teal-300"
                              >
                                <TrendingUp className="h-2.5 w-2.5" />
                                +{diffPp.toFixed(1).replace('.', ',')}
                              </span>
                            ) : isFalling ? (
                              <span
                                title={`30d (${formatSharePct(p30)}) vs. 1 año (${formatSharePct(p360)})`}
                                className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-rose-600 dark:text-rose-400"
                              >
                                <TrendingDown className="h-2.5 w-2.5" />
                                −{Math.abs(diffPp).toFixed(1).replace('.', ',')}
                              </span>
                            ) : (
                              <span
                                title={
                                  diffPp !== null
                                    ? `Estable: 30d (${formatSharePct(p30)}) vs. 1 año (${formatSharePct(p360)})`
                                    : 'Estable'
                                }
                                className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                              >
                                <Minus className="h-2.5 w-2.5" />
                                Igual
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-12 border-b border-[#E5E0EB] pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#635C72] dark:border-slate-800 dark:text-slate-400">
                    <span className="col-span-6">
                      {effectiveDonutMode === 'brands' ? 'Marca' : effectiveDonutMode === 'platform' ? 'Red' : 'Perfil'}
                    </span>
                    <span className="col-span-2 text-right">Pub.</span>
                    <span className="col-span-2 text-right">Inter.</span>
                    <span className="col-span-2 text-right">
                      {isMultiSubset ? 'Sel.' : 'Cuota'}
                    </span>
                  </div>
                  <div className="mt-1 max-h-[250px] space-y-1 overflow-y-auto pr-1">
                    {donutRows.map((row) => (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => {
                          if (row.kind === 'brand') onSelectBrand([row.fullName]);
                          else if (row.kind === 'profile' && onInspectProfile) {
                            onInspectProfile(row.rawChannel);
                          }
                        }}
                        className="grid w-full grid-cols-12 items-center gap-1 rounded-lg px-1 py-1 text-left text-xs transition hover:bg-[#F7F6FA] focus:outline-none focus:ring-2 focus:ring-[#682C7C]/40 dark:hover:bg-slate-800/70"
                        title={
                          isMultiSubset
                            ? `${row.name}: ${formatSharePct(row.selectionPct)} de selección · ${formatSharePct(row.ecosystemPct)} del ecosistema`
                            : row.name
                        }
                      >
                        <span className="col-span-6 flex min-w-0 items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: row.engagement > 0 ? row.color : '#cbd5e1' }}
                          />
                          {row.platform && <SocialIcon platform={row.platform} brandColor className="h-3.5 w-3.5 shrink-0" />}
                          {row.kind === 'brand' && (
                            <BrandBadge brand={row.fullName} avatarUrl={row.avatarUrl} size="xs" />
                          )}
                          <span className="break-words font-semibold leading-tight text-[#292035] dark:text-slate-200">
                            {row.name}
                          </span>
                        </span>
                        <span className="col-span-2 text-right tabular-nums text-[#635C72] dark:text-slate-400">
                          {formatExact(row.posts)}
                        </span>
                        <span className="col-span-2 text-right tabular-nums text-[#292035] dark:text-slate-200">
                          {formatExact(row.engagement)}
                        </span>
                        <span className="col-span-2 text-right font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                          {formatSharePct(row.selectionPct)}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Trajectory Insight Strip (30d vs 1-year share evolution) */}
          {donutTableMode === 'horizons' && multiHorizonShares && (multiHorizonShares.topRiser || multiHorizonShares.topDropper) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E0EB]/80 bg-[#FAF9FC] px-3 py-2 text-[11px] text-[#4A4358] dark:border-slate-800 dark:bg-slate-800/45 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#008991]" />
                <span>
                  <strong className="text-[#682C7C] dark:text-purple-200">Tendencia 30d vs. 1 año:</strong>{' '}
                  {multiHorizonShares.topRiser && (
                    <>
                      <strong className="text-[#00737A] dark:text-teal-300">
                        {multiHorizonShares.topRiser.name} (+{multiHorizonShares.topRiser.diffPp.toFixed(1).replace('.', ',')} pp)
                      </strong>{' '}
                      gana peso
                    </>
                  )}
                  {multiHorizonShares.topRiser && multiHorizonShares.topDropper ? ' · ' : ''}
                  {multiHorizonShares.topDropper && (
                    <>
                      <strong className="text-rose-600 dark:text-rose-400">
                        {multiHorizonShares.topDropper.name} (−{Math.abs(multiHorizonShares.topDropper.diffPp).toFixed(1).replace('.', ',')} pp)
                      </strong>{' '}
                      cede cuota
                    </>
                  )}
                </span>
              </span>
              <span className="text-[10px] text-slate-400">
                clic en 30d / 90d / 180d / 1 año para cambiar corte
              </span>
            </div>
          )}
        </div>

        {/* Pulso Diario */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                Pulso diario de interacciones
              </h2>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                {peakDay
                  ? `Día pico: ${formatDateShort(peakDay.date)} (${formatExact(peakDay.engagement)} inter.) · clic en cualquier día`
                  : 'Sin días con actividad registrada en el periodo'}
              </p>
              <ChartContextBadges analytics={analytics} extra={[`Vista: ${pulseStyle === 'bar' ? 'Barras' : pulseStyle === 'line' ? 'Línea' : 'Área'}`]} />
            </div>

            <div className="flex items-center gap-1.5">
              {peakDay && (
                <button
                  onClick={() => onInspectDay(peakDay.date)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F2BB39]/20 px-2.5 py-1 text-xs font-bold text-[#292035] hover:bg-[#F2BB39]/35 dark:text-amber-300"
                >
                  <Flame className="h-3.5 w-3.5 text-[#682C7C] dark:text-amber-400" />
                  Pico: {formatDateShort(peakDay.date)}
                </button>
              )}
              <div className="flex items-center gap-0.5 rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 dark:border-slate-800 dark:bg-slate-800">
                {[
                  { id: 'area', label: 'Área' },
                  { id: 'bar', label: 'Barras' },
                  { id: 'line', label: 'Línea' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    aria-label={opt.label}
                    onClick={() => setPulseStyle(opt.id)}
                    className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
                      pulseStyle === opt.id
                        ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-teal-300'
                        : 'text-[#635C72] hover:text-[#292035] dark:text-slate-400'
                    }`}
                  >
                    <ChartModeGlyph type={opt.id} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {pulseStyle === 'bar' ? (
                <BarChart
                  data={dailySeries}
                  margin={{ top: 10, right: 12, left: -10, bottom: 12 }}
                  onClick={(s) => s?.activeLabel && onInspectDay(s.activeLabel)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDateShort}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={renderPulseTooltip} />
                  <Bar
                    dataKey="engagement"
                    fill="#682C7C"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                    className="cursor-pointer"
                  />
                </BarChart>
              ) : pulseStyle === 'line' ? (
                <LineChart
                  data={dailySeries}
                  margin={{ top: 10, right: 12, left: -10, bottom: 12 }}
                  onClick={(s) => s?.activeLabel && onInspectDay(s.activeLabel)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDateShort}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={renderPulseTooltip} />
                  <Line
                    type="monotone"
                    dataKey="engagement"
                    stroke="#682C7C"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                    activeDot={{ r: 5, fill: '#008991', cursor: 'pointer' }}
                  />
                </LineChart>
              ) : (
                <AreaChart
                  data={dailySeries}
                  margin={{ top: 10, right: 12, left: -10, bottom: 12 }}
                  onClick={(s) => s?.activeLabel && onInspectDay(s.activeLabel)}
                >
                  <defs>
                    <linearGradient id="brumPulse" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#682C7C" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#682C7C" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDateShort}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={renderPulseTooltip} />
                  <Area
                    type="monotone"
                    dataKey="engagement"
                    stroke="#682C7C"
                    strokeWidth={2.5}
                    fill="url(#brumPulse)"
                    isAnimationActive={false}
                    activeDot={{ r: 5, fill: '#008991', cursor: 'pointer' }}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Next Row: Restored Cuota de Interacciones (Torta Redes con íconos) + Double Bars */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Restored Network/Brand Pie with embedded social glyphs */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                  Cuota de interacciones
                </h2>
                <p className="text-xs text-[#635C72] dark:text-slate-400">
                  {shareScope === 'networks' ? 'Participación por red social' : 'Participación por marca'}
                </p>
                <ChartContextBadges
                  analytics={analytics}
                  extra={[shareScope === 'networks' ? 'Por red' : 'Por marca']}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setShareScope('brands')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      shareScope === 'brands'
                        ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-[#635C72] dark:text-slate-400'
                    }`}
                  >
                    Marcas
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareScope('networks')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      shareScope === 'networks'
                        ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-[#635C72] dark:text-slate-400'
                    }`}
                  >
                    Redes
                  </button>
                </div>

                <div className="flex items-center rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 dark:border-slate-800 dark:bg-slate-800">
                  {[
                    { id: 'pie', label: 'Torta' },
                    { id: 'donut', label: 'Dona' },
                    { id: 'bars', label: 'Barras' },
                    { id: 'tiles', label: 'Cajas' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShareChartMode(opt.id)}
                      title={opt.label}
                      className={`rounded-lg p-1.5 transition ${
                        shareChartMode === opt.id
                          ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-[#635C72] hover:text-[#292035] dark:text-slate-400'
                      }`}
                    >
                      <ChartModeGlyph type={opt.id} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {(() => {
              const items =
                shareScope === 'networks'
                  ? (platformMix || []).map((p) => {
                      const meta = PLATFORM_META[p.platform] || {};
                      const pct =
                        kpis.totalEngagement > 0 ? (p.engagement / kpis.totalEngagement) * 100 : 0;
                      const glyphColor =
                        p.platform === 'facebook'
                          ? '#1877F2'
                          : p.platform === 'instagram'
                            ? '#E1306C'
                            : p.platform === 'tiktok'
                              ? '#0D9488'
                              : '#475569';
                      return {
                        key: p.platform,
                        platform: p.platform,
                        label: meta.label || p.platform,
                        engagement: p.engagement,
                        posts: p.posts,
                        pct,
                        color: meta.color || glyphColor,
                        glyphColor,
                      };
                    })
                  : brandStats.map((b) => ({
                      key: b.name,
                      brandName: b.name,
                      label: b.short,
                      engagement: b.engagement,
                      posts: b.posts,
                      pct: b.selectionSharePct ?? 0,
                      color: b.color,
                      glyphColor: b.color,
                    }));

              const activeItems = items.filter((i) => i.engagement > 0);
              if (activeItems.length === 0) {
                return (
                  <p className="py-16 text-center text-xs text-[#635C72] dark:text-slate-400">
                    Sin interacciones registradas para esta selección.
                  </p>
                );
              }

              if (shareChartMode === 'bars') {
                return (
                  <div className="space-y-3 py-2">
                    {items.map((it) => (
                      <div key={it.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 font-semibold text-[#292035] dark:text-slate-200">
                            {it.platform ? (
                              <SocialIcon platform={it.platform} className="h-4 w-4" />
                            ) : (
                              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: it.color }} />
                            )}
                            {it.label}
                          </span>
                          <span className="tabular-nums font-bold text-[#292035] dark:text-white">
                            {formatExact(it.engagement)} ({it.pct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F7F6FA] dark:bg-slate-800">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.max(it.pct, it.engagement > 0 ? 2 : 0)}%`, backgroundColor: it.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              }

              if (shareChartMode === 'tiles') {
                return (
                  <div className="grid grid-cols-2 gap-2.5 py-2 sm:grid-cols-3">
                    {items.map((it) => (
                      <div
                        key={it.key}
                        className="rounded-xl border border-[#E5E0EB] p-3 dark:border-slate-800"
                        style={{ backgroundColor: `${it.color}12` }}
                      >
                        <div className="flex items-center justify-between">
                          {it.platform ? (
                            <SocialIcon platform={it.platform} className="h-4 w-4" />
                          ) : (
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: it.color }} />
                          )}
                          <span className="text-xs font-extrabold tabular-nums" style={{ color: it.glyphColor }}>
                            {it.pct.toFixed(1)}%
                          </span>
                        </div>
                        <p className="mt-2 truncate text-xs font-bold text-[#292035] dark:text-white">{it.label}</p>
                        <p className="text-[11px] tabular-nums text-[#635C72] dark:text-slate-400">
                          {formatExact(it.engagement)} inter.
                        </p>
                      </div>
                    ))}
                  </div>
                );
              }

              const isPie = shareChartMode === 'pie';
              return (
                <div>
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={activeItems}
                          dataKey="engagement"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={isPie ? 0 : 54}
                          outerRadius={98}
                          paddingAngle={isPie ? 1.5 : 2}
                          isAnimationActive={false}
                          labelLine={false}
                          label={({ cx, cy, midAngle, innerRadius, outerRadius, percent, payload }) => {
                            if (percent < 0.04) return null;
                            const rad = Math.PI / 180;
                            const r = (innerRadius + outerRadius) * (isPie ? 0.56 : 0.5);
                            const x = cx + r * Math.cos(-midAngle * rad);
                            const y = cy + r * Math.sin(-midAngle * rad);
                            if (shareScope === 'networks' && isPie) {
                              const gColor = payload.glyphColor || payload.color;
                              return (
                                <g style={{ pointerEvents: 'none' }}>
                                  <SocialSvgGlyph
                                    platform={payload.platform}
                                    x={x}
                                    y={y - 10}
                                    size={18}
                                    color={gColor}
                                  />
                                  <text
                                    x={x}
                                    y={y + 12}
                                    fill={dark ? '#f8fafc' : '#1e293b'}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fontSize={12}
                                    fontWeight={700}
                                  >
                                    {`${Math.round(percent * 100)}%`}
                                  </text>
                                </g>
                              );
                            }
                            return (
                              <text
                                x={x}
                                y={y}
                                fill={shareScope === 'networks' && isPie ? (dark ? '#f8fafc' : '#1e293b') : '#ffffff'}
                                textAnchor="middle"
                                dominantBaseline="central"
                                fontSize={11}
                                fontWeight={700}
                                style={{ pointerEvents: 'none' }}
                              >
                                {`${Math.round(percent * 100)}%`}
                              </text>
                            );
                          }}
                          onClick={(entry) => {
                            if (entry?.brandName) onSelectBrand([entry.brandName]);
                          }}
                          className={shareScope === 'brands' ? 'cursor-pointer' : ''}
                        >
                          {activeItems.map((it) => (
                            <Cell
                              key={it.key}
                              fill={it.color}
                              fillOpacity={shareScope === 'networks' && isPie ? 0.14 : 0.92}
                              stroke={shareScope === 'networks' && isPie ? it.color : dark ? '#0f172a' : '#ffffff'}
                              strokeWidth={shareScope === 'networks' && isPie ? 2 : 1.5}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val, name, props) => [
                            `${formatExact(val)} inter. (${props.payload.pct.toFixed(1)}%)`,
                            name,
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Pill chips legend below */}
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {items.slice(0, 6).map((it) => (
                      <div
                        key={it.key}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0EB] bg-[#F7F6FA]/70 px-3 py-1 text-xs font-medium text-[#292035] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200"
                      >
                        {it.platform ? (
                          <SocialIcon platform={it.platform} className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: it.color }} />
                        )}
                        <span>{it.label}</span>
                        <strong className="tabular-nums">{it.pct.toFixed(1)}%</strong>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Double Horizontal Bars: Publicaciones e Interacciones */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                  Publicaciones e interacciones
                </h2>
                <p className="text-xs text-[#635C72] dark:text-slate-400">
                  Cuota de publicaciones vs. cuota de interacciones (escala 0–100 %, diferencia en pp)
                </p>
                <ChartContextBadges
                  analytics={analytics}
                  extra={[showProfilesInContrast ? 'Por perfil' : 'Por marca', contrastSortBy === 'pp' ? 'Orden: mayor brecha pp' : 'Orden: cuota']}
                />
              </div>

              <div className="flex items-center gap-1.5">
                {isSingleBrand && (
                  <button
                    onClick={() =>
                      setContrastLevel(showProfilesInContrast ? 'brand' : 'profile')
                    }
                    className="rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] px-2 py-1 text-[11px] font-semibold text-[#682C7C] dark:border-slate-700 dark:bg-slate-800 dark:text-purple-300"
                  >
                    {showProfilesInContrast ? 'Ver marcas' : 'Ver perfiles'}
                  </button>
                )}
                <select
                  value={contrastSortBy}
                  onChange={(e) => setContrastSortBy(e.target.value)}
                  aria-label="Ordenar comparación"
                  className="rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] px-2 py-1 text-[11px] font-semibold text-[#292035] outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="share">Por cuota</option>
                  <option value="pp">Por diferencia (pp)</option>
                </select>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-[#635C72] dark:text-slate-400">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-400/70" />
                  Publicaciones (%)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#682C7C] dark:text-teal-300">
                  <span className="h-2 w-2 rounded-full bg-[#682C7C] dark:bg-[#008991]" />
                  Interacciones (%)
                </span>
              </div>
              <span>Diferencia (pp)</span>
            </div>

            <div className="mt-3 space-y-3">
              {contrastData.rows.map((r) => (
                <div
                  key={r.key}
                  onClick={() => {
                    if (r.brandName) onSelectBrand([r.brandName]);
                    else if (r.rawChannel && onInspectProfile) onInspectProfile(r.rawChannel);
                  }}
                  className="grid cursor-pointer grid-cols-12 items-center gap-2 rounded-lg px-1 py-0.5 text-xs transition hover:bg-[#F7F6FA] dark:hover:bg-slate-800/50"
                >
                  <span className="col-span-4 flex min-w-0 items-center gap-1.5 truncate font-semibold text-[#292035] dark:text-slate-200">
                    {r.platform && <SocialIcon platform={r.platform} className="h-3.5 w-3.5 shrink-0" />}
                    <span className="truncate">{r.label}</span>
                  </span>
                  <div className="col-span-4 space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F7F6FA] dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-slate-400/60"
                        style={{ width: `${Math.min(Math.max(r.postsPct || 0, r.postsPct > 0 ? 2 : 0), 100)}%` }}
                      />
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F7F6FA] dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#682C7C] dark:bg-[#008991]"
                        style={{ width: `${Math.min(Math.max(r.engPct || 0, r.engPct > 0 ? 2 : 0), 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="col-span-2 text-right text-[11px] leading-tight tabular-nums text-[#635C72] dark:text-slate-400">
                    <div>{formatSharePct(r.postsPct)}</div>
                    <div className="font-bold text-[#292035] dark:text-white">
                      {formatSharePct(r.engPct)}
                    </div>
                  </div>
                  <div
                    className={`col-span-2 text-right font-bold tabular-nums ${
                      r.pp !== null && r.pp > 0
                        ? 'text-[#008991] dark:text-teal-300'
                        : 'text-[#635C72] dark:text-slate-400'
                    }`}
                  >
                    {formatSignedPp(r.pp)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {!isSingleBrand && contrastData.combinedEngPct !== null && contrastData.combinedPostsPct !== null && (
            <div className="mt-4 rounded-xl bg-[#F7F6FA] px-3.5 py-2.5 text-xs text-[#292035] dark:bg-slate-800/60 dark:text-slate-200">
              Siero y Municipalidad SCP reunieron el{' '}
              <strong className="tabular-nums">{formatSharePct(contrastData.combinedEngPct)}</strong> de las interacciones con el{' '}
              <strong className="tabular-nums">{formatSharePct(contrastData.combinedPostsPct)}</strong> de las publicaciones.
            </div>
          )}
        </div>

      </div>

      {/* Pro Section A: Rendimiento por formato + Top cuentas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                Rendimiento por formato
              </h2>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Interacciones promedio por publicación (clic para ver formatos)
              </p>
              <ChartContextBadges analytics={analytics} extra={['Muestra de destacadas']} />
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('formats')}
              title="Ir a Formatos y Temas"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F7F6FA] text-[#682C7C] ring-1 ring-[#E5E0EB] transition hover:bg-purple-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700"
            >
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          {topFormats.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#635C72] dark:text-slate-400">
              Sin formatos disponibles para este filtro.
            </p>
          ) : (
            <div className="space-y-3.5">
              {topFormats.map((fmt, idx) => {
                const label = FORMAT_LABELS[fmt.type] || fmt.type;
                const avg = Math.round(fmt.avg_engagement || 0);
                const barW = Math.max(Math.min((avg / maxFormatAvg) * 100, 100), 4);
                const benchPct = Math.min(((kpis.avgEngagementPerPost || 0) / maxFormatAvg) * 100, 98);
                return (
                  <button
                    key={fmt.type}
                    type="button"
                    onClick={() => onNavigateTab('formats')}
                    className="grid w-full grid-cols-12 items-center gap-3 text-left text-xs transition hover:opacity-85"
                  >
                    <span className="col-span-3 truncate font-semibold text-[#292035] dark:text-slate-200">
                      {label}
                    </span>
                    <div className="relative col-span-6 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${barW}%`,
                          background:
                            idx === 0
                              ? 'linear-gradient(90deg, #662B81 0%, #00B4D8 100%)'
                              : '#94a3b8',
                        }}
                      />
                      {kpis.avgEngagementPerPost > 0 && (
                        <span
                          title={`Promedio general: ${formatExact(Math.round(kpis.avgEngagementPerPost))} inter./post`}
                          className="absolute inset-y-0 w-0.5 bg-amber-400"
                          style={{ left: `${benchPct}%` }}
                        />
                      )}
                    </div>
                    <div className="col-span-3 text-right tabular-nums">
                      <strong className={idx === 0 ? 'text-[#682C7C] dark:text-[#00C2D6]' : 'text-[#292035] dark:text-white'}>
                        {formatExact(avg)}
                      </strong>{' '}
                      <span className="text-[11px] text-[#635C72] dark:text-slate-400">{fmt.count}p</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                Top cuentas
              </h2>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Por interacciones totales · marca vertical = eficiencia/post · clic para inspeccionar
              </p>
              <ChartContextBadges analytics={analytics} extra={['Top 7 activas']} />
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('channels')}
              title="Ir a Canales y Marcas"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F7F6FA] text-[#682C7C] ring-1 ring-[#E5E0EB] transition hover:bg-purple-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700"
            >
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          {topChannels.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#635C72] dark:text-slate-400">
              Sin cuentas activas en este filtro.
            </p>
          ) : (
            <div className="space-y-3">
              {topChannels.map((ch) => {
                const brandColor = BRAND_META[ch.brand]?.color || '#662B81';
                const volW = Math.max((ch.window.engagement / maxChanEng) * 100, 3);
                const effPos = Math.min(((ch.window.avgEngPerPost || 0) / maxChanAvg) * 100, 98);
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => onInspectProfile && onInspectProfile(ch)}
                    className="grid w-full grid-cols-12 items-center gap-2.5 text-left text-xs transition hover:opacity-85"
                  >
                    <span className="col-span-5 flex min-w-0 items-center gap-1.5">
                      <SocialIcon platform={ch.platform} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate font-semibold text-[#292035] dark:text-slate-200">
                        {ch.name}
                      </span>
                    </span>
                    <div className="relative col-span-5 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${volW}%`,
                          background: `linear-gradient(90deg, ${brandColor}99 0%, ${brandColor} 100%)`,
                        }}
                      />
                      <span
                        title={`Eficiencia: ${formatExact(Math.round(ch.window.avgEngPerPost || 0))} inter./post`}
                        className="absolute inset-y-0 w-0.5 bg-[#00C2D6]"
                        style={{ left: `${effPos}%` }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-bold tabular-nums text-[#292035] dark:text-white">
                      {formatCompact(ch.window.engagement)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pro Section B: 4 Compact Highlight Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#662B81] dark:text-purple-300">
            Formato ganador
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#292035] dark:text-slate-200">
            {topFormats[0] ? (
              <>
                <strong>{FORMAT_LABELS[topFormats[0].type] || topFormats[0].type}</strong> promedia{' '}
                <strong>{formatExact(Math.round(topFormats[0].avg_engagement || 0))}</strong> inter./post ({topFormats[0].count}p).
              </>
            ) : (
              'Sin formatos con muestra en este filtro.'
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
            Líder de impacto
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#292035] dark:text-slate-200">
            {brandStats[0] ? (
              <>
                <strong>{brandStats[0].short}</strong> concentra el{' '}
                <strong>{brandStats[0].selectionSharePct.toFixed(1)}%</strong> de la selección ({formatCompact(brandStats[0].engagement)}).
              </>
            ) : (
              'Sin marcas activas en este corte.'
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Mayor crecimiento
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#292035] dark:text-slate-200">
            {topGrowthChannel ? (
              <>
                <strong>{topGrowthChannel.name}</strong> ({PLATFORM_META[topGrowthChannel.platform]?.label}) creció{' '}
                <strong>{formatPct(topGrowthChannel.window.followersGrowthPct, true)}</strong> (+{formatCompact(topGrowthChannel.window.followersChange)} seg.).
              </>
            ) : (
              'Sin variaciones positivas de seguidores en esta ventana.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('channels')}
          className="rounded-2xl border border-[#E5E0EB] bg-white p-4 text-left transition hover:border-amber-400/60 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Alerta de actividad
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#292035] dark:text-slate-200">
            <strong>{inactiveChannelCount}</strong> cuentas sin publicaciones en esta ventana ·{' '}
            <span className="font-semibold text-[#008991] underline">revisar en canales</span>.
          </p>
        </button>
      </div>

      {/* Pro Section C: Top 4 Posts + Rendimiento por red social & Narrativas que más mueven */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                Publicaciones con mayor impacto
              </h2>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Top 4 del periodo seleccionado ({filteredPosts.length} posts en muestra)
              </p>
              <ChartContextBadges analytics={analytics} extra={['Muestra de destacadas']} />
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('posts')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-bold text-[#682C7C] ring-1 ring-[#E5E0EB] hover:bg-purple-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700"
            >
              Explorar {filteredPosts.length} posts
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {top4Posts.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#635C72] dark:text-slate-400">
              Sin publicaciones destacadas en la selección actual.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {top4Posts.map((post, idx) => (
                <a
                  key={post.uid}
                  href={post.permalink}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex gap-3 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3 transition hover:border-[#682C7C]/50 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800"
                >
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-700">
                    {post.picture && (
                      <img
                        src={post.picture}
                        alt=""
                        className="h-full w-full object-cover transition group-hover:scale-105"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <span className="absolute left-1 top-1 rounded bg-[#292035]/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      #{idx + 1}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold text-[#292035] dark:text-white">
                          <SocialIcon platform={post.platform} className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{post.profile_name}</span>
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#635C72] dark:text-slate-300">
                        {post.caption || 'Publicación sin texto descriptivo.'}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-[#635C72] dark:text-slate-400">
                      <span className="font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                        {formatCompact(post.engagement)} inter.
                      </span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <MessageCircle className="h-3 w-3" /> {formatCompact(post.comments)}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Share2 className="h-3 w-3" /> {formatCompact(post.shares)}
                        </span>
                        {post.video_views !== null && post.video_views > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#008991] dark:text-teal-300">
                            <Eye className="h-3 w-3" /> {formatCompact(post.video_views)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* Rendimiento por red social */}
          <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
            <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              Rendimiento por red social
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(platformMix || []).map((pm) => {
                const meta = PLATFORM_META[pm.platform] || {};
                const share =
                  kpis.totalEngagement > 0 ? (pm.engagement / kpis.totalEngagement) * 100 : 0;
                return (
                  <div
                    key={pm.platform}
                    className="rounded-xl border border-[#E5E0EB]/80 bg-[#F7F6FA]/80 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#292035] dark:text-slate-200">
                        <SocialIcon platform={pm.platform} className="h-3.5 w-3.5" />
                        {meta.label || pm.platform}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-[#635C72] dark:text-slate-400">
                        {Math.round(share)}%
                      </span>
                    </div>
                    <p className="mt-1.5 font-display text-lg font-extrabold tabular-nums text-[#292035] dark:text-white">
                      {formatCompact(pm.engagement)}
                    </p>
                    <p className="text-[11px] tabular-nums text-[#635C72] dark:text-slate-400">
                      {formatExact(pm.posts)} posts · {formatCompact(pm.followers)} seg.
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Narrativas que más mueven */}
          <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                  Narrativas que más mueven
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('formats')}
                className="text-xs font-bold text-[#682C7C] hover:underline dark:text-teal-300"
              >
                Ver detalle
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {(narrativeStats || []).slice(0, 6).map((n) => (
                <button
                  key={n.name}
                  type="button"
                  onClick={() => onNavigateTab('formats')}
                  className="flex items-center gap-2 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/80 px-3 py-1.5 text-xs transition hover:border-[#682C7C]/50 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <span className="font-semibold text-[#292035] dark:text-slate-200">{n.name}</span>
                  <span className="rounded-md bg-[#682C7C]/10 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#682C7C] dark:bg-purple-500/20 dark:text-purple-200">
                    {formatCompact(n.engagement)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pulso diario interactivo de hashtags editoriales */}
      <DailyHashtagPulseSiero
        filteredPosts={filteredPosts}
        dailySeries={dailySeries}
        dark={dark}
      />
    </div>
  );
}
