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
  Send,
  Share2,
  Users,
} from 'lucide-react';
import {
  BRAND_META,
  formatCompact,
  formatDateFull,
  formatDateShort,
  formatExact,
  formatPct,
  formatSharePct,
  formatSignedPp,
  PLATFORM_META,
} from '../utils/formatters';
import { SocialIcon } from './SocialIcons';
import BrandBadge from './BrandBadge';
import { ChartModeGlyph } from './ChartIcons';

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
  analytics,
  dark,
  selectedBrands,
  previousBrandsSnapshot,
  onSelectBrand,
  onRestoreBrands,
  onNavigateTab,
  onInspectDay,
  onInspectProfile,
}) {
  const [pulseStyle, setPulseStyle] = useState('area'); // 'area' | 'bar' | 'line'
  const [donutGroupBy, setDonutGroupBy] = useState('profile'); // 'profile' | 'platform' (when 1 brand selected)
  const [contrastSortBy, setContrastSortBy] = useState('share'); // 'share' | 'pp'
  const [contrastLevel, setContrastLevel] = useState('auto'); // 'auto' | 'brand' | 'profile'

  const {
    kpis,
    brandStats,
    allBrandStats,
    channelRows,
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

  const top3Posts = filteredPosts.slice(0, 3);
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
              <strong>Muestra de destacadas</strong> con etiqueta pertinente (las piezas clasificadas como «Ambos» se suman una sola vez).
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
            </div>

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

            {/* Ordered Detail Table */}
            <div className="sm:col-span-8">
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
                      {row.platform && <SocialIcon platform={row.platform} className="h-3.5 w-3.5 shrink-0" />}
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
            </div>
          </div>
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

      {/* Next Row: Double Bars (Publications vs Interactions pp) + 3 Featured Pieces */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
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

        {/* 3 Featured Pieces */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                Tres piezas destacadas
              </h2>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Muestra de destacadas ({filteredPosts.length} piezas en el corte)
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('posts')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-bold text-[#682C7C] ring-1 ring-[#E5E0EB] hover:bg-purple-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700"
            >
              Ver contenidos
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {top3Posts.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#635C72] dark:text-slate-400">
              Sin publicaciones destacadas en la selección actual.
            </p>
          ) : (
            <div className="space-y-3">
              {top3Posts.map((post, idx) => (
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
                        <span className="shrink-0 text-xs font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                          {formatExact(post.engagement)} inter.
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#635C72] dark:text-slate-300">
                        {post.caption || 'Publicación sin texto descriptivo.'}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-[#635C72] dark:text-slate-400">
                      <span>
                        {formatDateShort(post.date)} · {post.relevance}
                      </span>
                      <div className="flex items-center gap-2.5 tabular-nums">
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
      </div>
    </div>
  );
}
