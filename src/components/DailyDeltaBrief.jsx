import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Flame,
  Minus,
  Radio,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { computeAnalytics } from '../utils/analytics';
import {
  formatDateShort,
  formatExact,
  formatPct,
  formatSharePct,
  formatSignedPp,
} from '../utils/formatters';

function shiftIsoDate(iso, deltaDays) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function MiniSpark({ values = [], color = '#682C7C' }) {
  if (!values.length) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const w = 78;
  const h = 24;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * (w - 4) + 2;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const lastX = w - 2;
  const lastY = h - 3 - ((values[values.length - 1] - min) / span) * (h - 6);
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
      <circle cx={lastX} cy={lastY} r="3" fill={color} />
    </svg>
  );
}

export default function DailyDeltaBrief({
  snapshot,
  analytics,
  periodDays,
  selectedBrands,
  selectedPlatform,
  contentScope,
  manualOverrides,
  onInspectDay,
  onNavigateTab,
}) {
  const [compareOffsetDays, setCompareOffsetDays] = useState(2); // 1 = ayer, 2 = hace 2 días, 7 = hace 7 días
  const [showBrandEvolution, setShowBrandEvolution] = useState(false);

  const brief = useMemo(() => {
    if (!snapshot || !analytics) return null;

    const endDate = analytics.endDate;
    const windowDays = Math.min(Math.max(analytics.dayCount || periodDays || 7, 1), 90);
    const compareEnd = shiftIsoDate(endDate, -compareOffsetDays);
    const compareStart = shiftIsoDate(compareEnd, -(windowDays - 1));

    // Recompute exact previous-cut snapshot using the same window length ending at compareEnd
    const prevCutAnalytics = computeAnalytics(snapshot, {
      periodDays: windowDays,
      customStart: compareStart,
      customEnd: compareEnd,
      selectedBrands,
      selectedPlatform,
      contentScope,
      manualOverrides,
    });

    // 1. Last closed day vs 30d baseline
    const full30 = computeAnalytics(snapshot, {
      periodDays: 30,
      selectedBrands,
      selectedPlatform,
      contentScope,
      manualOverrides,
    });
    const series30 = full30?.dailySeries || [];
    const lastDayRow = series30[series30.length - 1] || null;
    const avg30Eng =
      series30.length > 0
        ? series30.reduce((s, d) => s + (d.engagement || 0), 0) / series30.length
        : 0;
    const lastDayVsAvgPct =
      lastDayRow && avg30Eng > 0
        ? ((lastDayRow.engagement - avg30Eng) / avg30Eng) * 100
        : 0;
    const lastDayState =
      lastDayVsAvgPct >= 30
        ? { label: 'Pico diario', tone: 'amber' }
        : lastDayVsAvgPct <= -30
        ? { label: 'Jornada en calma', tone: 'slate' }
        : { label: 'Ritmo habitual', tone: 'teal' };

    // 2. Cut-over-cut rolling window change
    const currEng = analytics.kpis?.totalEngagement || 0;
    const prevCutEng = prevCutAnalytics?.kpis?.totalEngagement || 0;
    const cutEngDiff = currEng - prevCutEng;
    const cutEngDeltaPct = prevCutEng > 0 ? ((currEng - prevCutEng) / prevCutEng) * 100 : null;

    const currPosts = analytics.kpis?.totalPosts || 0;
    const prevCutPosts = prevCutAnalytics?.kpis?.totalPosts || 0;

    // 3. Brand share evolution (Before vs Today)
    const prevBrandMap = new Map(
      (prevCutAnalytics?.brandStats || []).map((b) => [b.name, b])
    );
    const brandEvolutions = (analytics.brandStats || []).map((b) => {
      const pb = prevBrandMap.get(b.name);
      const currShare = b.selectionSharePct ?? 0;
      const prevShare = pb?.selectionSharePct ?? 0;
      const shareDeltaPp = Number((currShare - prevShare).toFixed(1));
      const engDelta = (b.engagement || 0) - (pb?.engagement || 0);
      return {
        name: b.name,
        short: b.short,
        color: b.color,
        currShare,
        prevShare,
        shareDeltaPp,
        currEng: b.engagement || 0,
        prevEng: pb?.engagement || 0,
        engDelta,
      };
    });

    const topGainer = [...brandEvolutions]
      .filter((b) => b.shareDeltaPp > 0)
      .sort((a, b) => b.shareDeltaPp - a.shareDeltaPp)[0] || null;
    const topDropper = [...brandEvolutions]
      .filter((b) => b.shareDeltaPp < 0)
      .sort((a, b) => a.shareDeltaPp - b.shareDeltaPp)[0] || null;

    // 4. Most recent viral post in last 48h (endDate and endDate - 1)
    const recentCutoff = shiftIsoDate(endDate, -1);
    const recent48Posts = (analytics.filteredPosts || [])
      .filter((p) => p.date && p.date >= recentCutoff && p.date <= endDate)
      .sort((a, b) => (b.engagement || 0) - (a.engagement || 0));
    const latestTopPost = recent48Posts[0] || (analytics.filteredPosts || [])[0] || null;

    // Auto-generated executive headline
    const parts = [];
    if (cutEngDeltaPct !== null) {
      parts.push(
        `en ventana ${windowDays}d, las interacciones pasaron de ${formatExact(prevCutEng)} (corte ${formatDateShort(
          compareEnd
        )}) a ${formatExact(currEng)} (${formatPct(cutEngDeltaPct, true)})`
      );
    }
    if (topGainer && topGainer.shareDeltaPp >= 0.3) {
      parts.push(
        `${topGainer.short} ganó ${formatSignedPp(topGainer.shareDeltaPp)} de participación`
      );
    }
    if (lastDayRow) {
      parts.push(
        `último día cerrado (${formatDateShort(lastDayRow.date)}): ${formatExact(
          lastDayRow.engagement
        )} interacciones en ${formatExact(lastDayRow.posts)} posts`
      );
    }
    const headline =
      parts.length > 0
        ? `Desde el corte del ${formatDateShort(compareEnd)}: ${parts.join('; ')}.`
        : `Corte cerrado al ${formatDateShort(endDate)}.`;

    return {
      endDate,
      compareEnd,
      windowDays,
      lastDayRow,
      avg30Eng: Math.round(avg30Eng),
      lastDayVsAvgPct,
      lastDayState,
      recent7Eng: series30.slice(-7).map((d) => d.engagement || 0),
      currEng,
      prevCutEng,
      cutEngDiff,
      cutEngDeltaPct,
      currPosts,
      prevCutPosts,
      brandEvolutions: brandEvolutions.slice(0, 5),
      topGainer,
      topDropper,
      latestTopPost,
      headline,
    };
  }, [
    snapshot,
    analytics,
    periodDays,
    compareOffsetDays,
    selectedBrands,
    selectedPlatform,
    contentScope,
    manualOverrides,
  ]);

  if (!brief) return null;

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-[#682C7C]/20 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Top Executive Market-Ticker Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-white sm:px-5"
        style={{ background: 'linear-gradient(95deg, #292035 0%, #58236C 55%, #006D75 100%)' }}
      >
        <div className="flex items-start gap-2.5">
          <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-200">
                Pulso Ejecutivo · ¿Qué cambió desde el último corte?
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                {formatDateShort(brief.compareEnd)} → {formatDateShort(brief.endDate)}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-purple-100/95 sm:text-[13px]">
              {brief.headline}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-full bg-black/25 p-1 text-[10px] font-bold ring-1 ring-white/15">
            <Radio className="ml-1.5 h-3 w-3 text-cyan-300" />
            <span className="mr-1 text-purple-200">vs:</span>
            {[
              { days: 1, label: 'Ayer' },
              { days: 2, label: 'Hace 2d' },
              { days: 7, label: 'Hace 7d' },
            ].map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setCompareOffsetDays(opt.days)}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  compareOffsetDays === opt.days
                    ? 'bg-[#008991] text-white'
                    : 'text-purple-100 hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowBrandEvolution((v) => !v)}
            className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold text-white transition hover:bg-white/25"
          >
            {showBrandEvolution ? 'Ocultar evolución marcas' : 'Comparar marcas antes/hoy'}
          </button>
        </div>
      </div>

      {/* 4 Signal Ticker Cards */}
      <div className="grid grid-cols-1 divide-y divide-[#E5E0EB] dark:divide-slate-800 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {/* Card 1: Last Closed Day Pulse */}
        <button
          type="button"
          onClick={() => brief.lastDayRow && onInspectDay && onInspectDay(brief.lastDayRow.date)}
          className="flex flex-col justify-between p-4 text-left transition hover:bg-[#F7F6FA] dark:hover:bg-slate-800/60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
              <Activity className="h-3.5 w-3.5 text-[#682C7C] dark:text-purple-300" />
              Último día ({brief.lastDayRow ? formatDateShort(brief.lastDayRow.date) : '—'})
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                brief.lastDayState.tone === 'amber'
                  ? 'bg-amber-100 text-amber-800'
                  : brief.lastDayState.tone === 'teal'
                  ? 'bg-teal-50 text-[#008991]'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {brief.lastDayState.label}
            </span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <div className="text-xl font-extrabold tabular-nums text-[#292035] dark:text-white">
                {formatExact(brief.lastDayRow?.engagement || 0)}
              </div>
              <div className="mt-0.5 text-[11px] font-bold text-[#635C72] dark:text-slate-400">
                {formatPct(brief.lastDayVsAvgPct, true)} vs prom. 30d ({formatExact(brief.avg30Eng)}/día)
              </div>
            </div>
            <MiniSpark values={brief.recent7Eng} color="#682C7C" />
          </div>
          <div className="mt-1.5 text-[10px] text-[#635C72] dark:text-slate-400">
            <strong>{formatExact(brief.lastDayRow?.posts || 0)}</strong> publicaciones cerradas · clic para inspeccionar día
          </div>
        </button>

        {/* Card 2: Rolling Cut Evolution */}
        <div className="flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
              <TrendingUp className="h-3.5 w-3.5 text-[#008991]" />
              Cambio corte ({brief.windowDays}d)
            </span>
            {brief.cutEngDeltaPct !== null && (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                  brief.cutEngDeltaPct >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {brief.cutEngDeltaPct >= 0 ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {formatPct(brief.cutEngDeltaPct, true)}
              </span>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-extrabold tabular-nums text-[#292035] dark:text-white">
              {formatExact(brief.currEng)}
            </span>
            <span className="text-xs font-semibold text-[#635C72] dark:text-slate-400">
              vs {formatExact(brief.prevCutEng)}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#635C72] dark:text-slate-400">
            Diferencia:{' '}
            <strong className={brief.cutEngDiff >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
              {brief.cutEngDiff >= 0 ? `+${formatExact(brief.cutEngDiff)}` : `−${formatExact(Math.abs(brief.cutEngDiff))}`}
            </strong>{' '}
            · {formatExact(brief.currPosts)} posts (antes {formatExact(brief.prevCutPosts)})
          </div>
        </div>

        {/* Card 3: Brand Share Movers */}
        <div className="flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Movimientos de Cuota
            </span>
            <span className="text-[10px] font-bold text-[#635C72] dark:text-slate-400">
              vs {formatDateShort(brief.compareEnd)}
            </span>
          </div>
          <div className="mt-2 space-y-1 text-xs">
            {brief.topGainer ? (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-bold text-[#292035] dark:text-white">
                  ▲ {brief.topGainer.short}
                </span>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-emerald-700">
                  {formatSignedPp(brief.topGainer.shareDeltaPp)} ({formatSharePct(brief.topGainer.currShare)})
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-[#635C72]">Sin alzas relevantes en cuota</div>
            )}
            {brief.topDropper && (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-bold text-[#292035] dark:text-white">
                  ▼ {brief.topDropper.short}
                </span>
                <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-rose-700">
                  {formatSignedPp(brief.topDropper.shareDeltaPp)} ({formatSharePct(brief.topDropper.currShare)})
                </span>
              </div>
            )}
          </div>
          <div className="mt-1.5 text-[10px] text-[#635C72] dark:text-slate-400">
            Variación en participación del ecosistema
          </div>
        </div>

        {/* Card 4: Latest 48h Highlight Post */}
        <div className="flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
              <Flame className="h-3.5 w-3.5 text-rose-600" />
              Pieza destacada (48h)
            </span>
            {brief.latestTopPost && (
              <span className="rounded-full bg-[#682C7C]/10 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-[#682C7C] dark:bg-purple-500/20 dark:text-purple-200">
                {formatExact(brief.latestTopPost.engagement)} int.
              </span>
            )}
          </div>
          {brief.latestTopPost ? (
            <>
              <p className="mt-1.5 line-clamp-2 text-[11px] font-semibold leading-snug text-[#292035] dark:text-slate-200">
                {brief.latestTopPost.caption || 'Publicación sin texto descriptivo'}
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate font-bold text-[#008991]">
                  {brief.latestTopPost.profile_name} · {formatDateShort(brief.latestTopPost.date)}
                </span>
                {brief.latestTopPost.permalink ? (
                  <a
                    href={brief.latestTopPost.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-0.5 font-extrabold text-[#682C7C] hover:underline dark:text-purple-300"
                  >
                    Ver <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigateTab && onNavigateTab('posts')}
                    className="font-extrabold text-[#682C7C] hover:underline"
                  >
                    Ver top →
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="mt-2 text-xs text-[#635C72]">Sin publicaciones en las últimas 48h.</div>
          )}
        </div>
      </div>

      {/* Expandable Side-by-Side Brand Share Evolution (Before vs Today) */}
      {showBrandEvolution && brief.brandEvolutions.length > 0 && (
        <div className="border-t border-[#E5E0EB] bg-[#F7F6FA]/80 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/60 sm:px-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
            <span className="uppercase tracking-wider text-[#682C7C] dark:text-purple-300">
              Evolución comparativa por marca ({brief.windowDays}d): Corte {formatDateShort(brief.compareEnd)} vs. {formatDateShort(brief.endDate)}
            </span>
            <span className="text-[#635C72] dark:text-slate-400">Barra gris = antes · Barra color = hoy</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {brief.brandEvolutions.map((b) => (
              <div
                key={b.name}
                className="rounded-xl border border-[#E5E0EB] bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-extrabold text-[#292035] dark:text-white">{b.short}</span>
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                      b.shareDeltaPp > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : b.shareDeltaPp < 0
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {formatSignedPp(b.shareDeltaPp)}
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-slate-400/70 transition-all"
                      style={{ width: `${Math.min(100, b.prevShare)}%` }}
                    />
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, b.currShare)}%`, backgroundColor: b.color }}
                    />
                  </div>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] tabular-nums text-[#635C72] dark:text-slate-400">
                  <span>Antes: {formatSharePct(b.prevShare)}</span>
                  <strong className="text-[#292035] dark:text-white">Hoy: {formatSharePct(b.currShare)}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
